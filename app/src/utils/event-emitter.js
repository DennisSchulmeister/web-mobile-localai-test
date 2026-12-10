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
 * itself async. This gives stricter guarantees over the sequencing of the event handlers, which
 * will **always** be executed in the order of registration.
 */
export class AsyncEventEmitter {
    /**
     * Subscriptions by event name. Key is the event name, value an array of objects with the
     * following properties:
     * 
     * - `callback`: Callback function, receiving an event object as first parameter
     * - `once`: Boolean to indicate a one-time subscription
     */
    #subscriptions = {};

    /**
     * Emit a new event and immediately run all subscribed event handlers. Await this method,
     * if you need to be sure that all event handlers have finished execution.
     *
     * @param {string} event Event name
     */
    async emit(event) {
        if (!event in this.#subscriptions) return;

        let remaining = [];

        for (let subscription of this.#subscriptions[event]) {
            if (subscription.event !== event) {
                remaining.push(subscription);
                continue;
            } else if (!subscription.once) {
                remaining.push(subscription);
            }

            await subscription.callback();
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
        if (!event in this.#subscriptions) this.#subscriptions = [];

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
        if (!event in this.#subscriptions) this.#subscriptions = [];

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
        if (!event in this.#subscriptions) this.#subscriptions = [];

        this.#subscriptions[event] = this.#subscriptions[event].filter(e => e.callback !== callback);
    }
}
