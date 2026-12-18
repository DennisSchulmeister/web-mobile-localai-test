# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                      import models
from ..auth.models          import AccessCode
from ..auth.serializers     import AccessCodeCheckingModelSerializer

from django.core.exceptions import ObjectDoesNotExist
from django.db              import transaction
from rest_framework         import serializers

class TestPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.TestPlan
        fields = "__all__"

class TestStepModelSerializer(serializers.ModelSerializer):
    _parameters_str = serializers.SerializerMethodField()

    def get__parameters_str(self, instance):
        return instance.parameters_str()

class TestStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.TestStep
        fields = "__all__"

    def to_representation(self, instance):
        for model, serializer_class in TEST_STEP_SERIALIZERS_BY_MODEL.items():
            try:
                child_instance = getattr(instance, model._meta.model_name)
            except ObjectDoesNotExist:
                continue

            return serializer_class(child_instance, context=self.context).data

        return super().to_representation(instance)

class StartTestRunStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.StartTestRunStep
        fields = "__all__"

class StopTestRunStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.StopTestRunStep
        fields = "__all__"

class RunTestPlanStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.RunTestPlanStep
        fields = "__all__"

class PageNavigationStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.PageNavigationStep
        fields = "__all__"

class LoadModelStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.LoadModelStep
        fields = "__all__"

class UnloadModelStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.UnloadModelStep
        fields = "__all__"

class SemanticSearchStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.SemanticSearchStep
        fields = "__all__"

class RunPipelineStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.RunPipelineStep
        fields = "__all__"

class StartChatStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.StartChatStep
        fields = "__all__"

class ChatMessageStepSerializer(TestStepModelSerializer):
    class Meta:
        model  = models.ChatMessageStep
        fields = "__all__"

class CallStackSerializer(serializers.ModelSerializer):
    class Meta:
        model   = models.CallStack
        exclude = ["id", "parent"]

class TestStatusSerializer(AccessCodeCheckingModelSerializer):
    access_code = serializers.SlugRelatedField(
        slug_field = "access_code",
        queryset   = AccessCode.objects.all(),
    )
    stack = CallStackSerializer(many=True, required=False)

    class Meta:
        model  = models.TestStatus
        fields = "__all__"

    @transaction.atomic
    def create(self, validated_data):
        stack_data = validated_data.pop("stack", [])
        instance = super().create(validated_data)
        self._replace_stack(instance, stack_data)
        return instance

    @transaction.atomic
    def update(self, instance, validated_data):
        stack_data = validated_data.pop("stack", None)
        instance = super().update(instance, validated_data)

        if stack_data is not None:
            self._replace_stack(instance, stack_data)

        return instance

    def _replace_stack(self, instance, stack_data):
        instance.stack.all().delete()

        for call_stack_data in stack_data:
            models.CallStack.objects.create(parent=instance, **call_stack_data)

    def get_access_code_from_request_body(self, attrs):
        access_code = attrs.get("access_code")
        return access_code.access_code if access_code is not None else None

TEST_STEP_SERIALIZERS_BY_MODEL = {
    models.StartTestRunStep:     StartTestRunStepSerializer,
    models.StopTestRunStep:      StopTestRunStepSerializer,
    models.RunTestPlanStep:      RunTestPlanStepSerializer,
    models.PageNavigationStep:   PageNavigationStepSerializer,
    models.LoadModelStep:        LoadModelStepSerializer,
    models.UnloadModelStep:      UnloadModelStepSerializer,
    models.SemanticSearchStep:   SemanticSearchStepSerializer,
    models.RunPipelineStep:      RunPipelineStepSerializer,
    models.StartChatStep:        StartChatStepSerializer,
    models.ChatMessageStep:      ChatMessageStepSerializer,
}
