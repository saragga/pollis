# Riemannian Neural Networks: Networks of SPD Matrices

How the SPDNet and Covariance Regimes tabs of Riemannian Neural Networks treat covariance matrices: as points of the manifold of symmetric positive definite (SPD) matrices, passed through the layers of SPDNet.

## Why Treat Covariance Matrices as Points of a Manifold?

A covariance matrix is symmetric, and positive definite when no combination of its variables is constant. The SPD matrices of a given size form an open cone, not a flat space: the difference of two of them need not be SPD, and a straight line between two of them ignores how the cone narrows near matrices with an eigenvalue close to zero. Riemannian metrics measure SPD matrices by their own geometry. The affine-invariant metric, Manifolds.jl's default for `SymmetricPositiveDefinite`, gives the distance between A and B as the Frobenius norm of the logarithm of A^(-1/2) B A^(-1/2), unchanged when both are transformed by the same invertible matrix, as a change of units or a mixing of channels transforms them. The log-Euclidean metric of [Arsigny et al. (2007)](#ref-AFPA2007a) maps each matrix to its logarithm, a symmetric matrix of a flat space, and measures there; its mean is the exponential of the mean of the logarithms.

## What Do the Layers of SPDNet Do?

SPDNet, the network of [Huang and Van Gool (2017)](#ref-HG2017a), takes SPD matrices and keeps them SPD layer by layer. `BiMap` maps a matrix C of size n to transpose(W) * C * W of size p, with W an n by p matrix of orthonormal columns, a point of the Stiefel manifold St(n, p): the result is SPD and smaller. `ReEig` replaces each eigenvalue below a threshold, 1e-4 by default, with the threshold, a rectification that adds a nonlinearity and keeps the matrix well conditioned. `LogEig` takes the logarithm of the eigenvalues, which maps the matrix to the flat space of symmetric matrices. `SPDFlatten` then turns each symmetric matrix into the vector of its upper triangle, its off-diagonal entries multiplied by the square root of 2 so that the vector's norm is the matrix's Frobenius norm, and ordinary dense layers classify the vector.

## How Is the Gradient of an Eigenvalue Function Taken?

`ReEig`, `LogEig` and `PowEig` all apply a function f to the eigenvalues of a symmetric matrix X = U diag(l) transpose(U), through `eigmap(f, X)`, which gives U diag(f(l)) transpose(U). Automatic differentiation cannot pass through the eigendecomposition of LAPACK, so RiemannianNetworks.jl gives `eigmap` its own reverse rule, for Enzyme through EnzymeRules and for Mooncake through a ChainRules rule. The gradient of a loss with respect to X is U (L ∘ transpose(U) G U) transpose(U), where G is the symmetric part of the gradient with respect to the output, ∘ multiplies entry by entry, and L holds the divided differences (f(l_i) − f(l_j)) / (l_i − l_j), or f'(l_i) where two eigenvalues coincide. [Ionescu, Vantzos and Sminchisescu (2015)](#ref-IVS2015a) derive such gradients for layers of matrix functions in deep networks, and Huang and Van Gool (2017) train SPDNet with them.

## What Is the Minimum Distance to Mean?

The minimum distance to mean (MDM) of [Barachant et al. (2012)](#ref-BBCJ2012a) classifies SPD matrices without a network: it computes the Riemannian mean of each class's training matrices, the matrix that minimises the sum of squared affine-invariant distances to them, and gives each new matrix the class of the nearest mean. Barachant et al. (2012) apply it to the spatial covariance matrices of EEG trials in brain-computer interfaces based on imagined movements, where it needs no spatial filtering. The action Against the Minimum Distance to Mean computes the means with `mean(M, matrices, GradientDescentEstimation())` of Manifolds.jl, which runs gradient descent to the minimiser, as the default estimation of Manifolds.jl's `mean` for SPD matrices approximates it, and sets the shares misclassified beside SPDNet's.

## How Are Covariance Regimes Found From Windows of Returns?

Covariance Regimes computes, for every day, the covariance matrix of the assets' returns over the window of days ending that day, and labels it with that day's regime. A turbulent market raises volatilities and correlations together, which changes both the size and the shape of the covariance matrix, and SPDNet reads both from its eigenvalues and eigenvectors. The windows are split in time: the earlier ones train the network and the later ones test it, as a forecaster who knows only the past would. A window that spans the start of a regime mixes days of both regimes, so the regime of a window's last day is the hardest to tell just after a change. The action Distance Between the Regimes measures, with the affine-invariant distance, how far the mean covariances of the two regimes lie apart against the spread of the windows about each mean.

## References

<a id="ref-HG2017a"></a>Huang, Z. and Van Gool, L. (2017). A Riemannian Network for SPD Matrix Learning. *Proceedings of the AAAI Conference on Artificial Intelligence* 31(1). [doi:10.1609/aaai.v31i1.10866](https://doi.org/10.1609/aaai.v31i1.10866)

<a id="ref-IVS2015a"></a>Ionescu, C., Vantzos, O. and Sminchisescu, C. (2015). Matrix Backpropagation for Deep Networks with Structured Layers. *2015 IEEE International Conference on Computer Vision (ICCV)*, 2965–2973. [doi:10.1109/ICCV.2015.339](https://doi.org/10.1109/ICCV.2015.339)

<a id="ref-AFPA2007a"></a>Arsigny, V., Fillard, P., Pennec, X. and Ayache, N. (2007). Geometric Means in a Novel Vector Space Structure on Symmetric Positive-Definite Matrices. *SIAM Journal on Matrix Analysis and Applications* 29(1), 328–347. [doi:10.1137/050637996](https://doi.org/10.1137/050637996)

<a id="ref-BBCJ2012a"></a>Barachant, A., Bonnet, S., Congedo, M. and Jutten, C. (2012). Multiclass Brain-Computer Interface Classification by Riemannian Geometry. *IEEE Transactions on Biomedical Engineering* 59(4), 920–928. [doi:10.1109/TBME.2011.2172210](https://doi.org/10.1109/TBME.2011.2172210)

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Hyperbolic Embeddings and Graph Networks](hyperbolic.md) · [Weights on Manifolds](optimisation.md)
