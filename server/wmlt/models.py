# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from django.db                import models
from django.utils.translation import gettext_lazy as _

class PipelineType(models.TextChoices):
    """Supported pipelines for AI generation."""
    SUMMARIZATION        = "summarization",        _("Summarization")
    TRANSLATION          = "translation",          _("Translation")
    QUESTION_ANSWERING   = "question-answering",   _("Question Answering")
    FEATURE_EXTRACTION   = "feature-extraction",   _("Feature Extraction")
    TEXT_GENERATION      = "text-generation",      _("Text Generation")
    TEXT2TEXT_GENERATION = "text2text-generation", _("Text-to-Text Generation")

class StopTestRunReasonChoices(models.TextChoices):
    FINISHED   = "FINISHED",    _("Test finished")
    ABORTED    = "ABORTED",     _("Test manually aborted")
    APP_CLOSED = "APP_CLOSED",  _("Application closed or crashed")
