# Test Limitations

This document lists some of the limitations that could threaten the validity
of the conducted tests and analyses (think of the “Limitations“ section in
research papers).

* **Device range:** The range of covered devices and Hardware/OS/Browser combinations
  could be broader. While I tried to cover all the most relevant device, OS and browser
  families, the tests don't cover the full bandwidth:

  * Only average powered PCs with rather low-end GPUs
  * Only one Linux machine with one Distro (Fedora 45 on ThinkBad E580)
  * Only older and weaker Android devices physically available at hand
  * Physical Android devices in AWS Device Farm limited to Google Pixel family
  * Physical iPads in AWS Device Farm limited to iPad (10th generation) from 2022
  * Mac desktop limited to Mac mini series, not covering lower and higher-end machines
  * No Chromebook and similar devices

* **Network bandwidth:** Model download times are not directly comparable due to varying
  download bandwidth of the tested devices.

  * All devices at hand were tested at home over WiFi with a 100 MBit/s ISP connection
    (88.3 MBit/s downstream, 26,5 MBit/s upstream according to Google speed test).

  * AWS Device Farm has about 191.5 MBit/s downstream and 131.4 MBit/s upstream with
    the default “3G Average” profile. Manually switching to the “Full” profile reduced
    the results to 37.4 Mbit/s downstream, 37.7 Mbit/s upstream.

  * Mac mini at the Scaleway Paris data-center report 926.4 Mbit/s downstream and
    866.0 Mbit/s upstream.

* **Thermal and battery**: Tests on mobile devices do not fully resemble real-world
  scenarios since energy saving measures (low battery status) and thermal throttling
  were not considered. All tested devices (at hand and remote) ran on fully batteries
  with the charger connected (due to length of the testing sessions which could span
  3~4 hours).

  Additionally, remote devices are located in climate controlled data-centers.
  No measures were taken to artificially simulate low-battery state and thermal
  throttling, though this is possible in both Android and iOS.

* **Model selection:** Tested language models and quantization was chosen to limit model
  size to 2 GB at most (except for `gemma-4-E2B-it` which is about 3.7 GB), severely
  limiting the capabilities of the tested models. This limit was chosen so that the models
  could actually run on a wide range of devices. Even though popular model families like
  Qwen (China), Apertus (Switzerland) and Gemma (US) were covered, most models were well
  below 2B parameters.

* **Model size:** The tested models vary substantially in size, ranging from 0.1B to 4.0B
  parameters, which limits direct comparisons between them. It was not always possible to
  find models of comparable size that could run on the development machine. Therefore,
  smaller or larger alternatives were sometimes selected to test model families at all.
  Consequently, the benchmark is most useful for comparing capabilities within the same
  size class, rather than across model families.

* **Generation parameters:** Temperature, repetition penalty and sampling were set to
  fixed values for all tests:

  * Temperature: 0.3
  * Repetition penalty: 1.1
  * Sampling: Enabled

  This seemed to provide a good balance so that the models would not get trapped in
  endless generation loops, never generating the stop token. But no systematic tests
  were conducted to measure the effect of these parameters on the answer quality.

* **No fine-tuning:** All models were tested as is without fine-tuning. But testing
  indicated that models that small, while producing fluent language, posses very
  limited world knowledge for which they make up with manifold hallucinations. It
  will be an interesting follow-up research to see in how far this can be addressed
  with domain-specific fine-tuning.

  The idea is e.g. to take my existing online textbooks for web development and
  distributed systems to synthesize a large training corpus with which the three
  most promising models could be fine-tuned:

  * `Apertus-v1.1-1.5B-Instruct`: European alternative with good performance
  * `LFM2.5-1.2B-Instruct`: Best balance of compatibility, performance and quality
  * `gemma-4-E2B-it`: Best quality of all three, but limited device compatibility

* **Inference engines:** Only transformers.js in the browser based on the ONNX Runtime
  and the native ONNX Runtime on Android were tested, as these provided the quickest
  and easiest development path. However, specialized engines like WebLLM, WebLlama
  and others would be worth benchmarking against this.

* **WebGPU vs,. WebNN:** All benchmarks were run on the available WebGPU drivers for
  ONNX (browser and native). While this provided significant acceleration over CPU
  execution (which was not automatically assessed due to the poor performance), it
  will be interesting to repeat the tests once WebNN will become available in major
  browser engines.

* **Performance benchmarks:** Analysis is made from the point of view of an application
  developer. Observations and conclusions are drawn with good understanding of developing
  GenAI end-user applications. But the model architectures, inference engine architecture
  and optimizations are largely treated as black-boxes. While deeper analysis based on
  thorough understanding of these could help to pinpoint performance bottlenecks more
  accurately, this goes beyond the intended goal of generating practical knowledge for
  application developers.

* **Model optimizations:** Following the previous point, no explicit optimizations were
  applied to the models for specific inference engines or runtime environments. Instead,
  the default optimizations applied by ONNX while loading the models (e.g. fusing multiple
  operations into merged single nodes) where believed to be “good enough“ for exploring
  the general performance on different devices.

* **Quality assessment:** The benchmark questions were chosen according to the intended
  use case (supporting self-learning in higher education) and to cover a range of common
  knowledge in different domains (web development, music, space exploration) that on one
  hand are generic enough to be fairly well covered in the training data, but expose
  hallucinations rather quickly on the other hand. Still, only a few questions of a few
  selected topics were chosen to limit testing time. A broader question set, possibly
  based on published benchmarks, could yield a more representative quality assessment.

* **Reasoning:** Due to the small size of the models, no reasoning capabilities have
  been tested. The assumption is, that the models are too small to display useable
  reasoning powers. It would be interesting to test at which model size and generation
  speed reasoning would become possible and improve the quality of the responses.
  But in this case, special care must be taken, since LLM training data is often
  poised with previously published benchmark questions (<https://arxiv.org/abs/2502.14425v2>).

* **Judgement:** The quality of all recorded chat messages was assessed with six different
  medium to large-sized LLMs, some of which being open-weight models. But only a limited
  amount of messages was assessed by a single human person. While it is believed, that the
  chosen LLMs are suitable for assessing the responses of much smaller models, like the
  ones tested here, to increase accuracy and ”to judge the judges” it would be interesting
  to manually assess more chat message and incorporate the views of different persons.
