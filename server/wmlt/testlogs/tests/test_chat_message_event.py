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

    def test_create_saves_and_returns_nested_time_series(self):
        response = self.create_event(
            self.route_name,
            {
                "time_series": [
                    {
                        "seconds":           0.5,
                        "tokens":            4,
                        "tokens_per_second": 8.0,
                    }
                ],
            },
        )

        event = ChatMessageEvent.objects.get(pk=response.data["id"])
        time_series = event.time_series.get()
        expected = {
            "seconds":           0.5,
            "tokens":            4,
            "tokens_per_second": 8.0,
        }

        self.assertEqual(
            (time_series.seconds, time_series.tokens, time_series.tokens_per_second),
            (expected["seconds"], expected["tokens"], expected["tokens_per_second"]),
        )
        self.assertEqual(response.data["time_series"], [expected])
        self.assertNotIn("chat_message", response.data["time_series"][0])

        get_response = self.client.get(reverse(f"{self.route_name}-detail", args=[event.pk]))
        self.assertEqual(get_response.status_code, 200, get_response.data)
        self.assertEqual(get_response.data["time_series"], [expected])

    def test_patch_replaces_time_series_and_omitting_it_preserves_existing_rows(self):
        created = self.create_event(
            self.route_name,
            {
                "time_series": [
                    {"seconds": 0.5, "tokens": 4, "tokens_per_second": 8.0},
                ],
            },
        )
        event_id = created.data["id"]
        original_id = ChatMessageEvent.objects.get(pk=event_id).time_series.get().pk

        replacement = {"seconds": 1.0, "tokens": 6, "tokens_per_second": 6.0}
        response = self.client.patch(
            reverse(f"{self.route_name}-detail", args=[event_id]),
            {"time_series": [replacement]},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        event = ChatMessageEvent.objects.get(pk=event_id)
        self.assertFalse(event.time_series.filter(pk=original_id).exists())
        self.assertEqual(response.data["time_series"], [replacement])

        response = self.client.patch(
            reverse(f"{self.route_name}-detail", args=[event_id]),
            {"user_message": "Updated"},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(event.time_series.count(), 1)

    def test_patch_with_empty_time_series_clears_nested_rows(self):
        created = self.create_event(
            self.route_name,
            {
                "time_series": [
                    {"seconds": 0.5, "tokens": 4, "tokens_per_second": 8.0},
                ],
            },
        )

        response = self.client.patch(
            reverse(f"{self.route_name}-detail", args=[created.data["id"]]),
            {"time_series": []},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["time_series"], [])
        self.assertEqual(
            ChatMessageEvent.objects.get(pk=created.data["id"]).time_series.count(),
            0,
        )
