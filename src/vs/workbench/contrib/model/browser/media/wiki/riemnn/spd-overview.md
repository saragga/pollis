# SPD Matrix Networks: Overview

SPD Matrix Networks, one of the six panels of Riemannian Neural Networks, trains networks whose inputs are symmetric positive definite (SPD) matrices, such as covariance matrices, with RiemannianNetworks.jl, whose layers are layers of [Lux.jl (Pal, 2023)](#ref-Pal2023a), whose gradients come from [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a), and whose manifolds are those of [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a). Its two tabs, SPDNet and Covariance Regimes, classify covariance matrices with the SPDNet of [Huang and Van Gool (2017)](#ref-HG2017a).

## What Is an SPD Matrix Network?

An SPD matrix network is a neural network that takes SPD matrices as its inputs and keeps them SPD from layer to layer, until a last layer turns them into vectors for an ordinary classifier. A covariance matrix is SPD: the SPD matrices form a curved set, and averaging or subtracting them as plain arrays ignores its shape. A weight whose columns must stay orthonormal lies on the Stiefel manifold, and the layers that reduce the size of the matrices carry such weights. A Riemannian network keeps each such object on its manifold: layers map points to points, distances are the manifold's own, and the training steps of weights on a manifold follow the manifold, as Weights on Manifolds explains. [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b) give the geometry of matrix manifolds these layers rest on.

## What Does Each Tab of SPD Matrix Networks Compute?

**SPDNet** classifies trials of an electroencephalogram (EEG) of two classes from the covariance of their channels, as brain-computer interfaces classify imagined movements. **Covariance Regimes** finds the calm or turbulent regime of a market from the covariance of the assets' returns over a rolling window, with the same layers. Both tabs make their data in the code, with a fixed seed, so each runs as it is; the covariance of the channels of a trial, or of the returns in a window, is the input of the network, and the class or the regime its output.

## What SPD Layers Does RiemannianNetworks.jl Provide?

RiemannianNetworks.jl has five layers for SPD matrices, each a Lux layer with its parameters and state apart from it: `BiMap`, which maps a matrix C to transpose(W) * C * W with W on the Stiefel manifold; `ReEig`, which lifts eigenvalues below a threshold; `LogEig` and `PowEig`, which take the logarithm or a power of the eigenvalues; and `SPDFlatten`, which turns each matrix into the vector of its upper triangle. For orthonormal frames, `OrthDense` is a dense layer whose weight lies on the Stiefel manifold. `eigmap` applies a function to the eigenvalues of a batch of matrices with a gradient for Enzyme and for Mooncake, and `RiemannianAdam` and `riemannian_setup` train the layers.

## How Does SPD Matrix Networks Train a Network?

Each tab writes its loss as a function of the model, its parameters, its state and the data, `loss(model, ps, st, data...)`, so that Enzyme differentiates it with the model and the data held constant and the parameters active. Every epoch takes the gradient of the loss on all the training data with `Enzyme.autodiff` and hands it to `Optimisers.update!`, with the state `riemannian_setup(model, ps)` made. That state gives Riemannian Adam to the Stiefel weight of `BiMap` and Adam to the weights of the last dense layer, so that the network trains in one step. The **Learning Rate** and **Epochs** inputs set the step and the number of epochs, and **BiMap Output Size** sets the size of the matrices `BiMap` gives.

## What Do the Actions of SPD Matrix Networks Add?

The Visualise actions draw the loss by epoch, the mean covariances of the classes and the predicted regimes over time. The Diagnose actions check that the weight of `BiMap` stayed on the Stiefel manifold and count the eigenvalues `ReEig` lifts. Predict applies the trained networks to new trials and to the last days. Compare sets SPDNet beside the minimum distance to mean of [Barachant et al. (2012)](#ref-BBCJ2012a) and beside a dense network on the raw matrices. Interpret reads the directions `BiMap` keeps and the distance between the regimes, and opens Optimisation on Riemannian Manifolds, with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a), and Manifold Learning.

## Which Other Riemannian Neural Networks Does Pollis Have?

Riemannian Neural Networks, under Model › Neural Network Architectures, has five more panels on RiemannianNetworks.jl. Hyperbolic Networks embeds trees and graphs in hyperbolic space. Spherical Networks keeps unit vectors on the sphere, for classes compared by angle, places on a globe and compositions. Mixed-Curvature Networks embeds graphs in products of hyperbolic, spherical and flat spaces. Rigid Motion Networks (SO(3) and SE(3)) learns rotations and poses, classifies point clouds in any orientation and predicts the motion of particles. Flows on Manifolds draws new points on the sphere, the rotations and the torus. Networks on the Grassmann manifold of subspaces, and diffusion models on manifolds, are families the package does not provide yet.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of Rewriting Foreign Code for Machine Learning, Automatically Synthesize Fast Gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-Ber2022a"></a>Bergmann, R. (2022). Manopt.jl: Optimization on Manifolds in Julia. *Journal of Open Source Software* 7(70), 3866. [doi:10.21105/joss.03866](https://doi.org/10.21105/joss.03866)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-HG2017a"></a>Huang, Z. and Van Gool, L. (2017). A Riemannian Network for SPD Matrix Learning. *Proceedings of the AAAI Conference on Artificial Intelligence* 31(1). [doi:10.1609/aaai.v31i1.10866](https://doi.org/10.1609/aaai.v31i1.10866)

<a id="ref-BBCJ2012a"></a>Barachant, A., Bonnet, S., Congedo, M. and Jutten, C. (2012). Multiclass Brain-Computer Interface Classification by Riemannian Geometry. *IEEE Transactions on Biomedical Engineering* 59(4), 920–928. [doi:10.1109/TBME.2011.2172210](https://doi.org/10.1109/TBME.2011.2172210)

## See Also

- [Factsheet](spd-factsheet.md) · [Networks of SPD Matrices](spd.md) · [Weights on Manifolds](optimisation.md)
