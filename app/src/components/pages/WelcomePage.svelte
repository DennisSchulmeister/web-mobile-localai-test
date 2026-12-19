<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
Welcome page to choose the language and set the test execution and test
recording options.
-->

<script>
    import {onMount}             from "svelte";
    import i18n                  from "../../state/i18n.svelte.js";
    import navigationState       from "../../state/NavigationState.svelte.js";
    import {getLocalStorageItem} from "../../utils/LocalStorage.js";
    import {setLocalStorageItem} from "../../utils/LocalStorage.js";

    import VerifyAccessCodeForm  from "./welcome/VerifyAccessCodeForm.svelte";
    import ChooseTestPlanForm    from "./welcome/ChooseTestPlanForm.svelte";
    import CreateTestRunForm     from "./welcome/CreateTestRunForm.svelte";

    onMount(async () => {
        navigationState.pageTitle      = "";
        navigationState.header         = false;
        navigationState.backLink       = false;
        navigationState.currentSubPage = "";
        navigationState.subPages       = [];
    });

    const OPTIONS = {
        FORM_VERIFY_ACCESS_CODE: "FORM_VERIFY_ACCESS_CODE",
        FORM_CHOOSE_TEST_PLAN:   "FORM_CHOOSE_TEST_PLAN",
        FORM_CREATE_TEST_RUN:    "FORM_CREATE_TEST_RUN",
    };

    let currentForm     = $state(OPTIONS.FORM_VERIFY_ACCESS_CODE);
    let accessCode      = $state(getLocalStorageItem("WelcomePage.accessCode", ""));
    let testType        = $state("");
    let testPlanId      = $state(0);
    let backendId       = $state("");
    let remarks         = $state(null);
    let saveBackendInfo = $state(null);

    $effect(() => {
        setLocalStorageItem("WelcomePage.accessCode", accessCode);
    });
</script>

<div id="page">
    <h1>{i18n.text.welcomePage?.title}</h1>

    {#if currentForm === OPTIONS.FORM_VERIFY_ACCESS_CODE}
        <VerifyAccessCodeForm
            OPTIONS          = {OPTIONS}
            bind:currentForm = {currentForm}
            bind:accessCode  = {accessCode}
        />
    {:else if currentForm === OPTIONS.FORM_CHOOSE_TEST_PLAN}
        <ChooseTestPlanForm
            OPTIONS              = {OPTIONS}
            bind:currentForm     = {currentForm}
            bind:testType        = {testType}
            bind:testPlanId      = {testPlanId}
            bind:backendId       = {backendId}
            bind:remarks         = {remarks}
            bind:saveBackendInfo = {saveBackendInfo}
        />
    {:else if currentForm === OPTIONS.FORM_CREATE_TEST_RUN}
        <CreateTestRunForm
            OPTIONS          = {OPTIONS}
            bind:currentForm = {currentForm}
            testType         = {testType}
            testPlanId       = {testPlanId}
            backendId        = {backendId}
            remarks          = {remarks}
            saveBackendInfo  = {saveBackendInfo}
        />
    {/if}
</div>

<style>
    #page {
        flex: 1;

        display: flex;
        flex-direction: column;
        justify-content: space-between;

        /* https://pixabay.com/illustrations/cubes-choice-one-yellow-light-2492010/ */
        background-image: url(welcome.jpg);
        background-size: cover;
        background-position: center;
        background-attachment: fixed;

        padding: var(--content-padding);
    }

    h1 {
        color: var(--color4);
        font-size: 250%;
        text-align: center;
        margin-top: 4em;
    }
</style>
