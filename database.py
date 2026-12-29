
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "smartstudy.db"


def get_db_connection():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def _columns(conn, table_name):
    return {
        row["name"]
        for row in conn.execute(
            f"PRAGMA table_info({table_name})"
        ).fetchall()
    }


def init_db():
    """Create tables and safely migrate existing databases."""
    conn = get_db_connection()

    try:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                gender TEXT NOT NULL DEFAULT ''
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                age INTEGER,
                studytime INTEGER,
                failures INTEGER,
                absences INTEGER,
                G1 REAL,
                G2 REAL,
                Medu INTEGER,
                Fedu INTEGER,
                health INTEGER,
                freetime INTEGER,
                predicted_grade REAL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Add any missing prediction columns to older databases.
        prediction_columns = {
            "age": "INTEGER",
            "studytime": "INTEGER",
            "failures": "INTEGER",
            "absences": "INTEGER",
            "G1": "REAL",
            "G2": "REAL",
            "Medu": "INTEGER",
            "Fedu": "INTEGER",
            "health": "INTEGER",
            "freetime": "INTEGER",
            "predicted_grade": "REAL",
            "created_at": "TEXT"
        }

        existing = _columns(conn, "predictions")

        for column, definition in prediction_columns.items():
            if column not in existing:
                conn.execute(
                    f"ALTER TABLE predictions ADD COLUMN "
                    f"{column} {definition}"
                )

        # Support older databases that used full_name.
        user_columns = _columns(conn, "users")

        if "name" not in user_columns and "full_name" in user_columns:
            conn.execute("ALTER TABLE users ADD COLUMN name TEXT")
            conn.execute("""
                UPDATE users
                SET name = full_name
                WHERE name IS NULL OR name = ''
            """)
        elif "name" not in user_columns:
            conn.execute("ALTER TABLE users ADD COLUMN name TEXT")

        user_columns = _columns(conn, "users")

        if "full_name" in user_columns:
            conn.execute("""
                UPDATE users
                SET name = full_name
                WHERE (name IS NULL OR name = '')
                  AND full_name IS NOT NULL
            """)

        # Add gender to an existing users table without deleting accounts.
        user_columns = _columns(conn, "users")

        if "gender" not in user_columns:
            conn.execute(
                "ALTER TABLE users ADD COLUMN gender TEXT NOT NULL DEFAULT ''"
            )

        conn.commit()

    finally:
        conn.close()


if __name__ == "__main__":
    init_db()
    print("Database initialized successfully!")
    print(f"Database location: {DB_PATH}")
