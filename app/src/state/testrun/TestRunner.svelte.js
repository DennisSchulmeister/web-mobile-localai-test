/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {TEST_STATUS}         from "./const.js";
import {TEST_TYPE}           from "./const.js";
import i18n                  from "../i18n.svelte.js";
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
    testPlanStatus = $state(getLocalStorageItem("test_plan_status", TEST_STATUS.PAUSED));

    #testPlanStack = $state(JSON.parse(getLocalStorageItem("test_plan_stack", "[]")));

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
     * Callback function to resolve a promise waiting for the next test event.
     */
    #resolveTestEventCb = null;

    /**
     * Register event listener.
     */
    constructor(testRunState, testClient) {
        this.#testRunState = testRunState;
        this.#testClient   = testClient;

        eventEmitter.addListener("testEvent", this.onTestEvent.bind(this));

        $effect.root(() => {
            $effect(() => {
                setLocalStorageItem("test_type",         this.testType);
                setLocalStorageItem("test_plan_id",      this.testPlanId);
                setLocalStorageItem("test_plan_name",    this.testPlanName);
                setLocalStorageItem("current_step_name", this.currentStepName);
                setLocalStorageItem("test_plan_status",  this.testPlanStatus);
                setLocalStorageItem("test_plan_stack",   JSON.stringify(this.#testPlanStack));

                if (this.testType && this.testPlanId && (this.testPlanStatus === TEST_STATUS.RUNNING) && this.#pageReloaded) {
                    // TODO: Abort execution, show error message (new method):
                    //  - Update test status in backend, set to ABORTED.
                    //  - Save "Stop Test Run" event with reason CRASH. -> Extend model!
                    //  - Show error message -> Extend <TestPlan/> component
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
        // Reset state variables
        this.testType        = testType;
        this.testPlanId      = testPlanId;
        this.testPlanName    = "";
        this.testPlanStatus  = TEST_STATUS.PAUSED;
        this.currentStepName = "";
        this.#pageReloaded   = false;

        // Load test plan name when automated testing is active
        if (testType === TEST_TYPE.MANUAL_TESTING) return;

        let testPlan = await this.#testRunState.getTestPlan(testPlanId);
        if (!testPlan) return;

        this.testPlanName = testPlan.name || `${testPlan.id}`;

        // Restore stack if necessary
        if (testType === TEST_TYPE.RESUME_TEST_PLAN) {
            // Restore server-side status and stack
            let testStatus = (await this.#testRunState.getTestStatus(testPlanId))?.[0];

            this.testPlanStatus = testStatus?.status || TEST_STATUS.PAUSED;
            this.testPlanStack  = testStatus?.stack  || [];
        }

        if (this.testPlanStack.length < 1) {
            testType = TEST_TYPE.RUN_TEST_PLAN;
        }

        // Start execution (deliberately without awaiting the result!)
        if (testType === TEST_TYPE.RUN_TEST_PLAN) {
            this.executeTestPlan({testPlanId});
        } else if (testType === TEST_TYPE.RESUME_TEST_PLAN) {
            this.executeTestPlan({stackIndex: 0});
        }
    }

    /**
     * 
     * @param {number} testPlanId Test Plan Id to branch into a new test plan
     * @param {number} stackIndex Stack Index to resume previous 
     */
    async executeTestPlan({testPlanId, stackIndex}) {
        // Push testplan onto the stack, except when we are resuming execution for
        // an already restored stack
        let resumeTestStepId = 0;

        if (!testPlanId) {
            testPlanId       = this.#testPlanStack[stackIndex].testplan || 0;
            resumeTestStepId = this.#testPlanStack[stackIndex].teststep || 0;
        }

        let testSteps = await this.#testRunState.getTestSteps(testPlanId);

        if (!resumeTestStepId) {
            this.#testPlanStack.push({
                nesting: 1,
                testplan: testPlanId,
                teststep: testSteps[0]?.id || 0,
            });
        }

        // Run test steps
        for (let testStep of testSteps || []) {
            if (resumeTestStepId) {
                // Skip previously finished steps when resuming execution
                if (testStep.id !== resumeTestStepId) {
                    continue;
                } else if (this.#testPlanStack.length > stackIndex + 1) {
                    await this.executeTestPlan({stackIndex: stackIndex + 1});
                    resumeTestStepId = 0;
                    continue;
                }
            }

            // Update status and displayed step name
            let stepTypeName = i18n.text?.testPlan?.stepType[testStep.step_type] || testStep.step_type;

            this.currentStepName = `${stepTypeName} – ${testStep._parameters_str || ""}`;
            this.testPlanStatus  = TEST_STATUS.RUNNING;

            // Execute step
            let expectedEvent = "";

            switch (testStep.step_type) {
                case "START_TESTRUN":
                    // TODO: Special handling required? First vs. nested start? Manual vs. automatic start?
                    break;
                case "STOP_TESTRUN":
                    // TODO: Special handling required?
                    break;
                case "RUN_TESTPLAN":
                    // TODO: Handle override values
                    break;
                case "CHAT_MESSAGE":
                    // TODO: Use override value for delay
                    if (testStep.delay) {
                        await new Promise(resolve => window.setTimeout(resolve, testStep.delay * 1000));
                    }

                    // TODO: Raise event
                    break;
                default:  
                    // TODO: Raise event                  
            }

            let event = await new Promise(resolve => {
                this.#resolveTestEventCb = event => {
                    this.#resolveTestEventCb = null;
                    resolve(event);
                };
            });

            if (!event.eventData.event === expectedEvent) {
                // TODO: Abort execution, show error message (new method)
            }
        }

        // Pop stack and update test status
        this.#testPlanStack.pop();

        // TODO: Save status FINISHED when the stack is empty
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
        if (!this.#resolveTestEventCb) return;
        this.#resolveTestEventCb({eventName, eventData});
    }
}
