# Flows on Manifolds: Factsheet

The tabs, tools, inputs, names and actions of Flows on Manifolds at a glance.

## Tabs of Flows on Manifolds

| Tab | Manifold | Data in the example | Network input | Scored by |
|---|---|---|---|---|
| **Global Earthquakes** | The sphere, `Sphere(2)` | The 3,729 earthquakes of magnitude 6 or more of 2000 to 2024, `earthquake_epicentres` of PollisDatasets.jl; four in five train | The point and the time, 4 numbers | Distance along the Earth from each test earthquake to the nearest sample, and back |
| **Orientations** | The rotations, `Rotations(3)` | 3000 orientations of a regular tetrahedron, round its 12 symmetric orientations with a spread of about 5 degrees | The nine entries and the time, 10 numbers | Share of samples within 15 degrees of a symmetric orientation, and samples near each |
| **Torsion Angles** | The torus, `Torus(2)` | 4000 pairs of angles phi and psi, simulated in three regions with shares of 55%, 35% and 10% | Cosines and sines of the angles and the time, 5 numbers | Share of samples in each region |

## Inputs of Flows on Manifolds

| Input | Choices | What it sets |
|---|---|---|
| **Learning Rate** | 0.0005 to 0.005 | The step of Adam |
| **Training Steps** | 1000 to 10000 | The number of steps, each on 512 data points, 512 uniform points and 512 times |
| **Integration Steps** | 25 to 200 | The number of Euler steps along the exponential map when samples are drawn |

## Tools of RiemannianNetworks.jl in Flows on Manifolds

| Name | Input | Output |
|---|---|---|
| `uniform_points(rng, M, n)` | A random number generator, a manifold, a number | n uniform points of the manifold |
| `flow_path(M, x0, x1, t)` | Starting points, data points, times | The points of the geodesics at those times, and their velocities |
| `flow_features(M, x)` | Points | Their coordinates as inputs of a network |
| `tangent_projection(M, x, v)` | Points and vectors | The vectors made tangent at the points (on the sphere; unchanged elsewhere) |
| `flow_step(M, x, v, h)` | Points, velocities, a step | The points moved along the exponential map |
| `flow_sample(field, M, x0; steps)` | A function `field(x, t)`, a manifold, starting points | The points at time 1, after `steps` Euler steps |

## Names Set by the Code of Flows on Manifolds

| Name | What it is |
|---|---|
| `model`, `ps`, `st` | The Lux model, its parameters and its state |
| `loss`, `state`, `losses` | The loss, the Optimisers.jl state and the loss of each step |
| `M` | The manifold |
| `field`, `samples` | The learnt velocities as a function of the points and the time, and the samples drawn |
| `table`, `points`, `train`, `test`, `uniform`, `nearest`, `earth` | The catalogue, the epicentres as unit vectors, the earthquakes that train and test, as many uniform points, the distance from each point to the nearest of others, and the radius of the Earth in km (Global Earthquakes) |
| `symmetries`, `pose`, `orientations`, `angles`, `nearest_symmetry`, `offsets` | The 12 symmetries, the object's pose, the data, the angle from each sample to each symmetric orientation, the nearest one and the angle to it in degrees (Orientations) |
| `regions`, `labels`, `angles`, `found`, `region_of`, `wrap_degrees` | The three regions, the region of each simulated pair, the pairs, the region of each sample, the function that finds it, and the wrapping of degrees into [-180, 180) (Torsion Angles) |

## Actions of Flows on Manifolds

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Step** | All | The loss of each step and its mean over the last 100 |
| Visualise | **Earthquakes on a Map** | Global Earthquakes | The test earthquakes and the samples by longitude and latitude |
| Visualise | **Axis-Angle Vectors** | Orientations | 1000 orientations and the samples as points of the ball of radius pi |
| Visualise | **Ramachandran Plot** | Torsion Angles | The simulated angles and the samples, phi against psi |
| Diagnose | **Samples on the Manifold** | All | Whether the samples are unit vectors, rotations or angles in [-pi, pi) |
| Diagnose | **Integration Steps** | All | The samples' score with 5 to 200 Euler steps |
| Predict | **New Earthquakes** | Global Earthquakes | Ten new epicentres with the place of the nearest earthquake of the catalogue |
| Predict | **New Orientations** | Orientations | Five new orientations and their angle to the nearest symmetric one |
| Predict | **New Torsion Angles** | Torsion Angles | Ten new pairs of angles and their regions |
| Compare | **Against a Flow in Flat Space** | All | The same network trained along straight lines in the flat space around the manifold, beside the flow on it |
| Interpret | **Samples by Latitude** | Global Earthquakes | The shares of test earthquakes, samples and uniform points in bands of 30 degrees |
| Interpret | **Samples by Symmetry** | Orientations | The share and spread of the data and the samples round each symmetric orientation |
| Interpret | **Spread of Each Region** | Torsion Angles | The circular mean and spread of phi and psi in each region, simulated and sampled |
| Interpret | **Optimisation on Riemannian Manifolds** | All | Opens that page |
| Interpret | **Manifold Learning** | All | Opens that page |
| Export | **Samples to a CSV File** | All | `flow-earthquakes.csv`, `flow-orientations.csv` or `flow-torsions.csv` in reports/riemannian-networks of the Pollis Cabinet |

## See Also

- [Overview](flow-overview.md) · [Flow Matching on Manifolds](flowmatching.md)
