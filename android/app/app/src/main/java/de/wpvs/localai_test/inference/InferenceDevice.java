package de.wpvs.localai_test.inference;

import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtProvider;
import ai.onnxruntime.OrtSession;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Devices and execution providers supported for native inference. The values correspond
 * to the {@code device} values reported by {@code getDevices()} to the web interface.
 */
public enum InferenceDevice {
    /** Default CPU provider by ONNX Runtime */
    CPU("cpu", "CPU"),

    /** XNNPACK provider optimized for ARM and x86 CPUs */
    XNNPACK("xnnpack", "CPU (XNNPACK)"),

    /** Native WebGPU provider backed by Vulkan on Android */
    WEBGPU("webgpu", "WebGPU");

    public final String id;
    public final String label;

    InferenceDevice(String id, String label) {
        this.id    = id;
        this.label = label;
    }

    /**
     * Get the execution providers available on this device.
     *
     * @return Available devices, including at least {@link #CPU}
     */
    public static List<InferenceDevice> available() {
        return available(OrtEnvironment.getAvailableProviders());
    }

    /**
     * List supported devices in preference order for the given ORT providers.
     * Provider availability does not guarantee that a model can run on a device.
     */
    public static List<InferenceDevice> available(EnumSet<OrtProvider> providers) {
        List<InferenceDevice> result = new ArrayList<>();

        if (providers.contains(OrtProvider.WEBGPU)) result.add(WEBGPU);
        if (providers.contains(OrtProvider.XNNPACK)) result.add(XNNPACK);
        result.add(CPU);
        return result;
    }

    /**
     * Find a device by ID. Missing or empty values throw an exception.
     *
     * @param id Device ID from the web interface
     * @return Device
     * @throws IllegalArgumentException if the ID is unknown
     */
    public static InferenceDevice fromId(String id) {
        if (id == null || id.isEmpty()) return CPU;

        for (InferenceDevice device : values()) {
            if (device.id.equals(id)) return device;
        }

        throw new IllegalArgumentException("Unknown inference device: " + id);
    }

    /**
     * Number of threads to use (all available processor cores).
     */
    static int threadCount() {
        return Math.max(1, Runtime.getRuntime().availableProcessors());
    }

    /**
     * Create ONNX Runtime session options for this device.
     *
     * @return New session options that must be closed by the caller
     * @throws OrtException bei Fehlern in ONNX Runtime
     */
    public OrtSession.SessionOptions createSessionOptions() throws OrtException {
        OrtSession.SessionOptions options = new OrtSession.SessionOptions();
        try {
            options.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);

            if (this == XNNPACK) {
                // XNNPACK uses its own thread pool, so ORT itself should not parallelize.
                Map<String, String> xnnpackOptions = new HashMap<>();
                xnnpackOptions.put("intra_op_num_threads", Integer.toString(threadCount()));
                options.addXnnpack(xnnpackOptions);
                options.setIntraOpNumThreads(1);
            } else {
                if (this == WEBGPU) options.addWebGPU(Map.of());
                options.setIntraOpNumThreads(threadCount());
            }

            return options;
        } catch (OrtException | RuntimeException | Error failure) {
            try {
                options.close();
            } catch (RuntimeException | Error closeFailure) {
                failure.addSuppressed(closeFailure);
            }
            throw failure;
        }
    }
}
