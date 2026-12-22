# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

import datetime, random, string

from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import Group as DjangoGroup
from django.db                  import models
from django.utils               import timezone
from django.utils.translation   import gettext_lazy as _

def random_access_code():
    alphabet = string.ascii_uppercase + string.digits
    return "".join(random.choice(alphabet) for _ in range(6))

class Group(DjangoGroup):
    """Own group model to pull it into this app"""
    pass

    class Meta:
        verbose_name        = _("User Group")
        verbose_name_plural = _("User Groups")

    def user_count(self):
        return self.user_set.count()

class User(AbstractUser):
    """Own user model to pull it into this app"""
    groups = models.ManyToManyField(
        Group,
        verbose_name       = _("Groups"),
        blank              = True,
        help_text          = _("The groups this user belongs to. A user will get all permissions granted to each of their groups."),
        related_name       = "user_set",
        related_query_name = "user",
    )

class AccessCode(models.Model):
    """API Access code"""
    access_code = models.CharField(_("Access Code"), max_length=10, default=random_access_code, unique=True, help_text=_("It is recommended to create one access code per device"))
    enabled     = models.BooleanField(_("Enabled"), default=False)
    remarks     = models.CharField(_("Remarks"), max_length=255, blank=True)
    notes       = models.TextField(_("Additional Notes"), blank=True, default="")

    class Meta:
        verbose_name        = _("Access Code")
        verbose_name_plural = _("Access Codes")
        ordering            = ["access_code"]

        indexes = [
            models.Index(fields=["access_code"])
        ]

    def __str__(self):
        return (
            f"{self.access_code} | "
            f"{_("Enabled") if self.enabled else _("Disabled")}"
        )
