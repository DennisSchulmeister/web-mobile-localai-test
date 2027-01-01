# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                        import models

from datetime                 import timedelta
from datetime                 import timezone as datetime_timezone
from django                   import forms
from django.utils             import timezone
from django.utils.translation import gettext_lazy as _

class AIModelAdminForm(forms.ModelForm):
    """Hide API Key in the UI"""
    class Meta:
        model   = models.AIModel
        fields  = "__all__"
        widgets = {"api_key": forms.PasswordInput()}

    def __init__(self, *args, **kwargs):
        """Work around an UX problem of the password field and provide at least some visual
        feedback, when a saved model does have an API Key."""
        super().__init__(*args, **kwargs)

        if self.instance.pk and self.instance.api_key:
            self.fields["api_key"].help_text = _("Leave blank to keep the existing API Key.")

    def clean_api_key(self):
        """Restore saved API key when submitting the unchanged empty API key field."""
        api_key = self.cleaned_data["api_key"]
        return api_key or self.instance.api_key

class PromptTemplateModelForm(forms.ModelForm):
    """Prevent assigning the same use case and role twice to an AI model."""
    class Meta:
        model  = models.PromptTemplate
        fields = "__all__"

    def clean(self):
        cleaned_data = super().clean()
        ai_models    = cleaned_data.get("ai_models")
        use_case     = cleaned_data.get("use_case")
        role         = cleaned_data.get("role")

        if ai_models is not None and use_case and role:
            duplicates = models.PromptTemplate.objects.filter(
                ai_models__in=ai_models,
                use_case=use_case,
                role=role,
            ).exclude(pk=self.instance.pk)

            if duplicates.exists():
                self.add_error(
                    "ai_models",
                    _("Each AI model can be assigned at most one prompt template for the same use case and role."),
                )

        return cleaned_data

class TraceDateRangeForm(forms.Form):
    start_date = forms.DateTimeField(
        label  = _("From date and time"),
        widget = forms.DateTimeInput(format="%Y-%m-%dT%H:%M", attrs={"type": "datetime-local", "step": "60"}),
    )

    end_date = forms.DateTimeField(
        label  = _("Through date and time"),
        widget = forms.DateTimeInput(format="%Y-%m-%dT%H:%M", attrs={"type": "datetime-local", "step": "60"}),
    )

    def clean(self):
        cleaned_data = super().clean()

        for field in ("start_date", "end_date"):
            value = cleaned_data.get(field)
            if value and (value.second or value.microsecond):
                self.add_error(field, _("Enter a time with minute precision."))

        start_date   = cleaned_data.get("start_date")
        end_date     = cleaned_data.get("end_date")

        if start_date and end_date and end_date < start_date:
            self.add_error("end_date", _("The end date and time must not be before the start date and time."))
        elif end_date:
            try:
                if timezone.is_aware(end_date):
                    end_date = end_date.astimezone(datetime_timezone.utc)
                end_date + timedelta(minutes=1)
            except OverflowError:
                self.add_error("end_date", _("The end date and time is too late."))
            else:
                cleaned_data["end_date"] = end_date

        return cleaned_data
