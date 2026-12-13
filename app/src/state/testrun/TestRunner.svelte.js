/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {TEST_TYPE}           from "./TestType.js";
import eventEmitter          from "../../utils/EventEmitter.js";
import {getLocalStorageItem} from "../../utils/LocalStorage.js";
import {setLocalStorageItem} from "../../utils/LocalStorage.js";

/**
 * 
 */
export default class TestRunner {
    /**
     * Test type (see `TEST_TYPE`). If this is set to `TEST_TYPE.MANUAL_TESTING`, no
     * test plan is being executed.
     */
    testType = $state(getLocalStorageItem("test_type", ""));

    /**
     * Id of the currently executed test plan.
     */
    testPlanId = $state(parseInt(getLocalStorageItem("test_plan_id", "0")));

    /**
     * Name of the currently executed test plan.
     */
    testPlanName = $state(getLocalStorageItem("test_plan_name", ""));

    /**
     * Name of the currently executed step, of the last executed step when testing
     * was successfully finished.
     */
    currentStepName = $state(getLocalStorageItem("current_step_name", ""));

    /**
     * Read-only flag that indicates whether the current test plan is still running.
     */
    running = $state(getLocalStorageItem("running") === "true");

    /**
     * Automatically restart execution after a page refresh.
     */
    #pageReloaded = true;

    /**
     * Test run state instance.
     */
    #testRunState = null;

    /**
     * API client.
     */
    #testClient = null;

    /**
     * Register event listener.
     */
    constructor(testRunState, testClient) {
        this.#testRunState = testRunState;
        this.#testClient   = testClient;

        eventEmitter.addListener("testEvent", this.onTestEvent.bind(this));

        $effect.root(() => {
            $effect(() => {
                setLocalStorageItem("test_type", this.testType);
                setLocalStorageItem("test_plan_id", this.testPlanId);
                setLocalStorageItem("test_plan_name", this.testPlanName);
                setLocalStorageItem("current_step_name", this.currentStepName);
                setLocalStorageItem("running", this.running ? "true" : "");

                if (this.testType && this.testPlanId && this.running && this.#pageReloaded) {
                    // Resume execution after a page refresh
                    this.startAutomatedTest(this.testType, this.testPlanId);
                }
            });
        });
    }

    /**
     * Start execution of the given test plan, when the test type is anything other than
     * `TEST_TYPE.MANUAL_TESTING`. Note, that test execution will not block or defer the
     * returned `Promise` but will continue in background as to not block the UI.
     * 
     * @param {string} testType Test type (see `TEST_TYPE`)
     * @param {string} testPlanId Test plan id (required for automated tests)
     */
    async startAutomatedTest(testType, testPlanId) {
        this.testType        = testType;
        this.testPlanId      = testPlanId;
        this.testPlanName    = "";
        this.currentStepName = "";
        this.running         = false;
        this.#pageReloaded   = false;

        if (testType === TEST_TYPE.MANUAL_TESTING) return;

        let testPlan = await this.#testRunState.getTestPlan(testPlanId);
        if (!testPlan) return;

        this.testPlanName = testPlan.name || `${testPlan.id}`;

        // TODO
        this.currentStepName = "Test Step | Will soon be changed | With real data";
        this.running = true;
    }

    /**
     * Record a test event that actually occurred in the application to check whether
     * this is the event that has actually been expected after executing an automated
     * test step. Advances test execution, if the expected event is received and stops
     * execution otherwise.
     *  
     * @param {string} eventName Event name (unused)
     * @param {object} dataData Event data
     */
    async onTestEvent(eventName, eventData) {
    }
}
