# Rigid Motion Networks (SO(3) and SE(3)): Overview

Rigid Motion Networks (SO(3) and SE(3)), one of the six panels of Riemannian Neural Networks, trains networks that learn rotations and rigid motions in three dimensions, predict them, or give answers that turn and move with their input, with RiemannianNetworks.jl on [Lux.jl (Pal, 2023)](#ref-Pal2023a), [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a) and [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a). Its five tabs are Point Cloud Alignment, Pose Regression, Vector Neurons, Camera Pose and Particle Dynamics.

## What Is a Rigid Motion Network?

A rigid motion network is a neural network in which rotations or rigid motions of three-dimensional space play a part: as a weight that is itself a rotation, as the output the network predicts, or as a change of the input that must move the output in the same way or leave it as it is. The rotations SO(3) are a curved manifold of 3 × 3 matrices, and the rigid motions SE(3), a rotation and a translation together, a manifold of 4 × 4 matrices; neither is a space of plain arrays. A learnable rotation trains with Riemannian Adam after [Bécigneul and Ganea (2019)](#ref-BG2019a), which keeps it a rotation at every step, and a predicted rotation is scored by its angle to the true one. Such networks serve robotics, cameras and motion capture, the alignment of scans, the classification of shapes seen in any orientation, and the simulation of particles and molecules.

## What Does Each Tab of Rigid Motion Networks (SO(3) and SE(3)) Compute?

**Point Cloud Alignment** turns a noisy scan of a shape back onto its reference with a learnable rotation, from points that are not paired, by minimising the chamfer distance between the clouds. **Pose Regression** reads the rotation of an object from the positions of its turned markers, with a network whose last layer makes a rotation of six numbers after [Zhou et al. (2019)](#ref-ZBLYL2019a). **Vector Neurons** classifies point clouds of four kinds of shape, trained on upright shapes alone and tested on shapes turned at random, with the layers of [Deng et al. (2021)](#ref-DLDPT...2021a). **Camera Pose** reads where a camera stands and how it is turned, a rigid motion of SE(3), from the places of known markers in its photograph. **Particle Dynamics** predicts where charged particles will be from where they are and how they move, with the E(n)-equivariant graph convolutions of [Garcia Satorras, Hoogeboom and Welling (2021)](#ref-GHW2021a). All five make their data in the code with a fixed seed, so each runs as it is.

## What Rotation and Rigid Motion Layers Does RiemannianNetworks.jl Provide?

For rotations, `rotation_exp`, `rotation_log` and `rotation_angle` move between axis-angle vectors and rotations and measure the angle between two rotations; `RotationLayer()` is a learnable rotation on `Rotations(3)`; `ToRotation()` makes six numbers a rotation by Gram-Schmidt; and `VNLinear`, `VNReLU` and `VNInvariant` are the Vector Neurons. For rigid motions, `pose_exp`, `pose_log` and `pose_inverse` move between six numbers and a pose and invert it, after [Solà, Deray and Atchuthan (2018)](#ref-SDA2018a); `ToPose()` makes nine numbers a pose; and `RigidMotionLayer()` is a learnable rotation and translation. `EGNNConv(in => out)` is the E(n)-equivariant graph convolution, with optional velocities and numbers on the edges. Every one of them has gradients from Enzyme and from Mooncake, and the layers are Lux layers.

## How Does Rigid Motion Networks (SO(3) and SE(3)) Train a Network?

Each tab defines `loss(model, ps, st, data...)`: the chamfer distance, the mean angle between the rotations given and the true ones, the cross-entropy of the kinds of shape, the angle plus the distance between the poses, or the squared error of the particles' positions. Each epoch differentiates it with `Enzyme.autodiff`, on all the training data or, in Particle Dynamics, on batches of 100 systems, before `Optimisers.update!` takes the step with the state of `riemannian_setup(model, ps)`. The rotation of `RotationLayer` gets Riemannian Adam on SO(3); other weights are plain arrays and get Adam. **Noise** and **Image Noise (Pixels)** set the noise of what is seen, **Starts** the random rotations alignment starts from, **Channels** the size of Vector Neurons and of `EGNNConv`, and **Learning Rate** and **Epochs** the step and the number of epochs.

## What Do the Actions of Rigid Motion Networks (SO(3) and SE(3)) Add?

Visualise draws the loss by epoch, the scan before and after alignment, the errors of the test views, the shapes upright and turned, the cameras round the object, and the particles of a test system. Diagnose checks that rotations and poses stay on SO(3) and SE(3), the chamfer distance of each start, and that Vector Neurons and `EGNNConv` turn as they should. Predict gives the rotations of new views, the kinds of new shapes, the poses of new photographs and the positions of a new system. Compare sets alignment beside [Kabsch (1976)](#ref-Kab1976a), six numbers beside quaternions, Vector Neurons and `EGNNConv` beside usual networks, and the camera poses beside their refinement on SE(3). Interpret explains the errors, and opens Optimisation on Riemannian Manifolds, with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a), and Manifold Learning. Export writes CSV files.

## Which Other Riemannian Neural Networks Does Pollis Have?

Rigid Motion Networks (SO(3) and SE(3)) is the fifth panel of the Riemannian Neural Networks submenu under Model › Neural Network Architectures, after SPD Matrix Networks, Hyperbolic Networks, Spherical Networks and Mixed-Curvature Networks, and before Flows on Manifolds, whose Orientations tab learns a distribution on SO(3) rather than a single rotation. Networks equivariant under SO(3) through spherical harmonics, which give features of higher order than vectors, are a family RiemannianNetworks.jl does not provide yet; the geometry of [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b) underlies them as it does these tabs.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of Rewriting Foreign Code for Machine Learning, Automatically Synthesize Fast Gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-Ber2022a"></a>Bergmann, R. (2022). Manopt.jl: Optimization on Manifolds in Julia. *Journal of Open Source Software* 7(70), 3866. [doi:10.21105/joss.03866](https://doi.org/10.21105/joss.03866)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-BG2019a"></a>Bécigneul, G. and Ganea, O.-E. (2019). Riemannian Adaptive Optimization Methods. *International Conference on Learning Representations (ICLR 2019)*. [arXiv:1810.00760](https://arxiv.org/abs/1810.00760)

<a id="ref-ZBLYL2019a"></a>Zhou, Y., Barnes, C., Lu, J., Yang, J. and Li, H. (2019). On the Continuity of Rotation Representations in Neural Networks. *2019 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 5738–5746. [doi:10.1109/CVPR.2019.00589](https://doi.org/10.1109/CVPR.2019.00589)

<a id="ref-DLDPT...2021a"></a>Deng, C., Litany, O., Duan, Y., Poulenard, A., Tagliasacchi, A. and Guibas, L. J. (2021). Vector Neurons: A General Framework for SO(3)-Equivariant Networks. *2021 IEEE/CVF International Conference on Computer Vision (ICCV)*, 12180–12189. [doi:10.1109/ICCV48922.2021.01198](https://doi.org/10.1109/ICCV48922.2021.01198)

<a id="ref-GHW2021a"></a>Garcia Satorras, V., Hoogeboom, E. and Welling, M. (2021). E(n) Equivariant Graph Neural Networks. *Proceedings of the 38th International Conference on Machine Learning (ICML 2021)*, 9323–9332. [arXiv:2102.09844](https://arxiv.org/abs/2102.09844)

<a id="ref-SDA2018a"></a>Solà, J., Deray, J. and Atchuthan, D. (2018). A Micro Lie Theory for State Estimation in Robotics. [arXiv:1812.01537](https://arxiv.org/abs/1812.01537)

<a id="ref-Kab1976a"></a>Kabsch, W. (1976). A Solution for the Best Rotation to Relate Two Sets of Vectors. *Acta Crystallographica Section A* 32(5), 922–923. [doi:10.1107/S0567739476001873](https://doi.org/10.1107/S0567739476001873)

## See Also

- [Factsheet](rot-factsheet.md) · [Rotations and Vector Neurons](rotations.md) · [Rigid Motions and Equivariant Graph Networks](rigid.md) · [Weights on Manifolds](optimisation.md)
