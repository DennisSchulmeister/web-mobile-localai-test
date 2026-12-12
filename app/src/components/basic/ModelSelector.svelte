<!--
Web/Mobile Test for Local AI
© 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>

This source code is licensed under the BSD 3-Clause License found in the
LICENSE file in the root directory of this source tree.
-->

<!--
@component
AI model selection
-->

<script>
    import IconText   from "../basic/IconText.svelte";
    import Loading    from "../basic/Loading.svelte";
    import modelState from "../../state/ModelState.svelte.js";
    import i18n       from "../../state/i18n.svelte.js";

    let {
        task = "",               // First parameter for `transformers.pipeline()` as a string or string array
        disabled = false,        // Disallow selection, e.g. because the loaded model is currently in use
    } = $props();

    let available_tasks    = $derived(Array.isArray(task) ? task : [task]);
    let selected_backendId = $derived(modelState.backends[0]?.id || "");

    let available_models = $derived.by(() => {
        let result = [];

        let backend = modelState.backends.find(e => e.id === selected_backendId);
        if (!backend) return result;

        for (let available_task of available_tasks) {
            if (!backend.supportsTask(available_task)) continue;

            for (let model of modelState.models[available_task] || []) {
                if (backend.supportsModel({
                    task:    available_task,
                    modelId: model.modelId,
                    config:  model,
                })) {
                    result.push({...model, task: available_task});
                }
            }
        }

        return result;
    });

    let selected_modelId    = $derived(available_models[0]?.modelId || "");
    let selected_index      = $derived(available_models.findIndex(e => e.modelId === selected_modelId));
    let selected_task       = $derived(available_models[selected_index]?.task || "");
    let selected_dtypes     = $derived(available_models[selected_index]?.dtypes || []);
    let selected_dtype      = $derived(available_models[selected_index]?.dtypes?.[0] || "");
    let selected_device     = $derived(modelState.devices[0]?.device);
    let loaded_device_text  = $derived(modelState.devices.find(e => e.device === modelState.loadedModel.device)?.label || modelState.loadedModel.device);
    let loaded_device_color = $derived(modelState.loadedModel.device.includes("wasm") ? "darkred" : "darkgreen");

    async function onLoadClicked() {
        await modelState.loadModel({
            task:      selected_task,
            modelId:   selected_modelId,
            backendId: selected_backendId,
            dtype:     selected_dtype,
            device:    selected_device,
        });
    }

    async function onUnloadClicked(event) {
        event.preventDefault();
        await modelState.unloadModel();
    }
</script>

<details>
    <summary>
        {i18n.text.modelSelector?.title}
    </summary>

    <!-- Information about the loaded model -->
    <article>
        <header>
            {i18n.text.modelSelector?.current?.title}
        </header>

        {#if modelState.loadedModel.status === "loading"}
            <Loading text={i18n.text.modelSelector?.current?.loading}/>
        {:else if modelState.loadedModel.status === "unloading"}
            <Loading text={i18n.text.modelSelector?.current?.unloading}/>
        {:else if modelState.loadedModel.status === "error"}
            <IconText type="error" text={modelState.loadedModel.message}/>
        {:else if !modelState.loadedModel.modelId || !available_tasks.includes(modelState.loadedModel.task)}
            <IconText text={i18n.text.modelSelector?.current?.noneLoaded} textColor="darkgrey"/>
        {:else}
            <div class="loadedModel">
                <div class="model">
                    <div class="modelId">
                        <IconText icon="bi-stars" text={modelState.loadedModel.modelId}/>
                    </div>
                    <div class="param">
                        <IconText icon="bi-calculator" text={modelState.loadedModel.dtype}/>
                    </div>
                    <div class="param">
                        <IconText icon="bi-cpu" text={loaded_device_text} textColor={loaded_device_color}/>
                    </div>
                </div>
                <a href="#unload" onclick={onUnloadClicked}>
                    {i18n.text.modelSelector?.load?.unload}
                </a>
            </div>
        {/if}
    </article>

    <!-- Load a model -->
    <article>
        <header>
            {i18n.text.modelSelector?.load?.title}
        </header>
        <fieldset>
            <label>
                <span>{i18n.text.modelSelector?.load?.backend}</span>
                <select bind:value={selected_backendId} {disabled}>
                    {#each modelState.backends as backend}
                        <option value="{backend.id}">
                            {backend.name}
                        </option>
                    {/each}
                </select>
            </label>

            <label>
                <span>{i18n.text.modelSelector?.load?.model}</span>
                <select bind:value={selected_modelId} {disabled}>
                    {#each available_models as model}
                        <option value="{model.modelId}">
                            {model.modelId}
                        </option>
                    {/each}
                </select>
            </label>

            <div class="modelOptions">
                <label>
                    <span>{i18n.text.modelSelector?.load?.dtype}</span>
                    <select bind:value={selected_dtype} {disabled}>
                        {#each selected_dtypes as dtype}
                            <option value={dtype}>{dtype}</option>
                        {/each}
                    </select>
                </label>

                <label>
                    <span>{i18n.text.modelSelector?.load?.device}</span>
                    <select bind:value={selected_device} {disabled}>
                        {#each modelState.devices as device}
                            <option value={device.device}>{device.label}</option>
                        {/each}
                    </select>
                </label>
            </div>
        </fieldset>

        <button onclick={onLoadClicked} disabled={disabled || !selected_modelId}>
            {i18n.text.modelSelector?.load?.load}
        </button>
    </article>
</details>

<style>
    details, fieldset {
        margin-bottom: 0;
    }

    .loadedModel .model {
        display: flex;
        gap: var(--content-padding);
        font-size: 90%;

        .modelId {
            flex: 1;
        }

        margin-bottom: 0.5em;
    }

    .modelOptions {
        display: flex;
        gap: var(--content-padding);

        & > * {
            flex: 1;
        }
    }
</style>
