package de.wpvs.localai_test.inference;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtProvider;
import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import de.wpvs.localai_test.inference.embedding.EmbeddingPipeline;
import de.wpvs.localai_test.inference.generation.TextGenerationPipeline;
import java.io.File;
import java.util.List;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class NativeWebGpuTest {
    @Before
    public void requireExplicitDeviceTest() {
        org.junit.Assume.assumeTrue("Run with -e testNativeWebGpu true",
            "true".equals(InstrumentationRegistry.getArguments().getString("testNativeWebGpu")));
        assertTrue("The installed ONNX Runtime does not include WebGPU",
            OrtEnvironment.getAvailableProviders().contains(OrtProvider.WEBGPU));
    }

    @Test
    public void embeddingsMatchCpu() throws Exception {
        File modelDir = modelFiles().ensure("sentence-transformers/all-MiniLM-L6-v2",
            List.of("config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model.onnx"),
            List.of());
        float[] cpu;
        try (EmbeddingPipeline pipeline = new EmbeddingPipeline(modelDir, "onnx/model.onnx", InferenceDevice.CPU)) {
            cpu = pipeline.embed("Native WebGPU inference");
        }

        try (EmbeddingPipeline pipeline = new EmbeddingPipeline(modelDir, "onnx/model.onnx", InferenceDevice.WEBGPU)) {
            float[] gpu = pipeline.embed("Native WebGPU inference");
            assertTrue(gpu.length > 0);
            assertArrayEquals(cpu, gpu, 0.001f);
        }
    }

    @Test
    public void generatesText() throws Exception {
        File modelDir = modelFiles().ensure("onnx-community/SmolLM2-135M-Instruct-ONNX",
            List.of("config.json", "tokenizer.json", "tokenizer_config.json",
                "generation_config.json", "onnx/model_q4.onnx"), List.of());
        TextGenerationPipeline.Request request = new TextGenerationPipeline.Request();
        request.question = "Hello";
        request.maxNewTokens = 2;
        request.doSample = false;
        int[] tokenCount = {0};

        try (TextGenerationPipeline pipeline = new TextGenerationPipeline(
            modelDir, "onnx/model_q4.onnx", InferenceDevice.WEBGPU,
            TextGenerationPipeline.ModelSettings.fromJson(null))) {
            String text = pipeline.generate(request, (token, piece) -> tokenCount[0]++, () -> false);
            assertFalse(text.isEmpty());
            assertTrue("Expected at least one generated token", tokenCount[0] > 0);
        }
    }

    private static ModelFiles modelFiles() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        return new ModelFiles(context, "_generated/models");
    }
}
