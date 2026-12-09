/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import backends                from "../backends/index.js";
import i18n                    from "../state/i18n.svelte.js";
import { getLocalStorageItem } from "../utils/local-storage.js";
import { setLocalStorageItem } from "../utils/local-storage.js";

/**
 * Communication with the Django server API to record test events.
 */
class TestRunAPI {
    /**
     * Access code used for recording test events. Can be bound to a UI widget
     * to display the currently used access code, but should not be changes by
     * the widget.
     */
    accessCode = $state(getLocalStorageItem("access_code"));

    /**
     * Recording enabled/disabled. No data will be sent to the server, when this
     * flag is set to `false`. To this end, the flag can be directly bound to a
     * UI widget. However, the widget should not be shown when the access code
     * is empty, as this flag will have to effect then.
     */
    recording = $state(getLocalStorageItem("recording") ? true : false);

    /**
     * URL prefix for the backend API.
     */
    #apiUrl = $state(getLocalStorageItem("apiUrl"));

    /**
     * ID of the current test run.
     */
    #testRunId = $state(parseInt(getLocalStorageItem("testRunId", "0")));

    /**
     * Persist state in the browser's local storage.
     */
    constructor() {
        $effect.root(() => {
            $effect(() => {
                setLocalStorageItem("access_code", this.accessCode);
                setLocalStorageItem("recording", this.recording ? "true" : "");
                setLocalStorageItem("apiUrl", this.#apiUrl);
                setLocalStorageItem("testRunId", this.#testRunId);
            });
        });
    }

    /**
     * Read-only flag to determine if event recording is enabled. For this to be
     * true, a valid access code must have been set and the recording flag must
     * be set to `true`.
     */
    get enabled() {
        return (this.accessCode ? true : false) && (this.recording ? true : false);
    }

    /**
     * Internal wrapper around the raw `fetch()`API. Makes sure that common options
     * and HTTP headers, e.g. for the access code, are set. The access code is taken
     * from `this.accessCode` but can be overridden with the `accessCode` parameter.
     * 
     * @param {string} method Request method
     * @param {string} url URL suffix, e.g. "testlogs/test_runs"
     * @param {any} body Request body data (optional, will be JSON serialized)
     * @param {string} accessCode Access code (optional)
     * @returns Response from the raw `fetch()` call
     */
    async #fetch(method, url, body, accessCode) {
        let options = {
            method:  method.toUpperCase(),
            headers: {},
        };

        if (body) {
            options.body = JSON.stringify(body);
            options.headers["content-type"] = "application/json";
            options.headers["accept"] = "application/json";
        }

        if (accessCode || this.accessCode) {
            options.headers["Authorization"] = `access-code ${accessCode || this.accessCode}`;
        }

        return fetch(`${this.#apiUrl}/api/${url}`, options);
    }

    /**
     * Test server connection and validity of the access code. This must be
     * called before all other methods. The access code will be remembered
     * internally to authenticate all subsequent webservice calls.
     * 
     * @param {string} accessCode Access Code
     * @throws On connection error or invalid access code
     */
    async connect(accessCode) {
        // Check access code exists and is valid (actually checked by the server)
        let urlFile = "api.url";
        
        if (["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)) {
            urlFile = "api-localhost.url";
        }

        this.#apiUrl = await (await fetch(urlFile)).text();
        let response = await this.#fetch("GET", "auth/access_codes/", null, accessCode);

        if (response.status !== 200) {
            throw new Error(i18n.text.api?.testRun?.invalidAccessCode);
        }

        await response.json();
        
        // Confirm connection
        this.accessCode = accessCode;
        this.recording  = true;
    }

    /**
     * Reset connection.
     */
    disconnect() {
        this.accessCode = "";
        this.recording  = false;
    }

    /**
     * Get the last saved start test run event for the current access code. This
     * can be used to pre-fill the device information for the next test run.
     * 
     * @returns Last test run or `null`
     */
    async getPreviousTestRun() {
        let response = await this.#fetch("GET", "testlogs/test_runs/last/");

        if (response.headers.get("content-type")?.includes("json")) {
            return await response.json();
        } else {
            return null;
        }
    }

    /**
     * Start a new test run for which the following events will be recorded.
     * The access code will be automatically inserted into the test run data.
     * 
     * @param {object} data Test run data
     * @returns Saved test run
     */
    async startTestRun(data) {
        if (!data) data = {};
        data.access_code = this.accessCode;

        let response = await this.#fetch("POST", "testlogs/test_runs/", data);

        if (response.status < 200 || response.status > 299) {
            throw new Error(`${i18n.text.api?.testRun?.saveFailed}`.replaceAll("$STATUS$", response.status.toString()));
        }

        let savedTestRun = await response.json();
        this.#testRunId = savedTestRun.id;

        await this.saveEvent("start_test_run", {status: "SUCCESS"});

        return savedTestRun;
    }

    /**
     * Save a new event. Has no effect if either `this.accessCode` is empty or
     * `this.recording` is `false`. `startTestRun()` must have been called before,
     * so that the test run ID is known.
     *
     * @param {string} event Event name in snake-case ("start_test_run", "stop_test_run", …)
     * @param {object} data Event data
     * @returns {object} Saved event data
     */
    async saveEvent(event, data) {
        if (!this.enabled) return;

        if (!data) data = {};
        data.testrun = this.#testRunId;

        let response = await this.#fetch("POST", `testlogs/${encodeURI(event)}_events/`, data);

        if (response.status < 200 || response.status > 299) {
            throw new Error(`${i18n.text.api?.testRun?.saveFailed}`.replaceAll("$STATUS$", response.status.toString()));
        }

        return await response.json();
    }

    /**
     * Attach a catched exception to a previously saved event. Like `saveEvent()` has
     * no effect, when no access code is given or recording is disabled.
     * 
     * @param {number} eventId Event ID
     * @param {Error} error Catch error object
     * @returns {object} Saved exception data
     */
    async saveEventException(eventId, error) {
        if (!this.enabled) return;

        let response = await this.#fetch("POST", "testlogs/event_exceptions/", {
            event:   eventId,
            name:    error.name,
            message: error.message,
            stack:   error.stack,
        });

        if (response.status < 200 || response.status > 299) {
            throw new Error(`${i18n.text.api?.testRun?.saveFailed}`.replaceAll("$STATUS$", response.status.toString()));
        }

        return await response.json();
    }

    /**
     * Get all test plans available for automated tests. This includes all test plans that
     * can be directly started (where the `protected` flag is not set) and that target none
     * or at least one of the available inference backends.
     * 
     * @returns {array} List of test plan objects
     */
    async getAvailableTestPlans() {
        let result    = [];
        let testplans = await (await this.#fetch("GET", "testplans/test_plans/?protect=false")).json();

        for (let testplan of testplans || []) {
            let engineIds = testplan.engine_ids?.split(",");
            let found     = engineIds.length < 1;

            outer: for (let engineId of engineIds) {
                engineId = engineId.trim();

                for (let backend of backends) {
                    found = backend.id === engineId;
                    if (found) break outer;
                }
            }

            if (found) result.push(testplan);
        }

        return result;
    }

    /**
     * Get the test steps of the given test plan. Unlike `getAvailableTestPlans()` this method
     * works with all test plans, because a test plan may include protected test plans with
     * additional steps. But included test plans are not automatically resolved and need to be
     * resolved by the caller when needed.
     * 
     * @param {number} testPlanId Test Plan ID
     * @returns {array} List of test step objects
     */
    async getTestSteps(testPlanId) {
        if (!testPlanId) return [];
        return (await this.#fetch("GET", `testplans/test_steps/testplan=${encodeURI(testPlanId)}`)).json();
    }

    /**
     * Return details for a single test step.
     * 
     * @param {number} testStepId Test Step Id
     * @returns {object} Test step details
     */
    async getTestStep(testStepId) {
        return (await this.#fetch("GET", `testplans/test_steps/${encodeURI(testStepId)}/`)).json();
    }

    /**
     * Get the status of all test plans that have been started with the current access code.
     * Returns an empty list if no access code has been set.
     * 
     * @returns {array} List of test plan status objects
     */
    async getTestStatus() {
        if (!this.accessCode) return [];
        return (await this.#fetch("GET", `testplans/test_statuses/?access_code=${encodeURI(this.accessCode)}`)).json();
    }

    /**
     * Save new or updated test status for the current access code and test plan. The test
     * status object must have the following properties:
     * 
     * ```js
     * {
     *     testplan: 47,        // Test Plan ID
     *     current_step: 11,    // Test Step ID
     *     status: "RUNNING",   // Test Status
     * }
     * ```
     * 
     * The status applies to the test plan as a whole, not necessarily the individual
     * test step. This means, when a test step is finished, normally the status either
     * changes to `"PAUSED"` to halt execution or to `"RUNNING"` with a new test step ID
     * to continue with the next step. Only when the last step has been finished, the
     * test step ID remains but the status changes to `"FINISHED"`. Status values can be:
     * 
     * - `"RUNNING"`: Test is currently running
     * - `"PAUSED"`: Test plan waiting for manual restart
     * - `"FINISHED"`: All tests have been executed
     * - `"ABORTED"`: Test plan was aborted before execution finished
     * 
     * Returns and empty object if no access code has been set.
     * 
     * @param {object} status Current execution status
     * @returns {object} Saved execution status
     */
    async saveTestStatus(status) {
        if (!this.accessCode) return {};

        let response = await this.#fetch("GET", `testplans/test_statuses/?access_code=${encodeURI(this.accessCode)}&testplan=${encodeURI(status.testplan)}`);
        let existing = await response.json()[0];
        let now      = new Date().toISOString();

        if (existing) {
            response = this.#fetch("PUT", `testplans/test_statuses/${encodeURI(existing.id)}/`, {...existing, ...status, timestamp: now});
        } else {
            response = this.#fetch("POST", "testplans/test_statuses/", {...status, timestamp: now});
        }

        return await response.json();
    }
}

export default new TestRunAPI();
