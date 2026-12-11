/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

import {wrap} from "svelte-spa-router/wrap";
import eventEmitter from "../utils/EventEmitter.js";

const routes = new Map();
export default routes;

// Record navigation events
let prevPageUrl = "";

window.addEventListener("hashchange", async () => {
    let pageUrl = location.hash || "#/";
    
    if (pageUrl === prevPageUrl) return;
    prevPageUrl = pageUrl;

    await eventEmitter.emit("testEvent", {
        event: "page_navigation",
        errors: [],
        data:   {page_url: pageUrl},
    });
});

// Welcome page
routes.set("/", wrap({
    asyncComponent: () => import("./pages/WelcomePage.svelte"),
}));

// Home page with subpages
routes.set(/^\/(index|search|chat|info)$/, wrap({
    asyncComponent: () => import("./pages/HomePage.svelte"),
}));

// Text page with subpages
routes.set(/^\/page\/(.*)\/(content|summary|qa|translation|chat)$/, wrap({
    asyncComponent: () => import("./pages/TextPage.svelte"),
}));

// 404 error
routes.set("*", wrap({
    asyncComponent: () => import("./pages/NotFoundPage.svelte"),
}));
