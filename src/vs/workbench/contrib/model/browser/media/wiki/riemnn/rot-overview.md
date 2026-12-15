# Rotation Networks (SO(3)): Overview

Rotation Networks (SO(3)), one of the four panels of Riemannian Neural Networks, trains networks that learn rotations in three dimensions, predict them, or give the same answer however their input is turned, with RiemannianNetworks.jl on [Lux.jl (Pal, 2023)](#ref-Pal2023a), [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a) and [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a). Its three tabs are Point Cloud Alignment, Pose Regression and Vector Neurons.

## What Is a Rotation Network?

A rotation network is a neural network in which rotations of three-dimensional space play a part: as a weight that is itself a rotation, as the output the network predicts, or as a change of the input the network must not be misled by. Each of these needs the geometry of the rotations SO(3), a curved manifold of 3 × 3 matrices, rather than that of plain arrays. A learnable rotation trains with Riemannian Adam after [Bécigneul and Ganea (2019)](#ref-BG2019a), which keeps it a rotation at every step, and a predicted rotation is scored by its angle to the true one. Such networks serve robotics, motion capture, the alignment of scans and molecules, and the classification of shapes seen in any orientation.

## What Does Each Tab of Rotation Networks (SO(3)) Compute?

**Point Cloud Alignment** turns a noisy scan of a shape back onto its reference with a learnable rotation, from points that are not paired, by minimising the chamfer distance between the clouds. **Pose Regression** reads the rotation of an object from the positions of its turned markers, with a network whose last layer makes a rotation of six numbers after [Zhou et al. (2019)](#ref-ZBLYL2019a). **Vector Neurons** classifies point clouds of four kinds of shape, trained on upright shapes alone and tested on shapes turned at random, with the layers of [Deng et al. (2021)](#ref-DLDPT...2021a). All three make their shapes, views or clouds in the code with a fixed seed, so each runs as it is.

## What Rotation Layers Does RiemannianNetworks.jl Provide?

RiemannianNetworks.jl has three functions and five layers for rotations. `rotation_exp` and `rotation_log` turn an axis-angle vector into a rotation and back, and `rotation_angle` gives the angle between two rotations. `RotationLayer()` is a learnable rotation on `Rotations(3)` that turns the points of its input. `ToRotation()` makes six numbers a rotation by Gram-Schmidt. `VNLinear`, `VNReLU` and `VNInvariant` are the Vector Neurons: the first two turn with the point cloud, the third gives features that do not. Every one of them has gradients from Enzyme and from Mooncake, and the layers are Lux layers.

## How Does Rotation Networks (SO(3)) Train a Network?

Each tab defines `loss(model, ps, st, data...)`, the chamfer distance, the mean angle between the rotations given and the true ones, or the cross-entropy of the kinds of shape, and every epoch differentiates it on all the training data with `Enzyme.autodiff` before `Optimisers.update!` takes the step with the state of `riemannian_setup(model, ps)`. The rotation of `RotationLayer` gets Riemannian Adam on SO(3); the weights of the dense layers and of Vector Neurons are plain arrays and get Adam. The **Noise** input sets the noise of the scan and of the markers, **Starts** the number of random rotations alignment starts from, **Channels** the number of vectors Vector Neurons keep at each point, and **Learning Rate** and **Epochs** the step and the number of epochs.

## What Do the Actions of Rotation Networks (SO(3)) Add?

Visualise draws the loss by epoch, the scan before and after the rotation found, the errors of the test views, and the shapes upright and turned. Diagnose checks that the rotations are orthogonal with determinant 1, the chamfer distance each start reached, and how little the scores of Vector Neurons change when the shapes turn. Predict gives the rotations of new views and the kinds of new shapes. Compare sets the rotation found beside that of [Kabsch (1976)](#ref-Kab1976a) from paired points, the six numbers beside quaternions, and Vector Neurons beside a point network that does not turn with the shape. Interpret gives the axis and angle of the rotation, the views with the largest errors and the shapes confused, and opens Optimisation on Riemannian Manifolds, with [Manopt.jl (Bergmann, 2022)](#ref-Ber2022a), and Manifold Learning. Export writes the aligned scan and the rotations to CSV files.

## Which Other Riemannian Neural Networks Does Pollis Have?

Rotation Networks (SO(3)) is the fourth panel of the Riemannian Neural Networks submenu under Model › Neural Network Architectures, after SPD Matrix Networks, Hyperbolic Networks and Spherical Networks. Each of the four keeps its points or weights on one manifold. Networks equivariant under the rigid motions SE(3), rotations and translations together, as used for molecules and for robots, and networks equivariant under SO(3) through spherical harmonics, are families RiemannianNetworks.jl does not provide yet; the geometry of [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b) underlies them as it does these tabs.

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

<a id="ref-Kab1976a"></a>Kabsch, W. (1976). A Solution for the Best Rotation to Relate Two Sets of Vectors. *Acta Crystallographica Section A* 32(5), 922–923. [doi:10.1107/S0567739476001873](https://doi.org/10.1107/S0567739476001873)

## See Also

- [Factsheet](rot-factsheet.md) · [Rotations and Vector Neurons](rotations.md) · [Weights on Manifolds](optimisation.md)
