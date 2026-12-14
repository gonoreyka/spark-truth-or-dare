use chrono::{Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{sqlite::SqlitePoolOptions, Row, SqlitePool};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct UserProfile {
    pub user_id: i64,
    pub name: String,
    pub score: i64,
    pub xp: i64,
    pub level: i64,
    pub streak: i64,
    pub completed: i64,
    pub vip: bool,
    pub vip_until: Option<String>,
    pub referrals: i64,
    pub daily_ready: bool,
    pub wheel_free_ready: bool,
    pub rank: i64,
    pub badges: Vec<String>,
    pub lang: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Confession {
    pub id: i64,
    pub tag: String,
    pub text: String,
    pub likes: i64,
    pub fires: i64,
    pub created_at: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct CustomCard {
    pub id: i64,
    pub user_id: i64,
    pub kind: String,
    pub text: String,
    pub is_public: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct LeagueEntry {
    pub rank: usize,
    pub user_id: i64,
    pub name: String,
    pub score: i64,
    pub level: i64,
    pub vip: bool,
}

pub async fn init_pool(database_url: &str) -> Result<SqlitePool, sqlx::Error> {
    let pool = SqlitePoolOptions::new()
        .max_connections(16)
        .connect(database_url)
        .await?;

    sqlx::query("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;")
        .execute(&pool)
        .await?;

    let schema = [
        "CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY,
            name TEXT NOT NULL DEFAULT 'Игрок',
            score INTEGER NOT NULL DEFAULT 100,
            xp INTEGER NOT NULL DEFAULT 0,
            streak INTEGER NOT NULL DEFAULT 1,
            completed INTEGER NOT NULL DEFAULT 0,
            vip_until TEXT,
            referrals INTEGER NOT NULL DEFAULT 0,
            referred_by INTEGER,
            last_bonus_date TEXT,
            last_wheel_date TEXT,
            lang TEXT NOT NULL DEFAULT 'ru',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS confessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            tag TEXT NOT NULL DEFAULT 'Секреты',
            text TEXT NOT NULL,
            likes INTEGER NOT NULL DEFAULT 0,
            fires INTEGER NOT NULL DEFAULT 0,
            reports INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS custom_tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            kind TEXT NOT NULL DEFAULT 'truth',
            text TEXT NOT NULL,
            is_public INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS compat_sessions (
            code TEXT PRIMARY KEY,
            creator_id INTEGER NOT NULL,
            name1 TEXT NOT NULL,
            answers1 TEXT NOT NULL,
            name2 TEXT,
            answers2 TEXT,
            match_pct INTEGER,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS star_payments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            plan TEXT NOT NULL,
            amount_stars INTEGER NOT NULL,
            charge_id TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS analytics_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            event TEXT NOT NULL,
            meta TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )",
    ];

    for stmt in schema {
        sqlx::query(stmt).execute(&pool).await?;
    }

    // Seed starter confessions if empty so Wall is immediately lively
    let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM confessions")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);
    if count == 0 {
        let seeds = [
            ("Секреты", "На прошлой вечеринке я загадал(а) действие специально, чтобы поцеловать человека напротив — и это сработало.", 24, 9),
            ("Отношения", "Мы прошли тест совместимости на 92% и в тот же вечер наконец-то признались друг другу.", 18, 12),
            ("18+", "Колода «Флирт и химия» на хардкоре спасла самое неловкое свидание в моей жизни.", 31, 15),
        ];
        for (tag, text, likes, fires) in seeds {
            let _ = sqlx::query(
                "INSERT INTO confessions (user_id, tag, text, likes, fires) VALUES (0, ?, ?, ?, ?)",
            )
            .bind(tag)
            .bind(text)
            .bind(likes)
            .bind(fires)
            .execute(&pool)
            .await;
        }
    }

    Ok(pool)
}

pub async fn ensure_user(
    pool: &SqlitePool,
    user_id: i64,
    name: &str,
    referred_by: Option<i64>,
) -> Result<UserProfile, sqlx::Error> {
    let clean_name = if name.trim().is_empty() {
        "Игрок"
    } else {
        name.trim()
    };

    let inserted = sqlx::query(
        "INSERT OR IGNORE INTO users (user_id, name, referred_by) VALUES (?, ?, ?)",
    )
    .bind(user_id)
    .bind(clean_name)
    .bind(referred_by)
    .execute(pool)
    .await?;

    if inserted.rows_affected() > 0 {
        if let Some(ref_id) = referred_by {
            if ref_id != user_id && ref_id > 0 {
                let _ = sqlx::query(
                    "UPDATE users SET score = score + 100, referrals = referrals + 1 WHERE user_id = ?",
                )
                .bind(ref_id)
                .execute(pool)
                .await;
            }
        }
    } else if clean_name != "Игрок" {
        let _ = sqlx::query("UPDATE users SET name = ? WHERE user_id = ?")
            .bind(clean_name)
            .bind(user_id)
            .execute(pool)
            .await;
    }

    get_profile(pool, user_id).await
}

pub async fn get_profile(pool: &SqlitePool, user_id: i64) -> Result<UserProfile, sqlx::Error> {
    let row = sqlx::query(
        "SELECT user_id, name, score, xp, streak, completed, vip_until, referrals, last_bonus_date, last_wheel_date, lang
         FROM users WHERE user_id = ?",
    )
    .bind(user_id)
    .fetch_one(pool)
    .await?;

    let score: i64 = row.get("score");
    let xp: i64 = row.get("xp");
    let streak: i64 = row.get("streak");
    let completed: i64 = row.get("completed");
    let vip_until: Option<String> = row.get("vip_until");
    let last_bonus: Option<String> = row.get("last_bonus_date");
    let last_wheel: Option<String> = row.get("last_wheel_date");

    let today = Utc::now().format("%Y-%m-%d").to_string();
    let vip = vip_until
        .as_deref()
        .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.with_timezone(&Utc) > Utc::now())
        .unwrap_or(false);

    let rank: i64 = sqlx::query_scalar("SELECT COUNT(*) + 1 FROM users WHERE score > ?")
        .bind(score)
        .fetch_one(pool)
        .await
        .unwrap_or(1);

    let level = (xp / 100) + 1;
    let mut badges = Vec::with_capacity(2);
    if vip {
        badges.push("Легенда 18+".to_string());
    } else if streak >= 3 {
        badges.push(format!("Огонь {}д", streak));
    } else {
        badges.push("Искра".to_string());
    }
    if completed >= 20 {
        badges.push("Мастер дуэлей".to_string());
    } else {
        badges.push("Топ-Игрок".to_string());
    }

    Ok(UserProfile {
        user_id,
        name: row.get("name"),
        score,
        xp,
        level,
        streak,
        completed,
        vip,
        vip_until,
        referrals: row.get("referrals"),
        daily_ready: last_bonus.as_deref() != Some(today.as_str()),
        wheel_free_ready: last_wheel.as_deref() != Some(today.as_str()),
        rank,
        badges,
        lang: row.get("lang"),
    })
}

pub async fn grant_vip(pool: &SqlitePool, user_id: i64, days: i64) -> Result<(), sqlx::Error> {
    let until = (Utc::now() + Duration::days(days)).to_rfc3339();
    sqlx::query("UPDATE users SET vip_until = ? WHERE user_id = ?")
        .bind(until)
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn add_coins(pool: &SqlitePool, user_id: i64, coins: i64, xp: i64) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE users SET score = score + ?, xp = xp + ? WHERE user_id = ?")
        .bind(coins)
        .bind(xp)
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn complete_task(pool: &SqlitePool, user_id: i64) -> Result<UserProfile, sqlx::Error> {
    sqlx::query("UPDATE users SET score = score + 15, xp = xp + 25, completed = completed + 1 WHERE user_id = ?")
        .bind(user_id)
        .execute(pool)
        .await?;
    get_profile(pool, user_id).await
}

pub async fn claim_daily_bonus(pool: &SqlitePool, user_id: i64) -> Result<(bool, i64, UserProfile), sqlx::Error> {
    let today = Utc::now().format("%Y-%m-%d").to_string();
    let prof = get_profile(pool, user_id).await?;
    if !prof.daily_ready {
        return Ok((false, 0, prof));
    }
    let reward = 50 + (prof.streak.min(7) * 10);
    sqlx::query(
        "UPDATE users SET score = score + ?, streak = streak + 1, last_bonus_date = ? WHERE user_id = ?",
    )
    .bind(reward)
    .bind(&today)
    .bind(user_id)
    .execute(pool)
    .await?;
    let updated = get_profile(pool, user_id).await?;
    Ok((true, reward, updated))
}

pub async fn get_league(pool: &SqlitePool) -> Result<Vec<LeagueEntry>, sqlx::Error> {
    let rows = sqlx::query(
        "SELECT user_id, name, score, xp, vip_until FROM users ORDER BY score DESC LIMIT 15",
    )
    .fetch_all(pool)
    .await?;

    let now = Utc::now();
    let entries = rows
        .into_iter()
        .enumerate()
        .map(|(idx, r)| {
            let xp: i64 = r.get("xp");
            let vip_until: Option<String> = r.get("vip_until");
            let vip = vip_until
                .as_deref()
                .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                .map(|dt| dt.with_timezone(&Utc) > now)
                .unwrap_or(false);
            LeagueEntry {
                rank: idx + 1,
                user_id: r.get("user_id"),
                name: r.get("name"),
                score: r.get("score"),
                level: (xp / 100) + 1,
                vip,
            }
        })
        .collect();
    Ok(entries)
}
