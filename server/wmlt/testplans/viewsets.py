# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.
from .                         import models, serializers
from django.utils.translation  import gettext_lazy as _
from rest_framework            import viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS

class MessageCatalogueViewSet(viewsets.ReadOnlyModelViewSet):
    queryset         = models.MessageCatalogue.objects.all()
    serializer_class = serializers.MessageCatalogueSerializer

class ChatMessageViewSet(viewsets.ReadOnlyModelViewSet):
    queryset         = models.ChatMessage.objects.all()
    serializer_class = serializers.ChatMessageSerializer
    filterset_fields = ["catalogue"]

class TestPlanViewSet(viewsets.ReadOnlyModelViewSet):
    queryset         = models.TestPlan.objects.all()
    serializer_class = serializers.TestPlanSerializer

class TestStepViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = models.TestStep.objects.select_related(*[
        model._meta.model_name for model in models.TEST_STEP_MODELS_BY_TYPE.values()
    ])

    serializer_class = serializers.TestStepSerializer
    filterset_fields = ["testplan"]

class TestStatusViewSet(viewsets.ModelViewSet):
    queryset         = models.TestStatus.objects.all()
    serializer_class = serializers.TestStatusSerializer
    filterset_fields = ["testplan"]

    def get_queryset(self):
        access_code = getattr(self.request, "access_code", None)

        if access_code is not None:
            return self.queryset.filter(access_code__access_code=access_code)
        else:
            return self.queryset

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)

        if request.method not in SAFE_METHODS:
            access_code      = getattr(request, "access_code", None)
            body_access_code = request.data.get("access_code") if hasattr(request.data, "get") else None

            if access_code is None or body_access_code != access_code:
                raise PermissionDenied(_(
                    "The access code in the request body must match the access code in the authorization header."
                ))
