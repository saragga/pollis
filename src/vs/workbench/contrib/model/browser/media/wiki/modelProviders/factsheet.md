# Configure Model Providers — Factsheet

**Configure Model Providers** keeps in one page the providers of the language models Pollis uses: the keys of the cloud providers, the OpenAI-compatible endpoints, and the models of this computer.

| | |
|---|---|
| **Purpose** | Set the keys of Anthropic, Google and OpenAI, and add OpenAI-compatible endpoints |
| **Opened from** | Accounts > Configure Model Providers |
| **Sections** | Cloud Providers, OpenAI-Compatible Endpoints, This Computer |
| **Keys kept in** | VS Code Secret Storage |
| **Setting** | `pollis.modelProviders.endpoints` (names, base addresses and models, never keys) |
| **Used by** | Ask Pollis, RAG, Set Active Models, Evaluate Answering Models, Model Tasks and Routing |

## When to Use Configure Model Providers
- Setting, changing or removing the API key of Anthropic, Google or OpenAI.
- Adding a server of your own or of your institution that answers the OpenAI API, such as vLLM, LM Studio, Ollama or llama.cpp on another computer.
- Reading again the models an endpoint lists, or typing in a model it does not list.
- Seeing which model Ask Pollis answers with, and which chat model runs on this computer.

## What Configure Model Providers Does Not Do
The page does not choose the model Ask Pollis answers with, which is chosen in Compose > Local AI Models > Set Active Models, nor the models of the coding agents, which are chosen in Compose > Orchestration > Model Tasks and Routing. It does not download local models. It never shows a key once saved, and never writes a key in the settings.

## See Also
- [Overview](overview.md)
