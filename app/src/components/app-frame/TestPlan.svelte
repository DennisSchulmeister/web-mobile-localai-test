<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
Top navigation bar
-->

<script>
    import IconText      from "../basic/IconText.svelte";
    import Loading       from "../basic/Loading.svelte";
    import StopWatch     from "../basic/StopWatch.svelte";

    import i18n          from "../../state/i18n.svelte.js";
    import {TEST_STATUS} from "../../state/TestRunState.svelte.js";
    import testRunState  from "../../state/TestRunState.svelte.js";

    async function onCancelClicked(event) {
        event.preventDefault();

        if (window.confirm(i18n.text?.testPlan?.confirmCancel)) {
            await testRunState.endTestSession();
        }
    }
</script>

{#if testRunState.testPlanStatus === TEST_STATUS.RUNNING}
    <div id="overlay">
        <!-- Overlay to prevent accidental user interaction while test plan is active -->
    </div>
{/if}

{#if testRunState.testPlanName || testRunState.message.text}
    <div id="testplan">
        <div class="icon">
            {#if testRunState.countdown.active}
                {testRunState.countdown.value}
            {:else if testRunState.testPlanStatus === TEST_STATUS.RUNNING}
                <Loading/>
            {:else if testRunState.testPlanStatus === TEST_STATUS.PAUSED}
                <span class="bi bi-pause"></span>
            {:else if testRunState.testPlanStatus === TEST_STATUS.FINISHED}
                <span class="bi bi-check2-all"></span>
            {:else if testRunState.testPlanStatus === TEST_STATUS.ABORTED}
                <span class="bi bi-exclamation-triangle"></span>
            {/if}
        </div>
        <div class="status">
            {#if testRunState.testPlanName}
                <table>
                    <tbody>
                        <tr>
                            <th scope="row">
                                {i18n.text?.testPlan?.testPlan}:
                            </th>
                            <td>
                                {testRunState.testPlanName}
                            </td>
                        </tr>
                        <tr>
                            <th scope="row">
                                {i18n.text?.testPlan?.backend}:
                            </th>
                            <td>
                                {testRunState.backendName}
                            </td>
                        </tr>
                        <tr>
                            <th scope="row">
                                {i18n.text?.testPlan?.step}:
                            </th>
                            <td>
                                {testRunState.currentStepName}
                            </td>
                        </tr>
                    </tbody>
                </table>
            {/if}

            {#if testRunState.testPlanStatus === TEST_STATUS.RUNNING}
                <div>
                    <IconText type="info" text={i18n.text?.testPlan?.keepInForeground}/>
                </div>
            {/if}

            {#if testRunState.message.text}
                <div>
                    <IconText type={testRunState.message.type} text={testRunState.message.text}/>
                </div>
            {/if}

            {#if testRunState.testPlanStatus === TEST_STATUS.RUNNING}
                <div class="actions">
                    <div>
                        <a href="#abort" onclick={onCancelClicked}>{i18n.text?.testPlan?.cancel}</a>
                    </div>
                    <StopWatch
                        measurements = {testRunState.stopWatch}
                        minWidth     = "12em"
                        muted        = {false}
                    ></StopWatch>
                </div>
            {/if}
        </div>
    </div>
{/if}

<style>
    #overlay {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        right: 0;

        z-index: 99;
        background-color: rgba(0,0,0, 0.25);
    }

    #testplan {
        position: relative;
        z-index: 100;

        background: var(--color6);
        box-shadow: 0px 0px 4px rgba(0,0,0, 0.15);

        padding: var(--content-padding);
        font-size: 90%;

        display: flex;
        align-items: center;
        gap: var(--content-padding);

        .icon {
            font-size: 1.5em;
            min-width: 1em;
        }

        .status {
            display: flex;
            flex-direction: column;
            gap: calc(var(--content-padding) / 2);
            flex: 1;

            table {
                margin: 0 !important;
                flex: 1;
            }

            th, td {
                background-color: transparent !important;
                border: 0 !important;
                padding: 0 !important;
                padding-right: calc(var(--content-padding) / 2) !important;
            }

            th {
                font-weight: bold;
            }
        }

        .actions {
            display: flex;
            gap: 1em;
            justify-content: space-between;
            align-items: center;
        }
    }
</style>
