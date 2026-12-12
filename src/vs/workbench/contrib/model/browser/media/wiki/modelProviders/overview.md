# Configure Model Providers — Overview

## Where Pollis Keeps the API Keys of Cloud Models
The keys of Anthropic, Google and OpenAI are kept in VS Code Secret Storage, which the operating system protects: the Keychain on macOS, the Credential Manager on Windows, and the Secret Service on Linux. Each key has one entry, shared by every page of Pollis, so a key set in Configure Model Providers is the key of Ask Pollis, Set Active Models, Evaluate Answering Models and the coding agents that run on cloud models, and a key set in Ask Pollis shows as Set in Configure Model Providers. Remove Key deletes the entry. Get a Key opens the page where the provider gives out keys. Each provider bills the use of its key.

## What an OpenAI-Compatible Endpoint Is
An OpenAI-compatible endpoint is a server that answers the same requests as the OpenAI API: a list of its models at `/models`, and answers at `/chat/completions`. vLLM, LM Studio, Ollama and llama.cpp's `llama-server` all serve one, so a model can run on a larger computer of the user's own, on a server of an institution, or with a hosting company. The Base Address is the part before `/models`, usually ending in `/v1`, as `http://localhost:11434/v1` for Ollama. A key is needed only when the server asks for one, and is sent as a bearer token.

## How the Models of an Endpoint Are Listed
Add Endpoint saves the endpoint and reads at once the models it lists. Refresh Models reads them again, and the list read replaces the list saved. A server that lists no models, or cannot be reached, shows why below its models; Add Model then adds a model by its name, exactly as the server knows it. The × beside a model takes it out of the list. Remove Endpoint takes out the endpoint, its models and its key.

## Where the Models of an Endpoint Can Be Used
The models of an endpoint are offered beside the models of this computer and the cloud models in the menus of Ask Pollis, RAG and Set Active Models, and as answering models in Evaluate Answering Models, never as the model that writes the questions or judges the answers. In Model Tasks and Routing, a model of an endpoint can run OpenCode, and Codex when the server answers the Responses API; Claude Code reads only Anthropic's API. An endpoint is sent the question, the conversation so far and the passages found, never images.

## The Models of This Computer
The local models run with the llama.cpp that comes with Pollis: free, and nothing leaves the computer. This Computer shows the model Ask Pollis answers with, whether a model of this computer, a cloud model or a model of an endpoint, and the chat model of this computer, which answers when no other is chosen. Both are chosen in Set Active Models, and the models of the coding agents in Model Tasks and Routing.

## See Also
- [Factsheet](factsheet.md)
