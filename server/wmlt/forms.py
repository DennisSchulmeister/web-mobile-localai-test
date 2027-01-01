# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from datetime                 import timedelta
from datetime                 import timezone as datetime_timezone
from django                   import forms
from django.utils             import timezone
from django.utils.translation import gettext_lazy as _

class DateTimeRangeForm(forms.Form):
    start_date = forms.DateTimeField(
        label    = _("From date and time"),
        required = False,
        widget   = forms.DateTimeInput(format="%Y-%m-%dT%H:%M", attrs={"type": "datetime-local", "step": "60"}),
    )

    end_date = forms.DateTimeField(
        label    = _("Through date and time"),
        required = False,
        widget   = forms.DateTimeInput(format="%Y-%m-%dT%H:%M", attrs={"type": "datetime-local", "step": "60"}),
    )

    def clean(self):
        cleaned_data = super().clean()

        for field in ("start_date", "end_date"):
            value = cleaned_data.get(field)
            if value and (value.second or value.microsecond):
                self.add_error(field, _("Enter a time with minute precision."))

        start_date = cleaned_data.get("start_date")
        end_date   = cleaned_data.get("end_date")

        if start_date and end_date and end_date < start_date:
            self.add_error("end_date", _("The end date and time must not be before the start date and time."))
        elif end_date:
            try:
                if timezone.is_aware(end_date):
                    end_date = end_date.astimezone(datetime_timezone.utc)
                end_date + timedelta(minutes=1)
            except OverflowError:
                self.add_error("end_date", _("The end date and time is too late."))
            else:
                cleaned_data["end_date"] = end_date

        return cleaned_data

    def filter_timestamps(self, queryset):
        """Apply the supplied bounds to a timestamp queryset, including the end minute."""
        start_date = self.cleaned_data["start_date"]
        end_date   = self.cleaned_data["end_date"]

        if start_date:
            queryset = queryset.filter(timestamp__gte=start_date)
        if end_date:
            queryset = queryset.filter(timestamp__lt=end_date + timedelta(minutes=1))

        return queryset
