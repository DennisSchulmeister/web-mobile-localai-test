/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

// Enable debug logs for ONNX/Transformers.js.
window.ENABLE_DEBUG_LOGS = false;

// Download models missing from the Hugging Face Hub in the Android version.
window.ALLOW_REMOTE_MODELS = Capacitor.isNativePlatform();

// Disable model caching, because loading too many models can exhaust the
// browser's profile storage. In a real application, one would either use
// only few models anyway, or implement a custom caching implementation
// based on an internal quota (lower than the browser's typical 10 GB limit)
// and a LRU strategy.
window.ALLOW_CACHE_MODELS = false;

import {mount}           from "svelte";
import {Capacitor}       from "@capacitor/core";

import ApplicationFrame  from "./components/app-frame/ApplicationFrame.svelte";
import modelState        from "./state/ModelState.svelte.js";
import textPageState     from "./state/TextPageState.svelte.js";

import "@picocss/pico/css/pico.css";
import "bootstrap-icons/font/bootstrap-icons.min.css";

// Load configuration and app data
await modelState.reloadModelConfiguration();
await textPageState.reloadCategories();

// Switch to full-screen mode in the Capacitor version
document.documentElement.classList.toggle("native-app", Capacitor.isNativePlatform());

// Mount the application frame to show the UI
mount(ApplicationFrame, {target: document.body});
