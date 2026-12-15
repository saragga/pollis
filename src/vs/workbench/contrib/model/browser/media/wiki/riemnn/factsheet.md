# Riemannian Neural Networks: Factsheet

The tabs, layers, inputs, names and actions of Riemannian Neural Networks at a glance.

## Tabs of Riemannian Neural Networks

| Tab | Data in the example | Network | Loss | Training and test |
|---|---|---|---|---|
| **SPDNet** | Simulated EEG trials of two classes, 12 channels, a covariance per trial | `BiMap`, `ReEig`, `LogEig`, `SPDFlatten`, `Dense` | Cross-entropy of the classes | The first 180 trials train, the other 60 test |
| **Covariance Regimes** | Simulated daily returns of 6 assets in a calm and a turbulent regime, a covariance per 20-day window | `BiMap`, `ReEig`, `LogEig`, `SPDFlatten`, `Dense` | Cross-entropy of the regimes | The earlier 70% of the windows train, the later ones test |
| **Hyperbolic Embedding** | A tree of the market, its 11 sectors and some industries of each | `HyperbolicEmbedding` in the hyperbolic plane | Loss of Nickel and Kiela (2017) | All pairs of nodes |
| **Hyperbolic GCN** | Zachary's karate club, 34 members, from Graphs.jl | `ToPoincare`, two `HypGraphConv`, `HypActivation`, `FromPoincare`, `Dense` | Cross-entropy of the two leaders' clubs | The two leaders train, the other 32 members test |

## Inputs of Riemannian Neural Networks

| Input | Tabs | Choices | What it sets |
|---|---|---|---|
| **BiMap Output Size** | SPDNet, Covariance Regimes | 3, 4, 6 or 8 for SPDNet; 2, 3 or 4 for Covariance Regimes | The size of the matrices `BiMap` gives |
| **Curvature (c)** | Hyperbolic GCN | 0.25 to 4 | The Poincaré ball of curvature −c |
| **Learning Rate** | All | 0.001 to 0.1 | The step of Riemannian Adam and Adam |
| **Epochs** | All | 100 to 1000 | The number of steps, each on all the training data |

## Layers of RiemannianNetworks.jl

| Layer | Input | Output | Parameters and their manifold |
|---|---|---|---|
| `BiMap(n => p)` | SPD matrices of size n, stacked in a 3-dimensional array | SPD matrices of size p | Weight on the Stiefel manifold St(n, p) |
| `ReEig(; epsilon)` | SPD matrices | SPD matrices, eigenvalues at least `epsilon` | None |
| `LogEig()`, `PowEig(p)` | SPD matrices | Symmetric matrices | None |
| `SPDFlatten()` | Symmetric matrices of size p | Vectors of length p(p + 1) / 2 | None |
| `OrthDense(n => p, activation)` | Vectors | Vectors | Weight on St(n, p), Euclidean bias |
| `HypDense(n => p; c)` | Points of the Poincaré ball | Points of the Poincaré ball | Euclidean weight, bias in the tangent space at the origin |
| `HypGraphConv(n => p, A; c)` | Points of the ball, one a node | Points of the ball | Those of its `HypDense` |
| `HypActivation(f; c)`, `ToPoincare(; c)`, `FromPoincare(; c)` | Points or vectors | Points or vectors | None |
| `HyperbolicEmbedding(n, d)` | Indices of nodes | Points of the hyperboloid | n points on a power of `Hyperbolic(d)` |

## Names Set by the Code of Riemannian Neural Networks

| Name | What it is |
|---|---|
| `model`, `ps`, `st` | The Lux model, its parameters and its state |
| `loss` | The loss, `loss(model, ps, st, data...)` |
| `data` | The arguments of the loss after the state: the training data |
| `state` | The Optimisers.jl state `riemannian_setup` makes |
| `losses` | The loss of each epoch |
| `covariances`, `labels`, `targets`, `train`, `test` | The matrices, their classes as numbers and as one-hot columns, and the indices that train and test (SPDNet, Covariance Regimes) |
| `predicted` | The class the network gives each matrix or member (SPDNet, Covariance Regimes, Hyperbolic GCN) |
| `names`, `parent`, `depth`, `related`, `unrelated`, `D`, `from_centre` | The nodes, their parents and depths, the related pairs, the distances and each node's distance from the centre (Hyperbolic Embedding) |
| `graph`, `club`, `labelled`, `others`, `A`, `features`, `curvature` | The graph, the clubs, the members given and not given, the adjacency, the features and the curvature (Hyperbolic GCN) |

## Actions of Riemannian Neural Networks

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Epoch** | All | The loss of each epoch, on a log scale |
| Visualise | **Mean Covariance and the Difference** | SPDNet | The mean covariance of class 1 and how class 2's differs |
| Visualise | **Regimes and Predictions Over Time** | Covariance Regimes | The probability of turbulence against the turbulent days |
| Visualise | **Tree in the Poincaré Disc** | Hyperbolic Embedding | The tree drawn in the disc |
| Visualise | **Members in the Poincaré Disc** | Hyperbolic GCN | The members and their friendships drawn in the disc |
| Diagnose | **Weights on the Stiefel Manifold** | SPDNet, Covariance Regimes | Orthonormality and singular values of BiMap's weight |
| Diagnose | **Eigenvalues Lifted by ReEig** | SPDNet, Covariance Regimes | The eigenvalues after BiMap and how many ReEig lifts |
| Diagnose | **Points on the Hyperboloid** | Hyperbolic Embedding | Minkowski products against −1 |
| Diagnose | **How Well the Distances Rebuild the Tree** | Hyperbolic Embedding | Mean average precision |
| Diagnose | **Distance From the Boundary** | Hyperbolic GCN | How near the boundary the members lie, layer by layer |
| Predict | **Classes of New Trials** | SPDNet | The probability of class 2 for new trials |
| Predict | **Regime of the Last Days** | Covariance Regimes | The probability of turbulence on the last 10 days |
| Predict | **Club of Every Member** | Hyperbolic GCN | Each member's club, the network's and its probability |
| Compare | **Against the Minimum Distance to Mean** | SPDNet, Covariance Regimes | Shares misclassified by MDM and SPDNet |
| Compare | **Against a Network on Raw Covariances** | SPDNet, Covariance Regimes | Shares misclassified by a dense network and SPDNet |
| Compare | **Against a Euclidean Embedding** | Hyperbolic Embedding | Loss and mean average precision of both embeddings |
| Compare | **Against a Euclidean Graph Network** | Hyperbolic GCN | Members misclassified by both networks |
| Interpret | **Directions BiMap Keeps** | SPDNet | The ratio of the classes' variances along each column of BiMap's weight |
| Interpret | **Distance Between the Regimes** | Covariance Regimes | The distance between the regimes' means and their spreads |
| Interpret | **Nearest Nodes of Each Sector** | Hyperbolic Embedding | The three nodes nearest each sector |
| Interpret | **Members Near the Centre** | Hyperbolic GCN | The members nearest the centre of the disc |
| Interpret | **Optimisation on Riemannian Manifolds** | All | Opens that page |
| Interpret | **Manifold Learning** | All | Opens that page |
| Export | **Points to a CSV File** | Hyperbolic Embedding | `hyperbolic-embedding.csv` in reports/riemannian-networks of the Pollis Cabinet |
| Export | **Members to a CSV File** | Hyperbolic GCN | `karate-club.csv` in the same folder |

## See Also

- [Overview](overview.md) · [Networks of SPD Matrices](spd.md) · [Hyperbolic Embeddings and Graph Networks](hyperbolic.md) · [Weights on Manifolds](optimisation.md)
