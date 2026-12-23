# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

import django, os, pathlib, sys

REPOSITORY_ROOT = pathlib.Path(__file__).resolve().parent.parent
SERVER_ROOT     = REPOSITORY_ROOT / "server"

def setup_django() -> pathlib.Path:
    """Configure the repository's Django project for notebook use."""
    if not (SERVER_ROOT / "manage.py").is_file():
        raise RuntimeError(f"Django project not found at {SERVER_ROOT}")

    server_path = str(SERVER_ROOT)

    if server_path not in sys.path:
        sys.path.insert(0, server_path)

    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "wmlt.settings")
    django.setup()

    return REPOSITORY_ROOT
