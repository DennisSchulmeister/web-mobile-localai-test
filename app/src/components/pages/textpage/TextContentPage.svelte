<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
Content of a text page.
-->

<script>
    import MarkdownIt      from "markdown-it";
    
    import navigationState from "../../../state/NavigationState.svelte.js";
    import textPageState   from "../../../state/TextPageState.svelte.js";
    import i18n            from "../../../state/i18n.svelte.js";

    $effect(() => {
        navigationState.pageTitle = i18n.text.textPage?.content?.pageTitle;
    });

    let md = new MarkdownIt();
    let htmlContent = $derived(md.render(textPageState.currentPage.content));
</script>

<div class="textpage">
    {@html htmlContent}
</div>

<style>
    .textpage {
        padding: var(--content-padding);
    }
</style>
