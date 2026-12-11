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
 * Persistent state for the "Question Answering" page so it is not lost during navigation.
 */
class QuestionAnsweringPageState {
    working         = $state(false);
    disabled        = $derived(this.working || modelState.loadedModel.status !== "ready" || modelState.loadedModel.task !== "question-answering")
    errorMessage    = $state("");
    stopWatchState  = new StopWatchState();

    timeoutSeconds  = $state(60);
    question        = $state("");
    result          = $derived(textPageState.currentPage.file ? {} : {});

    /**
     * Answer the entered question.
     */
    async execute() {
        let errors = [];

        try {
            if (!this.question) return;
            if (this.disabled) return;
    
            this.stopWatchState.start(i18n.text.textPage?.qa?.answer, "bi-pen");

            this.working      = true;
            this.result       = {};
            this.errorMessage = "";

            // Briefly yield so the loading state can appear in the UI.
            await new Promise(resolve => window.setTimeout(resolve, 500));

            let question = this.question.trim();
            let context  = textPageState.currentPage.simplified;

            this.result = await modelState.loadedModel.backend.runQuestionAnsweringPipeline({
                question:       question,
                context:        context,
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
                query:       this.question,
                context:     textPageState.currentPage.simplified,
                result:      this.result.text,
                runtime:     formatDuration(this.stopWatchState.measurements[0].runtime),
                stop_reason: this.result.stopReason,
            },
        });
    }
}

export default new QuestionAnsweringPageState();
