<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
Second step: Choose test plan. Here the user can either resume execution of a
paused test plan, choose a new test plan to start or choose no test plan at all
for manual testing. In either case the next step will be the start test run step.
-->

<script>
    import MarkdownIt     from 'markdown-it'
    import {onMount}      from "svelte";

    import IconText       from "../../basic/IconText.svelte";

    import i18n           from "../../../state/i18n.svelte.js";
    import testRunState   from "../../../state/TestRunState.svelte.js";
    import {TEST_STATUS}  from "../../../state/TestRunState.svelte.js";
    import {TEST_TYPE}    from "../../../state/TestRunState.svelte.js";
    import backends       from "../../../backends/index.js";

    let {
        OPTIONS,
        currentForm     = $bindable(),
        testType        = $bindable(),
        testPlanId      = $bindable(),
        backendId       = $bindable(),
    } = $props();

    let testPlans    = $state([]);
    let testStatuses = $state([]);
    let errorMessage = $state("");
    let testTypes    = $state([]);
    let statusText   = $state({status: "", nextStep: "", timestamp: ""});

    /**
     * Fetch data and determine initial field values.
     */
    onMount(async () => {
        try {
            // Fetch test plans and their execution status
            testPlans    = await testRunState.getAvailableTestPlans();
            testStatuses = await testRunState.getTestStatus();

            testPlans = testPlans.sort((a, b) => {
                if (a.name === b.name) return 0;
                if (a.name < b.name) return -1;
                return 1;
            });

            testStatuses = testStatuses.sort((a, b) => {
                let timestampA = new Date(a.timestamp);
                let timestampB = new Date(b.timestamp);

                if (timestampA === timestampB) return 0;
                if (timestampA < timestampB) return -1;
                return 1;
            });

            // Determine available options and initial field values
            if (testPlans.length < 1) {
                currentForm = OPTIONS.FORM_CREATE_TEST_RUN;
                return;
            }

            testTypes.push(TEST_TYPE.MANUAL_TESTING);
            testTypes.push(TEST_TYPE.RUN_TEST_PLAN);

            if (testStatuses.some(e => e.status === TEST_STATUS.PAUSED)) {
                testTypes.push(TEST_TYPE.RESUME_TEST_PLAN);
                testType = TEST_TYPE.RESUME_TEST_PLAN;
            } else {
                testType = TEST_TYPE.RUN_TEST_PLAN;
            }
        } catch (error) {
            console.error(error);
            errorMessage = error.message || error.toString();
        }
    });

    /**
     * Filter test plans suitable for the selected test type.
     */
    let testPlanChoices = $derived.by(() => {
        let result = [];

        switch (testType) {
            case TEST_TYPE.RUN_TEST_PLAN:
                result = testPlans;
                break;
            case TEST_TYPE.RESUME_TEST_PLAN:
                for (let testStatus_ of testStatuses.filter(e => e.status === TEST_STATUS.PAUSED) || []) {
                    let testPlan_ = testPlans.find(e => e.id === testStatus_.testplan);
                    if (testPlan_) result.push(testPlan_);
                }

                break;
        }

        return result;
    });

    /**
     * Update test plan selection when the test type changes.
     */
    $effect(() => {
        switch (testType) {
            case TEST_TYPE.RUN_TEST_PLAN:
                testPlanId = testPlanChoices[0]?.id || null;
                break;
            case TEST_TYPE.RESUME_TEST_PLAN:
                testPlanId = testStatuses.find(e => e.status === TEST_STATUS.PAUSED)?.testplan || null;
                break;
            default:
                testPlanId = null;
        }
    });

    /**
     * Update visible test plan details when a new test plan is selected.
     */
    let testPlan = $derived.by(() => {
        if (!testPlanId) return {};
        if (!testPlans.length) return {};

        let result = testPlans.find(e => e.id === testPlanId);
        return result;
    });

    /**
     * Update available backends when a new test plan is selected.
     */
    let backendChoices = $derived.by(() => {
        let result     = [];
        let backendIds = testPlan?.engine_ids?.split(",").map(e => e.trim()) || [];

        for (let backendId of backendIds) {
            for (let backend of backends) {
                if (backend.id !== backendId) continue;

                if (testType === TEST_TYPE.RESUME_TEST_PLAN) {
                    if (!testStatuses.some(
                        e => e.testplan  === testPlanId
                          && e.status    === TEST_STATUS.PAUSED
                          && e.engine_id === backend.id
                    )) {
                        continue;
                    }
                }

                result.push({id: backend.id, name: backend.name});
            }
        }

        return result;
    });

    /**
     * Pre-select first available backend.
     */
    $effect(() => {
        if (backendId && backendChoices.some(e => e.id === backendId)) {
            return;
        }

        backendId = backendChoices?.[0]?.id || "";
    });

    /**
     * Update visible test status when a new test plan is selected.
     */
    $effect(async () => {
        statusText.status    = "";
        statusText.nextStep  = "";
        statusText.timestamp = "";

        if (testType === TEST_TYPE.MANUAL_TESTING) return;
        if (!testPlanId) return;

        let nextStep;

        if (testType === TEST_TYPE.RUN_TEST_PLAN) {
            nextStep = await testRunState.getNextTestStep(testPlanId);
        } else {
            let testStatus = (testType === TEST_TYPE.RESUME_TEST_PLAN) ? testStatuses.find(e => e.testplan === testPlanId && e.engine_id === backendId) : null;
            let timestamp  = testStatus ? new Date(testStatus.timestamp) : null;

            nextStep = await testRunState.getNextTestStep(testPlanId, JSON.parse(JSON.stringify(testStatus?.stack || [])));

            statusText.status    = testStatus?.status ? i18n.text.welcomePage?.chooseTestPlan.status[testStatus.status] || testStatus.status : "";
            statusText.nextStep  = i18n.text?.testPlan.stepType[nextStep?.step_type] || nextStep?.step_type;
            statusText.timestamp = testStatus?.status ? `${timestamp.toDateString()} ${timestamp.toLocaleTimeString()}` : "";

            if (nextStep?._parameters_str) {
                statusText.nextStep = `${statusText.nextStep} – ${nextStep?._parameters_str || ""}`.trim();
            }
        }
    });

    /**
     * Update test plan notes when a new test plan is selected.
     */
    let notesHtml = $derived.by(() => {
        if (testPlan?.notes) {
            let md = new MarkdownIt();
            return md.render(testPlan.notes);
        }

        return "";
    });

    /**
     * Goon to next step.
     */
    async function onSubmit(event) {
        event.preventDefault();
        errorMessage = "";

        if (!testType || (testType !== TEST_TYPE.MANUAL_TESTING && !testPlanId)) {
            errorMessage = i18n.text.welcomePage?.obligatory;
            return;
        }

        if (!testType) return;
        currentForm = OPTIONS.FORM_CREATE_TEST_RUN;
    }

    /**
     * Go back to the first step.
     */
    function onCancel() {
        currentForm = OPTIONS.FORM_VERIFY_ACCESS_CODE;
    }
</script>

<form onsubmit={onSubmit}>
    <div class="padding">
        <fieldset>
            <legend class="obligatory">{i18n.text.welcomePage?.chooseTestPlan.chooseTestType}</legend>

            {#if testTypes.includes(TEST_TYPE.RESUME_TEST_PLAN)}
                <label>
                    <input
                        type       = "radio"
                        name       = "testType"
                        value      = {TEST_TYPE.RESUME_TEST_PLAN}
                        bind:group = {testType}
                    />

                    {i18n.text.welcomePage?.chooseTestPlan.continueTestPlan}
                </label>
            {/if}

            {#if testTypes.includes(TEST_TYPE.RUN_TEST_PLAN)}
                <label>
                    <input
                        type       = "radio"
                        name       = "testType"
                        value      = {TEST_TYPE.RUN_TEST_PLAN}
                        bind:group = {testType}
                    />

                    {i18n.text.welcomePage?.chooseTestPlan.startNewTestPlan}
                </label>
            {/if}

            {#if testTypes.includes(TEST_TYPE.MANUAL_TESTING)}
                <label>
                    <input
                        type       = "radio"
                        name       = "testType"
                        value      = {TEST_TYPE.MANUAL_TESTING}
                        bind:group = {testType}
                    />

                    {i18n.text.welcomePage?.chooseTestPlan.manualTest}
                </label>
            {/if}
        </fieldset>

        {#if testPlanChoices.length > 0}
            <label class="obligatory">
                {i18n.text.welcomePage?.chooseTestPlan.testPlan}
                <select bind:value={testPlanId} class="mb0">
                    {#each testPlanChoices as testPlanChoice}
                        <option value={testPlanChoice.id}>{testPlanChoice.name}</option>
                    {/each}
                </select>
            </label>
        {/if}

        {#if backendChoices.length > 0}
            <label class="obligatory">
                {i18n.text.welcomePage?.chooseTestPlan.backend}
                <select bind:value={backendId} class="mb0">
                    {#each backendChoices as backendChoice}
                        <option value={backendChoice.id}>{backendChoice.name}</option>
                    {/each}
                </select>
            </label>
        {/if}

        {#if statusText.status || statusText.nextStep || statusText.timestamp}
            <small>
                <table>
                    <tbody>
                        {#if statusText.status}
                            <tr>
                                <th scope="row">
                                    {i18n.text.welcomePage?.chooseTestPlan.currentStatus}
                                </th>
                                <td>
                                    {statusText.status}
                                </td>
                            </tr>
                        {/if}
                        {#if statusText.nextStep}
                            <tr>
                                <th scope="row">
                                    {i18n.text.welcomePage?.chooseTestPlan.nextStep}
                                </th>
                                <td>
                                    {statusText.nextStep}
                                </td>
                            </tr>
                        {/if}
                        {#if statusText.timestamp}
                            <tr>
                                <th scope="row">
                                    {i18n.text.welcomePage?.chooseTestPlan.timestamp}
                                </th>
                                <td>
                                    {statusText.timestamp}
                                </td>
                            </tr>
                        {/if}
                    </tbody>
                </table>
            </small>
        {/if}

        {#if notesHtml}
            <small>
                {@html notesHtml}
            </small>
        {/if}

        {#if errorMessage}
            <IconText type="error" text={errorMessage}/>
        {/if}
    </div>

    <div role="group">
        <input type="submit" value={i18n.text.welcomePage?.nextStep}/>
        <button class="secondary" onclick={onCancel}>{i18n.text.welcomePage?.cancel}</button>
    </div>
</form>

<style>
    form {
        background: white;

        .padding {
            padding: 1em;
        }

        .mb0 {
            margin-bottom: 0;
        }

        input[type="submit"], button {
            border-radius: 0;
            margin: 0;
        }

        [role="group"] {
            margin: 0;
        }

        .obligatory {
            font-weight: bold;
        }

        [scope="row"] {
            font-weight: bold;
        }

        th, td {
            padding-left: 0;
            padding-right: 0;
        }
    }
</style>
