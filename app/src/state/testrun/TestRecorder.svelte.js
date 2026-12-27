/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {STEP_STATUS}         from "./const.js";
import eventEmitter          from "../../utils/EventEmitter.js";
import {getLocalStorageItem} from "../../utils/LocalStorage.js";
import {setLocalStorageItem} from "../../utils/LocalStorage.js";

/**
 * Test logger class that monitors relevant actions in the app and sends API
 * calls to the server for logging. To this end, when test recording is enabled,
 * this class listens for the `testEvent`, that is raised in different places.
 */
export default class TestRecorder {
    /**
     * Test run state instance.
     */
    #testRunState = null;

    /**
     * API client.
     */
    #testClient = null;

    /**
     * ID of the current test run.
     */
    #testRunId = $state(parseInt(getLocalStorageItem("TestRecorder.testRunId", "0")));

    /**
     * Register event listener.
     */
    constructor(testRunState, testClient) {
        this.#testRunState = testRunState;
        this.#testClient   = testClient;

        eventEmitter.addListener("testEvent", this.onTestEvent.bind(this));

        $effect.root(() => {
            $effect(() => {
                setLocalStorageItem("TestRecorder.testRunId", this.#testRunId);
            });
        });
    }

    /**
     * Abort still running test plan (if any) and reset internal state.
     */
    async endTestSession() {
        this.#testRunId = 0;
    }

    /**
     * Record a test event as it occurs in the application. Does nothing, if recording
     * is not active. The test event must receive a data object with the following shape:
     *
     * ```js
     * {
     *     event:  "start_test_run",            // Name of the test event (test step)
     *     data:   {...},                       // Data fields expected by the server
     *     errors: [],                          // Error objects caught during the test step
     * }
     * ```
     *
     * The test run id and status will automatically be inserted into the event data.
     * All other fields expected by the server must be given in the event data.
     *
     * Note again that this method catches a generic event that transports information
     * about a test event, which is a testing action performed in the app.
     *
     * @param {string} eventName Event name (unused)
     * @param {object} dataData Event data
     */
    async onTestEvent(eventName, eventData) {
        if (!this.#testRunState.recording) return;

        if (eventData.event === "start_test_run") {
            let testRun = await this.#testClient.saveTestRun(eventData.data);
            this.#testRunId = testRun.id;
        }

        if (!this.#testRunId) return;
        let event;

        if (eventData.id) {
            event = await this.#testClient.updateEvent(eventData.event, eventData.id, {
                testrun: this.#testRunId,
                status:  (eventData.errors?.length > 0) ? STEP_STATUS.ERROR : STEP_STATUS.SUCCESS,
                ...(eventData.data || {}),
            });
        } else {
            event = await this.#testClient.saveEvent(eventData.event, {
                testrun: this.#testRunId,
                status:  (eventData.errors?.length > 0) ? STEP_STATUS.ERROR : STEP_STATUS.SUCCESS,
                ...(eventData.data || {}),
            });
        }

        let savedErrors = [];

        for (let error of eventData.errors || []) {
            savedErrors.push(await this.#testClient.saveEventException(event.id, error));
        }

        return eventEmitter.emit("testEventSaved", {
            event:  eventData.event,
            data:   event,
            errors: savedErrors,
        });
    }
}
