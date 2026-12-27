# Building and Running the Django Backend

The Django project is in `server/`. It provides backend functionality for recording test
cases through a REST API.

* [Prerequisites](#prerequisites)
* [Install dependencies](#install-dependencies)
* [Initialize and run](#initialize-and-run)
* [Deployment-specific settings](#deployment-specific-settings)

## Prerequisites

The project requires Python 3.14 or newer and Poetry. See
[`server/pyproject.toml`](../server/pyproject.toml) for the runtime and dependency
requirements.

## Install dependencies

From the repository root:

```sh
cd server
poetry install
```

The default Django settings use the SQLite database at `server/db.sqlite3`, so no
additional database driver is required for local development.

## Initialize and run

Run database migrations and load fixtures:

```sh
poetry run python manage.py migrate
poetry run python manage.py loaddata admin_interface_theme_foundation prompt_templates
```

At this point you need to decide which test data to import:

1. Nothing to create test plans and test runs from scratch
2. Test plans without the actual test runs
3. Full available test data including all test runs

To import test plans and AI prompts, only:

```sh
poetry run python manage.py test_plans
```

To import all data:

```sh
poetry run python manage.py full_data_dump
```

Then create an administrator account and run the development server:

```sh
poetry run python manage.py createsuperuser
poetry run python manage.py runserver
```

By default, the server listens at <http://127.0.0.1:8000/>. The admin interface can
be reached at <http://127.0.0.1:8000/admin>.

## Customize the admin layout

The admin pages can be made a little clearer by enabling tabbed views. For this,
open the admin panel and edit the current theme. At the very end, below the headline
”Change Form” there are two checkboxes:

1. Fieldsets as tabs
2. Inlines as tabs

Especially the second one should be ticked, so that related entries move to
separate tabs.

## Deployment-specific settings

For Docker-based setup, environment variables, and Compose profiles, see
[Docker Compose deployment](docker-compose.md).
