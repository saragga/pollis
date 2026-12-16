# Mixed-Curvature Networks: Overview

Mixed-Curvature Networks, one of the six panels of Riemannian Neural Networks, embeds the nodes of graphs in products of hyperbolic spaces, spheres and flat spaces, each factor learning its own curvature, with RiemannianNetworks.jl on [Lux.jl (Pal, 2023)](#ref-Pal2023a), [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a) and [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a). Its two tabs are Trees and Rings and Curvature of a Graph.

## What Is a Mixed-Curvature Embedding?

A mixed-curvature embedding gives each node of a graph a point of a product of spaces of different curvatures, so that the distances between the points match the distances along the graph. A hyperbolic factor, of negative curvature, holds the parts of the graph that branch like a tree; a spherical factor, of positive curvature, holds the parts that close in cycles; a flat factor holds grids. [Gu, Sala, Gunel and Ré (2019)](#ref-GSGR2019a) introduced these embeddings and showed that products can keep the distances of real graphs better than any single space of the same dimension. They extend the hyperbolic embeddings of [Nickel and Kiela (2017)](#ref-NK2017a), which suit trees, to graphs that are not trees. The points are weights on manifolds, trained with Riemannian Adam after [Bécigneul and Ganea (2019)](#ref-BG2019a).

## What Does Each Tab of Mixed-Curvature Networks Compute?

**Trees and Rings** embeds a graph that is a tree in one direction and a ring in the other: a binary tree of 15 nodes repeated at 12 places round a ring, each node joined to its parent and children and to its copies at the next places, 180 nodes in all, such as a hierarchy that repeats through the months of a year. **Curvature of a Graph** first estimates the curvature of Zachary's karate club, after [Zachary (1977)](#ref-Zac1977a), at each member from its triangles, then embeds the club, read from Graphs.jl after [Fairbanks et al. (2021)](#ref-FBSHE...2021a). Both print the loss, the distortion, the mean average precision and the curvatures learnt, and both run as they are.

## What Tools of RiemannianNetworks.jl Does Mixed-Curvature Networks Use?

`ProductEmbedding(n; hyperbolic, spherical, euclidean, curvature)` holds a point for each of n nodes in a product of a hyperbolic space, a sphere and a flat space of the dimensions given, 0 leaving a factor out, and two learnable scales, one for the curvature of each curved factor. Called on a pair of vectors of nodes `(i, j)`, it gives their distances. `product_distances(model, ps, i, j)` gives each factor's part, and `product_curvatures(model, ps)` the curvatures learnt. `triangle_curvature(D, A)` estimates the curvature of a graph at each node from its matrix of distances D and its adjacency A. `riemannian_setup(model, ps)` gives the points on the hyperboloid and on the sphere Riemannian Adam on their manifolds, and the flat points and the scales Adam. All have gradients from Enzyme.

## How Does Mixed-Curvature Networks Train an Embedding?

Each tab computes the distance along the graph between every two nodes, by breadth-first search or with Graphs.jl, and lists the pairs as two vectors `i` and `j` with their distances `d`. The loss, `loss(model, ps, st, i, j, d)`, is that of [Gu, Sala, Gunel and Ré (2019)](#ref-GSGR2019a): the mean over the pairs of |(embedded distance / graph distance)² − 1|. Each epoch differentiates it on every pair with `Enzyme.autodiff` and takes a step with `Optimisers.update!` and the state of `riemannian_setup`. The **Signature** input chooses the factors, four dimensions in all: H4, S4 and E4, a single hyperbolic, spherical or flat space, or the products H2 × S2 and H2 × E2. **Learning Rate** and **Epochs** set the step and the number of epochs.

## What Do the Actions of Mixed-Curvature Networks Add?

Visualise draws the loss by epoch, each pair's embedded distance against its distance along the graph, and the curvature of the graph at each node. Diagnose checks that the points lie on the hyperboloid and the sphere, and the distortion of the pairs at each distance along the graph. Predict lists the nodes nearest three nodes in the embedding, with their distance along the graph. Compare trains the embedding in every signature and sets their distortions, precisions and curvatures side by side. Interpret shows where the distortion lies in Trees and Rings, within a copy of the tree or round the ring, and the members of the karate club where the friendships branch most and close most, and opens Optimisation on Riemannian Manifolds, with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a), and Manifold Learning. Export writes the coordinates of every node to a CSV file.

## Which Other Riemannian Neural Networks Does Pollis Have?

Mixed-Curvature Networks is the fourth panel of the Riemannian Neural Networks submenu under Model › Neural Network Architectures. Hyperbolic Networks, before it, embeds trees in a single hyperbolic space and trains graph networks there; Spherical Networks places cities on a single sphere from their distances. SPD Matrix Networks, Rigid Motion Networks (SO(3) and SE(3)) and Flows on Manifolds complete the submenu. Graph networks whose layers work in a product space, rather than embeddings alone, are a family RiemannianNetworks.jl does not provide yet; the geometry of [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b) covers products of manifolds as it does their factors.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of Rewriting Foreign Code for Machine Learning, Automatically Synthesize Fast Gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-Ber2022a"></a>Bergmann, R. (2022). Manopt.jl: Optimization on Manifolds in Julia. *Journal of Open Source Software* 7(70), 3866. [doi:10.21105/joss.03866](https://doi.org/10.21105/joss.03866)

<a id="ref-FBSHE...2021a"></a>Fairbanks, J., Besançon, M., Schölly, S., Hoffimann, J., Eubank, N. and Karpinski, S. (2021). JuliaGraphs/Graphs.jl: an optimized graphs package for the Julia programming language. [github.com/JuliaGraphs/Graphs.jl](https://github.com/JuliaGraphs/Graphs.jl)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-GSGR2019a"></a>Gu, A., Sala, F., Gunel, B. and Ré, C. (2019). Learning Mixed-Curvature Representations in Product Spaces. *International Conference on Learning Representations (ICLR 2019)*. [openreview.net/forum?id=HJxeWnCcF7](https://openreview.net/forum?id=HJxeWnCcF7)

<a id="ref-NK2017a"></a>Nickel, M. and Kiela, D. (2017). Poincaré Embeddings for Learning Hierarchical Representations. *Advances in Neural Information Processing Systems 30 (NIPS 2017)*. [arXiv:1705.08039](https://arxiv.org/abs/1705.08039)

<a id="ref-Zac1977a"></a>Zachary, W. W. (1977). An Information Flow Model for Conflict and Fission in Small Groups. *Journal of Anthropological Research* 33(4), 452–473. [doi:10.1086/jar.33.4.3629752](https://doi.org/10.1086/jar.33.4.3629752)

<a id="ref-BG2019a"></a>Bécigneul, G. and Ganea, O.-E. (2019). Riemannian Adaptive Optimization Methods. *International Conference on Learning Representations (ICLR 2019)*. [arXiv:1810.00760](https://arxiv.org/abs/1810.00760)

## See Also

- [Factsheet](mix-factsheet.md) · [Products of Manifolds](products.md) · [Weights on Manifolds](optimisation.md)
