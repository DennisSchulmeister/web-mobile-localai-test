# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from django.db                import models
from django.utils             import timezone
from django.utils.translation import gettext_lazy as _

class TestPlan(models.Model):
    """Test plan: Collection of automated test steps"""
    description = models.CharField(_("Description"), max_length=255, blank=True, unique=True)
    explanation = models.TextField(_("Explanation"), blank=True, null=True)

    class Meta:
        verbose_name        = _("Test Plan")
        verbose_name_plural = _("Test Plans")
        ordering            = ["name"]

    def __str__(self):
        return self.name

class TestStep(models.Model):
    """A single test step within a test plan"""
    class StepType(models.TextChoices):
        START_TESTRUN    = "START_TESTRUN",    _("Start Test Run")
        STOP_TESTRUN     = "STOP_TESTRUN",     _("Stop Test Run")
        PAGE_NAVIGATION  = "PAGE_NAVIGATION",  _("Page Navigation")
        LOAD_MODEL       = "LOAD_MODEL",       _("Load Model")
        SEMANTIC_SEARCH  = "SEMANTIC_SEARCH",  _("Semantic Search")
        START_CHAT       = "START_CHAT",       _("Start Chat")
        CHAT_CATALOGUE   = "CHAT_CATALOGUE",   _("Chat Catalogue")

    test_plan       = models.ForeignKey(TestPlan, on_delete=models.CASCADE, related_name="steps")
    seqnr           = models.IntegerField(_("Sequence Number"))
    step_type       = models.CharField(_("Step Type"), max_length=30, choices=StepType)

    # Start Test Run
    st_manual_start = models.BooleanField(_("Must be manually started"), help_text=_("Enable this to allow manually restarting the app between test runs."))
    st_remarks      = models.CharField(_("Test Run Remarks"), max_length=255, blank=True)
    st_backend_info = models.BooleanField(_("Record information about the available AI backends"))

    # Page Navigation
    pn_page_url     = models.CharField(_("Page URL"), max_length=50)

    # Load Model
    lm_engine_id    = models.CharField(_("Engine ID"), max_length=25)
    lm_model_id     = models.CharField(_("Model ID"), max_length=100)
    lm_dtype        = models.CharField(_("Quantization"), max_length=10, blank=True)
    lm_device       = models.CharField(_("Device"), max_length=20, blank=True)

    # Semantic Search
    ss_query        = models.CharField(_("Query"), max_length=255, blank=True)
    ss_search_all   = models.BooleanField(_("Full-text Search"))
    ss_match_text   = models.BooleanField(_("Direct String Comparison"))

    # Chat Catalogue
    cc_catalogue    = models.ForeignKey("MessageCatalogue", on_delete=models.Cascade, related_name="test_steps")
    cc_max_tokens   = models.IntegerField(_("Max Tokens"), blank=True, null=True)
    cc_sampling     = models.BooleanField(_("Sampling"))
    cc_delay        = models.DurationField(_("Message Delay"), blank=True)
    cc_timeout      = models.DurationField(_("Response Timeout"), blank=True)

    class Meta:
        verbose_name        = _("Test Step")
        verbose_name_plural = _("Test Steps")
        ordering            = ["test_plan", "seqnr"]

    def __str__(self):
        return f"{self.testplan} / {self.seqnr} / {self.step_type}"

class TestStatus(models.Model):
    """Execution status of a test plan started with a given access code."""
    class Status(models.TextChoices):
        RUNNING  = "RUNNING",  _("Running")
        PAUSED   = "PAUSED",   _("Paused")
        FINISHED = "FINISHED", _("Finished")
        ABORTED  = "ABORTED",  _("Aborted")

    access_code  = models.ForeignKey("wmlt_auth.AccessCode", on_delete=models.CASCADE, related_name="test_status")
    test_plan    = models.ForeignKey(TestPlan, on_delete=models.CASCADE, related_name="test_status")
    timestamp    = models.DateTimeField(_("Timestamp"), default=timezone.now)
    status       = models.CharField(_("Status"), max_length=15, choices=Status)
    current_step = models.ForeignKey(TestStep, on_delete=models.SET_NULL, null=True)

    class Meta:
        verbose_name        = _("Test Status")
        verbose_name_plural = _("Test Status")
        ordering            = ["access_code", "test_plan"]
        get_latest_by       = "timestamp"

        constraints = [
            models.UniqueConstraint(fields=["access_code", "test_plan"])
        ]

    def __str__(self):
        return f"{self.access_code} / {self.test_plan}"

class MessageCatalogue(models.Model):
    """Message catalogue: A set of automatically sent chat messages"""
    description = models.CharField(_("Description"), max_length=255, blank=True, unique=True)
    explanation = models.TextField(_("Explanation"), blank=True, null=True)

    class Meta:
        verbose_name        = _("Message Catalogue")
        verbose_name_plural = _("Message Catalogues")
        ordering            = ["description"]

    def __str__(self):
        return self.description

class ChatMessage(models.Model):
    """A single chat message within a chat message catalogue"""
    catalogue        = models.ForeignKey(MessageCatalogue, related_name="messages")
    seqnr            = models.IntegerField(_("Sequence Number"))
    user_message     = models.TextField(_("User Message"), blank=True, null=True)
    example_response = models.TextField(_("Example Response"), blank=True, null=True)
    explanation      = models.TextField(_("Explanation"), blank=True, null=True)

    class Meta:
        verbose_name        = _("Chat Message")
        verbose_name_plural = _("Chat Messages")
        ordering            = ["catalogue", "seqnr"]

    def __str__(self):
        return f"{self.catalogue} / {self.user_message}"
