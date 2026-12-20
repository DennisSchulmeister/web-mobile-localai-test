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

/**
 * Well-known routes to automatically navigate to when test sessions
 * start and end.
 */
export const WELL_KNOWN_ROUTES = {
    /**
     * Welcome page. Called when a test session ends. This shows the form for
     * starting a new test session.
     */
    WELCOME_PAGE: "#/",

    /**
     * Regular start page of the application. Called when a test session starts.
     */
    APP_START_PAGE: "#/index",
};

/**
 * Execute "Page Navigation" test steps.
 */
eventEmitter.addListener("testStep", async (eventName, eventData) => {
    switch (eventData.step_type) {
        case "PAGE_NAVIGATION":
            if (!eventData.page_url) return;
            location.hash = eventData.page_url;
            break;
    }
});

/**
 * End test session when returning to the welcome page and record navigation
 * events otherwise.
 */
let prevPageUrl = "";

window.addEventListener("hashchange", async () => {
    let pageUrl = location.hash || WELL_KNOWN_ROUTES.WELCOME_PAGE;

    if (pageUrl === prevPageUrl) return;
    prevPageUrl = pageUrl;

    if (pageUrl === WELL_KNOWN_ROUTES.WELCOME_PAGE) {
        // Raise event to avoid circular import! Clear test session state to prevent
        // logging events for previous testrun when the application is restarted.
        await eventEmitter.emit("endTestSession");
    } else {
        await eventEmitter.emit("testEvent", {
            event: "page_navigation",
            errors: [],
            data:   {page_url: pageUrl},
        });
    }
});

location.hash = "/";        // Trigger hashchange to app start

// Route: Welcome page
routes.set("/", wrap({
    asyncComponent: () => import("./pages/WelcomePage.svelte"),
}));

// Route: Home page with sub-pages
routes.set(/^\/(index|search|chat|info)$/, wrap({
    asyncComponent: () => import("./pages/HomePage.svelte"),
}));

// Route: Text page with sub-pages
routes.set(/^\/page\/(.*)\/(content|summary|qa|translation|chat)$/, wrap({
    asyncComponent: () => import("./pages/TextPage.svelte"),
}));

// Route: 404 error
routes.set("*", wrap({
    asyncComponent: () => import("./pages/NotFoundPage.svelte"),
}));
