# Building and Running the Capacitor Android App

The web app can be packaged as an installable Android APK using
[Capacitor](https://capacitorjs.com/). The native Android project and helper scripts are
in `android/`.

* [Prerequisites](#prerequisites)
* [Prepare and synchronize the app](#prepare-and-synchronize-the-app)
* [Build and open in Android Studio](#build-and-open-in-android-studio)
* [Optional ARMv7 GenAI build](#optional-armv7-genai-build)
* [Native inference](#native-inference)

## Prerequisites

Initialize the web app as described in [Building and Running the Web App](web-app.md).
Install the Android-side dependencies from the repository root:

```sh
npm --prefix android ci
```

Additionally, Android Studio, Android SDK and Android NDK (optional, for building
ONNX GenAI from source for 32-bir ARM) must be available. The SDK and NDK can be
installed in Android Studio via `Tools → SDK Manager`.

To build ONNX GenAI for 32-bit ARM targets, the following build tools are needed
according to the [ONNX Build Guide](https://onnxruntime.ai/docs/genai/howto/build-from-source.html)
and [Development Guide](https://github.com/microsoft/onnxruntime-genai/blob/v0.20.0/docs/DEVELOPMENT.md):

* Python 3.10 or later to run `build.py`. Python 3.14 is within the published wheel
  support range; Python 3.15 is not yet listed there.

* CMake 3.26 or later.

* Git and a C++20-capable toolchain. The Android target itself is compiled with the
  Android NDK toolchain.

* An Android SDK and NDK. Install the NDK through Android Studio's **SDK Manager →
  SDK Tools → NDK (Side by side)**. The optional source build uses
  `ANDROID_NDK_HOME` if set; otherwise, it selects the highest-version installed NDK.

* A JDK to build the Java bindings. The source guide lists JDK 8 or later; the app's
  Gradle Android plugin may require a newer JDK.

* A CMake generator. On Linux, the build script can use Ninja or Unix Makefiles.

CUDA and .NET are not needed for this CPU Android Java build.

Set the Android SDK path in [`local.properties`](../android/app/local.properties) or
through the environment if it differs from the default:

```sh
export ANDROID_HOME="$HOME/Android/Sdk"
```

## Prepare and synchronize the app

Download any model selected for Android before synchronizing:

```sh
npm --prefix app run init:download
npm --prefix android run android:sync
```

The sync script builds the web app, prepares the Android staging directory, and runs
`npx cap sync android`. Run it again whenever web sources or files in `app/static/`
change.

Two possible file size limits must be considered when including models in the APK.
The 4GB limit due to the ZIP32 file format. And a 2GB limit that has been observed
on the "Amazon Fire Tab 8HD". The latter seems to be vendor or device-specific, but
suggests that the APK should remain below 2GB for maximum compatibility.

To this end, the sync script stages the web assets in `android/.capacitor/www/`.
The directory is configured as `webDir` in [`android/capacitor.config.ts`](../android/capacitor.config.ts).
It contains all web assets and only the pre-downloaded models marked
`"engines": {"onnx-android": {"include": true}}` in
[`app/static/models/index.json`](../app/static/models/index.json). The staging directory
is recreated during every sync to avoid retaining outdated models.

Files under [`android/overlay/`](../android/overlay/) are then copied over the staged
assets, preserving any subdirectory structure and replacing files with matching paths.
Use this to provide Android-specific assets such as a custom backend URL in
[`android/overlay/api.url`](../android/overlay/api.url).

Missing models can be downloaded by the Android app from the HuggingFace Hub. Disable
the corresponding features in [`app/static/config.json`](../app/static/config.json)
if those downloads should not be available.

## Build and open in Android Studio

Open `android/app/` in Android Studio, then select **Build → Generate App Bundles or
APKs**. This builds the app **without** compiling ONNX GenAI for 32-bit ARM targets.

To run the app from the command line:

```sh
cd android/app
adb install -r -t app/build/outputs/apk/debug/app-debug.apk
```

Logs can be viewed with:

```sh
adb logcat
```

A useful setting to enable in the Android developer options is to keep the screen active
while the device is connected via USB.

## Optional ARMv7 GenAI build

The prebuilt ONNX Runtime GenAI AAR does not include 32-bit ARM native libraries. To
build them from the matching GenAI source and package them with the app, run the Gradle
build with `-PbuildArmv7GenAI=true`. To this end, run the following command in Android
Studio's terminal:

```sh
cd android/app
./gradlew assembleDebug -PbuildArmv7GenAI=true
```

The task uses `ANDROID_NDK_HOME` if set; otherwise, it selects the highest-version
installed side-by-side NDK. The build targets Android API 24 to match the app's minimum
SDK.

The flag is off by default, so ordinary builds use the prebuilt GenAI AAR without
checking out or compiling its source. When enabled, Gradle downloads the matching GenAI
source tag, builds against the app's ONNX Runtime AAR, applies the local ARMv7
compatibility patch, and adds only the generated `armeabi-v7a` libraries.

The nested GenAI build uses an older Gradle and Android plugin than the app. With newer
host JDKs it can fail during Java formatting (for example, with a
`DeferredDiagnosticHandler.getDiagnostics()` error) or report an unsupported class-file
version. Pass a compatible JDK path for the nested build; JDK 21 works with the current
setup, e.g.:

```sh
./gradlew assembleDebug -PbuildArmv7GenAI=true -PgenaiJavaHome=/home/dennis/.jdks/jbr-21.0.11
```

The build skips GenAI's separate Android test app when `--skip_tests` is enabled; the
app's own debug build still packages and validates the generated ARMv7 native libraries.

## Native inference

For native inference, the Android app uses ONNX Runtime directly to reproduce the
behavior of the relevant transformers.js pipelines. This is a separate implementation;
there is currently no HuggingFace Transformers port for Android. See
[Android platform learnings](android-learnings.md) for native-library ABI coverage and
building ONNX Runtime GenAI from source.

WebGPU is preferred for native embeddings and text generation when included in ONNX
Runtime. It requires a compatible Vulkan device and driver, but availability does not
guarantee that a particular model will load or run on the GPU.

For Apertus models, the generated GenAI configuration selects its generic decoder
instead of the unrecognized `apertus` type (similar to what transformers.js does).
Loading and generation with Apertus v1.1 0.5B Instruct QAD INT4 have been confirmed on
an Android device; compatibility with other models and devices may vary.

An opt-in device test runs an embedding comparison against CPU and generates text
with WebGPU using the bundled MiniLM and SmolLM2 models. Prepare the models and
Android assets first as described above, then connect a compatible device and run:

```sh
cd android/app
./gradlew connectedDebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=de.wpvs.localai_test.inference.NativeWebGpuTest \
  -Pandroid.testInstrumentationRunnerArguments.testNativeWebGpu=true
```

Add `-PbuildArmv7GenAI=true` and, if needed, `-PgenaiJavaHome=...` for ARMv7.
Still, successful tests do not rule out CPU fallback for parts of a model.
