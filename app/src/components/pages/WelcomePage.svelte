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
    import testRunState          from "../../state/TestRunState.svelte.js";
    import {TEST_STOP_REASON}    from "../../state/TestRunState.svelte.js";
    import {getLocalStorageItem} from "../../utils/LocalStorage.js";
    import {setLocalStorageItem} from "../../utils/LocalStorage.js";
    
    import VerifyAccessCodeStep  from "./welcome/VerifyAccessCodeStep.svelte";
    import ChooseTestPlanStep    from "./welcome/ChooseTestPlanStep.svelte";
    import CreateTestRunStep     from "./welcome/CreateTestRunStep.svelte";

    onMount(async () => {
        navigationState.pageTitle      = "";
        navigationState.header         = false;
        navigationState.backLink       = false;
        navigationState.currentSubPage = "";
        navigationState.subPages       = [];

        // TODO: TEST_STOP_REASON.ABORTED when a test plan was still running
        // TODO: Prevent navigation while generation is running possible??
        await testRunState.stopTestRun(TEST_STOP_REASON.FINISHED);
    });

    const OPTIONS = {
        STEP_VERIFY_ACCESS_CODE: "STEP_VERIFY_ACCESS_CODE",
        STEP_CHOOSE_TEST_PLAN:   "STEP_CHOOSE_TEST_PLAN",
        STEP_CREATE_TEST_RUN:    "STEP_CREATE_TEST_RUN",
        START_APPLICATION_URL:   "#/index",
    };

    let currentStep     = $state(OPTIONS.STEP_VERIFY_ACCESS_CODE);
    let accessCode      = $state(getLocalStorageItem("WelcomePage.accessCode", ""));
    let testType        = $state("");
    let testPlanId      = $state(0);
    let remarks         = $state(null);
    let saveBackendInfo = $state(null);

    $effect(() => {
        setLocalStorageItem("WelcomePage.accessCode", accessCode);
    });
</script>

<div id="page">
    <h1>{i18n.text.welcomePage?.title}</h1>

    {#if currentStep === OPTIONS.STEP_VERIFY_ACCESS_CODE}
        <VerifyAccessCodeStep
            OPTIONS          = {OPTIONS}
            bind:accessCode  = {accessCode}
            bind:currentStep = {currentStep}
        />
    {:else if currentStep === OPTIONS.STEP_CHOOSE_TEST_PLAN}
        <ChooseTestPlanStep
            OPTIONS              = {OPTIONS}
            bind:testType        = {testType}
            bind:testPlanId      = {testPlanId}
            bind:currentStep     = {currentStep}
            bind:remarks         = {remarks}
            bind:saveBackendInfo = {saveBackendInfo}
        />
    {:else if currentStep === OPTIONS.STEP_CREATE_TEST_RUN}
        <CreateTestRunStep
            OPTIONS          = {OPTIONS}
            testType         = {testType}
            testPlanId       = {testPlanId}
            bind:currentStep = {currentStep}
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
