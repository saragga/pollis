# Rigid Motion Networks (SO(3) and SE(3)): Factsheet

The tabs, layers, inputs, names and actions of Rigid Motion Networks (SO(3) and SE(3)) at a glance.

## Tabs of Rigid Motion Networks (SO(3) and SE(3))

| Tab | Data in the example | Network | Loss | Training and test |
|---|---|---|---|---|
| **Point Cloud Alignment** | A shape of three blobs, a reference cloud of 300 points and a scan of 300 others, turned by an unknown rotation, with noise | `RotationLayer`, in Float64 | Chamfer distance between the turned scan and the reference | The two clouds; the best of several random starts is kept |
| **Pose Regression** | 12 markers of an object and 2500 views of it, each turned by a random rotation, with noise | `Dense`, `Dense`, `ToRotation` | Mean angle between the rotations given and the true ones | The first 2000 views train, the other 500 test |
| **Vector Neurons** | Point clouds of 64 points of four kinds of shape, 60 of each, two vectors at each point | `VNLinear`, `VNReLU`, `VNLinear`, `VNReLU`, `VNInvariant`, a mean over the points, `Dense` | Cross-entropy of the kinds | The upright shapes train; the same number of shapes, turned at random, test |
| **Camera Pose** | 12 markers of an object and 3000 photographs of it from 4 to 6 m away, each from a random direction, the markers' places in the image with noise | `Dense`, `Dense`, `Dense`, `ToPose` | Mean angle between the rotations given and the true ones, plus the mean distance between the translations | The first 2500 photographs train, the other 500 test |
| **Particle Dynamics** | 1500 systems of 5 charged particles, their positions, velocities and charges at the start and their positions after 1000 steps of their motion | Four `EGNNConv` layers with velocities and the products of the charges on the edges | Mean squared error of the positions at the end | The first 1000 systems train, in batches of 100; the other 500 test |

## Inputs of Rigid Motion Networks (SO(3) and SE(3))

| Input | Tabs | Choices | What it sets |
|---|---|---|---|
| **Noise** | Point Cloud Alignment, Pose Regression | 0 to 0.1 | The standard deviation of the noise on each coordinate of the scan or of the markers |
| **Starts** | Point Cloud Alignment | 1, 4, 8 or 16 | The number of random rotations training starts from |
| **Image Noise (Pixels)** | Camera Pose | 0, 1, 2 or 5 | The standard deviation of the noise on each marker's place in the photograph, for a focal length of 1000 pixels |
| **Channels** | Vector Neurons, Particle Dynamics | 8 to 64 | The number of vectors Vector Neurons keep at each point, or the features and hidden units of each `EGNNConv` |
| **Learning Rate** | All | 0.001 to 0.1 | The step of Riemannian Adam and Adam |
| **Epochs** | All | 100 to 1000 | The number of passes through all the training data |

## Rotation and Rigid Motion Layers of RiemannianNetworks.jl

| Layer or function | Input | Output | Parameters and their manifold |
|---|---|---|---|
| `rotation_exp(w)`, `rotation_log(R)` | An axis-angle vector, or a rotation | A rotation, or an axis-angle vector | None |
| `rotation_angle(R1, R2)` | Two rotations, or two arrays of 3 × 3 × n | The angle between them, between 0 and pi | None |
| `ToRotation()` | Six numbers in each column | Rotations, 3 × 3 × n | None |
| `RotationLayer()` | Points, 3 × n | The points turned | A rotation on `Rotations(3)` |
| `VNLinear(in => out)` | `in` vectors at each point, in × 3 × points | `out` vectors at each point | A Euclidean weight of out × in |
| `VNReLU(channels)` | Vectors at each point | Vectors at each point | A Euclidean weight of channels × channels, 1 × channels when shared, that makes the directions |
| `VNInvariant(channels)` | Vectors at each point | Features that do not change with a rotation | A Euclidean weight of 3 × channels |
| `pose_exp(xi)`, `pose_log(P)`, `pose_inverse(P)` | Six numbers, or a pose | A pose, 4 × 4, or six numbers, or the inverse pose | None |
| `ToPose()` | Nine numbers in each column | Poses, 4 × 4 × n | None |
| `RigidMotionLayer()` | Points, 3 × n | The points turned and moved | A rotation on `Rotations(3)` and a Euclidean translation |
| `EGNNConv(in => out)` | A named tuple of `h`, in × n × graphs, `x`, 3 × n × graphs, and optionally `v` and `e` | `h`, out × n × graphs, and `x` moved; `v` and `e` passed on | Euclidean weights of four small networks |

## Names Set by the Code of Rigid Motion Networks (SO(3) and SE(3))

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
| `markers`, `camera_pose`, `project`, `poses`, `seen`, `x`, `y`, `train`, `test`, `place`, `predicted`, `angles`, `distances` | The markers, a function drawing a camera's pose, the pinhole projection, the true poses, the places seen, the network's input and targets, the photographs that train and test, the camera's place from a pose, the poses given, and the errors of the rotation in degrees and of the place in metres (Camera Pose) |
| `simulate`, `start`, `velocity`, `charges`, `finish`, `train`, `test`, `features`, `pairs`, `inputs`, `predicted` | The simulation, the positions and velocities at the start, the charges, the positions at the end, the systems that train and test, the speeds, the products of the charges, the input of the network for some systems, and the positions given for the test systems (Particle Dynamics) |

## Actions of Rigid Motion Networks (SO(3) and SE(3))

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Epoch** | All | The loss of each epoch, on a log scale |
| Visualise | **Scan Before and After** | Point Cloud Alignment | The reference and the scan, before and after the rotation found |
| Visualise | **Errors of the Test Views** | Pose Regression | A histogram of the angle between the rotation given and the true one, for each test view |
| Visualise | **Shapes Upright and Turned** | Vector Neurons | One shape of each kind, upright as in training and turned as in the test |
| Visualise | **Cameras Around the Object** | Camera Pose | The markers, and the true place and the place given of 20 test cameras |
| Visualise | **Particles of a Test System** | Particle Dynamics | Each particle at the start, its true place at the end and the place given |
| Diagnose | **Rotations on SO(3)** | Point Cloud Alignment, Pose Regression | Whether the rotations are orthogonal with determinant 1 |
| Diagnose | **Chamfer Distance of Each Start** | Point Cloud Alignment | The chamfer distance each start reached and how far its rotation is from the true one |
| Diagnose | **Invariance Under Rotation** | Vector Neurons | How much the scores of 20 shapes change when the shapes are turned |
| Diagnose | **Poses on SE(3)** | Camera Pose | Whether the poses given are rigid motions: rotations with determinant 1 and a last row of 0 0 0 1 |
| Diagnose | **Equivariance Under E(3)** | Particle Dynamics | Whether the positions given turn, mirror and move with the test systems |
| Predict | **Rotations of New Views** | Pose Regression | The rotation given for five new views, and its angle to the true one |
| Predict | **Kinds of New Shapes** | Vector Neurons | The kind and its probability for eight new shapes turned at random |
| Predict | **Poses of New Photographs** | Camera Pose | The pose given for five new photographs, and how far its rotation and place are from the true ones |
| Predict | **Positions in a New System** | Particle Dynamics | The true and given positions at the end of a new system of five particles |
| Compare | **Against Kabsch With Paired Points** | Point Cloud Alignment | The rotation of Kabsch from paired points, beside the one found without pairs |
| Compare | **Against Quaternions** | Pose Regression | The same network giving a quaternion in place of six numbers, beside it |
| Compare | **Against a Usual Point Network** | Vector Neurons | A point network that does not turn with the shape, trained on the same upright shapes, beside Vector Neurons |
| Compare | **Against Refinement on SE(3)** | Camera Pose | Each pose given, refined by Gauss-Newton steps of `pose_exp` on SE(3), beside the network's |
| Compare | **Against a Usual Network** | Particle Dynamics | A dense network on the same inputs, trained as long, beside `EGNNConv`, on the test systems as they are and turned |
| Interpret | **Axis and Angle of the Rotation** | Point Cloud Alignment | The rotation found as an axis and an angle, beside the true one |
| Interpret | **Views With the Largest Errors** | Pose Regression | The five test views the network gets least right, and how far each is turned |
| Interpret | **Shapes Confused** | Vector Neurons | The kinds given to the turned test shapes, for each true kind |
| Interpret | **Errors by Distance** | Camera Pose | The errors of the test photographs by the camera's distance from the object |
| Interpret | **Errors by Speed** | Particle Dynamics | The error of each test particle's end by how fast it moved at the start |
| Interpret | **Optimisation on Riemannian Manifolds** | All | Opens that page |
| Interpret | **Manifold Learning** | All | Opens that page |
| Export | **Aligned Scan to a CSV File** | Point Cloud Alignment | `aligned-scan.csv` and `rotation-found.csv` in reports/riemannian-networks of the Pollis Cabinet |
| Export | **Rotations to a CSV File** | Pose Regression | `poses.csv` in the same folder |
| Export | **Camera Places to a CSV File** | Camera Pose | `camera-poses.csv` in the same folder |
| Export | **Positions to a CSV File** | Particle Dynamics | `particles.csv` in the same folder |

## See Also

- [Overview](rot-overview.md) · [Rotations and Vector Neurons](rotations.md) · [Rigid Motions and Equivariant Graph Networks](rigid.md) · [Weights on Manifolds](optimisation.md)
