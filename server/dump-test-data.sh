#! /bin/sh
poetry run ./manage.py dumpdata --format yaml wmlt_ai wmlt_auth.accesscode wmlt_testplans wmlt_testlogs > test-data.yaml
