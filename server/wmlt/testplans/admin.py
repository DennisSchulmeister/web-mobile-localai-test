# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from .                        import forms, models
from ..                       import admin

from django.contrib.admin     import display
from django.contrib.admin     import TabularInline
from django.utils.translation import gettext_lazy as _

class TestStepInline(TabularInline):
    model           = models.TestStep
    form            = forms.TestStepInlineAdminForm
    formset         = forms.TestStepInlineAdminFormSet
    fields          = ["seqnr", "enabled", "step_type", "parameters"]
    readonly_fields = ["parameters", "notes"]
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
    list_display       = ["name", "protect", "engine_ids"]
    list_display_links = ["name", "protect", "engine_ids"]
    ordering           = ["protect", "name"]
    list_filter        = ["protect"]
    search_fields      = ["name"]
    inlines            = [TestStepInline]

    fieldsets = [
        (_("Documentation"), {
            "fields": (
                "name",
                "notes",
            ),
        }),
        (_("Options"), {
            "fields": (
                "engine_ids",
                "protect",
            ),
        }),
    ]

testplan_display  = ["testplan", "seqnr", "enabled", "post_delay"]
testplan_ordering = ["testplan", "seqnr", "enabled", "post_delay"]
testplan_filter   = ["testplan", "enabled"]
testplan_readonly = ["testplan__name", "testplan__notes"]
testplan_search   = ["testplan__name", "testplan__notes"]

testplan_fieldsets = [
    (_("Test Plan"), {
        "fields": (
            "testplan__name",
            "testplan__notes",
            ("seqnr", "post_delay", "new_status", "enabled"),
        ),
    }),
]

testplan_fieldsets_add = [
    (_("Test Plan"), {
        "fields": (
            "testplan",
            ("seqnr", "post_delay", "new_status", "enabled"),
        ),
    }),
]

common_fieldsets = [
    (_("Additional Information"), {
        "fields": (
            "notes",
        ),
    }),
]

common_fieldsets_add = common_fieldsets
common_search = ["notes"]

class TestStepAdmin(admin.CustomModelAdmin):
    autocomplete_fields = ["testplan"]

    @display(description=_("Name"))
    def testplan__name(self, obj):
        return obj.testplan.name

    @display(description=_("Notes"))
    def testplan__notes(self, obj):
        return obj.testplan.notes

class StartTestRunStepAdmin(TestStepAdmin):
    model              = models.StartTestRunStep
    list_display       = [*testplan_display, "backend_info", "remarks"]
    list_display_links = [*testplan_display, "backend_info", "remarks"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search, "remarks"]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Test Run"), {
            "fields": (
                "remarks",
                "backend_info",
            ),
        }),
        *common_fieldsets,
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Test Run"), {
            "fields": (
                "remarks",
                "backend_info",
            ),
        }),
        *common_fieldsets_add,
    ]

class StopTestRunStepAdmin(TestStepAdmin):
    model              = models.StopTestRunStep
    list_display       = [*testplan_display]
    list_display_links = [*testplan_display]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search]
    readonly_fields    = [*testplan_readonly]
    fieldsets          = [*testplan_fieldsets, *common_fieldsets]
    fieldsets_add      = [*testplan_fieldsets_add, *common_fieldsets_add]

class RunTestPlanStepAdmin(TestStepAdmin):
    model               = models.RunTestPlanStep
    list_display        = [*testplan_display, "callee", "override", "max_tokens", "temperature", "no_repetition", "sampling", "timeout"]
    list_display_links  = [*testplan_display, "callee", "override", "max_tokens", "temperature", "no_repetition", "sampling", "timeout"]
    ordering            = [*testplan_ordering]
    list_filter         = [*testplan_filter, "override"]
    search_fields       = [*testplan_search, *common_search]
    readonly_fields     = [*testplan_readonly]
    autocomplete_fields = [*TestStepAdmin.autocomplete_fields, "callee"]

    fieldsets = [
        *testplan_fieldsets,
        (_("Execution"), {
            "fields": (
                "callee",
                "override"
            ),
        }),
        (_("Override Options"), {
            "fields": (
                ("temperature", "no_repetition", "sampling"),
                ("max_tokens", "timeout"),
            ),
        }),
        *common_fieldsets,
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Execution"), {
            "fields": (
                "callee",
                "override",
            ),
        }),
        (_("Override Options"), {
            "fields": (
                ("temperature", "no_repetition", "sampling"),
                ("max_tokens", "timeout"),
            ),
        }),
        *common_fieldsets_add,
    ]

class PageNavigationStepAdmin(TestStepAdmin):
    model              = models.PageNavigationStep
    list_display       = [*testplan_display, "page_url"]
    list_display_links = [*testplan_display, "page_url"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search, "page_url"]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Navigation"), {
            "fields": (
                "page_url",
            ),
        }),
        *common_fieldsets,
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Navigation"), {
            "fields": (
                "page_url",
            ),
        }),
        *common_fieldsets_add,
    ]

class LoadModelStepAdmin(TestStepAdmin):
    model              = models.LoadModelStep
    list_display       = [*testplan_display, "pipeline", "model_id", "dtype", "device"]
    list_display_links = [*testplan_display, "pipeline", "model_id", "dtype", "device"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter, "pipeline"]
    search_fields      = [*testplan_search, *common_search, "pipeline", "model_id", "dtype", "device"]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Load Model"), {
            "fields": (
                ("pipeline", "model_id"),
                ("dtype", "device"),
            ),
        }),
        *common_fieldsets,
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Load Model"), {
            "fields": (
                ("pipeline", "model_id"),
                ("dtype", "device"),
            ),
        }),
        *common_fieldsets_add,
    ]

class UnloadModelStepAdmin(TestStepAdmin):
    model              = models.UnloadModelStep
    list_display       = [*testplan_display]
    list_display_links = [*testplan_display]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search]
    readonly_fields    = [*testplan_readonly]
    fieldsets          = [*testplan_fieldsets, *common_fieldsets]
    fieldsets_add      = [*testplan_fieldsets_add, *common_fieldsets_add]

class SemanticSearchStepAdmin(TestStepAdmin):
    model              = models.SemanticSearchStep
    list_display       = [*testplan_display, "query", "search_all", "match_text"]
    list_display_links = [*testplan_display, "query", "search_all", "match_text"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search, "query"]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Search Request"), {
            "fields": (
                "query",
                ("search_all", "match_text"),
            ),
        }),
        *common_fieldsets,
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Search Request"), {
            "fields": (
                "query",
                ("search_all", "match_text"),
            ),
        }),
        *common_fieldsets_add,
    ]

class RunPipelineStepAdmin(TestStepAdmin):
    model              = models.RunPipelineStep
    list_display       = [*testplan_display, "query", "max_tokens", "target_language", "timeout"]
    list_display_links = [*testplan_display, "query", "max_tokens", "target_language", "timeout"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search, "query"]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Model Input"), {
            "fields": (
                "query",
                ("max_tokens", "timeout", "target_language"),
            ),
        }),
        *common_fieldsets,
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Model Input"), {
            "fields": (
                "query",
                ("max_tokens", "timeout", "target_language"),
            ),
        }),
        *common_fieldsets_add,
    ]

class StartChatStepAdmin(TestStepAdmin):
    model              = models.StartChatStep
    list_display       = [*testplan_display]
    list_display_links = [*testplan_display]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search]
    readonly_fields    = [*testplan_readonly]
    fieldsets          = [*testplan_fieldsets, *common_fieldsets]
    fieldsets_add      = [*testplan_fieldsets_add, *common_fieldsets_add]

class ChatMessageStepAdmin(TestStepAdmin):
    model              = models.ChatMessageStep
    list_display       = [*testplan_display, "user_message", "max_tokens", "temperature", "no_repetition", "sampling", "timeout"]
    list_display_links = [*testplan_display, "user_message", "max_tokens", "temperature", "no_repetition", "sampling", "timeout"]
    ordering           = [*testplan_ordering]
    list_filter        = [*testplan_filter]
    search_fields      = [*testplan_search, *common_search, "user_message", "example_response"]
    readonly_fields    = [*testplan_readonly]

    fieldsets = [
        *testplan_fieldsets,
        (_("Chat Message"), {
            "fields": (
                ("user_message", "example_response"),
                ("temperature", "no_repetition", "sampling"),
                ("max_tokens", "timeout"),
            ),
        }),
        *common_fieldsets,
    ]

    fieldsets_add = [
        *testplan_fieldsets_add,
        (_("Chat Message"), {
            "fields": (
                ("user_message", "example_response"),
                ("temperature", "no_repetition", "sampling"),
                ("max_tokens", "timeout"),
            ),
        }),
        *common_fieldsets_add,
    ]

class CallStackInline(TabularInline):
    model           = models.CallStack
    fields          = ["nesting", "testplan", "teststep"]
    ordering        = ["nesting"]
    extra           = 0

class TestStatusAdmin(admin.CustomModelAdmin):
    model               = models.TestStatus
    list_display        = ["access_code", "testplan", "engine_id", "status", "timestamp"]
    list_display_links  = ["access_code", "testplan", "engine_id", "status", "timestamp"]
    ordering            = ["access_code", "testplan", "engine_id"]
    list_filter         = ["access_code", "testplan", "engine_id", "status"]
    search_fields       = [*testplan_search, "access_code__access_code", "access_code__remarks"]
    autocomplete_fields = ["access_code", "testplan"]
    inlines             = [CallStackInline]

    fieldsets = [
        (_("Test Status"), {
            "fields": (
                ("access_code", "testplan", "engine_id"),
                ("timestamp", "status"),
            ),
        }),
    ]

admin.admin_site.register(models.TestPlan,             TestPlanAdmin)
admin.admin_site.register(models.StartTestRunStep,     StartTestRunStepAdmin)
admin.admin_site.register(models.StopTestRunStep,      StopTestRunStepAdmin)
admin.admin_site.register(models.RunTestPlanStep,      RunTestPlanStepAdmin)
admin.admin_site.register(models.PageNavigationStep,   PageNavigationStepAdmin)
admin.admin_site.register(models.LoadModelStep,        LoadModelStepAdmin)
admin.admin_site.register(models.UnloadModelStep,      UnloadModelStepAdmin)
admin.admin_site.register(models.SemanticSearchStep,   SemanticSearchStepAdmin)
admin.admin_site.register(models.RunPipelineStep,      RunPipelineStepAdmin)
admin.admin_site.register(models.StartChatStep,        StartChatStepAdmin)
admin.admin_site.register(models.ChatMessageStep,      ChatMessageStepAdmin)
admin.admin_site.register(models.TestStatus,           TestStatusAdmin)
