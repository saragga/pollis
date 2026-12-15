# Riemannian Neural Networks: Overview

Riemannian Neural Networks trains networks whose inputs, weights or outputs are points of a curved space, a Riemannian manifold, with RiemannianNetworks.jl, whose layers are layers of [Lux.jl (Pal, 2023)](#ref-Pal2023a), whose gradients come from [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a), and whose manifolds are those of [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a). Four tabs, SPDNet, Covariance Regimes, Hyperbolic Embedding and Hyperbolic GCN, show the two families of the package: networks of symmetric positive definite matrices and hyperbolic networks.

## What Is a Riemannian Neural Network?

A Riemannian neural network is a neural network that respects the geometry of data or weights that do not lie in a flat space. A covariance matrix is symmetric positive definite (SPD): the SPD matrices form a curved set, and averaging or subtracting them as plain arrays ignores its shape. A weight whose columns must stay orthonormal lies on the Stiefel manifold. The nodes of a tree fit hyperbolic space, where the room around a point grows exponentially with the distance from it, as the number of nodes of a tree grows with its depth. A Riemannian network keeps each such object on its manifold: layers map points to points, distances are the manifold's own, and the training steps of weights on a manifold follow the manifold, as Weights on Manifolds explains. [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b) give the geometry of matrix manifolds these layers rest on.

## What Does Each Tab of Riemannian Neural Networks Compute?

**SPDNet** classifies trials of an electroencephalogram (EEG) of two classes from the covariance of their channels, with the SPDNet of [Huang and Van Gool (2017)](#ref-HG2017a), as brain-computer interfaces classify imagined movements. **Covariance Regimes** finds the calm or turbulent regime of a market from the covariance of the assets' returns over a rolling window, with the same layers. **Hyperbolic Embedding** places the nodes of a tree of sectors and industries in the hyperbolic plane with the loss of [Nickel and Kiela (2017)](#ref-NK2017a), on the hyperboloid of [Nickel and Kiela (2018)](#ref-NK2018a). **Hyperbolic GCN** finds the club each member of the karate club of [Zachary (1977)](#ref-Zac1977a) joined, from their friendships and the clubs of the two leaders alone, with hyperbolic graph convolutions after [Chami et al. (2019)](#ref-CYRL2019a). Every example is made in the code or written into it, so each tab runs as it is.

## What Layers Does RiemannianNetworks.jl Provide?

RiemannianNetworks.jl has three groups of layers, each a Lux layer with its parameters and state apart from it. For SPD matrices: `BiMap`, which maps a matrix C to transpose(W) * C * W with W on the Stiefel manifold; `ReEig`, which lifts eigenvalues below a threshold; `LogEig` and `PowEig`, which take the logarithm or a power of the eigenvalues; and `SPDFlatten`, which turns each matrix into the vector of its upper triangle. For orthonormal frames: `OrthDense`, a dense layer whose weight lies on the Stiefel manifold. For hyperbolic space: `HypDense`, `HypActivation`, `ToPoincare`, `FromPoincare` and `HypGraphConv` in the Poincaré ball of [Ganea, Bécigneul and Hofmann (2018)](#ref-GBH2018a), and `HyperbolicEmbedding` on the hyperboloid. `RiemannianAdam` and `riemannian_setup` train them, and `eigmap` applies a function to the eigenvalues of a batch of matrices with a gradient for Enzyme and for Mooncake.

## How Does Riemannian Neural Networks Train a Network?

Each tab writes its loss as a function of the model, its parameters, its state and the data, `loss(model, ps, st, data...)`, so that Enzyme differentiates it with the model and the data held constant and the parameters active. Every epoch takes the gradient of the loss on all the training data with `Enzyme.autodiff` and hands it to `Optimisers.update!`, with the state `riemannian_setup(model, ps)` made. That state gives Riemannian Adam to each weight that lies on a manifold, the Stiefel weight of `BiMap` or the points of `HyperbolicEmbedding`, and Adam to the others, so that a network mixing both kinds of weight trains in one step. The **Learning Rate** and **Epochs** inputs set the step and the number of epochs; **BiMap Output Size** sets the size of the matrices `BiMap` gives, and **Curvature (c)** the curvature of the Poincaré ball of Hyperbolic GCN.

## What Do the Actions of Riemannian Neural Networks Add?

The Visualise actions draw the loss by epoch, the mean covariances of the classes, the predicted regimes over time, the tree in the Poincaré disc and the members in the Poincaré disc. The Diagnose actions check that the weights stayed on their manifolds, count the eigenvalues `ReEig` lifts, measure how well the distances rebuild the tree, and how near the boundary of the ball the members lie. Predict applies the trained networks to new trials, the last days and every member. Compare sets SPDNet beside the minimum distance to mean of [Barachant et al. (2012)](#ref-BBCJ2012a) and beside a network on the raw matrices, the hyperbolic embedding beside a Euclidean one, and the hyperbolic graph network beside a Euclidean one. Interpret reads the directions `BiMap` keeps, the distance between the regimes, the nearest nodes of each sector and the members near the centre, and opens Optimisation on Riemannian Manifolds, with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a), and Manifold Learning. Export writes the points to CSV files.

## Which Families of Riemannian Networks Lie Beyond These Tabs?

The literature has further families of Riemannian networks that RiemannianNetworks.jl does not provide yet: networks on the Grassmann manifold of subspaces, networks equivariant under rotation groups such as SO(3) and SE(3) for robotics and molecules, networks on spheres for directions, networks on products of manifolds of different curvatures, and normalising flows and diffusion models whose samples are points of a manifold. Each of them, as these tabs do, keeps its points on their manifold and trains its weights with steps that follow it, and Riemannian Adam already trains weights on any manifold of Manifolds.jl.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of Rewriting Foreign Code for Machine Learning, Automatically Synthesize Fast Gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-Ber2022a"></a>Bergmann, R. (2022). Manopt.jl: Optimization on Manifolds in Julia. *Journal of Open Source Software* 7(70), 3866. [doi:10.21105/joss.03866](https://doi.org/10.21105/joss.03866)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-HG2017a"></a>Huang, Z. and Van Gool, L. (2017). A Riemannian Network for SPD Matrix Learning. *Proceedings of the AAAI Conference on Artificial Intelligence* 31(1). [doi:10.1609/aaai.v31i1.10866](https://doi.org/10.1609/aaai.v31i1.10866)

<a id="ref-BBCJ2012a"></a>Barachant, A., Bonnet, S., Congedo, M. and Jutten, C. (2012). Multiclass Brain-Computer Interface Classification by Riemannian Geometry. *IEEE Transactions on Biomedical Engineering* 59(4), 920–928. [doi:10.1109/TBME.2011.2172210](https://doi.org/10.1109/TBME.2011.2172210)

<a id="ref-NK2017a"></a>Nickel, M. and Kiela, D. (2017). Poincaré Embeddings for Learning Hierarchical Representations. *Advances in Neural Information Processing Systems 30 (NIPS 2017)*. [arXiv:1705.08039](https://arxiv.org/abs/1705.08039)

<a id="ref-NK2018a"></a>Nickel, M. and Kiela, D. (2018). Learning Continuous Hierarchies in the Lorentz Model of Hyperbolic Geometry. *Proceedings of the 35th International Conference on Machine Learning*, 3779–3788. [arXiv:1806.03417](https://arxiv.org/abs/1806.03417)

<a id="ref-GBH2018a"></a>Ganea, O.-E., Bécigneul, G. and Hofmann, T. (2018). Hyperbolic Neural Networks. *Advances in Neural Information Processing Systems 31 (NeurIPS 2018)*, 5345–5355. [arXiv:1805.09112](https://arxiv.org/abs/1805.09112)

<a id="ref-CYRL2019a"></a>Chami, I., Ying, R., Ré, C. and Leskovec, J. (2019). Hyperbolic Graph Convolutional Neural Networks. *Advances in Neural Information Processing Systems 32 (NeurIPS 2019)*, 4869–4880. [arXiv:1910.12933](https://arxiv.org/abs/1910.12933)

<a id="ref-Zac1977a"></a>Zachary, W. W. (1977). An Information Flow Model for Conflict and Fission in Small Groups. *Journal of Anthropological Research* 33(4), 452–473. [doi:10.1086/jar.33.4.3629752](https://doi.org/10.1086/jar.33.4.3629752)

## See Also

- [Factsheet](factsheet.md) · [Networks of SPD Matrices](spd.md) · [Hyperbolic Embeddings and Graph Networks](hyperbolic.md) · [Weights on Manifolds](optimisation.md)
