/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Available testing strategies.
 */
export const TEST_TYPE = {
    /**
     * Manual testing with no automated test plan execution.
     */
    MANUAL_TESTING: "MANUAL_TESTING",

    /**
     * Automated testing via pre-defined test plan. A new test run will be started
     * following all steps defined in the test plan. Execution status will be reset
     * and the test plan will always be executed from the start.
     */
    RUN_TEST_PLAN: "RUN_TEST_PLAN",

    /**
     * Automated testing by resuming an interrupted test plan. The execution context
     * will be restored from the server-side test status.
     */
    RESUME_TEST_PLAN: "RESUME_TEST_PLAN",
};

/**
 * Constants for test plan execution status
 */
export const TEST_STATUS = {
    /**
     * Test is currently running
     */
    RUNNING: "RUNNING",

    /**
     * Test plan waiting for manual restart
     */
    PAUSED: "PAUSED",

    /**
     * All tests have been executed
     */
    FINISHED: "FINISHED",

    /**
     * Test plan was aborted before execution finished
     */
    ABORTED: "ABORTED",
};

/**
 * Reason why a test run stopped
 */
export const TEST_STOP_REASON = {
    /**
     * Test finished
     */
    FINISHED: "FINISHED",

    /**
     * Test manually aborted
     */
    ABORTED: "ABORTED",

    /**
     * Application closed or crashed
     */
    APP_CLOSED: "APP_CLOSED"
}

/**
 * Constants for test step status
 */
export const STEP_STATUS = {
    /**
     * Step is currently running
     */
    RUNNING: "RUNNING",

    /**
     * Step successfully finished,
     */
    SUCCESS: "SUCCESS",

    /**
     * Step aborted due to error.
     */
    ERROR: "ERROR",
};
