<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
UI component for displaying a `StopWatchState`.
-->

<script>
    let {
        measurements = [],
        minWidth     = "",
        muted        = true,
    } = $props();
</script>

<div class="measurements">
    {#each measurements as measurement}
        <div class="measurement">
            <span class="bi {measurement.icon || ''}"></span>
            
            {#if measurement.name}
                <span>{measurement.name}:</span>
            {/if}
            
            <span class="value" class:muted style:minWidth={minWidth}>
                {measurement.formatted}
            </span>
        </div>
    {/each}
</div>

<style>
    .measurements {
        font-size: 75%;

        display: flex;
        justify-content: start;
        align-items: center;
        gap: 0.5em;

        .measurement {
            display: inline-flex;
            align-items: top;
            gap: 0.25em;
    
            color: grey;
    
            .value {
                min-width: 3em;
            }

            .muted {
                color: lightgrey;
            }
        }
    }
</style>
