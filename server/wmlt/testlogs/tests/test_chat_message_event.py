# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .base                import NestedObjectsAPITestCase
from django.urls          import reverse
from wmlt.testlogs.models import ChatMessageEvent

class ChatMessageEventNestedObjectsTests(NestedObjectsAPITestCase):
    route_name = "chat_message_event"

    def test_create_saves_and_returns_nested_time_frames(self):
        response = self.create_event(
            self.route_name,
            {
                "time_frames": [
                    {
                        "start_time":             0.0,
                        "window_size":            0.5,
                        "tokens":                 4,
                        "tokens_per_second":      8.0,
                        "running_tokens":         12,
                        "running_tokens_per_sec": 7.5,
                    }
                ],
            },
        )

        event = ChatMessageEvent.objects.get(pk=response.data["id"])
        time_frame = event.time_frames.get()
        expected = {
            "start_time":             0.0,
            "window_size":            0.5,
            "tokens":                 4,
            "tokens_per_second":      8.0,
            "running_tokens":         12,
            "running_tokens_per_sec": 7.5,
        }

        self.assertEqual(
            (
                time_frame.start_time,
                time_frame.window_size,
                time_frame.tokens,
                time_frame.tokens_per_second,
                time_frame.running_tokens,
                time_frame.running_tokens_per_sec
            ),
            (
                expected["start_time"],
                expected["window_size"],
                expected["tokens"],
                expected["tokens_per_second"],
                expected["running_tokens"],
                expected["running_tokens_per_sec"]
            ),
        )
        self.assertEqual(response.data["time_frames"], [expected])
        self.assertNotIn("chat_message", response.data["time_frames"][0])

        get_response = self.client.get(reverse(f"{self.route_name}-detail", args=[event.pk]))
        self.assertEqual(get_response.status_code, 200, get_response.data)
        self.assertEqual(get_response.data["time_frames"], [expected])

    def test_patch_replaces_time_frames_and_omitting_it_preserves_existing_rows(self):
        created = self.create_event(
            self.route_name,
            {
                "time_frames": [
                    {
                        "start_time":             0.0,
                        "window_size":            0.5,
                        "tokens":                 4,
                        "tokens_per_second":      8.0,
                        "running_tokens":         12,
                        "running_tokens_per_sec": 7.5,
                    },
                ],
            },
        )
        event_id = created.data["id"]
        original_id = ChatMessageEvent.objects.get(pk=event_id).time_frames.get().pk

        replacement = {
            "start_time":             1.0,
            "window_size":            0.5,
            "tokens":                 6,
            "tokens_per_second":      6.0,
            "running_tokens":         15,
            "running_tokens_per_sec": 7.2,
        }

        response = self.client.patch(
            reverse(f"{self.route_name}-detail", args=[event_id]),
            {"time_frames": [replacement]},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        event = ChatMessageEvent.objects.get(pk=event_id)
        self.assertFalse(event.time_frames.filter(pk=original_id).exists())
        self.assertEqual(response.data["time_frames"], [replacement])

        response = self.client.patch(
            reverse(f"{self.route_name}-detail", args=[event_id]),
            {"user_message": "Updated"},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(event.time_frames.count(), 1)

    def test_patch_with_empty_time_frames_clears_nested_rows(self):
        created = self.create_event(
            self.route_name,
            {
                "time_frames": [
                    {
                        "start_time":             0.0,
                        "window_size":            0.5,
                        "tokens":                 4,
                        "tokens_per_second":      8.0,
                        "running_tokens":         12,
                        "running_tokens_per_sec": 7.5,
                    },
                ],
            },
        )

        response = self.client.patch(
            reverse(f"{self.route_name}-detail", args=[created.data["id"]]),
            {"time_frames": []},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["time_frames"], [])
        self.assertEqual(
            ChatMessageEvent.objects.get(pk=created.data["id"]).time_frames.count(),
            0,
        )
