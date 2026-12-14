use crate::{
    db,
    state::{generate_mines, AppState, MatchTicket, RoomPlayer, WsEvent},
};
use axum::{
    extract::{Query, State},
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use chrono::Utc;
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::Row;
use std::sync::Arc;

pub fn api_router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/api/categories", get(get_categories))
        .route("/api/stats", get(get_stats))
        .route("/api/profile", get(get_profile))
        .route("/api/task", get(get_task))
        .route("/api/twist", get(get_twist))
        .route("/api/complete", post(post_complete))
        .route("/api/bonus", post(post_bonus))
        .route("/api/wheel", post(post_wheel))
        .route("/api/invoice", post(post_invoice))
        .route("/api/confessions", get(get_confessions).post(post_confession))
        .route("/api/confessions/react", post(post_confession_react))
        .route("/api/custom", get(get_custom).post(post_custom))
        .route("/api/custom/delete", post(post_custom_delete))
        .route("/api/compat", get(get_compat).post(post_compat))
        .route("/api/league", get(get_league))
        .route("/api/desire/cards", get(get_desire_cards))
        .route("/api/room/create", post(post_room_create))
        .route("/api/room/join", post(post_room_join))
        .route("/api/room/state", get(get_room_state))
        .route("/api/room/action", post(post_room_action))
        .route("/api/trap", post(post_trap))
        .route("/api/match/join", post(post_match_join))
        .route("/api/match/status", get(get_match_status))
        .route("/api/match/leave", post(post_match_leave))
        .route("/api/analytics", post(post_analytics))
}

#[derive(Deserialize)]
struct UserQuery {
    user_id: Option<i64>,
    name: Option<String>,
    ref_by: Option<i64>,
}

async fn get_categories(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    Json(json!({
        "categories": state.catalog.summaries(),
        "total_decks": state.catalog.decks.len(),
    }))
}

async fn get_stats(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let total_users: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM users")
        .fetch_one(&state.db)
        .await
        .unwrap_or(0);
    Json(json!({
        "online": state.online_display_count(),
        "total_players": 34200 + total_users,
        "active_rooms": state.rooms.len(),
    }))
}

async fn get_profile(
    State(state): State<Arc<AppState>>,
    Query(q): Query<UserQuery>,
) -> impl IntoResponse {
    let uid = q.user_id.unwrap_or(1001);
    let name = q.name.as_deref().unwrap_or("Игрок");
    match db::ensure_user(&state.db, uid, name, q.ref_by).await {
        Ok(prof) => (StatusCode::OK, Json(json!({ "ok": true, "profile": prof }))),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e.to_string() })),
        ),
    }
}

#[derive(Deserialize)]
struct TaskQuery {
    user_id: Option<i64>,
    deck: Option<String>,
    kind: Option<String>,
    heat: Option<String>,
    only_custom: Option<bool>,
}

async fn get_task(
    State(state): State<Arc<AppState>>,
    Query(q): Query<TaskQuery>,
) -> impl IntoResponse {
    let uid = q.user_id.unwrap_or(1001);
    let is_vip = db::get_profile(&state.db, uid)
        .await
        .map(|p| p.vip)
        .unwrap_or(false);

    let kind = q.kind.as_deref().unwrap_or("truth");
    let deck = q.deck.as_deref().unwrap_or("mix");
    let heat = q.heat.as_deref().unwrap_or("medium");

    if q.only_custom.unwrap_or(false) {
        if let Ok(row) = sqlx::query(
            "SELECT kind, text FROM custom_tasks WHERE (user_id = ? OR is_public = 1) ORDER BY RANDOM() LIMIT 1",
        )
        .bind(uid)
        .fetch_one(&state.db)
        .await
        {
            return Json(json!({
                "ok": true,
                "deck_title": "Свои карты",
                "kind": row.get::<String, _>("kind"),
                "text": row.get::<String, _>("text"),
                "twist": state.catalog.random_twist(),
            }));
        }
    }

    match state.catalog.pick_task(deck, kind, heat, is_vip) {
        Some((deck_title, real_kind, text)) => Json(json!({
            "ok": true,
            "deck_title": deck_title,
            "kind": real_kind,
            "text": text,
            "twist": state.catalog.random_twist(),
        })),
        None => Json(json!({ "ok": false, "error": "Нет доступных заданий" })),
    }
}

async fn get_twist(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    Json(json!({ "twist": state.catalog.random_twist() }))
}

#[derive(Deserialize)]
struct UserActionBody {
    user_id: i64,
    #[serde(default)]
    name: String,
}

async fn post_complete(
    State(state): State<Arc<AppState>>,
    Json(body): Json<UserActionBody>,
) -> impl IntoResponse {
    let _ = db::ensure_user(&state.db, body.user_id, &body.name, None).await;
    match db::complete_task(&state.db, body.user_id).await {
        Ok(prof) => Json(json!({ "ok": true, "reward": 15, "profile": prof })),
        Err(e) => Json(json!({ "ok": false, "error": e.to_string() })),
    }
}

async fn post_bonus(
    State(state): State<Arc<AppState>>,
    Json(body): Json<UserActionBody>,
) -> impl IntoResponse {
    let _ = db::ensure_user(&state.db, body.user_id, &body.name, None).await;
    match db::claim_daily_bonus(&state.db, body.user_id).await {
        Ok((claimed, reward, prof)) => Json(json!({
            "ok": claimed,
            "reward": reward,
            "profile": prof,
        })),
        Err(e) => Json(json!({ "ok": false, "error": e.to_string() })),
    }
}

#[derive(Deserialize)]
struct WheelBody {
    user_id: i64,
    #[serde(default)]
    name: String,
    #[serde(default)]
    extra_paid: bool,
}

async fn post_wheel(
    State(state): State<Arc<AppState>>,
    Json(body): Json<WheelBody>,
) -> impl IntoResponse {
    let _ = db::ensure_user(&state.db, body.user_id, &body.name, None).await;
    let prof = match db::get_profile(&state.db, body.user_id).await {
        Ok(p) => p,
        Err(e) => return Json(json!({ "ok": false, "error": e.to_string() })),
    };

    if !body.extra_paid && !prof.wheel_free_ready {
        return Json(json!({
            "ok": false,
            "error": "Бесплатный спин уже использован сегодня",
            "profile": prof,
        }));
    }

    let prizes: [i64; 8] = [25, 50, 75, 100, 150, 200, 250, 40];
    let idx = rand::thread_rng().gen_range(0..prizes.len());
    let prize = prizes[idx];
    let today = Utc::now().format("%Y-%m-%d").to_string();

    if !body.extra_paid {
        let _ = sqlx::query("UPDATE users SET last_wheel_date = ? WHERE user_id = ?")
            .bind(&today)
            .bind(body.user_id)
            .execute(&state.db)
            .await;
    }
    let _ = db::add_coins(&state.db, body.user_id, prize, 15).await;
    let updated = db::get_profile(&state.db, body.user_id).await.ok();

    Json(json!({
        "ok": true,
        "sector_index": idx,
        "prize": prize,
        "profile": updated,
    }))
}

#[derive(Deserialize)]
struct InvoiceBody {
    plan: String,
    user_id: i64,
}

async fn post_invoice(
    State(state): State<Arc<AppState>>,
    Json(body): Json<InvoiceBody>,
) -> impl IntoResponse {
    let (title, desc, amount): (&str, &str, i64) = match body.plan.as_str() {
        "day" => ("VIP 18+ · На вечер", "24 часа доступа ко всем 18+ колодам", 25),
        "month" => ("VIP 18+ · Месяц", "30 дней всех колод + без рекламы", 188),
        "halfyear" => ("VIP 18+ · 6 месяцев", "180 дней VIP 18+ доступа", 999),
        "year" => ("VIP 18+ · Год", "365 дней максимума SPARK 18+", 1499),
        "coins_500" => ("500 SCoins", "Пополнение баланса SPARK", 10),
        "coins_1500" => ("1 500 SCoins", "Пополнение баланса SPARK", 30),
        "coins_5000" => ("5 000 SCoins", "Пополнение баланса SPARK", 100),
        "coins_12000" => ("12 000 SCoins", "Пополнение баланса SPARK", 240),
        "bailout" => ("Откуп от задания", "Пропустить карту без штрафа", 15),
        "mirror" => ("Зеркало", "Вернуть задание сопернику", 25),
        "trap" => ("Секретная ловушка", "Подкинуть своё задание в раунд", 19),
        "wheel_extra" => ("Доп. спин Фортуны", "Ещё один запуск Колеса Фортуны", 9),
        _ => return Json(json!({ "ok": false, "error": "Неизвестный тариф" })),
    };

    if state.config.bot_token.is_empty() {
        // Preview / local browser mode fallback
        return Json(json!({
            "ok": true,
            "demo": true,
            "plan": body.plan,
            "amount": amount,
            "message": format!("Демо-режим: {} ({}⭐)", title, amount),
        }));
    }

    let api_url = format!(
        "https://api.telegram.org/bot{}/createInvoiceLink",
        state.config.bot_token
    );
    let payload = json!({
        "title": title,
        "description": desc,
        "payload": format!("{}:{}", body.plan, body.user_id),
        "currency": "XTR",
        "prices": [{ "label": title, "amount": amount }],
    });

    match state.http.post(&api_url).json(&payload).send().await {
        Ok(resp) => {
            let val: Value = resp.json().await.unwrap_or_default();
            if val["ok"].as_bool() == Some(true) {
                Json(json!({ "ok": true, "invoice_url": val["result"] }))
            } else {
                Json(json!({ "ok": false, "error": val["description"] }))
            }
        }
        Err(e) => Json(json!({ "ok": false, "error": e.to_string() })),
    }
}

async fn get_confessions(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let rows = sqlx::query(
        "SELECT id, tag, text, likes, fires, created_at FROM confessions ORDER BY id DESC LIMIT 40",
    )
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let items: Vec<db::Confession> = rows
        .into_iter()
        .map(|r| db::Confession {
            id: r.get("id"),
            tag: r.get("tag"),
            text: r.get("text"),
            likes: r.get("likes"),
            fires: r.get("fires"),
            created_at: r.get("created_at"),
        })
        .collect();
    Json(json!({ "items": items }))
}

#[derive(Deserialize)]
struct NewConfession {
    user_id: i64,
    #[serde(default)]
    tag: String,
    text: String,
}

async fn post_confession(
    State(state): State<Arc<AppState>>,
    Json(body): Json<NewConfession>,
) -> impl IntoResponse {
    let clean = body.text.trim();
    if clean.len() < 4 {
        return Json(json!({ "ok": false, "error": "Слишком короткое признание" }));
    }
    let tag = if body.tag.is_empty() {
        "Секреты"
    } else {
        body.tag.as_str()
    };
    let _ = sqlx::query("INSERT INTO confessions (user_id, tag, text) VALUES (?, ?, ?)")
        .bind(body.user_id)
        .bind(tag)
        .bind(clean)
        .execute(&state.db)
        .await;
    let _ = db::add_coins(&state.db, body.user_id, 5, 10).await;
    Json(json!({ "ok": true, "reward": 5 }))
}

#[derive(Deserialize)]
struct ReactBody {
    id: i64,
    reaction: String,
}

async fn post_confession_react(
    State(state): State<Arc<AppState>>,
    Json(body): Json<ReactBody>,
) -> impl IntoResponse {
    let col = if body.reaction == "fire" {
        "fires"
    } else {
        "likes"
    };
    let sql = format!("UPDATE confessions SET {col} = {col} + 1 WHERE id = ?");
    let _ = sqlx::query(&sql).bind(body.id).execute(&state.db).await;
    Json(json!({ "ok": true }))
}

async fn get_custom(
    State(state): State<Arc<AppState>>,
    Query(q): Query<UserQuery>,
) -> impl IntoResponse {
    let uid = q.user_id.unwrap_or(1001);
    let rows = sqlx::query(
        "SELECT id, user_id, kind, text, is_public FROM custom_tasks WHERE user_id = ? ORDER BY id DESC LIMIT 50",
    )
    .bind(uid)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();
    let items: Vec<db::CustomCard> = rows
        .into_iter()
        .map(|r| db::CustomCard {
            id: r.get("id"),
            user_id: r.get("user_id"),
            kind: r.get("kind"),
            text: r.get("text"),
            is_public: r.get::<i64, _>("is_public") != 0,
        })
        .collect();
    Json(json!({ "items": items }))
}

#[derive(Deserialize)]
struct NewCustomCard {
    user_id: i64,
    kind: String,
    text: String,
    #[serde(default)]
    is_public: bool,
}

async fn post_custom(
    State(state): State<Arc<AppState>>,
    Json(body): Json<NewCustomCard>,
) -> impl IntoResponse {
    let clean = body.text.trim();
    if clean.len() < 4 {
        return Json(json!({ "ok": false, "error": "Введите текст карты" }));
    }
    let _ = sqlx::query(
        "INSERT INTO custom_tasks (user_id, kind, text, is_public) VALUES (?, ?, ?, ?)",
    )
    .bind(body.user_id)
    .bind(if body.kind == "dare" { "dare" } else { "truth" })
    .bind(clean)
    .bind(if body.is_public { 1 } else { 0 })
    .execute(&state.db)
    .await;
    Json(json!({ "ok": true }))
}

#[derive(Deserialize)]
struct DeleteCustomBody {
    user_id: i64,
    id: i64,
}

async fn post_custom_delete(
    State(state): State<Arc<AppState>>,
    Json(body): Json<DeleteCustomBody>,
) -> impl IntoResponse {
    let _ = sqlx::query("DELETE FROM custom_tasks WHERE id = ? AND user_id = ?")
        .bind(body.id)
        .bind(body.user_id)
        .execute(&state.db)
        .await;
    Json(json!({ "ok": true }))
}

#[derive(Deserialize)]
struct CompatQuery {
    code: Option<String>,
}

async fn get_compat(
    State(state): State<Arc<AppState>>,
    Query(q): Query<CompatQuery>,
) -> impl IntoResponse {
    let questions = vec![
        "Идеальный вечер пятницы: громкая вечеринка или приватное свидание вдвоём?",
        "Кто делает первый шаг в смелых идеях?",
        "Секрет на двоих: честная правда сразу или интрига?",
        "Спонтанная ночная поездка без плана — да или нет?",
        "Насколько вы готовы к экспериментам в колоде 18+?",
    ];
    if let Some(code) = q.code {
        if let Ok(row) = sqlx::query(
            "SELECT code, name1, answers1, name2, match_pct FROM compat_sessions WHERE code = ?",
        )
        .bind(&code)
        .fetch_one(&state.db)
        .await
        {
            return Json(json!({
                "questions": questions,
                "session": {
                    "code": row.get::<String, _>("code"),
                    "name1": row.get::<String, _>("name1"),
                    "name2": row.get::<Option<String>, _>("name2"),
                    "match_pct": row.get::<Option<i64>, _>("match_pct"),
                }
            }));
        }
    }
    Json(json!({ "questions": questions }))
}

#[derive(Deserialize)]
struct CompatBody {
    user_id: i64,
    name1: String,
    answers1: Vec<i32>,
    #[serde(default)]
    answers2: Vec<i32>,
}

async fn post_compat(
    State(state): State<Arc<AppState>>,
    Json(body): Json<CompatBody>,
) -> impl IntoResponse {
    let code = format!("C{:04X}", rand::random::<u16>());
    let pct = if !body.answers2.is_empty() {
        let len = body.answers1.len().min(body.answers2.len()).max(1);
        let same = body
            .answers1
            .iter()
            .zip(body.answers2.iter())
            .filter(|(a, b)| a == b)
            .count();
        (58 + (same * 42 / len)) as i64
    } else {
        rand::thread_rng().gen_range(76..=98)
    };

    let a1_json = serde_json::to_string(&body.answers1).unwrap_or_default();
    let _ = sqlx::query(
        "INSERT INTO compat_sessions (code, creator_id, name1, answers1, match_pct) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(&code)
    .bind(body.user_id)
    .bind(&body.name1)
    .bind(a1_json)
    .bind(pct)
    .execute(&state.db)
    .await;

    Json(json!({ "ok": true, "code": code, "match_pct": pct }))
}

async fn get_league(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let entries = db::get_league(&state.db).await.unwrap_or_default();
    Json(json!({ "items": entries }))
}

async fn get_desire_cards(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    Json(json!({ "cards": state.catalog.desire_cards }))
}

#[derive(Deserialize)]
struct RoomCreateBody {
    user_id: i64,
    name: String,
    #[serde(default = "default_heat")]
    heat: String,
    #[serde(default = "default_deck")]
    deck: String,
}

fn default_heat() -> String {
    "medium".into()
}
fn default_deck() -> String {
    "mix".into()
}

async fn post_room_create(
    State(state): State<Arc<AppState>>,
    Json(body): Json<RoomCreateBody>,
) -> impl IntoResponse {
    let snap = state.create_room(body.user_id, body.name, body.heat, body.deck);
    Json(json!({ "ok": true, "room": snap }))
}

#[derive(Deserialize)]
struct RoomJoinBody {
    code: String,
    user_id: i64,
    name: String,
}

async fn post_room_join(
    State(state): State<Arc<AppState>>,
    Json(body): Json<RoomJoinBody>,
) -> impl IntoResponse {
    let code = body.code.trim().to_uppercase();
    if let Some(room) = state.rooms.get(&code) {
        let mut snap = room.snapshot.lock().await;
        if !snap.players.iter().any(|p| p.user_id == body.user_id) {
            snap.players.push(RoomPlayer {
                user_id: body.user_id,
                name: body.name,
                score: 0,
                is_bot: false,
            });
        }
        let cloned = snap.clone();
        drop(snap);
        let _ = room.tx.send(WsEvent::RoomUpdate {
            room: cloned.clone(),
        });
        Json(json!({ "ok": true, "room": cloned }))
    } else {
        Json(json!({ "ok": false, "error": "Комната не найдена" }))
    }
}

#[derive(Deserialize)]
struct RoomStateQuery {
    code: String,
}

async fn get_room_state(
    State(state): State<Arc<AppState>>,
    Query(q): Query<RoomStateQuery>,
) -> impl IntoResponse {
    let code = q.code.trim().to_uppercase();
    if let Some(room) = state.rooms.get(&code) {
        let snap = room.snapshot.lock().await.clone();
        Json(json!({ "ok": true, "room": snap }))
    } else {
        Json(json!({ "ok": false, "error": "Комната не найдена" }))
    }
}

#[derive(Deserialize)]
struct RoomActionBody {
    code: String,
    action: String,
    #[serde(default)]
    game: String,
}

async fn post_room_action(
    State(state): State<Arc<AppState>>,
    Json(body): Json<RoomActionBody>,
) -> impl IntoResponse {
    let code = body.code.trim().to_uppercase();
    if let Some(room) = state.rooms.get(&code) {
        let mut snap = room.snapshot.lock().await;
        match body.action.as_str() {
            "add_bot" => {
                if snap.players.len() < 2 {
                    snap.players.push(RoomPlayer {
                        user_id: -1,
                        name: "SPARK Бот ⚡".into(),
                        score: 0,
                        is_bot: true,
                    });
                }
            }
            "reset" => {
                snap.ttt_board = Default::default();
                snap.ttt_history_x.clear();
                snap.ttt_history_o.clear();
                snap.mines_revealed.clear();
                snap.mines_bombs = generate_mines();
                snap.rps_choices.clear();
                snap.winner = None;
            }
            "switch_game" => {
                snap.game = body.game;
                snap.winner = None;
            }
            _ => {}
        }
        let cloned = snap.clone();
        drop(snap);
        let _ = room.tx.send(WsEvent::RoomUpdate {
            room: cloned.clone(),
        });
        Json(json!({ "ok": true, "room": cloned }))
    } else {
        Json(json!({ "ok": false, "error": "Комната не найдена" }))
    }
}

#[derive(Deserialize)]
struct TrapBody {
    code: Option<String>,
    text: String,
}

async fn post_trap(
    State(state): State<Arc<AppState>>,
    Json(body): Json<TrapBody>,
) -> impl IntoResponse {
    if let Some(code) = body.code {
        if let Some(room) = state.rooms.get(&code.to_uppercase()) {
            let mut snap = room.snapshot.lock().await;
            snap.trap_text = Some(body.text);
            let cloned = snap.clone();
            drop(snap);
            let _ = room.tx.send(WsEvent::RoomUpdate { room: cloned });
        }
    }
    Json(json!({ "ok": true }))
}

#[derive(Deserialize)]
struct MatchJoinBody {
    user_id: i64,
    name: String,
    #[serde(default = "default_heat")]
    heat: String,
    #[serde(default = "default_deck")]
    deck: String,
}

async fn post_match_join(
    State(state): State<Arc<AppState>>,
    Json(body): Json<MatchJoinBody>,
) -> impl IntoResponse {
    let mut q = state.match_queue.lock().await;
    q.retain(|t| t.user_id != body.user_id);

    // Try matching with a waiting opponent
    if let Some(pos) = q.iter().position(|t| t.matched_code.is_none()) {
        let mut opp = q.remove(pos);
        let snap = state.create_room(opp.user_id, opp.name.clone(), body.heat.clone(), body.deck.clone());
        let code = snap.code.clone();
        if let Some(room) = state.rooms.get(&code) {
            let mut lock = room.snapshot.lock().await;
            lock.players.push(RoomPlayer {
                user_id: body.user_id,
                name: body.name.clone(),
                score: 0,
                is_bot: false,
            });
        }
        opp.matched_code = Some(code.clone());
        opp.opponent_name = Some(body.name.clone());
        q.push(opp.clone());

        return Json(json!({
            "ok": true,
            "matched": true,
            "code": code,
            "opponent": opp.name,
        }));
    }

    q.push(MatchTicket {
        user_id: body.user_id,
        name: body.name,
        heat: body.heat,
        deck: body.deck,
        matched_code: None,
        opponent_name: None,
    });

    Json(json!({
        "ok": true,
        "matched": false,
        "queue_size": q.len(),
    }))
}

async fn get_match_status(
    State(state): State<Arc<AppState>>,
    Query(q_user): Query<UserQuery>,
) -> impl IntoResponse {
    let uid = q_user.user_id.unwrap_or(0);
    let mut q = state.match_queue.lock().await;
    if let Some(pos) = q.iter().position(|t| t.user_id == uid) {
        if let Some(code) = q[pos].matched_code.clone() {
            let opp = q[pos].opponent_name.clone().unwrap_or_else(|| "Соперник".into());
            q.remove(pos);
            return Json(json!({ "ok": true, "matched": true, "code": code, "opponent": opp }));
        }
        return Json(json!({ "ok": true, "matched": false, "searching": true }));
    }
    Json(json!({ "ok": true, "matched": false, "searching": false }))
}

async fn post_match_leave(
    State(state): State<Arc<AppState>>,
    Json(body): Json<UserActionBody>,
) -> impl IntoResponse {
    let mut q = state.match_queue.lock().await;
    q.retain(|t| t.user_id != body.user_id);
    Json(json!({ "ok": true }))
}

#[derive(Deserialize)]
struct AnalyticsBody {
    user_id: i64,
    event: String,
    #[serde(default)]
    meta: String,
}

async fn post_analytics(
    State(state): State<Arc<AppState>>,
    Json(body): Json<AnalyticsBody>,
) -> impl IntoResponse {
    let _ = sqlx::query("INSERT INTO analytics_events (user_id, event, meta) VALUES (?, ?, ?)")
        .bind(body.user_id)
        .bind(&body.event)
        .bind(&body.meta)
        .execute(&state.db)
        .await;
    Json(json!({ "ok": true }))
}
