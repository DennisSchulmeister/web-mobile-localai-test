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

import BaseBackend                     from "./base.js";
import {STOP_REASON}                   from "./base.js";
import {formatNumber}                  from "../utils/formatter.js";
import i18n                            from "../state/i18n.svelte.js";

/**
 * Inference backend based on Transformers.js (ONNX) in the browser. This is
 * the default backend, which runs inference directly in the browser.
 */
export default class TransformersBackend extends BaseBackend {
    /**
     * Optional debug logs for investigating performance issues.
     * 
     * ONNX Runtime writes extensive logs while loading and running a model.
     * These may help explain why a particular model is running very slowly.
     * 
     * To investigate, save the browser logs to a text file and use, for example,
     * Copilot to analyze them.
     */
    #sessionOptions = {};

    /**
     * Currently loaded AI model.
     */
    #model = null;

    /**
     * Helper object for stopping the current text generation.
     */
    #stoppingCriteria = new InterruptableStoppingCriteria();

    /**
     * Reason why generation stopped.
     */
    #stopReason = STOP_REASON.FINISHED;

    /**
     * Text generation is running.
     */
    #running = false;

    get id() {
        return "transformers.js";
    }
    
    get name() {
        return i18n.text.backend?.transformers?.name;
    }

    get isSupported() {
        return true;
    }

    get devices() {
        let result = [
            {device: "webnn",  label: navigator.ml  ? "WebNN"  : "(WebNN)"},
            {device: "webgpu", label: navigator.gpu ? "WebGPU" : "(WebGPU)"},
            {device: "wasm",   label: "WASM"}
        ];

        if (!navigator.ml && !navigator.gpu) {
            result.reverse();
        } else if (!navigator.ml) {
            result = [result[1], result[0], result[2]];
        }

        return result;
    }

    async getInformation() {
        let devices = [];

        for (let device of this.devices) {
            devices.push(device.label);
        }

        let userAgentData = i18n.text.backend?.transformers?.info?.notAvailable;

        if (navigator.userAgentData) {
            let data = {
                brands:   navigator.userAgentData.brands,
                mobile:   navigator.userAgentData.mobile,
                platform: navigator.userAgentData.platform,
            };

            if (typeof navigator.userAgentData.getHighEntropyValues === "function") {
                try {
                    Object.assign(data, await navigator.userAgentData.getHighEntropyValues([
                        "architecture",
                        "bitness",
                        "model",
                        "platformVersion",
                        "uaFullVersion",
                        "fullVersionList",
                        "wow64",
                    ]));
                } catch (error) {
                    data.highEntropyError = error?.message || String(error);
                }
            }

            userAgentData = JSON.stringify(data, null, 2);
        }

        let platform            = navigator.platform || navigator.userAgentData?.platform || i18n.text.backend?.transformers?.info?.notAvailable;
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
                text:  i18n.text.backend?.transformers?.info?.browser
            },
            {
                field: "devices",
                icon:  "bi-cpu",
                label: i18n.text.backend?.transformers?.info?.devices,
                text:  devices.join(", ")
            },
            {
                field: "userAgentData",
                icon:  "bi-info-circle",
                label: i18n.text.backend?.transformers?.info?.userAgentData,
                text:  userAgentData
            },
            {
                field: "platform",
                icon:  "bi-display",
                label: i18n.text.backend?.transformers?.info?.platform,
                text:  platform
            },
            {
                field: "deviceMemory",
                icon:  "bi-memory",
                label: i18n.text.backend?.transformers?.info?.deviceMemory,
                text:  deviceMemory
            },
            {
                field: "hardwareConcurrency",
                icon:  "bi-cpu",
                label: i18n.text.backend?.transformers?.info?.hardwareConcurrency,
                text:  hardwareConcurrency
            },
            {
                field: "gpuCount",
                icon:  "bi-gpu-card",
                label: i18n.text.backend?.transformers?.info?.gpuCount,
                text:  gpuCount
            },
            {
                field: "gpuDescription",
                icon:  "bi-gpu-card",
                label: i18n.text.backend?.transformers?.info?.gpuDescription,
                text:  gpuDescription
            },
            {
                field: "maxBufferSize",
                icon:  "bi-memory",
                label: i18n.text.backend?.transformers?.info?.maxBufferSize,
                text:  maxBufferSize
            },
            {
                field: "maxStorageBufferBindingSize",
                icon:  "bi-memory",
                label: i18n.text.backend?.transformers?.info?.maxStorageBufferBindingSize,
                text:  maxStorageBufferBindingSize
            },
        ];
    }

    setConfig({config, models} = {}) {
        super.setConfig({config, models});

        transformers.env.localModelPath    = this.config.models.downloadDir;
        transformers.env.allowLocalModels  = true;
        transformers.env.allowRemoteModels = window.ALLOW_REMOTE_MODELS ? true : false;
        transformers.env.useBrowserCache   = window.ALLOW_CACHE_MODELS  ? true : false;
        transformers.env.useWasmCache      = window.ALLOW_CACHE_MODELS  ? true : false;

        if (window.ENABLE_DEBUG_LOGS) {
            transformers.env.logLevel = transformers.LogLevel.DEBUG;
            
            transformers.env.backends.onnx.webgpu.profiling = {
                mode: "default",
            };

            this.#sessionOptions = {
                logSeverityLevel:  0,  // Verbose
                logVerbosityLevel: 1,
            };
        } else {
            delete transformers.env.logLevel;
            delete transformers.env.backends.onnx.webgpu.profiling;

            this.#sessionOptions = {};
        }
    }

    supportsTask(task) {
        return true;
    }

    supportsModel({task, modelId, config} = {}) {
        return config?.engines?.["transformers.js"]?.supported || false;
    }

    async loadModel({task, modelId, dtype, device, config} = {}) {
        await this.unloadModel();
        await super.loadModel({task, modelId, dtype, device, config})

        this.#model = await transformers.pipeline(task, modelId, {
            dtype:  dtype,
            device: device,
            session_options: { ...this.#sessionOptions },
        });
    }

    async unloadModel() {
        if (this.#running) {
            this.stopTextGeneration();
        }

        if (this.#model) {
            await this.#model.dispose();
            this.#model = null;
        }
    }

    async runEmbeddingPipeline(input) {
        return (await this.#model(input, {pooling: "mean", normalize: true})).data;
    }

    async runQuestionAnsweringPipeline({question, context, timeoutSeconds} = {}) {
        let timer;

        if (this.#running) {
            throw new Error(i18n.text.backend?.transformers?.alreadyRunning);
        }
        
        try {
            this.#stoppingCriteria.reset();
            this.#stopReason = STOP_REASON.FINISHED;
            this.#running = true;

            if (this.modelConfig.prefix?.question) {
                question = `${this.modelConfig.prefix.question} ${question}`;
            }

            if (this.modelConfig?.prefix?.context) {
                context = `${this.modelConfig.prefix.context} ${context}`;
            }

            timer = window.setTimeout(() => this.stopTextGeneration(STOP_REASON.TIMEOUT), timeoutSeconds * 1000);
            
            let output = await this.#model(question, context, {
                stopping_criteria: [this.#stoppingCriteria]    // Caveat: Doesn't work reliably with the question-answering pipeline!
            });

            let result = output?.answer;

            if (this.#stopReason === STOP_REASON.FINISHED) {
                if (result?.trim() === "") {
                    throw new Error(i18n.text.backend?.transformers?.noTextOutput);
                } else if (!result) {
                    throw new Error(i18n.text.backend?.transformers?.invalidAnswer.replace("$OUTPUT$", JSON.stringify(output, null, 4)));
                }
            }

            return {
                text:       result?.trim() || "",
                stopReason: this.#stopReason,
            };
        } finally {
            this.#running = false;
            if (timer) window.clearTimeout(timer);
        }
    }

    async runSummaryPipeline({input, maxNewTokens, timeoutSeconds} = {}) {
        let timer;

        if (this.#running) {
            throw new Error(i18n.text.backend?.transformers?.alreadyRunning);
        }
        
        try {
            this.#stoppingCriteria.reset();
            this.#stopReason = STOP_REASON.FINISHED;
            this.#running = true;

            if (this.modelConfig.prefix) {
                input = `${this.modelConfig.prefix} ${input}`;
            }

            timer = window.setTimeout(() => this.stopTextGeneration(STOP_REASON.TIMEOUT), timeoutSeconds * 1000);

            let output = await this.#model(input, {
                max_new_tokens:    maxNewTokens,
                do_sample:         false,
                stopping_criteria: [this.#stoppingCriteria],    // Caveat: Doesn't work reliably with the summarization pipeline!
            });

            let result = output?.[0]?.summary_text;

            if (this.#stopReason === STOP_REASON.FINISHED) {
                if (result?.trim() === "") {
                    throw new Error(i18n.text.backend?.transformers?.noTextOutput);
                } else if (!result) {
                    throw new Error(i18n.text.backend?.transformers?.invalidAnswer.replace("$OUTPUT$", JSON.stringify(output, null, 4)));
                }
            }

            return {
                text:       result?.trim() || "",
                stopReason: this.#stopReason,
            };
        } finally {
            this.#running = false;
            if (timer) window.clearTimeout(timer);
        }
    }

    async runTranslationPipeline({input, sourceLanguage, targetLanguage, timeoutSeconds} = {}) {
        let timer;

        if (this.#running) {
            throw new Error(i18n.text.backend?.transformers?.alreadyRunning);
        }
        
        try {
            this.#stoppingCriteria.reset();
            this.#stopReason = STOP_REASON.FINISHED;
            this.#running = true;

            timer = window.setTimeout(() => this.stopTextGeneration(STOP_REASON.TIMEOUT), timeoutSeconds * 1000);

            let output = await this.#model(input, {
                src_lang:          sourceLanguage,
                tgt_lang:          targetLanguage,
                stopping_criteria: [this.#stoppingCriteria],    // Caveat: Doesn't work reliably with the translation pipeline!
            });

            let result = output?.[0]?.translation_text || output?.translation_text;

            if (this.#stopReason === STOP_REASON.FINISHED) {
                if (result?.trim() === "") {
                    throw new Error(i18n.text.backend?.transformers?.noTextOutput);
                } else if (!result) {
                    throw new Error(i18n.text.backend?.transformers?.invalidAnswer.replace("$OUTPUT$", JSON.stringify(output, null, 4)));
                }
            }

            return {
                text:       result?.trim() || "",
                stopReason: this.#stopReason,
            };
        } finally {
            this.#running = false;
            if (timer) window.clearTimeout(timer);
        }
    }

    async runTextGenerationPipeline({question, context, tokenCallback, textCallback,
                                     maxLength, doSample, temperature, repetitionPenalty,
                                     maxNewTokens, timeoutSeconds,
                                    } = {}) {
        let timer;
        
        if (this.#running) {
            throw new Error(i18n.text.backend?.transformers?.alreadyRunning);
        }
        
        try {
            this.#stoppingCriteria.reset();
            this.#stopReason = STOP_REASON.FINISHED;
            this.#running = true;

            if (this.modelConfig.prefix?.question) {
                question = `${this.modelConfig.prefix.question} ${question}`;
            }

            if (this.modelConfig.prefix?.context) {
                context = `${this.modelConfig.prefix.context} ${context}`;
            }

            let input   = null;
            let output  = null;
            let nTokens = 0;

            let _tokenCallback = tokens => {
                if (tokenCallback) tokenCallback(tokens);

                nTokens += tokens.length;

                if (maxNewTokens && nTokens >= maxNewTokens) {
                    this.stopTextGeneration(STOP_REASON.MAX_TOKENS);
                }
            };

            let streamer = new TextStreamer(this.#model.tokenizer, {
                skip_prompt:             true,
                skip_special_tokens:     true,
                callback_function:       textCallback  || null,
                token_callback_function: _tokenCallback,
            });

            let systemPrompt = this.getSystemPrompt();

            if (this.modelConfig.instructionTuned) {
                // Chat models often end in `-instruct` because they are instruction-tuned.
                // This means they do not simply complete an input text; the input must
                // have a specific format to represent a chat structure. The model
                // provides a chat template to convert a list of chat messages into
                // the correct plain-text format.
                //
                // These are usually CausalLM (decoder-only) models, such as the GPT family.
                // Seq2Seq models such as the T5 family are generally not instruction-tuned.
                input = [
                    {role: "system", content: systemPrompt},
                    {role: "user",   content: question}
                ];

                if (context) {
                    input[0].content += `\n\n${context}`;
                }
            } else {
                input = question;

                if (context)      input = `${context}\n\n${input}`;
                if (systemPrompt) input = `${systemPrompt}\n\n${input}`;
            } 
            
            timer = window.setTimeout(() => this.stopTextGeneration(STOP_REASON.TIMEOUT), timeoutSeconds * 1000);

            output = await this.#model(input, {
                tokenizer_encode_kwargs: this.modelConfig.tokenizerArgs || null,
                max_new_tokens:          maxNewTokens || null,
                max_length:              maxLength    || null,
                do_sample:               doSample,
                temperature:             temperature,
                repetition_penalty:      repetitionPenalty,
                streamer:                streamer,
                stopping_criteria:       [this.#stoppingCriteria],
            });

            let generatedText = output?.[0]?.generated_text || output?.generated_text 

            let result = Array.isArray(generatedText)
                            ? generatedText.at(-1)?.content ?? "" 
                            : generatedText;

            if (this.#stopReason === STOP_REASON.FINISHED) {
                if (result?.trim() === "") {
                    throw new Error(i18n.text.backend?.transformers?.noTextOutput);
                } else if (!result) {
                    throw new Error(i18n.text.backend?.transformers?.invalidAnswer.replace("$OUTPUT$", JSON.stringify(output, null, 4)));
                }
            }

            return {
                text:       result?.trim() || "",
                stopReason: this.#stopReason,
            };
        } finally {
            this.#running = false;
            if (timer) window.clearTimeout(timer);
        }
    }

    stopTextGeneration(reason = STOP_REASON.MANUAL) {
        this.#stoppingCriteria.interrupt();

        this.#running    = false;
        this.#stopReason = reason;
    }
}
