<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
Third step: This is the final step before starting the application with enabled
test recordings. Here the user enters the data for the new test run, which will
be automatically created on the server before starting the app.
-->

<script>
    import {onMount}    from "svelte";
    import testRunState from "../../../state/TestRunState.svelte.js";
    import {TEST_TYPE}  from "../../../state/TestRunState.svelte.js";
    import i18n         from "../../../state/i18n.svelte.js";
    import IconText     from "../../basic/IconText.svelte";

    let {
        OPTIONS,
        currentForm = $bindable(),
        testType,
        testPlanId,
        backendId,
    } = $props();

    let testRunData = $state({
        app_type:        "",
        device_type:     "",
        device_model:    "",
        device_cpu:      "",
        device_year:     0,
        os_family:       "",
        os_version:      "",
        browser_family:  "",
        browser_version: "",
        remarks:         "",
        testplan:        0,
    });

    let saveBackendInfo = $state(true);
    let errorMessage    = $state("");

    onMount(async () => {
        try {
            let previousTestRun = await testRunState.getPreviousTestRun();

            if (previousTestRun) {
                testRunData.app_type        = previousTestRun.app_type        || "";
                testRunData.device_type     = previousTestRun.device_type     || "";
                testRunData.device_model    = previousTestRun.device_model    || "";
                testRunData.device_cpu      = previousTestRun.device_cpu      || "";
                testRunData.device_year     = previousTestRun.device_year     || 0;
                testRunData.os_family       = previousTestRun.os_family       || "";
                testRunData.os_version      = previousTestRun.os_version      || "";
                testRunData.browser_family  = previousTestRun.browser_family  || "";
                testRunData.browser_version = previousTestRun.browser_version || "";
                testRunData.remarks         = previousTestRun.remarks         || "";

                if (testType === TEST_TYPE.MANUAL_TESTING) testRunData.remarks = ""
            }
        } catch (error) {
            console.error(error);
            errorMessage = error.message || error.toString();
        }
    });

    async function onSubmit(event) {
        event.preventDefault();
        errorMessage = "";

        if (
            !testRunData.app_type.trim()     ||
            !testRunData.device_type.trim()  ||
            !testRunData.device_model.trim() ||
            !testRunData.os_family.trim()    ||
            !testRunData.os_version.trim()
        ) {
            errorMessage = i18n.text.welcomePage?.obligatory;
            return;
        }

        testRunData.testplan = testPlanId;

        try {
            await testRunState.startTestSession({testType, testPlanId, backendId, testRunData, saveBackendInfo});
        } catch (error) {
            console.error(error);
            errorMessage = error.message || error.toString();
            return;
        }
    }

    function onCancel() {
        currentForm = OPTIONS.FORM_VERIFY_ACCESS_CODE;
    }
</script>

<form onsubmit={onSubmit}>
    <div class="padding">
        <div class="grid">
            <label class="obligatory">
                {i18n.text.welcomePage?.createTestRun.appType}
                <select bind:value={testRunData.app_type} aria-invalid={!testRunData.app_type.trim() || null}>
                    {#each Object.keys(i18n.text.welcomePage?.createTestRun.appTypes) as key}
                        <option value={key}>{i18n.text.welcomePage?.createTestRun.appTypes[key]}</option>
                    {/each}
                </select>
            </label>
            <label class="obligatory">
                {i18n.text.welcomePage?.createTestRun.deviceType}
                <select bind:value={testRunData.device_type} aria-invalid={!testRunData.device_type.trim() || null}>
                    {#each Object.keys(i18n.text.welcomePage?.createTestRun.deviceTypes) as key}
                        <option value={key}>{i18n.text.welcomePage?.createTestRun.deviceTypes[key]}</option>
                    {/each}
                </select>
            </label>
        </div>
        <div class="grid">
            <label class="obligatory">
                {i18n.text.welcomePage?.createTestRun.deviceModel}
                <input bind:value={testRunData.device_model} aria-invalid={!testRunData.device_model.trim() || null}/>
            </label>
            <label>
                {i18n.text.welcomePage?.createTestRun.deviceYear}
                <input bind:value={testRunData.device_year}/>
            </label>
        </div>
        <div class="grid">
            <label>
                {i18n.text.welcomePage?.createTestRun.deviceCPU}
                <input bind:value={testRunData.device_cpu}/>
            </label>
        </div>
        <div class="grid">
            <label class="obligatory">
                {i18n.text.welcomePage?.createTestRun.osFamily}
                <select bind:value={testRunData.os_family} aria-invalid={!testRunData.os_family.trim() || null}>
                    {#each Object.keys(i18n.text.welcomePage?.createTestRun.operatingSystemFamilies) as key}
                        <option value={key}>{i18n.text.welcomePage?.createTestRun.operatingSystemFamilies[key]}</option>
                    {/each}
                </select>
            </label>
            <label class="obligatory">
                {i18n.text.welcomePage?.createTestRun.osVersion}
                <input bind:value={testRunData.os_version} aria-invalid={!testRunData.os_version.trim() || null}/>
            </label>
        </div>
        <div class="grid">
            <label>
                {i18n.text.welcomePage?.createTestRun.browserFamily}
                <select bind:value={testRunData.browser_family}>
                    <option value="">---</option>
                    {#each Object.keys(i18n.text.welcomePage?.createTestRun.browserFamilies) as key}
                        <option value={key}>{i18n.text.welcomePage?.createTestRun.browserFamilies[key]}</option>
                    {/each}
                </select>
            </label>
            <label>
                {i18n.text.welcomePage?.createTestRun.browserVersion}
                <input bind:value={testRunData.browser_version}/>
            </label>
        </div>

        {#if testType === TEST_TYPE.MANUAL_TESTING}
            <div class="grid">
                <label>
                    {i18n.text.welcomePage?.createTestRun.remarks}
                    <input bind:value={testRunData.remarks}/>
                </label>
            </div>

            <div class="grid">
                <label>
                    <input type="checkbox" role="switch" bind:checked={saveBackendInfo}/>
                    {i18n.text.welcomePage?.createTestRun.saveBackendInfo}
                </label>
            </div>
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
