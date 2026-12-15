# Riemannian Neural Networks: Hyperbolic Embeddings and Graph Networks

How the Hyperbolic Embedding and Hyperbolic GCN tabs of Riemannian Neural Networks place nodes in hyperbolic space, and the two models of that space RiemannianNetworks.jl uses.

## Why Do Trees Fit Hyperbolic Space?

In a tree, the number of nodes within a given distance of the root grows exponentially with the distance, while the area of a Euclidean disc grows only with the square of its radius, so a tree drawn in the plane must crowd its deep nodes or stretch its edges. In hyperbolic space, which has constant negative curvature, the circumference of a circle also grows exponentially with its radius, so the levels of a tree can spread out with room for each node. [Nickel and Kiela (2017)](#ref-NK2017a) use this to embed hierarchies, such as a taxonomy of words, in a hyperbolic space of a few dimensions with less distortion than a Euclidean space of many. Their embeddings place general nodes near the centre and specific ones near the boundary, so that a node's distance from the centre reads as its depth and distances between nodes read as similarity.

## What Are the Poincaré Ball and the Hyperboloid?

RiemannianNetworks.jl uses two models of the same hyperbolic space. The Poincaré ball of curvature −c is the set of points whose norm is below 1 / sqrt(c); distances grow without bound towards its boundary, so the boundary lies infinitely far from the centre. [Ganea, Bécigneul and Hofmann (2018)](#ref-GBH2018a) build hyperbolic layers in it with Möbius addition, the addition of the gyrovector spaces of [Ungar (2009)](#ref-Ung2009a), and with the exponential and logarithmic maps at the origin, which carry vectors of the tangent space into the ball and back. The hyperboloid holds the points x of a space one dimension larger whose Minkowski product with themselves is −1, the last coordinate being the time-like one, as in Manifolds.jl's `Hyperbolic`. [Nickel and Kiela (2018)](#ref-NK2018a) find that embeddings are learnt more efficiently on the hyperboloid than in the Poincaré ball. `to_poincare` maps a point of the hyperboloid to the ball by dividing its other coordinates by one plus its last one.

## What Loss Does the Hyperbolic Embedding Minimise?

Hyperbolic Embedding uses the loss of Nickel and Kiela (2017). Two nodes are related when one is an ancestor of the other in the tree. For each related pair (u, v), the loss adds the distance between u and v and the logarithm of the sum of exp(−d) over v and every node u is not related to: it is the negative logarithm of a softmax, small when v is nearer u than any unrelated node. The tab computes all distances at once with `lorentz_distance`, the arccosh of minus the Minkowski product, and trains the points of `HyperbolicEmbedding`, which Riemannian Adam keeps on the hyperboloid. The points are kept in Float64, as a point far from the centre has a large last coordinate, and the Minkowski product of Float32 coordinates of that size loses the digits that place it on the hyperboloid.

## How Is a Hyperbolic Embedding Measured?

Nickel and Kiela (2017) measure how well an embedding rebuilds a hierarchy by its mean average precision. For each node, all other nodes are ranked by their distance from it; at the rank of each node it is related to, the precision is the share of related nodes among those ranked so far, and the node's average precision is the mean of these precisions. The mean over all nodes is 1 when every node's related nodes are nearer it than every unrelated node, and falls as unrelated nodes come between them. The action How Well the Distances Rebuild the Tree computes it for the hyperbolic embedding, and Against a Euclidean Embedding trains points of the Euclidean plane with the same loss and computes it for both, so that the two geometries are compared in the same number of dimensions.

## What Does a Hyperbolic Graph Convolution Do?

A graph convolution transforms the features of each node and averages them over the node's neighbours. [Chami et al. (2019)](#ref-CYRL2019a) carry both operations into hyperbolic space for graphs with hierarchical or scale-free structure: their HGCN maps Euclidean input features into hyperbolic space, transforms them with hyperbolic layers, aggregates neighbours in a tangent space, and learns a curvature for each layer. `HypGraphConv` of RiemannianNetworks.jl is a simpler form of it, in the Poincaré ball of a curvature the **Curvature (c)** input sets: `HypDense` on each node, then the logarithmic map to the tangent space at the origin, the average over the neighbours with the rows of the adjacency matrix divided by their sums, and the exponential map back into the ball. `ToPoincare` maps the input features into the ball first, and `FromPoincare` maps the last layer's points back, where a dense layer gives the scores of the classes.

## What Is Zachary's Karate Club?

[Zachary (1977)](#ref-Zac1977a) observed the friendships among the members of a university karate club while a conflict between its instructor and its administrator split it into two clubs, and modelled the split as an unequal flow of information along the friendships. The graph of the 34 members and their friendships, with the club each member joined, has since become a standard test of community detection and node classification. Hyperbolic GCN gives the network only the clubs of the instructor and the administrator, member 1 and member 34, and asks it for the others' from the graph, each member's features being a column of the identity matrix, so that the friendships are all the network knows. Graphs.jl provides the graph as `smallgraph(:karate)`, and the code writes the clubs in.

## References

<a id="ref-Ung2009a"></a>Ungar, A. A. (2009). *A Gyrovector Space Approach to Hyperbolic Geometry*. Synthesis Lectures on Mathematics and Statistics. Springer. [doi:10.1007/978-3-031-02396-5](https://doi.org/10.1007/978-3-031-02396-5)

<a id="ref-NK2017a"></a>Nickel, M. and Kiela, D. (2017). Poincaré Embeddings for Learning Hierarchical Representations. *Advances in Neural Information Processing Systems 30 (NIPS 2017)*. [arXiv:1705.08039](https://arxiv.org/abs/1705.08039)

<a id="ref-NK2018a"></a>Nickel, M. and Kiela, D. (2018). Learning Continuous Hierarchies in the Lorentz Model of Hyperbolic Geometry. *Proceedings of the 35th International Conference on Machine Learning*, 3779–3788. [arXiv:1806.03417](https://arxiv.org/abs/1806.03417)

<a id="ref-GBH2018a"></a>Ganea, O.-E., Bécigneul, G. and Hofmann, T. (2018). Hyperbolic Neural Networks. *Advances in Neural Information Processing Systems 31 (NeurIPS 2018)*, 5345–5355. [arXiv:1805.09112](https://arxiv.org/abs/1805.09112)

<a id="ref-CYRL2019a"></a>Chami, I., Ying, R., Ré, C. and Leskovec, J. (2019). Hyperbolic Graph Convolutional Neural Networks. *Advances in Neural Information Processing Systems 32 (NeurIPS 2019)*, 4869–4880. [arXiv:1910.12933](https://arxiv.org/abs/1910.12933)

<a id="ref-Zac1977a"></a>Zachary, W. W. (1977). An Information Flow Model for Conflict and Fission in Small Groups. *Journal of Anthropological Research* 33(4), 452–473. [doi:10.1086/jar.33.4.3629752](https://doi.org/10.1086/jar.33.4.3629752)

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Networks of SPD Matrices](spd.md) · [Weights on Manifolds](optimisation.md)
