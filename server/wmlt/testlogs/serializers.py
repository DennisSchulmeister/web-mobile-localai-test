# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                          import models
from ..auth.models              import AccessCode
from ..auth.serializers         import AccessCodeCheckingModelSerializer

from django.db                  import transaction
from django.db.models           import Max
from rest_framework             import serializers
from rest_framework.serializers import ModelSerializer

class TestRunSerializer(AccessCodeCheckingModelSerializer):
    access_code = serializers.SlugRelatedField(
        slug_field = "access_code",
        queryset   = AccessCode.objects.all(),
        required   = False,
        allow_null = True,
    )

    class Meta:
        model  = models.TestRun
        fields = "__all__"

    def get_access_code_from_request_body(self, attrs):
        """Since this is the testrun itself, the access code is not read from
        database but the request body here.
        """
        access_code = attrs.get("access_code")
        return access_code.access_code if access_code is not None else None

class AbstractEventSerializer(AccessCodeCheckingModelSerializer):
    def get_testrun(self, attrs):
        if (testrun := attrs.get("testrun", None)) is not None:
            return testrun
        elif self.instance is not None:
            return self.instance.testrun
        else:
            return None

    def get_access_code_from_request_body(self, attrs):
        if (testrun := self.get_testrun(attrs)) is not None and testrun.access_code is not None:
            return testrun.access_code.access_code
        else:
            return None

class EventExceptionSerializer(AbstractEventSerializer):
    seqnr = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model  = models.EventException
        fields = "__all__"

    def to_internal_value(self, data):
        if data.get("seqnr") == "":
            data = data.copy()
            data["seqnr"] = None

        return super().to_internal_value(data)

    def validate(self, attrs):
        if self.instance is None and attrs.get("seqnr") is None:
            event = attrs["event"]
            previous_seqnr = models.EventException.objects.filter(event=event).aggregate(max_seqnr=Max("seqnr"))["max_seqnr"]
            attrs["seqnr"] = 1 if previous_seqnr is None else previous_seqnr + 1

        return super().validate(attrs)

    def get_testrun(self, attrs):
        """``EventException`` is no event in itself, but is related to an event whose testrun
        must match the access code presented in the HTTP request header."""
        if (event := attrs.get("event", None)) is not None:
            return event.testrun
        elif self.instance is not None:
            return self.instance.event.testrun
        else:
            return None

class StartTestRunEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.START_TESTRUN)

    class Meta:
        model  = models.StartTestRunEvent
        fields = "__all__"

class StopTestRunEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.STOP_TESTRUN)

    class Meta:
        model  = models.StopTestRunEvent
        fields = "__all__"

class PageNavigationEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.PAGE_NAVIGATION)

    class Meta:
        model  = models.PageNavigationEvent
        fields = "__all__"

class GetInformationLineSerializer(ModelSerializer):
    class Meta:
        model  = models.GetInformationLine

        # Cannot use "__all__" here because that would mark the parent attribute as required.
        # But the parent shall be invisible to the client and be added during saving, instead.
        fields = ["id", "seqnr", "field", "icon", "label", "value"]
        read_only_fields = ["id"]

class GetInformationEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.GET_INFORMATION)

    class Meta:
        model  = models.GetInformationEvent
        fields = "__all__"

    # Must match the related_name of the relation
    lines = GetInformationLineSerializer(many=True, required=False)

    @transaction.atomic
    def create(self, validated_data):
        """Create nested event lines since DRF doesn't automatically save nested data"""
        lines_data = validated_data.pop("lines", None)
        event = super().create(validated_data)

        if lines_data is not None:
            for line_data in lines_data:
                event.lines.create(**line_data)

        return event

    @transaction.atomic
    def update(self, instance, validated_data):
        """Update nested event lines since DRF doesn't automatically save nested data"""
        lines_data = validated_data.pop("lines", None)
        event = super().update(instance, validated_data)

        if lines_data is not None:
            event.lines.all().delete()

            for line_data in lines_data:
                event.lines.create(**line_data)

        return event

class LoadModelEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.LOAD_MODEL)

    class Meta:
        model  = models.LoadModelEvent
        fields = "__all__"

class UnloadModelEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.UNLOAD_MODEL)

    class Meta:
        model  = models.UnloadModelEvent
        fields = "__all__"

class SemanticSearchResultSerializer(ModelSerializer):
    class Meta:
        model  = models.SemanticSearchResult

        # Cannot use "__all__" here because that would mark the parent attribute as required.
        # But the parent shall be invisible to the client and be added during saving, instead.
        fields = ["seqnr", "file", "title", "text", "type", "fit"]
        read_only_fields = ["id"]

class SemanticSearchEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.SEMANTIC_SEARCH)

    class Meta:
        model  = models.SemanticSearchEvent
        fields = "__all__"

    # Must match the related_name of the relation
    results = SemanticSearchResultSerializer(many=True, required=False)

    @staticmethod
    def create_results(event, results_data):
        for result_data in results_data:
            event.results.create(**result_data)

    @transaction.atomic
    def create(self, validated_data):
        """Create nested results since DRF doesn't save nested data automatically."""
        results_data = validated_data.pop("results", [])
        event = super().create(validated_data)
        self.create_results(event, results_data)
        return event

    @transaction.atomic
    def update(self, instance, validated_data):
        """Replace nested results when results are provided."""
        results_data = validated_data.pop("results", None)
        event = super().update(instance, validated_data)

        if results_data is not None:
            event.results.all().delete()
            self.create_results(event, results_data)

        return event

class RunPipelineEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.RUN_PIPELINE)

    class Meta:
        model  = models.RunPipelineEvent
        fields = "__all__"

class StartChatEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.START_CHAT)

    class Meta:
        model  = models.StartChatEvent
        fields = "__all__"

class ChatMessageTimeSeriesSerializer(ModelSerializer):
    class Meta:
        model  = models.ChatMessageTimeSeries
        fields = ["seconds", "tokens", "tokens_per_second"]

class ChatMessageEventSerializer(AbstractEventSerializer):
    event_type = serializers.HiddenField(default=models.Event.EventType.CHAT_MESSAGE)

    class Meta:
        model  = models.ChatMessageEvent
        fields = "__all__"

    # Must match the related_name of the relation
    time_series = ChatMessageTimeSeriesSerializer(many=True, required=False)

    @staticmethod
    def create_time_series(event, time_series_data):
        for item_data in time_series_data:
            event.time_series.create(**item_data)

    @transaction.atomic
    def create(self, validated_data):
        time_series_data = validated_data.pop("time_series", [])
        event = super().create(validated_data)
        self.create_time_series(event, time_series_data)
        return event

    @transaction.atomic
    def update(self, instance, validated_data):
        time_series_data = validated_data.pop("time_series", None)
        event = super().update(instance, validated_data)

        if time_series_data is not None:
            event.time_series.all().delete()
            self.create_time_series(event, time_series_data)

        return event

class QualityAssessmentSerializer(AbstractEventSerializer):
    class Meta:
        model  = models.QualityAssessment
        fields = "__all__"

    def get_testrun(self, attrs):
        """``QualityAssessment`` is no event in itself, but is related to an event whose
        testrun must match the access code presented in the HTTP request header."""
        if (message := attrs.get("message", None)) is not None:
            return message.testrun
        elif self.instance is not None:
            return self.instance.message.testrun
        else:
            return None
