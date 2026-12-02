# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from django.core.exceptions   import ValidationError
from django.db                import models
from django.utils             import timezone
from django.utils.translation import gettext_lazy as _

class QueryCatalogue(models.Model):
    """Query catalogue: A set of automatically sent search queries"""
    description = models.CharField(_("Description"), max_length=255, unique=True)
    explanation = models.TextField(_("Explanation"), blank=True, default="")

    class Meta:
        verbose_name        = _("Query Catalogue")
        verbose_name_plural = _("Query Catalogues")
        ordering            = ["description"]

    def __str__(self):
        return self.description

class SearchQuery(models.Model):
    """A single search query within a query catalogue"""
    catalogue = models.ForeignKey(QueryCatalogue, on_delete=models.CASCADE, related_name="queries")
    seqnr     = models.IntegerField(_("Sequence Number"))
    query     = models.CharField(_("Query"), max_length=255, blank=True, default="")

    class Meta:
        verbose_name        = _("Search Query")
        verbose_name_plural = _("Search Queries")
        ordering            = ["catalogue", "seqnr"]

    def __str__(self):
        if self.query:
            return f"{self.catalogue} / {self.query}"
        else:
            return str(self.catalogue)
    
class MessageCatalogue(models.Model):
    """Message catalogue: A set of automatically sent chat messages"""
    description = models.CharField(_("Description"), max_length=255, unique=True)
    explanation = models.TextField(_("Explanation"), blank=True, default="")

    class Meta:
        verbose_name        = _("Message Catalogue")
        verbose_name_plural = _("Message Catalogues")
        ordering            = ["description"]

    def __str__(self):
        return self.description

class ChatMessage(models.Model):
    """A single chat message within a chat message catalogue"""
    catalogue        = models.ForeignKey(MessageCatalogue, on_delete=models.CASCADE, related_name="messages")
    seqnr            = models.IntegerField(_("Sequence Number"))
    user_message     = models.TextField(_("User Message"), blank=True, default="")
    example_response = models.TextField(_("Example Response"), blank=True, default="")
    explanation      = models.TextField(_("Explanation"), blank=True, default="")

    class Meta:
        verbose_name        = _("Chat Message")
        verbose_name_plural = _("Chat Messages")
        ordering            = ["catalogue", "seqnr"]

    def __str__(self):
        if self.user_message:
            return f"{self.catalogue} / {self.user_message}"
        else:
            return str(self.catalogue)

class TestPlan(models.Model):
    """Test plan: Collection of automated test steps"""
    description = models.CharField(_("Description"), max_length=255, unique=True)
    explanation = models.TextField(_("Explanation"), blank=True, default="")

    class Meta:
        verbose_name        = _("Test Plan")
        verbose_name_plural = _("Test Plans")
        ordering            = ["description"]

    def __str__(self):
        return self.description

class TestStep(models.Model):
    """A single test step within a test plan"""
    class StepType(models.TextChoices):
        START_TESTRUN     = "START_TESTRUN",     _("Start Test Run")
        STOP_TESTRUN      = "STOP_TESTRUN",      _("Stop Test Run")
        PAGE_NAVIGATION   = "PAGE_NAVIGATION",   _("Page Navigation")
        LOAD_MODEL        = "LOAD_MODEL",        _("Load Model")
        SEMANTIC_SEARCH   = "SEMANTIC_SEARCH",   _("Semantic Search")
        QUERY_CATALOGUE   = "QUERY_CATALOGUE",   _("Search Query Catalogue")
        START_CHAT        = "START_CHAT",        _("Start Chat")
        CHAT_MESSAGE      = "CHAT_MESSAGE",      _("Chat Message")
        MESSAGE_CATALOGUE = "MESSAGE_CATALOGUE", _("Chat Message Catalogue")

    testplan  = models.ForeignKey(TestPlan, on_delete=models.CASCADE, related_name="steps")
    seqnr     = models.IntegerField(_("Sequence Number"))
    step_type = models.CharField(_("Step Type"), max_length=30, choices=StepType)

    class Meta:
        verbose_name        = _("Test Step")
        verbose_name_plural = _("Test Steps")
        ordering            = ["testplan", "seqnr"]

    def __str__(self):
        return f"{self.seqnr} / {self.get_step_type_display()}"

    def parameters_str(self):
        """Return parameters for display in the Django admin."""
        return ""

class TestStepMixin:
    """Mixin-class for test steps to hard-code the step type during saving in those cases
    where Django's ''save()'' method is actually being called (no bulk updates etc.)."""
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

class StopTestRunStep(TestStepMixin, TestStep):
    """Steps – Stop Test Run"""
    class Meta:
        verbose_name        = _("Steps – Stop Test Run")
        verbose_name_plural = _("Steps – Stop Test Run")

    def save(self, *args, **kwargs):
        return super().save(self.StepType.STOP_TESTRUN, *args, **kwargs)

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
    engine_id = models.CharField(_("Engine ID"), max_length=25, blank=True, default="")
    model_id  = models.CharField(_("Model ID"), max_length=100, blank=True, default="")
    dtype     = models.CharField(_("Quantization"), max_length=10, blank=True, default="")
    device    = models.CharField(_("Device"), max_length=20, blank=True, default="")

    class Meta:
        verbose_name        = _("Steps – Load Model")
        verbose_name_plural = _("Steps – Load Model")

    def parameters_str(self):
        result     = f"{self.model_id}"
        additional = ""

        if self.dtype:
            additional += f" {self.dtype}"

        if self.device:
            additional += f" {self.device}"

        additional = additional.strip();
        return f"{result} ({additional})" if additional else result

    def save(self, *args, **kwargs):
        return super().save(self.StepType.LOAD_MODEL, *args, **kwargs)

class SemanticSearchStep(TestStepMixin, TestStep):
    """Steps – Semantic Search"""
    query      = models.CharField(_("Query"), max_length=255, blank=True, default="")
    search_all = models.BooleanField(_("Full-text Search"), default=False)
    match_text = models.BooleanField(_("Direct String Comparison"), default=False)

    class Meta:
        verbose_name        = _("Steps – Semantic Search")
        verbose_name_plural = _("Steps – Semantic Search")

    def parameters_str(self):
        return self.query

    def save(self, *args, **kwargs):
        return super().save(self.StepType.SEMANTIC_SEARCH, *args, **kwargs)

class QueryCatalogueStep(TestStepMixin, TestStep):
    """Steps – Search Query Catalogue"""
    catalogue  = models.ForeignKey(QueryCatalogue, on_delete=models.CASCADE, related_name="test_steps", blank=True, null=True)
    search_all = models.BooleanField(_("Full-text Search"), default=False)
    match_text = models.BooleanField(_("Direct String Comparison"), default=False)

    class Meta:
        verbose_name        = _("Steps – Search Query Catalogue")
        verbose_name_plural = _("Steps – Search Query Catalogue")

    def parameters_str(self):
        return str(self.catalogue)

    def save(self, *args, **kwargs):
        return super().save(self.StepType.MESSAGE_CATALOGUE, *args, **kwargs)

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
    example_response = models.TextField(_("Example Response"), blank=True, default="")
    explanation      = models.TextField(_("Explanation"), blank=True, default="")
    max_tokens       = models.IntegerField(_("Max Tokens"), blank=True, null=True)
    sampling         = models.BooleanField(_("Sampling"), default=False)
    delay            = models.DurationField(_("Message Delay"), blank=True, null=True)
    timeout          = models.DurationField(_("Response Timeout"), blank=True, null=True)

    class Meta:
        verbose_name        = _("Steps – Chat Message")
        verbose_name_plural = _("Steps – Chat Message")

    def parameters_str(self):
        return self.user_message

    def save(self, *args, **kwargs):
        return super().save(self.StepType.CHAT_MESSAGE, *args, **kwargs)

class MessageCatalogueStep(TestStepMixin, TestStep):
    """Steps – Message Catalogue"""
    catalogue  = models.ForeignKey(MessageCatalogue, on_delete=models.CASCADE, related_name="test_steps", blank=True, null=True)
    max_tokens = models.IntegerField(_("Max Tokens"), blank=True, null=True)
    sampling   = models.BooleanField(_("Sampling"), default=False)
    delay      = models.DurationField(_("Message Delay"), blank=True, null=True)
    timeout    = models.DurationField(_("Response Timeout"), blank=True, null=True)

    class Meta:
        verbose_name        = _("Steps – Chat Message Catalogue")
        verbose_name_plural = _("Steps – Chat Message Catalogue")

    def parameters_str(self):
        return str(self.catalogue)

    def save(self, *args, **kwargs):
        return super().save(self.StepType.MESSAGE_CATALOGUE, *args, **kwargs)

class TestStatus(models.Model):
    """Current execution status of a test plan started with a given access code."""
    class Status(models.TextChoices):
        RUNNING  = "RUNNING",  _("Running")
        PAUSED   = "PAUSED",   _("Paused")
        FINISHED = "FINISHED", _("Finished")
        ABORTED  = "ABORTED",  _("Aborted")

    access_code  = models.ForeignKey("wmlt_auth.AccessCode", on_delete=models.CASCADE, related_name="test_status")
    testplan     = models.ForeignKey(TestPlan, on_delete=models.CASCADE, related_name="test_status")
    timestamp    = models.DateTimeField(_("Timestamp"), default=timezone.now)
    status       = models.CharField(_("Status"), max_length=15, choices=Status)
    current_step = models.ForeignKey(TestStep, on_delete=models.SET_NULL, null=True)

    def clean(self):
        super().clean()

        if (
            self.current_step_id is not None
            and self.testplan_id is not None
            and self.current_step.testplan_id != self.testplan_id
        ):
            raise ValidationError({
                "current_step": _("The current step must belong to the selected test plan.")
            })

    class Meta:
        verbose_name        = _("Test Status")
        verbose_name_plural = _("Test Status")
        ordering            = ["access_code", "testplan"]
        get_latest_by       = "timestamp"

        constraints = [
            models.UniqueConstraint(fields=["access_code", "testplan"], name="single_status_only")
        ]

    def __str__(self):
        return f"{self.access_code} / {self.testplan}"

TEST_STEP_MODELS_BY_TYPE = {
    TestStep.StepType.START_TESTRUN:     StartTestRunStep,
    TestStep.StepType.STOP_TESTRUN:      StopTestRunStep,
    TestStep.StepType.PAGE_NAVIGATION:   PageNavigationStep,
    TestStep.StepType.LOAD_MODEL:        LoadModelStep,
    TestStep.StepType.SEMANTIC_SEARCH:   SemanticSearchStep,
    TestStep.StepType.QUERY_CATALOGUE:   QueryCatalogueStep,
    TestStep.StepType.START_CHAT:        StartChatStep,
    TestStep.StepType.CHAT_MESSAGE:      ChatMessageStep,
    TestStep.StepType.MESSAGE_CATALOGUE: MessageCatalogueStep,
}
