/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {Capacitor}           from "@capacitor/core";

import i18n                  from "../i18n.svelte.js";
import {getLocalStorageItem} from "../../utils/LocalStorage.js";
import {setLocalStorageItem} from "../../utils/LocalStorage.js";

/**
 * Communication with the Django server API to record test events.
 */
export default class TestClient {
    /**
     * Access code used for recording test events.
     */
    accessCode = $state(getLocalStorageItem("TestClient.accessCode"));

    /**
     * URL prefix for the backend API.
     */
    #apiUrl = $state(getLocalStorageItem("TestClient.apiUrl"));

    /**
     * Persist state in the browser's local storage.
     */
    constructor() {
        $effect.root(() => {
            $effect(() => {
                setLocalStorageItem("TestClient.accessCode", this.accessCode);
                setLocalStorageItem("TestClient.apiUrl", this.#apiUrl);
            });
        });
    }

    /**
     * Read-only flag to determine if event recording is enabled. For this to be
     * true, a valid access code must have been set.
     */
    get #enabled() {
        return this.accessCode ? true : false;
    }

    /**
     * Internal wrapper around the raw `fetch()` API. Makes sure that common options
     * and HTTP headers, e.g. for the access code, are set. The access code is taken
     * from `this.accessCode` but can be overridden with the `accessCode` parameter.
     *
     * This is used internally by the other methods, but can also be used to make
     * server calls for which no direct method exists.
     *
     * @param {string} method Request method
     * @param {string} url URL suffix, e.g. "testlogs/test_runs"
     * @param {any} body Request body data (optional, will be JSON serialized)
     * @param {string} accessCode Access code (optional)
     * @returns Response from the raw `fetch()` call
     */
    async fetch(method, url, body, accessCode) {
        let options = {
            method:  method.toUpperCase(),
            headers: {
                "accept-language": i18n.language,
            },
        };

        if (body) {
            options.body = JSON.stringify(body);
            options.headers["content-type"] = "application/json";
            options.headers["accept"] = "application/json";
        }

        if (accessCode || this.accessCode) {
            options.headers["Authorization"] = `access-code ${accessCode || this.accessCode}`;
        }

        let response = await fetch(`${this.#apiUrl}/api/${url}`, options);

        if (response.status >= 300) {
            let clonedResponse  = response.clone();
            let requestHeaders  = [...Object.entries(options.headers)].map(e => `${e[0]}: ${e[1]}`).join("\n");
            let responseHeaders = [...clonedResponse.headers.entries()].map(e => `${e[0]}: ${e[1]}`).join("\n");
            let responseBody;

            if (clonedResponse.headers.get("content-type")?.includes("json")) {
                responseBody = JSON.stringify(await clonedResponse.json(), null, 4);
            } else {
                responseBody = await clonedResponse.text();
            }

            let loggedRequest = `${method} ${url}\n${requestHeaders}`;
            if (body) loggedRequest += `\n\”${JSON.stringify(body, null, 4)}`;

            let loggedResponse = `${clonedResponse.status} ${clonedResponse.statusText}\n${responseHeaders}\n\n${responseBody}`;

            console.warn(`${loggedRequest}\n\n-----\n\n${loggedResponse}`);
        }

        return response;
    }

    /**
     * Test server connection and validity of the access code. This must be
     * called before all other methods. The access code will be remembered
     * internally to authenticate all subsequent webservice calls.
     *
     * @param {string} accessCode Access code
     * @throws On connection error or invalid access code
     */
    async connect(accessCode) {
        // Check access code exists and is valid (actually checked by the server)
        let urlFile = "api.url";

        if (
            !Capacitor.isNativePlatform() &&
            ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)
        ) {
            urlFile = "api-localhost.url";
        }

        this.#apiUrl = await (await fetch(urlFile)).text();
        let response = await this.fetch("GET", "auth/access_codes/", null, accessCode);

        if (response.status !== 200) {
            throw new Error(i18n.text.api?.testRun?.invalidAccessCode);
        }

        await response.json();

        // Confirm connection
        this.accessCode = accessCode;
    }

    /**
     * Reset connection.
     */
    disconnect() {
        this.accessCode = "";
    }

    /**
     * Save a new test run for which the events can be recorded.
     * The access code will be automatically inserted into the test run data.
     *
     * @param {object} data Test run data
     * @returns Saved test run
     */
    async saveTestRun(data) {
        if (!data) data = {};
        data.access_code = this.accessCode;

        let response = await this.fetch("POST", "testlogs/test_runs/", data);

        if (response.status < 200 || response.status > 299) {
            throw new Error(`${i18n.text.api?.testRun?.saveFailed}`.replaceAll("$STATUS$", response.status.toString()));
        }

        return response.json();
    }

    /**
     * Save a new event. Has no effect if either `this.accessCode` is empty or
     * `this.recording` is `false`. `startTestRun()` must have been called before,
     * so that the test run ID is known.
     *
     * @param {string} event Event name in snake-case ("start_test_run", "stop_test_run", …)
     * @param {object} data Event data
     * @returns {Promise<object>} Saved event data
     */
    async saveEvent(event, data) {
        if (!this.#enabled) return;

        let response = await this.fetch("POST", `testlogs/${encodeURI(event)}_events/`, data);

        if (response.status < 200 || response.status > 299) {
            throw new Error(`${i18n.text.api?.testRun?.saveFailed}`.replaceAll("$STATUS$", response.status.toString()));
        }

        return await response.json();
    }

    /**
     * Update an existing event. Has no effect if either `this.accessCode` is empty or
     * `this.recording` is `false`. `startTestRun()` must have been called before,
     * so that the test run ID is known.
     *
     * @param {string} event Event name in snake-case ("start_test_run", "stop_test_run", …)
     * @param {number} eventId Event ID
     * @param {object} data Event data
     * @returns {Promise<object>} Saved event data
     */
    async updateEvent(event, eventId, data) {
        if (!this.#enabled) return;

        let response = await this.fetch("PATCH", `testlogs/${encodeURI(event)}_events/${encodeURI(eventId)}/`, data);

        if (response.status < 200 || response.status > 299) {
            throw new Error(`${i18n.text.api?.testRun?.saveFailed}`.replaceAll("$STATUS$", response.status.toString()));
        }

        return await response.json();
    }

    /**
     * Attach a caught exception to a previously saved event. Like `saveEvent()` has
     * no effect, when no access code is given or recording is disabled.
     *
     * @param {number} eventId Event ID
     * @param {Error} error Catch error object
     * @returns {Promise<object>} Saved exception data
     */
    async saveEventException(eventId, error) {
        if (!this.#enabled) return;

        let response = await this.fetch("POST", "testlogs/event_exceptions/", {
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
     * Save new or updated test status for the current access code and test plan. The test
     * status object must have the following properties:
     *
     * ```js
     * {
     *     testplan: 47,        // Test Plan ID
     *     status: "RUNNING",   // Test Status
     *     stack: [             // Current test step
     *        nesting: 1,       // Sub-call nesting level
     *        testplan: 47,     // Actually executed test plan
     *        teststep: 14,     // Test Step ID
     *     ],
     * }
     * ```
     * Status values can be:
     *
     * - `"RUNNING"`: Test is currently running
     * - `"PAUSED"`: Test plan waiting for manual restart
     * - `"FINISHED"`: All tests have been executed
     * - `"ABORTED"`: Test plan was aborted before execution finished
     *
     * Returns and empty object if no access code has been set.
     *
     * @param {object} status Current execution status
     * @returns {Promise<object>} Saved execution status
     */
    async saveTestStatus(status) {
        if (!this.accessCode) return {};

        let response = await this.fetch("GET", `testplans/test_statuses/?access_code=${encodeURI(this.accessCode)}&testplan=${encodeURI(status.testplan)}&engine_id=${encodeURI(status.engine_id)}`);
        let existing = await response.json();
        let now      = new Date().toISOString();

        if (existing.length > 0) {
            response = await this.fetch("PUT", `testplans/test_statuses/${encodeURI(existing[0].id)}/`, {...existing[0], ...status, timestamp: now});
        } else {
            response = await this.fetch("POST", "testplans/test_statuses/", {...status, timestamp: now, access_code: this.accessCode});
        }

        if (response.status < 200 || response.status > 299) {
            throw new Error(`${i18n.text.api?.testRun?.saveFailed}`.replaceAll("$STATUS$", response.status.toString()));
        }

        return await response.json();
    }
}
