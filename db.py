from __future__ import annotations

from contextlib import contextmanager
import hashlib
import json
import os
import sqlite3
from datetime import date, datetime, timedelta
from pathlib import Path

_env_db = os.getenv("DB_PATH")
if _env_db:
    DB_PATH = Path(_env_db)
elif Path("/data").is_dir():
    DB_PATH = Path("/data/bot.db")
else:
    DB_PATH = Path(__file__).resolve().parent / "bot.db"

DEFAULT_CATEGORIES = ["classic", "party"]


@contextmanager
def _connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    conn.execute("PRAGMA temp_store=MEMORY")
    conn.execute("PRAGMA busy_timeout=5000")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with _connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS ad_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                url TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                views INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS sponsor_channels (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_ref TEXT NOT NULL,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS offline_games (
                owner_id INTEGER PRIMARY KEY,
                players_json TEXT NOT NULL,
                stats_json TEXT NOT NULL,
                asker TEXT NOT NULL,
                target TEXT NOT NULL,
                kind TEXT
            );

            CREATE TABLE IF NOT EXISTS star_payments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                amount INTEGER NOT NULL,
                payload TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS lifetime_vips (
                user_id INTEGER PRIMARY KEY,
                granted_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS contact_requests (
                from_id INTEGER NOT NULL,
                to_id INTEGER NOT NULL,
                PRIMARY KEY (from_id, to_id)
            );

            CREATE TABLE IF NOT EXISTS users (
                user_id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                score INTEGER NOT NULL DEFAULT 0,
                completed INTEGER NOT NULL DEFAULT 0,
                penalties INTEGER NOT NULL DEFAULT 0,
                streak INTEGER NOT NULL DEFAULT 0,
                last_bonus_date TEXT,
                vip_until TEXT
            );

            CREATE TABLE IF NOT EXISTS user_categories (
                user_id INTEGER NOT NULL,
                category TEXT NOT NULL,
                PRIMARY KEY (user_id, category)
            );

            CREATE TABLE IF NOT EXISTS active_tasks (
                user_id INTEGER NOT NULL,
                chat_id INTEGER NOT NULL,
                category TEXT NOT NULL,
                kind TEXT NOT NULL,
                task_text TEXT NOT NULL,
                is_vip INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                PRIMARY KEY (user_id, chat_id)
            );

            CREATE TABLE IF NOT EXISTS custom_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                owner_id INTEGER NOT NULL,
                chat_id INTEGER NOT NULL,
                kind TEXT NOT NULL,
                task_text TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                user_name TEXT NOT NULL,
                chat_id INTEGER NOT NULL,
                media_type TEXT NOT NULL,
                file_id TEXT NOT NULL,
                task_text TEXT NOT NULL,
                votes INTEGER NOT NULL DEFAULT 0,
                reported INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS submission_votes (
                submission_id INTEGER NOT NULL,
                voter_id INTEGER NOT NULL,
                PRIMARY KEY (submission_id, voter_id)
            );

            CREATE TABLE IF NOT EXISTS match_queue (
                user_id INTEGER PRIMARY KEY,
                user_name TEXT NOT NULL,
                joined_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS match_pairs (
                user_a INTEGER PRIMARY KEY,
                user_b INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS duels (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id INTEGER NOT NULL,
                player1_id INTEGER NOT NULL,
                player1_name TEXT NOT NULL,
                player2_id INTEGER,
                player2_name TEXT,
                task_text TEXT NOT NULL,
                votes1 INTEGER NOT NULL DEFAULT 0,
                votes2 INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS duel_votes (
                duel_id INTEGER NOT NULL,
                voter_id INTEGER NOT NULL,
                PRIMARY KEY (duel_id, voter_id)
            );
            
            CREATE TABLE IF NOT EXISTS chat_games (
                chat_id INTEGER PRIMARY KEY,
                target_score INTEGER NOT NULL DEFAULT 50,
                is_active INTEGER NOT NULL DEFAULT 1,
                loser_id INTEGER,
                loser_name TEXT,
                p1_votes INTEGER NOT NULL DEFAULT 0,
                p2_votes INTEGER NOT NULL DEFAULT 0,
                p3_votes INTEGER NOT NULL DEFAULT 0,
                p4_votes INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS chat_players (
                chat_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                score INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (chat_id, user_id)
            );

            CREATE TABLE IF NOT EXISTS punishment_votes (
                chat_id INTEGER NOT NULL,
                voter_id INTEGER NOT NULL,
                PRIMARY KEY (chat_id, voter_id)
            );

            CREATE TABLE IF NOT EXISTS chat_ready_players (
                chat_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                PRIMARY KEY (chat_id, user_id)
            );

            CREATE TABLE IF NOT EXISTS anon_lobbies (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                target_size INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'waiting',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS anon_lobby_members (
                lobby_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                display_name TEXT NOT NULL,
                PRIMARY KEY (lobby_id, user_id)
            );
"""
        )
        # Безопасная миграция старой таблицы users, если база уже существовала
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
        if "streak" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN streak INTEGER NOT NULL DEFAULT 0")
        if "adult_confirmed" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN adult_confirmed INTEGER NOT NULL DEFAULT 0")
        ct_cols = {r["name"] for r in conn.execute("PRAGMA table_info(custom_tasks)").fetchall()}
        if "status" not in ct_cols:
            conn.execute("ALTER TABLE custom_tasks ADD COLUMN status TEXT NOT NULL DEFAULT 'local'")
        if "streak_freezes" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN streak_freezes INTEGER NOT NULL DEFAULT 0")
        if "lang" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN lang TEXT")
        if "game_mode" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN game_mode TEXT NOT NULL DEFAULT 'both'")
        if "custom_title" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN custom_title TEXT")
        if "reports_count" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN reports_count INTEGER NOT NULL DEFAULT 0")
        if "referred_by" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN referred_by INTEGER")
        if "ref_count" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN ref_count INTEGER NOT NULL DEFAULT 0")
        if "username" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN username TEXT")
        if "banned" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0")
        if "last_bonus_date" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN last_bonus_date TEXT")
        if "last_seen" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN last_seen TEXT")
        conn.execute(
            "INSERT OR IGNORE INTO users (user_id, name, score, custom_title) VALUES (?, 'Creator', 1000000, '👑 Создатель')",
            (CREATOR_ID,),
        )
        conn.execute(
            "UPDATE users SET score = MAX(score, 1000000), custom_title = '👑 Создатель' WHERE user_id = ?",
            (CREATOR_ID,),
        )
        _migrate_spark_2026(conn)


def _migrate_spark_2026(conn: sqlite3.Connection) -> None:
    cols = {r[1] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
    migrations = {
        "weekly_xp": "INTEGER NOT NULL DEFAULT 0",
        "couple_streak": "INTEGER NOT NULL DEFAULT 0",
        "last_couple_play": "TEXT",
        "active_title": "TEXT DEFAULT '⚡ Искра'",
        "unlocked_titles": "TEXT DEFAULT '[\"spark\"]'",
        "unlocked_decks": "TEXT DEFAULT '[]'",
        "unlocked_quizzes": "TEXT DEFAULT '[\"quiz_movies\"]'",
        "tts_uses": "INTEGER NOT NULL DEFAULT 0",
        "duels_won": "INTEGER NOT NULL DEFAULT 0",
        "desire_matches": "INTEGER NOT NULL DEFAULT 0",
        "gift_duels_sent": "INTEGER NOT NULL DEFAULT 0",
        "bailout_shields": "INTEGER NOT NULL DEFAULT 0",
        "mirror_items": "INTEGER NOT NULL DEFAULT 0",
        "trap_items": "INTEGER NOT NULL DEFAULT 0",
        "last_wheel_date": "TEXT",
        "daily_card_sc": "INTEGER NOT NULL DEFAULT 0",
        "daily_card_sc_date": "TEXT NOT NULL DEFAULT ''",
        "active_skin": "TEXT DEFAULT 'imp_classic'",
        "unlocked_skins": "TEXT DEFAULT '[\"imp_classic\"]'",
    }
    for col, col_def in migrations.items():
        if col not in cols:
            try:
                conn.execute(f"ALTER TABLE users ADD COLUMN {col} {col_def}")
            except sqlite3.OperationalError:
                pass
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS analytics_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            event TEXT NOT NULL,
            meta TEXT,
            created_at TEXT NOT NULL
        )
        """
    )


def ensure_user(user_id: int, name: str, username: str | None = None) -> None:
    now_iso = datetime.now().isoformat()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO users (user_id, name, username, last_seen) VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                name = excluded.name,
                username = COALESCE(excluded.username, users.username),
                last_seen = excluded.last_seen
            """,
            (user_id, name, username.lower() if username else None, now_iso),
        )
        rows = conn.execute(
            "SELECT category FROM user_categories WHERE user_id = ?", (user_id,)
        ).fetchall()
        if not rows:
            for cat in DEFAULT_CATEGORIES:
                conn.execute(
                    "INSERT OR IGNORE INTO user_categories (user_id, category) VALUES (?, ?)",
                    (user_id, cat),
                )


CREATOR_ID = 8678730969
OWNER_VIP_IDS = {8678730969, 1960499353}

def is_lifetime_vip(user_id: int) -> bool:
    if user_id in OWNER_VIP_IDS:
        return True
    with _connect() as conn:
        row = conn.execute("SELECT 1 FROM lifetime_vips WHERE user_id = ?", (user_id,)).fetchone()
    return bool(row)


def grant_lifetime_vip(user_id: int) -> None:
    with _connect() as conn:
        conn.execute("INSERT OR IGNORE INTO lifetime_vips (user_id, granted_at) VALUES (?, ?)", (user_id, datetime.now().isoformat()))


def is_vip(user_id: int) -> bool:
    if is_lifetime_vip(user_id):
        return True
    with _connect() as conn:
        row = conn.execute(
            "SELECT vip_until FROM users WHERE user_id = ?", (user_id,)
        ).fetchone()
    if not row or not row["vip_until"]:
        return False
    return datetime.fromisoformat(row["vip_until"]) > datetime.now()


def get_vip_until(user_id: int) -> str | None:
    if is_lifetime_vip(user_id):
        return "♾ Пожизненный VIP"
    with _connect() as conn:
        row = conn.execute(
            "SELECT vip_until FROM users WHERE user_id = ?", (user_id,)
        ).fetchone()
    if not row or not row["vip_until"]:
        return None
    dt = datetime.fromisoformat(row["vip_until"])
    if dt <= datetime.now():
        return None
    return dt.strftime("%d.%m.%Y %H:%M")


def grant_vip(user_id: int, name: str, days: int) -> datetime:
    ensure_user(user_id, name)
    with _connect() as conn:
        row = conn.execute(
            "SELECT vip_until FROM users WHERE user_id = ?", (user_id,)
        ).fetchone()
        base = datetime.now()
        if row and row["vip_until"]:
            existing = datetime.fromisoformat(row["vip_until"])
            if existing > base:
                base = existing
        new_until = base + timedelta(days=days)
        conn.execute(
            "UPDATE users SET vip_until = ? WHERE user_id = ?",
            (new_until.isoformat(), user_id),
        )
    return new_until


def claim_daily_bonus(user_id: int, name: str) -> tuple[bool, int, int, int]:
    """Возвращает (выдан_ли, начислено_очков, текущая_серия, всего_очков)."""
    ensure_user(user_id, name)
    today = date.today()
    today_str = today.isoformat()
    yesterday_str = (today - timedelta(days=1)).isoformat()

    with _connect() as conn:
        row = conn.execute(
            "SELECT score, streak, streak_freezes, last_bonus_date FROM users WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        if row["last_bonus_date"] == today_str:
            return False, 0, int(row["streak"]), int(row["score"])

        freezes = int(row["streak_freezes"])
        if today.weekday() == 0:
            # С понедельника недельный цикл бонусов начинается заново с 10 SCoins
            new_streak = 1
        elif row["last_bonus_date"] == yesterday_str:
            new_streak = int(row["streak"]) + 1
        elif row["last_bonus_date"] and freezes > 0 and int(row["streak"]) > 0:
            new_streak = int(row["streak"]) + 1
            freezes -= 1
        else:
            new_streak = 1

        reward = min(10 + (new_streak - 1) * 5, 50)
        new_score = int(row["score"]) + reward
        conn.execute(
            """
            UPDATE users
            SET score = ?, streak = ?, streak_freezes = ?, last_bonus_date = ?
            WHERE user_id = ?
            """,
            (new_score, new_streak, freezes, today_str, user_id),
        )
    return True, reward, new_streak, new_score


def get_selected_categories(user_id: int) -> set[str]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT category FROM user_categories WHERE user_id = ?", (user_id,)
        ).fetchall()
    return {r["category"] for r in rows}


def toggle_category(user_id: int, category: str) -> set[str]:
    selected = get_selected_categories(user_id)
    with _connect() as conn:
        if category in selected:
            if len(selected) > 1:
                conn.execute(
                    "DELETE FROM user_categories WHERE user_id = ? AND category = ?",
                    (user_id, category),
                )
                selected.remove(category)
        else:
            conn.execute(
                "INSERT OR IGNORE INTO user_categories (user_id, category) VALUES (?, ?)",
                (user_id, category),
            )
            selected.add(category)
    return selected


def set_active_task(
    user_id: int, chat_id: int, category: str, kind: str, task_text: str, is_vip_task: bool
) -> None:
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO active_tasks (user_id, chat_id, category, kind, task_text, is_vip, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, chat_id) DO UPDATE SET
                category = excluded.category,
                kind = excluded.kind,
                task_text = excluded.task_text,
                is_vip = excluded.is_vip,
                created_at = excluded.created_at
            """,
            (user_id, chat_id, category, kind, task_text, int(is_vip_task), datetime.now().isoformat()),
        )


def pop_active_task(user_id: int, chat_id: int) -> sqlite3.Row | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM active_tasks WHERE user_id = ? AND chat_id = ?",
            (user_id, chat_id),
        ).fetchone()
        if row:
            conn.execute(
                "DELETE FROM active_tasks WHERE user_id = ? AND chat_id = ?",
                (user_id, chat_id),
            )
    return row


def add_score(user_id: int, name: str, delta: int, completed_inc: int = 0, penalty_inc: int = 0) -> int:
    ensure_user(user_id, name)
    with _connect() as conn:
        conn.execute(
            """
            UPDATE users
            SET score = MAX(0, score + ?),
                completed = completed + ?,
                penalties = penalties + ?
            WHERE user_id = ?
            """,
            (delta, completed_inc, penalty_inc, user_id),
        )
        row = conn.execute("SELECT score FROM users WHERE user_id = ?", (user_id,)).fetchone()
    return int(row["score"])


def get_leaderboard(limit: int = 10) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            """
            SELECT user_id, name, score, completed, penalties, streak, vip_until
            FROM users
            ORDER BY score DESC, completed DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()


def get_referral_leaderboard(limit: int = 10) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            """
            SELECT user_id, name, ref_count
            FROM users
            WHERE ref_count > 0
            ORDER BY ref_count DESC, user_id ASC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()


def add_custom_task(owner_id: int, chat_id: int, kind: str, task_text: str) -> int:
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO custom_tasks (owner_id, chat_id, kind, task_text, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (owner_id, chat_id, kind, task_text, datetime.now().isoformat()),
        )
        return int(cur.lastrowid)


def get_custom_tasks(chat_id: int, kind: str) -> list[str]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT task_text FROM custom_tasks WHERE chat_id = ? AND kind = ?",
            (chat_id, kind),
        ).fetchall()
    return [r["task_text"] for r in rows]


def count_custom_tasks(chat_id: int) -> int:
    with _connect() as conn:
        row = conn.execute(
            "SELECT COUNT(*) AS c FROM custom_tasks WHERE chat_id = ?",
            (chat_id,),
        ).fetchone()
    return int(row["c"])


def save_submission(
    user_id: int, user_name: str, chat_id: int, media_type: str, file_id: str, task_text: str
) -> int:
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO submissions (user_id, user_name, chat_id, media_type, file_id, task_text, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, user_name, chat_id, media_type, file_id, task_text, datetime.now().isoformat()),
        )
        return int(cur.lastrowid)


def vote_submission(submission_id: int, voter_id: int) -> tuple[bool, int]:
    with _connect() as conn:
        existing = conn.execute(
            "SELECT 1 FROM submission_votes WHERE submission_id = ? AND voter_id = ?",
            (submission_id, voter_id),
        ).fetchone()
        if existing:
            row = conn.execute(
                "SELECT votes FROM submissions WHERE id = ?", (submission_id,)
            ).fetchone()
            return False, int(row["votes"]) if row else 0
        conn.execute(
            "INSERT INTO submission_votes (submission_id, voter_id) VALUES (?, ?)",
            (submission_id, voter_id),
        )
        conn.execute(
            "UPDATE submissions SET votes = votes + 1 WHERE id = ?", (submission_id,)
        )
        row = conn.execute(
            "SELECT user_id, user_name, votes FROM submissions WHERE id = ?", (submission_id,)
        ).fetchone()
        if row:
            conn.execute(
                "UPDATE users SET score = score + 2 WHERE user_id = ?", (row["user_id"],)
            )
            return True, int(row["votes"])
    return False, 0


def mark_reported(submission_id: int) -> sqlite3.Row | None:
    with _connect() as conn:
        conn.execute("UPDATE submissions SET reported = 1 WHERE id = ?", (submission_id,))
        return conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone()


def get_gallery_top(limit: int = 5) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            """
            SELECT * FROM submissions
            WHERE reported = 0
            ORDER BY votes DESC, id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()


def enqueue_or_match(user_id: int, user_name: str) -> tuple[int | None, str | None]:
    """Ставит в очередь или сразу соединяет со случайным соперником."""
    with _connect() as conn:
        pair = conn.execute(
            "SELECT user_b FROM match_pairs WHERE user_a = ?", (user_id,)
        ).fetchone()
        if pair:
            return int(pair["user_b"]), None

        other = conn.execute(
            "SELECT user_id, user_name FROM match_queue WHERE user_id != ? ORDER BY joined_at ASC LIMIT 1",
            (user_id,),
        ).fetchone()
        if other:
            other_id = int(other["user_id"])
            other_name = str(other["user_name"])
            conn.execute("DELETE FROM match_queue WHERE user_id IN (?, ?)", (user_id, other_id))
            now = datetime.now().isoformat()
            conn.execute(
                "INSERT OR REPLACE INTO match_pairs (user_a, user_b, created_at) VALUES (?, ?, ?)",
                (user_id, other_id, now),
            )
            conn.execute(
                "INSERT OR REPLACE INTO match_pairs (user_a, user_b, created_at) VALUES (?, ?, ?)",
                (other_id, user_id, now),
            )
            return other_id, other_name

        conn.execute(
            "INSERT OR REPLACE INTO match_queue (user_id, user_name, joined_at) VALUES (?, ?, ?)",
            (user_id, user_name, datetime.now().isoformat()),
        )
    return None, None


def get_partner(user_id: int) -> int | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT user_b FROM match_pairs WHERE user_a = ?", (user_id,)
        ).fetchone()
    return int(row["user_b"]) if row else None


def leave_match(user_id: int) -> int | None:
    with _connect() as conn:
        conn.execute("DELETE FROM match_queue WHERE user_id = ?", (user_id,))
        row = conn.execute(
            "SELECT user_b FROM match_pairs WHERE user_a = ?", (user_id,)
        ).fetchone()
        partner = int(row["user_b"]) if row else None
        if partner is not None:
            conn.execute(
                "DELETE FROM match_pairs WHERE user_a IN (?, ?)", (user_id, partner)
            )
    return partner


def create_duel(chat_id: int, p1_id: int, p1_name: str, task_text: str) -> int:
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO duels (chat_id, player1_id, player1_name, task_text, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (chat_id, p1_id, p1_name, task_text, datetime.now().isoformat()),
        )
        return int(cur.lastrowid)


def join_duel(duel_id: int, p2_id: int, p2_name: str) -> sqlite3.Row | None:
    with _connect() as conn:
        row = conn.execute("SELECT * FROM duels WHERE id = ?", (duel_id,)).fetchone()
        if not row or row["player2_id"] is not None or int(row["player1_id"]) == p2_id:
            return None
        conn.execute(
            "UPDATE duels SET player2_id = ?, player2_name = ? WHERE id = ?",
            (p2_id, p2_name, duel_id),
        )
        return conn.execute("SELECT * FROM duels WHERE id = ?", (duel_id,)).fetchone()


def vote_duel(duel_id: int, voter_id: int, slot: int) -> sqlite3.Row | None:
    with _connect() as conn:
        if conn.execute(
            "SELECT 1 FROM duel_votes WHERE duel_id = ? AND voter_id = ?",
            (duel_id, voter_id),
        ).fetchone():
            return None
        duel = conn.execute("SELECT * FROM duels WHERE id = ?", (duel_id,)).fetchone()
        if not duel or duel["player2_id"] is None:
            return None
        conn.execute(
            "INSERT INTO duel_votes (duel_id, voter_id) VALUES (?, ?)",
            (duel_id, voter_id),
        )
        winner_id = int(duel["player1_id"] if slot == 1 else duel["player2_id"])
        if slot == 1:
            conn.execute("UPDATE duels SET votes1 = votes1 + 1 WHERE id = ?", (duel_id,))
        else:
            conn.execute("UPDATE duels SET votes2 = votes2 + 1 WHERE id = ?", (duel_id,))
        conn.execute("UPDATE users SET score = score + 3 WHERE user_id = ?", (winner_id,))
        return conn.execute("SELECT * FROM duels WHERE id = ?", (duel_id,)).fetchone()


def is_adult_confirmed(user_id: int) -> bool:
    if user_id in OWNER_VIP_IDS:
        return True
    with _connect() as conn:
        row = conn.execute("SELECT adult_confirmed FROM users WHERE user_id = ?", (user_id,)).fetchone()
    return bool(row and row["adult_confirmed"])


def set_adult_confirmed(user_id: int, name: str) -> None:
    ensure_user(user_id, name)
    with _connect() as conn:
        conn.execute("UPDATE users SET adult_confirmed = 1 WHERE user_id = ?", (user_id,))


def get_user_profile(user_id: int, name: str):
    ensure_user(user_id, name)
    with _connect() as conn:
        return conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()


def start_chat_game(chat_id: int, target_score: int) -> None:
    with _connect() as conn:
        conn.execute("DELETE FROM chat_players WHERE chat_id = ?", (chat_id,))
        conn.execute("DELETE FROM punishment_votes WHERE chat_id = ?", (chat_id,))
        conn.execute(
            """
            INSERT INTO chat_games (chat_id, target_score, is_active, loser_id, loser_name, p1_votes, p2_votes, p3_votes, p4_votes)
            VALUES (?, ?, 1, NULL, NULL, 0, 0, 0, 0)
            ON CONFLICT(chat_id) DO UPDATE SET
                target_score = excluded.target_score,
                is_active = 1,
                loser_id = NULL,
                loser_name = NULL,
                p1_votes = 0, p2_votes = 0, p3_votes = 0, p4_votes = 0
            """,
            (chat_id, target_score),
        )


def add_chat_score(chat_id: int, user_id: int, name: str, delta: int):
    with _connect() as conn:
        game = conn.execute("SELECT * FROM chat_games WHERE chat_id = ?", (chat_id,)).fetchone()
        if not game:
            conn.execute("INSERT INTO chat_games (chat_id, target_score, is_active) VALUES (?, 50, 1)", (chat_id,))
            game = conn.execute("SELECT * FROM chat_games WHERE chat_id = ?", (chat_id,)).fetchone()
        if not game["is_active"]:
            return None
        conn.execute(
            """
            INSERT INTO chat_players (chat_id, user_id, name, score) VALUES (?, ?, ?, MAX(0, ?))
            ON CONFLICT(chat_id, user_id) DO UPDATE SET
                name = excluded.name,
                score = MAX(0, chat_players.score + ?)
            """,
            (chat_id, user_id, name, delta, delta),
        )
        players = conn.execute(
            "SELECT * FROM chat_players WHERE chat_id = ? ORDER BY score DESC",
            (chat_id,),
        ).fetchall()
        top = players[0] if players else None
        if top and int(top["score"]) >= int(game["target_score"]):
            loser = players[-1]
            conn.execute(
                "UPDATE chat_games SET is_active = 0, loser_id = ?, loser_name = ? WHERE chat_id = ?",
                (loser["user_id"], loser["name"], chat_id),
            )
            return {"finished": True, "target": game["target_score"], "winner": top, "loser": loser, "players": players}
        return {"finished": False, "target": game["target_score"], "players": players}


def get_chat_leaderboard(chat_id: int):
    with _connect() as conn:
        game = conn.execute("SELECT target_score, is_active FROM chat_games WHERE chat_id = ?", (chat_id,)).fetchone()
        players = conn.execute(
            "SELECT * FROM chat_players WHERE chat_id = ? ORDER BY score DESC LIMIT 10",
            (chat_id,),
        ).fetchall()
    return game, players


def vote_punishment(chat_id: int, voter_id: int, option_idx: int):
    with _connect() as conn:
        if conn.execute(
            "SELECT 1 FROM punishment_votes WHERE chat_id = ? AND voter_id = ?",
            (chat_id, voter_id),
        ).fetchone():
            return None
        conn.execute("INSERT INTO punishment_votes (chat_id, voter_id) VALUES (?, ?)", (chat_id, voter_id))
        if option_idx == 1:
            conn.execute("UPDATE chat_games SET p1_votes = p1_votes + 1 WHERE chat_id = ?", (chat_id,))
        elif option_idx == 2:
            conn.execute("UPDATE chat_games SET p2_votes = p2_votes + 1 WHERE chat_id = ?", (chat_id,))
        elif option_idx == 3:
            conn.execute("UPDATE chat_games SET p3_votes = p3_votes + 1 WHERE chat_id = ?", (chat_id,))
        else:
            conn.execute("UPDATE chat_games SET p4_votes = p4_votes + 1 WHERE chat_id = ?", (chat_id,))
        return conn.execute("SELECT * FROM chat_games WHERE chat_id = ?", (chat_id,)).fetchone()


def add_public_task(owner_id: int, chat_id: int, kind: str, task_text: str) -> int:
    with _connect() as conn:
        cur = conn.execute(
            "INSERT INTO custom_tasks (owner_id, chat_id, kind, task_text, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
            (owner_id, chat_id, kind, task_text, datetime.now().isoformat()),
        )
        return int(cur.lastrowid)


def set_public_task_status(task_id: int, status: str) -> None:
    with _connect() as conn:
        conn.execute("UPDATE custom_tasks SET status = ? WHERE id = ?", (status, task_id))


def get_approved_public_tasks(kind: str) -> list[str]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT task_text FROM custom_tasks WHERE status = 'approved' AND kind = ?",
            (kind,),
        ).fetchall()
    return [r["task_text"] for r in rows]


def get_local_custom_tasks(chat_id: int, kind: str) -> list[str]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT task_text FROM custom_tasks WHERE chat_id = ? AND status = 'local' AND kind = ?",
            (chat_id, kind),
        ).fetchall()
    return [r["task_text"] for r in rows]


def count_local_custom_tasks(chat_id: int) -> int:
    with _connect() as conn:
        row = conn.execute(
            "SELECT COUNT(*) AS c FROM custom_tasks WHERE chat_id = ? AND status = 'local'",
            (chat_id,),
        ).fetchone()
    return int(row["c"])


def buy_streak_freeze(user_id: int, cost: int = 20) -> tuple[bool, int, int]:
    with _connect() as conn:
        row = conn.execute("SELECT score, streak_freezes FROM users WHERE user_id = ?", (user_id,)).fetchone()
        if not row or int(row["score"]) < cost:
            return False, int(row["score"]) if row else 0, int(row["streak_freezes"]) if row else 0
        new_score = int(row["score"]) - cost
        new_freezes = int(row["streak_freezes"]) + 1
        conn.execute("UPDATE users SET score = ?, streak_freezes = ? WHERE user_id = ?", (new_score, new_freezes, user_id))
    return True, new_score, new_freezes


def reset_user_settings(user_id: int) -> None:
    """Сбрасывает настройки, категории, очки и согласие 18+, СОХРАНЯЯ VIP-подписку."""
    with _connect() as conn:
        conn.execute(
            "UPDATE users SET score = 0, completed = 0, penalties = 0, streak = 0, last_bonus_date = NULL, adult_confirmed = 0, lang = NULL, custom_title = NULL, game_mode = 'both' WHERE user_id = ?",
            (user_id,),
        )
        conn.execute("DELETE FROM user_categories WHERE user_id = ?", (user_id,))
        conn.execute("DELETE FROM active_tasks WHERE user_id = ?", (user_id,))
        for cat in DEFAULT_CATEGORIES:
            conn.execute("INSERT OR IGNORE INTO user_categories (user_id, category) VALUES (?, ?)", (user_id, cat))


def is_banned(user_id: int) -> bool:
    if user_id in OWNER_VIP_IDS:
        return False
    with _connect() as conn:
        row = conn.execute("SELECT banned FROM users WHERE user_id = ?", (user_id,)).fetchone()
    return bool(row and row["banned"])


def set_banned(user_id: int, banned: bool = True) -> None:
    with _connect() as conn:
        conn.execute("UPDATE users SET banned = ? WHERE user_id = ?", (1 if banned else 0, user_id))


def get_admin_stats() -> dict:
    with _connect() as conn:
        users = conn.execute("SELECT user_id, vip_until FROM users").fetchall()
        vip_ids = set(OWNER_VIP_IDS)
        for r in conn.execute("SELECT user_id FROM lifetime_vips").fetchall():
            vip_ids.add(int(r["user_id"]))
        for u in users:
            if u["vip_until"] and datetime.fromisoformat(u["vip_until"]) > datetime.now():
                vip_ids.add(int(u["user_id"]))
        total_subs = conn.execute("SELECT COUNT(*) AS c FROM submissions").fetchone()["c"]
        pending_tasks = conn.execute("SELECT COUNT(*) AS c FROM custom_tasks WHERE status = 'pending'").fetchone()["c"]
        approved_tasks = conn.execute("SELECT COUNT(*) AS c FROM custom_tasks WHERE status = 'approved'").fetchone()["c"]
        active_chats = conn.execute("SELECT COUNT(*) AS c FROM chat_games WHERE is_active = 1").fetchone()["c"]
        active_lobbies = conn.execute("SELECT COUNT(*) AS c FROM anon_lobbies WHERE status IN ('waiting', 'active')").fetchone()["c"]
        active_pairs = conn.execute("SELECT COUNT(*) AS c FROM match_pairs").fetchone()["c"] // 2
        ad_views = conn.execute("SELECT COALESCE(SUM(views), 0) AS c FROM ad_slots").fetchone()["c"]
    return {
        "total_users": len(users),
        "vip_users": len(vip_ids),
        "total_subs": total_subs,
        "pending_tasks": pending_tasks,
        "approved_tasks": approved_tasks,
        "active_chats": active_chats,
        "active_lobbies": active_lobbies,
        "active_pairs": active_pairs,
        "ad_views": ad_views,
    }


def cleanup_stale_sessions(waiting_hours: int = 2, active_hours: int = 12, queue_minutes: int = 30) -> dict:
    """Очищает зависшие лобби, очереди поиска и старые дуэли."""
    now = datetime.now()
    wait_cutoff = (now - timedelta(hours=waiting_hours)).isoformat()
    act_cutoff = (now - timedelta(hours=active_hours)).isoformat()
    q_cutoff = (now - timedelta(minutes=queue_minutes)).isoformat()
    with _connect() as conn:
        stale_lobbies = [
            int(r["id"])
            for r in conn.execute(
                """
                SELECT id FROM anon_lobbies
                WHERE (status = 'waiting' AND created_at < ?)
                   OR (status = 'active' AND created_at < ?)
                """,
                (wait_cutoff, act_cutoff),
            ).fetchall()
        ]
        if stale_lobbies:
            for lid in stale_lobbies:
                conn.execute("DELETE FROM anon_lobby_members WHERE lobby_id = ?", (lid,))
                conn.execute("UPDATE anon_lobbies SET status = 'closed' WHERE id = ?", (lid,))
        q_res = conn.execute("DELETE FROM match_queue WHERE joined_at < ?", (q_cutoff,))
        d_res = conn.execute("DELETE FROM duels WHERE player2_id IS NULL AND created_at < ?", (wait_cutoff,))
    return {
        "closed_lobbies": len(stale_lobbies),
        "cleared_queue": q_res.rowcount,
        "cleared_duels": d_res.rowcount,
    }


def request_contact_exchange(from_id: int, to_id: int) -> bool:
    """Возвращает True, если оба игрока согласились на обмен контактами."""
    with _connect() as conn:
        conn.execute("INSERT OR IGNORE INTO contact_requests (from_id, to_id) VALUES (?, ?)", (from_id, to_id))
        mutual = conn.execute(
            "SELECT 1 FROM contact_requests WHERE from_id = ? AND to_id = ?",
            (to_id, from_id),
        ).fetchone()
    return bool(mutual)


def get_user_lang(user_id: int) -> str | None:
    with _connect() as conn:
        row = conn.execute("SELECT lang FROM users WHERE user_id = ?", (user_id,)).fetchone()
    return row["lang"] if row and row["lang"] else None


def set_user_lang(user_id: int, name: str, lang: str) -> None:
    ensure_user(user_id, name)
    with _connect() as conn:
        conn.execute("UPDATE users SET lang = ? WHERE user_id = ?", (lang, user_id))


def set_game_mode(user_id: int, mode: str) -> None:
    with _connect() as conn:
        conn.execute("UPDATE users SET game_mode = ? WHERE user_id = ?", (mode, user_id))


def buy_shop_item(user_id: int, name: str, item_key: str, cost: int) -> tuple[bool, int, str]:
    ensure_user(user_id, name)
    with _connect() as conn:
        row = conn.execute("SELECT score, penalties, streak_freezes FROM users WHERE user_id = ?", (user_id,)).fetchone()
        score = int(row["score"])
        if score < cost:
            return False, score, ""
        new_score = score - cost
        if item_key == "vip_day":
            conn.execute("UPDATE users SET score = ? WHERE user_id = ?", (new_score, user_id))
            conn.commit()
            grant_vip(user_id, name, 1)
            return True, new_score, "vip_day"
        elif item_key == "freeze":
            conn.execute("UPDATE users SET score = ?, streak_freezes = streak_freezes + 1 WHERE user_id = ?", (new_score, user_id))
        elif item_key == "unpenalty":
            conn.execute("UPDATE users SET score = ?, penalties = MAX(0, penalties - 1) WHERE user_id = ?", (new_score, user_id))
        elif item_key == "title_spark":
            conn.execute("UPDATE users SET score = ?, custom_title = '🔥 Огонёк' WHERE user_id = ?", (new_score, user_id))
        elif item_key == "title_legend":
            conn.execute("UPDATE users SET score = ?, custom_title = '👑 Легенда' WHERE user_id = ?", (new_score, user_id))
        elif item_key == "title_volt":
            conn.execute("UPDATE users SET score = ?, custom_title = '⚡ Искра' WHERE user_id = ?", (new_score, user_id))
        elif item_key == "title_diamond":
            conn.execute("UPDATE users SET score = ?, custom_title = '💎 Алмаз' WHERE user_id = ?", (new_score, user_id))
        elif item_key == "title_tempt":
            conn.execute("UPDATE users SET score = ?, custom_title = '😈 Соблазн' WHERE user_id = ?", (new_score, user_id))
    return True, new_score, item_key


def increment_reports_and_autoban(user_id: int, threshold: int = 3) -> tuple[int, bool]:
    if user_id in OWNER_VIP_IDS:
        return 0, False
    with _connect() as conn:
        conn.execute("UPDATE users SET reports_count = reports_count + 1 WHERE user_id = ?", (user_id,))
        row = conn.execute("SELECT reports_count FROM users WHERE user_id = ?", (user_id,)).fetchone()
        cnt = int(row["reports_count"]) if row else 1
        autoban = cnt >= threshold
        if autoban:
            conn.execute("UPDATE users SET banned = 1 WHERE user_id = ?", (user_id,))
    return cnt, autoban


def apply_referral(new_user_id: int, new_user_name: str, referrer_id: int) -> tuple[bool, int | None]:
    """Привязывает реферала (1-й и 2-й уровень). Возвращает (применено_ли, id_2го_уровня)."""
    if new_user_id == referrer_id:
        return False, None
    ensure_user(new_user_id, new_user_name)
    with _connect() as conn:
        me = conn.execute("SELECT referred_by FROM users WHERE user_id = ?", (new_user_id,)).fetchone()
        ref = conn.execute("SELECT user_id, referred_by FROM users WHERE user_id = ?", (referrer_id,)).fetchone()
        if not me or me["referred_by"] is not None or not ref:
            return False, None
        conn.execute("UPDATE users SET referred_by = ?, score = score + 50 WHERE user_id = ?", (referrer_id, new_user_id))
        conn.execute("UPDATE users SET ref_count = ref_count + 1, score = score + 100 WHERE user_id = ?", (referrer_id,))
        lvl2_id = ref["referred_by"]
        if lvl2_id and int(lvl2_id) != new_user_id:
            conn.execute("UPDATE users SET score = score + 25 WHERE user_id = ?", (int(lvl2_id),))
            return True, int(lvl2_id)
    return True, None


def record_star_payment(user_id: int, amount: int, payload: str) -> None:
    with _connect() as conn:
        conn.execute(
            "INSERT INTO star_payments (user_id, amount, payload, created_at) VALUES (?, ?, ?, ?)",
            (user_id, amount, payload, datetime.now().isoformat()),
        )


def get_stars_total() -> int:
    with _connect() as conn:
        row = conn.execute("SELECT COALESCE(SUM(amount), 0) AS s FROM star_payments").fetchone()
    return int(row["s"])


def save_offline_game(owner_id: int, players: list[str], stats: dict, asker: str, target: str, kind: str | None = None) -> None:
    import json
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO offline_games (owner_id, players_json, stats_json, asker, target, kind)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(owner_id) DO UPDATE SET
                players_json = excluded.players_json,
                stats_json = excluded.stats_json,
                asker = excluded.asker,
                target = excluded.target,
                kind = excluded.kind
            """,
            (owner_id, json.dumps(players, ensure_ascii=False), json.dumps(stats, ensure_ascii=False), asker, target, kind),
        )


def get_offline_game(owner_id: int) -> dict | None:
    import json
    with _connect() as conn:
        row = conn.execute("SELECT * FROM offline_games WHERE owner_id = ?", (owner_id,)).fetchone()
    if not row:
        return None
    return {
        "players": json.loads(row["players_json"]),
        "stats": json.loads(row["stats_json"]),
        "asker": row["asker"],
        "target": row["target"],
        "kind": row["kind"],
    }


def delete_offline_game(owner_id: int) -> None:
    with _connect() as conn:
        conn.execute("DELETE FROM offline_games WHERE owner_id = ?", (owner_id,))


def add_ad_slot(text: str, url: str) -> int:
    with _connect() as conn:
        cur = conn.execute("INSERT INTO ad_slots (text, url, is_active, views) VALUES (?, ?, 1, 0)", (text, url))
        return int(cur.lastrowid)


def get_next_ad():
    """Поочерёдно возвращает активный рекламный слот (round-robin по минимальному views)."""
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM ad_slots WHERE is_active = 1 ORDER BY views ASC, id ASC LIMIT 1"
        ).fetchone()
        if row:
            conn.execute("UPDATE ad_slots SET views = views + 1 WHERE id = ?", (row["id"],))
    return row


def list_ads():
    with _connect() as conn:
        return conn.execute("SELECT * FROM ad_slots ORDER BY id DESC LIMIT 10").fetchall()


def toggle_ad(ad_id: int) -> None:
    with _connect() as conn:
        conn.execute("UPDATE ad_slots SET is_active = 1 - is_active WHERE id = ?", (ad_id,))


def add_sponsor_channel(chat_ref: str, title: str, url: str) -> int:
    with _connect() as conn:
        cur = conn.execute(
            "INSERT INTO sponsor_channels (chat_ref, title, url, is_active) VALUES (?, ?, ?, 1)",
            (chat_ref.strip(), title.strip(), url.strip()),
        )
        return int(cur.lastrowid)


def list_sponsor_channels(active_only: bool = False):
    with _connect() as conn:
        if active_only:
            return conn.execute("SELECT * FROM sponsor_channels WHERE is_active = 1 ORDER BY id ASC").fetchall()
        return conn.execute("SELECT * FROM sponsor_channels ORDER BY id DESC LIMIT 15").fetchall()


def toggle_sponsor_channel(sp_id: int) -> None:
    with _connect() as conn:
        conn.execute("UPDATE sponsor_channels SET is_active = 1 - is_active WHERE id = ?", (sp_id,))


def touch_user(user_id: int) -> None:
    with _connect() as conn:
        conn.execute(
            "UPDATE users SET last_seen = ? WHERE user_id = ?",
            (datetime.now().isoformat(), user_id),
        )


_PULSE_CACHE: dict = {"ts": 0.0, "val": None}


def get_live_pulse(online_minutes: int = 10) -> dict:
    import time as _t
    now = _t.monotonic()
    if _PULSE_CACHE["val"] is not None and (now - _PULSE_CACHE["ts"]) < 5.0:
        return dict(_PULSE_CACHE["val"])
    total, online = get_public_counts(online_minutes)
    today_prefix = date.today().isoformat()
    with _connect() as conn:
        active_today = int(
            conn.execute(
                "SELECT COUNT(*) AS c FROM users WHERE last_seen IS NOT NULL AND last_seen >= ?",
                (today_prefix,),
            ).fetchone()["c"]
        )
        rows = conn.execute(
            "SELECT target_size, COUNT(*) AS c FROM anon_lobbies WHERE status = 'waiting' GROUP BY target_size"
        ).fetchall()
        waiting_by_size = {int(r["target_size"]): int(r["c"]) for r in rows}
        try:
            waiting_1v1 = int(conn.execute("SELECT COUNT(*) AS c FROM matchmaking_queue").fetchone()["c"])
        except Exception:
            waiting_1v1 = 0
        try:
            active_pairs = int(conn.execute("SELECT COUNT(*) AS c FROM matches").fetchone()["c"])
        except Exception:
            active_pairs = 0
        try:
            active_lobbies = int(conn.execute("SELECT COUNT(*) AS c FROM anon_lobbies WHERE status IN ('waiting', 'active')").fetchone()["c"])
        except Exception:
            active_lobbies = 0
    res = {
        "online_users": online,
        "total_users": total,
        "active_today": max(active_today, online),
        "waiting_by_size": waiting_by_size,
        "waiting_1v1": waiting_1v1,
        "active_pairs": active_pairs,
        "active_lobbies": active_lobbies,
    }
    _PULSE_CACHE["ts"] = now
    _PULSE_CACHE["val"] = res
    return dict(res)


def get_public_counts(online_minutes: int = 10) -> tuple[int, int]:
    """Возвращает (всего_пользователей, онлайн_за_последние_N_минут)."""
    cutoff = (datetime.now() - timedelta(minutes=online_minutes)).isoformat()
    with _connect() as conn:
        total = int(conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"])
        online = int(
            conn.execute(
                "SELECT COUNT(*) AS c FROM users WHERE last_seen IS NOT NULL AND last_seen >= ?",
                (cutoff,),
            ).fetchone()["c"]
        )
    return total, max(online, 1 if total > 0 else 0)


def find_user_by_username(username: str) -> int | None:
    clean = username.lstrip("@").strip().lower()
    if not clean:
        return None
    with _connect() as conn:
        row = conn.execute("SELECT user_id FROM users WHERE LOWER(username) = ?", (clean,)).fetchone()
    return int(row["user_id"]) if row else None


def set_chat_ready(chat_id: int, user_id: int, name: str, ready: bool) -> list[sqlite3.Row]:
    with _connect() as conn:
        if ready:
            conn.execute(
                """
                INSERT INTO chat_ready_players (chat_id, user_id, name) VALUES (?, ?, ?)
                ON CONFLICT(chat_id, user_id) DO UPDATE SET name = excluded.name
                """,
                (chat_id, user_id, name),
            )
        else:
            conn.execute(
                "DELETE FROM chat_ready_players WHERE chat_id = ? AND user_id = ?",
                (chat_id, user_id),
            )
        return conn.execute(
            "SELECT user_id, name FROM chat_ready_players WHERE chat_id = ?",
            (chat_id,),
        ).fetchall()


def get_chat_ready_players(chat_id: int) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            "SELECT user_id, name FROM chat_ready_players WHERE chat_id = ?",
            (chat_id,),
        ).fetchall()


def clear_chat_ready(chat_id: int) -> None:
    with _connect() as conn:
        conn.execute("DELETE FROM chat_ready_players WHERE chat_id = ?", (chat_id,))


def join_or_create_anon_lobby(
    user_id: int, display_name: str, target_size: int
) -> tuple[int, bool, list[sqlite3.Row]]:
    """Добавляет игрока в открытое анонимное лобби нужного размера или создаёт новое."""
    with _connect() as conn:
        conn.execute("DELETE FROM anon_lobby_members WHERE user_id = ?", (user_id,))
        row = conn.execute(
            """
            SELECT l.id
            FROM anon_lobbies l
            WHERE l.status = 'waiting' AND l.target_size = ?
              AND (SELECT COUNT(*) FROM anon_lobby_members m WHERE m.lobby_id = l.id) < l.target_size
            ORDER BY l.id ASC
            LIMIT 1
            """,
            (target_size,),
        ).fetchone()
        if row:
            lobby_id = int(row["id"])
        else:
            cur = conn.execute(
                "INSERT INTO anon_lobbies (target_size, status, created_at) VALUES (?, 'waiting', ?)",
                (target_size, datetime.now().isoformat()),
            )
            lobby_id = int(cur.lastrowid)

        conn.execute(
            """
            INSERT INTO anon_lobby_members (lobby_id, user_id, display_name) VALUES (?, ?, ?)
            ON CONFLICT(lobby_id, user_id) DO UPDATE SET display_name = excluded.display_name
            """,
            (lobby_id, user_id, display_name),
        )
        members = conn.execute(
            "SELECT user_id, display_name FROM anon_lobby_members WHERE lobby_id = ? ORDER BY rowid ASC",
            (lobby_id,),
        ).fetchall()
        is_full = len(members) >= target_size
        if is_full:
            conn.execute("UPDATE anon_lobbies SET status = 'active' WHERE id = ?", (lobby_id,))
        return lobby_id, is_full, members


def get_user_anon_lobby(user_id: int) -> sqlite3.Row | None:
    with _connect() as conn:
        return conn.execute(
            """
            SELECT l.id, l.target_size, l.status
            FROM anon_lobby_members m
            JOIN anon_lobbies l ON l.id = m.lobby_id
            WHERE m.user_id = ? AND l.status IN ('waiting', 'active')
            LIMIT 1
            """,
            (user_id,),
        ).fetchone()


def get_anon_lobby_members(lobby_id: int) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            "SELECT user_id, display_name FROM anon_lobby_members WHERE lobby_id = ? ORDER BY rowid ASC",
            (lobby_id,),
        ).fetchall()


def leave_anon_lobby(user_id: int) -> tuple[int | None, list[sqlite3.Row]]:
    with _connect() as conn:
        row = conn.execute(
            "SELECT lobby_id FROM anon_lobby_members WHERE user_id = ? LIMIT 1",
            (user_id,),
        ).fetchone()
        if not row:
            return None, []
        lobby_id = int(row["lobby_id"])
        conn.execute(
            "DELETE FROM anon_lobby_members WHERE lobby_id = ? AND user_id = ?",
            (lobby_id, user_id),
        )
        remaining = conn.execute(
            "SELECT user_id, display_name FROM anon_lobby_members WHERE lobby_id = ? ORDER BY rowid ASC",
            (lobby_id,),
        ).fetchall()
        if not remaining:
            conn.execute("UPDATE anon_lobbies SET status = 'closed' WHERE id = ?", (lobby_id,))
        return lobby_id, remaining


# --- Spark 2026 League, Titles, Inventory & Analytics ---

def add_weekly_xp(user_id: int, amount: int) -> int:
    with _connect() as conn:
        conn.execute(
            "UPDATE users SET weekly_xp = COALESCE(weekly_xp, 0) + ? WHERE user_id = ?",
            (amount, user_id),
        )
        row = conn.execute("SELECT weekly_xp FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return int(row["weekly_xp"]) if row else 0


def get_weekly_league(limit: int = 20) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT user_id, name, COALESCE(weekly_xp, 0) AS weekly_xp,
                   COALESCE(active_title, '⚡ Искра') AS active_title
            FROM users
            ORDER BY weekly_xp DESC, score DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        res = []
        for idx, r in enumerate(rows, 1):
            xp = int(r["weekly_xp"])
            div = "Obsidian Crown" if xp >= 1000 else ("Cyan Spark" if xp >= 300 else "Bronze")
            res.append({
                "rank": idx,
                "user_id": r["user_id"],
                "name": r["name"],
                "weekly_xp": xp,
                "title": r["active_title"],
                "division": div,
            })
        return res


def update_couple_streak(user_id: int, freeze: bool = False) -> int:
    today = datetime.now().date().isoformat()
    with _connect() as conn:
        row = conn.execute(
            "SELECT COALESCE(couple_streak, 0) AS cs, last_couple_play FROM users WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        if not row:
            return 0
        cs = int(row["cs"])
        last = row["last_couple_play"]
        if freeze:
            conn.execute("UPDATE users SET last_couple_play = ? WHERE user_id = ?", (today, user_id))
            return max(1, cs)
        if last == today:
            return cs
        yesterday = (datetime.now().date() - timedelta(days=1)).isoformat()
        new_cs = (cs + 1) if last == yesterday else 1
        conn.execute(
            "UPDATE users SET couple_streak = ?, last_couple_play = ? WHERE user_id = ?",
            (new_cs, today, user_id),
        )
        return new_cs


_UNLOCK_SELECT = {
    "unlocked_titles": "SELECT score, COALESCE(unlocked_titles, '[]') AS items FROM users WHERE user_id = ?",
    "unlocked_decks": "SELECT score, COALESCE(unlocked_decks, '[]') AS items FROM users WHERE user_id = ?",
    "unlocked_quizzes": "SELECT score, COALESCE(unlocked_quizzes, '[]') AS items FROM users WHERE user_id = ?",
    "unlocked_skins": "SELECT score, COALESCE(unlocked_skins, '[\"imp_classic\"]') AS items FROM users WHERE user_id = ?",
}
_UNLOCK_UPDATE = {
    "unlocked_titles": "UPDATE users SET score = score - ?, unlocked_titles = ? WHERE user_id = ? AND score >= ?",
    "unlocked_decks": "UPDATE users SET score = score - ?, unlocked_decks = ? WHERE user_id = ? AND score >= ?",
    "unlocked_quizzes": "UPDATE users SET score = score - ?, unlocked_quizzes = ? WHERE user_id = ? AND score >= ?",
    "unlocked_skins": "UPDATE users SET score = score - ?, unlocked_skins = ? WHERE user_id = ? AND score >= ?",
}


def unlock_user_item(user_id: int, field: str, item_id: str, cost_sc: int) -> tuple[bool, int, list[str]]:
    if field not in _UNLOCK_SELECT:
        return False, 0, []
    with _connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(_UNLOCK_SELECT[field], (user_id,)).fetchone()
        if not row:
            return False, 0, []
        score = int(row["score"])
        try:
            items = json.loads(row["items"])
        except Exception:
            items = []
        if item_id in items:
            return True, score, items
        if score < cost_sc:
            return False, score, items
        items.append(item_id)
        cur = conn.execute(
            _UNLOCK_UPDATE[field],
            (cost_sc, json.dumps(items, ensure_ascii=False), user_id, cost_sc),
        )
        if cur.rowcount != 1:
            return False, score, items
        row2 = conn.execute("SELECT score FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return True, int(row2["score"]) if row2 else (score - cost_sc), items


def equip_title(user_id: int, title_name: str) -> None:
    with _connect() as conn:
        conn.execute("UPDATE users SET active_title = ? WHERE user_id = ?", (title_name, user_id))


def equip_skin(user_id: int, skin_id: str) -> None:
    with _connect() as conn:
        conn.execute("UPDATE users SET active_skin = ? WHERE user_id = ?", (skin_id, user_id))


_INV_UPDATE = {
    "bailout_shields": "UPDATE users SET bailout_shields = MAX(0, COALESCE(bailout_shields, 0) + ?) WHERE user_id = ?",
    "mirror_items": "UPDATE users SET mirror_items = MAX(0, COALESCE(mirror_items, 0) + ?) WHERE user_id = ?",
    "trap_items": "UPDATE users SET trap_items = MAX(0, COALESCE(trap_items, 0) + ?) WHERE user_id = ?",
    "tts_uses": "UPDATE users SET tts_uses = MAX(0, COALESCE(tts_uses, 0) + ?) WHERE user_id = ?",
    "duels_won": "UPDATE users SET duels_won = MAX(0, COALESCE(duels_won, 0) + ?) WHERE user_id = ?",
    "desire_matches": "UPDATE users SET desire_matches = MAX(0, COALESCE(desire_matches, 0) + ?) WHERE user_id = ?",
    "gift_duels_sent": "UPDATE users SET gift_duels_sent = MAX(0, COALESCE(gift_duels_sent, 0) + ?) WHERE user_id = ?",
}
_INV_SELECT = {
    "bailout_shields": "SELECT COALESCE(bailout_shields, 0) AS v FROM users WHERE user_id = ?",
    "mirror_items": "SELECT COALESCE(mirror_items, 0) AS v FROM users WHERE user_id = ?",
    "trap_items": "SELECT COALESCE(trap_items, 0) AS v FROM users WHERE user_id = ?",
    "tts_uses": "SELECT COALESCE(tts_uses, 0) AS v FROM users WHERE user_id = ?",
    "duels_won": "SELECT COALESCE(duels_won, 0) AS v FROM users WHERE user_id = ?",
    "desire_matches": "SELECT COALESCE(desire_matches, 0) AS v FROM users WHERE user_id = ?",
    "gift_duels_sent": "SELECT COALESCE(gift_duels_sent, 0) AS v FROM users WHERE user_id = ?",
}


def grant_inventory_item(user_id: int, col: str, delta: int = 1) -> int:
    if col not in _INV_UPDATE:
        return 0
    with _connect() as conn:
        conn.execute(_INV_UPDATE[col], (delta, user_id))
        row = conn.execute(_INV_SELECT[col], (user_id,)).fetchone()
        return int(row["v"]) if row else 0


def spin_wheel_db(user_id: int, name: str, prize: int, extra_paid: bool = False) -> tuple[bool, int]:
    ensure_user(user_id, name)
    today = date.today().isoformat()
    with _connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT score, last_wheel_date FROM users WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return False, 0
        if not extra_paid and row["last_wheel_date"] == today:
            return False, int(row["score"])
        conn.execute(
            "UPDATE users SET score = score + ?, last_wheel_date = ?, weekly_xp = COALESCE(weekly_xp, 0) + 10 WHERE user_id = ?",
            (prize, today if not extra_paid else row["last_wheel_date"], user_id),
        )
        row2 = conn.execute("SELECT score FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return True, int(row2["score"]) if row2 else 0


def transfer_escrow(user_id: int, name: str, delta: int) -> tuple[bool, int]:
    ensure_user(user_id, name)
    with _connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        if delta < 0:
            need = -delta
            cur = conn.execute(
                "UPDATE users SET score = score - ? WHERE user_id = ? AND score >= ?",
                (need, user_id, need),
            )
            if cur.rowcount != 1:
                row = conn.execute("SELECT score FROM users WHERE user_id = ?", (user_id,)).fetchone()
                return False, int(row["score"]) if row else 0
        else:
            conn.execute("UPDATE users SET score = score + ? WHERE user_id = ?", (delta, user_id))
        row2 = conn.execute("SELECT score FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return True, int(row2["score"]) if row2 else 0


def log_analytics(user_id: int, event: str, meta: dict | None = None) -> None:
    try:
        with _connect() as conn:
            conn.execute(
                "INSERT INTO analytics_events (user_id, event, meta, created_at) VALUES (?, ?, ?, ?)",
                (user_id, event, json.dumps(meta or {}, ensure_ascii=False), datetime.now().isoformat()),
            )
    except Exception:
        pass


def _task_hash(text: str) -> str:
    return hashlib.sha256(text.strip().lower().encode("utf-8")).hexdigest()[:16]


def set_task_feedback(user_id: int, task_text: str, vote: int) -> None:
    if not user_id or not task_text or vote not in (1, -1):
        return
    h = _task_hash(task_text)
    with _connect() as conn:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS user_task_feedback (
                user_id INTEGER NOT NULL,
                task_hash TEXT NOT NULL,
                vote INTEGER NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, task_hash)
            )"""
        )
        conn.execute(
            """INSERT INTO user_task_feedback (user_id, task_hash, vote, updated_at)
               VALUES (?, ?, ?, CURRENT_TIMESTAMP)
               ON CONFLICT(user_id, task_hash) DO UPDATE SET
                 vote = excluded.vote,
                 updated_at = CURRENT_TIMESTAMP""",
            (user_id, h, vote),
        )


def get_disliked_task_hashes(user_id: int) -> set[str]:
    if not user_id:
        return set()
    with _connect() as conn:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS user_task_feedback (
                user_id INTEGER NOT NULL,
                task_hash TEXT NOT NULL,
                vote INTEGER NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, task_hash)
            )"""
        )
        rows = conn.execute(
            "SELECT task_hash FROM user_task_feedback WHERE user_id = ? AND vote = -1",
            (user_id,),
        ).fetchall()
        return {r["task_hash"] for r in rows}


SHOP_PRICES = {
    "bailout_sc": 600,
    "unpenalty": 300,
    "trial_vip": 2500,
}


def reset_disliked_tasks(user_id: int) -> int:
    if not user_id:
        return 0
    with _connect() as conn:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS user_task_feedback (
                user_id INTEGER NOT NULL,
                task_hash TEXT NOT NULL,
                vote INTEGER NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, task_hash)
            )"""
        )
        cur = conn.execute(
            "DELETE FROM user_task_feedback WHERE user_id = ? AND vote = -1",
            (user_id,),
        )
        return int(cur.rowcount or 0)


def _ensure_confessions_tables(conn) -> None:
    conn.execute(
        """CREATE TABLE IF NOT EXISTS confessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            author_id INTEGER NOT NULL,
            text TEXT NOT NULL,
            fire INTEGER DEFAULT 0,
            heart INTEGER DEFAULT 0,
            shock INTEGER DEFAULT 0,
            hidden INTEGER DEFAULT 0,
            reports INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )"""
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS confession_reactions (
            confession_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            reaction TEXT NOT NULL,
            PRIMARY KEY (confession_id, user_id)
        )"""
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS confession_reports (
            confession_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            PRIMARY KEY (confession_id, user_id)
        )"""
    )


def get_confessions_feed(limit: int = 20, viewer_id: int = 0) -> list[dict]:
    with _connect() as conn:
        _ensure_confessions_tables(conn)
        rows = conn.execute(
            """SELECT id, author_id, text, fire, heart, shock, reports, created_at
               FROM confessions
               WHERE hidden = 0
               ORDER BY id DESC
               LIMIT ?""",
            (limit,),
        ).fetchall()
        my_rx = {}
        if viewer_id:
            rx_rows = conn.execute(
                "SELECT confession_id, reaction FROM confession_reactions WHERE user_id = ?",
                (viewer_id,),
            ).fetchall()
            my_rx = {r["confession_id"]: r["reaction"] for r in rx_rows}
        return [
            {
                "id": r["id"],
                "text": r["text"],
                "fire": int(r["fire"] or 0),
                "heart": int(r["heart"] or 0),
                "shock": int(r["shock"] or 0),
                "my_reaction": my_rx.get(r["id"], ""),
            }
            for r in rows
        ]


def get_confession_by_offset(offset: int = 0, viewer_id: int = 0) -> tuple[dict | None, int, int]:
    feed = get_confessions_feed(limit=100, viewer_id=viewer_id)
    total = len(feed)
    if total == 0:
        return None, 0, 0
    idx = offset % total
    return feed[idx], idx, total


def add_confession(author_id: int, text: str) -> tuple[bool, int | str]:
    clean = (text or "").strip()
    if len(clean) < 10:
        return False, "too_short"
    low = clean.lower()
    if "@" in clean or "http://" in low or "https://" in low or "t.me/" in low:
        return False, "links_forbidden"
    with _connect() as conn:
        _ensure_confessions_tables(conn)
        row = conn.execute("SELECT banned FROM users WHERE user_id = ?", (author_id,)).fetchone()
        if row and row["banned"]:
            return False, "banned"
        cur = conn.execute(
            "INSERT INTO confessions (author_id, text) VALUES (?, ?)",
            (author_id, clean[:500]),
        )
        return True, int(cur.lastrowid)


def _inc_confession_col(conn, cid: int, rx: str, delta: int) -> None:
    if rx == "fire":
        conn.execute("UPDATE confessions SET fire = MAX(0, fire + ?) WHERE id = ?", (delta, cid))
    elif rx == "heart":
        conn.execute("UPDATE confessions SET heart = MAX(0, heart + ?) WHERE id = ?", (delta, cid))
    elif rx == "shock":
        conn.execute("UPDATE confessions SET shock = MAX(0, shock + ?) WHERE id = ?", (delta, cid))


def react_confession(cid: int, user_id: int, reaction: str) -> dict | None:
    if reaction not in ("fire", "heart", "shock") or not cid:
        return None
    with _connect() as conn:
        _ensure_confessions_tables(conn)
        row = conn.execute("SELECT * FROM confessions WHERE id = ? AND hidden = 0", (cid,)).fetchone()
        if not row:
            return None
        prev = conn.execute(
            "SELECT reaction FROM confession_reactions WHERE confession_id = ? AND user_id = ?",
            (cid, user_id),
        ).fetchone()
        prev_rx = prev["reaction"] if prev else None
        if prev_rx == reaction:
            conn.execute(
                "DELETE FROM confession_reactions WHERE confession_id = ? AND user_id = ?",
                (cid, user_id),
            )
            _inc_confession_col(conn, cid, reaction, -1)
            my_rx = ""
        else:
            if prev_rx:
                _inc_confession_col(conn, cid, prev_rx, -1)
            conn.execute(
                """INSERT INTO confession_reactions (confession_id, user_id, reaction)
                   VALUES (?, ?, ?)
                   ON CONFLICT(confession_id, user_id) DO UPDATE SET reaction = excluded.reaction""",
                (cid, user_id, reaction),
            )
            _inc_confession_col(conn, cid, reaction, 1)
            my_rx = reaction
        upd = conn.execute("SELECT id, text, fire, heart, shock FROM confessions WHERE id = ?", (cid,)).fetchone()
        if not upd:
            return None
        return {
            "id": upd["id"],
            "text": upd["text"],
            "fire": int(upd["fire"] or 0),
            "heart": int(upd["heart"] or 0),
            "shock": int(upd["shock"] or 0),
            "my_reaction": my_rx,
        }


def report_confession(cid: int, user_id: int) -> tuple[bool, dict | None, bool]:
    if not cid:
        return False, None, False
    with _connect() as conn:
        _ensure_confessions_tables(conn)
        exists = conn.execute(
            "SELECT 1 FROM confession_reports WHERE confession_id = ? AND user_id = ?",
            (cid, user_id),
        ).fetchone()
        row = conn.execute("SELECT id, author_id, text, reports FROM confessions WHERE id = ?", (cid,)).fetchone()
        if exists or not row:
            return False, dict(row) if row else None, False
        conn.execute(
            "INSERT INTO confession_reports (confession_id, user_id) VALUES (?, ?)",
            (cid, user_id),
        )
        new_reports = int(row["reports"] or 0) + 1
        auto_hidden = new_reports >= 3
        conn.execute(
            "UPDATE confessions SET reports = ?, hidden = CASE WHEN ? >= 3 THEN 1 ELSE hidden END WHERE id = ?",
            (new_reports, new_reports, cid),
        )
        return True, {"id": row["id"], "author_id": row["author_id"], "text": row["text"]}, auto_hidden


def hide_confession(cid: int) -> None:
    if not cid:
        return
    with _connect() as conn:
        _ensure_confessions_tables(conn)
        conn.execute("UPDATE confessions SET hidden = 1 WHERE id = ?", (cid,))


def _ensure_compat_table(conn) -> None:
    conn.execute(
        """CREATE TABLE IF NOT EXISTS compat_sessions (
            code TEXT PRIMARY KEY,
            creator_id INTEGER NOT NULL,
            creator_name TEXT NOT NULL,
            creator_answers TEXT NOT NULL,
            partner_id INTEGER DEFAULT 0,
            partner_name TEXT DEFAULT '',
            partner_answers TEXT DEFAULT '[]',
            score_pct INTEGER DEFAULT 0,
            matches INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )"""
    )


def compute_compatibility_score(ans1: list[int], ans2: list[int], seed: int = 0) -> tuple[int, int]:
    matches = sum(1 for x, y in zip(ans1, ans2) if x == y)
    total = max(1, min(len(ans1), len(ans2)))
    base = 52 + int((matches / total) * 42) + (seed % 6)
    return min(99, max(50, base)), matches


def create_compat_session(creator_id: int, name1: str, answers1: list[int]) -> str:
    import secrets
    code = "CP" + secrets.token_hex(2).upper()
    with _connect() as conn:
        _ensure_compat_table(conn)
        conn.execute(
            """INSERT OR REPLACE INTO compat_sessions (code, creator_id, creator_name, creator_answers)
               VALUES (?, ?, ?, ?)""",
            (code, creator_id, name1 or "Player 1", json.dumps(answers1)),
        )
    return code


def get_compat_session(code: str) -> dict | None:
    with _connect() as conn:
        _ensure_compat_table(conn)
        row = conn.execute("SELECT * FROM compat_sessions WHERE code = ?", (code.upper(),)).fetchone()
        if not row:
            return None
        return {
            "code": row["code"],
            "creator_id": int(row["creator_id"]),
            "creator_name": row["creator_name"],
            "creator_answers": json.loads(row["creator_answers"] or "[]"),
            "partner_id": int(row["partner_id"] or 0),
            "partner_name": row["partner_name"] or "",
            "partner_answers": json.loads(row["partner_answers"] or "[]"),
            "score_pct": int(row["score_pct"] or 0),
            "matches": int(row["matches"] or 0),
        }


def complete_compat_session(code: str, partner_id: int, name2: str, answers2: list[int]) -> dict | None:
    with _connect() as conn:
        _ensure_compat_table(conn)
        row = conn.execute("SELECT * FROM compat_sessions WHERE code = ?", (code.upper(),)).fetchone()
        if not row:
            return None
        ans1 = json.loads(row["creator_answers"] or "[]")
        pct, matches = compute_compatibility_score(ans1, answers2, seed=int(row["creator_id"]) + partner_id)
        conn.execute(
            """UPDATE compat_sessions
               SET partner_id = ?, partner_name = ?, partner_answers = ?, score_pct = ?, matches = ?
               WHERE code = ?""",
            (partner_id, name2 or "Player 2", json.dumps(answers2), pct, matches, code.upper()),
        )
        return {
            "code": row["code"],
            "creator_id": int(row["creator_id"]),
            "creator_name": row["creator_name"],
            "creator_answers": ans1,
            "partner_id": partner_id,
            "partner_name": name2 or "Player 2",
            "partner_answers": answers2,
            "score_pct": pct,
            "matches": matches,
        }


def award_card_scoins(user_id: int, name: str, reward: int, daily_cap: int) -> tuple[int, bool]:
    ensure_user(user_id, name)
    today = date.today().isoformat()
    with _connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        cols = {r[1] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
        if "daily_card_sc" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN daily_card_sc INTEGER NOT NULL DEFAULT 0")
        if "daily_card_sc_date" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN daily_card_sc_date TEXT NOT NULL DEFAULT ''")
        row = conn.execute(
            "SELECT score, daily_card_sc, daily_card_sc_date FROM users WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        if not row:
            return 0, False
        cur_daily = int(row["daily_card_sc"] or 0) if row["daily_card_sc_date"] == today else 0
        allowed = max(0, min(int(reward), max(0, int(daily_cap) - cur_daily)))
        new_daily = cur_daily + allowed
        conn.execute(
            """UPDATE users
               SET score = score + ?, completed = completed + 1,
                   daily_card_sc = ?, daily_card_sc_date = ?
               WHERE user_id = ?""",
            (allowed, new_daily, today, user_id),
        )
        return allowed, (allowed < reward)
