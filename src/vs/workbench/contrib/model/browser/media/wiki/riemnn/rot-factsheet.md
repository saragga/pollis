# Rotation Networks (SO(3)): Factsheet

The tabs, layers, inputs, names and actions of Rotation Networks (SO(3)) at a glance.

## Tabs of Rotation Networks (SO(3))

| Tab | Data in the example | Network | Loss | Training and test |
|---|---|---|---|---|
| **Point Cloud Alignment** | A shape of three blobs, a reference cloud of 300 points and a scan of 300 others, turned by an unknown rotation, with noise | `RotationLayer`, in Float64 | Chamfer distance between the turned scan and the reference | The two clouds; the best of several random starts is kept |
| **Pose Regression** | 12 markers of an object and 2500 views of it, each turned by a random rotation, with noise | `Dense`, `Dense`, `ToRotation` | Mean angle between the rotations given and the true ones | The first 2000 views train, the other 500 test |
| **Vector Neurons** | Point clouds of 64 points of four kinds of shape, 60 of each, two vectors at each point | `VNLinear`, `VNReLU`, `VNLinear`, `VNReLU`, `VNInvariant`, a mean over the points, `Dense` | Cross-entropy of the kinds | The upright shapes train; the same number of shapes, turned at random, test |

## Inputs of Rotation Networks (SO(3))

| Input | Tabs | Choices | What it sets |
|---|---|---|---|
| **Noise** | Point Cloud Alignment, Pose Regression | 0 to 0.1 | The standard deviation of the noise on each coordinate of the scan or of the markers |
| **Starts** | Point Cloud Alignment | 1, 4, 8 or 16 | The number of random rotations training starts from |
| **Channels** | Vector Neurons | 8, 16 or 32 | The number of vectors Vector Neurons keep at each point |
| **Learning Rate** | All | 0.001 to 0.1 | The step of Riemannian Adam and Adam |
| **Epochs** | All | 100 to 1000 | The number of steps, each on all the training data |

## Rotation Layers of RiemannianNetworks.jl

| Layer or function | Input | Output | Parameters and their manifold |
|---|---|---|---|
| `rotation_exp(w)`, `rotation_log(R)` | An axis-angle vector, or a rotation | A rotation, or an axis-angle vector | None |
| `rotation_angle(R1, R2)` | Two rotations, or two arrays of 3 × 3 × n | The angle between them, between 0 and pi | None |
| `ToRotation()` | Six numbers in each column | Rotations, 3 × 3 × n | None |
| `RotationLayer()` | Points, 3 × n | The points turned | A rotation on `Rotations(3)` |
| `VNLinear(in => out)` | `in` vectors at each point, in × 3 × points | `out` vectors at each point | A Euclidean weight of out × in |
| `VNReLU(channels)` | Vectors at each point | Vectors at each point | A Euclidean weight of channels × channels, 1 × channels when shared, that makes the directions |
| `VNInvariant(channels)` | Vectors at each point | Features that do not change with a rotation | A Euclidean weight of 3 × channels |

## Names Set by the Code of Rotation Networks (SO(3))

| Name | What it is |
|---|---|
| `model`, `ps`, `st` | The Lux model, its parameters and its state |
| `loss` | The loss, `loss(model, ps, st, data...)` |
| `data` | The arguments of the loss after the state: the training data |
| `state` | The Optimisers.jl state `riemannian_setup` makes |
| `losses` | The loss of each epoch (of the best start, in Point Cloud Alignment) |
| `truth`, `reference`, `scan`, `chamfer`, `finals`, `found`, `R`, `aligned` | The true rotation, the two clouds, the chamfer distance, the distance and the rotation each start reached, the rotation kept and the scan it turns (Point Cloud Alignment) |
| `markers`, `rotations`, `seen`, `x`, `y`, `train`, `test`, `predicted`, `errors` | The markers, the true rotations, the coordinates seen, the network's input and targets, the views that train and test, the rotations given and their errors in degrees (Pose Regression) |
| `kinds`, `labels`, `clouds`, `turned`, `vectors`, `x`, `x_turned`, `targets`, `predicted`, `predicted_turned` | The kinds of shape, their numbers, the upright and turned clouds, the function of the two vectors at each point, its output for both, the one-hot kinds and the kinds given to both (Vector Neurons) |

## Actions of Rotation Networks (SO(3))

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Epoch** | All | The loss of each epoch, on a log scale |
| Visualise | **Scan Before and After** | Point Cloud Alignment | The reference and the scan, before and after the rotation found |
| Visualise | **Errors of the Test Views** | Pose Regression | A histogram of the angle between the rotation given and the true one, for each test view |
| Visualise | **Shapes Upright and Turned** | Vector Neurons | One shape of each kind, upright as in training and turned as in the test |
| Diagnose | **Rotations on SO(3)** | Point Cloud Alignment, Pose Regression | Whether the rotations are orthogonal with determinant 1 |
| Diagnose | **Chamfer Distance of Each Start** | Point Cloud Alignment | The chamfer distance each start reached and how far its rotation is from the true one |
| Diagnose | **Invariance Under Rotation** | Vector Neurons | How much the scores of 20 shapes change when the shapes are turned |
| Predict | **Rotations of New Views** | Pose Regression | The rotation given for five new views, and its angle to the true one |
| Predict | **Kinds of New Shapes** | Vector Neurons | The kind and its probability for eight new shapes turned at random |
| Compare | **Against Kabsch With Paired Points** | Point Cloud Alignment | The rotation of Kabsch from paired points, beside the one found without pairs |
| Compare | **Against Quaternions** | Pose Regression | The same network giving a quaternion in place of six numbers, beside it |
| Compare | **Against a Usual Point Network** | Vector Neurons | A point network that does not turn with the shape, trained on the same upright shapes, beside Vector Neurons |
| Interpret | **Axis and Angle of the Rotation** | Point Cloud Alignment | The rotation found as an axis and an angle, beside the true one |
| Interpret | **Views With the Largest Errors** | Pose Regression | The five test views the network gets least right, and how far each is turned |
| Interpret | **Shapes Confused** | Vector Neurons | The kinds given to the turned test shapes, for each true kind |
| Interpret | **Optimisation on Riemannian Manifolds** | All | Opens that page |
| Interpret | **Manifold Learning** | All | Opens that page |
| Export | **Aligned Scan to a CSV File** | Point Cloud Alignment | `aligned-scan.csv` and `rotation-found.csv` in reports/riemannian-networks of the Pollis Cabinet |
| Export | **Rotations to a CSV File** | Pose Regression | `poses.csv` in the same folder |

## See Also

- [Overview](rot-overview.md) · [Rotations and Vector Neurons](rotations.md) · [Weights on Manifolds](optimisation.md)
