/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import TestClient                              from "./testrun/TestClient.svelte.js";
import TestRecorder                            from "./testrun/TestRecorder.svelte.js";
import TestRunner                              from "./testrun/TestRunner.svelte.js";
import backends                                from "../backends/index.js";
import eventEmitter                            from "../utils/EventEmitter.js";
import {getLocalStorageItem}                   from "../utils/LocalStorage.js";
import {setLocalStorageItem}                   from "../utils/LocalStorage.js";
import {WELL_KNOWN_ROUTES}                     from "../components/routes.js";
import modelState                              from "./ModelState.svelte.js";

import {TEST_TYPE        as TEST_TYPE_}        from "./testrun/const.js";
import {TEST_STATUS      as TEST_STATUS_}      from "./testrun/const.js";
import {TEST_STOP_REASON as TEST_STOP_REASON_} from "./testrun/const.js";
import {STEP_STATUS      as STEP_STATUS_}      from "./testrun/const.js";

export const TEST_TYPE        = TEST_TYPE_;
export const TEST_STATUS      = TEST_STATUS_;
export const TEST_STOP_REASON = TEST_STOP_REASON_;
export const STEP_STATUS      = STEP_STATUS_;

/**
 * Global interface for logging test events and running test plans. This encapsulates
 * the individual classes in the `testrun` directory and mediates between them to make
 * sure that connecting to the server, logging test events and executing automated test
 * steps occur in the right order.
 *
 * Additionally, the class provides methods to fetch information from the server, that
 * is needed in other parts of the application.
 *
 * This class and friends connect to the application mainly via two types of events
 * sent end received through the global `eventEmitter` instance:
 *
 * 1. `testStep`: Raised by the test runner while executing an automated test plan to
 *     trigger concrete actions within the application, e.g. loading a model or sending
 *     a chat message. Doesn't occur in manual testing sessions, accordingly.
 *
 * 2. `testEvent`: Raised in different places all over the application whenever a test
 *     action has been performed either by the user or in response to a `testStep` event.
 *     Caught by the test logger to log the action on the server.
 */
class TestRunState {
    /**
     * Access code used for recording test events. Can be bound to a UI widget
     * to display the currently used access code, but should not be changed by
     * the widget.
     */
    accessCode = $state(getLocalStorageItem("TestRunState.accessCode", ""));

    /**
     * Type of the current testing session, or empty when no session is active.
     */
    testType = $state(getLocalStorageItem("TestRunState.testType", ""));

    /**
     * Recording enabled/disabled. No data will be logged, when this is set to
     * `false`. To this end, the flag can be directly bound to a UI widget.
     * However, the widget should not be shown when the access code is empty,
     * as the flag will have no effect then.
     */
    recording = $state(getLocalStorageItem("TestRunState.recording", "") ? true : false);

    #testClient      = new TestClient();
    #testRecorder    = new TestRecorder(this, this.#testClient);
    #testRunner      = new TestRunner(this, this.#testClient);
    #testRunData     = $state(JSON.parse(getLocalStorageItem("TestRunState.testRunData", '{"data": null}')));

    testPlanId       = $derived(this.#testRunner.testPlanId);
    testPlanName     = $derived(this.#testRunner.testPlanName);
    testPlanStatus   = $derived(this.#testRunner.testPlanStatus);
    backendId        = $state("");
    backendName      = $derived(backends.find(e => e.id === this.backendId)?.name || "");
    currentStepName  = $derived(this.#testRunner.currentStepName);
    countdown        = $derived(this.#testRunner.countdown);
    message          = $derived(this.#testRunner.message);
    stopWatch        = $derived(this.#testRunner.stopWatchState.measurements);

    /**
     * Persist state in the browser's local storage.
     */
    constructor() {
        this.#testRecorder;
        this.#testRunner;

        $effect.root(() => {
            $effect(() => {
                setLocalStorageItem("TestRunState.accessCode",  this.accessCode);
                setLocalStorageItem("TestRunState.testType",    this.testType);
                setLocalStorageItem("TestRunState.recording",   this.recording ? "true" : "");
                setLocalStorageItem("TestRunState.testRunData", JSON.stringify(this.#testRunData));
            });
        });

        eventEmitter.addListener("testStep", this.#onTestStep.bind(this));
        eventEmitter.addListener("endTestSession", async () => this.endTestSession());
    }

    /**
     * Initialize the API client and connect to the server. This method must be called
     * before starting a test session or trying to fetch data from the server. Also,
     * when a test session has ended, this method must be called again before starting
     * a new session.
     *
     * Even when starting a manual test session without server communication it makes
     * sens to call this method, to make sure server communication is really disabled.
     *
     * @param {String} accessCode Access code
     * @throws On connection error or invalid access code
     */
    async init(accessCode) {
        this.accessCode  = "";
        this.recording   = false;
        this.backendId   = "";

        if (accessCode) {
            await this.#testClient.connect(accessCode);

            this.accessCode = accessCode;
            this.recording  = true;
        } else {
            this.#testClient.disconnect();
        }
    }

    /**
     * Start a new test session according to the given test type:
     *
     * - Manual testing: Simply raises "Start Test Run" and "Stop Test Run" events
     *   at the beginning and end of the testing session.
     *
     * - Automated testing: Execute the given test plan. In this case, the "Start Test Run"
     *   and "End Test Run" events are only raised when explicitly contained in the test plan.
     *
     * Additionally the application will navigate to the start page, where the tests can be run.
     *
     * @param {string} testType Test type (see `TEST_TYPE`)
     * @param {string} testPlanId Test plan id (required for automated tests)
     * @param {string} backendId Inference backend id (required for automated tests)
     * @param {object} testRunData Data for the "Start Test Run" event
     * @param {Promise<boolean>} saveBackendInfo Flag whether to record a "Get Information" event
     */
    async startTestSession({testType, testPlanId, backendId, testRunData, saveBackendInfo} = {}) {
        location.href = WELL_KNOWN_ROUTES.APP_START_PAGE;

        this.backendId         = backendId;
        this.testType          = testType;
        this.#testRunData.data = testRunData || {};

        await this.#testRunner.endTestSession();

        if (testType === TEST_TYPE.MANUAL_TESTING) {
            return this.#startTestRun({testRunData, saveBackendInfo});
        } else {
            return this.#testRunner.startTestSession(testType, testPlanId, backendId);
        }
    }

    /**
     * End test session by either raising a "Stop Test Run" event, when manually testing,
     * or aborting a still running test plan. Afterwards the application will return to
     * the welcome page, where a new test session can be started.
     *
     * @param {string} appClosed Abort because app closed unexpectedly
     * @param {boolean} stayOnPage Don't navigate to the welcome page
     */
    async endTestSession({appClosed, stayOnPage} = {}) {
        if (this.testType === TEST_TYPE.MANUAL_TESTING) {
            await this.#stopTestRun();
        } else if (this.testPlanStatus === TEST_STATUS.RUNNING) {
            await this.#testRunner.endTestSession();
            await this.#stopTestRun(appClosed ? TEST_STOP_REASON.APP_CLOSED : TEST_STOP_REASON.ABORTED);
        }

        this.#testClient.disconnect();
        await this.#testRecorder.endTestSession();

        this.recording         = false;
        this.backendId         = "";
        this.testType          = "";
        this.#testRunData.data = {};

        if (!stayOnPage) {
            await modelState.unloadModel();
            location.href = WELL_KNOWN_ROUTES.WELCOME_PAGE;
        }
    }

    /**
     * Handle "Start Test Run" and "Stop Test Run" test steps raised by the test runner.
     * This only calls the respective methods to raise and log the corresponding events
     * but doesn't cause anything besides that.
     *
     * This allows to use these two test steps to mark the beginning and ending of a test
     * case without necessarily stopping and restarting a test session.
     *
     * @param {string} eventName Event name (unused)
     * @param {object} dataData Event data
     */
    async #onTestStep(eventName, eventData) {
        switch (eventData.step_type) {
            case "START_TESTRUN": {
                let testRunData = Object.assign({}, this.#testRunData.data || {});
                testRunData.remarks   = eventData.remarks;
                testRunData.engine_id = eventData.engine_id;

                await this.#startTestRun({
                    testRunData:     testRunData,
                    saveBackendInfo: eventData.backend_info ? true : false,
                });

                break;
            }
            case "STOP_TESTRUN": {
                await this.#stopTestRun(eventData.reason || TEST_STOP_REASON.FINISHED);
                break;
            }
        }
    }

    /**
     * Raise the "Start Test Run" event to log the start of a testing session. The test
     * run data must be passed, since it must be entered in the UI prior to the test.
     * If `saveBackendInfo` is set, information about available AI backends is recorded
     * on the server with an additional "Get Information" event.
     *
     * @param {object} testRunData Data for the "Start Test Run" event
     * @param {boolean} saveBackendInfo Flag whether to record a "Get Information" event
     */
    async #startTestRun({testRunData, saveBackendInfo} = {}) {
        if (!this.accessCode) return;

        await eventEmitter.emit("testEvent", {
            event:  "start_test_run",
            errors: [],
            data:   testRunData,
        });

        if (saveBackendInfo) {
            for (let backend of backends) {
                if (testRunData.engine_id && backend.id !== testRunData.engine_id) continue;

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
    }

    /**
     * Raise "Stop Test Run" event to log the end of a test session. Doesn't cause any
     * other actions other than recording said event on the server. Because the start
     * and stop test run events act simply as markers in the recorded event stream to
     * separate different test cases.
     *
     * @param {string} reason Reason why the test run stopped (see `TEST_STOP_REASON`)
     */
    async #stopTestRun(reason) {
        if (!this.accessCode) return;

        await eventEmitter.emit("testEvent", {
            event: "stop_test_run",
            data:  {reason: reason || TEST_STOP_REASON.FINISHED},
        });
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
     * @returns {Promise<array>} List of test plan objects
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

                if (!engineId) {
                    found = true;
                    break outer;
                }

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
     * @returns {Promise<object>} Test plan details
     */
    async getTestPlan(testPlanId) {
        if (!this.accessCode) return {};

        let response = await this.#testClient.fetch("GET", `testplans/test_plans/${encodeURI(testPlanId)}/`);
        if (response.status >= 200 && response.status <= 299) return await response.json();
        return {};
    }

    /**
     * Get the test steps of the given test plan. Unlike `getAvailableTestPlans()` this method
     * works with all test plans, because a test plan may include protected test plans with
     * additional steps. But included test plans are not automatically resolved and need to be
     * resolved by the caller when needed.
     *
     * @param {number} testPlanId Test Plan ID
     * @returns {Promise<array>} List of test step objects
     */
    async getTestSteps(testPlanId) {
        if (!this.accessCode) return [];
        if (!testPlanId) return [];

        let response = await this.#testClient.fetch("GET", `testplans/test_steps/?testplan=${encodeURI(testPlanId)}`);
        if (response.status >= 200 && response.status <= 299) return await response.json();
        return [];
    }

    /**
     * Return details for a single test step.
     *
     * @param {number} testStepId Test Step Id
     * @returns {Promise<object>} Test step details
     */
    async getTestStep(testStepId) {
        if (!this.accessCode) return {};

        let response = await this.#testClient.fetch("GET", `testplans/test_steps/${encodeURI(testStepId)}/`);
        if (response.status >= 200 && response.status <= 299) return await response.json();
        return {};
    }

    /**
     * Given a test plan id and its current execution stack, read from server which would be
     * the next step to be executed. This is used for preview in the UI when resuming execution
     * of a test plan.
     *
     * @param {number} testPlanId Test Plan Id
     * @param {Array} stack Current execution stack
     */
    async getNextTestStep(testPlanId, stack = []) {
        if (stack.length < 1) {
            stack.push({
                nesting:  1,
                testplan: testPlanId,
                testStep: null,
            });
        }

        const _popStack = async (recursive) => {
            let stackEntry = stack.pop();
            if (!stackEntry) return {};

            let testSteps = await this.getTestSteps(stackEntry.testplan);
            let resumeAfterTestStepId = stackEntry.teststep || 0;

            for (let testStep of testSteps || []) {
                if (resumeAfterTestStepId) {
                    if (testStep.id !== resumeAfterTestStepId) {
                        continue;
                    } else {
                        resumeAfterTestStepId = 0;
                        continue;
                    }
                }

                if (testStep.step_type === "RUN_TESTPLAN" && testStep.callee) {
                    stack.push({
                        nesting:  stackEntry.nesting + 1,
                        testplan: testStep.callee,
                        testStep: null,
                    });

                    let nextStep = _popStack(false);
                    if (nextStep) return nextStep;
                } else {
                    return testStep;
                }
            }

            return recursive ? _popStack(true) : {};
        };

        return await _popStack();
    }

    /**
     * Get the status of all test plans that have been started with the current access code.
     * Returns an empty list if no access code has been set. Optionally, only the status of
     * a single test plan can be requested. But the result will still be a list.
     *
     * @param {number} testPlanId Test Plan ID (optional)
     * @param {string} backendId Inference backend id (optional)
     * @returns {Promise<array>} List of test plan status objects
     */
    async getTestStatus(testPlanId, backendId) {
        if (!this.accessCode) return [];

        let params = new URLSearchParams([
            ["access_code", this.accessCode],
        ]);

        if (testPlanId) params.append("testplan",  testPlanId);
        if (backendId)  params.append("engine_id", backendId);

        let response = await this.#testClient.fetch("GET", `testplans/test_statuses/?${params.toString()}`);
        if (response.status >= 200 && response.status <= 299) return await response.json();
        return [];
    }
}

export default new TestRunState();
