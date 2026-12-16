# Rigid Motions and Equivariant Graph Networks

The rigid motions SE(3), how RiemannianNetworks.jl computes their exponential and logarithm, how a network predicts a pose and how a pose is refined on SE(3), and the E(n)-equivariant graph convolution `EGNNConv`, as used in the Camera Pose and Particle Dynamics tabs of Rigid Motion Networks (SO(3) and SE(3)).

## What Is a Rigid Motion of SE(3)?

A rigid motion of three-dimensional space turns it by a rotation R and then moves it by a translation p, so that a point x goes to R x + p. Lengths and angles are kept, and nothing is mirrored. The rigid motions form the special Euclidean group SE(3), a manifold of dimension six: three for the rotation and three for the translation. RiemannianNetworks.jl writes a rigid motion as the 4 × 4 matrix `[R p; 0 0 0 1]`, so that composing two motions is multiplying their matrices and `pose_inverse(P)` gives `[transpose(R) -transpose(R) p; 0 0 0 1]`. The pose of a camera, a robot's hand or a rigid part of a molecule is a rigid motion: the one that takes the coordinates of a point in the object's own frame to its coordinates in another frame, such as the camera's. [Solà, Deray and Atchuthan (2018)](#ref-SDA2018a) set out the calculus of SE(3) used in state estimation for robots.

## How Do pose_exp and pose_log Move Between Six Numbers and a Pose?

`pose_exp(xi)` takes six numbers `xi = [w; v]`, a rotation `w`, written as its axis times its angle, and a velocity `v`, and gives the rigid motion reached by moving along them for a unit of time from the identity. The rotation is `rotation_exp(w)`, and the translation is `V v`, where `V = I + b K + c K^2`, K is the cross-product matrix of w, t is the length of w, b = (1 − cos t) / t² and c = (t − sin t) / t³. `pose_log(P)` goes back: `w = rotation_log(R)` and `v = V^-1 p`, with `V^-1 = I − K / 2 + e K^2` and e = (1 − (t / 2) cot(t / 2)) / t². Both formulas are those of [Solà, Deray and Atchuthan (2018)](#ref-SDA2018a). When t is small, b, c and e come from their series in t², which keeps the results exact to the last digits near the identity, where the closed forms lose precision.

## How Does ToPose Make a Pose From Nine Numbers?

`ToPose()` is a Lux layer without weights whose input has nine numbers in each column. The first six become a rotation by Gram-Schmidt, as `ToRotation()` makes it: [Zhou et al. (2019)](#ref-ZBLYL2019a) show that this representation of rotations is continuous, which Euler angles and quaternions are not, and that networks learn it better. The last three are the translation as they are. The output is an array of 4 × 4 × n poses, each a rigid motion of SE(3) by construction, whatever the weights of the layers before it. A loss for poses adds two parts in their own units: `rotation_angle` between the rotations given and the true ones, in radians, and the distance between the translations, or between the places of the camera that they imply. The weight given to each part sets how many metres an error of one radian is worth.

## How Is a Pose Refined on SE(3)?

A network gives a pose close to the true one, but not the closest to what was seen. A refinement looks for the small rigid motion `pose_exp(xi)` that, applied after the network's pose P0, brings the projections of the known points nearest to those seen in the image. Gauss-Newton steps on the six numbers xi do this: each step solves a least-squares problem in the Jacobian of the reprojection errors with respect to xi, and the pose stays a rigid motion at every step because it is always `pose_exp(xi) * P0`. Classical methods of the perspective-n-point problem, such as the EPnP of [Lepetit, Moreno-Noguer and Fua (2009)](#ref-LMF2009a), find a pose from the points alone and are refined the same way. Steps in the six numbers of the tangent space, rather than in the twelve entries of R and p, are what [Solà, Deray and Atchuthan (2018)](#ref-SDA2018a) recommend for estimation on Lie groups.

## What Is an E(n)-Equivariant Graph Convolution?

An E(n)-equivariant graph network, after [Garcia Satorras, Hoogeboom and Welling (2021)](#ref-GHW2021a), works on nodes that have features h, such as a charge or a type of atom, and coordinates x in space. Turning, mirroring or moving the input moves the coordinates of its output in the same way, and leaves its features as they were. `EGNNConv(in => out)` computes, for each pair of nodes i and j joined by an edge, a message m_ij from h_i, h_j, the squared distance |x_i − x_j|² and, optionally, numbers of the edge such as the product of two charges. Each node's coordinates then move by the mean over the other nodes of (x_i − x_j) times a number made from m_ij, and its features become a function of h_i and the sum of its messages, plus h_i when `in == out`. Because the messages see only distances, and the coordinates move only along differences of coordinates, the layer is equivariant under the rigid motions and the reflections. Its weights are plain arrays and train with Adam.

## What Do Velocities Add to EGNNConv?

With `velocity = true`, `EGNNConv` takes velocities v as well, and each node's coordinates move by a number made from its features times its velocity, besides the move from its messages. The velocities turn with the system but do not move with a translation, so the layer stays equivariant. As in [Garcia Satorras, Hoogeboom and Welling (2021)](#ref-GHW2021a), every layer is given the initial velocities, which it passes on unchanged, so that a chain of layers can read them at each step. This is the form used to predict where particles will be from where they are and how fast they move. With `edge_features`, the layer reads numbers for each pair of nodes, `edge_features × n × n × graphs`, such as the product of their charges, which decides whether two particles repel or attract.

## When Is an Equivariant Network Worth Using?

An equivariant network is worth using when the answer to a problem turns and moves with its input: the forces in a molecule, the future positions of particles, the pose of an object relative to a scan. A usual network has to learn this from data, and learns it only for the orientations it has seen; an equivariant one has it built in, needs fewer examples, and gives the right answer for any orientation. The price is a narrower design: the layer may use only distances, differences of coordinates and features that do not turn. Rigid Motion Networks (SO(3) and SE(3)) shows the difference in Particle Dynamics, where its Compare action trains a usual network on the same inputs and tests both on the systems as they are and turned.

## References

<a id="ref-SDA2018a"></a>Solà, J., Deray, J. and Atchuthan, D. (2018). A Micro Lie Theory for State Estimation in Robotics. [arXiv:1812.01537](https://arxiv.org/abs/1812.01537)

<a id="ref-ZBLYL2019a"></a>Zhou, Y., Barnes, C., Lu, J., Yang, J. and Li, H. (2019). On the Continuity of Rotation Representations in Neural Networks. *2019 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 5738–5746. [doi:10.1109/CVPR.2019.00589](https://doi.org/10.1109/CVPR.2019.00589)

<a id="ref-LMF2009a"></a>Lepetit, V., Moreno-Noguer, F. and Fua, P. (2009). EPnP: An Accurate O(n) Solution to the PnP Problem. *International Journal of Computer Vision* 81(2), 155–166. [doi:10.1007/s11263-008-0152-6](https://doi.org/10.1007/s11263-008-0152-6)

<a id="ref-GHW2021a"></a>Garcia Satorras, V., Hoogeboom, E. and Welling, M. (2021). E(n) Equivariant Graph Neural Networks. *Proceedings of the 38th International Conference on Machine Learning (ICML 2021)*, 9323–9332. [arXiv:2102.09844](https://arxiv.org/abs/2102.09844)

## See Also

- [Overview](rot-overview.md) · [Factsheet](rot-factsheet.md) · [Rotations and Vector Neurons](rotations.md) · [Weights on Manifolds](optimisation.md)
