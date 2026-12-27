/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import i18n from "../state/i18n.svelte.js";

/**
 * Reason why inference has stopped. Mirrored from server model class `StopReason`.
 */
export const STOP_REASON = {
    /**
     * Text generation is still running
     */
    RUNNING: "RUNNING",

    /**
     * Generation successfully finished
     */
    FINISHED: "FINISHED",

    /**
     * Generation manually stopped
     */
    MANUAL: "MANUAL",

    /**
     * Maximum number of tokens reached
     */
    MAX_TOKENS: "MAX_TOKENS",

    /**
     * Timeout exceeded
     */
    TIMEOUT: "TIMEOUT",

    /**
     * Error occurred.
     */
    ERROR: "ERROR",
}

/**
 * Base class for all inference backends.
 *
 * The `device` and `dtype` parameters used to load a model, as well as the specific
 * pipeline parameters, should not really be part of the API because they expose the
 * transformers.js API. Instead, each backend should be able to define a dynamic list
 * of loading and pipeline parameters, with each parameter having an ID, display name,
 * data type, and possible values. However, that is too much work as long as no backends
 * other than transformers.js and ONNX Runtime are used.
 */
export default class BaseBackend {
    /**
     * Contents of the configuration file `app/static/config.json`.
     */
    config = {};

    /**
     * Configuration of all available models.
     */
    models = {};

    /**
     * Configuration of the currently loaded model.
     */
    modelConfig = null;

    /**
     * Get the backend's technical ID.
     * @returns {string} Backend ID
     */
    get id() {
        return "";
    }

    /**
     * Get the backend's display name.
     * @returns {string} Backend name
     */
    get name() {
        return i18n.text.backend?.base?.name;
    }

    /**
     * Whether the backend is available on the current device.
     * @returns {boolean} Whether the backend is supported
     */
    get isSupported() {
        return false;
    }

    /**
     * Supported execution environments as name/value pairs. The value is passed
     * to the `device` parameter of `loadModel()` when a model is loaded.
     *
     * Callers must await the result.
     * @returns {Array|Promise<Array>} List of `{device: "", label: ""}` objects
     */
    get devices() {
        return [];
    }

    /**
     * Return backend diagnostic information as a list of name/value pairs, for example
     * whether execution on the GPU or TPU is supported.
     *
     * @returns {Promise<Array>} List of `{field: "", icon: "", label: "", text: ""}` objects
     */
    async getInformation() {
        return [];
    }

    /**
     * Set the configuration.
     *
     * @param {Object} config Global configuration from `app/static/config.json`
     * @param {Object} models Model configuration from `app/static/models/index.json`
     */
    async setConfig({config, models} = {}) {
        this.config = config || {};
        this.models = models || {};
    }

    /**
     * Check whether the backend supports a particular model type.
     * @param {string} task Model type
     * Callers must await the result.
     * @returns {boolean|Promise<boolean>} Whether the model type is supported
     */
    supportsTask(task) {
        return false;
    }

    /**
     * Check whether the backend can load and run the requested AI model with the
     * given configuration.
     *
     * @param {string} task Model type
     * @param {string} modelId Model ID
     * @param {object} config Model configuration
     * @returns {boolean} Whether loading and execution are possible
     */
    supportsModel({task, modelId, config} = {}) {
        return false;
    }

    /**
     * Load an AI model. Since the models are very large, only the most recently
     * loaded model is kept in memory.
     *
     * @param {string} task Model type
     * @param {string} modelId Model ID
     * @param {string} dtype Data type
     * @param {string} device Execution environment
     * @param {object} config Model configuration
     */
    async loadModel({task, modelId, dtype, device, config} = {}) {
        let backends = await import("./index.js");

        for (let backend of backends.default) {
            await backend.unloadModel();
        }

        this.modelConfig = config;
    }

    /**
     * Unload the current AI model and release all held resources.
     */
    async unloadModel() {
        throw new Error(i18n.text.backend?.base?.notImplemented);
    }

    /**
     * Get the system prompt for the currently loaded model, if the model uses the
     * text generation or text to text pipeline. Returns either the system prompt
     * from the model configuration of an empty string. Returns an empty string for
     * all other pipelines, as they don't use a system prompt.
     *
     * @returns {string} System prompt for the current model
     */
    getSystemPrompt() {
        return this.modelConfig?.systemPrompt || "";
    }

    /**
     * AI inference: normalized word embeddings for cosine similarity
     *
     * @param {string} input Input text
     * @returns {Promise<Array>} Numeric embeddings
     */
    async runEmbeddingPipeline(input) {
        throw new Error(i18n.text.backend?.base?.notImplemented);
    }

    /**
     * AI inference: answer a question about text
     *
     * @param {string} question Question
     * @param {string} context Text context
     * @param {number} timeoutSeconds Timeout in seconds
     * @returns {Promise<object>} Answer: `{text: "", stopReason: STOP_REASON.xxx}`
     */
    async runQuestionAnsweringPipeline({question, context, timeoutSeconds} = {}) {
        throw new Error(i18n.text.backend?.base?.notImplemented);
    }

    /**
     * AI inference: summarize text
     *
     * @param {string} input Input text
     * @param {number} maxNewTokens Maximum number of tokens
     * @param {number} timeoutSeconds Timeout in seconds
     * @returns {Promise<object>} Answer: `{text: "", stopReason: STOP_REASON.xxx}`
     */
    async runSummaryPipeline({input, maxNewTokens, timeoutSeconds} = {}) {
        throw new Error(i18n.text.backend?.base?.notImplemented);
    }

    /**
     * AI inference: translate text
     *
     * @param {string} input Input text
     * @param {sourceLanguage} input Source language
     * @param {targetLanguage} input Target language
     * @param {number} timeoutSeconds Timeout in seconds
     * @returns {Promise<object>} Answer: `{text: "", stopReason: STOP_REASON.xxx}`
     */
    async runTranslationPipeline({input, sourceLanguage, targetLanguage, timeoutSeconds} = {}) {
        throw new Error(i18n.text.backend?.base?.notImplemented);
    }

    /**
     * AI inference: text generation / chat
     *
     * The two callback functions can be used for real-time UI updates. They are
     * called with an array of the most recently generated tokens or a string
     * containing the most recently generated text fragment.
     *
     * @param {string} question Question
     * @param {string} context Text context
     * @param {Function} tokenCallback Streaming callback: generated tokens
     * @param {Function} textCallback Streaming callback: generated text
     * @param {number} maxLength Maximum response length
     * @param {boolean} doSample Use sampling
     * @param {number} temperature Temperature
     * @param {number} repetitionPenalty Penalty for verbatim repetitions
     * @param {number} maxNewTokens Maximum number of tokens to generate
     * @param {number} timeoutSeconds Timeout in seconds
     * @returns {Promise<object>} Answer: `{text: "", stopReason: STOP_REASON.xxx}`
     */
    async runTextGenerationPipeline({question, context, tokenCallback, textCallback,
                                     maxLength, doSample, temperature, repetitionPenalty,
                                     maxNewTokens, timeoutSeconds,
                                    } = {}) {
        throw new Error(i18n.text.backend?.base?.notImplemented);
    }

    /**
     * Stop the current text generation.
     *
     * @param {string} reason Reason for stopping the generation (see `STOP_REASON` constants)
     */
    stopTextGeneration(reason = STOP_REASON.MANUAL) {
        throw new Error(i18n.text.backend?.base?.notImplemented);
    }
}
