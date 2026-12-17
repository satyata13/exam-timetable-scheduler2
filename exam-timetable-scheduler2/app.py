"""Flask backend: serves the page and exposes the scheduler through a JSON API."""

from flask import Flask, jsonify, render_template, request

from scheduler import generate_timetable

app = Flask(__name__)


class InputError(ValueError):
    """Invalid request data. The message is sent back to the browser and shown to the user."""


@app.errorhandler(InputError)
def input_error(error):
    return jsonify({"error": str(error)}), 400


def clean_text(value):
    """Trim the text and collapse repeated spaces. Anything that is not text becomes empty."""
    return " ".join(value.split()) if isinstance(value, str) else ""


def parse_subjects(raw):
    """Turn [{"name": ..., "students": [...]}, ...] into {subject: [roll numbers]}."""
    if not isinstance(raw, list) or not raw:
        raise InputError("Add at least one exam before generating.")

    subjects = {}
    seen = set()
    for item in raw:
        if not isinstance(item, dict):
            raise InputError("Each exam needs a name and student IDs.")

        name = clean_text(item.get("name"))
        if not name:
            raise InputError("Exam name cannot be empty.")
        if name.lower() in seen:
            raise InputError(f"Duplicate exam name: {name}.")
        seen.add(name.lower())

        students = item.get("students")
        if not isinstance(students, list):
            raise InputError(f"{name} needs at least one student ID.")
        # Roll numbers ignore case ("s1" is "S1"), and repeated ones are kept once.
        rolls = [clean_text(student).upper() for student in students]
        rolls = list(dict.fromkeys(roll for roll in rolls if roll))
        if not rolls:
            raise InputError(f"{name} needs at least one student ID.")

        subjects[name] = rolls
    return subjects


def parse_slots(raw):
    """Turn [{"day": ..., "time": ...}, ...] into time slot labels, keeping the entered order."""
    if not isinstance(raw, list) or not raw:
        raise InputError("Add at least one time slot before generating.")

    slots = []
    seen = set()
    for item in raw:
        if not isinstance(item, dict):
            raise InputError("Each time slot needs a day or date and a time.")

        day = clean_text(item.get("day"))
        time = clean_text(item.get("time"))
        if not day or not time:
            raise InputError("Each time slot needs a day or date and a time.")

        label = f"{day} — {time}"
        if label.lower() in seen:
            raise InputError(f"Duplicate time slot: {label}.")
        seen.add(label.lower())
        slots.append(label)
    return slots


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/generate")
def generate():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise InputError("Request body must be a JSON object.")
    subjects = parse_subjects(data.get("subjects"))
    slots = parse_slots(data.get("slots"))
    result = generate_timetable(subjects)

    # Each color uses one entered time slot, so there must be enough slots for every color.
    needed = result["total_slots"]
    if needed > len(slots):
        more = needed - len(slots)
        raise InputError(
            f"Greedy coloring needs {needed} time slots, but you added {len(slots)}. "
            f"Add {more} more time slot{'' if more == 1 else 's'}."
        )

    for row in result["timetable"]:
        row["time"] = slots[row["slot"] - 1]
    return jsonify(result)


if __name__ == "__main__":
    # Port 5000 is often busy on macOS, so this app uses 5050.
    app.run(host="127.0.0.1", port=5050)
