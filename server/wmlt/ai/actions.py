# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                        import client, forms

from datetime                 import timedelta
from django.contrib           import messages
from django.core              import signing
from django.core.exceptions   import PermissionDenied
from django.http              import HttpResponseBadRequest
from django.shortcuts         import redirect
from django.template.response import TemplateResponse
from django.urls              import reverse
from django.utils             import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext
from pydantic                 import BaseModel

class TestResponse(BaseModel):
    """Response to a test message"""
    text: str

def test_ai_models(queryset):
    """Test the connection to the given AI models by sending and tracing
    a test message.

    Parameters:
        queryset: ``AIModel`` query set

    Returns:
        List of dictionaries keys ``model`` and ``response``. ``model`` is
        the ``AIModel`` instance and ``response`` the generated test response.
        If the model fails to produce a response, it will not be included.
    """
    result = []

    for model in queryset.all():
        if not model.model_id:
            continue

        ai_client = client.get_ai_client(model.model_id)
        ai_client.start_trace(description=_("Test AI Model"))

        response = ai_client.create(
            messages = [{
                "role":    "user",
                "content": _("This is a test. Please acknowledge.")
            }],
            response_model = TestResponse,
        )

        if response and response.text:
            result.append({
                "model":    model,
                "response": response,
            })

        ai_client.save_trace()

    return result

def delete_traces_in_timespan(model_admin, request):
    """Display a date/time range form and confirm deletion of matching traces and messages.

    The start and end minutes are inclusive. Requires delete permission and uses
    the admin's queryset regardless of the current list filters or selected rows.

    Parameters:
        model_admin: Trace model admin instance
        request: Current HTTP request
    """
    if not model_admin.has_delete_permission(request):
        raise PermissionDenied

    if request.method == "POST" and request.POST.get("confirm") == "yes":
        try:
            trace_ids = signing.loads(request.POST.get("selection", ""), salt="wmlt.ai.delete_traces")
        except signing.BadSignature:
            return HttpResponseBadRequest(_("Invalid deletion confirmation."))

        traces = model_admin.get_queryset(request).filter(pk__in=trace_ids)
        count = traces.count()
        traces.delete()

        model_admin.message_user(
            request,
            ngettext(
                "Deleted %(count)d message trace.",
                "Deleted %(count)d message traces.",
                count,
            ) % {"count": count},
            messages.SUCCESS,
        )

        return redirect(reverse("admin:wmlt_ai_trace_changelist", current_app=model_admin.admin_site.name))

    form = forms.TraceDateRangeForm(request.POST if request.method == "POST" else None)

    if request.method == "POST" and form.is_valid():
        traces = list(model_admin.get_queryset(request).filter(
            timestamp__gte = form.cleaned_data["start_date"],
            timestamp__lt  = form.cleaned_data["end_date"] + timedelta(minutes=1),
        ))

        request.current_app = model_admin.admin_site.name
        return TemplateResponse(request, "wmlt_ai/trace/confirm_delete_by_date.html", {
            **model_admin.admin_site.each_context(request),
            "title":     _("Are you sure?"),
            "opts":      model_admin.opts,
            "traces":    traces,
            "selection": signing.dumps([trace.pk for trace in traces], salt="wmlt.ai.delete_traces", compress=True),
        })

    request.current_app = model_admin.admin_site.name

    return TemplateResponse(request, "wmlt_ai/trace/delete_by_date.html", {
        **model_admin.admin_site.each_context(request),
        "title":     _("Delete message traces in date/time range"),
        "opts":      model_admin.opts,
        "form":      form,
        "time_zone": timezone.get_current_timezone_name(),
    })
