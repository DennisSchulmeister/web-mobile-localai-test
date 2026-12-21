# Test Plan

The purpose of the tests is to evaluate the capabilities of the chosen language models
as well as their technical performance on different machines. Both evaluations are
performed using the same test cases. This document describes the test cases, test
procedure and evaluation steps.

1. [Data Collection](#data-collection)
2. [Quality Evaluation](#quality-evaluation)
3. [Performance Evaluation](#performance-evaluation)
4. [Tested Models](#tested-models)
5. [Test Plans](#test-plans)

## Data Collection

Tests are recorded using the provided server backend, which is deployed on a public
host with Docker Compose. The backend records test runs which contain events for each
test step. Access is granted via access codes, which are recorded as part of the test
runs. The first step is therefore to log into the administration UI and create access
codes for each tested device.

1. Log into the administration UI
2. Create new access code
3. Put the device name into the remarks field

Recording can be started by entering the access code during app startup. Test can
either be performed manually or by running the test plans defined by the backend.
Once finished, the collected test data can be analyzed in the administration UI.

## Quality Evaluation

### Procedure

Create a new access code for each device and app type (browser or native).
Then on each device:

1. Perform one manual test to record backend information.
2. Run the following test plans: Semantic Search; Chat
3. Manually evaluate the response quality in the administration UI (human judge).
4. Create additional LLM-assisted evaluations in the administration UI (AI judge).

To create a human quality assessment:

1. Open the administration UI and go to "Chat Message Events".
2. Open the chat message exchange to be evaluated.
3. Click on “Quality Assessments” and create a new entry.
4. Fill in all evaluation criteria and save the chat message.

To create an AI-assisted quality assessment:

1. Go back to the "Chat Message Events" list.
2. Select all chat messages.
3. Run action “Run AI Quality Assessments”.

If the AI quality assessments cannot complete within the request/response timeout,
they can be run asynchronously from the command line with `./manage.py run_ai_assessments`.
This command allows you to optionally specify one or more chat message IDs. If no ID is
given, assessments will be created for all chat messages.

In any case, only missing assessments will be created. Existing AI-based quality
assessments will never be changed by any of these steps. To recreate an assessment,
it must therefore be deleted first.

### Assessment Criteria

Assessment is based on five criteria, which are rated on ordinal scales. Points are
awarded for each rating. The reasoning can be recorded as a textual comment for each
criterion:

1. __Correct Syntax:__ Is the markdown and HTML syntax of the response formally correct?

   * -1 – Not assessable
   * 0  – Completely Wrong
   * 1  – Minor Flaws
   * 2  – Markdown Not Used
   * 3  – No Errors Found

2. __Correct Lingua:__ Are language, punctuation and grammar correct?

   * -1 – Not assessable
   * 0  – Completely Wrong
   * 1  – Minor Flaws
   * 2  – No Errors Found

3. __Correct Content:__ Is the answer factually correct, complete and easy to understand?

   * -1 – Not assessable
   * 0  – Completely Wrong
   * 1  – Minor Flaws
   * 2  – No Errors Found

4. __Thematic Relevance:__ To what extent does the answer relate to the original question?

   * -1 – Not assessable
   * 0  – Unrelated Answer
   * 1  – Loosely Related Answer
   * 2  – Answer Beyond Scope
   * 3  – Perfect Fit

5. __Message Length:__ Is the length of the answer appropriate for the question?
   Is the answer short enough to be generated locally on mobile devices, but not too short?

   * -1 – Not assessable
   * 0  – Empty Response
   * 1  – Too Short
   * 2  – Too Long
   * 3  – Perfect Size

Assessment `-1` is reserved for incomplete responses that timed out before the model could
produce a reasonably long response. If the answer spans at least six complete sentences,
criteria 1 to 4 can still be judged, but not the message length. Smaller responses should
not be judged at all to avoid distorted results due to performance limitations.

## Performance Evaluation

To measure the execution time and generation speed of the models, the test runs are
recorded on different device classes, operating systems, browsers and runtimes.
Roughly speaking, these can be divided into mobile devices and desktop computers
for comparison.

* __Device Types:__ Laptop Computer, Desktop Computer, Smartphone, Tablet
* __Operating Systems:__ Linux, Windows, Android, Sailfish
* __Application Runtimes:__ Capacitor (Android), Firefox, Chrome, Edge, Opera

Where possible, different OS versions and devices with varying performance levels are
tested, with a preference for older laptops and low- to mid-end mobile devices. When
acceleration (e.g. through WebGPU) is available, it is sufficient to run only the tests
with acceleration enabled.

When tests using one model are finished, the test run is finished (be going back to
the welcome screen) and the browser or app is closed to release all memory. Afterwards
the browser or app is restarted and a new test run in recorded for the next model.
This prevents memory leaks (of which there seem to be plenty) to poison the test results.

The first test after loading a new model is performed twice to compare cold-start
and hot-start times.

A broad selection of mobile devices can be rented at
[Telekom Mobile Device Cloud](https://mobiledevice.cloud/) for about 100 € per 5 hours.
Dedicated Mac Mini desktop computers can be rented for 10 to 20 EUR per day at
[Scaleway](https://www.scaleway.com).

Useful reporting (which currently is not automated) can cluster the language models,
e.g., by device type and runtime, showing the minimum, maximum and average of each
measurement value recorded with the relevant test events.

## Tested Models

At least once, all models should be tested to acquire a broad dataset for quality
evaluation. On mobile devices at least the following should be tested:

* onnx-community/SmolLM2-135M-Instruct-ONNX: Smallest model as a baseline.

* LiquidAI/LFM2.5-1.2B-Instruct-ONNX: Good compromise between size and quality.
  The quality of the responses is not satisfying but better than all other
  same-sized models.

On higher-end devices onnx-community/gemma-4-E2B-it-ONNX can be tested to see, if
it is loading and if the performance is better than on the development laptop.
Because it seems like this model would provide the best responses but the performance
is very slow on the development machine.

Only semantic search and chat-based interactions are tested, as the specialized
language models for summarization, question answering and translation perform
poorly on the test data. Hence, they have not been ported to the Android inference
backend.

The test plans use the following parameters for all chat messages:

* Max. Tokens: 500
* Timeout: 2 minutes
* Message Delay: 5 seconds

## Test Plans

The pre-defined test planes cover the following tests. Test runs use a structured
remark test with the following pattern:

```text
Inference Engine | Use Case | Model-ID | Data Type | Device
```

For example:

```text
transformers.js | Semantic Search | sentence-transformers/all-MiniLM-L6-v2 | fp32 | webpgu
```

### Semantic Search

Reopen the browser or app and start a new test run for each model.
Perform the following queries, searching keywords only:

1. Wie funktioniert ein Computer?
2. Wie funktioniert ein Computer?
3. How does a computer work?
4. Was ist das WWW?
5. What is the WWW?
6. Was ist das World Wide Web?
7. What is the world wide web?

Repeat with the "full-text search option" enabled.

Notice how switching languages from English to German yields different results.
Sometimes the English question returns German pages, too, sometimes it doesn't.

### Context-Free Chat

Reopen the browser or app and start a new test run for each model.
In the first chat, ask the following questions about web development:

1. What is HTML?
2. What is HTML?
3. What is CSS?
4. What is JavaScript?

Next, start a new chat and ask the following more detailed questions:

1. What are parallel major/minor chords?
2. What are relative major/minor chords?
3. Explain the 2-5-1 chord progression using an example.

And finally, again in a new chat:

1. How are leap years calculated?
2. When did humans first land on the moon?
3. How did the Yamaha DX7 work?
4. What happened to the rock band Dire Straits?

Notice all the hallucinations and nonsense the models will output.

### Chat With Page

Reopen the browser or app and start a new test run for each model.
Visit the following text pages, start a new chat ask the following questions:

* English / Internet of Things:

  1. Please summarize.
  2. Are IoT devices and embedded devices the same?

* English / Embedded Systems:

  1. Translate to German.

* English / What Makes Up a Computer?:

  1. How does this relate to a generic laptop or PC?

* English / The Idea Behind the World Wide Web:

  1. Which HTML version was used for Beethoven's 5th symphony?

### Switching Models

The purpose of this test is to measure the performance degradation due to memory leaks
and memory consumption by loading and unloading different models in the same session.
To this end, on the context-free chat page, load each model and ask the same question
without closing the page:

Reopen the browser or app and start a new test run. Visit the context-free chat page
and, using each model, ask the following question:

* Question: "Was Einstein good at math?"
* Max Tokens: 100
