# Flows on Manifolds: Overview

Flows on Manifolds, one of the six panels of Riemannian Neural Networks, learns distributions of data that live on curved spaces and draws new points from them, by Riemannian flow matching with RiemannianNetworks.jl on [Lux.jl (Pal, 2023)](#ref-Pal2023a), [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a) and [Manifolds.jl (Axen et al., 2023)](#ref-ABBR2023a). Its three tabs are Global Earthquakes, on the sphere, Orientations, on the rotations SO(3), and Torsion Angles, on the torus.

## What Is a Generative Flow on a Manifold?

A generative flow on a manifold is a network that gives a velocity at each point of the manifold and each time between 0 and 1, trained so that uniform points which follow the velocities end distributed as the data are. Drawing new data is then drawing uniform points and following the velocities along the manifold. Directions on the Earth, orientations of objects and angles that wrap round are data of this kind: a model in the flat space around them would put probability off the manifold, or treat two nearby angles on either side of 180 degrees as far apart. [Mathieu and Nickel (2020)](#ref-MN2020a) trained such flows by solving differential equations; Flows on Manifolds uses the flow matching of [Lipman et al. (2023)](#ref-LCBNL2023a), extended to manifolds by [Chen and Lipman (2024)](#ref-CL2024a), which needs none during training.

## What Does Each Tab of Flows on Manifolds Compute?

**Global Earthquakes** learns where strong earthquakes happen, from the 3,729 earthquakes of magnitude 6 or more of 2000 to 2024 in the catalogue of the [U.S. Geological Survey (2017)](#ref-USGS2017a), read from PollisDatasets.jl; four in five train and the others test. **Orientations** learns the orientations of a regular tetrahedron as a camera would estimate them, known only up to the object's 12 symmetries, a distribution on SO(3) with 12 peaks of the kind [Murphy et al. (2021)](#ref-MEJRM2021a) model. **Torsion Angles** learns pairs of torsion angles of a protein's backbone, simulated in the three regions of the plot of [Ramachandran, Ramakrishnan and Sasisekharan (1963)](#ref-RRS1963a). Each prints the loss and compares the samples with the data: by distance along the Earth, by angle to the symmetric orientations, or by the share of each region.

## What Tools of RiemannianNetworks.jl Does Flows on Manifolds Use?

`uniform_points(rng, M, n)` draws n uniform points of the sphere `Sphere(2)`, the rotations `Rotations(3)` or the torus `Torus(2)`. `flow_path(M, x0, x1, t)` gives the points at time t of the geodesics from x0 to x1 and their velocities, the targets of training. `flow_features(M, x)` makes the points inputs of a network: the vectors of the sphere, the nine entries of the rotations, or the cosines and sines of the angles. `tangent_projection(M, x, v)` makes a velocity tangent to the sphere. `flow_step(M, x, v, h)` moves points along the exponential map, and `flow_sample(field, M, x0; steps)` takes Euler steps from time 0 to 1 with the velocities a function `field(x, t)` gives. The network itself is a chain of Lux dense layers, and Enzyme gives its gradients.

## How Does Flows on Manifolds Train a Flow?

Each step of training draws 512 data points, 512 uniform points and 512 times, and `flow_path` gives the points between them and the velocities there. The loss, `loss(model, ps, st, input, ...)`, is the mean squared difference between the network's velocity and the path's, the velocity first made tangent to the sphere in Global Earthquakes. `Enzyme.autodiff` differentiates it and `Optimisers.update!` takes the step, with the Adam that `riemannian_setup` gives to the dense layers, whose weights are plain arrays. Samples follow the learnt velocities from uniform points with `flow_sample`. The **Learning Rate** input sets Adam's step, **Training Steps** the number of steps of training, and **Integration Steps** the number of Euler steps along the exponential map when samples are drawn.

## What Do the Actions of Flows on Manifolds Add?

Visualise draws the loss by step, the test earthquakes and the samples on a map, the orientations and the samples as axis-angle vectors, and a Ramachandran plot of the angles and the samples. Diagnose checks that the samples lie on the manifold, and how the samples change with fewer and more integration steps. Predict draws new earthquakes, with the place of the nearest one of the catalogue, new orientations and new torsion angles. Compare trains the same network by flow matching in the flat space around the manifold, along straight lines, and sets its samples beside those of the flow on the manifold. Interpret gives the samples by latitude, by symmetry and by region, and opens Optimisation on Riemannian Manifolds and Manifold Learning. Export writes the samples to a CSV file.

## Which Other Riemannian Neural Networks Does Pollis Have?

Flows on Manifolds is the sixth panel of the Riemannian Neural Networks submenu under Model › Neural Network Architectures, after SPD Matrix Networks, Hyperbolic Networks, Spherical Networks, Mixed-Curvature Networks and Rigid Motion Networks (SO(3) and SE(3)). The others train networks whose weights, inputs or outputs lie on a manifold; this one learns distributions on a manifold. Normalising Flows, in the same Neural Network Architectures menu, learns distributions in flat spaces. Diffusion models on manifolds, and flows on manifolds other than these three, such as the hyperboloid or the SPD matrices, are families RiemannianNetworks.jl does not provide yet; the geometry of [Absil, Mahony and Sepulchre (2008)](#ref-AMS2008a) and [Boumal (2023)](#ref-Bou2023b) gives their exponential maps and geodesics.

## References

<a id="ref-ABBR2023a"></a>Axen, S. D., Baran, M., Bergmann, R. and Rzecki, K. (2023). Manifolds.jl: An Extensible Julia Framework for Data Analysis on Manifolds. *ACM Transactions on Mathematical Software* 49(4), 1–23. [doi:10.1145/3618296](https://doi.org/10.1145/3618296)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of Rewriting Foreign Code for Machine Learning, Automatically Synthesize Fast Gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-AMS2008a"></a>Absil, P.-A., Mahony, R. and Sepulchre, R. (2008). *Optimization Algorithms on Matrix Manifolds*. Princeton University Press.

<a id="ref-Bou2023b"></a>Boumal, N. (2023). *An Introduction to Optimization on Smooth Manifolds*. Cambridge University Press. [nicolasboumal.net/book](https://www.nicolasboumal.net/book)

<a id="ref-MN2020a"></a>Mathieu, E. and Nickel, M. (2020). Riemannian Continuous Normalizing Flows. *Advances in Neural Information Processing Systems 33 (NeurIPS 2020)*, 2503–2515. [arXiv:2006.10605](https://arxiv.org/abs/2006.10605)

<a id="ref-LCBNL2023a"></a>Lipman, Y., Chen, R. T. Q., Ben-Hamu, H., Nickel, M. and Le, M. (2023). Flow Matching for Generative Modeling. *International Conference on Learning Representations (ICLR 2023)*. [arXiv:2210.02747](https://arxiv.org/abs/2210.02747)

<a id="ref-CL2024a"></a>Chen, R. T. Q. and Lipman, Y. (2024). Flow Matching on General Geometries. *International Conference on Learning Representations (ICLR 2024)*. [arXiv:2302.03660](https://arxiv.org/abs/2302.03660)

<a id="ref-MEJRM2021a"></a>Murphy, K. A., Esteves, C., Jampani, V., Ramalingam, S. and Makadia, A. (2021). Implicit-PDF: Non-Parametric Representation of Probability Distributions on the Rotation Manifold. *Proceedings of the 38th International Conference on Machine Learning (ICML 2021)*, 7882–7893. [arXiv:2106.05965](https://arxiv.org/abs/2106.05965)

<a id="ref-RRS1963a"></a>Ramachandran, G. N., Ramakrishnan, C. and Sasisekharan, V. (1963). Stereochemistry of Polypeptide Chain Configurations. *Journal of Molecular Biology* 7(1), 95–99. [doi:10.1016/S0022-2836(63)80023-6](https://doi.org/10.1016/S0022-2836(63)80023-6)

<a id="ref-USGS2017a"></a>U.S. Geological Survey (2017). Advanced National Seismic System (ANSS) Comprehensive Catalog. U.S. Geological Survey. [doi:10.5066/F7MS3QZH](https://doi.org/10.5066/F7MS3QZH)

## See Also

- [Factsheet](flow-factsheet.md) · [Flow Matching on Manifolds](flowmatching.md)
