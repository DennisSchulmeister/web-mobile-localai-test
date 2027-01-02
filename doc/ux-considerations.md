# UX Considerations

This document discusses how to run local large language models (LLMs) while
preserving a good end-user experience.

* [Serving the user](#serving-the-user)
* [Advantages of small models](#advantages-of-small-models)
* [Platform strategy](#platform-strategy)
* [Model selection](#model-selection)
* [Explicit device setup](#explicit-device-setup)

## Serving the user

This section is intentionally opinionated rather than scientifically neutral.
I have been developing software for almost 35 years on many kinds of computers,
starting with a self-built 80286, where I learned BASIC and a little … dBase.
8-bit and 16-bit home systems followed later as a hobby. When I was young, I
taught myself a fair amount of programming for DOS, Windows 3.1, and Windows 95
before studying to become a professional software developer. In my bachelor
years I became a full-time Linux user and I have been programming in ABAP, Java,
PHP, Python, C/C++, JavaScript and more ever since.

The role of generative AI embedded within larger products has shifted significantly
in recent years. It began as an added capability, but it increasingly takes control
from the user and is even pushed to replace the user entirely. Coding assistants
illustrate this change. They no longer only provide information or generate repetitive
lines of code (which is impressive by itself and which I would have never thought to
be possible just a few years ago); they now handle the full engineering cycle, from
specification and architecture through coding, testing, and delivery. Used well, this
can save considerable time. Used poorly, it reduces human engineers to coordinators
with little opportunities for creative work.

Where is the fun in that? Where are the challenge, effort, mental stimulation, and
satisfaction that come from solving a problem? Are we becoming machine operators
trapped in a cycle of more tasks to complete in less time? The iconic clock scene
from Metropolis, also used in the videos for the Freddie Mercury song ”Love kills”
and Queen's “Radio Ga-Ga“, comes to mind.

The same concern applies to art, music, and other creative fields. I am a musician,
too and I wonder, why do we as a society devalue creativity and intelligence, the
very qualities that define us as human beings?

This is not a problem with the technology itself. It is not about resisting
technological progress or nostalgia. It is a problem of how we use technology,
how its creators position it, and how users gradually surrender autonomy, control,
and cognitive effort, often without noticing. The easy path may be convenient at
first, but it is only paved at the start. After hours of working with AI assistants
it is not uncommon to feel exhausted for having to retrace and check so much “foreign”
work. Or who hasn't become frustrated by poor-quality AI-generated content popping up
everywhere–even in e-mails received from colleagues?

Smaller, local AI models offer an opportunity to build products that actually serve
the user, instead. By setting clear boundaries and communicating supported use cases
and limitations transparently, generative AI can remain an added capability—for example,
for quickly looking up information in a specific domain. Creative effort remains with
the user, who can decide how often to use AI and when to work without it. Still, more
powerful hosted models can be integrated when a local model cannot provide a feature
reliably.

## Advantages of small models

With regard to the previous section, small LLMs can offer the following
advantages over large models:

* **More user control:** The user remains in control instead of being asked to delegate
  most of the work to the AI. Instead of pushing the user to increase AI usage, the model
  can act in the user's service by fulfilling very specific tasks as needed.

* **An explicit choice:** The user decides whether, when, and how to use AI. AI suggestions
  should not appear as mandatory steps in a workflow. A smaller model can make this more
  obvious because it is presented as an optional capability with clearly stated limits.

* **Focused use cases:** Small models encourage well-defined use cases and application or
  problem domains. Their capabilities and weaknesses determine the feature design instead
  of creating the expectation that the model is generally intelligent. In my experience,
  that expectation often leads to frustration and more work than completing the task directly.

* **No oversized solution:** Instead of shooting pigeons with cannons, the application
  may use only as much AI as a task actually needs.

* **Efficient use of resources:** Optimized, small, and fast systems are preferable to
  unnecessarily large, unoptimized, and slow systems. While generally true, especially
  with regard to modern software, this matters even more for local AI use, where model
  size, memory, storage, battery, and compute capacity are limited.

* **Environmental impact:** Running a smaller model locally can reduce the environmental
  impact of an AI feature. A single AI data center consumes more electricity and water
  and produces more CO₂-equivalent emissions than a city like Cologne. Local AI can even
  run on older or less powerful devices, as this research shows, provided that expectations
  are managed. At the very least, this avoids the environmental footprint of data centers,
  if not reducing the need for replacement hardware.

## Platform strategy

This project deals with the integration of local AI in cross-platform web applications.
The findings suggest that a single web application cannot serve every client equally
well. In-browser inference can be unreliable or too slow to use, especially on mobile
devices—for example, Safari on iPhone. A hybrid architecture can therefore offload
compute-intensive inference to native code:

* **Hosted SPA:** Provide a hosted single-page application for desktop and general web use.

* **Electron shell for desktop:** If a native desktop app is required—for example, to
  integrate other native features—the SPA can be repackaged with an Electron shell.
  In practice, however, I would tend to avoid this complexity.

* **Capacitor shell for mobile:** Mobile systems are a different story. Here, repackaging
  the SPA with a Capacitor shell is a reasonable choice to delegate AI inference to the native
  ONNX Runtime through a Java-side plug-in implementation.

## Model selection

Different devices might need differently sized models. Currently, on most platforms Firefox
runs slower than Chrome and Safari (though this will hopefully improve in the future).
Typical desktop computers are also slower than many Mac systems or higher-end workstations.
App developers should therefore be prepared to use alternative LLMs for different
device classes, for example:

* `LFM2.5-1.2B-Instruct` as a solid baseline for older and less capable devices. It
  offers a better balance between compatibility, performance, and answer quality than
  most of the tested models.

* `gemma-4-E2B-it` can be used on more capable devices. It produces better answers and
  fewer obvious hallucinations, but is larger and only usable with acceptable speed on
  sufficiently powerful hardware.

* A hosted LLM as fallback for devices that cannot run the local models and for use cases
  that the local models cannot cover reliably.

## Explicit device setup

Model setup should be explicit and performed separately for each device:

1. **Ask for opt-in:** Local AI and hosted AI should be separate capabilities. The
   application should require explicit opt-in for each one and explain the privacy,
   performance, and cost implications.

2. **Start with the smallest viable model:** Benchmark several LLMs on the actual device,
   beginning with the smallest model. This allows local inference on older or less
   capable devices, with trade-offs in quality, and reveals whether local inference is
   practical on the actual device. It also helps select the model that best balances
   performance and quality.

3. **Download and cache the selected model:** Download the chosen model only after the
   user has confirmed it. The setup view should show download progress and clearly
   distinguish downloading, loading, ready, and failed states.

4. **Allow changes later:** The setup should not be permanent. The user should be able
   to switch models or backends, choose a hosted fallback, or remove downloaded local
   model data when storage or device capabilities change.
