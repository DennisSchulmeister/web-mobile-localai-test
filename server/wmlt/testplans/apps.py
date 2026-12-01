# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from django.apps               import AppConfig
from django.utils.translation  import gettext_lazy as _

class TestPlanApp(AppConfig):
    name         = "wmlt.testplans"
    label        = "wmlt_testplans"
    verbose_name = _("Test Plans")
