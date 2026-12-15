import re
from datetime import datetime, timezone

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# ---------------------------------------------------------------------------
# In-memory "database"
# ---------------------------------------------------------------------------
users = {}
_next_id = 1

VALID_ROLES = {"student", "developer", "designer", "mentor"}
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _create_user(name, email, role="student", age=None):
    """Insert a user into the store and return it."""
    global _next_id
    user = {
        "id": _next_id,
        "name": name,
        "email": email,
        "role": role,
        "age": age,
        "created_at": _now(),
        "updated_at": _now(),
    }
    users[_next_id] = user
    _next_id += 1
    return user


def reset_store():
    """Clear all data and seed sample users (also used by the tests)."""
    global _next_id
    users.clear()
    _next_id = 1
    _create_user("Asha Rao", "asha.rao@example.com", "developer", 22)
    _create_user("Kiran Patel", "kiran.patel@example.com", "student", 20)
    _create_user("Meera Nair", "meera.nair@example.com", "designer", 24)


reset_store()


# ---------------------------------------------------------------------------
# Validation helpers
# ---------------------------------------------------------------------------
def validate_payload(data, partial=False):
    """Return (clean_data, errors). With partial=True, missing fields are allowed."""
    errors = {}
    clean = {}

    if not isinstance(data, dict):
        return {}, {"body": "Request body must be a JSON object."}

    if "name" in data or not partial:
        name = data.get("name")
        if not isinstance(name, str) or not name.strip():
            errors["name"] = "Name is required and must be text."
        elif len(name.strip()) > 80:
            errors["name"] = "Name must be 80 characters or fewer."
        else:
            clean["name"] = name.strip()

    if "email" in data or not partial:
        email = data.get("email")
        if not isinstance(email, str) or not EMAIL_PATTERN.match(email.strip()):
            errors["email"] = "A valid email address is required."
        else:
            email = email.strip().lower()
            clean["email"] = email

    if "role" in data:
        role = data["role"]
        if role not in VALID_ROLES:
            errors["role"] = f"Role must be one of: {', '.join(sorted(VALID_ROLES))}."
        else:
            clean["role"] = role

    if "age" in data:
        age = data["age"]
        if age is not None and (
            isinstance(age, bool) or not isinstance(age, int) or not 5 <= age <= 120
        ):
            errors["age"] = "Age must be a whole number between 5 and 120, or null."
        else:
            clean["age"] = age

    return clean, errors


def email_taken(email, ignore_id=None):
    return any(u["email"] == email and u["id"] != ignore_id for u in users.values())


def error_response(message, status, details=None):
    body = {"error": message}
    if details:
        body["details"] = details
    return jsonify(body), status


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/")
def dashboard():
    return render_template("index.html")


@app.get("/api/users")
def list_users():
    search = request.args.get("search", "").strip().lower()
    role = request.args.get("role", "").strip().lower()

    result = list(users.values())
    if search:
        result = [
            u for u in result
            if search in u["name"].lower() or search in u["email"]
        ]
    if role:
        result = [u for u in result if u["role"] == role]

    return jsonify({"count": len(result), "users": result}), 200


@app.get("/api/users/<int:user_id>")
def get_user(user_id):
    user = users.get(user_id)
    if not user:
        return error_response(f"User {user_id} not found.", 404)
    return jsonify(user), 200


@app.post("/api/users")
def create_user():
    data = request.get_json(silent=True)
    clean, errors = validate_payload(data)
    if errors:
        return error_response("Validation failed.", 400, errors)
    if email_taken(clean["email"]):
        return error_response("Email already in use.", 409)

    user = _create_user(
        clean["name"],
        clean["email"],
        clean.get("role", "student"),
        clean.get("age"),
    )
    response = jsonify(user)
    response.status_code = 201
    response.headers["Location"] = f"/api/users/{user['id']}"
    return response


@app.put("/api/users/<int:user_id>")
def update_user(user_id):
    user = users.get(user_id)
    if not user:
        return error_response(f"User {user_id} not found.", 404)

    data = request.get_json(silent=True)
    clean, errors = validate_payload(data)
    if errors:
        return error_response("Validation failed.", 400, errors)
    if email_taken(clean["email"], ignore_id=user_id):
        return error_response("Email already in use.", 409)

    user.update(
        name=clean["name"],
        email=clean["email"],
        role=clean.get("role", user["role"]),
        age=clean.get("age", user["age"]),
        updated_at=_now(),
    )
    return jsonify(user), 200


@app.delete("/api/users/<int:user_id>")
def delete_user(user_id):
    user = users.pop(user_id, None)
    if not user:
        return error_response(f"User {user_id} not found.", 404)
    return jsonify({"message": f"User {user_id} deleted.", "deleted": user}), 200


# ---------------------------------------------------------------------------
# Error handlers keep every response JSON
# ---------------------------------------------------------------------------
@app.errorhandler(404)
def not_found(_):
    return error_response("Resource not found.", 404)


@app.errorhandler(405)
def method_not_allowed(_):
    return error_response("Method not allowed for this endpoint.", 405)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
