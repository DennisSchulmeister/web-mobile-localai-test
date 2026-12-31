# UX Considerations

This document collects a thoughts about how to handle the difficulties in running
local LLMs without compromising the end user's user experience too much.

* [Supported use cases and expectations](#supported-use-cases-and-expectations)
* [Advantages of small models](#advantages-of-small-models)
* [Platform strategy](#platform-strategy)
* [Model selection for different devices](#model-selection-for-different-devices)
* [Explicit device setup](#explicit-device-setup)

~~~~~~~~~~~~~~~~
Being clear and transparent about the supported use cases and limitations of the AI models.
Impressively increasing capabilities of the most capable hosted LLMs paired with inflated
claims by their developers regarding the general intelligence of these models has lead to
to inflated expectations regarding AI. This created a race between technology companies and
software vendors in what is basically a "landfill business strategy" according to Spolsky,
p. 253ff. GenAI is forcibly pushed into every product regardless of actual user needs,
utility, sustainability etc.

In that regard, small LLMs can have advantages over huge LLMs:

- Overall more user-friendly
  - user remains in (cognitive) control, AI deliberately doesn't do it all
  - AI doesn't try to outsmart/guide/push the user
  - AI in the service of the user (not the other way round)
  - User decides if, when and how to use the AI
- Focus: Small models forces well-defined use-cases and application/problem domains
- Not shooting pigeons with cannons
- Only as much AI (and compute resources) as actually needed (small optimized and fast systems instead of large, unoptimized, slow and too powerful systems)
- Environmental impact of running AI locally even on older devices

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
~~~~~~~~~~~~~~~~

## Supported use cases and expectations

The capabilities of the most powerful hosted LLMs have increased considerably. At the
same time, their developers make inflated claims about the general intelligence
of these models. The gap between these claims and the models' real abilities creates
inflated expectations among users, encouraging a race in which technology companies
and software vendors try to add generative AI to every product. This is essentially a
“landfill business strategy” in Joel Spolsky's terminology (Spolsky on Software (2004),
p. 253ff.): GenAI is pushed into products regardless of the actual user need, utility,
or sustainability.

An application should not follow this approach without justification. Adding AI merely
because the feature is fashionable can make a useful product more complicated, slower,
less reliable, and less private.

Local, smaller models offer an opportunity to draw narrower boundaries. The application
can present AI as one optional tool among others and make clear that some tasks may require
a better hosted model or cannot be solved reliably at all.

The application should be clear and transparent about the use cases the AI models
support and about their limitations. It is not enough to state that “AI” is available;
users need to know what a model can actually do, how reliable it is, and for which
tasks it should not be used.

## Advantages of small models

Small LLMs can have several advantages over large ones, particularly from a user-experience
perspective:

* **More user control:** The user remains in cognitive control instead of being asked to
  delegate every task to the AI. The model should not try to outsmart, guide, or push the
  user. It acts in the user's service, rather than treating the user as the means to
  increase AI usage.

* **An explicit choice:** The user decides whether, when, and how to use AI. AI suggestions
  should not appear as mandatory steps in a workflow. A smaller model can make this more
  obvious because it is presented as an optional capability with clearly stated limits.

* **Focused use cases:** Small models encourage well-defined use cases and application or
  problem domains. Their capabilities and weaknesses should determine the feature design,
  instead of the interface pretending that the model is generally intelligent.

* **No oversized solution:** This is a matter of not shooting pigeons with cannons. The
  application should use only as much AI as the task actually needs.

* **Efficient use of resources:** Optimized, small, and fast systems are preferable to
  unnecessarily large, unoptimized, and slow systems. While generally true, especially
  with regard to modern software ecosystems, this matters even more for local AI use,
  where model size, memory, storage, battery, and compute capacity are limited.

* **Environmental impact:** Running a smaller model locally can reduce the environmental
  impact of an AI feature. This can be especially important on older devices, where the
  model must provide useful results without unnecessarily increasing load or wear.

These advantages do not remove the need to handle hallucinations, incorrect answers, and
limited knowledge. A small model can remain confidently wrong. Transparency and user
control are therefore as important as performance.

## Platform strategy

Different platforms need to preserve the same core interaction where possible while using
their locally available capabilities:

* **Hosted SPA:** Provide a hosted single-page application for general web use and desktop
  browsers. This is the simplest fallback and also makes it possible to use a hosted LLM
  when a device cannot run the chosen local model.

* **Electron shell for desktop:** An Electron shell is optional. It can be useful when a
  dedicated “native” desktop app is wanted or needed, while retaining an implementation
  that is largely shared with the web application.

* **Capacitor shell for mobile:** Use a Capacitor shell with the native ONNX Runtime on
  mobile devices. Native inference can provide acceleration and capabilities that are
  separate from the browser's WebView support.

The platform choice should not imply that every feature is available everywhere. The UI
should expose the capabilities that actually work on the current platform and indicate
when an inference mode is unavailable.

## Model selection for different devices

The application should be prepared to select alternative LLMs according to device
capabilities instead of assuming that one model fits every system:

* `LFM2.5-1.2B-Instruct` is a solid baseline for older and less capable devices. It
  offers a better balance between compatibility, performance, and answer quality than
  the smallest test models.

* `gemma-4-E2B-it` is intended for more capable devices. It can produce better answers
  and fewer obvious hallucinations, but is larger and only usable with acceptable speed
  on sufficiently powerful hardware.

* A hosted LLM is the fallback for devices that cannot run the local models and for use
  cases that the local models cannot cover reliably.

The fallback should be optional and clearly identified. Sending a prompt to a hosted
service may transfer user data to another system, while local inference may keep the
interaction on the device.

## Explicit device setup

Model setup should be explicit and performed separately for each device. A user should
understand both what will run locally and what will involve a hosted service:

1. **Ask for opt-in:** Local AI and hosted AI are separate capabilities. The application
   should require an explicit opt-in for each one and explain the privacy and cost
   implications.

2. **Start with the smallest viable model:** Benchmark several LLMs on the actual device,
   beginning with the smallest model. This allows local inference even on older or less
   capable devices (with trade-offs in quality), reveals if local inference is practical
   at all on the actual device and chooses the best model balancing performance and quality.

3. **Download and cache the selected model:** Download the chosen model only after the
   user has confirmed it. The setup view should show download progress and clearly
   distinguish downloading, loading, ready, and failed states.

4. **Allow a change later:** The setup is not permanent. The user should be able to switch
   models or backends, choose a hosted fallback, or remove downloaded local model data
   when storage or device capabilities change.
