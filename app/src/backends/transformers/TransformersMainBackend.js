/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {InterruptableStoppingCriteria} from "@huggingface/transformers";
import {TextStreamer}                  from "@huggingface/transformers";
import * as transformers               from '@huggingface/transformers';

import TransformersBaseBackend         from "./TransformersBaseBackend.js";
import i18n                            from "../../state/i18n.svelte.js";
import {formatNumber}                  from "../../utils/formatter.js";

/**
 * Transformer.js (ONNX) backend running on the browser's main thread.
 */
export default class TransformersMainBackend extends TransformersBaseBackend {
    /**
     * Helper object for stopping the current text generation.
     */
    #stoppingCriteria = new InterruptableStoppingCriteria();

    /**
     * Currently loaded AI model.
     */
    #model = null;

    get id() {
        return "transformers.js-main";
    }

    get name() {
        return i18n.text.backend?.transformers?.name?.main;
    }

    get isSupported() {
        return true;
    }

    get devices() {
        return [
            navigator.ml  ? {device: "webnn",  label: "WebNN"}  : null,
            navigator.gpu ? {device: "webgpu", label: "WebGPU"} : null,
                            {device: "wasm",   label: "WASM"},
        ].filter(e => e !== null);
    }

    async getInformation() {
        let devices = [];

        for (let device of this.devices) {
            devices.push(device.label);
        }

        let deviceMemory        = typeof navigator.deviceMemory === "number" ? `ca. ${formatNumber(navigator.deviceMemory)} GiB`  : i18n.text.backend?.transformers?.info?.notAvailable;
        let hardwareConcurrency = typeof navigator.hardwareConcurrency === "number" ? String(navigator.hardwareConcurrency) : i18n.text.backend?.transformers?.info?.notAvailable;

        let adapter      = null;
        let adapterError = null;

        if (navigator.gpu) {
            try {
                adapter = await navigator.gpu.requestAdapter();
            } catch (error) {
                adapterError = error?.message || String(error);
            }
        }

        let gpuCount = !navigator.gpu
            ? i18n.text.backend?.transformers?.info?.noWebGpuSupport
            : adapter
                ? i18n.text.backend?.transformers?.info?.webGpuCount1
                : adapterError
                    ? `${i18n.text.backend?.transformers?.info?.notAvailable} (${adapterError})`
                    : i18n.text.backend?.transformers?.info?.webGpuCount0;

        let gpuDescription = i18n.text.backend?.transformers?.info?.notAvailable;
        let maxBufferSize = i18n.text.backend?.transformers?.info?.notAvailable;
        let maxStorageBufferBindingSize = i18n.text.backend?.transformers?.info?.notAvailable;

        if (adapter) {
            let info = adapter.info;

            if (!info && typeof adapter.requestAdapterInfo === "function") {
                try {
                    info = await adapter.requestAdapterInfo();
                } catch (error) {
                    gpuDescription = `${i18n.text.backend?.transformers?.info?.notAvailable} (${error?.message || String(error)})`;
                }
            }

            let description = {
                vendor:       info?.vendor,
                architecture: info?.architecture,
                device:       info?.device,
                description:  info?.description,
            };

            let availableInfo = Object.fromEntries(
                Object.entries(description).filter(([, value]) => value),
            );

            if (Object.keys(availableInfo).length > 0 && gpuDescription === i18n.text.backend?.transformers?.info?.notAvailable) {
                gpuDescription = JSON.stringify(availableInfo);
            }

            if (typeof adapter.limits?.maxBufferSize === "number") {
                maxBufferSize = `${formatNumber(adapter.limits.maxBufferSize / 1024 / 1024 / 1024.0)} GiB`;
            }

            if (typeof adapter.limits?.maxStorageBufferBindingSize === "number") {
                maxStorageBufferBindingSize = `${formatNumber(adapter.limits.maxStorageBufferBindingSize / 1024 / 1024 / 1024.0)} GiB`;
            }
        } else if (adapterError) {
            maxBufferSize = `${i18n.text.backend?.transformers?.info?.notAvailable} (${adapterError})`;
            maxStorageBufferBindingSize = `${i18n.text.backend?.transformers?.info?.notAvailable} (${adapterError})`;
        }

        return [
            {
                field: "backendType",
                icon:  "bi-terminal",
                label: i18n.text.backend?.transformers?.info?.backendType,
                text:  i18n.text.backend?.transformers?.info?.browserMain,
            },
            {
                field: "devices",
                icon:  "bi-cpu",
                label: i18n.text.backend?.transformers?.info?.devices,
                text:  devices.join(", "),
            },
            {
                field: "deviceMemory",
                icon:  "bi-memory",
                label: i18n.text.backend?.transformers?.info?.deviceMemory,
                text:  deviceMemory,
            },
            {
                field: "hardwareConcurrency",
                icon:  "bi-cpu",
                label: i18n.text.backend?.transformers?.info?.hardwareConcurrency,
                text:  hardwareConcurrency,
            },
            {
                field: "gpuCount",
                icon:  "bi-gpu-card",
                label: i18n.text.backend?.transformers?.info?.gpuCount,
                text:  gpuCount,
            },
            {
                field: "gpuDescription",
                icon:  "bi-gpu-card",
                label: i18n.text.backend?.transformers?.info?.gpuDescription,
                text:  gpuDescription,
            },
            {
                field: "maxBufferSize",
                icon:  "bi-memory",
                label: i18n.text.backend?.transformers?.info?.maxBufferSize,
                text:  maxBufferSize,
            },
            {
                field: "maxStorageBufferBindingSize",
                icon:  "bi-memory",
                label: i18n.text.backend?.transformers?.info?.maxStorageBufferBindingSize,
                text:  maxStorageBufferBindingSize,
            },
        ];
    }

    async _setTransformersEnvironment(transformersEnv) {
        transformers.env.localModelPath    = transformersEnv.localModelPath;
        transformers.env.allowLocalModels  = transformersEnv.allowLocalModels;
        transformers.env.allowRemoteModels = transformersEnv.allowRemoteModels;
        transformers.env.useBrowserCache   = transformersEnv.useBrowserCache;
        transformers.env.useWasmCache      = transformersEnv.useWasmCache;

        if (transformersEnv._debugLogs) {
            transformers.env.logLevel = transformers.LogLevel.DEBUG;

            transformers.env.backends.onnx.webgpu.profiling = {
                mode: "default",
            };
        } else {
            delete transformers.env.logLevel;
            delete transformers.env.backends.onnx.webgpu.profiling;
        }
    }

    async _loadModel({task, modelId, dtype, device, sessionOptions} = {}) {
        this.#model = await transformers.pipeline(task, modelId, {
            dtype:  dtype,
            device: device,
            session_options: {sessionOptions},
        });
    }

    async _unloadModel() {
        if (this.#model) {
            await this.#model.dispose();
            this.#model = null;
        }
    }

    async _runEmbeddingPipeline(input) {
        return (await this.#model(input, {pooling: "mean", normalize: true})).data;
    }

    async _runQuestionAnsweringPipeline({question, context} = {}) {
        this.#stoppingCriteria.reset();

        return this.#model(question, context, {
            stopping_criteria: [this.#stoppingCriteria]    // Caveat: Doesn't work reliably with the question-answering pipeline!
        });
    }

    async _runSummaryPipeline({input, maxNewTokens, doSample} = {}) {
        this.#stoppingCriteria.reset();

        return this.#model(input, {
            max_new_tokens:    maxNewTokens,
            do_sample:         doSample,
            stopping_criteria: [this.#stoppingCriteria],    // Caveat: Doesn't work reliably with the summarization pipeline!
        });
    }

    async _runTranslationPipeline({input, sourceLanguage, targetLanguage} = {}) {
        this.#stoppingCriteria.reset();

        return this.#model(input, {
            src_lang:          sourceLanguage,
            tgt_lang:          targetLanguage,
            stopping_criteria: [this.#stoppingCriteria],    // Caveat: Doesn't work reliably with the translation pipeline!
        });
    }

    async _runTextGenerationPipeline({input, textCallback, tokenCallback,
                                      maxNewTokens, maxLength, doSample,
                                      temperature, repetitionPenalty,
                                      tokenizerArgs} = {}) {
        this.#stoppingCriteria.reset();

        let streamer = new TextStreamer(this.#model.tokenizer, {
            skip_prompt:             true,
            skip_special_tokens:     true,
            callback_function:       textCallback  || null,
            token_callback_function: tokenCallback,
        });

        return this.#model(input, {
            tokenizer_encode_kwargs: tokenizerArgs,
            max_new_tokens:          maxNewTokens,
            max_length:              maxLength,
            do_sample:               doSample,
            temperature:             temperature,
            repetition_penalty:      repetitionPenalty,
            streamer:                streamer,
            stopping_criteria:       [this.#stoppingCriteria],
        });
    }

    _stopTextGeneration() {
        this.#stoppingCriteria.interrupt();
    }
}
