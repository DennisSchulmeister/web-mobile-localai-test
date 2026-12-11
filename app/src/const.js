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
     * Automated testing by resuming an interrupted test plan. Normally, a test plan
     * gets interrupted deliberately through a succession of a `StopTestRun` step
     * followed by a `StartTestRun` step with the `manual_start` flag set.
     */
    RESUME_TEST_PLAN: "RESUME_TEST_PLAN",
};

/**
 * Reason why inference has stopped. Mirrored from server model class `StopReason`.
 */
export const STOP_REASON = {
    /**
     * Generation successfully finished
     */
    FINISHED: "FINISHED",

    /**
     * Generation manually stopped
     */
    MANUAL: "MANUAL",

    /**
     * Maximum number of tokens reached
     */
    MAX_TOKENS: "MAX_TOKENS",

    /**
     * Timeout exceeded
     */
    TIMEOUT: "TIMEOUT",
}
