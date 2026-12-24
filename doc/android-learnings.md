# Learnings About Android

These are observations from the prototype and its tested environments, not guarantees
for every device.

* [Android inference observations](#android-inference-observations)
* [Android native-library ABIs](#android-native-library-abis)
* [Building ONNX Runtime GenAI for Android](#building-onnx-runtime-genai-for-android)
* [Build-tool setup on this machine](#build-tool-setup-on-this-machine)

## Android inference observations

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

* The Android ONNX Runtime does not yet have stable GPU/TPU support. On Qualcomm
  Snapdragon devices, `onnxruntime-android-qnn` and models compiled specifically for it
  may help, but this is not a general solution.

  More specifically, ONNX Runtime on Android supports Android's NNAPI which provides
  and abstraction over CPU, GPU, NPU hardware. But [NNAPI is deprecated](https://developer.android.com/ndk/guides/neuralnetworks/migration-guide)
  since Android 15 in favor of library specific implementations like TF Lite or
  [AICore](https://developer.android.com/ml/aicore) which provides foundation models
  based on Gemini Nano as part of the Android OS itself.

* The ONNX Runtime GenAI Java interface crashes if `null` is passed as the template to
  `applyChatTemplate()`. Passing an empty string uses the model's template.

## Android native-library ABIs

* Android packages native libraries by ABI. The relevant ABI names are `armeabi-v7a`
  (32-bit ARM), `arm64-v8a` (64-bit ARM), `x86` (32-bit x86), and `x86_64` (64-bit x86).

* The Android ONNX Runtime AAR as of version `1.32.0` contains native libraries for all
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
