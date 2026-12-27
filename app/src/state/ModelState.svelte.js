/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import backends         from "../backends/index.js";
import {STEP_STATUS}    from "./TestRunState.svelte.js";
import eventEmitter     from "../utils/EventEmitter.js";
import {formatDuration} from "../utils/formatter.js";
import i18n             from "./i18n.svelte.js";

/**
 * Configured AI models.
 */
class ModelState {
    /**
     * Contents of the configuration file `static/config.js`.
     */
    config = $state({});

    /**
     * Configuration of all available models.
     */
    models = $state({});

    /**
     * Available backend instances.
     */
    backends = $state([]);

    /**
     * Metadata of the currently loaded model
     */
    loadedModel = $state({
        task:    "",            // First parameter for `transformers.pipeline()`
        modelId: "",            // Model ID
        dtype:   "",            // Data type
        device:  "",            // Execution environment
        status:  "not-loaded",  // "not-loaded", "loading", "ready", "error"
        message: "",            // Error message when status is "error"
        config:  {},            // JSON configuration from the `models.json` file
        backend: null,          // Inference backend with methods for using the model
        event:   null,          // Recorded Load Model event
    });

    /**
     * Register event listener.
     */
    constructor() {
        eventEmitter.addListener("testEventSaved", this.onTestEventSaved.bind(this));
        eventEmitter.addListener("testStep", this.onTestStep.bind(this));
    }

    /**
     * Read the `models/index.json` file containing the configured AI models.
     */
    async reloadModelConfiguration() {
        this.config = await(await fetch("config.json")).json();
        this.models = await (await fetch(this.config.models.config)).json();

        this.backends = [];

        for (let backend of backends) {
            if (!backend.isSupported) continue;
            await backend.setConfig({config: this.config, models: this.models});

            this.backends.push(backend);
        }
    }

    /**
     * See `/app/bin/utils.js → embeddingPaths()`
     *
     * Get directory paths for the text embeddings of all pages for a specific
     * AI model. Returns an object with the `dir`, `keywords`, and `sentences`
     * attributes. `dir` is the directory; the others are files within it.
     *
     * @param {string} modelId AI model ID
     * @param {string} dtype AI model data type (e.g. fp32, int8)
     * @returns {object} Directory paths
     */
    embeddingsPaths(modelId, dtype) {
        let dir = `${this.config.data.embeddingsDir}/${modelId}/${dtype}`;

        return {
            dir:       dir,
            keywords:  `${dir}/keywords.json`,
            sentences: `${dir}/sentences.json`,
        };
    }

    /**
     * Load an AI model. Since models are very large, only the most recently
     * loaded model is kept in memory. The model is stored in the `model`
     * attribute, and `loadedModel` is updated with the corresponding metadata.
     *
     * Use the high-level pipeline API from transformers.js here because it
     * encapsulates the typical processing steps for each model type. If this
     * is insufficient for certain models, branch here by model type into a
     * new method that uses the low-level Model/Tokenizer/… classes that
     * transformers.js uses internally.
     *
     * @param {string} task Model type
     * @param {string} modelId Model ID
     * @param {string} backendId Backend ID
     * @param {string} dtype Data type
     * @param {string} device Execution environment
     */
    async loadModel({task, modelId, backendId, dtype, device} = {}) {
        let errors   = [];
        let loadtime = new Date();

        this.loadedModel.event = null;

        await eventEmitter.emit("testEvent", {
            event:  "load_model",
            data: {
                status:    STEP_STATUS.RUNNING,
                pipeline:  task,
                engine_id: backendId,
                model_id:  modelId,
                dtype:     dtype,
                device:    device,
            },
        });

        try {
            if (modelId) {
                this.loadedModel.status  = "loading";
                this.loadedModel.message = "";
                this.loadedModel.config  = this.models[task].find(e => e.modelId === modelId);
                this.loadedModel.backend = this.backends.find(e => e.id === backendId);

                if (!this.loadedModel.backend) {
                    throw new Error(`Kein Backend für Device ${device} vorhanden!`);
                }

                await this.loadedModel.backend.loadModel({task, modelId, dtype, device, config: this.loadedModel.config});

                this.loadedModel.task    = task;
                this.loadedModel.modelId = modelId;
                this.loadedModel.dtype   = dtype;
                this.loadedModel.device  = device;
                this.loadedModel.status  = "ready";
            }
        } catch (error) {
            console.error();

            this.loadedModel.status  = "error";
            this.loadedModel.message = error.message || error.toString();

            errors.push(error);
        }

        loadtime = new Date() - loadtime;

        await eventEmitter.emit("testEvent", {
            event:  "load_model",
            id:     this.loadedModel.event.id || null,
            errors: errors,
            data: {
                pipeline:  task,
                engine_id: this.loadedModel.backend.id,
                model_id:  modelId,
                dtype:     dtype,
                device:    device,
                loadtime:  formatDuration(loadtime),
            },
        });
    }

    /**
     * Unload the current AI model and release all held resources.
     */
    async unloadModel() {
        if (!this.loadedModel.backend) return;

        this.loadedModel.status  = "unloading";

        await this.loadedModel.backend.unloadModel();

        this.loadedModel.task    = "";
        this.loadedModel.modelId = "";
        this.loadedModel.dtype   = "";
        this.loadedModel.device  = "";
        this.loadedModel.status  = "not-loaded";
        this.loadedModel.message = "";
        this.loadedModel.config  = {};
        this.loadedModel.backend = null;
        this.loadedModel.event   = null;

        await eventEmitter.emit("testEvent", {event: "unload_model"});
    }

    /**
     * Remember saved "Load Model" event to use it's ID for linking follow-up
     * events like "Chat Message" to the loaded model.
     */
    onTestEventSaved(eventName, eventData) {
        if (eventData.event !== "load_model") return;
        this.loadedModel.event = eventData.data;
    }

    /**
     * Execute "Load Model" and "Unload Model" test steps.
     */
    async onTestStep(eventName, eventData) {
        switch (eventData.step_type) {
            case "LOAD_MODEL": {
                try {
                    // Check, if model can be loaded
                    let backend = this.backends.find(e => e.id === eventData.engine_id);

                    if (!backend) {
                        throw new Error(
                            i18n.text?.modelSelector?.error?.backendNotFound
                                .replace("$BACKEND$", eventData.engine_id)
                        );
                    }

                    let device = (await backend.devices).find(e => e.device === eventData.device);

                    if (!device) {
                        throw new Error(
                            i18n.text?.modelSelector?.error?.deviceNotFound
                                .replace("$BACKEND$", eventData.engine_id)
                                .replace("$DEVICE$", eventData.device)
                        );
                    }

                    let config = this.models[eventData.pipeline]?.find(e => e.modelId === eventData.model_id);
                    if (!config) throw new Error(i18n.text?.modelSelector?.error?.modelNotFound);

                    if (!backend.supportsModel({task: eventData.pipeline, modelId: eventData.model_id, config: config})) {
                        throw new Error(i18n.text?.modelSelector?.error?.modelNotSupported);
                    }
                } catch (error) {
                    await eventEmitter.emit("testEvent", {
                        event:  "load_model",
                        errors: [error],
                        data: {
                            pipeline:  eventData.pipeline  || "--",
                            engine_id: eventData.engine_id || "--",
                            model_id:  eventData.model_id  || "--",
                            dtype:     eventData.dtype     || "--",
                            device:    eventData.device    || "--",
                            loadtime:  formatDuration(0),
                        },
                    });

                    await this.unloadModel();
                    return;
                }

                // Open model loader UI and load model
                await eventEmitter.emit("openModelLoader", {
                    task:      eventData.pipeline,
                    backendId: eventData.engine_id,
                    modelId:   eventData.model_id,
                    dtype:     eventData.dtype,
                    device:    eventData.device,
                });

                await this.loadModel({
                    task:      eventData.pipeline,
                    backendId: eventData.engine_id,
                    modelId:   eventData.model_id,
                    dtype:     eventData.dtype,
                    device:    eventData.device,
                });

                await eventEmitter.emit("closeModelLoader");
                break;
            }
            case "UNLOAD_MODEL": {
                await eventEmitter.emit("openModelLoader");
                await this.unloadModel();
                await eventEmitter.emit("closeModelLoader");
                break;
            }
        }
    }
}

export default new ModelState();
