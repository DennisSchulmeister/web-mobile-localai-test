/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import TestClient            from "./testrun/TestClient.svelte.js";
import TestRecorder          from "./testrun/TestRecorder.svelte.js";
import TestRunner            from "./testrun/TestRunner.svelte.js";
import backends              from "../backends/index.js";
import eventEmitter          from "../utils/EventEmitter.js";
import {getLocalStorageItem} from "../utils/LocalStorage.js";
import {setLocalStorageItem} from "../utils/LocalStorage.js";

export {TEST_TYPE}           from "./testrun/const.js";
export {TEST_STATUS}         from "./testrun/const.js";
export {TEST_STOP_REASON}    from "./testrun/const.js";

/**
 * Global interface for logging test events and running test plans. This encapsulates
 * the individual classes in the `testrun` directory and mediates between them to make
 * sure that connecting to the server, logging test events and executing automated test
 * steps occur in the right order.
 * 
 * Additionally, the class provides methods to fetch information from the server, that
 * is needed in other parts of the application.
 */
class TestRunState {
    /**
     * Access code used for recording test events. Can be bound to a UI widget
     * to display the currently used access code, but should not be changed by
     * the widget.
     */
    accessCode = $state(getLocalStorageItem("TestRunState.accessCode"));

    /**
     * Recording enabled/disabled. No data will be logged, when this is set to
     * `false`. To this end, the flag can be directly bound to a UI widget.
     * However, the widget should not be shown when the access code is empty,
     * as the flag will have no effect then.
     */
    recording = $state(getLocalStorageItem("TestRunState.recording") ? true : false);

    #testClient   = new TestClient();
    #testRecorder = new TestRecorder(this, this.#testClient);
    #testRunner   = new TestRunner(this, this.#testClient);

    testPlanName    = $derived(this.#testRunner.testPlanName);
    testPlanStatus  = $derived(this.#testRunner.testPlanStatus);
    currentStepName = $derived(this.#testRunner.currentStepName);
    message         = $derived(this.#testRunner.message);

    /**
     * Persist state in the browser's local storage.
     */
    constructor() {
        this.#testRecorder;
        this.#testRunner;
        
        $effect.root(() => {
            $effect(() => {
                setLocalStorageItem("TestRunState.accessCode", this.accessCode);
                setLocalStorageItem("TestRunState.recording", this.recording ? "true" : "");
            });
        });

        eventEmitter.addListener("testEvent", this.onTestEvent.bind(this));
    }

    /**
     * Initialize the API client and connect to the server. This method must be called
     * before all others.
     * 
     * @param {String} accessCode Access code
     * @throws On connection error or invalid access code
     */
    async init(accessCode) {
        try {
            await this.#testClient.connect(accessCode);

            this.accessCode = accessCode;
            this.recording  = true;
        } catch (error) {
            this.accessCode = "";
            this.recording  = false;

            throw error;
        }
    }

    /**
     * Disconnect from server and reset internal state.
     */
    async reset() {
        this.#testClient.disconnect();
        await this.#testRunner.startAutomatedTest(TEST_TYPE.MANUAL_TESTING);

        this.accessCode = "";
        this.recording  = false;
    }

    /**
     * Log the test start event and execute the given test plan, if given and the
     * right test type is chosen. This method must be called after `init()` but
     * prior to the actual tests to ensure that all events are recorded, even when
     * manual tests shall be performed.
     *
     * @param {string} testType Test type (see `TEST_TYPE`)
     * @param {string} testPlanId Test plan id (required for automated tests)
     * @param {object} testRunData Data for the "Start Test Run" event
     * @param {boolean} saveBackendInfo Flag whether to record a "Get Information" event
     * @throws On remote errors
     */
    async startTestRun({testType, testPlanId, testRunData, saveBackendInfo}) {
        if (!this.accessCode) return;

        await eventEmitter.emit("testEvent", {
            event:  "start_test_run",
            errors: [],
            data:   testRunData,
        });

        if (saveBackendInfo) {
            for (let backend of backends) {
                let lines  = [];
                let seqnr  = 0;
                let errors = [];

                try {
                    for (let line of await backend.getInformation()) {
                        lines.push({
                            seqnr: ++seqnr,
                            field: line.field,
                            icon:  line.icon,
                            label: line.label,
                            value: line.text,
                        });
                    }
                } catch (error) {
                    console.error(error);
                    errors.push(error);
                }

                return eventEmitter.emit("testEvent", {
                    event: "get_information",
                    errors: errors,
                    data:  {
                        engine_id:   backend.id,
                        engine_name: backend.name,
                        lines:       lines,
                    },
                });
            }
        }

        await this.#testRunner.startAutomatedTest(testType, testPlanId);
    }

    /**
     * Record stop test run event and halt current test plan if running. This is
     * different from setting `recording` to `false`, which only temporarily pauses
     * event recording. This completely finishes a test run.
     * 
     * @param {string} reason Reason why the test run stopped (see `TEST_STOP_REASON`)
     */
    async stopTestRun(reason) {
        if (!this.accessCode) return;

        await eventEmitter.emit("testEvent", {
            event: "stop_test_run",
            data:  {reason},
        });
    }

    /**
     * Reset state after the current test run was stopped.
     *  
     * @param {string} eventName Event name (unused)
     * @param {object} dataData Event data
     */
    async onTestEvent(eventName, eventData) {
        if (eventData.event === "stop_test_run") {
            await this.reset();
        }
    }

    /**
     * Get the last saved start test run event for the current access code. This
     * can be used to pre-fill the device information for the next test run.
     * 
     * @returns Last test run or `null`
     */
    async getPreviousTestRun() {
        if (!this.accessCode) return null;

        let response = await this.#testClient.fetch("GET", "testlogs/test_runs/last/");

        if (response.headers.get("content-type")?.includes("json")) {
            return await response.json();
        } else {
            return null;
        }
    }

    /**
     * Get all test plans available for automated tests. This includes all test plans that
     * can be directly started (where the `protected` flag is not set) and that target none
     * or at least one of the available inference backends.
     * 
     * @returns {array} List of test plan objects
     */
    async getAvailableTestPlans() {
        if (!this.accessCode) return [];

        let result    = [];
        let testplans = await (await this.#testClient.fetch("GET", "testplans/test_plans/?protect=false")).json();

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
     * Return details for a single test plan.
     * 
     * @param {number} testPlanId Test Plan ID
     * @returns {object} Test plan details
     */
    async getTestPlan(testPlanId) {
        if (!this.accessCode) return {};

        return (await this.#testClient.fetch("GET", `testplans/test_plans/${encodeURI(testPlanId)}/`)).json();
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
        if (!this.accessCode) return [];
        if (!testPlanId) return [];

        return (await this.#testClient.fetch("GET", `testplans/test_steps/testplan=${encodeURI(testPlanId)}`)).json();
    }

    /**
     * Return details for a single test step.
     * 
     * @param {number} testStepId Test Step Id
     * @returns {object} Test step details
     */
    async getTestStep(testStepId) {
        if (!this.accessCode) return {};

        return (await this.#testClient.fetch("GET", `testplans/test_steps/${encodeURI(testStepId)}/`)).json();
    }

    /**
     * Get the status of all test plans that have been started with the current access code.
     * Returns an empty list if no access code has been set. Optionally, only the status of
     * a single test plan can be requested. But the result will still be a list.
     * 
     * @param {number} testPlanId Test Plan ID (optional)
     * @returns {array} List of test plan status objects
     */
    async getTestStatus(testPlanId) {
        if (!this.accessCode) return [];

        let params = new URLSearchParams([
            ["access_code", this.accessCode],
        ]);

        if (testPlanId) {
            params.append("testplan", testPlanId);
        }


        return (await this.#testClient.fetch("GET", `testplans/test_statuses/?${params.toString()}`)).json();
    }
}

export default new TestRunState();
