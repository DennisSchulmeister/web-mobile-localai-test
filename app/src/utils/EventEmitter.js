/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Simple and incomplete reimplementation of Node's `EventEmitter` class. Unlike the original
 * this one handles asynchronous event handlers more gracefully. If an event handler is async,
 * no other event handler will be called until the handler's promise resolves, making `emit()`
 * itself async. Event handlers always run in the order in which they were registered and have
 * always finished running by the time the `emit` function resolves. Likewise, exceptions
 * thrown in the event handlers must be caught by the sender.
 * 
 * **NOTE:** The events raised here are not to be confused with the test events to be logged
 * on the server. This class is rather a generic implementation of the GoF observer pattern
 * used to decouple parts of the application, even though it IS used to manage test events.
 */
class AsyncEventEmitter {
    /**
     * Subscriptions by event name. Key is the event name, value an array of objects with the
     * following properties:
     * 
     * - `callback`: Callback function
     * - `once`: Boolean to indicate a one-time subscription
     * 
     * The callback receives two parameters with the event name and data.
     */
    #subscriptions = {};

    /**
     * Emit a new event and immediately run all subscribed event handlers. Await this method,
     * if you need to be sure that all event handlers have finished execution.
     *
     * @param {string} event Event name
     * @param {any} data Event data
     */
    async emit(event, data) {
        if (!(event in this.#subscriptions)) return;

        let remaining = [];

        for (let subscription of this.#subscriptions[event]) {
            if (!subscription.once) {
                remaining.push(subscription);
            }

            await subscription.callback(event, data);
        }

        this.#subscriptions[event] = remaining;
    }

    /**
     * Subscribe a new event handler callback function. The function will be called every
     * time when the event is emitted.
     *
     * @param {string} event Event name
     * @param {Function} callback Callback function
     */
    addListener(event, callback) {
        if (!event) return;
        if (!(event in this.#subscriptions)) this.#subscriptions[event] = [];

        this.#subscriptions[event].push({callback, once: false});
    }

    /**
     * Subscribe a one-off event handler callback function. The function will only be called
     * once the next time the event is emitted. After that the subscription will be removed.
     *
     * @param {string} event Event name
     * @param {function} callback Callback function
     */
    once(event, callback) {
        if (!event) return;
        if (!(event in this.#subscriptions)) this.#subscriptions[event] = [];

        this.#subscriptions[event].push({callback, once: true});
    }

    /**
     * Remove a previously registered event handler callback function.
     *
     * @param {string} event Event name
     * @param {Function} callback Callback function
     */
    removeListener(event, callback) {
        if (!event) return;
        if (!(event in this.#subscriptions)) return;

        this.#subscriptions[event] = this.#subscriptions[event].filter(e => e.callback !== callback);
    }
}

export default new AsyncEventEmitter();
