/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import BaseBackend   from "../BaseBackend.js";
import {STOP_REASON} from "../BaseBackend.js";
import i18n          from "../../state/i18n.svelte.js";

/**
 * Base class for the two Transformers.js (ONNX) backends, one running on the
 * browser's main thread, one running in a separate web worker. This class uses
 * the GoF template method pattern to share as much logic as possible between
 * both implementations, so that mostly only the actual Transformers.js calls
 * are exchanged.
 */
export default class TransformersBaseBackend extends BaseBackend {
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
     * Reason why generation stopped.
     */
    #stopReason = STOP_REASON.FINISHED;

    /**
     * Text generation is running.
     */
    #running = false;

    async setConfig({config, models} = {}) {
        await super.setConfig({config, models});

        let transformersEnv = {
            localModelPath:    this.config.models.downloadDir,
            allowLocalModels:  true,
            allowRemoteModels: window.ALLOW_REMOTE_MODELS ? true : false,
            useBrowserCache:   window.ALLOW_CACHE_MODELS  ? true : false,
            useWasmCache:      window.ALLOW_CACHE_MODELS  ? true : false,
            _debugLogs:        window.ENABLE_DEBUG_LOGS,
        };

        await this._setTransformersEnvironment(transformersEnv);

        if (window.ENABLE_DEBUG_LOGS) {
            this.#sessionOptions = {
                logSeverityLevel:  0,  // Verbose
                logVerbosityLevel: 1,
            };
        } else {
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
        await super.loadModel({task, modelId, dtype, device, config})
        await this._loadModel({task, modelId, dtype, device, sessionOptions: this.#sessionOptions});
    }

    async unloadModel() {
        if (this.#running) {
            this.stopTextGeneration();
        }

        await this._unloadModel();
    }

    async runEmbeddingPipeline(input) {
        return await this._runEmbeddingPipeline(input);
    }

    async runQuestionAnsweringPipeline({question, context, timeoutSeconds} = {}) {
        let timer;

        if (this.#running) {
            throw new Error(i18n.text.backend?.transformers?.alreadyRunning);
        }

        try {
            this.#stopReason = STOP_REASON.FINISHED;
            this.#running = true;

            if (this.modelConfig.prefix?.question) {
                question = `${this.modelConfig.prefix.question} ${question}`;
            }

            if (this.modelConfig?.prefix?.context) {
                context = `${this.modelConfig.prefix.context} ${context}`;
            }

            timer = window.setTimeout(() => this.stopTextGeneration(STOP_REASON.TIMEOUT), timeoutSeconds * 1000);

            let output = await this._runQuestionAnsweringPipeline({question, context});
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
            this.#stopReason = STOP_REASON.FINISHED;
            this.#running = true;

            if (this.modelConfig.prefix) {
                input = `${this.modelConfig.prefix} ${input}`;
            }

            timer = window.setTimeout(() => this.stopTextGeneration(STOP_REASON.TIMEOUT), timeoutSeconds * 1000);

            let output = await this._runSummaryPipeline({input, maxNewTokens, doSample: false});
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
            this.#stopReason = STOP_REASON.FINISHED;
            this.#running = true;

            timer = window.setTimeout(() => this.stopTextGeneration(STOP_REASON.TIMEOUT), timeoutSeconds * 1000);

            let output = await this._runTranslationPipeline({input, sourceLanguage, targetLanguage});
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

            output = await this._runTextGenerationPipeline({
                input:             input,
                textCallback:      textCallback,
                tokenCallback:     _tokenCallback,
                maxNewTokens:      maxNewTokens,
                maxLength:         maxLength,
                doSample:          doSample,
                temperature:       temperature,
                repetitionPenalty: repetitionPenalty,
                tokenizerArgs:     this.modelConfig.tokenizerArgs || null,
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
        this._stopTextGeneration();

        this.#running    = false;
        this.#stopReason = reason;
    }

    /**
     * Template method: Set transformers.js environment configuration values.
     * @param {object} transformersEnv Transformers.js environment values
     */
    _setTransformersEnvironment(transformersEnv) {
    }

    /**
     * Template method: Load model
     *
     * @param {string} task Model type
     * @param {string} modelId Model ID
     * @param {string} dtype Data type
     * @param {string} device Execution environment
     * @param {object} sessionOptions transformers.js session options
     */
    async _loadModel({task, modelId, dtype, device, sessionOptions} = {}) {
    }

    /**
     * Template method: Unload model
     */
    async _unloadModel() {
    }

    /**
     * Template method: Calculate normalized word embeddings
     *
     * @param {string} input Input text
     * @returns {Promise<Array>} Numeric embeddings
     */
    async _runEmbeddingPipeline(input) {
    }

    /**
     * Template method: Run "question-answering" pipeline
     *
     * @param {string} question Question
     * @param {string} context Text context
     * @returns {Promise<object>} Model result
     */
    async _runQuestionAnsweringPipeline({question, context} = {}) {
    }

    /**
     * Template method: Run "summarization" pipeline
     *
     * @param {string} input Input text
     * @param {number} maxNewTokens Maximum number of tokens
     * @param {boolean} doSample Use sampling
     * @returns {Promise<object>} Model result
     */
    async _runSummaryPipeline({input, maxNewTokens, doSample} = {}) {
    }

    /**
     * Template method: Run "translation" pipeline
     *
     * @param {string} input Input text
     * @param {sourceLanguage} input Source language
     * @param {targetLanguage} input Target language
     * @returns {Promise<object>} Model result
     */
    async _runTranslationPipeline({input, sourceLanguage, targetLanguage} = {}) {
    }

    /**
     * Template method: Run "text-generation" or "text2text-generation" pipeline.
     *
     * @param {string} input Input text
     * @param {Function} tokenCallback Streaming callback: generated tokens
     * @param {Function} textCallback Streaming callback: generated text
     * @param {number} maxNewTokens Maximum number of tokens to generate
     * @param {number} maxLength Maximum response length
     * @param {boolean} doSample Use sampling
     * @param {number} temperature Temperature
     * @param {number} repetitionPenalty Penalty for verbatim repetitions
     * @param {object} tokenizerArgs Keyword arguments for the tokenizer
     * @returns {Promise<object>} Model result
     */
    async _runTextGenerationPipeline({input, textCallback, tokenCallback,
                                      maxNewTokens, maxLength, doSample,
                                      temperature, repetitionPenalty,
                                      s} = {}) {
    }

    /**
     * Template method: Cancel text generation
     */
    _stopTextGeneration() {
    }
}
