# Learnings About Android

These are observations from testing the browser application and the Capacitor
application on various Android devices.

* [Web-based inference in Chrome and Firefox](#web-based-inference-in-chrome-and-firefox)
* [Web-based inference in the Capacitor app](#web-based-inference-in-the-capacitor-app)
* [Native inference on Android](#native-inference-on-android)
* [Availability of ONNX Runtime providers](#availability-of-onnx-runtime-providers)

## Web-based inference in Chrome and Firefox

* Chrome: Text-generation runs with 6~10 tokens/second on supported devices with
  modern Android 17. Interestingly, even older devices like the “Google Pixel 6 Pro”
  from 2021 doesn't run much slower then the current “Pixel 18 Pro Max” from 2026.

* Presumably, the quality of the GPU drivers is the most important factor as the hardware
  didn't change that much in the past years. But there are many cheap Android devices
  with both weak hardware and poor GPU drivers.

* Firefox: Didn't support WebGPU on any tested Android device.

## Web-based inference in the Capacitor app

* The Android Emulator with 2 GB RAM terminates the app while loading the Qwen model
  (about 885.2 MB). ONNX Runtime briefly needs about 2.2 GB to load it. Without graph
  optimizations, it would need about 1.5 GB, but generation is roughly six times slower.

* WebGPU was detected in the Android Emulator, but model loading failed with:

  ```text
  Error: no available backend found.
  ERR: [webgpu] Error: Failed to get GPU adapter.
  You may need to enable flag "--enable-unsafe-webgpu" if you are using Chrome.
  ```

  The same message also appeared when attempting to load a model for CPU execution with
  WebAssembly.

* Under heavy load, before the first token is generated, transformers.js fails to respond
  to `InterruptableStoppingCriteria` to abort generation within a reasonable time-frame.
  Often times the signal was only honoured after five minutes or more, if at all. This
  has especially been observed on Android with the `LFM2.5-1.2B-Instruct` model.

## Native inference on Android

* The ONNX Runtime GenAI Java interface crashes if `null` is passed as the template to
  `applyChatTemplate()`. Passing an empty string uses the model's template.

* Text generation works even on 32-bit devices with self-compiled ONNX GenAI. But as
  expected, running in CPU (even with XNNPACK optimizations) is very slow with less
  then 1 token/second.

* On an Android 9 KFONWI (`armeabi-v7a`), native WebGPU ran the bundled MiniLM
  embedding and SmolLM2 text-generation models. ONNX Runtime assigned operations
  to WebGPU as well as CPU; the embedding matched the CPU result within 0.001.

  The learning is this: WebGPU is a viable acceleration option in the native ONNX
  Runtime in favor  of the deprecated NNAPI, which cannot be used by ONNX GenAI,
  anyway. This is independent of WebGPU-support in the web view or browsers. Still,
  availability of the WebGPU driver is no guarantee that a model will not – at least
  partially – run on the CPU.

* Text-generation models often need special support by the ONNX GenAI generation
  loop handle tasks such as model inputs, KV caches, and token generation, if it
  cannot use the generic `decoder` loop. If the model works with transformers.js
  (web), it can easily ported to our Android implementation.

* Android might terminate the app anytime under memory pressure. On underpowered
  devices like the "Amazon Fire Tab HD 8" this occurred e.g. when text-generation
  was run with a text page as context. In that case, restarting the app could not
  recover the error until the device was rebooted. Loading a model would always
  yield "std::bad_alloc", even when the app was manually terminated via the app
  manager before.

## Availability of ONNX Runtime providers

* The native Android backend offers WebGPU, XNNPACK, and CPU when included in ONNX
  Runtime. WebGPU is preferred in the device selector and uses native Dawn/Vulkan,
  independently of the WebView. Provider availability does not guarantee that a GPU,
  driver, or model is compatible: model loading may fail, and unsupported operations
  may run on CPU. Select CPU or XNNPACK explicitly if WebGPU does not work.

  The system information reports the devices supported by the app for ONNX Runtime
  GenAI when its native libraries are available. This is based on the compiled ORT
  providers and is not a model or hardware compatibility test.

  On Qualcomm Snapdragon devices, `onnxruntime-android-qnn` and models compiled
  specifically for it may help, but this is not a general solution.

* The base ONNX Runtime on Android (but not ONNX GenAI!) additionally supports Android's
  NNAPI which provides and abstraction over CPU, GPU, NPU hardware. However,
  [NNAPI is deprecated](https://developer.android.com/ndk/guides/neuralnetworks/migration-guide)
  since Android 15 in favor of library specific implementations like TF Lite or
  [AICore](https://developer.android.com/ml/aicore) which provides foundation models
  based on Gemini Nano as part of the Android OS itself.

* Android packages native libraries by ABI. The relevant ABI names are `armeabi-v7a`
  (32-bit ARM), `arm64-v8a` (64-bit ARM), `x86` (32-bit x86), and `x86_64` (64-bit x86).
  The Android ONNX Runtime AAR as of version `1.32.0` contains native libraries for all
  four ABIs. The ONNX Runtime GenAI `0.20.0` AAR, however, contains its libraries only for
  `arm64-v8a` and `x86_64`. As a consequence, GenAI works in the Android emulator but not
  on 32-bit only devices, as a 32-bit ARM process cannot find the GenAI JNI library.

* To mitigate this issue, we are compiling ONNX GenAI for `armeabi-v7a` using the
  [GenAI Android build instructions](https://onnxruntime.ai/docs/genai/howto/build-from-source.html#build-for-android)
  and packaging it alongside the existing GenAI and ONNX Runtime libraries. Although
  the build script accepts this ABI, the current upstream CMake files reject it and
  lack a Java packaging mapping. The optional app build applies a small local patch
  for those mappings before compiling.
  See [Building and Running the Capacitor Android App](android-app.md) for build instructions.

* Maybe we need to compile all ONNX libraries ourselves to prevent the following warning
  when starting the debug APK on newer devices:

  > This app isn't 16 KB compatible. ELF alignment check failed. Please follow the steps
  > on https://developer.android.com/16-kb-page-size.
  >
  > The following libraries are not 16 KB aligned:
  >
  > lib/arm64-v8a/libonnxruntime.so: Unknown error
  > lib/arm64-v8a/libonnxruntime-genai.so: Unknown error
  > lib/arm64-v8a/libonnxruntime4j_jni.so: Unknown error
  > lib/arm64-v8a/libmat.so: LOAD segment not aligned
  > lib/arm64-v8a/libonnxruntime-genai-jni.so: Unknown error
