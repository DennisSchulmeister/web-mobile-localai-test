# UX Considerations

This document collects a few musings about how to handle the difficulties in
running local LLMs without compromising the end-users's UX too much.

Advantages of small LLMs over huge LLMs:

- Overall more user-friendly
  - user remains in (cognitive) control, AI deliberately doesn't do it all
  - AI doesn't try to outsmart/guide/push the user
  - AI in the service of the user (not the other way round)
  - User decides if, when and how to use the AI
- Focus: Small models forces well-defined use-cases and application/problem domains
- Not shooting pigeons with cannons
- Only as much AI (and compute resources) as actually needed (small optimized and fast systems instead of large, unoptimized, slow and too powerful systems)
- Environmental impact of running AI locally even on older devices

Being clear and transparent about the supported use cases and limitations of the AI models

Targeting different platforms:

- Hosted SPA for general web usage and desktop
- Optionally Electron shell for desktop, if a dedicated "native" app is needed/wanted
- Capacitor Shell with native ONNX Runtime for mobile devices

Alternative LLMs for different capable devices:

- LFM2.5-1.2B-Instruct as a solid baseline for older and less capable devices
- gemma-4-E2B-it for more capable devices
- Hosted LLM as fallback and for use-cases unable to run locally

Explicit setup procedure per device:

- Explicit opt-ins for local AI and hosted AI
- Benchmarking different LLMs on the actual device, starting from the smallest
- Download and cache chosen models (with download progress indicator)
