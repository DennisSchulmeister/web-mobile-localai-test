/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import i18n                     from "../../../state/i18n.svelte.js";
import modelState               from "../../../state/ModelState.svelte";
import StopWatchState           from "../../../state/StopWatchState.svelte.js";
import testRunState             from "../../../state/TestRunState.svelte.js";
import {STEP_STATUS}            from "../../../state/TestRunState.svelte.js";
import TextGenerationStatsState from "../../../state/TextGenerationStatsState.svelte.js";
import textPageState            from "../../../state/TextPageState.svelte.js";

import {randomId}               from "../../../utils/id.js";
import {formatDuration}         from "../../../utils/formatter.js";
import eventEmitter             from "../../../utils/EventEmitter.js";
import {STOP_REASON}            from "../../../backends/BaseBackend.js";

const defaults = {
    question:          "",
    maxNewTokens:      500,
    temperature:       0.3,
    repetitionPenalty: 1.1,
    doSample:          true,
    timeoutSeconds:    60,
};

/**
 * Persistent state for the chat so it is not lost during navigation.
 */
class ChatPageState {
    TASKS             = ["text-generation", "text2text-generation"];
    working           = $state(false);
    disabled          = $derived(this.working || modelState.loadedModel.status !== "ready" || !this.TASKS.includes(modelState.loadedModel.task))
    question          = $state(defaults.question);
    maxNewTokens      = $state(defaults.maxNewTokens);
    temperature       = $state(defaults.temperature);
    repetitionPenalty = $state(defaults.repetitionPenalty);
    doSample          = $state(defaults.doSample);
    timeoutSeconds    = $state(defaults.timeoutSeconds);

    /**
     * Required to make the arrays reactive. `$derived(... [])` does not return
     * reactive arrays.
     */
    #messagesCallback = () => {
        modelState.loadedModel.modelId;

        let messages = $state([]);
        return messages;
    };

    #errorCallback = () => {
        modelState.loadedModel.modelId;

        let error = $state({message: ""});
        return error;
    }

    textPage                  = $state(false);

    #messagesHome             = $derived.by(this.#messagesCallback);
    #messagesTextPage         = $derived.by(() => {textPageState.currentPage.file; return this.#messagesCallback()});
    messages                  = $derived(this.textPage ? this.#messagesTextPage : this.#messagesHome);

    #errorHome                = $derived.by(this.#errorCallback);
    #errorTextPage            = $derived.by(() => {textPageState.currentPage.file; return this.#errorCallback()});
    error                     = $derived(this.textPage ? this.#errorTextPage : this.#errorHome);

    #startChatEventIdHome     = $state(0);
    #startChatEventIdTextPage = $derived.by(() => {textPageState.currentPage.file; return 0});
    #startChatEventId         = $derived(this.textPage ? this.#startChatEventIdTextPage : this.#startChatEventIdHome);
    #chatMessageEventId       = $state(0);

    #testStepId               = 0;

    /**
     * Register event listeners.
     */
    constructor() {
        eventEmitter.addListener("testEventSaved", this.onTestEventSaved.bind(this));
        eventEmitter.addListener("testStep", this.onTestStep.bind(this));
        eventEmitter.addListener("testAbort", this.onTestAbort.bind(this));
    }

    /**
     * Generate text for the current task.
     */
    async execute() {
        let question = this.question.trim();
        let context  = this.textPage ? textPageState.currentPage.content : "";
        let errors   = [];
        let response;

        try {
            if (this.disabled) return;
            if (testRunState.recording && !this.#startChatEventId) await this.reset();

            this.working       = true;
            this.error.message = "";

            await eventEmitter.emit("testEvent", {
                event:  "chat_message",
                data: {
                    status:            STEP_STATUS.RUNNING,
                    test_step:         this.#testStepId || null,
                    chat:              this.#startChatEventId || null,
                    model:             modelState.loadedModel.event?.id || null,
                    user_message:      question,
                    system_prompt:     modelState.loadedModel.backend.getSystemPrompt(),
                    context:           context,
                    temperature:       this.temperature,
                    no_repetition:     this.repetitionPenalty,
                    sampling:          this.doSample,
                    max_tokens:        this.maxNewTokens,
                    timeout:           this.timeoutSeconds,
                    stop_reason:       STOP_REASON.FINISHED,
                },
            });

            // Briefly yield so the loading state can appear in the UI.
            await new Promise(resolve => window.setTimeout(resolve, 500));

            this.messages.push({
                id:         randomId(),
                role:       "user",
                content:    question,
                stopWatch:  null,
                stats:      null,
                stopReason: "",
            });

            this.messages.push({
                id:         randomId(),
                role:       "assistant",
                content:    "",
                stopWatch:  new StopWatchState().start(i18n.text.chatPage?.answer, "bi-pen"),
                stats:      new TextGenerationStatsState().start(),
                stopReason: "",
            });

            response = this.messages.at(-1);

            let result = await modelState.loadedModel.backend.runTextGenerationPipeline({
                question:           question,
                context:            context,
                maxNewTokens:       this.maxNewTokens,
                doSample:           this.doSample,
                repetition_penalty: this.repetitionPenalty,
                timeoutSeconds:     this.timeoutSeconds,
                tokenCallback:      (tokens) => response.stats.update(tokens.length, true),
                textCallback:       (text)   => response.content += text,
            });

            response.content    = result.text;
            response.stopReason = result.stopReason;

            response.stopWatch.stop();
            response.stats.stop();

            this.working  = false;
            this.question = "";
        } catch (error) {
            console.error(error);

            this.error.message = error.message || error.toString();
            this.working       = false;

            if (response) {
                response.stopWatch.stop();
                response.stats.stop();
            }

            errors.push(error);
        }

        // Log chat message event
        let measurements = {
            firstToken:      "",
            runtime:         formatDuration(response.stopWatch?.measurements?.[0]?.runtime || 0.0),
            numberTokens:    0,
            tokensPerSecond: 0.0,
            timeFrames:      [],
        }

        for (let value of response?.stats?.values || []) {
            switch (value.name) {
                case i18n.text.textGenerationStats?.numberTokens:
                    measurements.numberTokens = value.value;
                    break;
                case i18n.text.textGenerationStats?.firstToken:
                    measurements.firstToken = formatDuration(value.value);
                    break;
                case i18n.text.textGenerationStats?.tokensPerSecond:
                    measurements.tokensPerSecond = value.value;
                    break;
            }
        }

        for (let timeFrame of response?.stats?.timeFrames || []) {
            measurements.timeFrames.push({
                start_time:             timeFrame.startTime,
                window_size:            timeFrame.windowSize,
                tokens:                 timeFrame.numberTokens,
                tokens_per_second:      timeFrame.tokensPerSec,
                running_tokens:         timeFrame.runningNumberTokens,
                running_tokens_per_sec: timeFrame.runningTokensPerSec,
            });
        }

        await eventEmitter.emit("testEvent", {
            event:  "chat_message",
            id:     this.#chatMessageEventId || 0,
            errors: errors,
            data: {
                test_step:         this.#testStepId || null,
                chat:              this.#startChatEventId || null,
                model:             modelState.loadedModel.event?.id || null,
                user_message:      question,
                system_prompt:     modelState.loadedModel.backend.getSystemPrompt(),
                context:           context,
                temperature:       this.temperature,
                no_repetition:     this.repetitionPenalty,
                sampling:          this.doSample,
                max_tokens:        this.maxNewTokens,
                timeout:           this.timeoutSeconds,
                assistant_message: response?.content || "",
                first_token:       measurements.firstToken,
                runtime:           measurements.runtime,
                tokens:            measurements.numberTokens,
                tokens_per_second: measurements.tokensPerSecond,
                time_frames:       measurements.timeFrames,
                stop_reason:       response?.stopReason || STOP_REASON.ERROR,
            },
        });
    }

    /**
     * Stop the current generation.
     */
    async stop() {
        try {
            await modelState.loadedModel.backend.stopTextGeneration();
        } catch (error) {
            this.error.message = error.message || error.toString();
            throw error;
        }
    }

    /**
     * Reset the messages.
     */
    async reset() {
        this.messages.splice(0);
        this.error.message = "";

        // Log start chat event
        return eventEmitter.emit("testEvent", {
            event: "start_chat",
            errors: [],
            data:   {page_file: this.textPage ? textPageState.currentPage?.file : ""},
        })
    }

    /**
     * Remember event Id when a "Start Chat" event was saved.
     *
     * @param {string} eventName Event name
     * @param {object} eventData Saved test event data
     */
    onTestEventSaved(eventName, eventData) {
        switch (eventData.event) {
            case "start_chat": {
                this.#startChatEventIdTextPage = 0;
                this.#startChatEventIdHome     = 0;

                if (eventData.data.page_file) {
                    this.#startChatEventIdTextPage = eventData?.data.id || 0;
                } else {
                    this.#startChatEventIdHome = eventData?.data.id || 0;
                }

                break;
            }
            case "chat_message": {
                this.#chatMessageEventId = eventData?.data.id || 0;
                break;
            }
        }
    }

    /**
     * Execute "Start Chat" and "Chat Message" test steps.
     */
    async onTestStep(eventName, eventData) {
        switch (eventData.step_type) {
            case "START_CHAT":
                await this.reset();
                break;
            case "CHAT_MESSAGE":
                this.question          = eventData.user_message  || defaults.question;
                this.temperature       = eventData.temperature   || defaults.temperature;
                this.repetitionPenalty = eventData.no_repetition || defaults.repetitionPenalty;
                this.doSample          = eventData.sampling      || defaults.doSample;
                this.maxNewTokens      = eventData.max_tokens    || defaults.maxNewTokens;
                this.timeoutSeconds    = eventData.timeout       || defaults.timeoutSeconds;
                this.#testStepId       = eventData.test_step;

                await this.execute();

                this.#testStepId = 0;
                break;
        }
    }

    /**
     * Cancel running chat completion when a test plan is aborted.
     */
    async onTestAbort() {
        await this.stop();
    }
}

export default new ChatPageState();
