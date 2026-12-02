# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                      import models
from ..auth.models          import AccessCode
from ..auth.serializers     import AccessCodeCheckingModelSerializer

from django.core.exceptions import ObjectDoesNotExist
from rest_framework         import serializers

class MessageCatalogueSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.MessageCatalogue
        fields = "__all__"

class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.ChatMessage
        fields = "__all__"

class TestPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.TestPlan
        fields = "__all__"

class TestStepSerializer(serializers.ModelSerializer):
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

class StartTestRunStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.StartTestRunStep
        fields = "__all__"

class StopTestRunStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.StopTestRunStep
        fields = "__all__"

class PageNavigationStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.PageNavigationStep
        fields = "__all__"

class LoadModelStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.LoadModelStep
        fields = "__all__"

class SemanticSearchStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.SemanticSearchStep
        fields = "__all__"

class StartChatStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.StartChatStep
        fields = "__all__"

class ChatMessageStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.ChatMessageStep
        fields = "__all__"

class MessageCatalogueStepSerializer(serializers.ModelSerializer):
    class Meta:
        model  = models.MessageCatalogueStep
        fields = "__all__"

class TestStatusSerializer(AccessCodeCheckingModelSerializer):
    access_code = serializers.SlugRelatedField(
        slug_field = "access_code",
        queryset   = AccessCode.objects.all(),
    )

    class Meta:
        model  = models.TestStatus
        fields = "__all__"

    def get_access_code_from_request_body(self, attrs):
        access_code = attrs.get("access_code")
        return access_code.access_code if access_code is not None else None

TEST_STEP_SERIALIZERS_BY_MODEL = {
    models.StartTestRunStep:     StartTestRunStepSerializer,
    models.StopTestRunStep:      StopTestRunStepSerializer,
    models.PageNavigationStep:   PageNavigationStepSerializer,
    models.LoadModelStep:        LoadModelStepSerializer,
    models.SemanticSearchStep:   SemanticSearchStepSerializer,
    models.StartChatStep:        StartChatStepSerializer,
    models.ChatMessageStep:      ChatMessageStepSerializer,
    models.MessageCatalogueStep: MessageCatalogueStepSerializer,
}
