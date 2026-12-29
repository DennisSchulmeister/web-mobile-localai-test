# Learnings About the Browser Platform

These are observations from the prototype and its tested environments, not guarantees
for every browser or device.

* [Future Web APIs](#future-web-apis)
* [Web platform](#web-platform)
* [Browser and operating-system differences](#browser-and-operating-system-differences)
* [Optimizing download times](#optimizing-download-times)
* [General constraints and outlook](#general-constraints-and-outlook)

## Future Web APIs

The web platform currently offers no native APIs for running machine-learning models
locally. However, this could change in the future:

* **W3C Web Machine Learning Group**
  * [Website](https://webmachinelearning.github.io/)
  * [W3C page](https://www.w3.org/groups/cg/webmachinelearning/)
  * [GitHub](https://github.com/webmachinelearning/)

* **Proposed APIs (selection)**
  * [Web Neural Network API](https://www.w3.org/TR/webnn/)
  * [Dynamic AI Offloading Protocol](https://github.com/webmachinelearning/daop)
  * [Prompt API](https://github.com/webmachinelearning/prompt-api)
  * [Writing Assistance API](https://github.com/webmachinelearning/writing-assistance-apis)
  * [WebMPC](https://github.com/webmachinelearning/webmcp)

## Web platform

* `Uint8Array.fromBase64()` is not consistently supported by Android WebView. Older
  devices that have not received updates may lack Base64 methods and require a more
  compatible implementation.

* Running models of around 300 MB or larger with WebAssembly can block the browser's
  main thread. Rendering stops while inference runs, so timers and streamed text do not
  visibly update. This was observed in Firefox Desktop and Chrome Desktop.

* Performance drops sharply when the model does not fit in RAM and the operating system
  uses swap. Switching between models in one session can also create memory pressure.

* The browser may fail to allocate enough memory, for example:
  `Error: Can't create a session. ERROR_CODE: 6, ERROR_MESSAGE: std::bad_alloc`.

## Browser and operating-system differences

* In the tested mobile browsers, Chrome Mobile worked best. Firefox Mobile worked worst,
  with crashes and missing WASM SIMD support on older devices.

* On desktop Linux, Firefox 155+ performed significantly better than Chromium 154 in
  the tested setup. WebGPU support had to be enabled through `chrome://flags`
  (`chrome://flags/#enable-unsafe-webgpu`) in Chromium, and performance was about
  0.2 tokens/second versus ~10 tokens/second in Firefox. No difference in Chrome 159
  on Fedora 45.

* On Windows, Firefox had a slow cold start: the first Qwen3 request took about five
  seconds and semantic search about 1.5 seconds. Later requests were closer to Linux
  performance, but Qwen3 was slower at about six tokens/second. Chrome on Windows did
  not show the same cold-start issue and reached about ten tokens/second for Qwen3.

* Browser differences: Starting with Firefox 162, performance on Windows degenerated
  to 5 tokens/second overall. Chrome 159 on the same machine (Lenovo ThinkPad T495
  from 2022) runs with 10~18 tokens/second for most models. Firefox used to run with
  10 tokens/second on average.

* Older mobile devices may partially support WASM and WebGPU, but loading and running
  models fails for one of the following reasons:

  * WASM: Missing SIMD support
  * WASM: Unable to allocate enough memory
  * WebGPU: GPU adaptor not supported

* Also, as of end of December 2026, Chrome and Safari seem to be the only browsers,
  (with their Blink and WebKit engine), supporting WebGPU on mobile devices.

* Browsers on mobile devices tend to crash under memory pressure, which is extremely
  likely on older devices. But also Safari on modern Apple silicon forcibly reloads
  the page when memory consumption goes up.

* Unlike mobile devices, older notebooks and desktop computers going back to at least
  2018 can load and run models even with WebGPU. Performance differs, though from shy
  of 5 tokens/second to about 10 tokens/second.

* Conclusion: Until now it was easily possible to run modern software even on older
  computers from 10 years ago with moderate performance. GenAI and LLMs shift the
  picture where older devices, depending on type, may only run the smallest models
  with so-so performance.

## Optimizing download times

For web applications, downloading the huge model data files is a real issue, even more
so on mobile devices. The obvious elephant in the room is client and server bandwidth,
with client bandwidth being to most limiting factor observed during test tests.
Addition strategies to consider:

1. Disable HTTP transport compression for ONNX data files: The bandwidth saving is
   minimal (if any), but compression consumes lots of CPU cycles on both sides.

2. Pre-compress all other static files: Most production web servers apply transport
   level compression on the fly. By pre-compressing the files once the CPU cycles
   can be saved at least on the server side.

3. Enable client-side caching: Setting the HTTP cache control headers allows the
   clients (browsers) to serve static files and models from their local cache, once
   they have been downloaded. Note, for models this is only needed, if the inference
   runtime doesn't cache them itself. Transformers.js in fact by default does cache
   the models.

4. Serving large files from dedicated CDN servers: This helps to keep the bandwidth
   toll away from the main web server, which is a good thing not only for performance
   but also since most VM providers throttle bandwidth once their quote as exceeded.
   CDNs may also serve the files from a location close to the end user.

5. Setup dedicated caching proxies: Same rationale as for CDN servers, but self
   maintained.

Measures one to three are already applied in the included Docker Compose setup.

## General constraints and outlook

* Memory is limited. Keeping multiple models resident at once is often impractical;
  models must instead be unloaded (disposed) when not needed anymore and reloaded
  when needed again. Of course, this adds wait time and network traffic, though
  network traffic can be reduced with client-side caching.

* WebAssembly CPU inference can freeze the browser during execution, so it is most
  useful for very small models such as the semantic-search embedding model.

* Fine-tuning or developing specialized models may improve quality, but fitting a
  medium-sized 17B–33B model on a mobile device is not currently a realistic near-term
  expectation. More compact 1.5-bit models, such as `Bonsai-27B-mlx-1bit`, are an
  interesting direction.
