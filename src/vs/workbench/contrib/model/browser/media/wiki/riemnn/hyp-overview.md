# Hyperbolic Networks: Overview

Hyperbolic Networks, one of the six panels of Riemannian Neural Networks, places the nodes of trees and graphs in hyperbolic space and trains networks on them with RiemannianNetworks.jl, a package of [Lux.jl (Pal, 2023)](#ref-Pal2023a) layers on the manifolds of [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a), differentiated by [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a). Its two tabs are Hyperbolic Embedding, which embeds a tree, and Hyperbolic GCN, a graph network in the Poincaré ball.

## What Is a Hyperbolic Network?

A hyperbolic network is a neural network whose points lie in hyperbolic space, a space of constant negative curvature. The nodes of a tree fit hyperbolic space, where the room around a point grows exponentially with the distance from it, as the number of nodes of a tree grows with its depth; in a flat space of few dimensions, the leaves of a deep tree crowd together. The layers of a hyperbolic network map points of the space to points of the space, with the operations of [Ganea, Bécigneul and Hofmann (2018)](#ref-GBH2018a) in place of sums and products, and its distances are those of the space. Weights that are points of the space train with steps that stay in it, as Weights on Manifolds explains.

## What Does Each Tab of Hyperbolic Networks Compute?

**Hyperbolic Embedding** places the nodes of a tree of sectors and industries in the hyperbolic plane with the loss of [Nickel and Kiela (2017)](#ref-NK2017a), on the hyperboloid of [Nickel and Kiela (2018)](#ref-NK2018a): related nodes are drawn together and unrelated ones apart, and the sectors settle near the centre with their industries around them. **Hyperbolic GCN** finds the club each member of the karate club of [Zachary (1977)](#ref-Zac1977a) joined, from their friendships and the clubs of the two leaders alone, with hyperbolic graph convolutions after [Chami et al. (2019)](#ref-CYRL2019a). The tree is written into the code and the karate club comes from Graphs.jl, so both tabs run as they are.

## What Hyperbolic Layers Does RiemannianNetworks.jl Provide?

In the Poincaré ball, RiemannianNetworks.jl has `HypDense`, a dense layer of hyperbolic points; `HypActivation`, which applies an activation in the tangent space at the origin; `ToPoincare` and `FromPoincare`, which move vectors into the ball and back; and `HypGraphConv`, a graph convolution that averages each node's neighbours in the tangent space. On the hyperboloid, `HyperbolicEmbedding(n, d)` holds a learnable point for each of n nodes, on a power of the hyperbolic space of dimension d. The curvature of the ball is the keyword `c` of each layer.

## How Does Hyperbolic Networks Train a Network?

The loss of each tab is a function `loss(model, ps, st, data...)`, which `Enzyme.autodiff` differentiates with respect to the parameters alone, on all the training data at every epoch. `Optimisers.update!` then takes the step, with the state of `riemannian_setup(model, ps)`: Riemannian Adam for the points of `HyperbolicEmbedding`, which must stay on the hyperboloid, and Adam for the Euclidean weights of `HypDense` and of the last dense layer. The **Learning Rate** and **Epochs** inputs set the step and the number of epochs, and **Curvature (c)** the curvature of the Poincaré ball of Hyperbolic GCN.

## What Do the Actions of Hyperbolic Networks Add?

Visualise draws the loss by epoch, the tree in the Poincaré disc and the members with their friendships in the disc. Diagnose checks that the points stayed on the hyperboloid, measures how well the distances rebuild the tree by mean average precision, and how near the boundary of the ball the members lie, layer by layer. Predict gives the club of every member. Compare sets the hyperbolic embedding beside a Euclidean one of the same dimension and the hyperbolic graph network beside a Euclidean one. Interpret lists the nearest nodes of each sector and the members near the centre, and opens Optimisation on Riemannian Manifolds, with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a), and Manifold Learning. Export writes the points and the members to CSV files.

## Which Other Riemannian Neural Networks Does Pollis Have?

Beside Hyperbolic Networks, the Riemannian Neural Networks submenu of Model › Neural Network Architectures holds SPD Matrix Networks, for covariance matrices as inputs; Spherical Networks, for unit vectors, from cosine classifiers to places on a globe; Mixed-Curvature Networks, which adds spheres and flat spaces to hyperbolic ones for graphs that are partly trees and partly cycles; Rigid Motion Networks (SO(3) and SE(3)), for rotations, poses and equivariant networks of particles; and Flows on Manifolds, for drawing new points on curved spaces. All six share the training of weights on manifolds.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of Rewriting Foreign Code for Machine Learning, Automatically Synthesize Fast Gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-Ber2022a"></a>Bergmann, R. (2022). Manopt.jl: Optimization on Manifolds in Julia. *Journal of Open Source Software* 7(70), 3866. [doi:10.21105/joss.03866](https://doi.org/10.21105/joss.03866)

<a id="ref-NK2017a"></a>Nickel, M. and Kiela, D. (2017). Poincaré Embeddings for Learning Hierarchical Representations. *Advances in Neural Information Processing Systems 30 (NIPS 2017)*. [arXiv:1705.08039](https://arxiv.org/abs/1705.08039)

<a id="ref-NK2018a"></a>Nickel, M. and Kiela, D. (2018). Learning Continuous Hierarchies in the Lorentz Model of Hyperbolic Geometry. *Proceedings of the 35th International Conference on Machine Learning*, 3779–3788. [arXiv:1806.03417](https://arxiv.org/abs/1806.03417)

<a id="ref-GBH2018a"></a>Ganea, O.-E., Bécigneul, G. and Hofmann, T. (2018). Hyperbolic Neural Networks. *Advances in Neural Information Processing Systems 31 (NeurIPS 2018)*, 5345–5355. [arXiv:1805.09112](https://arxiv.org/abs/1805.09112)

<a id="ref-CYRL2019a"></a>Chami, I., Ying, R., Ré, C. and Leskovec, J. (2019). Hyperbolic Graph Convolutional Neural Networks. *Advances in Neural Information Processing Systems 32 (NeurIPS 2019)*, 4869–4880. [arXiv:1910.12933](https://arxiv.org/abs/1910.12933)

<a id="ref-Zac1977a"></a>Zachary, W. W. (1977). An Information Flow Model for Conflict and Fission in Small Groups. *Journal of Anthropological Research* 33(4), 452–473. [doi:10.1086/jar.33.4.3629752](https://doi.org/10.1086/jar.33.4.3629752)

## See Also

- [Factsheet](hyp-factsheet.md) · [Hyperbolic Embeddings and Graph Networks](hyperbolic.md) · [Weights on Manifolds](optimisation.md)
