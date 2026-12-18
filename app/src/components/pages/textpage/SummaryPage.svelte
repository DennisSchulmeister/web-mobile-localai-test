<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
AI use case: summarization.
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
    import pageState       from "./SummaryPage.svelte.js";

    import {STOP_REASON}   from "../../../backends/BaseBackend.js";

    let md = new MarkdownIt();
    let htmlResult = $derived(md.render(pageState.result?.text || ""));

    $effect(() => {
        navigationState.pageTitle = i18n.text.textPage?.summary?.pageTitle;
    });

    onMount(() => {
        pageState.pageVisible = true;
    });

    onDestroy(() => {
        pageState.pageVisible = false;
    });

    async function onSubmit(event) {
        event.preventDefault();
        await pageState.execute();
    }
</script>

<Section>
    <ModelSelector task="summarization" disabled={pageState.working}/>
</Section>

<Section>
    <form onsubmit={onSubmit} class="grid">
        <label>
            {i18n.text.textPage?.summary?.length}
            <input type="number" step="1" bind:value={pageState.maxNewTokens} disabled={pageState.disabled}/>
        </label>
        <label>
            {i18n.text.textPage?.summary?.timeout}
            <input type="number" step="1" bind:value={pageState.timeoutSeconds} disabled={pageState.disabled}/>
        </label>

        <input
            type     = "submit"
            value    = {i18n.text.textPage?.summary?.submit}
            disabled = {pageState.disabled}
        />
    </form>

    <label for="dummy">
        <small>
            {@html i18n.text?.backend?.unreliableTimeout}
        </small>
    </label>
</Section>

{#if pageState.working}
    <Section line={true}>
        <Loading text={i18n.text.textPage?.summary?.working}/>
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

<style>
    form, label, input {
        margin-bottom: 0 !important;
    }

    .grid {
        align-items: end;
    }
</style>
