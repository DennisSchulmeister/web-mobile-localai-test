# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from ..models                 import PipelineType

from django.core.exceptions   import ValidationError
from django.db                import models
from django.utils             import timezone
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _

class TestPlan(models.Model):
    """Test plan: Collection of automated test steps"""
    name       = models.CharField(_("Name"),  max_length=255, unique=True)
    notes      = models.TextField(_("Notes"), blank=True, default="")
    protect    = models.BooleanField(_("Test plan can only be started as a step within another test plan"), default=False)
    engine_ids = models.CharField(_("Inference Backends"), help_text=_("Comma-separated list of AI inference backends that must be available"), max_length=100, blank=True, default="")

    class Meta:
        verbose_name        = _("Test Plan")
        verbose_name_plural = _("Test Plans")
        ordering            = ["name"]

    def __str__(self):
        return self.name

class StatusChoices(models.TextChoices):
    RUNNING  = "RUNNING",  _("Running")
    PAUSED   = "PAUSED",   _("Paused")
    FINISHED = "FINISHED", _("Finished")
    ABORTED  = "ABORTED",  _("Aborted")

class TestStep(models.Model):
    """A single test step within a test plan"""
    class StepType(models.TextChoices):
        START_TESTRUN     = "START_TESTRUN",     _("Start Test Run")
        STOP_TESTRUN      = "STOP_TESTRUN",      _("Stop Test Run")
        RUN_TESTPLAN      = "RUN_TESTPLAN",      _("Run Test Plan")
        PAGE_NAVIGATION   = "PAGE_NAVIGATION",   _("Page Navigation")
        LOAD_MODEL        = "LOAD_MODEL",        _("Load Model")
        UNLOAD_MODEL      = "UNLOAD_MODEL",      _("Unload Model")
        SEMANTIC_SEARCH   = "SEMANTIC_SEARCH",   _("Semantic Search")
        RUN_PIPELINE      = "RUN_PIPELINE",      _("Run Pipeline"),
        START_CHAT        = "START_CHAT",        _("Start Chat")
        CHAT_MESSAGE      = "CHAT_MESSAGE",      _("Chat Message")

    testplan   = models.ForeignKey(TestPlan, verbose_name=_("Test Plan"), on_delete=models.CASCADE, related_name="steps")
    seqnr      = models.PositiveIntegerField(_("Sequence Number"))
    step_type  = models.CharField(_("Step Type"), max_length=30, choices=StepType)
    notes      = models.TextField(_("Notes"), blank=True, default="")
    post_delay = models.PositiveSmallIntegerField(_("Adjacent Delay (Seconds)"), default=0, blank=True, null=True)
    new_status = models.CharField(_("New Test Status"), max_length=15, choices=StatusChoices)

    class Meta:
        verbose_name        = _("Test Step")
        verbose_name_plural = _("Test Steps")
        ordering            = ["testplan", "seqnr"]

    def __str__(self):
        return f"{self.testplan} | {self.seqnr} | {self.get_step_type_display()} | {self.post_delay} | {self.get_new_status_display()}"

    def parameters_str(self):
        """Return parameters for display in the Django admin."""
        return ""

class TestStepMixin:
    """Mixin-class for test steps to hard-code the step type during saving in those cases
    where Django's ``save()`` method is actually being called (no bulk updates etc.)."""
    def save(self, step_type, *args, **kwargs):
        self.step_type = step_type

        if (update_fields := kwargs.get("update_fields")) is not None:
            update_fields = list(update_fields)

            # Empty update_fields list is a no-op save in Django
            if len(update_fields) > 0:
                if "step_type" not in update_fields:
                    update_fields.append("step_type")

                kwargs["update_fields"] = update_fields

        super().save(*args, **kwargs)

class StartTestRunStep(TestStepMixin, TestStep):
    """Steps – Start Test Run"""
    manual_start = models.BooleanField(_("Must be manually started"), default=False, help_text=_("Enable this to allow manually restarting the app between test runs."))
    backend_info = models.BooleanField(_("Record AI backend information"), default=False)
    remarks      = models.CharField(_("Test Run Remarks"), max_length=255, blank=True, default="")

    class Meta:
        verbose_name        = _("Steps – Start Test Run")
        verbose_name_plural = _("Steps – Start Test Run")

    def parameters_str(self):
        return self.remarks

    def save(self, *args, **kwargs):
        return super().save(self.StepType.START_TESTRUN, *args, **kwargs)

def stopReasonChoices():
    from wmlt.testlogs.models import StopTestRunEvent
    return StopTestRunEvent.Reason

class StopTestRunStep(TestStepMixin, TestStep):
    """Steps – Stop Test Run"""
    reason = models.CharField(_("Reason"), max_length=10, choices=stopReasonChoices)

    class Meta:
        verbose_name        = _("Steps – Stop Test Run")
        verbose_name_plural = _("Steps – Stop Test Run")

    def parameters_str(self):
        result = [
            self.get_reason_display()     if self.reason     else "",
            str(self.post_delay)          if self.post_delay else "",
            self.get_new_status_display() if self.new_status else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)
    
    def save(self, *args, **kwargs):
        return super().save(self.StepType.STOP_TESTRUN, *args, **kwargs)

class RunTestPlanStep(TestStepMixin, TestStep):
    """Steps – Run Test Plan"""
    callee        = models.ForeignKey(TestPlan, verbose_name=_("Test Plan"), on_delete=models.PROTECT, related_name="+", null=True, blank=True)
    override      = models.BooleanField(_("Override pipeline or chat message options"), default=False)
    temperature   = models.DecimalField(_("Temperature"), max_digits=4, decimal_places=2, default=0.0)
    no_repetition = models.DecimalField(_("Repetition Penalty"), max_digits=4, decimal_places=2, default=0.0)
    sampling      = models.BooleanField(_("Sampling"), default=False)
    max_tokens    = models.PositiveIntegerField(_("Max Tokens"), blank=True, null=True)
    timeout       = models.PositiveSmallIntegerField(_("Response Timeout (Seconds)"), default=0, blank=True, null=True)

    class Meta:
        verbose_name        = _("Steps – Run Test Plan")
        verbose_name_plural = _("Steps – Run Test Plan")

    def parameters_str(self):
        result = [str(self.callee) if self.callee else ""]

        if self.override:
            result.extend([
                str(self.temperature)   if self.temperature   else "",
                str(self.no_repetition) if self.no_repetition else "",
                gettext("Sampling")     if self.sampling      else "",
                str(self.max_tokens)    if self.override and self.max_tokens else "",
                str(self.timeout)       if self.timeout       else "",
            ])

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

    def save(self, *args, **kwargs):
        return super().save(self.StepType.RUN_TESTPLAN, *args, **kwargs)
    
class PageNavigationStep(TestStepMixin, TestStep):
    """Steps – Page Navigation"""
    page_url = models.CharField(_("Page URL"), max_length=50, blank=True, default="")

    class Meta:
        verbose_name        = _("Steps – Page Navigation")
        verbose_name_plural = _("Steps – Page Navigation")

    def parameters_str(self):
        return self.page_url

    def save(self, *args, **kwargs):
        return super().save(self.StepType.PAGE_NAVIGATION, *args, **kwargs)

class LoadModelStep(TestStepMixin, TestStep):
    """Steps – Load Model"""
    pipeline  = models.CharField(_("Pipeline"), max_length=50, choices=PipelineType)
    engine_id = models.CharField(_("Engine ID"), max_length=25, blank=True, default="")
    model_id  = models.CharField(_("Model ID"), max_length=100, blank=True, default="")
    dtype     = models.CharField(_("Quantization"), max_length=10, blank=True, default="")
    device    = models.CharField(_("Device"), max_length=20, blank=True, default="")

    class Meta:
        verbose_name        = _("Steps – Load Model")
        verbose_name_plural = _("Steps – Load Model")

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

    def save(self, *args, **kwargs):
        return super().save(self.StepType.LOAD_MODEL, *args, **kwargs)

class UnloadModelStep(TestStepMixin, TestStep):
    """Steps – Unload Model"""
    class Meta:
        verbose_name        = _("Steps – Unload Model")
        verbose_name_plural = _("Steps – Unload Model")

    def save(self, *args, **kwargs):
        return super().save(self.StepType.UNLOAD_MODEL, *args, **kwargs)
    
class SemanticSearchStep(TestStepMixin, TestStep):
    """Steps – Semantic Search"""
    query      = models.CharField(_("Query"), max_length=255, blank=True, default="")
    search_all = models.BooleanField(_("Full-text Search"), default=False)
    match_text = models.BooleanField(_("Direct String Comparison"), default=False)

    class Meta:
        verbose_name        = _("Steps – Semantic Search")
        verbose_name_plural = _("Steps – Semantic Search")

    def parameters_str(self):
        result = [
            self.query                          if self.query else "",
            gettext("Full-text-search")         if self.search_all else "",
            gettext("Direct String Comparison") if self.match_text else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

    def save(self, *args, **kwargs):
        return super().save(self.StepType.SEMANTIC_SEARCH, *args, **kwargs)

class RunPipelineStep(TestStepMixin, TestStep):
    """Steps – Run Pipeline"""
    query           = models.CharField(_("Query"), max_length=255, blank=True)
    target_language = models.CharField(_("Target Language"), max_length=10, blank=True)
    max_tokens      = models.PositiveIntegerField(_("Max Tokens"), blank=True, null=True)
    timeout         = models.PositiveSmallIntegerField(_("Response Timeout (Seconds)"), default=0, blank=True, null=True)

    class Meta:
        verbose_name        = _("Steps – Run Pipeline")
        verbose_name_plural = _("Steps – Run Pipeline")

    def parameters_str(self):
        result = [
            self.query            if self.query else "",
            self.target_language  if self.target_language  else "",
            str(self.max_tokens)  if self.max_tokens       else "",
            str(self.timeout)     if self.timeout          else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)
    
    def save(self, *args, **kwargs):
        return super().save(self.StepType.RUN_PIPELINE, *args, **kwargs)

class StartChatStep(TestStepMixin, TestStep):
    """Steps – Start Chat"""
    class Meta:
        verbose_name        = _("Steps – Start Chat")
        verbose_name_plural = _("Steps – Start Chat")

    def save(self, *args, **kwargs):
        return super().save(self.StepType.START_CHAT, *args, **kwargs)

class ChatMessageStep(TestStepMixin, TestStep):
    """Steps – Chat Message"""
    user_message     = models.TextField(_("User Message"), blank=True, default="")
    temperature      = models.DecimalField(_("Temperature"), max_digits=4, decimal_places=2, default=0.0)
    no_repetition    = models.DecimalField(_("Repetition Penalty"), max_digits=4, decimal_places=2, default=0.0)
    sampling         = models.BooleanField(_("Sampling"), default=False)
    example_response = models.TextField(_("Example Response"), blank=True, default="")
    max_tokens       = models.PositiveIntegerField(_("Max Tokens"), blank=True, null=True)
    timeout          = models.PositiveSmallIntegerField(_("Response Timeout (Seconds)"), default=0, blank=True, null=True)

    class Meta:
        verbose_name        = _("Steps – Chat Message")
        verbose_name_plural = _("Steps – Chat Message")

    def parameters_str(self):
        result = [
            self.user_message       if self.user_message  else "",
            str(self.temperature)   if self.temperature   else "",
            str(self.no_repetition) if self.no_repetition else "", 
            gettext("Sampling")     if self.sampling      else "",
            str(self.max_tokens)    if self.max_tokens    else "",
            str(self.timeout)       if self.timeout       else "",
        ]

        result = filter(lambda i: i != "", result)
        return " | ".join(result)

    def save(self, *args, **kwargs):
        return super().save(self.StepType.CHAT_MESSAGE, *args, **kwargs)

class TestStatus(models.Model):
    """Current execution status of a test plan started with a given access code."""
    access_code  = models.OneToOneField("wmlt_auth.AccessCode", verbose_name=_("Access Code"), on_delete=models.CASCADE, related_name="test_status")
    testplan     = models.ForeignKey(TestPlan, verbose_name=_("Test Plan"), on_delete=models.CASCADE, related_name="+")
    timestamp    = models.DateTimeField(_("Timestamp"), default=timezone.now)
    status       = models.CharField(_("Status"), max_length=15, choices=StatusChoices)

    class Meta:
        verbose_name        = _("Test Status")
        verbose_name_plural = _("Test Status")
        ordering            = ["access_code", "testplan"]
        get_latest_by       = "timestamp"

    def __str__(self):
        return f"{self.access_code} | {self.testplan}"

class CallStack(models.Model):
    """Simple stack-like model that tracks which test step of which test plan is
    currently running. Since test plans can include other test plans much like a
    sub-routine call, the numbered instances of this model resemble a call stack."""
    
    parent    = models.ForeignKey(TestStatus, verbose_name=_("Test Status"), on_delete=models.CASCADE, related_name="stack")
    nesting   = models.PositiveIntegerField(_("Nesting Level"))
    testplan  = models.ForeignKey(TestPlan, verbose_name=_("Test Plan"), on_delete=models.CASCADE, related_name="+")
    teststep  = models.ForeignKey(TestStep, verbose_name=_("Current Step"), on_delete=models.CASCADE, related_name="+")

    def clean(self):
        super().clean()

        if (
            self.teststep_id is not None
            and self.testplan_id is not None
            and self.teststep.testplan_id != self.testplan_id
        ):
            raise ValidationError({
                "teststep": _("The current step must belong to the selected test plan.")
            })

        if (
            self.nesting == 1
            and self.parent_id   is not None
            and self.testplan_id is not None
            and self.parent.testplan_id != self.testplan_id
        ):
            raise ValidationError({
                "testplan": _("The first nesting level must reference the same test plan as the parent status.")
            })

    class Meta:
        verbose_name        = _("Call Stack")
        verbose_name_plural = _("Call Stack")
        ordering            = ["parent", "nesting"]

    def __str__(self):
        return f"{self.nesting} | {self.teststep}"

TEST_STEP_MODELS_BY_TYPE = {
    TestStep.StepType.START_TESTRUN:   StartTestRunStep,
    TestStep.StepType.STOP_TESTRUN:    StopTestRunStep,
    TestStep.StepType.RUN_TESTPLAN:    RunTestPlanStep,
    TestStep.StepType.PAGE_NAVIGATION: PageNavigationStep,
    TestStep.StepType.LOAD_MODEL:      LoadModelStep,
    TestStep.StepType.UNLOAD_MODEL:    UnloadModelStep,
    TestStep.StepType.SEMANTIC_SEARCH: SemanticSearchStep,
    TestStep.StepType.RUN_PIPELINE:    RunPipelineStep,
    TestStep.StepType.START_CHAT:      StartChatStep,
    TestStep.StepType.CHAT_MESSAGE:    ChatMessageStep,
}
