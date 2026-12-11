/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import eventEmitter            from "../../utils/EventEmitter.js";
import { getLocalStorageItem } from "../../utils/LocalStorage.js";
import { setLocalStorageItem } from "../../utils/LocalStorage.js";

/**
 * 
 */
export default class TestRunner {
    #testState  = null;
    #testClient = null;

    /**
     * Register event listener.
     */
    constructor(testState, testClient) {
        this.#testState  = testState;
        this.#testClient = testClient;

        eventEmitter.addListener("testEvent", this.onTestEvent.bind(this));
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
