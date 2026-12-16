# Flow Matching on Manifolds

Riemannian flow matching, the way Flows on Manifolds learns a distribution on the sphere, the rotations or the torus and draws new points from it: the geodesic paths and their velocities, the loss, sampling along the exponential map, and the functions of RiemannianNetworks.jl for each of the three manifolds.

## What Is a Flow on a Manifold?

A flow on a manifold is a velocity given at each point of the manifold and each time between 0 and 1. Points that follow it move along the manifold, and a cloud of points drawn from one distribution at time 0 becomes a cloud drawn from another at time 1. A generative model of this kind starts from a distribution that is easy to draw from, here the uniform distribution of the manifold, and learns the velocities that carry it to the distribution of the data. New data are then drawn by drawing uniform points and following the velocities. Data that live on a curved manifold need a flow on that manifold: directions on the globe, orientations of objects, angles that wrap round. A flow in the flat space around them would leave the manifold, or would treat −179 and 179 degrees as far apart. [Mathieu and Nickel (2020)](#ref-MN2020a) trained such flows on manifolds by solving differential equations during training; flow matching avoids that.

## How Does Riemannian Flow Matching Train the Velocities?

Flow matching, after [Lipman et al. (2023)](#ref-LCBNL2023a), trains a network to give, at a point and a time, the velocity of a known path through that point. For each training example, a uniform point x0 and a data point x1 are paired, a time t is drawn between 0 and 1, and the path from x0 to x1 gives a point x_t and its velocity u_t. The loss is the mean squared difference between the network's velocity at (x_t, t) and u_t. [Chen and Lipman (2024)](#ref-CL2024a) carried this to manifolds: the path is the geodesic from x0 to x1, the shortest way along the manifold, and its velocity is a tangent vector at x_t. No differential equation is solved during training, and each step costs one pass of the network on a batch, which is why flow matching scales where earlier flows on manifolds did not.

## What Are the Paths on the Sphere, the Rotations and the Torus?

`flow_path(M, x0, x1, t)` gives the points x_t and their velocities u_t on each manifold. On the sphere `Sphere(2)` the path is the great circle from x0 to x1, travelled at constant speed, and its velocity is tangent to the sphere at x_t. On the rotations `Rotations(3)` the geodesic from R0 to R1 is R0 exp(t w), where w = rotation_log(transpose(R0) R1); its velocity, written in the frame of the rotation, is the angular velocity w, the same all along it. On the torus `Torus(2)` each angle moves at a constant rate the shorter way round, so a path from −170 to 170 degrees crosses 180 degrees rather than passing through 0. `uniform_points(rng, M, n)` gives the starting points, and `flow_features(M, x)` the inputs of the network: the vector of the sphere, the nine entries of a rotation, or the cosines and sines of the angles of the torus, which are continuous where the angles jump.

## How Are New Points Drawn From a Learnt Flow?

`flow_sample(field, M, x0; steps)` starts from points x0, uniform on the manifold, and takes `steps` Euler steps from time 0 to 1. At each step it asks the function `field(x, t)` for the velocities, which the trained network gives, and moves each point along the exponential map of the manifold by the velocity times the step, with `flow_step`: along a great circle on the sphere, by `R exp(h w)` on the rotations, and by adding the angles and wrapping them on the torus. Because every step follows the exponential map, the points never leave the manifold, whatever the velocities. More steps follow the learnt velocities more closely and cost more time; the samples settle once the steps are enough. On the sphere `tangent_projection(M, x, v)` removes the part of the network's velocity that points away from the sphere before it is used or compared.

## What Does a Flow on the Rotations Learn From a Symmetric Object?

An object with symmetries looks the same after each of them, so a pose estimated from a photograph is known only up to the symmetries: a cube has 24 equally good orientations, a regular tetrahedron 12. The distribution of such orientations on SO(3) has several separate peaks, one for each symmetry, and a model that gives a single rotation must choose one of them or average them into a wrong answer. [Murphy et al. (2021)](#ref-MEJRM2021a) model these distributions on the rotations directly. A flow on SO(3) learns them as well: its samples gather round every peak, in the right shares, and the number of samples near each peak says how much weight the flow gives it. The same holds for any distribution on the rotations with several modes, such as the orientations of crystals or of molecules.

## What Are Torsion Angles and Why Do They Live on a Torus?

The backbone of a protein turns at each amino acid about two bonds, by angles called phi and psi. Each angle goes round a circle, so a pair of them is a point of a torus, the product of two circles, and −180 and 180 degrees are the same angle. [Ramachandran, Ramakrishnan and Sasisekharan (1963)](#ref-RRS1963a) showed that only some pairs are allowed by the atoms' sizes; the plot of phi against psi named after Ramachandran shows the regions of the alpha helix, the beta sheet and the left-handed helix. A model of torsion angles that treats them as numbers on a line puts the edges of the plot far apart, though they meet; a flow on the torus moves each angle the shorter way round. Models of protein structure use such distributions to propose backbones.

## References

<a id="ref-MN2020a"></a>Mathieu, E. and Nickel, M. (2020). Riemannian Continuous Normalizing Flows. *Advances in Neural Information Processing Systems 33 (NeurIPS 2020)*, 2503–2515. [arXiv:2006.10605](https://arxiv.org/abs/2006.10605)

<a id="ref-LCBNL2023a"></a>Lipman, Y., Chen, R. T. Q., Ben-Hamu, H., Nickel, M. and Le, M. (2023). Flow Matching for Generative Modeling. *International Conference on Learning Representations (ICLR 2023)*. [arXiv:2210.02747](https://arxiv.org/abs/2210.02747)

<a id="ref-CL2024a"></a>Chen, R. T. Q. and Lipman, Y. (2024). Flow Matching on General Geometries. *International Conference on Learning Representations (ICLR 2024)*. [arXiv:2302.03660](https://arxiv.org/abs/2302.03660)

<a id="ref-MEJRM2021a"></a>Murphy, K. A., Esteves, C., Jampani, V., Ramalingam, S. and Makadia, A. (2021). Implicit-PDF: Non-Parametric Representation of Probability Distributions on the Rotation Manifold. *Proceedings of the 38th International Conference on Machine Learning (ICML 2021)*, 7882–7893. [arXiv:2106.05965](https://arxiv.org/abs/2106.05965)

<a id="ref-RRS1963a"></a>Ramachandran, G. N., Ramakrishnan, C. and Sasisekharan, V. (1963). Stereochemistry of Polypeptide Chain Configurations. *Journal of Molecular Biology* 7(1), 95–99. [doi:10.1016/S0022-2836(63)80023-6](https://doi.org/10.1016/S0022-2836(63)80023-6)

## See Also

- [Overview](flow-overview.md) · [Factsheet](flow-factsheet.md)
