/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import TransformersBaseBackend from "./TransformersBaseBackend.js";
import i18n                    from "../../state/i18n.svelte.js";
import {snapshot}              from "../../utils/state.svelte.js";

/**
 * Transformer.js (ONNX) backend running in a separate web worker thread.
 */
export default class TransformersWorkerBackend extends TransformersBaseBackend {
    #worker          = null;
    #transformersEnv = {};
    #callbacks       = new Map();

    /**
     * Terminate current worker instance, if existing, to release all memory and resources.
     * Then start a new worker instance afresh, that can be used to load and run models.
     */
    async #restartWorker() {
        if (this.#worker) {
            this.#worker.terminate();
        }

        this.#worker = new Worker("_bundle/worker/transformers.js", {type: "module"});
        this.#worker.addEventListener("message", this.#onWorkerMessage.bind(this));
        this.#worker.addEventListener("messageerror", this.#onWorkerMessageError.bind(this));
        this.#worker.addEventListener("error", this.#onWorkerError.bind(this));

        return this.#postMessage({
            name: "setTransformersEnvironment",
            data: this.#transformersEnv,
        });
    }

    /**
     * Post message to the worker instance.  Messages must be objects with two properties:
     *
     * ```js
     * {
     *     id:   "...",     // Correlation Id for callbacks (optional)
     *     name: "...",     // Message name
     *     data: null,      // Message data (optional)
     * }
     * ```
     *
     * The worker will confirm each message with a response message of the same format. The message
     * name will be the same and the data will be the return value of the called method. This method
     * can be awaited the receive the response quasi-synchronously.
     *
     * @param {object} message Request message (transferred!)
     * @return {Promise<object>} Response message
     * @throws Deserialized error received from worker thread
     */
    async #postMessage(message) {
        if (!this.#worker) await this.#restartWorker();
        if (!message.id) message.id = crypto.randomUUID();

        this.#worker.postMessage(snapshot(message));

        let response = await new Promise((resolve, reject) => {
            let callbacks = this.#callbacks.get(message.id) || {};
            callbacks.resolve = resolve;
            callbacks.reject  = reject;

            this.#callbacks.set(message.id, callbacks);
        });

        this.#callbacks.delete(message.id);
        return response;
    }

    /**
     * Handle received messages from worker. Usually a message will be sent in response to a request
     * message. But the text generation pipeline also sends message to call the text and token callbacks.
     * Each message has the following shape:
     *
     * * ```js
     * {
     *     name:  "...",    // Message name
     *     data:  null,     // Message data (optional)
     *     error: null,     // Exception (optional)
     * }
     * ```
     *
     * Response messages will have the same name as the request message. The messages to call the two
     * callbacks are named `textCallback` and `tokenCallback`.
     *
     * @param {Object} event Message event
     */
    #onWorkerMessage(event) {
        let callbacks = this.#callbacks.get(event.data.id);

        if (!callbacks) {
            throw new Error(i18n.text?.backend?.transformers?.worker?.callbacksMissing, event);
        }

        if (event.data.error) {
            callbacks.reject(event.data.error);
        } else if (event.data.name === "textCallback") {
            callbacks.text?.(event.data.data);
        } else if (event.data.name === "tokenCallback") {
            callbacks.token?.(event.data.data);
        } else {
            callbacks.resolve(event.data.data);
        }
    }

    /**
     * Reject all pending promises due to a general error in the worker thread.
     * @param {Error} error Error object
     */
    #rejectPending(error) {
        for (let callbacks of this.#callbacks.values()) {
            callbacks.reject(error);
        }

        this.#callbacks.clear();
    }

    /**
     * Handle general error in the worker thread.,
     * @param {Object} event Event object
     */
    #onWorkerError(event) {
        let error = event.error || new Error(event.message || i18n.text?.backend?.transformers?.worker?.generalError);
        console.error(error, event);
        this.#rejectPending(error);
    }

    /**
     * Handle deserialization error during message exchange with the worker thread.
     * @param {Object} event Event object
     */
    #onWorkerMessageError(event) {
        let error = new Error(i18n.text?.backend?.transformers?.worker?.messageError);
        console.error(error, event);
        this.#rejectPending(error);
    }

    get id() {
        return "transformers.js-worker";
    }

    get name() {
        return i18n.text.backend?.transformers?.name?.worker;
    }

    get isSupported() {
        return window.Worker ? true : false;
    }

    get devices() {
        return this.#postMessage({
            name: "getDevices",
        });
    }

    async getInformation() {
        return this.#postMessage({
            name: "getInformation",
        });
    }

    async _setTransformersEnvironment(transformersEnv) {
        this.#transformersEnv = transformersEnv;

        return this.#postMessage({
            name: "setTransformersEnvironment",
            data: transformersEnv,
        });
    }

    async _loadModel({task, modelId, dtype, device, sessionOptions} = {}) {
        return this.#postMessage({
            name: "loadModel",
            data: {task, modelId, dtype, device, sessionOptions},
        });
    }

    async _unloadModel() {
        await this.#postMessage({name: "unloadModel"});
        await this.#restartWorker();
    }

    async _runEmbeddingPipeline(input) {
        return this.#postMessage({
            name: "runEmbeddingPipeline",
            data: input,
        });
    }

    async _runQuestionAnsweringPipeline({question, context} = {}) {
        return this.#postMessage({
            name: "runQuestionAnsweringPipeline",
            data: {question, context},
        });
    }

    async _runSummaryPipeline({input, maxNewTokens, doSample} = {}) {
        return this.#postMessage({
            name: "runSummaryPipeline",
            data: {input, maxNewTokens, doSample},
        });
    }

    async _runTranslationPipeline({input, sourceLanguage, targetLanguage} = {}) {
        return this.#postMessage({
            name: "runTranslationPipeline",
            data: {input, sourceLanguage, targetLanguage},
        });
    }

    async _runTextGenerationPipeline({input, textCallback, tokenCallback,
                                      maxNewTokens, maxLength, doSample,
                                      temperature, repetitionPenalty,
                                      tokenizerArgs} = {}) {
        let id = crypto.randomUUID();

        this.#callbacks.set(id, {
            text:  textCallback,
            token: tokenCallback,
        });

        let response = this.#postMessage({
            id:   id,
            name: "runTextGenerationPipeline",
            data: {input, maxNewTokens, maxLength, doSample, temperature, repetitionPenalty, tokenizerArgs},
        });

        return response;
    }

    _stopTextGeneration() {
        return this.#postMessage({
            name: "stopTextGeneration",
        });
    }
}
