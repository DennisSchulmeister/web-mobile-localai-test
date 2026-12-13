/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {TEST_STATUS}         from "./const.js";
import {TEST_STOP_REASON}    from "./const.js";
import {TEST_TYPE}           from "./const.js";
import i18n                  from "../i18n.svelte.js";
import eventEmitter          from "../../utils/EventEmitter.js";
import {getLocalStorageItem} from "../../utils/LocalStorage.js";
import {setLocalStorageItem} from "../../utils/LocalStorage.js";

/**
 * Test runner that iterates over the steps of a test plan and triggers to
 * corresponding actions in the application.
 */
export default class TestRunner {
    testType             = $state(getLocalStorageItem("TestRunner.testType", ""));
    testPlanId           = $state(parseInt(getLocalStorageItem("TestRunner.testPlanId", "0")));
    testPlanName         = $state(getLocalStorageItem("TestRunner.testPlanName", ""));
    currentStepName      = $state(getLocalStorageItem("TestRunner.currentTestStepName", ""));
    testPlanStatus       = $state(getLocalStorageItem("TestRunner.testPlanStatus", TEST_STATUS.PAUSED));
    message              = $state({type: "", text: ""});
    #testPlanStack       = $state(JSON.parse(getLocalStorageItem("TestRunner.testPlanStack", "[]")));

    #pageReloaded        = true;
    #testRunState        = null;
    #testClient          = null;
    #resolveTestEventCb  = null;
    #executionFinishedCb = null;
    #nestingLevel        = 0;

    /**
     * Register event listener.
     */
    constructor(testRunState, testClient) {
        this.#testRunState = testRunState;
        this.#testClient   = testClient;

        eventEmitter.addListener("testEvent", this.onTestEvent.bind(this));

        $effect.root(() => {
            $effect(async () => {
                setLocalStorageItem("TestRunner.testType",        this.testType);
                setLocalStorageItem("TestRunner.testPlanId",      this.testPlanId);
                setLocalStorageItem("TestRunner.testPlanName",    this.testPlanName);
                setLocalStorageItem("TestRunner.currentStepName", this.currentStepName);
                setLocalStorageItem("TestRunner.testPlanStatus",  this.testPlanStatus);
                setLocalStorageItem("TestRunner.testPlanStack",   JSON.stringify(this.#testPlanStack));

                if (this.testType && this.testPlanId && (this.testPlanStatus === TEST_STATUS.RUNNING) && this.#pageReloaded) {
                    // Application closed before a previously running test plan was finished.
                    // Log "Stop Test Run" event and set test plan execution status to aborted.
                    this.message.type   = "warning";
                    this.message.text   = i18n.text?.testPlan?.appRestarted || "";
                    
                    await this.#testRunState.stopTestRun(TEST_STOP_REASON.APP_CLOSED);
                }
            });
        });

        /**
         * Ask for user confirmation when leaving the page while a test is still running.
         * Note, that this doesn't work reliably on mobile browsers and only works, if the
         * page exit is triggered by a manual user interaction.
         */
        window.addEventListener("beforeunload", event => {
            if (this.testPlanStatus === TEST_STATUS.RUNNING) {
                event.preventDefault();
            }
        });
    }

    /**
     * Start execution of the given test plan, when the test type is anything other than
     * `TEST_TYPE.MANUAL_TESTING`. Note, that test execution will not block or defer the
     * returned `Promise` but will continue in background as to not block the UI. If a
     * test plan is already running, it will be aborted.
     * 
     * @param {string} testType Test type (see `TEST_TYPE`)
     * @param {string} testPlanId Test plan id (required for automated tests)
     */
    async startAutomatedTest(testType, testPlanId) {
        // Cancel already running test plan
        if (this.testPlanStatus === TEST_STATUS.RUNNING) {
            this.testPlanStatus = TEST_STATUS.ABORTED;
            await this.saveExecutionStatus();

            if (this.#nestingLevel) {
                this.message.type = "info";
                this.message.text = i18n.text?.testPlan?.waitForFinish;
    
                await Promise.all([
                    new Promise(resolve => this.#executionFinishedCb = resolve),
                    this.#testPlanStack.stopTestRun(TEST_STOP_REASON.ABORTED)
                ]);
    
                this.message.type = "";
                this.message.text = "";
            }
        }

        // Reset state variables
        this.testType        = testType;
        this.testPlanId      = testPlanId;
        this.testPlanName    = "";
        this.testPlanStatus  = TEST_STATUS.PAUSED;
        this.currentStepName = "";
        this.#pageReloaded   = false;

        if (testType === TEST_TYPE.MANUAL_TESTING) return;
        
        // Load test plan name when automated testing is active
        let testPlan = await this.#testRunState.getTestPlan(testPlanId);
        if (!testPlan) return;
        this.testPlanName = testPlan.name || `${testPlan.id}`;

        // Restore or setup new call-stack
        if (testType === TEST_TYPE.RESUME_TEST_PLAN) {
            let testStatus = (await this.#testRunState.getTestStatus(testPlanId))?.[0];

            this.testPlanStatus = testStatus?.status || TEST_STATUS.PAUSED;
            this.#testPlanStack = testStatus?.stack  || [];
        } else {
            this.#testPlanStack = [];
        }

        if (this.#testPlanStack.length < 1) {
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
     * Actual execution of a test plan. Maintains the call-stack, loads the test steps, executes
     * each step and updates the client-side and server-side execution status accordingly.
     * 
     * To play nice with the rest of the application, execution is yielded after each test step
     * to wait for the corresponding test event. This gives the other parts of the application
     * and the UI a chance to run. Execution waits until the expected test event is received.
     * Since a test step can occasionally lead to multiple events (e.g. automatically starting a
     * chat when the first chat message is sent or page navigation when the test run is stopped),
     * unexpected events are simply ignored.
     * 
     * Additionally, execution can be deliberately aborted from the outside by raising a test event
     * of type `stop_test_run` with the test stop reason `ABORTED`.
     * 
     * @param {number} testPlanId Test Plan Id to branch into a new test plan
     * @param {number} stackIndex Stack index to resume previous automated test run
     * @returns {boolean} `true`, when execution shall continue, `false` when it shall be aborted
     */
    async executeTestPlan({testPlanId, stackIndex}) {
        // Branch into a new test plan: Push it on the call-stack
        // Resume execution: Stack is already restored, recover test plan
        this.#nestingLevel++;

        let keepRunning      = true;
        let resumeTestStepId = 0;

        if (!testPlanId) {
            testPlanId       = this.#testPlanStack[stackIndex].testplan || 0;
            resumeTestStepId = this.#testPlanStack[stackIndex].teststep || 0;
        }

        let testSteps = await this.#testRunState.getTestSteps(testPlanId);

        if (!resumeTestStepId) {
            this.#testPlanStack.push({
                nesting:  this.#nestingLevel,
                testplan: testPlanId,
                teststep: testSteps[0]?.id || 0,
            });
        }

        // Run test steps
        executeTestSteps: for (let testStep of testSteps || []) {
            // Skip previously finished steps when resuming execution
            if (resumeTestStepId) {
                if (testStep.id !== resumeTestStepId) {
                    continue;
                } else if (this.#testPlanStack.length > stackIndex + 1) {
                    await this.executeTestPlan({stackIndex: stackIndex + 1});
                    resumeTestStepId = 0;
                    continue;
                }
            }

            // Update status and displayed step name
            let stepTypeName     = i18n.text?.testPlan?.stepType[testStep.step_type] || testStep.step_type;
            this.currentStepName = `${stepTypeName} – ${testStep._parameters_str || ""}`;
            this.testPlanStatus  = TEST_STATUS.RUNNING;

            this.#testPlanStack.at(-1).teststep = testStep.id();
            await this.saveExecutionStatus();

            // Execute step
            let expectedEvent = {event: "", data: {}};

            switch (testStep.step_type) {
                case "START_TESTRUN":
                    // TODO: Special handling required?
                    // TODO: First vs. nested start?
                    // TODO: Manual vs. automatic start?
                    break;
                case "STOP_TESTRUN":
                    // TODO: Special handling required?
                    // TODO: testEvent or testStepEvent "stop_test_run" to trigger abortion from outside?
                    break;
                case "RUN_TESTPLAN":
                    // TODO: Special handling required?
                    // TODO: Handle override values
                    break;
                case "PAGE_NAVIGATION":
                    // TODO: Raise event
                    break;
                case "LOAD_MODEL":
                    // TODO: Raise event
                    break;
                case "UNLOAD_MODEL":
                    // TODO: Raise event
                    break;
                case "SEMANTIC_SEARCH":
                    // TODO: Raise event
                    break;
                case "RUN_PIPELINE":
                    // TODO: Raise event
                    break;
                case "START_CHAT":
                    // TODO: Raise event
                    break;
                case "CHAT_MESSAGE":
                    // TODO: Use override value for delay
                    if (testStep.delay) {
                        await new Promise(resolve => window.setTimeout(resolve, testStep.delay * 1000));
                    }

                    // TODO: Raise event
                    break;
            }

            // Wait until the action finishes and the expected test event occurs
            // or the abort signal is received
            waitForTestEvent: while (expectedEvent.event) {
                let event = await new Promise(resolve => {
                    this.#resolveTestEventCb = event => {
                        this.#resolveTestEventCb = null;
                        resolve(event);
                    };
                });

                if (event.event === "stop_test_run" && event.data?.reason === TEST_STOP_REASON.ABORTED) {
                    keepRunning = false;
                    break executeTestSteps;
                } else if (event.event === expectedEvent.event) {
                    let match = true;

                    for (let key of Object.keys(expectedEvent.data)) {
                        if (event.data[key] !== expectedEvent.data[key]) {
                            match = false;
                            break;
                        }
                    }

                    if (match) break waitForTestEvent;
                }
            }
        }

        // Pop stack and update test status
        this.#testPlanStack.pop();
        this.#nestingLevel--;

        if (this.#testPlanStack.length === 0 || this.#nestingLevel < 1) {
            this.#testPlanStack = [];
            this.#nestingLevel  = 0;
            this.testPlanStatus = TEST_STATUS.FINISHED;

            await this.saveExecutionStatus();

            if (this.#executionFinishedCb) {
                this.#executionFinishedCb();
            }
        }

        return keepRunning;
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
        this.#resolveTestEventCb(eventData);
    }

    /**
     * Save current execution status on the server.
     */
    async saveExecutionStatus() {
        await this.#testClient.saveTestStatus({
            testplan: this.testPlanId,
            status:   this.testPlanStatus,
            stack:    this.#testPlanStack,
        });
    }
}
