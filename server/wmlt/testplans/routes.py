# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

import typing
from . import viewsets

if typing.TYPE_CHECKING:
    from rest_framework.routers import DefaultRouter

def register_api_routes(router: DefaultRouter, prefix: str) -> None:
    router.register(f"{prefix}/message_catalogues", viewsets.MessageCatalogueViewSet, basename="message_catalogue")
    router.register(f"{prefix}/chat_messages",      viewsets.ChatMessageViewSet,      basename="chat_message")
    router.register(f"{prefix}/test_plans",         viewsets.TestPlanViewSet,         basename="test_plan")
    router.register(f"{prefix}/test_steps",         viewsets.TestStepViewSet,         basename="test_step")
    router.register(f"{prefix}/test_statuses",      viewsets.TestStatusViewSet,       basename="test_status")
