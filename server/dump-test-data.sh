#! /bin/sh
poetry run ./manage.py dumpdata \
    --format yaml \
    wmlt_auth.accesscode \
    wmlt_testplans \
    wmlt_testlogs \
    > full_data_dump.yaml
