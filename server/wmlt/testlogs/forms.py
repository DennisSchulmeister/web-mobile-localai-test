# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                      import models
from ..admin                import admin_site
from ..forms                import DateTimeRangeForm
from django.core.exceptions import ValidationError
from django                 import forms
from django.forms.models    import BaseInlineFormSet
from django.urls            import reverse
from django.utils.html      import format_html
from django.utils.translation import gettext_lazy as _

class EventTypeWidget(forms.Widget):
    """Custom widget that renders a link to navigate to the events's change view."""
    def __init__(self, instance, attrs=None):
        super().__init__(attrs)
        self.instance = instance

    def render(self, name, value, attrs=None, renderer=None):
        if self.instance.pk:
            model = models.EVENT_MODELS_BY_TYPE[value]
            url   = reverse(f"{admin_site.name}:{model._meta.app_label}_{model._meta.model_name}_change", args=[self.instance.pk])
            return format_html('<p><a href="{}">➡️ &nbsp; {}</a></p>', url, self.instance.get_event_type_display())
        else:
            return format_html("***")

class EventInlineAdminForm(forms.ModelForm):
    """Make event type read-only for saved instances."""
    class Meta:
        model = models.Event
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        if self.instance.pk:
            event_type_field = self.fields["event_type"]
            event_type_field.disabled = True
            event_type_field.widget = EventTypeWidget(self.instance)

class EventInlineAdminFormSet(BaseInlineFormSet):
    """Multi-table-inheritance: Also save child when a new event is created"""
    def save_new(self, form, commit=True):
        base  = form.save(commit=False)
        model = models.EVENT_MODELS_BY_TYPE[base.event_type]
        event = model(testrun=base.testrun, timestamp=base.timestamp)

        if commit:
            event.save()

        return event

class TestRunScopedAdminForm(forms.ModelForm):
    """Limit related event choices to the selected test run."""
    scoped_fields = {}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        testrun_id = self.data.get(self.add_prefix("testrun")) if self.is_bound else self.initial.get("testrun")
        testrun_id = testrun_id or self.instance.testrun_id

        if testrun_id:
            try:
                testrun_id = models.TestRun._meta.pk.to_python(testrun_id)
            except (TypeError, ValueError, ValidationError):
                testrun_id = None

        for field_name, related_model in self.scoped_fields.items():
            if testrun_id is None:
                self.fields[field_name].queryset = related_model.objects.none()
            else:
                self.fields[field_name].queryset = related_model.objects.filter(testrun_id=testrun_id)

class ChatMessageEventAdminForm(TestRunScopedAdminForm):
    """Limit chat and model choices to the selected test run."""
    scoped_fields = {
        "chat":  models.StartChatEvent,
        "model": models.LoadModelEvent,
    }

    class Meta:
        model  = models.ChatMessageEvent
        fields = "__all__"

class RunPipelineEventAdminForm(TestRunScopedAdminForm):
    """Limit model choices to the selected test run."""
    scoped_fields = {"model": models.LoadModelEvent}

    class Meta:
        model  = models.RunPipelineEvent
        fields = "__all__"

class SemanticSearchEventAdminForm(TestRunScopedAdminForm):
    """Limit model choices to the selected test run."""
    scoped_fields = {"model": models.LoadModelEvent}

    class Meta:
        model  = models.SemanticSearchEvent
        fields = "__all__"

class QualityAssessmentDeleteForm(DateTimeRangeForm):
    judge_type = forms.ChoiceField(
        label    = _("Judge Type"),
        required = False,
        choices  = [("", _("All")), *models.QualityAssessment.JudgeType.choices],
    )

    judge_name = forms.ChoiceField(label=_("Judge Name"), required=False)
    model_id   = forms.ChoiceField(label=_("Model ID"), required=False)

    def __init__(self, *args, queryset, **kwargs):
        super().__init__(*args, **kwargs)

        judge_names = queryset.order_by("judge_name").values_list("judge_name", flat=True).distinct()

        model_ids = queryset.order_by("message__model__model_id").values_list(
            "message__model__model_id", flat=True,
        ).distinct()

        # Prefix values to distinguish "All" from empty names and missing models.
        self.fields["judge_name"].choices = [
            ("", _("All")),
            *((f"v{name}", name or _("(Empty)")) for name in judge_names),
        ]

        self.fields["model_id"].choices = [
            ("", _("All")),
            *(("n", _("(No model)")) if model_id is None else (f"v{model_id}", model_id or _("(Empty)"))
              for model_id in model_ids),
        ]
