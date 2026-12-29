# Learnings about Apple Devices

These are observations from testing the browser application on various Apple devices.

* [Cloud-providers with bare-metal Apple silicon](#cloud-providers-with-bare-metal-apple-silicon)
* [Web-based inference in Safari](#web-based-inference-in-safari)
* [Web-based inference in Firefox](#web-based-inference-in-firefox)
* [Web-based inference in Chrome](#web-based-inference-in-chrome)

## Cloud-providers with bare-metal Apple silicon

* There are many cloud-providers that provide access to dedicated Apple devices.
  Unfortunately most of them only offer monthly plans. [Scaleway](scaleway.com)
  lends Mac mini computers at daily rates (in 24h increments due to Apple license
  terms) and [AWS Device Farm](https://aws.amazon.com/device-farm/) provides Apple
  mobile devices chared by minute.

* The gesture for accessing the app overview (swipe from the bottom to the middle
  of the screen and hold a while) doesn't work in the AWS Device Farm's browser viewer.
  Instead, a floating button to open the menu can be enabled in the iPhone settings
  under "Settings > Accessibility > Touch > AssistiveTouch”.

* The AWS Device Farms uses “regular 3G” as its default simulated network, often
  falling back to that value during a test session. To speed up model loading, it
  makes sense to manually switch to the “Full“ profile when starting a new test.
  (This is important for all devices in AWS Device Farm, including Android devices).

## Web-based inference in Safari

* Developer tools are by default hidden in Safari. They can be enabled under
  “Safari > Settings > Advanced > Show features for web developers”. This adds
  a new “Develop” with commands like “Show Web Inspector
  (<kbd>⌥</kbd>+<kbd>⌘</kbd>+<kbd>I</kbd>)”.

* General WebGPU support and WebGPU in workers are protected by feature flags,
  which are enabled by default: “Safari > Settings > Feature Flags > WebGPU”
  and “Allow WebGPU in Web Workers”.

* Performance in Safari on Apple silicon is often times much faster than on any
  other tested Hardware/OS/Browser combination (unfortunately I couldn't test
  recent high-end PCs for comparison).

  Models like `Apertus-v1.1-0.5B-Instruct-QAD-INT4` run at 30 tokens/second on a
  Mac mini M2 compared to 20 tokens/second in Chrome on Windows and 10 tokens/second
  in Firefox on Linux. Even `gemma-4-E2B-it` still runs stable at still acceptable
  10 tokens/second. On the iPhone 18 Pro performance is between 10~20 tokens/second.

* But Safari is most sensitive to memory pressure, simply reloading the page when
  memory usage exceeds certain limits. This makes local GenAI hit-and-miss:

  * iPhone: Page often gets reloaded during or after loading a model. Only
    `SmolLM2-135M-Instruct` was loadable.

  * Desktop: All models work with superior performance, but the page gets occasionally
    reloaded at random intervals. Most of the time the models work, but only for small
    requests without context.

* Request with context (as in "chat with page") fails in Desktop Safari with the following
  error message: "Failed to download data from buffer. map async was not successful"
  Only context-free chat could be successfully tested.

* RAM on the 10th generation iPad is very limited with only 4 GB in total and only
  0.67 GB reported as maximum buffer size. In consequence only a few models like
  `SmolLM2-135M-Instruct` and `LFM2.5-1.2B-Instruct` can be loaded and executed.
  Others fail to load due to memory constraints. Generation speed is acceptable though
  with &gt;10 Tokens/second.

## Web-based inference in Firefox

* Firefox on the iPhone could not be tested, yet, as it is not provided by default on
  AWS Device Farm.

* On Mac mini the performance appears similar to Firefox on Windows with more or less
  10 tokens/second for all models, except for `gemma-4-E2B-it` with 2.4 tokens/second.
  This makes Firefox the slowest browser on Windows and Mac, but makes on wonder, why
  Chrome at least sometimes and Safari always run so much faster.

* `Qwen3-0.6B-ONNX` failed to run on Mac mini. Text generation errored with “Too many
  storage buffers in shaders”.

## Web-based inference in Chrome

* Chrome on the iPhone could not be tested, yet, as it is not provided by default on
  AWS Device Farm.

* Chrome on Mac Desktop currently seems to be the best option for running local GenAI
  in the browser. Performance is only slightly less than in Safari (exceptionally good)
  without the memory problems.
