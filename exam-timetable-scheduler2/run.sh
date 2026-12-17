#!/bin/sh
set -e
cd "$(dirname "$0")"

if [ ! -x .venv/bin/python ]; then
    echo "Setting up for the first run..."
    python3 -m venv .venv
fi

.venv/bin/python -m pip install --quiet --disable-pip-version-check -r requirements.txt
echo "Open http://127.0.0.1:5050 in your browser. Press Ctrl+C to stop."
.venv/bin/python app.py
