# UX Considerations

This document collects some thoughts about how to handle the difficulties in running
local LLMs without compromising the end user's user experience too much.

* [Serving the user](#serving-the-user)
* [Advantages of small models](#advantages-of-small-models)
* [Platform strategy](#platform-strategy)
* [Model selection](#model-selection)
* [Explicit device setup](#explicit-device-setup)

## Serving the user

Admittedly, this section is a bit opinionated, not strictly scientifically neutral.
Yes, I am old, developing software for almost 35 years now on every kind of computer
since the 8-bit area (though to be fair, my first computer was an 80x286, on which
I learned BASIC and a little … dBase. The 8-bit and 16-bit home computers came later
as a hobby. When I attended university to become a professional software developer,
being self-taught with some books and the online help of various languages, I had
already done a fair amount of programming for DOS, Windows 3.1 and Windows 95).
Anyway, …

The purpose of generative AI has undergone a significant shift in the recent past.
Initially seen as added value when integrated into larger products, it is now more
than often taking more and more control from the user, even going as far as replacing
the user all together. Coding assistants are a good example: Nowadays they don't just
provide information or generate few lines of repetitive code, but execute the full
engineering cycle of software development: From specification, architecture, over
coding to tests and delivery. This can be a huge time saver, when used right. But
the way it is actually used by many (willingly or unwillingly) it diminishes the
role of human engineers to coordinators with less end less creative control, or
creative activity at all.

Where is the fun in that? Where is the challenge, the effort, the mental stimulation
and the sense of satisfaction once a problem has been solved? Are we really just
machine operators trapped in a hamster wheel of more and more tasks to be finished
in less and less time? The same goes for arts, music and any other field. Why are
we devaluing creativity and intelligence, the very features that define us as humans?

To be clear: This is not a problem of the technology itself. And I am neither a
nostalgic person stuck in the past, nor am I pushing against technological progress.
But it is a problem of how we use the technology. How it is positioned by its creators
and how we, as the users, allow it to be positioned. How we gradually give up more and
more autonomy, control and cognitive abilities, oftentimes not even realizing it. Humans
can be lazy. But then again, the easy path is only paved at the start, as they say. Or,
who didn't feel tired after hours of working with AI assistants or even angry at others
too lazy for their job, flooding you with poor-quality AI-content?

Local, smaller AI models offer an opportunity to build products that actually serve
the user. By drawing narrower boundaries and clear and transparent communication of
the supported use cases and limitations, generative AI can be presented as an added
value (e.g. to quickly lookup information within a given domain) where the creative
effort remains at the user, who can freely decide how often to use or not use AI.
Still, more powerful hosted models can be integrated, where local models are not
capable enough to provide the feature reliably.

## Advantages of small models

With regard to the previous section, small LLMs can have the following advantages
over huge models:

* **More user control:** The user remains in control instead of being asked to delegate
  most of the work to the AI. Instead of pushing the user to increase AI usage, the model
  can act in the user's service by fulfilling very specific tasks as needed.

* **An explicit choice:** The user decides whether, when, and how to use AI. AI suggestions
  should not appear as mandatory steps in a workflow. A smaller model can make this more
  obvious because it is presented as an optional capability with clearly stated limits.

* **Focused use cases:** Small models encourage well-defined use cases and application or
  problem domains. Their capabilities and weaknesses determines the feature design, instead
  of pretending that the model is generally intelligent, which–and I speak from painful
  experience–often leads to unmet expectations and more work than if doing it yourself.

* **No oversized solution:** Instead of shooting pigeons with cannons, the application
  may use only as much AI as a task actually needs.

* **Efficient use of resources:** Optimized, small, and fast systems are preferable to
  unnecessarily large, unoptimized, and slow systems. While generally true, especially
  with regard to modern software, this matters even more for local AI use, where model
  size, memory, storage, battery, and compute capacity are limited.

* **Environmental impact:** Running a smaller model locally can reduce the environmental
  impact of an AI feature. A single data-center for AI consumers more electricity and
  water and produces more CO²-equivalent waste than a whole city like Cologne. And, as
  this research shows, local AI can even run on older or less-powerful devices, if
  the expectations are managed, preventing additional waste.

## Platform strategy

This project deals with the integration of local AI in cross-platform web applications.
Based on the findings, a single web application cannot serve different clients equally
well. Especially on mobile devices, in-browser inference can be unreliable (I am looking
at you, Safari on iPhone!) or too slow to be usable. In that case, a hybrid architecture
can help to offload the compute intensive inference to native code:

* **Hosted SPA:** Provide a hosted single-page application for desktop and general web use.

* **Electron shell for desktop:** If a native app for desktop is wanted, e.g. to integrate
  other native features, the SPA can be repackaged with an Electron shell. Though in practice
  I would try to avoid the complexity and typically decide against a native shell parallel to
  a hosted web application.

* **Capacitor shell for mobile:** Mobile systems are a different story. Here, repackaging
  the SPA with a Capacitor shell is a sane choice to delegate AI inference to the native
  ONNX Runtime (via a Java-side plug-in implementation),

## Model selection

Different devices might need different sized models. Currently, on most platforms Firefox
runs slower than Chrome and Safari (though this will hopefully improve in future).
Typical desktop computers are also slower than many Mac systems or higher-end workstations.
App developers should therefore be prepared to rely on alternative LLMs for different
device classes, e.g.:

* `LFM2.5-1.2B-Instruct` is a solid baseline for older and less capable devices. It
  offers a better balance between compatibility, performance, and answer quality than
  the smallest test models.

* `gemma-4-E2B-it` is intended for more capable devices. It can produce better answers
  and fewer obvious hallucinations, but is larger and only usable with acceptable speed
  on sufficiently powerful hardware.

* A hosted LLM is the fallback for devices that cannot run the local models and for use
  cases that the local models cannot cover reliably.

## Explicit device setup

Model setup should be explicit and performed separately for each device:

1. **Ask for opt-in:** Local AI and hosted AI should be separate capabilities, with
   the application requiring explicit opt-in for each one, explaining the privacy,
   performance and cost implications.

2. **Start with the smallest viable model:** Benchmark several LLMs on the actual device,
   beginning with the smallest model. This allows local inference even on older or less
   capable devices (with trade-offs in quality), reveals if local inference is practical
   at all on the actual device and chooses the best model balancing performance and quality.

3. **Download and cache the selected model:** Download the chosen model only after the
   user has confirmed it. The setup view should show download progress and clearly
   distinguish downloading, loading, ready, and failed states.

4. **Allow to change later:** The setup should not be permanent. The user should be able
   to switch models or backends, choose a hosted fallback, or remove downloaded local
   model data when storage or device capabilities change.
