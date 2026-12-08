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
    import {onMount}            from "svelte";
    import testRunAPI           from "../../../api/TestRun.svelte.js";
    import backends             from "../../../backends/index.js";
    import i18n                 from "../../../state/i18n.svelte.js";
    import IconText             from "../../basic/IconText.svelte";

    let {
        STEPS,
        currentStep = $bindable(),
    } = $props();

    let testPlans    = $state([]);
    let testStatuses = $state([]);
    let errorMessage = $state("");

    onMount(async () => {
        testPlans    = await testRunAPI.getAvailableTestPlans();
        testStatuses = await testRunAPI.getTestStatus();

        if (testPlans.length < 1) {
            currentStep = STEPS.STEP_CREATE_TEST_RUN;
        }
    });

    async function onSubmit() {
    }

    function onCancel() {
        currentStep = STEPS.STEP_VERIFY_ACCESS_CODE;
    }
</script>

<style>
    .mb4 {
        margin-bottom: 4em;
    }

    form {
        background: white;

        .padding {
            padding: 1em;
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
    }
</style>
