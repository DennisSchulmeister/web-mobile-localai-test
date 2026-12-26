package de.wpvs.localai_test.inference;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;

import ai.onnxruntime.OrtProvider;
import java.util.EnumSet;
import java.util.List;
import org.junit.Test;

public class InferenceDeviceTest {
    @Test
    public void prefersWebGpuWhenItsProviderIsIncluded() {
        assertEquals(
            List.of(InferenceDevice.WEBGPU, InferenceDevice.XNNPACK, InferenceDevice.CPU),
            InferenceDevice.available(EnumSet.of(OrtProvider.WEBGPU, OrtProvider.XNNPACK))
        );
        assertEquals(
            List.of(InferenceDevice.XNNPACK, InferenceDevice.CPU),
            InferenceDevice.available(EnumSet.of(OrtProvider.XNNPACK))
        );
        assertEquals(
            List.of(InferenceDevice.WEBGPU, InferenceDevice.CPU),
            InferenceDevice.available(EnumSet.of(OrtProvider.WEBGPU))
        );
        assertEquals(
            List.of(InferenceDevice.CPU),
            InferenceDevice.available(EnumSet.noneOf(OrtProvider.class))
        );
    }

    @Test
    public void selectsWebGpuWithoutSilentlyAcceptingUnknownDevices() {
        assertEquals(InferenceDevice.WEBGPU, InferenceDevice.fromId("webgpu"));
        assertEquals(InferenceDevice.CPU, InferenceDevice.fromId(null));
        assertEquals(InferenceDevice.CPU, InferenceDevice.fromId(""));
        assertThrows(IllegalArgumentException.class, () -> InferenceDevice.fromId("unknown"));
    }
}
