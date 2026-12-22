from datetime import timedelta

from django.test import TestCase

from wmlt.auth.models     import AccessCode
from wmlt.models          import PipelineType
from wmlt.testlogs.forms  import ChatMessageEventAdminForm
from wmlt.testlogs.forms  import RunPipelineEventAdminForm
from wmlt.testlogs.forms  import SemanticSearchEventAdminForm
from wmlt.testlogs.models import ChatMessageEvent
from wmlt.testlogs.models import LoadModelEvent
from wmlt.testlogs.models import RunPipelineEvent
from wmlt.testlogs.models import SemanticSearchEvent
from wmlt.testlogs.models import StartChatEvent
from wmlt.testlogs.models import TestRun


class ChatMessageEventAdminFormTests(TestCase):
    def setUp(self):
        self.first_testrun = self.create_testrun("FIRST")
        self.second_testrun = self.create_testrun("SECOND")
        self.first_chat = StartChatEvent.objects.create(testrun=self.first_testrun)
        self.second_chat = StartChatEvent.objects.create(testrun=self.second_testrun)
        self.first_model = self.create_model(self.first_testrun)
        self.second_model = self.create_model(self.second_testrun)

    def create_testrun(self, access_code):
        return TestRun.objects.create(
            access_code=AccessCode.objects.create(access_code=access_code),
            app_type=TestRun.AppType.BROWSER,
            device_type=TestRun.DeviceType.PC,
            device_model="Test computer",
            os_family=TestRun.OperatingSystemFamily.LINUX,
            os_version="1",
            browser_family=TestRun.BrowserFamily.FIREFOX,
            browser_version="1",
        )

    def create_model(self, testrun):
        return LoadModelEvent.objects.create(
            testrun=testrun,
            pipeline=PipelineType.TEXT_GENERATION,
            engine_id="test-engine",
            model_id="test-model",
        )

    def test_change_form_limits_choices_to_instance_test_run(self):
        event = ChatMessageEvent.objects.create(
            testrun=self.first_testrun,
            chat=self.first_chat,
            model=self.first_model,
            max_tokens=0,
            sampling=False,
            first_token=timedelta(),
            runtime=timedelta(),
            tokens=0,
            tokens_per_second=0,
        )

        form = ChatMessageEventAdminForm(instance=event)

        self.assertQuerySetEqual(form.fields["chat"].queryset, [self.first_chat])
        self.assertQuerySetEqual(form.fields["model"].queryset, [self.first_model])

    def test_posted_test_run_scopes_choices_to_new_test_run(self):
        form = ChatMessageEventAdminForm(data={"testrun": str(self.second_testrun.pk)})

        self.assertQuerySetEqual(form.fields["chat"].queryset, [self.second_chat])
        self.assertQuerySetEqual(form.fields["model"].queryset, [self.second_model])

    def test_unselected_or_invalid_test_run_has_no_related_choices(self):
        for data in ({}, {"testrun": "invalid"}):
            with self.subTest(data=data):
                form = ChatMessageEventAdminForm(data=data)

                self.assertFalse(form.fields["chat"].queryset.exists())
                self.assertFalse(form.fields["model"].queryset.exists())

    def test_pipeline_and_search_forms_limit_model_choices_to_instance_test_run(self):
        event_forms = (
            (RunPipelineEventAdminForm, RunPipelineEvent(testrun=self.first_testrun)),
            (SemanticSearchEventAdminForm, SemanticSearchEvent(testrun=self.first_testrun)),
        )

        for form_class, event in event_forms:
            with self.subTest(form=form_class.__name__):
                form = form_class(instance=event)

                self.assertQuerySetEqual(form.fields["model"].queryset, [self.first_model])

    def test_pipeline_and_search_forms_limit_model_choices_to_posted_test_run(self):
        form_classes = (RunPipelineEventAdminForm, SemanticSearchEventAdminForm)

        for form_class in form_classes:
            with self.subTest(form=form_class.__name__):
                form = form_class(data={"testrun": str(self.second_testrun.pk)})

                self.assertQuerySetEqual(form.fields["model"].queryset, [self.second_model])
