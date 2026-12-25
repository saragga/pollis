# Spherical Networks: Factsheet

The tabs, layers, inputs, names and actions of Spherical Networks at a glance.

## Tabs of Spherical Networks

| Tab | Data in the example | Network | Loss | Training and test |
|---|---|---|---|---|
| **Cosine Classifier** | The Palmer penguins of PollisDatasets.jl, three species, four features standardised | `Dense`, `Dense`, `CosineDense` | Cross-entropy of the species | 70% of the penguins, drawn at random, train; the others test |
| **Cities on the Globe** | The distances between 26 cities, rounded to the nearest 50 km, in radians of the Earth | `SphereEmbedding` on the sphere of dimension 2, in Float64 | Mean squared difference between the points' distances and those given | All pairs of cities |
| **Portfolio Compositions** | 600 simulated funds of three styles, their weights in eight asset classes, some of them zero | `CosineDense` on the square roots of the weights, with scale 1 | Minus the mean cosine between each fund and its style's prototype | The first 400 funds train, the other 200 test |

## Inputs of Spherical Networks

| Input | Tabs | Choices | What it sets |
|---|---|---|---|
| **Scale** | Cosine Classifier | 4, 8, 16 or 32 | The number `CosineDense` multiplies the cosines by before the softmax |
| **Learning Rate** | All | 0.001 to 0.1 | The step of Riemannian Adam and Adam |
| **Epochs** | All | 100 to 1000 | The number of steps, each on all the training data |

## Sphere Layers of RiemannianNetworks.jl

| Layer or function | Input | Output | Parameters and their manifold |
|---|---|---|---|
| `ToSphere()` | Vectors, one a column | Unit vectors | None |
| `sphere_distance(x, y)` | Two matrices of unit vectors | The great-circle distance between their columns | None |
| `CosineDense(in => out; scale)` | Vectors of length `in` | `out` scores, `scale` times a cosine | `out` unit vectors on a power of `Sphere(in - 1)` |
| `SphereEmbedding(n, d)` | Indices of items | Points of the sphere | n points on a power of `Sphere(d)` |

## Names Set by the Code of Spherical Networks

| Name | What it is |
|---|---|
| `model`, `ps`, `st` | The Lux model, its parameters and its state |
| `loss` | The loss, `loss(model, ps, st, data...)` |
| `data` | The arguments of the loss after the state: the training data |
| `state` | The Optimisers.jl state `riemannian_setup` makes |
| `losses` | The loss of each epoch |
| `features`, `species`, `classes_found`, `labels`, `targets`, `train`, `test`, `x` | The measurements, the species, their names, the species as numbers and as one-hot columns, the indices that train and test, and the standardised features (Cosine Classifier) |
| `predicted`, `W` | The class the network gives each penguin or fund, and the unit vectors of `CosineDense` (Cosine Classifier, Portfolio Compositions) |
| `names`, `real_points`, `D`, `earth`, `distances`, `fitted`, `errors` | The cities, their real points, the distances given, the Earth's radius in km, the function of the points' distances, those distances and their errors in km (Cities on the Globe) |
| `assets`, `styles`, `typical`, `weights`, `labels`, `x`, `prototypes` | The asset classes, the styles, the typical weights of the simulation, the funds' weights, their styles, the square roots of the weights and the prototype weights (Portfolio Compositions) |

## Actions of Spherical Networks

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Epoch** | All | The loss of each epoch, on a log scale when every loss is above zero |
| Visualise | **Cosines to the Species** | Cosine Classifier | For each test penguin, the cosine to its own species against the largest cosine to another |
| Visualise | **Places Found on the Map** | Cities on the Globe | The points found, turned onto the real places, beside them by longitude and latitude |
| Visualise | **Geodesics on a Globe** | Cities on the Globe | The shortest paths from the first city to the others, and a geodesic triangle with its angles and area |
| Visualise | **Prototypes of the Styles** | Portfolio Compositions | The prototype weights of each style in the eight asset classes, as a heatmap |
| Diagnose | **Weights on the Sphere** | Cosine Classifier, Portfolio Compositions | The length of each column of `CosineDense`'s weight |
| Diagnose | **Distance Errors by City** | Cities on the Globe | For each city, how far the distances of its point to the others are from those given, in km |
| Diagnose | **Funds Holding Nothing in an Asset** | Portfolio Compositions | The share misclassified among the funds with a weight of zero and among the others |
| Predict | **Species of New Measurements** | Cosine Classifier | The species and its probability for three penguins measured anew |
| Predict | **Place a New City From Its Distances** | Cities on the Globe | Lima placed on the sphere from its distances to the 26 cities, against its real place |
| Predict | **Style of New Funds** | Portfolio Compositions | The style of three new funds and their Bhattacharyya coefficient with each prototype |
| Compare | **Against an Ordinary Dense Layer** | Cosine Classifier | The same network with a dense layer in place of `CosineDense`, beside it |
| Compare | **Against Classical Scaling in the Plane** | Cities on the Globe | The same distances scaled into the plane, and the errors of the plane beside those of the sphere |
| Compare | **Against Log-Ratios** | Portfolio Compositions | The nearest mean of centred log-ratios, with the zeros replaced, beside the prototypes on the sphere |
| Interpret | **Angles Between the Prototypes** | Cosine Classifier, Portfolio Compositions | The angle on the sphere between each pair of `CosineDense`'s unit vectors |
| Interpret | **Found Against Real Places** | Cities on the Globe | Each city's latitude and longitude found from the distances, beside its real place |
| Interpret | **Optimisation on Riemannian Manifolds** | All | Opens that page |
| Interpret | **Manifold Learning** | All | Opens that page |
| Export | **Places to a CSV File** | Cities on the Globe | `cities-on-the-sphere.csv` in reports/riemannian-networks of the Pollis Cabinet |
| Export | **Prototypes to a CSV File** | Portfolio Compositions | `style-prototypes.csv` in the same folder |

## See Also

- [Overview](sph-overview.md) · [Networks on the Sphere](spheres.md) · [Weights on Manifolds](optimisation.md)
