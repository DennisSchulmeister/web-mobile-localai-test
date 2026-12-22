# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from ..                  import models
from ...auth.models      import AccessCode

from django.test         import TestCase
from django.urls         import reverse
from rest_framework.test import APIClient

class TestPlanAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.first_access_code = AccessCode.objects.create(access_code="FIRST", enabled=True)
        self.second_access_code = AccessCode.objects.create(access_code="SECOND", enabled=True)
        self.testplan = models.TestPlan.objects.create(name="Plan")
        self.step = models.StartTestRunStep.objects.create(
            testplan=self.testplan,
            seqnr=1,
            remarks="Start remarks",
        )

    def test_test_plan_resources_are_read_only_and_visible_with_valid_access_code(self):
        access_code = self.first_access_code.access_code
        self.client.credentials(HTTP_AUTHORIZATION=f"access-code {access_code}")

        expected_fields_by_step_id = {
            self.step.pk: ("backend_info",),
            models.StopTestRunStep.objects.create(testplan=self.testplan, seqnr=2).pk: (),
            models.PageNavigationStep.objects.create(testplan=self.testplan, seqnr=3, page_url="/test").pk: ("page_url",),
            models.LoadModelStep.objects.create(testplan=self.testplan, seqnr=4, model_id="model").pk: ("model_id",),
            models.SemanticSearchStep.objects.create(testplan=self.testplan, seqnr=5, query="query").pk: ("query",),
            models.StartChatStep.objects.create(testplan=self.testplan, seqnr=6).pk: (),
            models.ChatMessageStep.objects.create(testplan=self.testplan, seqnr=7, user_message="Hello").pk: ("user_message",),
        }

        for route_name in (
            "test_plan",
            "test_step",
        ):
            with self.subTest(route_name=route_name):
                response = self.client.get(reverse(f"{route_name}-list"))
                self.assertEqual(response.status_code, 200, response.data)

                response = self.client.post(reverse(f"{route_name}-list"), {}, format="json")
                self.assertEqual(response.status_code, 405)

        response = self.client.get(reverse("test_step-list"))
        self.assertEqual(response.status_code, 200, response.data)
        steps_by_id = {item["id"]: item for item in response.data}

        for step_id, expected_fields in expected_fields_by_step_id.items():
            with self.subTest(step_id=step_id):
                self.assertIn(step_id, steps_by_id)
                self.assertIn("_parameters_str", steps_by_id[step_id])
                for field in expected_fields:
                    self.assertIn(field, steps_by_id[step_id])

        response = self.client.get(reverse("test_step-detail", args=[self.step.pk]))
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn("remarks", response.data)
        self.assertEqual(response.data["_parameters_str"], "Start remarks")

        response = self.client.get(reverse("test_plan-detail", args=[self.testplan.pk]))
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["id"], self.testplan.pk)

    def test_test_status_is_scoped_to_access_code_and_matching_code_can_write(self):
        other_status = models.TestStatus.objects.create(
            access_code=self.second_access_code,
            testplan=self.testplan,
            engine_id="second-engine",
            status=models.StatusChoices.RUNNING,
        )
        access_code = self.first_access_code.access_code
        self.client.credentials(HTTP_AUTHORIZATION=f"access-code {access_code}")

        response = self.client.get(reverse("test_status-list"))
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data, [])

        response = self.client.post(
            reverse("test_status-list"),
            {
                "access_code": access_code,
                "testplan": self.testplan.pk,
                "engine_id": "first-engine",
                "status": models.StatusChoices.RUNNING,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        first_status_id = response.data["id"]

        response = self.client.get(reverse("test_status-detail", args=[other_status.pk]))
        self.assertEqual(response.status_code, 404)

        response = self.client.patch(
            reverse("test_status-detail", args=[first_status_id]),
            {"status": models.StatusChoices.PAUSED},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

        response = self.client.patch(
            reverse("test_status-detail", args=[first_status_id]),
            {"access_code": "SECOND", "status": models.StatusChoices.PAUSED},
            format="json",
        )
        self.assertEqual(response.status_code, 403, response.data)

        response = self.client.delete(
            reverse("test_status-detail", args=[first_status_id]),
            {"access_code": "SECOND"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

        response = self.client.delete(
            reverse("test_status-detail", args=[first_status_id]),
            {"access_code": access_code},
            format="json",
        )
        self.assertEqual(response.status_code, 204)
        self.assertFalse(models.TestStatus.objects.filter(pk=first_status_id).exists())

    def test_test_status_can_be_filtered_by_access_code_value(self):
        first_status = models.TestStatus.objects.create(
            access_code=self.first_access_code,
            testplan=self.testplan,
            engine_id="first-engine",
            status=models.StatusChoices.RUNNING,
        )
        models.TestStatus.objects.create(
            access_code=self.second_access_code,
            testplan=self.testplan,
            engine_id="second-engine",
            status=models.StatusChoices.RUNNING,
        )
        self.client.credentials(
            HTTP_AUTHORIZATION=f"access-code {self.first_access_code.access_code}"
        )

        response = self.client.get(
            reverse("test_status-list"),
            {"access_code": self.first_access_code.access_code},
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual([item["id"] for item in response.data], [first_status.pk])

    def test_test_status_includes_ordered_call_stack_with_parent_reference(self):
        test_status = models.TestStatus.objects.create(
            access_code=self.first_access_code,
            testplan=self.testplan,
            engine_id="first-engine",
            status=models.StatusChoices.RUNNING,
        )
        models.CallStack.objects.create(
            parent=test_status,
            nesting=2,
            testplan=self.testplan,
            teststep=self.step,
        )
        models.CallStack.objects.create(
            parent=test_status,
            nesting=1,
            testplan=self.testplan,
            teststep=self.step,
        )
        self.client.credentials(
            HTTP_AUTHORIZATION=f"access-code {self.first_access_code.access_code}"
        )

        response = self.client.get(reverse("test_status-detail", args=[test_status.pk]))

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual([item["nesting"] for item in response.data["stack"]], [1, 2])

    def test_updating_test_status_replaces_the_complete_call_stack(self):
        test_status = models.TestStatus.objects.create(
            access_code=self.first_access_code,
            testplan=self.testplan,
            engine_id="first-engine",
            status=models.StatusChoices.RUNNING,
        )
        old_call_stack = models.CallStack.objects.create(
            parent=test_status,
            nesting=1,
            testplan=self.testplan,
            teststep=self.step,
        )
        self.client.credentials(
            HTTP_AUTHORIZATION=f"access-code {self.first_access_code.access_code}"
        )
        status_url = reverse("test_status-detail", args=[test_status.pk])

        response = self.client.patch(
            status_url,
            {
                "access_code": self.first_access_code.access_code,
                "engine_id": "first-engine",
                "status": models.StatusChoices.PAUSED,
                "stack": [
                    {
                        "nesting": 2,
                        "testplan": self.testplan.pk,
                        "teststep": self.step.pk,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(models.CallStack.objects.filter(pk=old_call_stack.pk).exists())
        self.assertEqual([item["nesting"] for item in response.data["stack"]], [2])

        response = self.client.patch(
            status_url,
            {
                "access_code": self.first_access_code.access_code,
                "engine_id": "first-engine",
                "stack": [],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["stack"], [])
        self.assertFalse(models.CallStack.objects.filter(parent=test_status).exists())
