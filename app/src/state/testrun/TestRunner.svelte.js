/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {TEST_STATUS}         from "./const.js";
import {TEST_TYPE}           from "./const.js";

import eventEmitter          from "../../utils/EventEmitter.js";
import {getLocalStorageItem} from "../../utils/LocalStorage.js";
import {setLocalStorageItem} from "../../utils/LocalStorage.js";
import i18n                  from "../i18n.svelte.js";
import StopWatchState        from "../StopWatchState.svelte.js";

/**
 * Test runner that iterates over the steps of a test plan and triggers to
 * corresponding actions in the application.
 */
export default class TestRunner {
    testType             = $state(getLocalStorageItem("TestRunner.testType", ""));
    testPlanId           = $state(parseInt(getLocalStorageItem("TestRunner.testPlanId", "0")));
    backendId            = $state(getLocalStorageItem("TestRunner.backendId", ""));
    testPlanName         = $state(getLocalStorageItem("TestRunner.testPlanName", ""));
    currentStepName      = $state(getLocalStorageItem("TestRunner.currentTestStepName", ""));
    testPlanStatus       = $state(getLocalStorageItem("TestRunner.testPlanStatus", TEST_STATUS.PAUSED));
    countdown            = $state({active: false, value: 0});
    message              = $state({type: "", text: ""});
    #testPlanStack       = $state(JSON.parse(getLocalStorageItem("TestRunner.testPlanStack", "[]")));
    stopWatchState       = new StopWatchState();

    #pageReloaded        = true;
    #testRunState        = null;
    #testClient          = null;
    #executionFinishedCb = null;
    #nestingLevel        = 0;
    #abortExecution      = false;

    /**
     * Register event listeners and persist state in local storage.
     */
    constructor(testRunState, testClient) {
        this.#testRunState = testRunState;
        this.#testClient   = testClient;

        $effect.root(() => {
            $effect(async () => {
                setLocalStorageItem("TestRunner.testType",        this.testType);
                setLocalStorageItem("TestRunner.testPlanId",      this.testPlanId);
                setLocalStorageItem("TestRunner.backendId",       this.backendId);
                setLocalStorageItem("TestRunner.testPlanName",    this.testPlanName);
                setLocalStorageItem("TestRunner.currentStepName", this.currentStepName);
                setLocalStorageItem("TestRunner.testPlanStatus",  this.testPlanStatus);
                setLocalStorageItem("TestRunner.testPlanStack",   JSON.stringify(this.#testPlanStack));

                if (this.testType && this.testPlanId && this.#pageReloaded) {
                    this.#pageReloaded = false;

                    try {
                        // Application closed before a previously running test plan was finished.
                        // Log "Stop Test Run" event and set test plan execution status to aborted.
                        let messageType;
                        let messageText;

                        if (this.testPlanStatus === TEST_STATUS.RUNNING) {
                            messageType = "warning";
                            messageText = i18n.text?.testPlan?.appRestarted || "";
                        }

                        await this.#testRunState.endTestSession({appClosed: true, stayOnPage: true});
                        await this.endTestSession();    // To make sure that the internal state is fully reset

                        this.message.type = messageType;
                        this.message.text = messageText;
                    } catch (error) {
                        console.error(error);

                        this.message.type = "error";
                        this.message.text = error.message || error.toString();
                    }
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
     * @param {string} testPlanId Test plan id
     * @param {string} backendId Inference engine Id
     */
    async startTestSession(testType, testPlanId, backendId) {
        // Abort still running test plan and reset state
        await this.endTestSession();

        // Load test plan name when automated testing is active
        let testPlan = await this.#testRunState.getTestPlan(testPlanId);
        if (!testPlan) return;

        this.testPlanName = testPlan.name || `${testPlan.id}`;
        this.testType     = testType;
        this.testPlanId   = testPlanId;
        this.backendId    = backendId;

        // Restore or setup new call-stack
        if (testType === TEST_TYPE.RESUME_TEST_PLAN) {
            let testStatus = (await this.#testRunState.getTestStatus(testPlanId, backendId))?.[0];

            this.testPlanStatus = testStatus?.status || TEST_STATUS.PAUSED;
            this.#testPlanStack = testStatus?.stack  || [];
        }

        if (this.#testPlanStack.length < 1) {
            testType = TEST_TYPE.RUN_TEST_PLAN;
        }

        // Start execution (deliberately without awaiting the result!)
        this.stopWatchState.stop();
        this.stopWatchState.reset();

        if (testType === TEST_TYPE.RUN_TEST_PLAN) {
            this.#executeTestPlan({testPlanId});
        } else if (testType === TEST_TYPE.RESUME_TEST_PLAN) {
            this.#executeTestPlan({stackIndex: 0});
        }
    }

    /**
     * Abort still running test plan (if any) and reset internal state.
     */
    async endTestSession() {
        if (this.testPlanStatus === TEST_STATUS.RUNNING) {
            this.testPlanStatus = TEST_STATUS.ABORTED;
            await this.#saveExecutionStatus();

            if (this.#nestingLevel) {
                this.message.type = "info";
                this.message.text = i18n.text?.testPlan?.waitForFinish;

                await eventEmitter.emit("testAbort");   // Cancel running chat completion

                this.#abortExecution = true;
                await new Promise(resolve => this.#executionFinishedCb = resolve);
                this.#abortExecution = false;
                this.#executionFinishedCb = null;

                this.message.type = "";
                this.message.text = "";
            }
        }

        this.testType             = TEST_TYPE.MANUAL_TESTING;
        this.testPlanId           = 0;
        this.testPlanName         = "";
        this.currentStepName      = "";
        this.testPlanStatus       = "";
        this.countdown.active     = false;
        this.countdown.value      = 0;
        this.message.type         = "";
        this.message.text         = "";
        this.#testPlanStack       = [];
        this.#pageReloaded        = false;
        this.#executionFinishedCb = null;
        this.#nestingLevel        = 0;
        this.#abortExecution      = false;

        this.stopWatchState.stop();
        this.stopWatchState.reset();
    }

    /**
     * Actual execution of a test plan. Maintains the call-stack, loads the test steps,
     * executes each step (by raising `testStep` events) and updates the client-side and
     * server-side execution status accordingly.
     *
     * @param {number} stackIndex Stack index to resume previous automated test run
     * @param {number} testPlanId Test plan id to launch a new test plan
     * @param {object} override Overrides for pipeline and chat messages (optional, only when launching new test plan)
     * @returns {Promise<boolean>} `true`, when execution shall continue, `false` when it shall be aborted
     */
    async #executeTestPlan({stackIndex, testPlanId, override}) {
        // Start runtime measurement
        if (!this.stopWatchState.running) {
            console.log(
                i18n.text?.testPlan?.start
                    .replace("$TESTPLAN$", this.testPlanName)
                    .replace("$NOW$", new Date())
            );

            this.stopWatchState.start(i18n.text?.testPlan?.runtime, "bi-stopwatch");
        }

        // Branch into a new test plan: Push it on the call-stack
        // Resume execution: Stack is already restored, recover test plan
        this.#nestingLevel++;

        let keepRunning = true;
        let resumeAfterTestStepId = 0;
        let testSteps;

        if (!testPlanId) {
            testPlanId = this.#testPlanStack[stackIndex].testplan || 0;
            resumeAfterTestStepId = this.#testPlanStack[stackIndex].teststep || 0;
        }

        try {
            testSteps = await this.#testRunState.getTestSteps(testPlanId);
        } catch (error) {
            console.error(error);

            this.message.type = "error";
            this.message.text = error.message || error.toString();

            this.#nestingLevel--;
            return false;
        }

        if (!resumeAfterTestStepId) {
            this.#testPlanStack.push({
                nesting:  this.#nestingLevel,
                testplan: testPlanId,
                teststep: testSteps[0]?.id || 0,
            });
        }

        // Run test steps
        try {
            if (!override) override = {};
            let lastStep = null;

            for (let testStep of testSteps || []) {
                if (testStep.enabled) lastStep = testStep;
            }

            executeTestSteps: for (let testStep of testSteps || []) {
                // Skip previously finished steps when resuming execution
                if (resumeAfterTestStepId) {
                    if (testStep.id !== resumeAfterTestStepId) {
                        continue;
                    } else {
                        if (this.#testPlanStack.length > stackIndex + 1) {
                            keepRunning = await this.#executeTestPlan({stackIndex: stackIndex + 1});
                            if (!keepRunning) break executeTestSteps;
                        }

                        resumeAfterTestStepId = 0;
                        continue;
                    }
                }

                if (!testStep.enabled) continue;

                // Abort execution, if the abort flag is set
                if (this.#abortExecution) {
                    keepRunning = false;
                    break executeTestSteps;
                };

                // Update status and displayed step name
                let stepTypeName     = i18n.text?.testPlan?.stepType[testStep.step_type] || testStep.step_type;
                let stepParameters   = testStep._parameters_str || "";

                if (stepParameters) {
                    this.currentStepName = `${stepTypeName} – ${stepParameters}`;
                } else {
                    this.currentStepName = stepTypeName;
                }

                this.testPlanStatus = TEST_STATUS.RUNNING;

                this.#testPlanStack.at(-1).teststep = testStep.id;
                await this.#saveExecutionStatus();

                // Execute step
                if (!this.#abortExecution) {
                    switch (testStep.step_type) {
                        case "RUN_TESTPLAN": {
                            let override1 = Object.assign({}, override);

                            if (testStep.override) {
                                if (testStep.temperature)   override1.temperature   = testStep.temperature;
                                if (testStep.no_repetition) override1.no_repetition = testStep.no_repetition;
                                if (testStep.sampling)      override1.sampling      = testStep.sampling;
                                if (testStep.max_tokens)    override1.max_tokens    = testStep.max_tokens;
                                if (testStep.timeout)       override1.timeout       = testStep.timeout;
                            }

                            keepRunning = await this.#executeTestPlan({testPlanId: testStep.callee, override: override1});
                            if (!keepRunning) break executeTestSteps;

                            break;
                        }

                        case "LOAD_MODEL":
                        case "START_TESTRUN": {
                            let eventData = Object.assign({}, testStep);

                            eventData.engine_id = this.backendId;

                            await eventEmitter.emit("testStep", eventData);
                            break;
                        }

                        case "RUN_PIPELINE": {
                            let eventData = Object.assign({}, testStep);

                            if (override?.max_tokens) eventData.max_tokens = override.max_tokens;
                            if (override?.timeout)    eventData.timeout    = override.timeout;

                            await eventEmitter.emit("testStep", eventData);
                            break;
                        }

                        case "CHAT_MESSAGE": {
                            let eventData = Object.assign({}, testStep);
                            eventData.test_step = testStep.id;

                            if (override?.temperature)   eventData.temperature   = override.temperature;
                            if (override?.no_repetition) eventData.no_repetition = override.no_repetition;
                            if (override?.sampling)      eventData.sampling      = override.sampling;
                            if (override?.max_tokens)    eventData.max_tokens    = override.max_tokens;
                            if (override?.timeout)       eventData.timeout       = override.timeout;

                            await eventEmitter.emit("testStep", eventData);
                            break;
                        }

                        default:
                            await eventEmitter.emit("testStep", testStep);
                    }
                }

                // Delay next step and show countdown
                if (!this.#abortExecution && testStep.post_delay) {
                    for (let i = Math.ceil(Math.abs(testStep.post_delay)); i >= 0; i--) {
                        this.countdown.active = true;
                        this.countdown.value  = i;

                        await new Promise(resolve => window.setTimeout(resolve, 1000));
                    }

                    this.countdown.active = false;
                }

                // Force FINISHED status after the last step
                if (this.#nestingLevel === 1 && testStep === lastStep) {
                    testStep.new_status = TEST_STATUS.RUNNING;
                }

                // Interrupt execution, if forced by the step definition
                if (testStep.new_status && testStep.new_status !== TEST_STATUS.RUNNING) {
                    this.testPlanStatus = testStep.new_status;

                    if (testStep.new_status === TEST_STATUS.PAUSED) {
                        // If execution is paused, the stack will not unwind and therefore no updated
                        // status will be saved before leaving the method. In that case, save the status
                        // here, so that execution can later be resumed from the existing stack.
                        await this.#saveExecutionStatus();
                    } else if (testStep.new_status === TEST_STATUS.ABORTED) {
                        this.#abortExecution = true;
                    }

                    break executeTestSteps;
                }
            }
        } catch (error) {
            console.error(error);

            this.message.type = "error";
            this.message.text = error.message || error.toString();

            this.#abortExecution = true;
            keepRunning = false;
        }

        // Pop stack and update test status, unless execution is paused only.
        // Because in that case it could be resumed later from the existing stack.
        if (this.testPlanStatus !== TEST_STATUS.PAUSED) {
            this.#testPlanStack.pop();
            this.#nestingLevel--;

            if (this.#testPlanStack.length === 0 || this.#nestingLevel < 1) {
                this.#testPlanStack = [];
                this.#nestingLevel  = 0;
                this.testPlanStatus = this.#abortExecution ? TEST_STATUS.ABORTED : TEST_STATUS.FINISHED;

                try {
                    await this.#saveExecutionStatus();

                    if (this.#executionFinishedCb) {
                        this.#executionFinishedCb();
                    } else {
                        // Orderly end session and return to start screen when no other test plan is started.
                        // Since the test status has already been changed above, all this does is to reset
                        // the `testRunState` state variables and go back to the welcome screen.
                        this.#testRunState.endTestSession();
                    }
                } catch (error) {
                    console.error(error);

                    this.message.type = "error";
                    this.message.text = error.message || error.toString();
                }
            }
        }

        // Stop runtime measurement
        if (this.testPlanStatus !== TEST_STATUS.RUNNING) {
            console.log(
                i18n.text?.testPlan?.end
                    .replace("$TESTPLAN$", this.testPlanName)
                    .replace("$NOW$", new Date())
                    .replace("$RUNTIME$", this.stopWatchState.measurements[0].formatted)
                    .replace("$STATUS$", this.testPlanStatus)
            );

            this.stopWatchState.stop();
        }

        return keepRunning;
    }

    /**
     * Save current execution status on the server.
     */
    async #saveExecutionStatus() {
        await this.#testClient.saveTestStatus({
            testplan:  this.testPlanId,
            engine_id: this.backendId,
            status:    this.testPlanStatus,
            stack:     this.#testPlanStack,
        });
    }
}
