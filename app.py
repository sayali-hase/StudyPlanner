
import os
import re
import sqlite3
import joblib
import pandas as pd

from pathlib import Path
from datetime import datetime, timezone

from flask import Flask, render_template, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash

from database import get_db_connection, init_db


# --------------------------------------------------
# FLASK CONFIGURATION
# --------------------------------------------------

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY")

if not app.secret_key:
    raise RuntimeError("SECRET_KEY environment variable is required")

app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax"
)

BASE_DIR = Path(__file__).resolve().parent


# --------------------------------------------------
# MACHINE LEARNING MODEL
# --------------------------------------------------

FEATURE_COLUMNS = [
    "age", "studytime", "failures", "absences",
    "G1", "G2", "Medu", "Fedu", "health", "freetime"
]

MODEL_PATHS = [
    BASE_DIR / "models" / "student_performance_model.pkl",
    BASE_DIR.parent / "models" / "student_performance_model.pkl"
]

model = None

for model_path in MODEL_PATHS:
    if model_path.exists():
        try:
            model = joblib.load(model_path)
            print(f"ML model loaded from: {model_path}")
            break
        except Exception:
            app.logger.exception("Could not load the ML model")

if model is None:
    print("WARNING: ML model not found or could not be loaded.")


# --------------------------------------------------
# DATABASE HELPER
# --------------------------------------------------

def open_database():
    conn = get_db_connection()
    conn.row_factory = sqlite3.Row
    return conn


def user_response(user, message=None):
    """Return consistent account/profile details."""
    result = {
        "success": True,
        "logged_in": True,
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "gender": user["gender"] or ""
    }

    if message:
        result["message"] = message

    return result


# --------------------------------------------------
# HOME PAGE
# --------------------------------------------------

@app.route("/")
def home():
    return render_template("index.html")


# --------------------------------------------------
# ACCOUNT STATUS
# --------------------------------------------------

@app.route("/api/account", methods=["GET"])
def account_status():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"logged_in": False})

    conn = open_database()

    try:
        user = conn.execute("""
            SELECT id, name, email, gender
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

    except sqlite3.Error:
        app.logger.exception("Could not check account status")
        return jsonify({
            "success": False,
            "logged_in": False,
            "error": "Could not check account status."
        }), 500

    finally:
        conn.close()

    if user is None:
        session.clear()
        return jsonify({"logged_in": False})

    return jsonify(user_response(user))


# --------------------------------------------------
# PASSWORD VALIDATION
# --------------------------------------------------

def is_strong_password(password):
    return (
        isinstance(password, str)
        and len(password) >= 8
        and re.search(r"[A-Z]", password)
        and re.search(r"[a-z]", password)
        and re.search(r"\d", password)
        and re.search(r"[^A-Za-z0-9]", password)
    )


# --------------------------------------------------
# REGISTER
# --------------------------------------------------

@app.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")
    confirm_password = data.get("confirm_password", "")

    if not name or not email or not password:
        return jsonify({
            "success": False,
            "error": "Please fill in all required fields."
        }), 400

    if len(name) > 100:
        return jsonify({
            "success": False,
            "error": "Name must be 100 characters or fewer."
        }), 400

    if (
        len(email) > 254
        or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email)
    ):
        return jsonify({
            "success": False,
            "error": "Please enter a valid email address."
        }), 400

    if not is_strong_password(password):
        return jsonify({
            "success": False,
            "error": (
                "Password must be at least 8 characters and include "
                "uppercase, lowercase, a number and a special character."
            )
        }), 400

    if password != confirm_password:
        return jsonify({
            "success": False,
            "error": "Passwords do not match."
        }), 400

    password_hash = generate_password_hash(password)
    created_at = datetime.now(timezone.utc).isoformat()

    conn = open_database()

    try:
        cursor = conn.execute("""
            INSERT INTO users
                (name, email, password_hash, created_at, gender)
            VALUES (?, ?, ?, ?, '')
        """, (name, email, password_hash, created_at))

        conn.commit()
        user_id = cursor.lastrowid

        user = conn.execute("""
            SELECT id, name, email, gender
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

    except sqlite3.IntegrityError:
        return jsonify({
            "success": False,
            "error": "This email is already registered. Please log in."
        }), 409

    except sqlite3.Error:
        app.logger.exception("Registration database error")
        return jsonify({
            "success": False,
            "error": "Database error during registration."
        }), 500

    finally:
        conn.close()

    session.clear()
    session["user_id"] = user_id

    return jsonify(user_response(
        user,
        "Account created successfully!"
    )), 201


# --------------------------------------------------
# LOGIN
# --------------------------------------------------

@app.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not email or not isinstance(password, str) or not password:
        return jsonify({
            "success": False,
            "error": "Please enter your email and password."
        }), 400

    conn = open_database()

    try:
        user = conn.execute("""
            SELECT id, name, email, password_hash, gender
            FROM users
            WHERE email = ?
        """, (email,)).fetchone()

    except sqlite3.Error:
        app.logger.exception("Login database error")
        return jsonify({
            "success": False,
            "error": "Database error during login."
        }), 500

    finally:
        conn.close()

    if user is None or not check_password_hash(
        user["password_hash"], password
    ):
        return jsonify({
            "success": False,
            "error": "Incorrect email or password."
        }), 401

    session.clear()
    session["user_id"] = user["id"]

    return jsonify(user_response(user, "Login successful!"))


# --------------------------------------------------
# LOGOUT
# --------------------------------------------------

@app.route("/logout", methods=["POST"])
def logout():
    session.clear()

    response = jsonify({
        "success": True,
        "logged_in": False,
        "message": "You have logged out successfully."
    })

    response.headers["Cache-Control"] = "no-store"
    return response


# --------------------------------------------------
# STUDENT PERFORMANCE PREDICTION
# --------------------------------------------------

@app.route("/predict", methods=["POST"])
def predict():
    if model is None:
        return jsonify({
            "success": False,
            "error": "ML model not found. Check the model file path."
        }), 500

    try:
        data = request.get_json(silent=True)

        if data is None:
            data = request.form.to_dict()

        # Accept both HTML naming styles (Studytime/studytime) and the
        # compact dashboard form which does not collect parent education.
        normalized = dict(data)
        if "studytime" not in normalized and "Studytime" in normalized:
            normalized["studytime"] = normalized["Studytime"]
        normalized.setdefault("Medu", 2)
        normalized.setdefault("Fedu", 2)

        student = {}
        for feature in FEATURE_COLUMNS:
            if feature not in normalized or str(normalized[feature]).strip() == "":
                return jsonify({
                    "success": False,
                    "error": f"Missing input: {feature}"
                }), 400
            student[feature] = float(normalized[feature])

        if not 15 <= student["age"] <= 22:
            raise ValueError("Age must be between 15 and 22.")

        if not 1 <= student["studytime"] <= 4:
            raise ValueError("Study time must be between 1 and 4.")

        if not 0 <= student["failures"] <= 3:
            raise ValueError("Failures must be between 0 and 3.")

        if not 0 <= student["absences"] <= 100:
            raise ValueError("Absences must be between 0 and 100.")

        for grade in ["G1", "G2"]:
            if not 0 <= student[grade] <= 20:
                raise ValueError(f"{grade} must be between 0 and 20.")

        for feature in ["Medu", "Fedu"]:
            if not 0 <= student[feature] <= 4:
                raise ValueError(f"{feature} must be between 0 and 4.")

        for feature in ["health", "freetime"]:
            if not 1 <= student[feature] <= 5:
                raise ValueError(f"{feature} must be between 1 and 5.")

        input_df = pd.DataFrame(
            [[student[col] for col in FEATURE_COLUMNS]],
            columns=FEATURE_COLUMNS
        )

        prediction = float(model.predict(input_df)[0])
        prediction = round(max(0, min(20, prediction)), 2)

        conn = open_database()

        try:
            conn.execute("""
                INSERT INTO predictions (
                    age, studytime, failures, absences,
                    G1, G2, Medu, Fedu, health, freetime,
                    predicted_grade, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                int(student["age"]),
                int(student["studytime"]),
                int(student["failures"]),
                int(student["absences"]),
                student["G1"],
                student["G2"],
                int(student["Medu"]),
                int(student["Fedu"]),
                int(student["health"]),
                int(student["freetime"]),
                prediction,
                datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            ))

            conn.commit()

        finally:
            conn.close()

        if prediction >= 16:
            performance = "Excellent"
        elif prediction >= 12:
            performance = "Good"
        elif prediction >= 10:
            performance = "Average"
        else:
            performance = "Needs Improvement"

        return jsonify({
            "success": True,
            "predicted_grade": prediction,
            "performance": performance,
            "message": "Student performance predicted successfully."
        })

    except (ValueError, TypeError) as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except Exception:
        app.logger.exception("Prediction failed")
        return jsonify({
            "success": False,
            "error": "Prediction failed. Please check the Flask terminal."
        }), 500


# --------------------------------------------------
# DASHBOARD STATISTICS
# --------------------------------------------------

@app.route("/api/stats", methods=["GET"])
def stats():
    conn = open_database()

    try:
        total = conn.execute(
            "SELECT COUNT(*) FROM predictions"
        ).fetchone()[0]

        average = conn.execute(
            "SELECT AVG(predicted_grade) FROM predictions"
        ).fetchone()[0]

        recent = conn.execute("""
            SELECT id, predicted_grade, created_at
            FROM predictions
            ORDER BY id DESC
            LIMIT 10
        """).fetchall()

        return jsonify({
            "success": True,
            "total_predictions": total,
            "average_predicted_grade": (
                round(average, 2) if average is not None else 0
            ),
            "recent_predictions": [dict(row) for row in recent]
        })

    except sqlite3.Error:
        app.logger.exception("Could not load dashboard statistics")
        return jsonify({
            "success": False,
            "error": "Could not load dashboard statistics."
        }), 500

    finally:
        conn.close()


# --------------------------------------------------
# FULL PREDICTION HISTORY
# --------------------------------------------------

@app.route("/api/history", methods=["GET"])
def prediction_history():
    conn = open_database()

    try:
        rows = conn.execute("""
            SELECT id, predicted_grade, created_at
            FROM predictions
            WHERE predicted_grade IS NOT NULL
            ORDER BY id DESC
            LIMIT 100
        """).fetchall()

        return jsonify({
            "success": True,
            "history": [dict(row) for row in rows]
        })

    except sqlite3.Error:
        app.logger.exception("Could not load prediction history")
        return jsonify({
            "success": False,
            "error": "Could not load prediction history."
        }), 500

    finally:
        conn.close()


# --------------------------------------------------
# GET PROFILE
# --------------------------------------------------

@app.route("/api/profile", methods=["GET"])
def get_profile():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "Please log in to view your profile."
        }), 401

    conn = open_database()

    try:
        user = conn.execute("""
            SELECT id, name, email, gender
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        if user is None:
            session.clear()
            return jsonify({
                "success": False,
                "error": "Account not found. Please log in again."
            }), 404

        return jsonify(user_response(user))

    except sqlite3.Error:
        app.logger.exception("Could not load profile")
        return jsonify({
            "success": False,
            "error": "Could not load profile."
        }), 500

    finally:
        conn.close()


# --------------------------------------------------
# UPDATE PROFILE: NAME + GENDER
# --------------------------------------------------

@app.route("/api/profile", methods=["PUT"])
def update_profile():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "Please log in to update your profile."
        }), 401

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    gender = str(data.get("gender", "")).strip().title()

    if not name or len(name) > 100:
        return jsonify({
            "success": False,
            "error": "Enter a name up to 100 characters."
        }), 400

    if (not email or len(email) > 254
            or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email)):
        return jsonify({
            "success": False,
            "error": "Please enter a valid email address."
        }), 400

    if gender not in ("Male", "Female"):
        return jsonify({
            "success": False,
            "error": "Please select Male or Female."
        }), 400

    conn = open_database()

    try:
        cursor = conn.execute("""
            UPDATE users
            SET name = ?, email = ?, gender = ?
            WHERE id = ?
        """, (name, email, gender, user_id))

        conn.commit()

        if cursor.rowcount == 0:
            session.clear()
            return jsonify({
                "success": False,
                "error": "Account not found. Please log in again."
            }), 404

        user = conn.execute("""
            SELECT id, name, email, gender
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        return jsonify(user_response(
            user,
            "Profile saved successfully!"
        ))

    except sqlite3.IntegrityError:
        return jsonify({
            "success": False,
            "error": "This email is already used by another account."
        }), 409

    except sqlite3.Error:
        app.logger.exception("Could not update profile")
        return jsonify({
            "success": False,
            "error": "Could not save profile. Please try again."
        }), 500

    finally:
        conn.close()


# --------------------------------------------------
# BACKEND HEALTH CHECK
# --------------------------------------------------

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "running",
        "model_loaded": model is not None
    })

# --------------------------------------------------
# INITIALIZE DATABASE
# --------------------------------------------------

init_db()


# --------------------------------------------------
# START FLASK APP
# --------------------------------------------------
if __name__ == "__main__":
    app.run(debug=False)