TODOs for Automated Test Plans
==============================

-[x] Admin views for test plan models
-[x] Create database records for all planned tests
-[x] Export fixtures for test plans, steps, message catalogues, ...
-[x] Update documentation and Docker setup to include the new fixtures

-[x] Back link from AI generation events to the respective test step in test plan
-[x] Django templates for AI messages instead of plain string templates
-[x] Use chat message from back link as additional context for the LLM judge

-[x] REST API for test plans, steps, message catalogues, ...
-[x] Welcome page: Start or continue automated test plan
-[x] Welcome page: Split i18n strings by step
-[x] Welcome page / create test run: Use remarks from current test step
-[ ] Implement timeout option, log reason for stopped inference (enum: finished, timeout, maxTokens, manual)
-[ ] Instrument the frontend app to automatically execute all test steps

-[ ] Release and deploy new version
