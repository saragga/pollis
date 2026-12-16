# Mixed-Curvature Networks: Factsheet

The tabs, tools, inputs, names and actions of Mixed-Curvature Networks at a glance.

## Tabs of Mixed-Curvature Networks

| Tab | Graph in the example | Embedding | Loss | Printed |
|---|---|---|---|---|
| **Trees and Rings** | A binary tree of 15 nodes at each of 12 places round a ring, 180 nodes, each joined to its parent, its children and its copies at the next places | `ProductEmbedding` of the Signature chosen, in Float64 | Mean of \|(embedded distance / graph distance)² − 1\| over all pairs | Loss, distortion, mean average precision, curvatures learnt |
| **Curvature of a Graph** | Zachary's karate club from Graphs.jl, 34 members and 78 friendships | The same | The same | The curvature from triangles, then the same |

## Inputs of Mixed-Curvature Networks

| Input | Choices | What it sets |
|---|---|---|
| **Signature** | H4, S4, E4, H2 × S2, H2 × E2 | The factors of the product and their dimensions, four in all |
| **Learning Rate** | 0.001 to 0.05 | The step of Riemannian Adam and Adam |
| **Epochs** | 500 to 3000 | The number of steps, each on every pair of nodes |

## Tools of RiemannianNetworks.jl in Mixed-Curvature Networks

| Name | Input | Output | Parameters and their manifold |
|---|---|---|---|
| `ProductEmbedding(n; hyperbolic, spherical, euclidean, curvature)` | A pair of vectors of nodes `(i, j)` | The distance between each pair | Points on a power of `Hyperbolic`, a power of `Sphere` and a Euclidean array; with `curvature`, two Euclidean scales |
| `product_distances(model, ps, i, j)` | The model, its parameters and two vectors of nodes | Each factor's part of the distances | None |
| `product_curvatures(model, ps)` | The model and its parameters | The curvature of each curved factor | None |
| `triangle_curvature(D, A)` | Distances along the graph and the adjacency | The curvature at each node, `NaN` for nodes with fewer than two neighbours | None |

## Names Set by the Code of Mixed-Curvature Networks

| Name | What it is |
|---|---|
| `model`, `ps`, `st` | The Lux model, its parameters and its state |
| `loss` | The loss, `loss(model, ps, st, i, j, d)` |
| `A`, `D`, `n` | The adjacency, the distances along the graph and the number of nodes |
| `i`, `j`, `d`, `data` | The pairs of nodes, their distances along the graph, and the three together |
| `state`, `losses` | The Optimisers.jl state and the loss of each epoch |
| `fitted`, `F` | The embedded distance of each pair, and the same as a symmetric matrix |
| `mean_average_precision` | The function that scores the neighbourhoods |
| `tree`, `ring`, `node` | The size of the tree, the number of places round the ring, and the number of a node from its place in the tree and round the ring (Trees and Rings) |
| `graph`, `curvature`, `known` | The Graphs.jl graph, the curvature at each member and the members that have one (Curvature of a Graph) |

## Actions of Mixed-Curvature Networks

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Loss by Epoch** | All | The loss of each epoch, on a log scale |
| Visualise | **Distances Against the Graph's** | All | Each pair's embedded distance against its distance along the graph |
| Visualise | **Curvature of the Graph** | All | A histogram of the curvature from triangles at each node |
| Diagnose | **Points on Their Factors** | All | Whether the points lie on the hyperboloid and the sphere |
| Diagnose | **Distortion by Distance** | All | The distortion of the pairs at each distance along the graph |
| Predict | **Nearest Nodes in the Embedding** | All | The five nodes nearest three nodes, with their distance along the graph |
| Compare | **Against the Other Signatures** | All | The distortion, precision and curvatures of every signature, trained as long |
| Interpret | **Where the Distortion Lies** | Trees and Rings | The distortion within a copy of the tree, round the ring and elsewhere |
| Interpret | **Members by Curvature** | Curvature of a Graph | The members where the friendships branch most and close most |
| Interpret | **Optimisation on Riemannian Manifolds** | All | Opens that page |
| Interpret | **Manifold Learning** | All | Opens that page |
| Export | **Embedding to a CSV File** | All | `mixed-curvature-embedding.csv` in reports/riemannian-networks of the Pollis Cabinet |

## See Also

- [Overview](mix-overview.md) · [Products of Manifolds](products.md) · [Weights on Manifolds](optimisation.md)
