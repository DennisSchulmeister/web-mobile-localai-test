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
    maxNewTokens:   100,
    timeoutSeconds: 60,
};

/**
 * Persistent state for the "Summarize" page so it is not lost during navigation.
 */
class SummaryPageState {
    working         = $state(false);
    disabled        = $derived(this.working || modelState.loadedModel.status !== "ready" || modelState.loadedModel.task !== "summarization")
    errorMessage    = $state("");
    stopWatchState  = new StopWatchState();

    pageVisible     = $state(false);
    result          = $derived(textPageState.currentPage.file ? {} : {});
    maxNewTokens    = $derived(defaults.maxNewTokens);
    timeoutSeconds  = $state(defaults.timeoutSeconds);

    /**
     * Register event listener.
     */
    constructor() {
        eventEmitter.addListener("testStep", this.onTestStep.bind(this));
    }

    /**
     * Summarize text.
     */
    async execute() {
        let errors = [];

        try {
            if (this.disabled) return;
    
            this.stopWatchState.start(i18n.text.textPage?.summary?.answer, "bi-pen");

            this.working      = true;
            this.result       = {};
            this.errorMessage = "";

            // Briefly yield so the loading state can appear in the UI.
            await new Promise(resolve => window.setTimeout(resolve, 500));

            this.result = await modelState.loadedModel.backend.runSummaryPipeline({
                input:          textPageState.currentPage.simplified,
                maxNewTokens:   this.maxNewTokens,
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
                page_file:   textPageState.currentPage.file,
                model:       modelState.loadedModel.event?.id || 0,
                context:     textPageState.currentPage.simplified,
                max_tokens:  this.maxNewTokens,
                timeout:     this.timeoutSeconds,
                result:      this.result.text || "",
                runtime:     formatDuration(this.stopWatchState.measurements[0].runtime),
                stop_reason: this.result.stopReason || STOP_REASON.FINISHED,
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
                this.maxNewTokens   = eventData.max_tokens || defaults.maxNewTokens;
                this.timeoutSeconds = eventData.timeout    || defaults.timeoutSeconds;

                await this.execute();
                break;
        }
    }
}

export default new SummaryPageState();
