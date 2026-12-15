# Hyperbolic Networks: Factsheet

The tabs, layers, inputs, names and actions of Hyperbolic Networks at a glance.

## Tabs of Hyperbolic Networks

| Tab | Data in the example | Network | Loss | Training and test |
|---|---|---|---|---|
| **Hyperbolic Embedding** | A tree of the market, its 11 sectors and some industries of each | `HyperbolicEmbedding` in the hyperbolic plane | Loss of Nickel and Kiela (2017) | All pairs of nodes |
| **Hyperbolic GCN** | Zachary's karate club, 34 members, from Graphs.jl | `ToPoincare`, two `HypGraphConv`, `HypActivation`, `FromPoincare`, `Dense` | Cross-entropy of the two leaders' clubs | The two leaders train, the other 32 members test |

## Inputs of Hyperbolic Networks

| Input | Tabs | Choices | What it sets |
|---|---|---|---|
| **Curvature (c)** | Hyperbolic GCN | 0.25 to 4 | The Poincaré ball of curvature −c |
| **Learning Rate** | Both | 0.001 to 0.1 | The step of Riemannian Adam and Adam |
| **Epochs** | Both | 100 to 1000 | The number of steps, each on all the training data |

## Hyperbolic Layers of RiemannianNetworks.jl

| Layer | Input | Output | Parameters and their manifold |
|---|---|---|---|
| `HypDense(n => p; c)` | Points of the Poincaré ball | Points of the Poincaré ball | Euclidean weight, bias in the tangent space at the origin |
| `HypGraphConv(n => p, A; c)` | Points of the ball, one a node | Points of the ball | Those of its `HypDense` |
| `HypActivation(f; c)`, `ToPoincare(; c)`, `FromPoincare(; c)` | Points or vectors | Points or vectors | None |
| `HyperbolicEmbedding(n, d)` | Indices of nodes | Points of the hyperboloid | n points on a power of `Hyperbolic(d)` |

## Names Set by the Code of Hyperbolic Networks

| Name | What it is |
|---|---|
| `model`, `ps`, `st` | The Lux model, its parameters and its state |
| `loss` | The loss, `loss(model, ps, st, data...)` |
| `data` | The arguments of the loss after the state: the training data |
| `state` | The Optimisers.jl state `riemannian_setup` makes |
| `losses` | The loss of each epoch |
| `predicted` | The club the network gives each member (Hyperbolic GCN) |
| `names`, `parent`, `depth`, `related`, `unrelated`, `D`, `from_centre` | The nodes, their parents and depths, the related pairs, the distances and each node's distance from the centre (Hyperbolic Embedding) |
| `graph`, `club`, `labelled`, `others`, `A`, `features`, `curvature` | The graph, the clubs, the members given and not given, the adjacency, the features and the curvature (Hyperbolic GCN) |

## Actions of Hyperbolic Networks

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Epoch** | Both | The loss of each epoch, on a log scale |
| Visualise | **Tree in the Poincaré Disc** | Hyperbolic Embedding | The tree drawn in the disc |
| Visualise | **Members in the Poincaré Disc** | Hyperbolic GCN | The members and their friendships drawn in the disc |
| Diagnose | **Points on the Hyperboloid** | Hyperbolic Embedding | Minkowski products against −1 |
| Diagnose | **How Well the Distances Rebuild the Tree** | Hyperbolic Embedding | Mean average precision |
| Diagnose | **Distance From the Boundary** | Hyperbolic GCN | How near the boundary the members lie, layer by layer |
| Predict | **Club of Every Member** | Hyperbolic GCN | Each member's club, the network's and its probability |
| Compare | **Against a Euclidean Embedding** | Hyperbolic Embedding | Loss and mean average precision of both embeddings |
| Compare | **Against a Euclidean Graph Network** | Hyperbolic GCN | Members misclassified by both networks |
| Interpret | **Nearest Nodes of Each Sector** | Hyperbolic Embedding | The three nodes nearest each sector |
| Interpret | **Members Near the Centre** | Hyperbolic GCN | The members nearest the centre of the disc |
| Interpret | **Optimisation on Riemannian Manifolds** | Both | Opens that page |
| Interpret | **Manifold Learning** | Both | Opens that page |
| Export | **Points to a CSV File** | Hyperbolic Embedding | `hyperbolic-embedding.csv` in reports/riemannian-networks of the Pollis Cabinet |
| Export | **Members to a CSV File** | Hyperbolic GCN | `karate-club.csv` in the same folder |

## See Also

- [Overview](hyp-overview.md) · [Hyperbolic Embeddings and Graph Networks](hyperbolic.md) · [Weights on Manifolds](optimisation.md)
