"""Ponto de entrada da função Python na Vercel.

A Vercel serve todo arquivo .py em ``api/`` como Serverless Function.
O ``vercel.json`` reescreve ``/api/*`` para esta função, que expõe o
app FastAPI definido em ``backend/app.py``.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from backend.app import app  # noqa: E402,F401
