# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# Seshat's GPU Settings, the job of Explore > Automatic Text Transcription > Tune GPU Settings that times every model family of Seshat.jl on the CPU and
# on the GPU of the computer it runs on, the GPU with its default settings (Seshat's DeviceTuning) and with each other
# choice of one setting, checks that each reads as the CPU does, and writes it all to results.toml in the folder that
# POLLIS_RESULTS names. Runs in an environment of its own, results/environment, into which it installs Seshat.jl from
# GitHub (SESHAT_REVISION, main by default) and the package of the GPU (SESHAT_GPU: cuda, rocm, oneapi or metal, found
# from the computer when not given). SESHAT_ROUNDS gives the timed runs of each measurement after a first one, whose
# median is kept (5 by default), the GPU's settings timed in rounds of one run each; SESHAT_FAMILIES, families to time
# alone, separated by commas (all by default). Its cells, marked by # %%, are those of the notebook Pollis writes for Colab.

# %% Install Seshat.jl and the package of the GPU
import Pkg, TOML, Dates

const RESULTS = abspath(get(ENV, "POLLIS_RESULTS", joinpath(pwd(), "results")))
const ROUNDS = parse(Int, get(ENV, "SESHAT_ROUNDS", "5"))
const FAMILIES = [strip(f) for f in split(get(ENV, "SESHAT_FAMILIES", ""), ','; keepempty = false)]
const GPU_PACKAGES = Dict("cuda" => ["CUDA", "cuDNN"], "rocm" => ["AMDGPU"], "oneapi" => ["oneAPI"], "metal" => ["Metal"])

"""The packages of the computer's GPU: those SESHAT_GPU names, otherwise those of the GPU the computer has."""
function gpu_packages()
	named = lowercase(strip(get(ENV, "SESHAT_GPU", "")))
	isempty(named) || return get(() -> error("SESHAT_GPU is cuda, rocm, oneapi or metal, not $named."), GPU_PACKAGES, named)
	Sys.isapple() && return GPU_PACKAGES["metal"]
	Sys.which("nvidia-smi") === nothing || return GPU_PACKAGES["cuda"]
	(Sys.which("rocminfo") === nothing && !isdir("/opt/rocm")) || return GPU_PACKAGES["rocm"]
	error("This computer has no GPU of NVIDIA, AMD or Apple that the job can find: set SESHAT_GPU to oneapi for an Intel GPU.")
end

mkpath(RESULTS)
Pkg.activate(joinpath(RESULTS, "environment"))
const PACKAGES = gpu_packages()
Pkg.add([Pkg.PackageSpec(url = "https://github.com/Trumpingtons/Seshat.jl", rev = get(ENV, "SESHAT_REVISION", "main"));
	[Pkg.PackageSpec(name = name) for name in ["JSON"; PACKAGES]]])
for name in PACKAGES
	Core.eval(Main, :(using $(Symbol(name))))
end
using Seshat, JSON, Statistics
using Seshat: TextLine, read_image

# %% The GPU
# CUDA.jl says why it finds no GPU, where Seshat would only say that there is none
isdefined(Main, :CUDA) && !Main.CUDA.functional() && Main.CUDA.functional(true)
const DEVICE = Seshat.seshat_device(:gpu)
const FOUND = Seshat.devices()[2]
const KIND = FOUND.device
const DATA = joinpath(pkgdir(Seshat), "test", "data")
println("Seshat ", pkgversion(Seshat), " on ", FOUND.name, " (", KIND, ") against ", Seshat.device_name(Seshat.cpu_device()))

# %% The settings tried
# The defaults, then every other choice of one setting of DeviceTuning, the others at their defaults
const SETTINGS = [
	"default" => (;),
	"vendor_convolution = false" => (vendor_convolution = false,),
	"smallest_vendor_map = 0" => (smallest_vendor_map = 0,),
	"encoder_attention = :batched" => (encoder_attention = :batched,),
	"decoder_attention = :per_line" => (decoder_attention = :per_line,),
	"decoder_room = 128" => (decoder_room = 128,),
	"decoder_growth = 4" => (decoder_growth = 4,),
	"lstm_step = :fused" => (lstm_step = :fused,),
	# the defaults again, timed last in the first round: how far two timings of the same settings differ
	"default, again" => (;),
]

# %% How each family is timed: on the CPU, then on the GPU under each setting
points(v) = [(Int(p[1]), Int(p[2])) for p in v]
whole_line(image, id = "l1") = (h = size(image, 3); w = size(image, 2);
	TextLine(id, [(0, h ÷ 2), (w - 1, h ÷ 2)], [(0, 0), (w - 1, 0), (w - 1, h - 1), (0, h - 1)], ""))
outcome(x::AbstractVector) = [p.text for p in x]
outcome(x) = ([(r.kind, r.boundary) for r in x.regions], [(l.baseline, l.boundary) for l in x.lines])

"""The output of `read(model)` and the median seconds of ROUNDS runs after it, fewer when one run takes over 30 seconds."""
function timed(read, model)
	start = time()
	output = outcome(read(model))
	rounds = time() - start > 30 ? 1 : ROUNDS
	output, median([@elapsed(read(model)) for _ in 1:rounds])
end

const ROWS = Dict{String, Any}[]

"""Whether `family` is timed: every family when SESHAT_FAMILIES is empty, otherwise those it names."""
timed_family(family) = isempty(FAMILIES) || any(f -> occursin(lowercase(f), lowercase(family)), FAMILIES)

function bench(read, family, load, work)
	timed_family(family) || return
	println("\n", family, ", ", work)
	try
		model = load()
		cpu_output, cpu_seconds = timed(read, model)
		on_gpu = Seshat.on_device(model, DEVICE)
		# The first run under each setting, untimed: it compiles, and gives the output compared with the CPU's
		outputs, errors, slowest = Dict{String, Any}(), Dict{String, String}(), 0.0
		for (setting, values) in SETTINGS
			try
				start = time()
				outputs[setting] = Seshat.with_device_tuning(() -> outcome(read(on_gpu)), KIND; values...)
				slowest = max(slowest, time() - start)
			catch e
				errors[setting] = first(sprint(showerror, e), 400)
			end
		end
		# Then rounds of one run under each setting, each round starting from the next setting, so that none is
		# timed first in every round while the GPU warms up
		working = [s for s in SETTINGS if !haskey(errors, first(s))]
		seconds = Dict(setting => Float64[] for (setting, _) in working)
		for turn in 1:(slowest > 30 ? 1 : ROUNDS), (setting, values) in circshift(working, 1 - turn)
			haskey(errors, setting) && continue
			try
				push!(seconds[setting], Seshat.with_device_tuning(() -> @elapsed(read(on_gpu)), KIND; values...))
			catch e
				errors[setting] = first(sprint(showerror, e), 400)
			end
		end
		for (setting, _) in SETTINGS
			row = Dict{String, Any}("family" => family, "work" => work, "setting" => setting, "cpu_seconds" => cpu_seconds)
			if haskey(errors, setting)
				row["error"] = errors[setting]
			else
				row["gpu_seconds"] = median(seconds[setting])
				row["speedup"] = cpu_seconds / row["gpu_seconds"]
				row["same_output"] = outputs[setting] == cpu_output
			end
			push!(ROWS, row)
			println("  ", rpad(setting, 32), haskey(row, "error") ? "error: " * row["error"] :
				string("CPU ", round(cpu_seconds; digits = 3), " s, GPU ", round(row["gpu_seconds"]; digits = 3), " s, ",
					round(row["speedup"]; digits = 2), " times, same output: ", row["same_output"]))
		end
	catch e
		push!(ROWS, Dict{String, Any}("family" => family, "work" => work, "setting" => "default", "error" => first(sprint(showerror, e), 400)))
		println("  error: ", first(sprint(showerror, e), 400))
	end
	GC.gc(true)
	write_results()
end

# %% How the results are written, to results.toml
function write_results()
	machine = Dict{String, Any}("gpu" => FOUND.name, "device" => string(KIND), "packages" => join(PACKAGES, ", "),
		"cpu" => Seshat.device_name(Seshat.cpu_device()), "threads" => Threads.nthreads(), "julia" => string(VERSION),
		"seshat" => string(pkgversion(Seshat)), "revision" => get(ENV, "SESHAT_REVISION", "main"), "rounds" => ROUNDS,
		"system" => string(Sys.KERNEL, " ", Sys.ARCH), "date" => string(Dates.now()))
	ismissing(FOUND.memory) || (machine["gpu_memory"] = FOUND.memory)
	open(joinpath(RESULTS, "results.toml"), "w") do io
		TOML.print(io, Dict("machine" => machine, "results" => ROWS); sorted = true)
	end
end

# %% The pages and lines of Seshat's tests that the families read
oldcyr = JSON.parsefile(joinpath(DATA, "oldcyr_kraken.json"))
page_oc = read_image(joinpath(DATA, oldcyr["image"]))
lines_oc = [TextLine("line_$(i)", points(l["baseline"]), points(l["boundary"]), "") for (i, l) in enumerate(oldcyr["lines"])]
trocr_image = read_image(joinpath(DATA, "trocr_line.png"))
trocr_lines = [whole_line(trocr_image, "l$i") for i in 1:8]
bangla = read_image(joinpath(DATA, "paddleocrvl_bangla.png"))
paddle = read_image(joinpath(DATA, "paddleocr_page.jpg"))
greek = read_image(joinpath(DATA, "greek_modern.png"))
parseq = read_image(joinpath(DATA, "parseq_50.png"))
koten = read_image(joinpath(DATA, "ndlkotenocr_page.jpg"))
doc = read_image(joinpath(DATA, "doclayout_page.jpg"))
println("The median of ", ROUNDS, " runs after one, for each family and setting")

# %% BLLA
bench(m -> segment(m, page_oc), "BLLA", () -> load_segmenter(:default_segmentation), "page")

# %% Kraken
bench(m -> recognise(m, page_oc, lines_oc), "Kraken (Old Cyrillic)", () -> load_model(:generic_old_cyrillic), "3 lines")

# %% PyLaia
bench(m -> recognise(m, trocr_image, trocr_lines), "PyLaia (Himanis)", () -> load_model(:himanis), "8 lines")

# %% TrOCR
bench(m -> recognise(m, trocr_image, trocr_lines), "TrOCR (TRIDIS v2)", () -> load_model(:tridis_v2), "8 lines")

# %% PaddleOCR-VL
bench(m -> recognise(m, bangla, [whole_line(bangla)]), "PaddleOCR-VL (Bangla)", () -> load_model(:paddleocr_vl_bangla), "3 lines as one")

# %% PP-OCRv6 detection
bench(m -> segment(m, paddle), "PP-OCRv6 detection", () -> load_segmenter(:pp_ocrv6_medium_det), "page")

# %% PP-OCRv6 recognition
paddle_lines = timed_family("PP-OCRv6 recognition") ? segment(load_segmenter(:pp_ocrv6_medium_det), paddle).lines : TextLine[]
bench(m -> recognise(m, paddle, paddle_lines), "PP-OCRv6 recognition", () -> load_model(:pp_ocrv6_medium_rec), "$(length(paddle_lines)) lines")

# %% PP-OCRv5 (Greek)
greek_lines = timed_family("PP-OCRv5 (Greek)") ? segment(load_segmenter(:pp_ocrv6_medium_det), greek).lines : TextLine[]
bench(m -> recognise(m, greek, greek_lines), "PP-OCRv5 (Greek)", () -> load_model(:ppocrv5_greek), "$(length(greek_lines)) lines")

# %% PARSeq (NDLOCR-Lite)
bench(m -> recognise(m, parseq, [whole_line(parseq)]), "PARSeq (NDLOCR-Lite)", () -> load_model(:ndlocr_lite), "1 line")

# %% RTMDet
bench(m -> segment(m, koten; text_direction = "vertical-rl"), "RTMDet (NDLkotenOCR-Lite)", () -> load_segmenter(:ndlkotenocr_lite_layout), "page")

# %% PARSeq (NDLkotenOCR-Lite)
koten_lines = timed_family("PARSeq (NDLkotenOCR-Lite)") ?
	segment(load_segmenter(:ndlkotenocr_lite_layout), koten; text_direction = "vertical-rl").lines : TextLine[]
bench(m -> recognise(m, koten, koten_lines), "PARSeq (NDLkotenOCR-Lite)", () -> load_model(:ndlkotenocr_lite), "$(length(koten_lines)) lines")

# %% PP-DocLayoutV4
bench(m -> segment(m, doc), "PP-DocLayoutV4", () -> load_segmenter(:pp_doclayoutv4), "page")

# %% The results
write_results()
println("\nDone: ", joinpath(RESULTS, "results.toml"))
