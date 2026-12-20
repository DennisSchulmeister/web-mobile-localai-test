/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {setLocalStorageItem} from "../utils/LocalStorage.js";
import {getLocalStorageItem} from "../utils/LocalStorage.js";

/**
 * Language and translated texts.
 */
class I18N {
    /**
     * Available languages
     */
    languages = {
        de: "Deutsch",
        en: "English",
    };

    /**
     * Current language
     */
    language = $state(getLocalStorageItem("i18n.language", "en"));

    /**
     * Texts have been loaded.
     */
    #initialized   = false;
    #initResolveCb = null;

    /**
     * Shadow copy of the text catalogue to prevent flickering when the
     * language is changed.
     */
    #text = $state({});

    /**
     * Text catalogue
     */
    text = $derived.by(() => {
        let result = this.#text;
        setLocalStorageItem("i18n.language", this.language);

        import(`./i18n/${this.language}.js`).then(module => {
            for (let key of Object.keys(module.default)) {
                result[key] = module.default[key];
            }

            this.initialized = true;
            if (this.#initResolveCb) this.#initResolveCb();
        });

        return result;
    });

    /**
     * Web Worker: Make sure that texts are loaded before first access.
     */
    async init() {
        let _ = this.text;

        await new Promise(resolve => {
            this.#initResolveCb = resolve;
        });

        this.#initResolveCb = null;
    }
};

export default new I18N();
