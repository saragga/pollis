# Products of Manifolds

Products of hyperbolic spaces, spheres and flat spaces as places to embed graphs, how `ProductEmbedding` of RiemannianNetworks.jl learns their curvatures, how an embedding is scored, and how `triangle_curvature` estimates the curvature of a graph, as used in the Trees and Rings and Curvature of a Graph tabs of Mixed-Curvature Networks.

## What Is a Product of Manifolds?

A product of manifolds is a space whose points are tuples, one point of each factor. A point of a hyperbolic plane times a sphere S2 is a pair: a point of the hyperbolic plane and a point of the sphere. The distance between two points of a product is the square root of the sum of the squares of the distances in each factor, so each factor adds its own geometry and none overrides the others. A product of curved factors has a curvature that changes with the direction: in a hyperbolic plane times a sphere, moving within the first factor meets negative curvature and moving within the second meets positive curvature. [Gu, Sala, Gunel and Ré (2019)](#ref-GSGR2019a) proposed such products as spaces for embeddings, so that one embedding can hold parts of a graph that branch and parts that close in cycles. The geometry of products, their tangent spaces and their exponential maps, follows from that of the factors, as in [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b).

## Why Do Graphs Need More Than One Curvature?

Each kind of space suits one kind of graph. A hyperbolic space holds trees with little distortion, because the room within a given distance grows exponentially, as the number of nodes of a tree does with depth: this is why the embeddings of [Nickel and Kiela (2017)](#ref-NK2017a) place hierarchies there. A sphere holds cycles, which close on themselves as great circles do. A flat space holds grids and lattices. Real graphs mix these: a hierarchy that repeats each month, a network of hubs joined in a ring, a social network with communities that branch and friendships that close in triangles. A product with one factor of each kind can give each structure the factor that suits it, where a single space has to compromise between them.

## What Is the Signature of a Product?

The signature of a product is the list of its factors and their dimensions, such as H2 × S2, a hyperbolic plane times a two-dimensional sphere, or H2 × E2, a hyperbolic plane times a flat plane. The signatures of Mixed-Curvature Networks all have four dimensions, so that they compare like with like: H4, S4 and E4 are single spaces, and H2 × S2 and H2 × E2 are products. `ProductEmbedding(n; hyperbolic, spherical, euclidean)` takes the dimension of each factor, and 0 leaves a factor out. The hyperbolic points lie on the hyperboloid, a power of Manifolds.jl's `Hyperbolic`, and the spherical points on a power of `Sphere`, after [Axen et al. (2023)](#ref-ABBR2023a); the flat points are plain arrays. A signature can also be guided by the data: [Gu, Sala, Gunel and Ré (2019)](#ref-GSGR2019a) estimate the curvature of a graph from its triangles and look for factors whose curvatures match it.

## How Does ProductEmbedding Learn the Curvature of Each Factor?

With `curvature = true`, `ProductEmbedding` has two more weights, `scales`, the logarithms s1 and s2 of two numbers that multiply the hyperbolic and the spherical distances. Multiplying the distances of a space of curvature −1 by exp(s1) gives a space of curvature −exp(−2 s1), and the same holds for the sphere with +exp(−2 s2), so learning the scales is learning the curvatures, as in [Gu, Sala, Gunel and Ré (2019)](#ref-GSGR2019a). A curvature close to 0 means a factor that has become almost flat; a large curvature means a small, tightly curved factor. `product_curvatures(model, ps)` gives the curvatures learnt, for the factors the embedding has, and `product_distances(model, ps, i, j)` gives each factor's part of the distance between nodes i and j. Riemannian Adam, after [Bécigneul and Ganea (2019)](#ref-BG2019a), trains the points on the hyperboloid and the sphere, and Adam trains the flat points and the scales.

## How Is an Embedding of a Graph Scored?

The loss of [Gu, Sala, Gunel and Ré (2019)](#ref-GSGR2019a) compares, for every pair of nodes, the distance d in the embedding with the distance d_G along the graph, the number of edges of the shortest path: the mean over the pairs of |(d / d_G)² − 1|. It is 0 only when every distance is kept, and it counts a distance too short as much as one too long in proportion. The distortion, the mean of |d / d_G − 1|, says by how much the distances are off on average. The mean average precision says whether the neighbours of each node are the nodes nearest it in the embedding: for each node, its neighbours are ranked among all nodes by their distance in the embedding, and the precision at each neighbour's rank is averaged. A distortion near 0 and a precision near 1 mean the graph's distances and its neighbourhoods are both kept.

## How Does triangle_curvature Estimate the Curvature of a Graph?

`triangle_curvature(D, A)` gives a number for each node from its triangles, after [Gu, Sala, Gunel and Ré (2019)](#ref-GSGR2019a). For a node m, two of its neighbours b and c, and another node a, it computes (d(a,m)² + d(b,c)² / 4 − (d(a,b)² + d(a,c)²) / 2) / (2 d(a,m)), from the distances along the graph, and averages it over the pairs of neighbours and the other nodes. In a flat space the parallelogram law makes it 0 when m lies midway between b and c. Where the graph branches as a tree does, paths from a to b and to c share their way through m and the number is below 0, as in a hyperbolic space; around cycles it is above 0, as on a sphere. Nodes with fewer than two neighbours get `NaN`. The spread of these numbers over the nodes guides the choice of factors; it is a guide only, since a few hubs below 0 may shape the distances more than many nodes of two neighbours above 0, and the distortion of each signature, which Compare gives, settles the choice.

## References

<a id="ref-GSGR2019a"></a>Gu, A., Sala, F., Gunel, B. and Ré, C. (2019). Learning Mixed-Curvature Representations in Product Spaces. *International Conference on Learning Representations (ICLR 2019)*. [openreview.net/forum?id=HJxeWnCcF7](https://openreview.net/forum?id=HJxeWnCcF7)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-NK2017a"></a>Nickel, M. and Kiela, D. (2017). Poincaré Embeddings for Learning Hierarchical Representations. *Advances in Neural Information Processing Systems 30 (NIPS 2017)*. [arXiv:1705.08039](https://arxiv.org/abs/1705.08039)

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-BG2019a"></a>Bécigneul, G. and Ganea, O.-E. (2019). Riemannian Adaptive Optimization Methods. *International Conference on Learning Representations (ICLR 2019)*. [arXiv:1810.00760](https://arxiv.org/abs/1810.00760)

## See Also

- [Overview](mix-overview.md) · [Factsheet](mix-factsheet.md) · [Weights on Manifolds](optimisation.md)
