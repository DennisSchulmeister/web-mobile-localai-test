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

/**
 * Persistent state for the "Summarize" page so it is not lost during navigation.
 */
class SummaryPageState {
    working         = $state(false);
    disabled        = $derived(this.working || modelState.loadedModel.status !== "ready" || modelState.loadedModel.task !== "summarization")
    errorMessage    = $state("");
    stopWatchState  = new StopWatchState();

    answer          = $derived(textPageState.currentPage.file ? "" : "");
    minTokens       = $state(10);
    maxTokens       = $derived(textPageState.wordCount);
    maxNewTokens    = $derived(Math.round(this.maxTokens * 0.5));

    /**
     * Summarize text.
     */
    async execute() {
        let errors = [];

        try {
            if (this.disabled) return;
    
            this.stopWatchState.start(i18n.text.textPage?.summary?.answer, "bi-pen");

            this.working      = true;
            this.answer       = "";
            this.errorMessage = "";

            // Briefly yield so the loading state can appear in the UI.
            await new Promise(resolve => window.setTimeout(resolve, 500));

            this.answer = await modelState.loadedModel.backend.runSummaryPipeline({
                input:        textPageState.currentPage.simplified,
                maxNewTokens: this.maxNewTokens,
            });

            this.stopWatchState.stop();
            this.working = false;
        } catch (error) {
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
                page_file:  textPageState.currentPage.file,
                model:      modelState.loadedModel.event?.id || 0,
                context:    textPageState.currentPage.simplified,
                max_tokens: this.maxNewTokens,
                result:     this.answer,
                runtime:    formatDuration(this.stopWatchState.measurements[0].runtime),
            },
        });

        if (errors.length > 0) {
            throw errors[0];
        }
    }
}

export default new SummaryPageState();
