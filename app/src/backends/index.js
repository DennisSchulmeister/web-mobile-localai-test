/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import AndroidBackend            from "./AndroidBackend.js";
import TransformersMainBackend   from "./transformers/TransformersMainBackend.js";
import TransformersWorkerBackend from "./transformers/TransformersWorkerBackend.js";

let backendClasses      = [AndroidBackend, TransformersMainBackend, TransformersWorkerBackend];
const supportedBackends = [];

for (let backendClass of backendClasses) {
    let backend = new backendClass();

    if (backend.isSupported) {
        supportedBackends.push(backend);
        console.log(`${backend.id}: ${JSON.stringify(await backend.devices)}`);
    }
}

export default supportedBackends;
