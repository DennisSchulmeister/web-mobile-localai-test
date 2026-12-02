# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from django import forms as django_forms
from django.contrib.auth.models import AnonymousUser
from django.test import RequestFactory
from django.test import TestCase

from wmlt.admin import admin_site
from wmlt.testplans import models
from wmlt.testplans.admin import TestStepInline
from wmlt.testplans.forms import ReadOnlySelectWidget

class TestStepInlineTests(TestCase):
    def test_step_type_is_read_only_for_saved_steps(self):
        testplan = models.TestPlan.objects.create(description="Test plan")
        models.TestStep.objects.create(
            testplan=testplan,
            seqnr=1,
            step_type=models.TestStep.StepType.START_TESTRUN,
        )
        inline = TestStepInline(models.TestPlan, admin_site)
        request = RequestFactory().get("/")
        request.user = AnonymousUser()
        formset_class = inline.get_formset(request)

        formset = formset_class(instance=testplan)
        new_form = formset_class.form(instance=models.TestStep(testplan=testplan))

        saved_step_type = formset.forms[0].fields["step_type"]
        new_step_type = new_form.fields["step_type"]

        self.assertTrue(saved_step_type.disabled)
        self.assertIsInstance(saved_step_type.widget, ReadOnlySelectWidget)
        self.assertFalse(new_step_type.disabled)
        self.assertIsInstance(new_step_type.widget, django_forms.Select)
        self.assertEqual(formset.forms[0]["step_type"].as_widget(), "<div>Start Test Run</div>")
        self.assertIn("Save test plan", str(inline.step_type_link(models.TestStep())))
