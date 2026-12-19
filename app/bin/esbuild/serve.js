/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as esbuild  from "esbuild";
import esbuildSvelte from "esbuild-svelte";

// Main bundle
let config = {
    bundle:    true,
    splitting: true,
    minify:    false,
    sourcemap: true,
    format:    "esm",

    mainFields: ["svelte", "browser", "module", "main"],
    conditions: ["svelte", "browser"],
    logLevel:   "info",

    plugins: [
        esbuildSvelte({
            compilerOptions: {
                experimental: {
                    async: true,
                },
                compatibility: {
                    componentApi: 5
                },
                customElement: true,
            },
        }),
    ],

    loader: {
        ".svg":   "text",
        ".ttf":   "dataurl",
        ".woff":  "dataurl",
        ".woff2": "dataurl",
        ".eot":   "dataurl",
        ".jpg":   "dataurl",
        ".png":   "dataurl",
        ".gif":   "dataurl",
    }
};

let indexCtx = await esbuild.context({
    ...config,
    entryPoints: [`src/index.js`],
    outdir:      "static/_bundle/index/",
});

// Transformer.js backend web worker
let workerCtx = await esbuild.context({
    ...config,
    entryPoints: [`src/backends/transformers/worker.js`],
    outfile:     "static/_bundle/worker/transformers.js",
    splitting:   false,
});

await workerCtx.watch();

let { host, port } = await indexCtx.serve({
    servedir: "static",
    port: 8888,
});

console.log(`Listening on ${host}:${port}`);
