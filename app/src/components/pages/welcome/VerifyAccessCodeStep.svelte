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
    import testRunAPI from "../../../api/TestRun.svelte.js";
    import i18n       from "../../../state/i18n.svelte.js";
    import IconText   from "../../basic/IconText.svelte";

    let {
        STEPS,
        accessCode  = $bindable(),
        currentStep = $bindable(),
    } = $props();

    let errorMessage = $state("");

    async function onSubmit(event) {
        event.preventDefault();
        errorMessage = "";

        if (!accessCode.trim()) {
            testRunAPI.disconnect();
            location.href = STEPS.START_APPLICATION_URL;
            return;
        }
        
        try {
            await testRunAPI.connect(accessCode);
            currentStep = STEPS.STEP_CHOOSE_TEST_PLAN;
        } catch (error) {
            console.error(error);
            errorMessage = error.message || error.toString();
        }
    }
</script>

<form class="mb4" onsubmit={onSubmit}>
    <div class="padding">
        <label>
            {i18n.text.welcomePage?.language}
            <select bind:value={i18n.language}>
                {#each Object.keys(i18n.languages) as key}
                    <option value={key}>{i18n.languages[key]}</option>
                {/each}
            </select>
        </label>

        <label>
            {i18n.text.welcomePage?.accessCode}
            <input bind:value={accessCode}/>
            <small>{i18n.text?.welcomePage?.hint}</small>
        </label>

        {#if errorMessage}
            <IconText type="error" text={errorMessage}/>
        {/if}
    </div>

    {#if !accessCode.trim()}
        <input type="submit" value={i18n.text.welcomePage?.startApplication}/>
    {:else}
        <input type="submit" value={i18n.text.welcomePage?.verifyAccessCode}/>
    {/if}
</form>

<style>
    .mb4 {
        margin-bottom: 4em;
    }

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
