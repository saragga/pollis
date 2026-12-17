/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener, EventType, getWindow } from '../../../../base/browser/dom.js';
import { onUnexpectedError } from '../../../../base/common/errors.js';
import { Disposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { globeBorders, globeCities, globeCoastlines, IGlobeCity } from './discoverGlobeData.js';

/** A point of the sphere, or a vector of its tangent space, in three dimensions. */
type Vector = readonly [number, number, number];

/** A rotation, as a 3 by 3 matrix written row by row. */
type Matrix = readonly [number, number, number, number, number, number, number, number, number];

/** The speed at which the globe turns by itself, in radians a second: a turn every 40 seconds. */
const CRUISING_SPEED = 2 * Math.PI / 40;
/** The fastest a throw can make it turn, in radians a second. */
const FASTEST_SPEED = 6;
/** How long each step of the descent takes to draw, in seconds, and how long the mean is shown after it. */
const STEP_SECONDS = 0.65;
const HOLD_SECONDS = 3;
/** Where the descent starts: south of Australia, far from the mean, so that its first steps cross the globe. */
const START = { latitude: -45, longitude: 150 };
const AMBER = '#e8a33d';
/** How much the magnifying glass enlarges. */
const ZOOM = 3;

/** The finer lines the magnifying glass draws, from Natural Earth's 1:50m maps, in the data file's encoding. */
interface IGlobeDetail {
	/** The points' coordinates are in degrees times `scale`. */
	readonly scale: number;
	readonly coastlines: string;
	readonly borders: string;
}

/** Where the globe is drawn: its centre and radius on the canvas, in CSS pixels. */
interface IGlobeView {
	readonly centreX: number;
	readonly centreY: number;
	readonly radius: number;
}

function dot(a: Vector, b: Vector): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vector, b: Vector): Vector {
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function scale(a: Vector, s: number): Vector {
	return [a[0] * s, a[1] * s, a[2] * s];
}

function add(a: Vector, b: Vector): Vector {
	return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function length(a: Vector): number {
	return Math.sqrt(dot(a, a));
}

/** The point of the sphere at a latitude and a longitude in degrees: x towards 0 degrees east, z towards the North Pole. */
function pointAt(latitude: number, longitude: number): Vector {
	const phi = latitude * Math.PI / 180;
	const lambda = longitude * Math.PI / 180;
	return [Math.cos(phi) * Math.cos(lambda), Math.cos(phi) * Math.sin(lambda), Math.sin(phi)];
}

/** The rotation by `angle` radians about the unit vector `axis` (Rodrigues' formula). */
function rotation(axis: Vector, angle: number): Matrix {
	const [x, y, z] = axis;
	const c = Math.cos(angle);
	const s = Math.sin(angle);
	const t = 1 - c;
	return [
		t * x * x + c, t * x * y - s * z, t * x * z + s * y,
		t * x * y + s * z, t * y * y + c, t * y * z - s * x,
		t * x * z - s * y, t * y * z + s * x, t * z * z + c,
	];
}

function multiply(a: Matrix, b: Matrix): Matrix {
	const entry = (row: number, column: number) => a[row * 3] * b[column] + a[row * 3 + 1] * b[3 + column] + a[row * 3 + 2] * b[6 + column];
	return [
		entry(0, 0), entry(0, 1), entry(0, 2),
		entry(1, 0), entry(1, 1), entry(1, 2),
		entry(2, 0), entry(2, 1), entry(2, 2),
	];
}

/** The matrix whose rows are three vectors. */
function rows(a: Vector, b: Vector, c: Vector): Matrix {
	return [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]];
}

function apply(m: Matrix, v: Vector): Vector {
	return [
		m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
		m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
		m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
	];
}

/** The rotation made orthonormal again (Gram-Schmidt on its rows), so that rounding does not build up as it turns. */
function orthonormalise(m: Matrix): Matrix {
	let first: Vector = [m[0], m[1], m[2]];
	first = scale(first, 1 / length(first));
	let second: Vector = [m[3], m[4], m[5]];
	second = add(second, scale(first, -dot(first, second)));
	second = scale(second, 1 / length(second));
	return rows(first, second, cross(first, second));
}

/**
 * The logarithm map of the sphere at `x`: the tangent vector at `x` that points along the great circle to `p`, as long as
 * the arc between them.
 */
function logarithm(x: Vector, p: Vector): Vector {
	const cosine = Math.max(-1, Math.min(1, dot(x, p)));
	const angle = Math.acos(cosine);
	const direction = add(p, scale(x, -cosine));
	const size = length(direction);
	return size < 1e-12 ? [0, 0, 0] : scale(direction, angle / size);
}

/** The exponential map of the sphere at `x`: the point reached by walking along the great circle of the tangent vector `v`. */
function exponential(x: Vector, v: Vector): Vector {
	const size = length(v);
	return size < 1e-15 ? x : add(scale(x, Math.cos(size)), scale(v, Math.sin(size) / size));
}

/** The point a fraction `t` of the way along the great circle from `a` to `b`. */
function between(a: Vector, b: Vector, t: number): Vector {
	return exponential(a, scale(logarithm(a, b), t));
}

/**
 * The iterates of Riemannian gradient descent for the Frechet mean of `points`, the point of the sphere that minimises
 * half the mean squared great-circle distance to them: the Riemannian gradient at `x` is minus the mean of the logarithm
 * maps towards the points, and a step of length one walks along it with the exponential map, until the gradient is
 * shorter than `tolerance` radians.
 */
function frechetDescent(points: readonly Vector[], start: Vector, tolerance = 1e-4, most = 60): Vector[] {
	const iterates = [start];
	let x = start;
	for (let k = 0; k < most; k++) {
		let gradient: Vector = [0, 0, 0];
		for (const p of points) {
			gradient = add(gradient, logarithm(x, p));
		}
		gradient = scale(gradient, 1 / points.length);
		x = exponential(x, gradient);
		iterates.push(x);
		if (length(gradient) < tolerance) {
			break;
		}
	}
	return iterates;
}

/** The lines of a data file, each a list of points of the sphere, whose coordinates are in degrees times `perDegree`. */
function decode(text: string, perDegree = 10): Vector[][] {
	return text.split(';').map(line => {
		const numbers = line.split(',').map(Number);
		const points: Vector[] = [];
		let longitude = 0;
		let latitude = 0;
		for (let i = 0; i < numbers.length; i += 2) {
			longitude += numbers[i];
			latitude += numbers[i + 1];
			points.push(pointAt(latitude / perDegree, longitude / perDegree));
		}
		return points;
	});
}

/** The meridians and parallels every 30 degrees, each a line of points 2 degrees apart. */
function graticule(): Vector[][] {
	const lines: Vector[][] = [];
	for (let longitude = -180; longitude < 180; longitude += 30) {
		const line: Vector[] = [];
		for (let latitude = -90; latitude <= 90; latitude += 2) {
			line.push(pointAt(latitude, longitude));
		}
		lines.push(line);
	}
	for (let latitude = -60; latitude <= 60; latitude += 30) {
		const line: Vector[] = [];
		for (let longitude = -180; longitude <= 180; longitude += 2) {
			line.push(pointAt(latitude, longitude));
		}
		lines.push(line);
	}
	return lines;
}

/** The rotation that shows the point at `latitude` and `longitude` in the middle, its north up. */
function facing(latitude: number, longitude: number): Matrix {
	const toward = pointAt(latitude, longitude);
	const pole: Vector = [0, 0, 1];
	const right = scale(cross(pole, toward), 1 / length(cross(pole, toward)));
	const up = cross(toward, right);
	return rows(right, up, toward);
}

/**
 * Pollis: the globe of a slide of Welcome > Discover Pollis. The world drawn as lines, its coastlines, borders and a
 * graticule, turns by itself, a turn every 40 seconds; the reader can grab it and turn it any way, and when let go it keeps
 * turning about the axis it was thrown about, slowing to its own speed. The cities of more than ten million people are
 * dots, named when the pointer is over them. Run draws Riemannian gradient descent for their Frechet mean, step by
 * step: from the current iterate, the great circles to each city, whose mean tangent vector is the step, then the step
 * itself, along a great circle, while the globe turns to keep the iterate in view. With reduced motion the globe does not
 * turn by itself and the descent is drawn whole at once. A magnifying glass, when on, follows the pointer and shows the
 * globe three times larger, from finer maps loaded the first time it is used, with the names of the cities in it.
 */
export class DiscoverGlobe extends Disposable {

	readonly element: HTMLCanvasElement;

	private readonly coastlines = decode(globeCoastlines);
	private readonly borders = decode(globeBorders);
	/** The finer lines of the magnifying glass, once loaded. */
	private detail: { coastlines: Vector[][]; borders: Vector[][] } | undefined;
	private detailRequested = false;
	private lensOn = false;
	/** Where the pointer is on the canvas, in CSS pixels, while it is over it. */
	private pointer: { x: number; y: number } | undefined;
	private readonly graticule = graticule();
	private readonly cities = globeCities.map(city => ({ city, point: pointAt(city.latitude, city.longitude) }));
	private readonly descent = frechetDescent(this.cities.map(c => c.point), pointAt(START.latitude, START.longitude));

	/** From the Earth to the view: x to the right, y up, z towards the reader. */
	private orientation = facing(25, 20);
	/** The axis the globe turns about, in the view's coordinates, its length the speed in radians a second. */
	private spin: Vector;
	private drag: { last: Vector; time: number; velocity: Vector } | undefined;
	private hovered: IGlobeCity | undefined;
	/** When the descent started to be drawn, in milliseconds, while Run is on; and whether the globe follows it. */
	private runStart: number | undefined;
	private following = false;
	private visible = false;
	private shown = false;
	private animationFrame: number | undefined;
	private lastFrame: number | undefined;

	/**
	 * @param isMotionReduced whether the reader asked for reduced motion.
	 * @param loadDetail reads the data file of the magnifying glass's finer maps.
	 */
	constructor(private readonly isMotionReduced: () => boolean, private readonly loadDetail: () => Promise<string>) {
		super();
		this.element = document.createElement('canvas');
		this.element.className = 'pollis-discover-globe';
		this.element.tabIndex = 0;
		this.element.setAttribute('role', 'img');
		this.element.setAttribute('aria-label', localize('discoverGlobe.label', "A globe with the cities of more than ten million people. Drag it, or use the arrow keys, to turn it."));
		this.spin = scale(apply(this.orientation, [0, 0, 1]), CRUISING_SPEED);

		this._register(addDisposableListener(this.element, EventType.POINTER_DOWN, e => this.onPointerDown(e)));
		this._register(addDisposableListener(this.element, EventType.POINTER_MOVE, e => this.onPointerMove(e)));
		this._register(addDisposableListener(this.element, EventType.POINTER_UP, e => this.onPointerUp(e)));
		this._register(addDisposableListener(this.element, 'pointercancel', e => this.onPointerUp(e)));
		this._register(addDisposableListener(this.element, EventType.POINTER_LEAVE, () => {
			if (!this.drag) {
				this.hovered = undefined;
				this.pointer = undefined;
				this.requestFrame();
			}
		}));
		this._register(addDisposableListener(this.element, EventType.KEY_DOWN, e => this.onKeyDown(e)));

		// Drawn only while the slide is on the screen
		const observer = new IntersectionObserver(entries => {
			this.visible = entries.some(entry => entry.isIntersecting);
			this.requestFrame();
		});
		observer.observe(this.element);
		this._register(toDisposable(() => observer.disconnect()));
		this._register(toDisposable(() => this.cancelFrame()));
	}

	/** How long Run takes to draw the descent and show the mean, in seconds. */
	get runSeconds(): number {
		return (this.descent.length - 1) * STEP_SECONDS + HOLD_SECONDS;
	}

	/** Shows the globe, or hides it and stops drawing. */
	setShown(shown: boolean): void {
		this.shown = shown;
		this.element.style.display = shown ? '' : 'none';
		if (!shown) {
			this.setRunning(false);
		}
		this.requestFrame();
	}

	/** Whether the magnifying glass is on. */
	get lens(): boolean {
		return this.lensOn;
	}

	/** Turns the magnifying glass on or off; the first time it is on, its finer maps are loaded. */
	setLens(on: boolean): void {
		this.lensOn = on;
		if (on && !this.detailRequested) {
			this.detailRequested = true;
			this.loadDetail().then(text => {
				const detail: IGlobeDetail = JSON.parse(text);
				this.detail = { coastlines: decode(detail.coastlines, detail.scale), borders: decode(detail.borders, detail.scale) };
				this.requestFrame();
			}, onUnexpectedError);
		}
		this.requestFrame();
	}

	/** Starts drawing the descent from its first step, or takes it away. */
	setRunning(running: boolean): void {
		this.runStart = running ? getWindow(this.element).performance.now() : undefined;
		this.following = running && !this.isMotionReduced();
		this.requestFrame();
	}

	private requestFrame(): void {
		if (this.animationFrame === undefined && this.shown && this.visible) {
			this.animationFrame = getWindow(this.element).requestAnimationFrame(time => {
				this.animationFrame = undefined;
				this.frame(time);
			});
		}
	}

	private cancelFrame(): void {
		if (this.animationFrame !== undefined) {
			getWindow(this.element).cancelAnimationFrame(this.animationFrame);
			this.animationFrame = undefined;
		}
	}

	private frame(time: number): void {
		const seconds = this.lastFrame === undefined ? 0 : Math.min(0.1, (time - this.lastFrame) / 1000);
		this.lastFrame = time;
		const still = this.isMotionReduced();
		const iterate = this.currentIterate(time);
		if (this.drag) {
			// The drag turns it
		} else if (this.following && iterate) {
			// The globe turns the iterate towards the middle of the view, a little higher
			const seen = apply(this.orientation, iterate);
			const target: Vector = [0, 0.15, Math.sqrt(1 - 0.15 * 0.15)];
			const axis = cross(seen, target);
			const size = length(axis);
			if (size > 1e-9) {
				const angle = Math.atan2(size, dot(seen, target));
				this.turn(scale(axis, 1 / size), angle * Math.min(1, seconds * 2.5));
			}
		} else if (!still) {
			// It keeps turning about the axis it was thrown about, slowing (or speeding up) to the cruising speed
			const speed = length(this.spin);
			if (speed > 1e-9) {
				const eased = speed + (CRUISING_SPEED - speed) * Math.min(1, seconds * 0.8);
				this.spin = scale(this.spin, eased / speed);
				this.turn(scale(this.spin, 1 / eased), eased * seconds);
			}
		}
		this.draw(time);
		if (!still || this.drag || this.following || (this.runStart !== undefined && time - this.runStart < this.runSeconds * 1000)) {
			this.requestFrame();
		} else {
			this.lastFrame = undefined;
		}
	}

	/** Turns the globe by `angle` radians about `axis`, a unit vector in the view's coordinates. */
	private turn(axis: Vector, angle: number): void {
		this.orientation = orthonormalise(multiply(rotation(axis, angle), this.orientation));
	}

	/** How far the descent has been drawn: the steps done and the fraction of the next. */
	private progress(time: number): { steps: number; fraction: number } | undefined {
		if (this.runStart === undefined) {
			return undefined;
		}
		const last = this.descent.length - 1;
		if (this.isMotionReduced()) {
			return { steps: last, fraction: 0 };
		}
		const elapsed = (time - this.runStart) / 1000 / STEP_SECONDS;
		return elapsed >= last ? { steps: last, fraction: 0 } : { steps: Math.floor(elapsed), fraction: elapsed - Math.floor(elapsed) };
	}

	private currentIterate(time: number): Vector | undefined {
		const progress = this.progress(time);
		if (!progress) {
			return undefined;
		}
		const from = this.descent[progress.steps];
		return progress.steps < this.descent.length - 1 ? between(from, this.descent[progress.steps + 1], progress.fraction) : from;
	}

	/** The point of the view under the pointer, on the sphere or, outside it, on its rim. */
	private viewPoint(e: PointerEvent): Vector {
		const { centreX, centreY, radius } = this.geometry();
		const rect = this.element.getBoundingClientRect();
		const x = (e.clientX - rect.left - centreX) / radius;
		const y = -(e.clientY - rect.top - centreY) / radius;
		const squared = x * x + y * y;
		return squared > 1 ? [x / Math.sqrt(squared), y / Math.sqrt(squared), 0] : [x, y, Math.sqrt(1 - squared)];
	}

	private geometry(): { width: number; height: number; centreX: number; centreY: number; radius: number } {
		const width = this.element.clientWidth;
		const height = this.element.clientHeight;
		return { width, height, centreX: width / 2, centreY: height / 2, radius: Math.min(width, height) * 0.44 };
	}

	private onPointerDown(e: PointerEvent): void {
		if (e.button !== 0) {
			return;
		}
		this.element.setPointerCapture(e.pointerId);
		this.element.classList.add('grabbing');
		this.drag = { last: this.viewPoint(e), time: e.timeStamp, velocity: [0, 0, 0] };
		this.following = false;
		this.hovered = undefined;
		this.requestFrame();
	}

	private onPointerMove(e: PointerEvent): void {
		const rect = this.element.getBoundingClientRect();
		this.pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
		if (this.lensOn) {
			this.requestFrame();
		}
		if (!this.drag) {
			this.hover(e);
			return;
		}
		const point = this.viewPoint(e);
		const axis = cross(this.drag.last, point);
		const size = length(axis);
		if (size > 1e-9) {
			const unit = scale(axis, 1 / size);
			const angle = Math.atan2(size, dot(this.drag.last, point));
			this.turn(unit, angle);
			// The speed of the drag, smoothed, becomes the spin when the globe is let go
			const seconds = Math.max(0.001, (e.timeStamp - this.drag.time) / 1000);
			this.drag.velocity = add(scale(this.drag.velocity, 0.5), scale(unit, 0.5 * angle / seconds));
		}
		this.drag.last = point;
		this.drag.time = e.timeStamp;
		this.requestFrame();
	}

	private onPointerUp(e: PointerEvent): void {
		if (!this.drag) {
			return;
		}
		if (this.element.hasPointerCapture(e.pointerId)) {
			this.element.releasePointerCapture(e.pointerId);
		}
		this.element.classList.remove('grabbing');
		// A globe held still before it is let go keeps its old axis; a thrown one turns about the axis of the throw
		const held = (e.timeStamp - this.drag.time) > 100;
		const speed = length(this.drag.velocity);
		if (!held && speed > 0.05) {
			this.spin = scale(this.drag.velocity, Math.min(speed, FASTEST_SPEED) / speed);
		}
		this.drag = undefined;
		this.requestFrame();
	}

	private onKeyDown(e: KeyboardEvent): void {
		const step = Math.PI / 18;
		const turns: Record<string, [Vector, number]> = {
			ArrowLeft: [[0, 1, 0], -step],
			ArrowRight: [[0, 1, 0], step],
			ArrowUp: [[1, 0, 0], -step],
			ArrowDown: [[1, 0, 0], step],
		};
		const turn = turns[e.key];
		if (turn) {
			e.preventDefault();
			this.following = false;
			this.turn(turn[0], turn[1]);
			this.requestFrame();
		}
	}

	/** Names the city under the pointer. */
	private hover(e: PointerEvent): void {
		const { centreX, centreY, radius } = this.geometry();
		const rect = this.element.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const y = e.clientY - rect.top;
		let nearest: IGlobeCity | undefined;
		let nearestDistance = 10;
		for (const { city, point } of this.cities) {
			const seen = apply(this.orientation, point);
			if (seen[2] > 0) {
				const distance = Math.hypot(centreX + seen[0] * radius - x, centreY - seen[1] * radius - y);
				if (distance < nearestDistance) {
					nearest = city;
					nearestDistance = distance;
				}
			}
		}
		if (nearest !== this.hovered) {
			this.hovered = nearest;
			this.requestFrame();
		}
	}

	private draw(time: number): void {
		const canvas = this.element;
		const { width, height, centreX, centreY, radius } = this.geometry();
		const view: IGlobeView = { centreX, centreY, radius };
		const ratio = getWindow(canvas).devicePixelRatio || 1;
		if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
			canvas.width = Math.round(width * ratio);
			canvas.height = Math.round(height * ratio);
		}
		const context = canvas.getContext('2d');
		if (!context || width === 0 || height === 0) {
			return;
		}
		const style = getWindow(canvas).getComputedStyle(canvas);
		const ink = style.color;
		const link = style.getPropertyValue('--vscode-textLink-foreground').trim() || '#3b78b5';
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.clearRect(0, 0, width, height);
		context.lineJoin = 'round';
		context.lineCap = 'round';
		const lens = this.lensOn && this.pointer;
		this.drawScene(context, time, view, this.coastlines, this.borders, ink, link, lens ? undefined : this.hovered);

		// The magnifying glass: the globe enlarged about the point under the pointer, which stays where it is
		if (lens) {
			const { x, y } = lens;
			const lensRadius = Math.max(50, Math.min(110, Math.min(width, height) * 0.2));
			context.save();
			context.beginPath();
			context.arc(x, y, lensRadius, 0, 2 * Math.PI);
			context.clip();
			context.globalAlpha = 1;
			context.fillStyle = style.getPropertyValue('--vscode-sideBar-background').trim() || 'transparent';
			context.fill();
			const enlarged: IGlobeView = { centreX: x + (centreX - x) * ZOOM, centreY: y + (centreY - y) * ZOOM, radius: radius * ZOOM };
			this.drawScene(context, time, enlarged, this.detail?.coastlines ?? this.coastlines, this.detail?.borders ?? this.borders, ink, link, 'all');
			context.restore();
			context.beginPath();
			context.arc(x, y, lensRadius, 0, 2 * Math.PI);
			context.globalAlpha = 0.7;
			context.strokeStyle = ink;
			context.lineWidth = 2;
			context.stroke();
			// Its handle
			const along = Math.SQRT1_2;
			context.beginPath();
			context.moveTo(x + (lensRadius + 1) * along, y + (lensRadius + 1) * along);
			context.lineTo(x + lensRadius * 1.45 * along, y + lensRadius * 1.45 * along);
			context.lineWidth = 6;
			context.stroke();
			context.globalAlpha = 1;
		}
	}

	/**
	 * Draws the globe in `view`: the sphere, its graticule, `borders` and `coastlines`, the descent while Run is on, and the
	 * cities, with the name of `labels` beside it, or of all of them.
	 */
	private drawScene(context: CanvasRenderingContext2D, time: number, view: IGlobeView, coastlines: readonly (readonly Vector[])[], borders: readonly (readonly Vector[])[], ink: string, link: string, labels: IGlobeCity | 'all' | undefined): void {
		const { centreX, centreY, radius } = view;
		const project = (point: Vector): [number, number, number] => {
			const seen = apply(this.orientation, point);
			return [centreX + seen[0] * radius, centreY - seen[1] * radius, seen[2]];
		};
		// A line of the near side of the globe, broken where it goes behind
		const strokeLines = (lines: readonly (readonly Vector[])[], colour: string, alpha: number, lineWidth: number) => {
			context.beginPath();
			for (const line of lines) {
				let drawing = false;
				for (const point of line) {
					const [x, y, z] = project(point);
					if (z > 0) {
						if (drawing) {
							context.lineTo(x, y);
						} else {
							context.moveTo(x, y);
							drawing = true;
						}
					} else {
						drawing = false;
					}
				}
			}
			context.globalAlpha = alpha;
			context.strokeStyle = colour;
			context.lineWidth = lineWidth;
			context.stroke();
		};

		// The sphere, its graticule, borders and coastlines
		context.beginPath();
		context.arc(centreX, centreY, radius, 0, 2 * Math.PI);
		context.globalAlpha = 0.04;
		context.fillStyle = ink;
		context.fill();
		context.globalAlpha = 0.6;
		context.strokeStyle = ink;
		context.lineWidth = 1.2;
		context.stroke();
		context.setLineDash([2, 3]);
		strokeLines(this.graticule, ink, 0.22, 0.6);
		context.setLineDash([]);
		strokeLines(borders, ink, 0.35, 0.6);
		strokeLines(coastlines, ink, 0.8, 0.9);

		// The descent: the great circles from the iterate to each city, the steps walked, and the iterates
		const progress = this.progress(time);
		if (progress) {
			const iterate = this.currentIterate(time)!;
			const done = progress.steps >= this.descent.length - 1;
			if (!done) {
				const from = this.descent[progress.steps];
				const pulls = this.cities.map(({ point }) => Array.from({ length: 33 }, (_, i) => between(from, point, i / 32)));
				strokeLines(pulls, link, 0.35 * (1 - progress.fraction), 0.8);
			}
			const walked: Vector[] = [];
			for (let k = 0; k < progress.steps; k++) {
				for (let i = 0; i < 24; i++) {
					walked.push(between(this.descent[k], this.descent[k + 1], i / 24));
				}
			}
			if (!done) {
				for (let i = 0; i <= 24; i++) {
					walked.push(between(this.descent[progress.steps], this.descent[progress.steps + 1], progress.fraction * i / 24));
				}
			} else {
				walked.push(this.descent[this.descent.length - 1]);
			}
			strokeLines([walked], link, 1, 2);
			context.globalAlpha = 1;
			context.fillStyle = link;
			for (let k = 0; k <= progress.steps; k++) {
				const [x, y, z] = project(this.descent[k]);
				if (z > 0) {
					context.beginPath();
					context.arc(x, y, 2.2, 0, 2 * Math.PI);
					context.fill();
				}
			}
			const [x, y, z] = project(iterate);
			if (z > 0) {
				context.beginPath();
				context.arc(x, y, 6, 0, 2 * Math.PI);
				context.lineWidth = 2;
				context.strokeStyle = link;
				context.stroke();
				if (done) {
					this.label(context, localize('discoverGlobe.mean', "Fr\u00e9chet mean, after {0} steps", this.descent.length - 1), x, y, ink);
				}
			}
		}

		// The cities, glowing
		for (const { city, point } of this.cities) {
			const [x, y, z] = project(point);
			if (z <= 0) {
				continue;
			}
			const glow = context.createRadialGradient(x, y, 0, x, y, 9);
			glow.addColorStop(0, AMBER);
			glow.addColorStop(1, 'transparent');
			context.globalAlpha = 0.55;
			context.fillStyle = glow;
			context.beginPath();
			context.arc(x, y, 9, 0, 2 * Math.PI);
			context.fill();
			context.globalAlpha = 1;
			context.fillStyle = AMBER;
			context.beginPath();
			context.arc(x, y, 3, 0, 2 * Math.PI);
			context.fill();
			if (labels === 'all' || city === labels) {
				this.label(context, city.name, x, y, ink);
			}
		}
		context.globalAlpha = 1;
	}

	/** A label beside a point of the globe. */
	private label(context: CanvasRenderingContext2D, text: string, x: number, y: number, ink: string): void {
		const style = getWindow(this.element).getComputedStyle(this.element);
		context.font = `600 12px ${style.fontFamily}`;
		context.globalAlpha = 1;
		context.fillStyle = ink;
		context.textBaseline = 'middle';
		context.fillText(text, x + 10, y - 10);
	}
}
