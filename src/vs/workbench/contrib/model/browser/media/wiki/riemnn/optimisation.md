# Riemannian Neural Networks: Weights on Manifolds

How the panels of Riemannian Neural Networks, SPD Matrix Networks, Hyperbolic Networks, Spherical Networks, Mixed-Curvature Networks and Rigid Motion Networks (SO(3) and SE(3)), train weights that must stay on a manifold, such as the Stiefel weight of `BiMap`, the points of `HyperbolicEmbedding`, `SphereEmbedding` and `ProductEmbedding`, the unit vectors of `CosineDense` and the rotations of `RotationLayer` and `RigidMotionLayer`, with the Riemannian Adam of RiemannianNetworks.jl.

## Why Can Adam Not Train a Weight on a Manifold?

Adam moves a weight by a step in the direction of its gradient, scaled entry by entry. A weight with orthonormal columns, a point of the Stiefel manifold St(n, p), loses its orthonormality after such a step, and a point of the hyperboloid leaves the hyperboloid. Projecting the weight back after each step is one remedy, but the step itself then points partly off the manifold, and Adam's moments mix directions that belong to different points. Riemannian optimisation, as [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b) present it, works with three tools instead: the Riemannian gradient, a tangent vector at the current point; a retraction, which moves the point along a tangent vector while staying on the manifold; and a vector transport, which carries a tangent vector from one point to the tangent space of another.

## How Does Riemannian Adam Take a Step?

`RiemannianAdam` follows [Bécigneul and Ganea (2019)](#ref-BG2019a). At each step it converts the Euclidean gradient Enzyme gives into the Riemannian gradient with `riemannian_gradient` of ManifoldDiff.jl, which projects it onto the tangent space and, for the SPD matrices, applies the change of the affine-invariant metric. The first moment is the running average of these gradients, as in Adam. The second moment is one number for each point, the running average of the squared norm of its gradient, not one number for each entry, since the entries of a tangent vector have no meaning apart from each other; for a power manifold, several points stored together, each point has its own. The step, the bias-corrected first moment divided by the square root of the second, is retracted with the manifold's default retraction of [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a), and the first moment is transported to the new point for the next step.

## Which Manifolds Can Riemannian Adam Train On?

`RiemannianAdam(manifold)` takes any manifold of Manifolds.jl that has a retraction and a vector transport: the Stiefel manifold of orthonormal frames, the SPD matrices, the hyperboloid, the sphere, the rotations, the Grassmann manifold of subspaces, and powers and products of them. After each retraction, the new point is brought back onto the manifold to the precision of the numbers, with `project` of Manifolds.jl, or the symmetric part for SPD matrices, so that rounding errors do not build up over thousands of steps. With `Euclidean`, the manifold of plain arrays, the gradient, the retraction and the transport are those of a flat space, and Riemannian Adam takes Adam's steps but for its second moment, one number for the array in place of one for each entry.

## How Does riemannian_setup Choose a Rule for Each Weight?

`riemannian_setup(model, ps; eta)` walks through the model's layers and their parameters, and asks `parameter_manifolds(layer, ps)` for the manifold of each. `BiMap` answers that its weight lies on the Stiefel manifold, `OrthDense` that its weight does and its bias is Euclidean, `HyperbolicEmbedding` that its points lie on a power of the hyperboloid, `CosineDense` and `SphereEmbedding` that theirs lie on a power of the sphere, `ProductEmbedding` that its points lie on powers of the hyperboloid and of the sphere and its scales are Euclidean, and `RotationLayer` and `RigidMotionLayer` that their rotations lie on the rotations SO(3), the translation of `RigidMotionLayer` being Euclidean; every other layer's parameters are Euclidean by default. Each parameter on a manifold other than Euclidean space gets Riemannian Adam on that manifold, and each Euclidean one gets the rule given as `euclidean`, Adam with the same step by default. The result is an Optimisers.jl state, so `Optimisers.update!(state, ps, gradient)` trains the whole network in one call, and a new layer of one's own declares its manifolds by adding a method of `parameter_manifolds`.

## Where Else in Pollis Is Optimisation on Manifolds?

Optimisation on Riemannian Manifolds, in the Optimise menu, minimises a function on a manifold with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a): gradient descent, conjugate gradients, quasi-Newton methods and trust regions, on manifolds of Manifolds.jl. It suits problems with one point to find, such as the Riemannian mean of a set of SPD matrices, the leading eigenvectors of a matrix on the Stiefel manifold, or a rotation that aligns two sets of points, where Riemannian Adam's stochastic steps are not needed. Manifold Learning, in the Model menu, works the other way round: it finds a low-dimensional manifold near which the data lie, with Isomap, locally linear embedding and diffusion maps, rather than training on a manifold known in advance.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Ber2022a"></a>Bergmann, R. (2022). Manopt.jl: Optimization on Manifolds in Julia. *Journal of Open Source Software* 7(70), 3866. [doi:10.21105/joss.03866](https://doi.org/10.21105/joss.03866)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-BG2019a"></a>Bécigneul, G. and Ganea, O.-E. (2019). Riemannian Adaptive Optimization Methods. *International Conference on Learning Representations (ICLR 2019)*. [arXiv:1810.00760](https://arxiv.org/abs/1810.00760)

## See Also

- [Networks of SPD Matrices](spd.md) · [Hyperbolic Embeddings and Graph Networks](hyperbolic.md) · [Networks on the Sphere](spheres.md) · [Rotations and Vector Neurons](rotations.md) · [Products of Manifolds](products.md) · [Rigid Motions and Equivariant Graph Networks](rigid.md)
