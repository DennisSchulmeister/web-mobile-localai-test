# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from django.urls            import include
from django.urls            import path
from django.http            import HttpResponse
from rest_framework.routers import DefaultRouter as DRFDefaultRouter

from .admin                 import admin_site
from .auth.routes           import register_api_routes as register_auth_api_routes
from .testlogs.routes       import register_api_routes as register_testlogs_api_routes
from .testplans.routes      import register_api_routes as register_testplans_api_routes

api_router = DRFDefaultRouter()
register_auth_api_routes(api_router, "auth")
register_testlogs_api_routes(api_router, "testlogs")
register_testplans_api_routes(api_router, "testplans")

def health_check(request):
    return HttpResponse("OK", status=200)

urlpatterns = [
    path("health-check/", health_check),
    path("api/",      include(api_router.urls)),
    path("api-auth/", include("rest_framework.urls", namespace="rest_framework")),
    path("i18n/",     include("django.conf.urls.i18n")),
    path("admin/",    admin_site.urls),
]
