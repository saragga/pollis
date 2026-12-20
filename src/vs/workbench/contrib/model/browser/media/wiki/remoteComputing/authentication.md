# Remote Computing: Authentication

How Remote Computing signs in to a machine by SSH and to Kaggle, and where Pollis keeps what it needs.

## Signing In to a Machine with an SSH Key

Remote Computing runs `ssh` and `scp` with `BatchMode=yes`, so they never ask for a password: the machine must take an SSH key. In a terminal, `ssh-keygen -t ed25519` makes a key pair in `~/.ssh`, and `ssh-copy-id user@address` adds its public half to `~/.ssh/authorized_keys` on the machine. A key with a passphrase works once the passphrase is given to `ssh-agent`, as macOS's Keychain does. A name of `~/.ssh/config`, with its `HostName`, `User`, `Port` and `IdentityFile`, may be typed in Machine in place of an address.

## Signing In to a Rented Cloud GPU

Providers of cloud GPUs, such as RunPod, Lambda and Vast.ai, take the public half of an SSH key in their account settings and put it on each machine they start, then show the machine's address and port. With a port other than 22, a `Host` entry of `~/.ssh/config` with `Port` lets Machine take its name alone. The machine is charged by the hour from its start to its end at the provider, whether a job runs or not: end it there once the results are back.

## The Kaggle API Key of Remote Computing

Kaggle's API takes a username and an API key, made at kaggle.com, Settings, API, Create New Token, which downloads `kaggle.json` with both. Set them on the Credentials line, below Powered by: Pollis keeps them in the Secret Storage of the operating system, as `KAGGLE_USERNAME` and `KAGGLE_KEY`, the same as Kaggle Datasets and Kaggle Models use, and sets them in the Julia REPL, never in a file. A newer Kaggle access token in the environment variable `KAGGLE_API_TOKEN` is used in place of the key when set. Kaggle gives GPUs and the internet only to an account whose phone number is verified, in Settings, Phone Verification.

## See Also

- Overview: what Remote Computing does and how a job runs.
- Factsheet: the limits of each service.
