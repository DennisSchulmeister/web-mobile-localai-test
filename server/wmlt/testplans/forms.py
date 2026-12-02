# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .      import models
from django import forms
from django.utils.html import format_html

class ReadOnlySelectWidget(forms.Widget):
    """Custom widget that renders a select value as a plain ''<p>''."""
    def __init__(self, choices, attrs=None):
        super().__init__(attrs)
        self.choices = choices

    def render(self, name, value, attrs=None, renderer=None):
        label = next(
            (choice_label for choice_value, choice_label in self.choices if choice_value == value),
            value,
        )
        return format_html("<p>{}</p>", label if label is not None else "")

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
            step_type_field.widget = ReadOnlySelectWidget(step_type_field.choices)
