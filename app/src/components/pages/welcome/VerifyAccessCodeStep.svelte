<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
First step: Choose language and enter access code. If no access code is given the
application will be started without server connection. Otherwise the server connection
is established and the welcome page will go to the choose test plan step.
-->

<script>
    import i18n         from "../../../state/i18n.svelte.js";
    import testRunState from "../../../state/TestRunState.svelte.js";
    import IconText     from "../../basic/IconText.svelte";
    import {TEST_TYPE}  from "../../../state/TestRunState.svelte.js";

    let {
        OPTIONS,
        accessCode  = $bindable(),
        currentStep = $bindable(),
    } = $props();

    let errorMessage = $state("");

    async function onSubmit(event) {
        try {
            event.preventDefault();
            errorMessage = "";

            accessCode = accessCode.trim();
            await testRunState.init(accessCode);

            if (!accessCode) {
                await testRunState.startTestSession({testType: TEST_TYPE.MANUAL_TESTING});
            } else {
                currentStep = OPTIONS.STEP_CHOOSE_TEST_PLAN;
            }
        } catch (error) {
            console.error(error);
            errorMessage = error.message || error.toString();
        }
    }
</script>

<form onsubmit={onSubmit}>
    <div class="padding">
        <label>
            {i18n.text.welcomePage?.verifyAccessCode.language}
            <select bind:value={i18n.language}>
                {#each Object.keys(i18n.languages) as key}
                    <option value={key}>{i18n.languages[key]}</option>
                {/each}
            </select>
        </label>

        <label>
            {i18n.text.welcomePage?.verifyAccessCode.accessCode}
            <input bind:value={accessCode}/>
            <small>{i18n.text?.welcomePage?.hint}</small>
        </label>

        {#if errorMessage}
            <IconText type="error" text={errorMessage}/>
        {/if}
    </div>

    <input type="submit" value={i18n.text.welcomePage?.nextStep}/>
</form>

<style>
    form {
        background: white;

        .padding {
            padding: 1em;
        }

        input[type="submit"] {
            border-radius: 0;
            margin: 0;
        }
    }
</style>
