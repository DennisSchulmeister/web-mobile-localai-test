/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import i18n            from "./i18n.svelte.js";
import {formatInteger} from "../utils/formatter.js";
import {formatNumber}  from "../utils/formatter.js";
import {formatSeconds} from "../utils/formatter.js";

/**
 * Helper class for calculating common statistics such as tokens per second
 * during text generation. The statistics can be displayed in the UI with the
 * `StopWatch` component.
 */
export default class TextGenerationStatsState {
    /**
     * All statistics as a list for the `StopWatch` component.
     */
    values = $state([
        {
            name:      i18n.text.textGenerationStats?.numberTokens,
            icon:      "bi-braces",
            value:     0,
            formatted: "",
        },
        {
            name:      i18n.text.textGenerationStats?.firstToken,
            icon:      "bi-stopwatch",
            value:     0.0,
            formatted: "",
        },
        {
            name:      i18n.text.textGenerationStats?.tokensPerSecond,
            icon:      "bi-speedometer",
            value:     0.0,
            formatted: "",
        },
    ]);

    /**
     * Total number of tokens and tokens/second in subsequent, discrete time frames.
     * Entries are objects of the following shape:
     *
     * ```js
     * {
     *     timestamp:           0.0,    // Absolute starting time of the time frame
     *     startTime:           0.0,    // Seconds since start of measurement
     *     windowSize:          0.0,    // Length of the time frame in seconds
     *     numberTokens:        0,      // Number of tokens within time frame
     *     tokensPerSec:        0.0,    // Tokens/second within time frame
     *     runningNumberTokens: 0,      // Total number of tokens so far
     *     runningTokensPerSec: 0.0,    // Tokens/second over all time frames
     * }
     * ```
     */
    timeFrames = [];

    /**
     * Number of generated tokens
     */
    numberTokens = this.values[0];

    /**
     * Time in seconds until the first token
     */
    timeToFirstToken = this.values[1];

    /**
     * Generated tokens per second (excluding prompt processing and therefore
     * measured only after the first token).
     */
    tokensPerSec = this.values[2];

    /**
     * Maximum length of teach time frame in milliseconds.
     */
    #timeFrameMaxMs = 2000;

    /**
     * Timestamps and counters for calculating statistics
     */
    #startedAt    = 0;
    #firstTokenAt = 0;
    #lastTokenAt  = 0;
    #tokenCount   = 0;

    /**
     * Start a new measurement.
     * @returns {this} Fluent API
     */
    start() {
        this.#startedAt    = performance.now();
        this.#firstTokenAt = 0;
        this.#lastTokenAt  = 0;
        this.#tokenCount   = 0;
        this.timeFrames    = [];

        for (let value of this.values) {
            value.value     = 0.0;
            value.formatted = "";
        }

        return this;
    }

    /**
     * Update the measurement when new tokens are available. To save processing time,
     * `recalc` controls whether only the internal counters are updated or all metrics
     * are recalculated.
     *
     * @param {Array} numTokens Number of tokens generated in the meantime
     * @param {boolean} recalc Recalculate all metrics
     * @returns {this} Fluent API
     */
    update(numTokens, recalc) {
        let now = performance.now();

        if (numTokens) {
            if (this.#firstTokenAt == 0) this.#firstTokenAt = now;

            this.#lastTokenAt  = now;
            this.#tokenCount  += numTokens;

            if (this.#timeFrameMaxMs && this.timeFrames.length < 1) {
                this.timeFrames.push({
                    timestamp:           now,
                    startTime:           (now - this.#startedAt) / 1000.0,
                    windowSize:          this.#timeFrameMaxMs / 1000.0,
                    numberTokens:        0,
                    tokensPerSec:        0.0,
                    runningNumberTokens: 0,
                    runningTokensPerSec: 0.0,
                });
            }
        }

        if (this.timeFrames.length > 0) {
            let timeFrame;
            let nextTimestamp;

            while (true) {
                timeFrame     = this.timeFrames.at(-1);
                nextTimestamp = timeFrame.timestamp + this.#timeFrameMaxMs;

                if (nextTimestamp <= now) {
                    let duration = nextTimestamp - this.#firstTokenAt;

                    this.timeFrames.push({
                        timestamp:           nextTimestamp,
                        startTime:           (nextTimestamp - this.#startedAt) / 1000.0,
                        windowSize:          this.#timeFrameMaxMs / 1000.0,
                        numberTokens:        0,
                        tokensPerSec:        0.0,
                        runningNumberTokens: timeFrame.runningNumberTokens,
                        runningTokensPerSec: (duration > 0 ) ? timeFrame.runningNumberTokens / (duration / 1000.0) : 0.0,
                    });
                } else {
                    break;
                }
            }

            let duration = this.#lastTokenAt - this.#firstTokenAt;

            timeFrame.windowSize           = (this.#lastTokenAt - timeFrame.timestamp) / 1000.0;
            timeFrame.numberTokens        += numTokens;
            timeFrame.runningNumberTokens += numTokens;
            timeFrame.tokensPerSec         = (timeFrame.windowSize > 0) ? timeFrame.numberTokens / timeFrame.windowSize : 0.0;
            timeFrame.runningTokensPerSec  = (duration > 0) ? timeFrame.runningNumberTokens / (duration / 1000.0) : 0.0;
        }

        if (recalc) this.#recalc();
        return this;
    }

    /**
     * Stop the measurement.
     * @returns {this} Fluent API
     */
    stop() {
        this.#recalc();
        return this;
    }

    /**
     * Recalculate metrics displayed in the UI.
     */
    #recalc() {
        this.numberTokens.value     = this.#tokenCount;
        this.numberTokens.formatted = formatInteger(this.numberTokens.value);

        if (this.#firstTokenAt) {
            this.timeToFirstToken.value     = (this.#firstTokenAt - this.#startedAt);
            this.timeToFirstToken.formatted = formatSeconds(this.timeToFirstToken.value);
        }

        let duration = this.#lastTokenAt - this.#firstTokenAt;

        if (duration && this.#tokenCount) {
            this.tokensPerSec.value     = this.#tokenCount / (duration / 1000.0);
            this.tokensPerSec.formatted = formatNumber(this.tokensPerSec.value);
        }
    }
}
