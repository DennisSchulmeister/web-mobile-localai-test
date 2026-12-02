# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                        import forms, models
from ..                       import admin

from django.contrib.admin     import display
from django.contrib.admin     import TabularInline
from django.urls              import reverse
from django.utils.html        import format_html
from django.utils.translation import gettext_lazy as _

class SearchQueryInline(TabularInline):
    model           = models.SearchQuery
    fields          = ["seqnr", "query_link"]
    readonly_fields = ["query_link"]
    ordering        = ["seqnr"]
    extra           = 0

    @display(description=_("Query"))
    def query_link(self, obj):
        model = models.SearchQuery

        if obj.pk:
            url = reverse(f"{self.admin_site.name}:{model._meta.app_label}_{model._meta.model_name}_change", args=[obj.pk])
            msg = str(obj) if obj else _("** Click to edit query **")
            return format_html('<a href="{}">➡️ &nbsp; {}</a>', url, msg)
        else:
            return _("** Save query catalogue and then click here to edit the query **")

class QueryCatalogueAdmin(admin.CustomModelAdmin):
    model              = models.QueryCatalogue
    list_display       = ["description"]
    list_display_links = ["description"]
    ordering           = ["description"]
    inlines            = [SearchQueryInline]

    fieldsets = [
        (_("Documentation"), {
            "fields": (
                "description",
                "explanation",
            ),
        }),
    ]

class SearchQueryAdmin(admin.CustomModelAdmin):
    model              = models.SearchQuery
    list_display       = ["catalogue", "seqnr", "query"]
    list_display_links = ["catalogue", "seqnr"]
    ordering           = ["catalogue", "seqnr"]
    list_filter        = ["catalogue"]

    readonly_fields = [
        "catalogue__description",
        "catalogue__explanation",
    ]

    fieldsets = [
        (_("Message Catalogue"), {
            "fields": (
                "catalogue__description",
                "catalogue__explanation",
                "seqnr",
            ),
        }),
        (_("Search Query"), {
            "fields": (
                "query",
            ),
        }),
    ]

    fieldsets_add = [
        (_("Message Catalogue"), {
            "fields": (
                ("catalogue", "seqnr"),
            ),
        }),
        (_("Search Query"), {
            "fields": (
                "query"
            ),
        }),
    ]

    @display(description=_("Description"))
    def catalogue__description(self, obj):
        return obj.catalogue.description

    @display(description=_("Explanation"))
    def catalogue__explanation(self, obj):
        return obj.catalogue.explanation

class ChatMessageInline(TabularInline):
    model           = models.ChatMessage
    fields          = ["seqnr", "user_message_link"]
    readonly_fields = ["user_message_link"]
    ordering        = ["seqnr"]
    extra           = 0

    @display(description=_("Event"))
    def user_message_link(self, obj):
        model = models.ChatMessage

        if obj.pk:
            url = reverse(f"{self.admin_site.name}:{model._meta.app_label}_{model._meta.model_name}_change", args=[obj.pk])
            msg = obj.user_message if obj.user_message else _("** Click to edit message **")
            return format_html('<a href="{}">➡️ &nbsp; {}</a>', url, msg)
        else:
            return _("** Save message catalogue and then click here to edit the message **")

class MessageCatalogueAdmin(admin.CustomModelAdmin):
    model              = models.MessageCatalogue
    list_display       = ["description"]
    list_display_links = ["description"]
    ordering           = ["description"]
    inlines            = [ChatMessageInline]

    fieldsets = [
        (_("Documentation"), {
            "fields": (
                "description",
                "explanation",
            ),
        }),
    ]

class ChatMessageAdmin(admin.CustomModelAdmin):
    model              = models.ChatMessage
    list_display       = ["catalogue", "seqnr", "user_message"]
    list_display_links = ["catalogue", "seqnr"]
    ordering           = ["catalogue", "seqnr"]
    list_filter        = ["catalogue"]

    readonly_fields = [
        "catalogue__description",
        "catalogue__explanation",
    ]

    fieldsets = [
        (_("Message Catalogue"), {
            "fields": (
                "catalogue__description",
                "catalogue__explanation",
                "seqnr",
            ),
        }),
        (_("Chat Message"), {
            "fields": (
                ("user_message", "example_response"),
                "explanation",
            ),
        }),
    ]

    fieldsets_add = [
        (_("Message Catalogue"), {
            "fields": (
                ("catalogue", "seqnr"),
            ),
        }),
        (_("Chat Message"), {
            "fields": (
                ("user_message", "example_response"),
                "explanation",
            ),
        }),
    ]

    @display(description=_("Description"))
    def catalogue__description(self, obj):
        return obj.catalogue.description

    @display(description=_("Explanation"))
    def catalogue__explanation(self, obj):
        return obj.catalogue.explanation

class TestStepInline(TabularInline):
    model           = models.TestStep
    form            = forms.TestStepInlineAdminForm
    formset         = forms.TestStepInlineAdminFormSet
    fields          = ["seqnr", "step_type", "parameters"]
    readonly_fields = ["parameters"]
    ordering        = ["seqnr"]
    extra           = 0
    
    @display(description=_("Parameters"))
    def parameters(self, obj):
        if obj.pk:
            model = models.TEST_STEP_MODELS_BY_TYPE.get(obj.step_type)

            if model:
                obj = model.objects.get(pk=obj.pk)
                return obj.parameters_str()

        return ""

class TestPlanAdmin(admin.CustomModelAdmin):
    model              = models.TestPlan
    list_display       = ["description"]
    list_display_links = ["description"]
    ordering           = ["description"]
    inlines            = [TestStepInline]

    fieldsets = [
        (_("Documentation"), {
            "fields": (
                "description",
                "explanation",
            ),
        }),
    ]

testplan_display  = ["testplan", "seqnr"]
testplan_ordering = ["testplan", "seqnr"]
testplan_filter   = ["testplan"]
testplan_readonly = ["testplan__description", "testplan__explanation"]

testplan_fieldsets = [
        (_("Test Plan"), {
        "fields": (
            "testplan__description",
            "testplan__explanation",
            "seqnr",
        ),
    }),
]

testplan_fieldsets_add = [
    (_("Test Plan"), {
        "fields": (
            ("testplan", "seqnr"),
        ),
    }),
]

class TestStepAdmin(admin.CustomModelAdmin):
    @display(description=_("Description"))
    def testplan__description(self, obj):
        return obj.testplan.description

    @display(description=_("Explanation"))
    def testplan__explanation(self, obj):
        return obj.testplan.explanation

class StartTestRunStepAdmin(TestStepAdmin):
    model              = models.StartTestRunStep
    list_display       = [*testplan_display, "manual_start", "backend_info", "remarks"]
    list_display_links = [*testplan_display, "manual_start", "backend_info", "remarks"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Test Run"), {
            "fields": (
                "remarks",
                ("manual_start", "backend_info"),
            ),
        }),
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Test Run"), {
            "fields": (
                "remarks",
                ("manual_start", "backend_info"),
            ),
        }),
    ]

class StopTestRunStepAdmin(TestStepAdmin):
    model              = models.StopTestRunStep
    list_display       = [*testplan_display]
    list_display_links = [*testplan_display]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    readonly_fields    = [*testplan_readonly]
    fieldsets          = [*testplan_fieldsets]
    fieldsets_add      = [*testplan_fieldsets_add]

class PageNavigationStepAdmin(TestStepAdmin):
    model              = models.PageNavigationStep
    list_display       = [*testplan_display, "page_url"]
    list_display_links = [*testplan_display, "page_url"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Navigation"), {
            "fields": (
                "page_url",
            ),
        }),
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Navigation"), {
            "fields": (
                "page_url",
            ),
        }),
    ]

class LoadModelStepAdmin(TestStepAdmin):
    model              = models.LoadModelStep
    list_display       = [*testplan_display, "engine_id", "model_id", "dtype", "device"]
    list_display_links = [*testplan_display, "engine_id", "model_id", "dtype", "device"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter, "engine_id"]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Load Model"), {
            "fields": (
                ("engine_id", "model_id"),
                ("dtype", "device"),
            ),
        }),
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Load Model"), {
            "fields": (
                ("engine_id", "model_id"),
                ("dtype", "device"),
            ),
        }),
    ]

class SemanticSearchStepAdmin(TestStepAdmin):
    model              = models.SemanticSearchStep
    list_display       = [*testplan_display, "query", "search_all", "match_text"]
    list_display_links = [*testplan_display, "query", "search_all", "match_text"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Search Request"), {
            "fields": (
                "query",
                ("search_all", "match_text"),
            ),
        }),
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Search Request"), {
            "fields": (
                "query",
                ("search_all", "match_text"),
            ),
        }),
    ]

class QueryCatalogueStepAdmin(TestStepAdmin):
    model              = models.QueryCatalogueStep
    list_display       = [*testplan_display, "catalogue", "search_all", "match_text"]
    list_display_links = [*testplan_display, "catalogue", "search_all", "match_text"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    
    readonly_fields = [
        *testplan_readonly,
        "catalogue__description",
        "catalogue__explanation"
    ]

    fieldsets = [
        *testplan_fieldsets,
        (_("Chat Messages"), {
            "fields": (
                "catalogue__description",
                "catalogue__explanation",
                ("search_all", "match_text"),
            ),
        }),
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Chat Message"), {
            "fields": (
                "catalogue",
                ("search_all", "match_text"),
            ),
        }),
    ]

    @display(description=_("Description"))
    def catalogue__description(self, obj):
        return obj.catalogue.description

    @display(description=_("Explanation"))
    def catalogue__explanation(self, obj):
        return obj.catalogue.explanation
    
class StartChatStepAdmin(TestStepAdmin):
    model              = models.StartChatStep
    list_display       = [*testplan_display]
    list_display_links = [*testplan_display]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    readonly_fields    = [*testplan_readonly]
    fieldsets          = [*testplan_fieldsets]
    fieldsets_add      = [*testplan_fieldsets_add]

class ChatMessageStepAdmin(TestStepAdmin):
    model              = models.ChatMessageStep
    list_display       = [*testplan_display, "user_message", "max_tokens", "sampling", "delay", "timeout"]
    list_display_links = [*testplan_display, "user_message", "max_tokens", "sampling", "delay", "timeout"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Chat Message"), {
            "fields": (
                ("user_message", "explanation"),
                ("example_response"),
                ("max_tokens", "sampling"),
                ("delay", "timeout"),
            ),
        }),
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Chat Message"), {
            "fields": (
                ("user_message", "explanation"),
                ("example_response"),
                ("max_tokens", "sampling"),
                ("delay", "timeout"),
            ),
        }),
    ]

class MessageCatalogueStepAdmin(TestStepAdmin):
    model              = models.MessageCatalogue
    list_display       = [*testplan_display, "catalogue", "max_tokens", "sampling", "delay", "timeout"]
    list_display_links = [*testplan_display, "catalogue", "max_tokens", "sampling", "delay", "timeout"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    
    readonly_fields = [
        *testplan_readonly,
        "catalogue__description",
        "catalogue__explanation"
    ]

    fieldsets = [
        *testplan_fieldsets,
        (_("Chat Messages"), {
            "fields": (
                "catalogue__description",
                "catalogue__explanation",
                ("max_tokens", "sampling"),
                ("delay", "timeout"),
            ),
        }),
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Chat Message"), {
            "fields": (
                "catalogue",
                ("max_tokens", "sampling"),
                ("delay", "timeout"),
            ),
        }),
    ]

    @display(description=_("Description"))
    def catalogue__description(self, obj):
        return obj.catalogue.description

    @display(description=_("Explanation"))
    def catalogue__explanation(self, obj):
        return obj.catalogue.explanation

class TestStatusAdmin(admin.CustomModelAdmin):
    model              = models.TestStatus
    list_display       = ["access_code", "testplan", "status", "current_step", "timestamp"]
    list_display_links = ["access_code", "testplan", "status", "current_step", "timestamp"]
    ordering           = ["access_code", "testplan"]

    fieldsets = [
        (_("Test Status"), {
            "fields": (
                ("access_code", "testplan"),
                ("status", "current_step"),
                "timestamp",
            ),
        }),
    ]

admin.admin_site.register(models.QueryCatalogue,       QueryCatalogueAdmin)
admin.admin_site.register(models.SearchQuery,          SearchQueryAdmin)
admin.admin_site.register(models.MessageCatalogue,     MessageCatalogueAdmin)
admin.admin_site.register(models.ChatMessage,          ChatMessageAdmin)
admin.admin_site.register(models.TestPlan,             TestPlanAdmin)
admin.admin_site.register(models.StartTestRunStep,     StartTestRunStepAdmin)
admin.admin_site.register(models.StopTestRunStep,      StopTestRunStepAdmin)
admin.admin_site.register(models.PageNavigationStep,   PageNavigationStepAdmin)
admin.admin_site.register(models.LoadModelStep,        LoadModelStepAdmin)
admin.admin_site.register(models.SemanticSearchStep,   SemanticSearchStepAdmin)
admin.admin_site.register(models.QueryCatalogueStep,   QueryCatalogueStepAdmin)
admin.admin_site.register(models.StartChatStep,        StartChatStepAdmin)
admin.admin_site.register(models.ChatMessageStep,      ChatMessageStepAdmin)
admin.admin_site.register(models.MessageCatalogueStep, MessageCatalogueStepAdmin)
admin.admin_site.register(models.TestStatus,           TestStatusAdmin)
