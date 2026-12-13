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
    import Loading       from "../basic/Loading.svelte";
    import i18n          from "../../state/i18n.svelte.js";
    import testRunState  from "../../state/TestRunState.svelte.js";
    import {TEST_STATUS} from "../../state/testrun/const.js";
</script>

{#if testRunState.testPlanName}
    <div id="testplan">
        {#if testRunState.testPlanStatus === TEST_STATUS.RUNNING}
            <Loading/>
        {:else if testRunState.testPlanStatus === TEST_STATUS.PAUSED}
        <span class="bi bi-pause"></span>
        {:else if testRunState.testPlanStatus === TEST_STATUS.FINISHED}
            <span class="bi bi-check2-all"></span>
        {:else if testRunState.testPlanStatus === TEST_STATUS.ABORTED}
            <span class="bi bi-exclamation-triangle"></span>
        {/if}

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
                    {i18n.text?.testPlan?.step}:
                    </th>
                    <td>
                        {testRunState.currentStepName}
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
{/if}

<style>
    #testplan {
        background: var(--color6);
        box-shadow: 0px 0px 4px rgba(0,0,0, 0.15);
        z-index: 1;

        display: flex;
        align-items: center;
        gap: 1em;

        padding: var(--content-padding);
        font-size: 90%;
    }

    .bi {
        font-size: 1.5em;
    }

    table {
        margin: 0 !important;
    }
    
    th, td {
        background-color: transparent !important;
        border: 0 !important;
        padding: 0 !important;
    }

    th {
        font-weight: bold;
    }
</style>
