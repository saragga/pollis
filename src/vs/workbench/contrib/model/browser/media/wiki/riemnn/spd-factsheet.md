# SPD Matrix Networks: Factsheet

The tabs, layers, inputs, names and actions of SPD Matrix Networks at a glance.

## Tabs of SPD Matrix Networks

| Tab | Data in the example | Network | Loss | Training and test |
|---|---|---|---|---|
| **SPDNet** | Simulated EEG trials of two classes, 12 channels, a covariance per trial | `BiMap`, `ReEig`, `LogEig`, `SPDFlatten`, `Dense` | Cross-entropy of the classes | The first 180 trials train, the other 60 test |
| **Covariance Regimes** | Simulated daily returns of 6 assets in a calm and a turbulent regime, a covariance per 20-day window | `BiMap`, `ReEig`, `LogEig`, `SPDFlatten`, `Dense` | Cross-entropy of the regimes | The earlier 70% of the windows train, the later ones test |

## Inputs of SPD Matrix Networks

| Input | Tabs | Choices | What it sets |
|---|---|---|---|
| **BiMap Output Size** | SPDNet, Covariance Regimes | 3, 4, 6 or 8 for SPDNet; 2, 3 or 4 for Covariance Regimes | The size of the matrices `BiMap` gives |
| **Learning Rate** | Both | 0.001 to 0.1 | The step of Riemannian Adam and Adam |
| **Epochs** | Both | 100 to 1000 | The number of steps, each on all the training data |

## SPD Layers of RiemannianNetworks.jl

| Layer | Input | Output | Parameters and their manifold |
|---|---|---|---|
| `BiMap(n => p)` | SPD matrices of size n, stacked in a 3-dimensional array | SPD matrices of size p | Weight on the Stiefel manifold St(n, p) |
| `ReEig(; epsilon)` | SPD matrices | SPD matrices, eigenvalues at least `epsilon` | None |
| `LogEig()`, `PowEig(p)` | SPD matrices | Symmetric matrices | None |
| `SPDFlatten()` | Symmetric matrices of size p | Vectors of length p(p + 1) / 2 | None |
| `OrthDense(n => p, activation)` | Vectors | Vectors | Weight on St(n, p), Euclidean bias |

## Names Set by the Code of SPD Matrix Networks

| Name | What it is |
|---|---|
| `model`, `ps`, `st` | The Lux model, its parameters and its state |
| `loss` | The loss, `loss(model, ps, st, data...)` |
| `data` | The arguments of the loss after the state: the training data |
| `state` | The Optimisers.jl state `riemannian_setup` makes |
| `losses` | The loss of each epoch |
| `covariances`, `labels`, `targets`, `train`, `test` | The matrices, their classes as numbers and as one-hot columns, and the indices that train and test |
| `predicted` | The class the network gives each matrix |

## Actions of SPD Matrix Networks

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Epoch** | Both | The loss of each epoch, on a log scale |
| Visualise | **Mean Covariance and the Difference** | SPDNet | The mean covariance of class 1 and how class 2's differs |
| Visualise | **Regimes and Predictions Over Time** | Covariance Regimes | The probability of turbulence against the turbulent days |
| Diagnose | **Weights on the Stiefel Manifold** | SPDNet, Covariance Regimes | Orthonormality and singular values of BiMap's weight |
| Diagnose | **Eigenvalues Lifted by ReEig** | SPDNet, Covariance Regimes | The eigenvalues after BiMap and how many ReEig lifts |
| Predict | **Classes of New Trials** | SPDNet | The probability of class 2 for new trials |
| Predict | **Regime of the Last Days** | Covariance Regimes | The probability of turbulence on the last 10 days |
| Compare | **Against the Minimum Distance to Mean** | SPDNet, Covariance Regimes | Shares misclassified by MDM and SPDNet |
| Compare | **Against a Network on Raw Covariances** | SPDNet, Covariance Regimes | Shares misclassified by a dense network and SPDNet |
| Interpret | **Directions BiMap Keeps** | SPDNet | The ratio of the classes' variances along each column of BiMap's weight |
| Interpret | **Distance Between the Regimes** | Covariance Regimes | The distance between the regimes' means and their spreads |
| Interpret | **Optimisation on Riemannian Manifolds** | Both | Opens that page |
| Interpret | **Manifold Learning** | Both | Opens that page |

## See Also

- [Overview](spd-overview.md) · [Networks of SPD Matrices](spd.md) · [Weights on Manifolds](optimisation.md)
