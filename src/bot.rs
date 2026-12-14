use crate::{db, state::AppState};
use std::sync::Arc;
use teloxide::{
    prelude::*,
    types::{InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo},
};
use tracing::{error, info};

pub async fn run_bot(state: Arc<AppState>) {
    if state.config.bot_token.is_empty() {
        info!("BOT_TOKEN is empty — running HTTP/WebSocket server in standalone Mini App mode");
        return;
    }

    let bot = Bot::new(state.config.bot_token.clone());
    info!("Starting SPARK 18+ Telegram Bot (Teloxide)");

    let handler = dptree::entry()
        .branch(Update::filter_message().endpoint(handle_message))
        .branch(Update::filter_pre_checkout_query().endpoint(handle_pre_checkout));

    Dispatcher::builder(bot, handler)
        .dependencies(dptree::deps![state])
        .enable_ctrlc_handler()
        .build()
        .dispatch()
        .await;
}

async fn handle_pre_checkout(
    bot: Bot,
    q: PreCheckoutQuery,
) -> ResponseResult<()> {
    bot.answer_pre_checkout_query(q.id, true).await?;
    Ok(())
}

async fn handle_message(
    bot: Bot,
    msg: Message,
    state: Arc<AppState>,
) -> ResponseResult<()> {
    let user_id = msg.from.as_ref().map(|u| u.id.0 as i64).unwrap_or(0);
    let user_name = msg
        .from
        .as_ref()
        .map(|u| u.first_name.clone())
        .unwrap_or_else(|| "Игрок".into());

    // Handle Telegram Stars SuccessfulPayment
    if let Some(payment) = msg.successful_payment() {
        let parts: Vec<&str> = payment.invoice_payload.split(':').collect();
        let plan = parts.first().copied().unwrap_or("");
        match plan {
            "day" => {
                let _ = db::grant_vip(&state.db, user_id, 1).await;
            }
            "month" => {
                let _ = db::grant_vip(&state.db, user_id, 30).await;
            }
            "halfyear" => {
                let _ = db::grant_vip(&state.db, user_id, 180).await;
            }
            "year" => {
                let _ = db::grant_vip(&state.db, user_id, 365).await;
            }
            "coins_500" => {
                let _ = db::add_coins(&state.db, user_id, 500, 50).await;
            }
            "coins_1500" => {
                let _ = db::add_coins(&state.db, user_id, 1500, 100).await;
            }
            "coins_5000" => {
                let _ = db::add_coins(&state.db, user_id, 5000, 250).await;
            }
            "coins_12000" => {
                let _ = db::add_coins(&state.db, user_id, 12000, 500).await;
            }
            _ => {}
        }
        let _ = sqlx::query(
            "INSERT INTO star_payments (user_id, plan, amount_stars, charge_id) VALUES (?, ?, ?, ?)",
        )
        .bind(user_id)
        .bind(plan)
        .bind(payment.total_amount as i64)
        .bind(&payment.telegram_payment_charge_id)
        .execute(&state.db)
        .await;

        bot.send_message(msg.chat.id, "⚡ Оплата прошла! Награда уже активирована в SPARK 18+.")
            .await?;
        return Ok(());
    }

    let text = msg.text().unwrap_or("");
    if text.starts_with("/start") {
        let arg = text.split_whitespace().nth(1).unwrap_or("");
        let ref_by = arg
            .strip_prefix("ref_")
            .and_then(|id| id.parse::<i64>().ok());

        if let Err(e) = db::ensure_user(&state.db, user_id, &user_name, ref_by).await {
            error!("Failed to ensure user {}: {}", user_id, e);
        }

        let launch_url = if let Some(code) = arg.strip_prefix("room_") {
            format!("{}?room={}", state.config.webapp_url, code)
        } else if let Some(code) = arg.strip_prefix("compat_") {
            format!("{}?compat={}", state.config.webapp_url, code)
        } else {
            state.config.webapp_url.clone()
        };

        if let Ok(url) = reqwest::Url::parse(&launch_url) {
            let kb = InlineKeyboardMarkup::new(vec![vec![InlineKeyboardButton::web_app(
                "⚡ ОТКРЫТЬ SPARK 18+",
                WebAppInfo { url },
            )]]);

            bot.send_message(
                msg.chat.id,
                "⚡ SPARK 18+ — Правда или Действие, Арена 1v1 (Крестики ∞, Мины, К·Н·Б, Рефлекс) и 15 колод.\n\nЖми кнопку ниже, чтобы ворваться в игру:",
            )
            .reply_markup(kb)
            .await?;
        }
    } else if text.starts_with("/top") {
        let league = db::get_league(&state.db).await.unwrap_or_default();
        let mut out = String::from("🏆 Лига Топ-15 SPARK:\n\n");
        for e in league.iter().take(10) {
            out.push_str(&format!("{}. {} — {} 🪙 (Ур. {})\n", e.rank, e.name, e.score, e.level));
        }
        bot.send_message(msg.chat.id, out).await?;
    } else if text.starts_with("/bonus") {
        if let Ok((claimed, reward, _)) = db::claim_daily_bonus(&state.db, user_id).await {
            let reply = if claimed {
                format!("🎁 Ежедневный бонус получен: +{} SCoins!", reward)
            } else {
                "⏳ Сегодняшний бонус уже получен — возвращайся завтра!".into()
            };
            bot.send_message(msg.chat.id, reply).await?;
        }
    } else if text.starts_with("/online") {
        bot.send_message(
            msg.chat.id,
            format!("🟢 Сейчас в сети SPARK 18+: {} игроков", state.online_display_count()),
        )
        .await?;
    }

    Ok(())
}
