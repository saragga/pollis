# Rigid Motion Networks (SO(3) and SE(3)): Rotations and Vector Neurons

How the Point Cloud Alignment, Pose Regression and Vector Neurons tabs of Rigid Motion Networks (SO(3) and SE(3)) learn, predict and respect rotations in three dimensions, with the rotation layers of RiemannianNetworks.jl.

## What Is the Rotation Group SO(3)?

A rotation in three dimensions is a 3 × 3 matrix R whose columns are orthonormal and whose determinant is 1; the rotations form the special orthogonal group SO(3), a manifold of dimension 3, which Manifolds.jl calls `Rotations(3)`. A matrix with orthonormal columns and determinant −1 is a reflection, not a rotation. Adding two rotations, or taking a plain gradient step on one, gives a matrix that is no longer a rotation, so a weight that must be a rotation is trained with steps along SO(3), as Weights on Manifolds explains. Rotations turn the points of a shape, the markers of an object seen from a camera, or the frame of a robot's tool, and composing two rotations multiplies their matrices.

## How Are Axis and Angle Turned Into a Rotation and Back?

Every rotation turns space by an angle about an axis, and the axis-angle vector w, the axis scaled by the angle, has three numbers. `rotation_exp(w)` makes the rotation by Rodrigues' formula, I + a K + b K², with K the matrix of the cross product with w, a = sin(t) / t and b = (1 − cos(t)) / t² for t = |w|, taken from their series when t is close to zero so that a rotation near the identity loses no precision. `rotation_log(R)` gives w back, with its length, the angle, below pi. Near a half turn, two axis-angle vectors of nearly equal length describe nearly the same rotation, so w changes quickly there.

## How Is the Angle Between Two Rotations Measured?

The angle of the rotation that takes R1 to R2, the rotation transpose(R1) * R2, is the geodesic distance between R1 and R2 on SO(3), between 0 and pi. `rotation_angle(R1, R2)` computes it from the cosine of that angle, (trace − 1) / 2, and its sine, from the antisymmetric part, as `atan(sin, cos)`: written as the arc cosine of the cosine alone, its gradient would be infinite where the two rotations meet, which is where training is meant to end. For arrays of 3 × 3 × n, it gives the n angles of their slices, the loss of a network that predicts n rotations.

## How Does a Network Predict a Rotation?

A network that predicts a rotation must give an output that is a rotation. Euler angles and quaternions, three or four numbers, describe every rotation, but [Zhou et al. (2019)](#ref-ZBLYL2019a) showed that no representation of SO(3) in four or fewer real numbers is continuous, so a network that outputs them must jump somewhere, and they proposed six numbers instead. `ToRotation()` takes six numbers, two vectors of three, and makes them a rotation by Gram-Schmidt: the first vector divided by its length, the part of the second orthogonal to it divided by its length, and their cross product, the three columns. The Pose Regression tab ends its network with `ToRotation` and trains it on the angle of `rotation_angle`.

## How Does RotationLayer Align Two Point Clouds?

`RotationLayer()` holds one learnable rotation R, on `Rotations(3)`, and turns the points in the columns of its input, `R * x`. When the points of two clouds are paired, the rotation that brings one nearest the other in least squares has a closed form, the rotation of [Kabsch (1976)](#ref-Kab1976a), from a singular value decomposition. When they are not paired, as with two scans of the same surface, the Point Cloud Alignment tab trains `RotationLayer` on the chamfer distance: the mean squared distance from each point of one cloud to the nearest point of the other, both ways. The chamfer distance has local minima, near rotations that match one part of a shape to another, so training starts from several random rotations, the **Starts** input, and keeps the one that reaches the least distance.

## What Are Vector Neurons?

Vector Neurons, of [Deng et al. (2021)](#ref-DLDPT...2021a), are layers whose features are vectors of three entries, so that turning the input point cloud by a rotation turns every feature by the same rotation: the layers are equivariant under SO(3). `VNLinear(in => out)` makes each of a point's `out` vectors a combination of its `in` vectors. `VNReLU(channels)` learns a direction for each vector, keeps the vector when it points along that direction and removes its component along it when it points away. `VNInvariant(channels)` gives each vector's coordinates in three vectors made from the point's own, which do not change when the cloud turns, the features from which a dense layer classifies a shape in any orientation. A point needs two vectors or more, such as its position from the centroid and its offset from its neighbours: with one, all its channels lie along it, and `VNReLU` can only keep or remove it.

## References

<a id="ref-ZBLYL2019a"></a>Zhou, Y., Barnes, C., Lu, J., Yang, J. and Li, H. (2019). On the Continuity of Rotation Representations in Neural Networks. *2019 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 5738–5746. [doi:10.1109/CVPR.2019.00589](https://doi.org/10.1109/CVPR.2019.00589)

<a id="ref-Kab1976a"></a>Kabsch, W. (1976). A Solution for the Best Rotation to Relate Two Sets of Vectors. *Acta Crystallographica Section A* 32(5), 922–923. [doi:10.1107/S0567739476001873](https://doi.org/10.1107/S0567739476001873)

<a id="ref-DLDPT...2021a"></a>Deng, C., Litany, O., Duan, Y., Poulenard, A., Tagliasacchi, A. and Guibas, L. J. (2021). Vector Neurons: A General Framework for SO(3)-Equivariant Networks. *2021 IEEE/CVF International Conference on Computer Vision (ICCV)*, 12180–12189. [doi:10.1109/ICCV48922.2021.01198](https://doi.org/10.1109/ICCV48922.2021.01198)

## See Also

- [Overview](rot-overview.md) · [Factsheet](rot-factsheet.md) · [Rigid Motions and Equivariant Graph Networks](rigid.md) · [Weights on Manifolds](optimisation.md)
