# Spherical Networks: Overview

Spherical Networks, one of the six panels of Riemannian Neural Networks, trains networks whose weights or outputs are unit vectors, points of a sphere, with RiemannianNetworks.jl on [Lux.jl (Pal, 2023)](#ref-Pal2023a), [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a) and [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a). Its three tabs are Cosine Classifier, Cities on the Globe and Portfolio Compositions.

## What Is a Spherical Network?

A spherical network is a neural network in which some quantities are kept at length 1: the features it compares, the prototypes of its classes, or the points it embeds. Such quantities live on a sphere, where the natural measure of how far apart two of them are is the angle between them rather than the straight line through the inside of the sphere. Keeping a weight on the sphere during training needs steps along the sphere, which the Riemannian Adam of RiemannianNetworks.jl takes after [Bécigneul and Ganea (2019)](#ref-BG2019a), with the geometry of [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b).

## What Does Each Tab of Spherical Networks Compute?

**Cosine Classifier** finds the species of the Palmer penguins of [Gorman, Williams and Fraser (2014)](#ref-GWF2014a), from PollisDatasets.jl, with a network whose last layer scores each species by the cosine between the penguin's features and a unit vector of that species, after [Wang et al. (2017)](#ref-WXCY2017a). **Cities on the Globe** finds the places of 26 cities on a sphere from the distances between them alone. **Portfolio Compositions** finds the style of simulated funds from the square roots of their weights, points of a sphere after [Scealy and Welsh (2011)](#ref-SW2011a), and the prototype of each style. Each tab runs as it is, with the penguins of the package of datasets, the cities written into the code, or funds made with a fixed seed.

## What Sphere Layers Does RiemannianNetworks.jl Provide?

RiemannianNetworks.jl has four names for the sphere. `ToSphere()` divides each column of its input by its length. `sphere_distance(x, y)` gives the great-circle distance between columns. `CosineDense(in => out; scale)` scores each of `out` classes by the cosine between the input and a unit vector of its own, its weight on a power of `Sphere(in - 1)`. `SphereEmbedding(n, d)` holds a learnable point of the sphere of dimension d for each of n items, on a power of `Sphere(d)`. Each is a Lux layer or a function that Enzyme and Mooncake differentiate.

## How Does Spherical Networks Train a Network?

Each tab writes a loss `loss(model, ps, st, data...)` and, at every epoch, differentiates it on all the training data with `Enzyme.autodiff`, then steps with `Optimisers.update!` and the state `riemannian_setup(model, ps)` makes: Riemannian Adam for the unit vectors of `CosineDense` and the points of `SphereEmbedding`, Adam for the dense layers before them. The Cosine Classifier minimises the cross-entropy of the species, Cities on the Globe the squared differences between the points' distances and those given, and Portfolio Compositions minus the mean cosine between each fund and its style's prototype. The **Scale**, **Learning Rate** and **Epochs** inputs set the sharpness of the cosine scores, the step and the number of epochs.

## What Do the Actions of Spherical Networks Add?

Visualise draws the loss by epoch, the cosines of the test penguins to their species, the places found on a map beside the real ones, and the prototypes of the styles. Diagnose checks that the weights stayed of length 1, the distance errors of each city, and the errors among funds that hold nothing in an asset. Predict gives the species of new measurements, places a new city from its distances, and gives the style of new funds. Compare sets the cosine classifier beside an ordinary dense layer, the globe beside the classical scaling of [Torgerson (1952)](#ref-Tor1952a) in the plane, and the prototypes beside the log-ratios of [Aitchison (1982)](#ref-Ait1982a). Interpret gives the angles between the prototypes and the found places against the real ones, turned onto them after [Kabsch (1976)](#ref-Kab1976a), and opens Optimisation on Riemannian Manifolds, with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a), and Manifold Learning. Export writes the places and the prototypes to CSV files.

## Which Other Riemannian Neural Networks Does Pollis Have?

Spherical Networks shares the Riemannian Neural Networks submenu, under Model › Neural Network Architectures, with SPD Matrix Networks, which classifies covariance matrices; Hyperbolic Networks, which embeds trees and graphs in a space of negative curvature, where a sphere has positive curvature; Mixed-Curvature Networks, whose products of spaces may have a spherical factor; Rigid Motion Networks (SO(3) and SE(3)), whose rotations act on the sphere of directions in space; and Flows on Manifolds, which draws new points on the sphere among other manifolds. The normalised embeddings of contrastive learning, discussed by [Wang and Isola (2020)](#ref-WI2020a), are points of a sphere too, and `ToSphere` places the outputs of any Lux network there.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of Rewriting Foreign Code for Machine Learning, Automatically Synthesize Fast Gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-Ber2022a"></a>Bergmann, R. (2022). Manopt.jl: Optimization on Manifolds in Julia. *Journal of Open Source Software* 7(70), 3866. [doi:10.21105/joss.03866](https://doi.org/10.21105/joss.03866)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-BG2019a"></a>Bécigneul, G. and Ganea, O.-E. (2019). Riemannian Adaptive Optimization Methods. *International Conference on Learning Representations (ICLR 2019)*. [arXiv:1810.00760](https://arxiv.org/abs/1810.00760)

<a id="ref-GWF2014a"></a>Gorman, K. B., Williams, T. D. and Fraser, W. R. (2014). Ecological Sexual Dimorphism and Environmental Variability within a Community of Antarctic Penguins (Genus Pygoscelis). *PLoS ONE* 9(3), e90081. [doi:10.1371/journal.pone.0090081](https://doi.org/10.1371/journal.pone.0090081)

<a id="ref-WXCY2017a"></a>Wang, F., Xiang, X., Cheng, J. and Yuille, A. L. (2017). NormFace: L2 Hypersphere Embedding for Face Verification. *Proceedings of the 25th ACM International Conference on Multimedia*, 1041–1049. [doi:10.1145/3123266.3123359](https://doi.org/10.1145/3123266.3123359)

<a id="ref-SW2011a"></a>Scealy, J. L. and Welsh, A. H. (2011). Regression for Compositional Data by using Distributions Defined on the Hypersphere. *Journal of the Royal Statistical Society Series B: Statistical Methodology* 73(3), 351–375. [doi:10.1111/j.1467-9868.2010.00766.x](https://doi.org/10.1111/j.1467-9868.2010.00766.x)

<a id="ref-Tor1952a"></a>Torgerson, W. S. (1952). Multidimensional Scaling: I. Theory and Method. *Psychometrika* 17(4), 401–419. [doi:10.1007/BF02288916](https://doi.org/10.1007/BF02288916)

<a id="ref-Ait1982a"></a>Aitchison, J. (1982). The Statistical Analysis of Compositional Data. *Journal of the Royal Statistical Society Series B: Statistical Methodology* 44(2), 139–160. [doi:10.1111/j.2517-6161.1982.tb01195.x](https://doi.org/10.1111/j.2517-6161.1982.tb01195.x)

<a id="ref-Kab1976a"></a>Kabsch, W. (1976). A Solution for the Best Rotation to Relate Two Sets of Vectors. *Acta Crystallographica Section A* 32(5), 922–923. [doi:10.1107/S0567739476001873](https://doi.org/10.1107/S0567739476001873)

<a id="ref-WI2020a"></a>Wang, T. and Isola, P. (2020). Understanding Contrastive Representation Learning through Alignment and Uniformity on the Hypersphere. *Proceedings of the 37th International Conference on Machine Learning (ICML 2020)*. [doi:10.48550/arXiv.2005.10242](https://doi.org/10.48550/arXiv.2005.10242)

## See Also

- [Factsheet](sph-factsheet.md) · [Networks on the Sphere](spheres.md) · [Weights on Manifolds](optimisation.md)
