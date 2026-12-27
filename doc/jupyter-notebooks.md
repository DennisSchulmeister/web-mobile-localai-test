# Using the Jupyter Notebooks

The Jupyter notebooks in [`jupyter/`](../jupyter/) are templates for analyzing the
test data recorded in the Django backend. They can prepare tables, charts, summaries,
and reports for the recorded tests.

* [Prerequisites](#prerequisites)
* [Prepare the Django database](#prepare-the-django-database)
* [Install the Jupyter environment](#install-the-jupyter-environment)
* [Open and run a notebook](#open-and-run-a-notebook)
* [Using the notebooks as templates](#using-the-notebooks-as-templates)

## Prerequisites

Install the following components:

* Python 3.14 or newer and Poetry.

* The system package `python3-ipykernel`, if it is not already provided by the
  operating-system Python installation. On Fedora Linux the following command
  installs the package:

  ```sh
  sudo dnf install python3-ipykernel
  ```

* The [Jupyter extension](https://marketplace.visualstudio.com/items?itemName=ms-toolsai.jupyter)
  for VS Code. Note, that this requires the aforementioned system package, even when the
  action Python kernel will be running in virtual environment. Without the system package,
  no kernel can be selected in the extension.

* Optionally, the
  [Data Wrangler extension](https://marketplace.visualstudio.com/items?itemName=ms-toolsai.data-wrangler)
  for VS Code for inspecting pandas data frames and tabular data.

The Django server project must have its optional `jupyter` dependency group installed.
From the repository root, run:

```sh
cd server
poetry install --with=jupyter
```

This group provides IPython kernel support and the Python packages used for data
analysis and visualization, including NumPy, pandas, Matplotlib and seaborn. Using
the Poetry environment also keeps notebook dependencies separate from the system
Python installation.

## Prepare the Django database

The notebooks use the Django ORM to connect to the local database. This works fine
during development, where you are recording the tests on the local machine, anyway.
But for the actual tests you want to install the server on a remote machine, that
can be easily accessed by the tested devices. In that case there are two options:

1. Import data on the local machine
2. Connect to the remote database

To connect to the remote database, a `local_settings.py` file can be created in
the `server/wmlt` directory. This has the advantage that all data is available
in real-time, but the database connection must be secured. The more secure approach
is to export the data on the server with the following command:

```sh
cd server
./dump-test-data.sh
```

This updates the file `server/full_data_dump.yaml` which can be copied on the local
machine and then imported with (assuming the file lies in the `server` directory
locally, too):

```sh
cd server
poetry run ./manage.py import full_data_dump
```

The test data includes all access codes, test plans and test runs. To avoid stale
test events etc. you might want to reset the local database prior to the import.

Once the data is available locally, your can run the notebooks to analyze the test
results and create print-ready tables, charts and figures. It is not necessary to
start the Django server, as the notebooks will use the Django ORM like a normal
Python package to access the data.

## Install the Jupyter environment

After installing the `jupyter` dependency group, either select the server project's
Poetry environment as the notebook kernel in VS Code or register it explicitly:

```sh
cd server
poetry run python -m ipykernel install --user \
  --name wmlt-django \
  --display-name "WMLT Django (Poetry)"
```

The kernel name is local to the current user. The registration command can be repeated
after changing or recreating the Poetry environment.

## Open and run a notebook

1. Open the repository in VS Code.
2. Open a notebook from [`jupyter/`](../jupyter/).
3. Select the `WMLT Django (Poetry)` kernel registered above, or select the Poetry
   Python interpreter from `server/`.
4. Use **Run All** or execute the cells individually.
5. Inspect generated tables and figures in the notebook. Export or save reports as
   needed.

## Using the notebooks as templates

The notebooks in `jupyter/` can be used as starting points for additional analysis.
Simply copy one of the existing notebooks to provide additional reports and figures
as needed. Try to keep one analysis question or report type per notebook though, and
make data filters and assumptions visible in code and short Markdown explanations.

Reusable queries and calculations can be moved into separate Python modules to be
called from the notebooks.
