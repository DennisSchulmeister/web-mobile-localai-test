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
    import {onMount}            from "svelte";
    import testRunAPI           from "../../api/TestRun.svelte.js";
    import navigationState      from "../../state/NavigationState.svelte.js";
    import i18n                 from "../../state/i18n.svelte.js";

    import VerifyAccessCodeStep from "./welcome/VerifyAccessCodeStep.svelte";
    import ChooseTestPlanStep   from "./welcome/ChooseTestPlanStep.svelte";
    import CreateTestRunStep    from "./welcome/CreateTestRunStep.svelte";

    onMount(async () => {
        navigationState.pageTitle      = "";
        navigationState.header         = false;
        navigationState.backLink       = false;
        navigationState.currentSubPage = "";
        navigationState.subPages       = [];

        await testRunAPI.saveEvent("stop_test_run", {status: "SUCCESS"});
    });

    const STEPS = {
        STEP_VERIFY_ACCESS_CODE: 1,
        STEP_CHOOSE_TEST_PLAN:   2,
        STEP_CREATE_TEST_RUN:    3,
        START_APPLICATION_URL:   "#/index",
    };

    let currentStep = $state(STEPS.STEP_VERIFY_ACCESS_CODE);
    let accessCode  = $state("");
</script>

<div id="page">
    <h1>{i18n.text.welcomePage?.title}</h1>

    {#if currentStep === STEPS.STEP_VERIFY_ACCESS_CODE}
        <VerifyAccessCodeStep
            STEPS            = {STEPS}
            bind:accessCode  = {accessCode}
            bind:currentStep = {currentStep}
        />
    {:else if currentStep === STEPS.STEP_CHOOSE_TEST_PLAN}
        <ChooseTestPlanStep
            STEPS            = {STEPS}
            bind:currentStep = {currentStep}
        />
    {:else if currentStep === STEPS.STEP_CREATE_TEST_RUN}
        <CreateTestRunStep
            STEPS            = {STEPS}
            bind:currentStep = {currentStep}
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
