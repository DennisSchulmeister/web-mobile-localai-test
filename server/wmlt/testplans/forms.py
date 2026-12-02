# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                   import models
from ..admin             import admin_site
from django              import forms
from django.forms.models import BaseInlineFormSet
from django.urls         import reverse
from django.utils.html   import format_html

class StepTypeWidget(forms.Widget):
    """Custom widget that renders a link to navigate to the step's change view."""
    def __init__(self, instance, attrs=None):
        super().__init__(attrs)
        self.instance = instance

    def render(self, name, value, attrs=None, renderer=None):
        if self.instance.pk:
            model = models.TEST_STEP_MODELS_BY_TYPE[value]
            url   = reverse(f"{admin_site.name}:{model._meta.app_label}_{model._meta.model_name}_change", args=[self.instance.pk])
            return format_html('<p><a href="{}">➡️ &nbsp; {}</a></p>', url, self.instance.get_step_type_display())
        else:
            return format_html("***")
    

class TestStepInlineAdminForm(forms.ModelForm):
    """Make step type read-only for saved instances."""
    class Meta:
        model = models.TestStep
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        if self.instance.pk:
            step_type_field = self.fields["step_type"]
            step_type_field.disabled = True
            step_type_field.widget = StepTypeWidget(self.instance)

class TestStepInlineAdminFormSet(BaseInlineFormSet):
    """Multi-table-inheritance: Also save child when a new test step is created"""
    def save_new(self, form, commit=True):
        base  = form.save(commit=False)
        model = models.TEST_STEP_MODELS_BY_TYPE[base.step_type]
        step  = model(testplan=base.testplan, seqnr=base.seqnr)

        if commit:
            step.save()

        return step
