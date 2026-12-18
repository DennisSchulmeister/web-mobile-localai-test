/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import modelState       from "../../../state/ModelState.svelte";
import StopWatchState   from "../../../state/StopWatchState.svelte.js";
import textPageState    from "../../../state/TextPageState.svelte.js";
import i18n             from "../../../state/i18n.svelte.js";

import {formatDuration} from "../../../utils/formatter.js";
import eventEmitter     from "../../../utils/EventEmitter.js";
import {STOP_REASON}    from "../../../backends/base.js";

const defaults = {
    targetLanguage: "",
    timeoutSeconds: 60,
};

/**
 * Persistent state for the "Translate" page so it is not lost during navigation.
 */
class TranslationPageState {
    working         = $state(false);
    disabled        = $derived(this.working || modelState.loadedModel.status !== "ready" || modelState.loadedModel.task !== "translation")
    errorMessage    = $state("");
    stopWatchState  = new StopWatchState();
    
    pageVisible     = $state(false);
    sourceLanguage  = $derived(textPageState.currentPage.language);
    targetLanguage  = $state(defaults.targetLanguage);
    timeoutSeconds  = $state(defaults.timeoutSeconds);
    result          = $derived(textPageState.currentPage.file ? {} : {});

    /**
     * Register event listener.
     */
    constructor() {
        eventEmitter.addListener("testStep", this.onTestStep.bind(this));
    }

    /**
     * Translate text.
     */
    async execute() {
        let errors = [];

        try {
            if (this.disabled) return;
    
            this.stopWatchState.start(i18n.text.textPage?.translation?.answer, "bi-pen");

            this.working      = true;
            this.result       = {};
            this.errorMessage = "";

            // Briefly yield so the loading state can appear in the UI.
            await new Promise(resolve => window.setTimeout(resolve, 500));

            this.result = await modelState.loadedModel.backend.runTranslationPipeline({
                input:          textPageState.currentPage.simplified,
                sourceLanguage: this.sourceLanguage,
                targetLanguage: this.targetLanguage,
                timeoutSeconds: this.timeoutSeconds,
            });

            this.stopWatchState.stop();
            this.working = false;
        } catch (error) {
            console.error(error);
            
            this.errorMessage = error.message || error.toString();
            this.working      = false;

            this.stopWatchState.stop();
            errors.push(error);
        }

        // Log run pipeline event
        await eventEmitter.emit("testEvent", {
            event:  "run_pipeline",
            errors: errors,
            data: {
                page_file:       textPageState.currentPage.file,
                model:           modelState.loadedModel.event?.id || 0,
                context:         textPageState.currentPage.simplified,
                source_language: this.sourceLanguage,
                target_language: this.targetLanguage,
                timeout:         this.timeoutSeconds,
                result:          this.result.text,
                runtime:         formatDuration(this.stopWatchState.measurements[0].runtime),
                stop_reason:     this.result.stopReason || STOP_REASON.FINISHED,
            },
        });
    }

    /**
     * Execute "Run Pipeline" test steps.
     */
    async onTestStep(eventName, eventData) {
        if (!this.pageVisible) return;
        
        switch (eventData.step_type) {
            case "RUN_PIPELINE":
                this.targetLanguage = eventData.target_language || defaults.targetLanguage;
                this.timeoutSeconds = eventData.timeout         || defaults.timeoutSeconds;

                await this.execute();
                break;
        }
    }
}

export default new TranslationPageState();
