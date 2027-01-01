# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from ..models                 import PipelineType
from ..models                 import StopTestRunReasonChoices

from django.db                import models
from django.utils.formats     import date_format
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from django.utils             import timezone
from django.core.validators   import MaxValueValidator
from django.core.validators   import MinValueValidator
from datetime                 import timedelta

class TestRun(models.Model):
    """A single testrun: Root for all other information"""
    class AppType(models.TextChoices):
        ANDROID = "ANDROID", _("Android")
        BROWSER = "BROWSER", _("Browser")

    class DeviceType(models.TextChoices):
        PHONE    = "PHONE",    _("Smartphone")
        TABLET   = "TABLET",   _("Tablet")
        PC       = "PC",       _("Personal Computer")
        SMART_TV = "SMART_TV", _("Smart TV")
        OTHER    = "OTHER",    _("Other")

    class OperatingSystemFamily(models.TextChoices):
        ANDROID  = "ANDROID",  _("Android")
        IOS      = "IOS",      _("iOS")
        LINUX    = "LINUX",    _("Linux")
        MACOS    = "MACOS",    _("mac OS")
        SAILFISH = "SAILFISH", _("Sailfish")
        WINDOWS  = "WINDOWS",  _("Windows")
        OTHER    = "OTHER",    _("Other")

    class BrowserFamily(models.TextChoices):
        BRAVE   = "BRAVE",   _("Brave")
        CHROME  = "CHROME",  _("Chrome")
        EDGE    = "EDGE",    _("Edge")
        FIREFOX = "FIREFOX", _("Firefox")
        OPERA   = "OPERA",   _("Opera")
        SAFARI  = "SAFARI",  _("Safari")
        OTHER   = "OTHER",   _("Other")

    testplan        = models.ForeignKey("wmlt_testplans.TestPlan", verbose_name=_("Test Plan"), on_delete=models.SET_NULL, blank=True, null=True)
    start_date      = models.DateTimeField(_("Started at"), default=timezone.now)
    access_code     = models.ForeignKey("wmlt_auth.AccessCode", verbose_name=_("Access Code"), on_delete=models.CASCADE, null=True)
    app_type        = models.CharField(_("App Type"), max_length=50, choices=AppType)
    device_type     = models.CharField(_("Device Type"), max_length=50, choices=DeviceType)
    device_model    = models.CharField(_("Device Model"), max_length=100)
    device_year     = models.PositiveIntegerField(_("Model Year"), blank=True, default=0)
    device_cpu      = models.CharField(_("CPU"), max_length=100, blank=True)
    os_family       = models.CharField(_("Operating System Family"), max_length=50, choices=OperatingSystemFamily)
    os_version      = models.CharField(_("Operating System Version"), max_length=50)
    browser_family  = models.CharField(_("Browser Family"), max_length=50, choices=BrowserFamily, blank=True, null=True)
    browser_version = models.CharField(_("Browser Version"), max_length=50, blank=True, default="")
    remarks         = models.CharField(_("Remarks"), max_length=505, blank=True)
    engine_id       = models.CharField(_("Engine Id"), max_length=50, blank=True)

    class Meta:
        verbose_name        = _("Test Run")
        verbose_name_plural = _("Test Runs")
        ordering            = ["-start_date"]

    def __str__(self):
        start_date = date_format(timezone.template_localtime(self.start_date), "DATETIME_FORMAT")
        return f"{start_date} | {self.access_code}" if self.access_code else start_date

class Event(models.Model):
    """Actions performed during a single test run"""
    class EventType(models.TextChoices):
        START_TESTRUN    = "START_TESTRUN",    _("Start Test Run")
        STOP_TESTRUN     = "STOP_TESTRUN",     _("Stop Test Run")
        PAGE_NAVIGATION  = "PAGE_NAVIGATION",  _("Page Navigation")
        GET_INFORMATION  = "GET_INFORMATION",  _("Get Information")
        LOAD_MODEL       = "LOAD_MODEL",       _("Load Model")
        UNLOAD_MODEL     = "UNLOAD_MODEL",     _("Unload Model")
        SEMANTIC_SEARCH  = "SEMANTIC_SEARCH",  _("Semantic Search")
        RUN_PIPELINE     = "RUN_PIPELINE",     _("Run Pipeline")
        START_CHAT       = "START_CHAT",       _("Start Chat")
        CHAT_MESSAGE     = "CHAT_MESSAGE",     _("Chat Message")

    class Status(models.TextChoices):
        RUNNING = "RUNNING", _("Running")
        SUCCESS = "SUCCESS", _("Success")
        ERROR   = "ERROR",   _("Error")

    testrun    = models.ForeignKey(TestRun, verbose_name=_("Test Run"), on_delete=models.CASCADE)
    timestamp  = models.DateTimeField(_("Timestamp"), default=timezone.now)
    event_type = models.CharField(_("Event Type"), max_length=30, choices=EventType)
    status     = models.CharField(_("Status"), max_length=10, choices=Status)
    notes      = models.TextField(_("Notes"), blank=True, default="")

    class Meta:
        verbose_name        = _("Event")
        verbose_name_plural = _("Events")
        ordering            = ["testrun", "timestamp"]
        get_latest_by       = "timestamp"

    def parameters_str(self):
        """Return parameters for display in the Django admin."""
        return ""

    def __str__(self):
        testrun   = f"{self.testrun}" if self.testrun else ""
        timestamp = date_format(timezone.template_localtime(self.timestamp), "DATETIME_FORMAT")

        if testrun:
            return f"{_("Test Run")} {testrun} | {timestamp} | {self.get_event_type_display()}"
        else:
            return f"{timestamp} | {self.get_event_type_display()}"

class EventMixin:
    """Mixin-class for events to hard-code the event type during saving in those cases
    where Django's ``save()`` method is actually being called (no bulk updates etc.)."""
    def save(self, event_type, *args, **kwargs):
        self.event_type = event_type

        if (update_fields := kwargs.get("update_fields")) is not None:
            update_fields = list(update_fields)

            # Empty update_fields list is a no-op save in Django
            if len(update_fields) > 0:
                if "event_type" not in update_fields:
                    update_fields.append("event_type")

                kwargs["update_fields"] = update_fields

        super().save(*args, **kwargs)

class StopReasonChoices(models.TextChoices):
    """Reason why inference has stopped. Mirrored in ``app/src/const.js``."""
    RUNNING    = "RUNNING",    _("Generation is still running")
    FINISHED   = "FINISHED",   _("Generation successfully finished")
    MANUAL     = "MANUAL",     _("Generation manually stopped")
    MAX_TOKENS = "MAX_TOKENS", _("Maximum number of tokens reached")
    TIMEOUT    = "TIMEOUT",    _("Timeout exceeded")
    ERROR      = "ERROR",      _("Error occurred")

class EventException(models.Model):
    """Caught exception. This is not an event in itself, but rather for any event
    a number of exceptions can be logged."""
    event   = models.ForeignKey(Event, verbose_name=_("Event"), on_delete=models.CASCADE)
    seqnr   = models.PositiveIntegerField(_("Sequence Number"))
    name    = models.CharField(_("Name"), max_length=50)
    message = models.TextField(_("Message"), blank=True)
    stack   = models.TextField(_("Stack Trace"), blank=True)

    class Meta:
        verbose_name        = _("Events – Exception")
        verbose_name_plural = _("Events – Exceptions")

    def __str__(self):
        return self.name

class StartTestRunEvent(EventMixin, Event):
    """Event: Start Testrun"""
    class Meta:
        verbose_name        = _("Events – Start Test Run")
        verbose_name_plural = _("Events – Start Test Run")

    def parameters_str(self):
        if self.testrun:
            return self.testrun.remarks
        else:
            return ""

    def save(self, *args, **kwargs):
        return super().save(self.EventType.START_TESTRUN, *args, **kwargs)

class StopTestRunEvent(EventMixin, Event):
    """Event: Stop Testrun"""
    reason = models.CharField(_("Reason"), max_length=10, choices=StopTestRunReasonChoices)

    class Meta:
        verbose_name        = _("Events – Stop Test Run")
        verbose_name_plural = _("Events – Stop Test Run")

    def parameters_str(self):
        return self.get_reason_display() if self.reason else ""

    def save(self, *args, **kwargs):
        return super().save(self.EventType.STOP_TESTRUN, *args, **kwargs)

class PageNavigationEvent(EventMixin, Event):
    """Event: Page Navigation"""
    page_url = models.CharField(_("Page URL"), max_length=50)

    class Meta:
        verbose_name        = _("Events – Page Navigation")
        verbose_name_plural = _("Events – Page Navigation")

    def parameters_str(self):
        return self.page_url

    def __str__(self):
        return self.page_url

    def save(self, *args, **kwargs):
        return super().save(self.EventType.PAGE_NAVIGATION, *args, **kwargs)

class GetInformationEvent(EventMixin, Event):
    """Event: Get engine information (head)"""
    engine_id   = models.CharField(_("Technical Id"), max_length=50)
    engine_name = models.CharField(_("Name"), max_length=50)

    class Meta:
        verbose_name        = _("Events – Information")
        verbose_name_plural = _("Events – Information")

    def parameters_str(self):
        return self.engine_name

    def __str__(self):
        return self.engine_name

    def save(self, *args, **kwargs):
        return super().save(self.EventType.GET_INFORMATION, *args, **kwargs)

class GetInformationLine(models.Model):
    """Event: Get engine information (lines)"""
    parent = models.ForeignKey(GetInformationEvent, verbose_name=_("Parent"), on_delete=models.CASCADE, related_name="lines")
    seqnr  = models.PositiveIntegerField(_("Sequence Number"))
    field  = models.CharField(_("Field"), max_length=50)
    icon   = models.CharField(_("Icon"), max_length=20)
    label  = models.CharField(_("Label"), max_length=512)
    value  = models.CharField(_("Value"), max_length=512, blank=True)

    class Meta:
        verbose_name        = _("Events – Information – Line")
        verbose_name_plural = _("Events – Information – Lines")
        ordering            = ["parent", "seqnr"]
        get_latest_by       = ["parent__timestamp", "seqnr"]

    def __str__(self):
        return f"{self.label}: {self.value}"

class LoadModelEvent(EventMixin, Event):
    """Event: Load Model"""
    pipeline  = models.CharField(_("Pipeline"), max_length=50, choices=PipelineType)
    engine_id = models.CharField(_("Engine ID"), max_length=50)
    model_id  = models.CharField(_("Model ID"), max_length=100)
    dtype     = models.CharField(_("Quantization"), max_length=10, blank=True)
    device    = models.CharField(_("Device"), max_length=20, blank=True)
    loadtime  = models.DurationField(_("Loading Duration"), blank=True, default=timedelta(0))

    class Meta:
        verbose_name        = _("Events – Load Model")
        verbose_name_plural = _("Events – Load Model")

    def parameters_str(self):
        result = [
            self.engine_id if self.engine_id else "",
            self.pipeline  if self.pipeline  else "",
            self.model_id  if self.model_id  else "",
            self.dtype     if self.dtype     else "",
            self.device    if self.device    else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

    def __str__(self):
        return self.parameters_str()

    def save(self, *args, **kwargs):
        return super().save(self.EventType.LOAD_MODEL, *args, **kwargs)

class UnloadModelEvent(EventMixin, Event):
    """Event: Unload Model"""
    class Meta:
        verbose_name        = _("Events – Unload Model")
        verbose_name_plural = _("Events – Unload Model")

    def parameters_str(self):
        return ""

    def save(self, *args, **kwargs):
        return super().save(self.EventType.UNLOAD_MODEL, *args, **kwargs)

class SemanticSearchEvent(EventMixin, Event):
    """Event: Semantic Search"""
    test_step          = models.ForeignKey("wmlt_testplans.SemanticSearchStep", verbose_name=_("Test Step"), on_delete=models.SET_NULL, blank=True, null=True)
    model              = models.ForeignKey(LoadModelEvent, verbose_name=_("Model"), on_delete=models.SET_NULL, blank=True, null=True)
    query              = models.CharField(_("Query"), max_length=505, blank=True)
    include_keywords   = models.BooleanField(_("Include Keywords"), default=False)
    include_sentences  = models.BooleanField(_("Include Sentences"), default=False)
    compare_embeddings = models.BooleanField(_("Compare Embeddings"), default=False)
    compare_strings    = models.BooleanField(_("Compare Strings"), default=False)
    download           = models.DurationField(_("Download Duration"), blank=True, default=timedelta(0))
    embedding          = models.DurationField(_("Embedding Duration"), blank=True, default=timedelta(0))
    search             = models.DurationField(_("Search Duration"), blank=True, default=timedelta(0))

    class Meta:
        verbose_name        = _("Events – Semantic Search")
        verbose_name_plural = _("Events – Semantic Search")

    def parameters_str(self):
        result = [
            self.query                    if self.query              else "",
            gettext("Include Keywords")   if self.include_keywords   else "",
            gettext("Include Sentences")  if self.include_sentences  else "",
            gettext("Compare Embeddings") if self.compare_embeddings else "",
            gettext("Compare Strings")    if self.compare_strings    else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

    def __str__(self):
        return self.query

    def save(self, *args, **kwargs):
        return super().save(self.EventType.SEMANTIC_SEARCH, *args, **kwargs)

class SemanticSearchResult(models.Model):
    """Event: Semantic Search (Result Line)"""
    class TextType(models.TextChoices):
        KEYWORD  = "KEYWORD",  _("Keyword")
        SENTENCE = "SENTENCE", _("Sentence")

    parent = models.ForeignKey(SemanticSearchEvent, verbose_name=_("Parent"), on_delete=models.CASCADE, related_name="results")
    seqnr  = models.PositiveIntegerField(_("Sequence Number"))
    file   = models.CharField(_("Page File"), max_length=50)
    title  = models.CharField(_("Page Title"), max_length=505)
    text   = models.CharField(_("Matched Text"), max_length=505)
    type   = models.CharField(_("Text Type"), max_length=15, choices=TextType)
    fit    = models.PositiveSmallIntegerField(_("Similarity in %"), validators=[MinValueValidator(0), MaxValueValidator(100)], blank=True, default=0)

    class Meta:
        verbose_name        = _("Events – Semantic Search – Result Line")
        verbose_name_plural = _("Events – Semantic Search – Result Lines")
        ordering            = ["parent", "seqnr"]
        get_latest_by       = ["parent__timestamp", "seqnr"]

    def __str__(self):
        return f"{self.title} | {self.text} | {self.fit}%"

class RunPipelineEvent(EventMixin, Event):
    """Event: Run pipeline (not chat) event"""
    test_step       = models.ForeignKey("wmlt_testplans.RunPipelineStep", verbose_name=_("Test Step"), on_delete=models.SET_NULL, blank=True, null=True)
    page_file       = models.CharField(_("Page File"), max_length=50)
    model           = models.ForeignKey(LoadModelEvent, verbose_name=_("Model"), on_delete=models.SET_NULL, blank=True, null=True)
    query           = models.CharField(_("Query"), max_length=505, blank=True)
    context         = models.TextField(_("Context"), blank=True)
    source_language = models.CharField(_("Source Language"), max_length=10, blank=True)
    target_language = models.CharField(_("Target Language"), max_length=10, blank=True)
    max_tokens      = models.PositiveIntegerField(_("Max Tokens"), blank=True, default=0)
    timeout         = models.PositiveSmallIntegerField(_("Response Timeout (Seconds)"), default=0, blank=True)
    result          = models.TextField(_("Result"), blank=True)
    runtime         = models.DurationField(_("Run Time"), blank=True, default=timedelta(0))
    stop_reason     = models.CharField(_("Stop Reason"), max_length=50, choices=StopReasonChoices)

    class Meta:
        verbose_name        = _("Events – Run Pipeline")
        verbose_name_plural = _("Events – Run Pipeline")

    def parameters_str(self):
        result = [
            self.query                     if self.query else "",
            str(self.max_tokens)           if self.max_tokens       else "",
            self.source_language           if self.source_language  else "",
            self.target_language           if self.target_language  else "",
            self.get_stop_reason_display() if self.stop_reason      else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

    def __str__(self):
        if self.model and self.model.pipeline:
            return f"{self.page_file} | {self.model.pipeline}"
        else:
            return self.page_file

    def save(self, *args, **kwargs):
        return super().save(self.EventType.RUN_PIPELINE, *args, **kwargs)

class StartChatEvent(EventMixin, Event):
    """Event: Start Chat"""
    page_file = models.CharField(_("Page File"), max_length=50, blank=True)

    class Meta:
        verbose_name        = _("Events – Start Chat")
        verbose_name_plural = _("Events – Start Chat")

    def __str__(self):
        timestamp = date_format(timezone.template_localtime(self.timestamp), "DATETIME_FORMAT")

        if self.page_file:
            return f"{self.page_file} | {timestamp}"
        else:
            return timestamp

    def save(self, *args, **kwargs):
        return super().save(self.EventType.START_CHAT, *args, **kwargs)

class ChatMessageEvent(EventMixin, Event):
    """Event: Chat Message"""
    test_step         = models.ForeignKey("wmlt_testplans.ChatMessageStep", verbose_name=_("Test Step"), on_delete=models.SET_NULL, blank=True, null=True)
    chat              = models.ForeignKey(StartChatEvent, verbose_name=_("Chat"), on_delete=models.CASCADE, blank=True, null=True)
    model             = models.ForeignKey(LoadModelEvent, verbose_name=_("Model"), on_delete=models.SET_NULL, blank=True, null=True)
    user_message      = models.TextField(_("User Message"), blank=True, default="")
    system_prompt     = models.TextField(_("System Prompt"), blank=True, default="")
    context           = models.TextField(_("Context"), blank=True, default="")
    temperature       = models.DecimalField(_("Temperature"), max_digits=4, decimal_places=2, default=0.0)
    no_repetition     = models.DecimalField(_("Repetition Penalty"), max_digits=4, decimal_places=2, default=0.0)
    sampling          = models.BooleanField(_("Sampling"), default=False)
    max_tokens        = models.PositiveIntegerField(_("Max Tokens"), blank=True, default=0)
    timeout           = models.PositiveSmallIntegerField(_("Response Timeout (Seconds)"), default=0, blank=True)
    assistant_message = models.TextField(_("Assistant Message"), blank=True, default="")
    first_token       = models.DurationField(_("First Token"), blank=True, default=timedelta(0))
    runtime           = models.DurationField(_("Run Time"), blank=True, default=timedelta(0))
    tokens            = models.PositiveIntegerField(_("Number of Tokens"), blank=True, default=0)
    tokens_per_second = models.FloatField(_("Tokens / Second"), blank=True, default=0.0)
    stop_reason       = models.CharField(_("Stop Reason"), max_length=50, choices=StopReasonChoices, blank=True, null=True)

    class Meta:
        verbose_name        = _("Events – Chat Message")
        verbose_name_plural = _("Events – Chat Message")

    def parameters_str(self):
        result = [
            self.user_message              if self.user_message  else "",
            str(self.temperature)          if self.temperature   else "",
            str(self.no_repetition)        if self.no_repetition else "",
            gettext("Sampling")            if self.sampling      else "",
            str(self.max_tokens)           if self.max_tokens    else "",
            str(self.timeout)              if self.timeout       else "",
            self.get_stop_reason_display() if self.stop_reason   else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

    def __str__(self):
        return f"{self.chat} | {self.model} | {self.user_message}"

    def save(self, *args, **kwargs):
        return super().save(self.EventType.CHAT_MESSAGE, *args, **kwargs)

class ChatMessageTimeFrame(models.Model):
    """AI generation speed over time for tracking warm-up and thermal throttling"""
    chat_message           = models.ForeignKey(ChatMessageEvent, verbose_name=_("Chat Message"), related_name="time_frames", on_delete=models.CASCADE)
    start_time             = models.FloatField(_("Start Time (Seconds)"), blank=True, default=0.0)
    window_size            = models.FloatField(_("Window Size (Seconds)"), blank=True, default=0.0)
    tokens                 = models.PositiveIntegerField(_("Number of Tokens"), blank=True, default=0)
    tokens_per_second      = models.FloatField(_("Tokens / Second"), blank=True, default=0.0)
    running_tokens         = models.PositiveIntegerField(_("Running Number of Tokens"), blank=True, default=0)
    running_tokens_per_sec = models.FloatField(_("Running Tokens / Second"), blank=True, default=0.0)

    class Meta:
        verbose_name        = _("Time Frame")
        verbose_name_plural = _("Time Frames")

    def __str__(self):
        return gettext("%(start_time)s Seconds | %(tokens)s Tokens | %(tokens_per_second)s Tokens / Second") % {
            "start_time": self.start_time,
            "tokens":  self.tokens,
            "tokens_per_second": self.tokens_per_second,
        }

class QualityAssessment(models.Model):
    """Quality evaluation of a generated chat message"""
    class JudgeType(models.TextChoices):
        HUMAN = "HUMAN", _("Human")
        LLM   = "LLM",   _("LLM")

    class MarkdownSyntax(models.IntegerChoices):
        NOT_ASSESSABLE   = -1, _("Not Assessable")
        COMPLETELY_WRONG =  0, _("Completely Wrong")
        MINOR_FLAWS      =  1, _("Markdown used with minor flaws")
        MD_NOT_USED      =  2, _("Plain text with no markup")
        NO_ERRORS_FOUND  =  3, _("Markup used with no errors")

    class Correctness(models.IntegerChoices):
        NOT_ASSESSABLE   = -1, _("Not Assessable")
        COMPLETELY_WRONG =  0, _("Completely Wrong")
        PARTIALLY_WRONG  =  1, _("Partially Wrong")
        MINOR_FLAWS      =  2, _("Minor Flaws")
        NO_ERRORS_FOUND  =  3, _("No Errors Found")

    class Profoundness(models.IntegerChoices):
        NOT_ASSESSABLE   = -1, _("Not Assessable")
        TOO_SUPERFICIAL  =  0, _("Insufficient level of detail")
        TOO_DETAILED     =  1, _("Mostly off-topic, irrelevant or beyond question")
        SHORT_OVERVIEW   =  2, _("Adequate answer for brief overview")
        PROFOUND         =  3, _("Adequate answer with examples and full details")

    class ThematicRelevance(models.IntegerChoices):
        NOT_ASSESSABLE   = -1, _("Not Assessable")
        UNRELATED_ANSWER =  0, _("No apparent attempt to carry out the requested task")
        LOOSELY_RELATED  =  1, _("Intent poorly understood or task not fully carried out")
        BEYOND_SCOPE     =  2, _("Intent understood with some parts beyond requested scope")
        PERFECT_FIT      =  3, _("Intent fully understood (errors in content allowed)")

    class MessageLength(models.IntegerChoices):
        NOT_ASSESSABLE = -1, _("Not Assessable")
        NO_RESPONSE    =  0, _("Empty response")
        TOO_SHORT      =  1, _("Too short, missing information")
        TOO_LONG       =  2, _("Too long, more than what was asked")
        PERFECT_SIZE   =  3, _("Perfect size to answer the question")

    message                  = models.ForeignKey(ChatMessageEvent, verbose_name=_("Chat Message"), on_delete=models.CASCADE)
    timestamp                = models.DateTimeField(_("Timestamp"), default=timezone.now)
    judge_type               = models.CharField(_("Judge Type"), max_length=15, choices=JudgeType)
    judge_name               = models.CharField(_("Judge Name"), max_length=50, blank=True)
    correct_syntax_grade     = models.SmallIntegerField(_("Correct Syntax"), blank=True, null=True, choices=MarkdownSyntax)
    correct_syntax_note      = models.CharField(_("Explanation"), max_length=1024, blank=True)
    correct_lingua_grade     = models.SmallIntegerField(_("Correct Lingua"), blank=True, null=True, choices=Correctness)
    correct_lingua_note      = models.CharField(_("Explanation"), max_length=1024, blank=True)
    correct_content_grade    = models.SmallIntegerField(_("Correct Content"), blank=True, null=True, choices=Correctness)
    correct_content_note     = models.CharField(_("Explanation"), max_length=1024, blank=True)
    profoundness_grade       = models.SmallIntegerField(_("Profoundness"), blank=True, null=True, choices=Profoundness)
    profoundness_note        = models.CharField(_("Explanation"), max_length=1024, blank=True)
    thematic_relevance_grade = models.SmallIntegerField(_("Thematic Relevance"), blank=True, null=True, choices=ThematicRelevance)
    thematic_relevance_note  = models.CharField(_("Explanation"), max_length=1024, blank=True)
    message_length_grade     = models.SmallIntegerField(_("Message Length"), blank=True, null=True, choices=MessageLength)
    message_length_note      = models.CharField(_("Explanation"), max_length=1024, blank=True)
    notes                    = models.TextField(_("Additional Notes"), blank=True, default="")

    class Meta:
        verbose_name        = _("Quality Assessment")
        verbose_name_plural = _("Quality Assessments")
        ordering            = ["message__chat__testrun", "timestamp"]
        get_latest_by       = "timestamp"

    def __str__(self):
        timestamp = date_format(timezone.template_localtime(self.timestamp), "DATETIME_FORMAT")

        result = [
            date_format(timezone.template_localtime(self.timestamp), "DATETIME_FORMAT"),
            self.get_judge_type_display() if self.judge_type else "",
            self.judge_name               if self.judge_name else "",
            str(self.message)             if self.message    else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

EVENT_MODELS_BY_TYPE = {
    Event.EventType.START_TESTRUN:   StartTestRunEvent,
    Event.EventType.STOP_TESTRUN:    StopTestRunEvent,
    Event.EventType.PAGE_NAVIGATION: PageNavigationEvent,
    Event.EventType.GET_INFORMATION: GetInformationEvent,
    Event.EventType.LOAD_MODEL:      LoadModelEvent,
    Event.EventType.UNLOAD_MODEL:    UnloadModelEvent,
    Event.EventType.SEMANTIC_SEARCH: SemanticSearchEvent,
    Event.EventType.RUN_PIPELINE:    RunPipelineEvent,
    Event.EventType.START_CHAT:      StartChatEvent,
    Event.EventType.CHAT_MESSAGE:    ChatMessageEvent,
}
