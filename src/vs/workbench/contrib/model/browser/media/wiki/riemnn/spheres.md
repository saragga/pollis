# Spherical Networks: Networks on the Sphere

How the Cosine Classifier, Cities on the Globe and Portfolio Compositions tabs of Spherical Networks treat unit vectors as points of a sphere, with the sphere layers of RiemannianNetworks.jl.

## Why Keep Unit Vectors on the Sphere?

A unit vector, a vector of length 1, is a point of the unit sphere, and many quantities are unit vectors by nature or by choice: a direction in space, a place on the Earth, a set of features divided by its length so that only its direction counts. Two unit vectors are compared by the angle between them, and their cosine is their dot product. A weight that must be a unit vector loses its length after an ordinary gradient step; dividing it by its length again after each step pulls it back, but Riemannian Adam takes its steps along the sphere from the start, as Weights on Manifolds explains. `ToSphere()` divides each column of its input by its length, and `sphere_distance(x, y)` measures the angle between columns, the great-circle distance on the unit sphere.

## How Does CosineDense Classify by Angle?

`CosineDense(in => out; scale)` gives, for each of its `out` classes, `scale` times the cosine between the input and a unit vector of that class, the normalised softmax classifier of [Wang et al. (2017)](#ref-WXCY2017a). An ordinary dense layer scores a class by a dot product, which grows with the length of the input and of the weight, so that a long feature vector receives confident scores whatever its direction. The cosine depends on the direction alone, and each class's unit vector, its prototype, is the direction its members point to. Cosines lie between −1 and 1, so a softmax of the cosines themselves stays nearly flat and its loss cannot fall far; the **Scale** input of the Cosine Classifier tab multiplies them before the softmax, and a larger scale gives sharper probabilities.

## How Is the Great-Circle Distance Computed?

The great-circle distance between two points of the unit sphere is the angle between them, in radians; on a sphere of radius r, such as the Earth, it is r times that angle. Written as `acos(dot(x, y))`, it loses precision for points close together, where the cosine is near 1, and its gradient is infinite where the two points meet. `sphere_distance` writes it as `2 atan(|x − y|, |x + y|)`, the half-angle form, which is accurate for points close together and for points nearly opposite, and whose gradient stays finite, so that a loss of distances can be trained with Enzyme from any starting points.

## How Does SphereEmbedding Place Points From Their Distances?

`SphereEmbedding(n, d)` holds a learnable point of the sphere of dimension d for each of n items, the columns of its weight, on a power of `Sphere(d)` of Manifolds.jl. Given the distances between the items, the loss of the Cities on the Globe tab is the mean squared difference between the great-circle distances of the points and the distances given, as in metric multidimensional scaling. Distances alone fix the points only up to a rotation or a reflection of the sphere, which keep every distance; the found points are therefore turned onto known places, by the rotation or reflection that fits them best after [Kabsch (1976)](#ref-Kab1976a), before they are read as latitudes and longitudes. The classical scaling of [Torgerson (1952)](#ref-Tor1952a), which places the items in a flat plane, distorts long distances that wrap around a globe.

## Why Are Compositions Points of a Sphere?

A composition, such as the weights of a portfolio in its asset classes, is a set of non-negative shares that sum to 1. The square roots of the shares have squares that sum to 1, so they form a unit vector, a point of the positive part of a sphere, and [Scealy and Welsh (2011)](#ref-SW2011a) model compositions in that form. A share of zero stays a coordinate of zero, which the log-ratios of [Aitchison (1982)](#ref-Ait1982a) cannot take: they need every zero replaced by a small number first. The cosine between two square-root compositions is their Bhattacharyya coefficient, 1 for equal compositions and 0 for compositions with no asset in common, and the square of a unit vector is again a composition, so the prototypes of CosineDense read as typical weights.

## Where Else Are Embeddings on the Sphere Used?

Contrastive learning trains networks whose outputs are divided by their length, so that each embedding is a point of a sphere and two embeddings are compared by their cosine. [Wang and Isola (2020)](#ref-WI2020a) describe what such training seeks as two properties on the sphere: alignment, similar items close together, and uniformity, the embeddings spread evenly over the sphere so that they keep as much information as they can. Directions in space, such as those of winds, of currents or of the axes of molecules, and positions on the Earth are other quantities whose natural space is a sphere. `ToSphere` places the outputs of any Lux network on the sphere, and `sphere_distance` compares them there.

## References

<a id="ref-WXCY2017a"></a>Wang, F., Xiang, X., Cheng, J. and Yuille, A. L. (2017). NormFace: L2 Hypersphere Embedding for Face Verification. *Proceedings of the 25th ACM International Conference on Multimedia*, 1041–1049. [doi:10.1145/3123266.3123359](https://doi.org/10.1145/3123266.3123359)

<a id="ref-Kab1976a"></a>Kabsch, W. (1976). A Solution for the Best Rotation to Relate Two Sets of Vectors. *Acta Crystallographica Section A* 32(5), 922–923. [doi:10.1107/S0567739476001873](https://doi.org/10.1107/S0567739476001873)

<a id="ref-Tor1952a"></a>Torgerson, W. S. (1952). Multidimensional Scaling: I. Theory and Method. *Psychometrika* 17(4), 401–419. [doi:10.1007/BF02288916](https://doi.org/10.1007/BF02288916)

<a id="ref-SW2011a"></a>Scealy, J. L. and Welsh, A. H. (2011). Regression for Compositional Data by using Distributions Defined on the Hypersphere. *Journal of the Royal Statistical Society Series B: Statistical Methodology* 73(3), 351–375. [doi:10.1111/j.1467-9868.2010.00766.x](https://doi.org/10.1111/j.1467-9868.2010.00766.x)

<a id="ref-Ait1982a"></a>Aitchison, J. (1982). The Statistical Analysis of Compositional Data. *Journal of the Royal Statistical Society Series B: Statistical Methodology* 44(2), 139–160. [doi:10.1111/j.2517-6161.1982.tb01195.x](https://doi.org/10.1111/j.2517-6161.1982.tb01195.x)

<a id="ref-WI2020a"></a>Wang, T. and Isola, P. (2020). Understanding Contrastive Representation Learning through Alignment and Uniformity on the Hypersphere. *Proceedings of the 37th International Conference on Machine Learning (ICML 2020)*. [doi:10.48550/arXiv.2005.10242](https://doi.org/10.48550/arXiv.2005.10242)

## See Also

- [Overview](sph-overview.md) · [Factsheet](sph-factsheet.md) · [Weights on Manifolds](optimisation.md)
