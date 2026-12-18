<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
AI use case: question answering.
-->

<script>
    import MarkdownIt      from "markdown-it";
    import {onMount}       from "svelte";
    import {onDestroy}     from "svelte";

    import IconText        from "../../basic/IconText.svelte";
    import Loading         from "../../basic/Loading.svelte";
    import ModelSelector   from "../../basic/ModelSelector.svelte";
    import Section         from "../../basic/Section.svelte";
    import StopWatch       from "../../basic/StopWatch.svelte";

    import navigationState from "../../../state/NavigationState.svelte.js";
    import i18n            from "../../../state/i18n.svelte.js";
    import pageState       from "./QuestionAnsweringPage.svelte.js";

    import {STOP_REASON}   from "../../../backends/BaseBackend.js";

    let md = new MarkdownIt();
    let htmlResult = $derived(md.render(pageState.result?.text || ""));

    $effect(() => {
        navigationState.pageTitle = i18n.text.textPage?.qa?.pageTitle;
    });

    onMount(() => {
        pageState.pageVisible = true;
    });

    onDestroy(() => {
        pageState.pageVisible = false;
    });

    async function onExecuteClicked(event) {
        event.preventDefault();
        await pageState.execute();
    }
</script>

<Section>
    <ModelSelector task="question-answering" disabled={pageState.working}/>
</Section>

<Section>
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <form onsubmit={onExecuteClicked}>
        <fieldset>
            <label>
                {i18n.text.textPage?.qa?.timeout}
                <input type="number" step="1" bind:value={pageState.timeoutSeconds} disabled={pageState.disabled}/>
                <small>
                    {@html i18n.text?.backend?.unreliableTimeout}
                </small>
            </label>
        </fieldset>
        <fieldset role="group">
            <input
                placeholder = {i18n.text.textPage?.qa?.placeholder}
                bind:value  = {pageState.question}
                disabled    = {pageState.disabled}
            />
            <input
                type     = "submit"
                value    = {i18n.text.textPage?.qa?.submit}
                disabled = {pageState.disabled}
            />
        </fieldset>
    </form>
</Section>

{#if pageState.working}
    <Section line={true}>
        <Loading text={i18n.text.textPage?.qa?.working}/>
    </Section>
{:else if pageState.result?.text}
    <Section line={true}>
        {@html htmlResult}
    </Section>
{/if}

<Section line={false}>
    {#if pageState.result?.stopReason && pageState.result.stopReason !== STOP_REASON.FINISHED}
        <IconText type="warning" text={i18n.text?.stopReason[pageState.result.stopReason] || pageState.result.stopReason}/>
    {/if}

    {#if pageState.errorMessage}
        <IconText type="error" text={pageState.errorMessage}/>
    {/if}

    <StopWatch measurements={pageState.stopWatchState.measurements}/>
</Section>
