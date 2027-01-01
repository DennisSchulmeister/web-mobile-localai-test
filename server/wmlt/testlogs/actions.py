# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

import enum, logging

from .                        import forms, models
from ..ai.client              import get_all_ai_clients
from ..ai.models              import PromptTemplate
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
from pydantic                 import Field

logger = logging.getLogger(__name__)

def delete_quality_assessments_in_timespan(model_admin, request):
    """Confirm and delete assessments matching a date/time range and optional filters.

    Supplied start and end minutes are inclusive; omitted bounds are unrestricted.
    Requires delete permission and ignores list filters and selected rows.

    Parameters:
        model_admin: Quality assessment model admin instance
        request: Current HTTP request
    """
    if not model_admin.has_delete_permission(request):
        raise PermissionDenied

    if request.method == "POST" and request.POST.get("confirm") == "yes":
        try:
            ids = signing.loads(request.POST.get("selection", ""), salt="wmlt.testlogs.delete_assessments")
        except signing.BadSignature:
            return HttpResponseBadRequest(_("Invalid deletion confirmation."))

        entries = model_admin.get_queryset(request).filter(pk__in=ids)
        count   = entries.count()

        entries.delete()

        model_admin.message_user(
            request,
            ngettext(
                "Deleted %(count)d quality assessment.",
                "Deleted %(count)d quality assessments.",
                count,
            ) % {"count": count},
            messages.SUCCESS,
        )

        return redirect(reverse("admin:wmlt_testlogs_qualityassessment_changelist", current_app=model_admin.admin_site.name))

    queryset = model_admin.get_queryset(request)

    form = forms.QualityAssessmentDeleteForm(
        request.POST if request.method == "POST" else None,
        queryset=queryset,
    )

    if request.method == "POST" and form.is_valid():
        entries = form.filter_timestamps(queryset)

        if form.cleaned_data["judge_type"]:
            entries = entries.filter(judge_type=form.cleaned_data["judge_type"])
        if form.cleaned_data["judge_name"]:
            entries = entries.filter(judge_name=form.cleaned_data["judge_name"][1:])
        if form.cleaned_data["model_id"] == "n":
            entries = entries.filter(message__model__isnull=True)
        elif form.cleaned_data["model_id"]:
            entries = entries.filter(message__model__model_id=form.cleaned_data["model_id"][1:])

        entries = list(entries.select_related("message__model"))
        request.current_app = model_admin.admin_site.name

        return TemplateResponse(request, "wmlt_testlogs/qualityassessment/confirm_delete_by_date.html", {
            **model_admin.admin_site.each_context(request),
            "title":       _("Are you sure?"),
            "opts":        model_admin.opts,
            "assessments": entries,
            "selection":   signing.dumps(
                [assessment.pk for assessment in entries],
                salt     = "wmlt.testlogs.delete_assessments",
                compress = True,
            ),
        })

    request.current_app = model_admin.admin_site.name
    return TemplateResponse(request, "wmlt_testlogs/qualityassessment/delete_by_date.html", {
        **model_admin.admin_site.each_context(request),
        "title":     _("Delete quality assessments in date/time range"),
        "opts":      model_admin.opts,
        "form":      form,
        "time_zone": timezone.get_current_timezone_name(),
    })

class MarkdownSyntax(enum.IntEnum):
    NOT_ASSESSABLE   = -1
    COMPLETELY_WRONG = 0
    MINOR_FLAWS      = 1
    MD_NOT_USED      = 2
    NO_ERRORS_FOUND  = 3

class Correctness(enum.IntEnum):
    NOT_ASSESSABLE   = -1
    COMPLETELY_WRONG = 0
    PARTIALLY_WRONG  = 1
    MINOR_FLAWS      = 2
    NO_ERRORS_FOUND  = 3

class ThematicRelevance(enum.IntEnum):
    NOT_ASSESSABLE   = -1
    UNRELATED_ANSWER = 0
    LOOSELY_RELATED  = 1
    BEYOND_SCOPE     = 2
    PERFECT_FIT      = 3

class MessageLength(enum.IntEnum):
    NOT_ASSESSABLE = -1
    NO_RESPONSE    = 0
    TOO_SHORT      = 1
    TOO_LONG       = 2
    PERFECT_SIZE   = 3

class MarkdownSyntaxJudgement(BaseModel):
    grade: MarkdownSyntax = Field(
        description = (
            "Choose one rating:"
            " -1 = Not Assessable;"
            "  0 = Completely Wrong;"
            "  1 = Markdown used with minor flaws;"
            "  2 = Plain text with no markup;"
            "  3 = Markup used with no errors."
        )
    )

    note: str = Field(description="Short explanation with findings and reason for the judgement")

class CorrectnessJudgement(BaseModel):
    grade: Correctness = Field(
        description = (
            "Choose one rating:"
            " -1 = Not Assessable;"
            "  0 = Completely Wrong;"
            "  1 = Partially Wrong;"
            "  2 = Minor Flaws;"
            "  3 = No Errors Found."
        )
    )

    note: str = Field(description="Short explanation with findings and reason for the judgement")

class ProfoundnessJudgement(BaseModel):
    grade: Correctness = Field(
        description = (
            "Choose one rating:"
            " -1 = Not Assessable;"
            "  0 = Insufficient level of detail;"
            "  1 = Mostly off-topic, irrelevant or beyond question;"
            "  2 = Adequate albeit short answer;"
            "  3 = Adequate detailed answer."
        )
    )

    note: str = Field(description="Short explanation with findings and reason for the judgement")

class RelevanceJudgement(BaseModel):
    grade: ThematicRelevance = Field(
        description = (
            "Choose one rating:"
            " -1 = Not Assessable;"
            "  0 = No apparent attempt to carry out the requested task;"
            "  1 = Intent poorly understood or task not fully carried out;"
            "  2 = Intent understood with some parts beyond requested scope;"
            "  3 = Intent fully understood (errors in content allowed)."
        )
    )

    note: str = Field(description="Short explanation with findings and reason for the judgement")

class LengthJudgement(BaseModel):
    grade: MessageLength = Field(
        description = (
            "Choose one rating:"
            " -1 = Not Assessable;"
            "  0 = Empty response;"
            "  1 = Too short, missing information;"
            "  2 = Too long, more than what was asked;"
            "  3 = Perfect size to answer the question."
        )
    )

    note: str = Field(description="Short explanation with findings and reason for the judgement")

class QualityAssessment(BaseModel):
    """Quality assessment of AI generated chat response."""
    syntax: MarkdownSyntaxJudgement = Field(
        description = "Syntactic quality: Is the markdown and HTML syntax of the response formally correct?"
    )

    lingua: CorrectnessJudgement = Field(
        description = "Linguistic quality: Are language, punctuation and grammar correct?"
    )

    content: CorrectnessJudgement = Field(
        description = "Quality of content: Is the answer factually correct, complete and easy to understand?"
    )

    profoundness: ProfoundnessJudgement = Field(
        description = "Profoundness of the explanation: Is the level of detail of the response adequate?"
    )

    relevance: RelevanceJudgement = Field(
        description = "Thematic relevance: To what extent is the intent of the question understood and followed?"
    )

    length: LengthJudgement = Field(
        description = (
            "Answer length: Is the length of the answer appropriate for the question? "
            "Is the answer short enough to be generated locally on mobile devices, but not too short?"
        )
    )

    notes: str = Field(description="Additional notes")

def iter_ai_quality_assessment(queryset):
    """Add missing AI quality assessments for the given chat messages.

    Parameters:
        queryset: ``ChatMessage`` query set

    Returns an iterator for status objects. A status is returned before and after each
    processed chat message. The status object has the following form:

    .. code-block::

        {
            "chat_message": ChatMessage,
            "model_id":     AIModel.model_id,
            "status":       "start" | "success" | "error",
            "error":        Exception | None,
        }
    """
    ai_clients = get_all_ai_clients()

    for chat_message in queryset.all():
        for ai_client in ai_clients:
            try:
                if models.QualityAssessment.objects.filter(
                    message__pk = chat_message.pk,
                    judge_type  = models.QualityAssessment.JudgeType.LLM,
                    judge_name  = ai_client.model_id,
                ).count():
                    continue

                yield {
                    "chat_message": chat_message,
                    "model_id":     ai_client.model_id,
                    "status":       "start",
                    "error":        None
                }

                ai_trace = ai_client.start_trace(
                    description=_("Quality Assessment for Chat Message [%(chat_message_id)s]")
                    % {"chat_message_id": chat_message.id}
                )

                templates = PromptTemplate.objects.for_use_case(
                    model_id = ai_client.model_id,
                    use_case = PromptTemplate.UseCase.QUALITY_ASSESSMENT
                )

                response = ai_client.create(
                    messages       = [template.apply_template({"msg": chat_message}) for template in templates],
                    response_model = QualityAssessment,
                )

                ai_client.save_trace()      # Only now we have the Trace ID

                models.QualityAssessment(
                    message                  = chat_message,
                    judge_type               = models.QualityAssessment.JudgeType.LLM,
                    judge_name               = ai_client.model_id,
                    ai_trace                 = ai_trace,
                    correct_syntax_grade     = response.syntax.grade,
                    correct_syntax_note      = response.syntax.note[0:1024],
                    correct_lingua_grade     = response.lingua.grade,
                    correct_lingua_note      = response.lingua.note[0:1024],
                    correct_content_grade    = response.content.grade,
                    correct_content_note     = response.content.note[0:1024],
                    profoundness_grade       = response.profoundness.grade,
                    profoundness_note        = response.profoundness.note[0:1024],
                    thematic_relevance_grade = response.relevance.grade,
                    thematic_relevance_note  = response.relevance.note[0:1024],
                    message_length_grade     = response.length.grade,
                    message_length_note      = response.length.note[0:1024],
                    notes                    = response.notes,
                ).save()

                yield {
                    "chat_message": chat_message,
                    "model_id":     ai_client.model_id,
                    "status":       "success",
                    "error":        None
                }
            except Exception as error:
                logger.exception(_("Error during AI quality assessment"))

                yield {
                    "chat_message": chat_message,
                    "model_id":     ai_client.model_id,
                    "status":       "error",
                    "error":        error,
                }

def run_ai_quality_assessment(queryset):
    """Add missing AI quality assessments for the given chat messages.

    Parameters:
        queryset: ``ChatMessage`` query set

    Returns:
        - Number of created quality assessments
        - Number of errors
    """
    count_created = 0
    count_errors  = 0

    for status in iter_ai_quality_assessment(queryset):
        if status["status"] == "success":
            count_created += 1
        elif status["status"] == "error":
            count_errors += 1

    return count_created, count_errors
