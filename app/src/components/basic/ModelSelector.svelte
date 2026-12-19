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
    import {onMount}    from "svelte";
    import {onDestroy}  from "svelte";

    import IconText     from "../basic/IconText.svelte";
    import Loading      from "../basic/Loading.svelte";
    import modelState   from "../../state/ModelState.svelte.js";
    import i18n         from "../../state/i18n.svelte.js";
    import eventEmitter from "../../utils/EventEmitter.js";

    let {
        task = "",               // First parameter for `transformers.pipeline()` as a string or string array
        disabled = false,        // Disallow selection, e.g. because the loaded model is currently in use
    } = $props();

    let availableTasks    = $derived(Array.isArray(task) ? task : [task]);
    let selectedBackendId = $derived(modelState.loadedModel?.backend?.id || modelState.backends[0]?.id || "");

    let availableModels = $derived.by(() => {
        let result = [];

        let backend = modelState.backends.find(e => e.id === selectedBackendId);
        if (!backend) return result;

        for (let available_task of availableTasks) {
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

    let availableDevices  = $state([]);
    let selectedModelId   = $derived(availableModels[0]?.modelId || "");
    let selectedIndex     = $derived(availableModels.findIndex(e => e.modelId === selectedModelId));
    let selectedTask      = $derived(availableModels[selectedIndex]?.task || "");
    let selectedDtypes    = $derived(availableModels[selectedIndex]?.dtypes || []);
    let selectedDtype     = $derived(availableModels[selectedIndex]?.dtypes?.[0] || "");
    let selectedDevice    = $state("");
    let loadedDeviceText  = $derived(modelState.devices?.find(e => e.device === modelState.loadedModel.device)?.label || modelState.loadedModel.device);
    let loadedDeviceColor = $derived(modelState.loadedModel.device.includes("wasm") ? "darkred" : "darkgreen");
    let detailsOpen       = $state(false);

    $effect(async () => {
        let backend = modelState.backends.find(e => e.id === selectedBackendId);
        availableDevices = await backend.devices;
        selectedDevice   = availableDevices?.[0]?.device || "";
    });

    function onOpenCloseModelLoader(eventName, eventData) {
        switch (eventName) {
            case "openModelLoader":
                detailsOpen       = true;
                if (eventData?.task)      selectedTask      = eventData.task;
                if (eventData?.modelId)   selectedModelId   = eventData.modelId;
                if (eventData?.backendId) selectedBackendId = eventData.backendId;
                if (eventData?.dtype)     selectedDtype     = eventData.dtype;
                if (eventData?.device)    selectedDevice    = eventData.device;
                break;
            case "closeModelLoader":
                detailsOpen = false;
                break;
        }
    }

    onMount(() => {
        eventEmitter.addListener("openModelLoader",  onOpenCloseModelLoader);
        eventEmitter.addListener("closeModelLoader", onOpenCloseModelLoader);
    });

    onDestroy(() => {
        eventEmitter.removeListener("openModelLoader",  onOpenCloseModelLoader);
        eventEmitter.removeListener("closeModelLoader", onOpenCloseModelLoader);
    });

    async function onLoadClicked() {
        await modelState.loadModel({
            task:      selectedTask,
            modelId:   selectedModelId,
            backendId: selectedBackendId,
            dtype:     selectedDtype,
            device:    selectedDevice,
        });
    }

    async function onUnloadClicked(event) {
        event.preventDefault();
        await modelState.unloadModel();
    }
</script>

<details bind:open={detailsOpen}>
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
        {:else if !modelState.loadedModel.modelId || !availableTasks.includes(modelState.loadedModel.task)}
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
                        <IconText icon="bi-cpu" text={loadedDeviceText} textColor={loadedDeviceColor}/>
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
                <select bind:value={selectedBackendId} {disabled}>
                    {#each modelState.backends as backend}
                        <option value="{backend.id}">
                            {backend.name}
                        </option>
                    {/each}
                </select>
            </label>

            <label>
                <span>{i18n.text.modelSelector?.load?.model}</span>
                <select bind:value={selectedModelId} {disabled}>
                    {#each availableModels as model}
                        <option value="{model.modelId}">
                            {model.modelId}
                        </option>
                    {/each}
                </select>
            </label>

            <div class="modelOptions">
                <label>
                    <span>{i18n.text.modelSelector?.load?.dtype}</span>
                    <select bind:value={selectedDtype} {disabled}>
                        {#each selectedDtypes as dtype}
                            <option value={dtype}>{dtype}</option>
                        {/each}
                    </select>
                </label>

                <label>
                    <span>{i18n.text.modelSelector?.load?.device}</span>
                    <select bind:value={selectedDevice} {disabled}>
                        {#each availableDevices as device}
                            <option value={device.device}>{device.label}</option>
                        {/each}
                    </select>
                </label>
            </div>
        </fieldset>

        <button onclick={onLoadClicked} disabled={disabled || !selectedModelId}>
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
