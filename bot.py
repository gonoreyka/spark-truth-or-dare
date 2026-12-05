import asyncio
import logging
import os
import random
from html import escape

from aiogram import Bot, Dispatcher, F, Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import (
    BotCommand,
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    LabeledPrice,
    MenuButtonWebApp,
    Message,
    PreCheckoutQuery,
    ReplyKeyboardMarkup,
    WebAppInfo,
)
from dotenv import load_dotenv

import db
from tasks import CATEGORIES
from tasks_en import EN_CATEGORIES

load_dotenv()
BOT_TOKEN = os.getenv("BOT_TOKEN", "")
MOD_CHAT_ID = os.getenv("MOD_CHAT_ID", "-1005987835641").strip()

GROUP_CHAT_ID = -1005683839601
GROUP_INVITE_URL = "https://t.me/+BOFcZVv8szhkYmVk"
NEWS_CHANNEL_URL = "https://t.me/+iz0jBxU7rBE5ZmZk"

logging.basicConfig(level=logging.INFO)
router = Router()

PENALTY_SPARKS = 5
PUNISHMENTS = [
    "📸 Селфи со смешной рожицей в чат / Funny selfie",
    "🎤 Спеть припев в голосовом / Sing chorus in voice",
    "📱 Скриншот последних 5 фото / Last 5 gallery photos",
    "💬 Комплимент каждому игроку / Compliment everyone",
]

EN_CAT_TITLES = {
    "classic": "Classic",
    "party": "Party",
    "confessions": "Confessions",
    "romantic": "Romantic",
    "philosophical": "Philosophy",
    "funny": "Funny",
    "voice_tasks": "Voice & Video Circles",
    "extreme": "Extreme",
    "hardcore": "Hardcore",
    "intimate_18": "Intimate 18+",
}


class CustomTaskForm(StatesGroup):
    choosing_scope = State()
    choosing_kind = State()
    entering_text = State()


class MatchCustomForm(StatesGroup):
    entering_prompt = State()


class AdminGiveVipForm(StatesGroup):
    entering_user = State()


class OfflineSetupForm(StatesGroup):
    entering_players = State()


class AdminAdForm(StatesGroup):
    entering_ad = State()


class SupportForm(StatesGroup):
    entering_feedback = State()


class AdminSponsorForm(StatesGroup):
    entering_sponsor = State()


def get_title(completed: int, is_vip: bool, custom_title: str | None, lang: str) -> str:
    if custom_title:
        return custom_title
    if lang == "en":
        if is_vip and completed >= 20:
            return "👑 Legend 18+"
        if completed >= 30:
            return "🔥 Party King"
        if completed >= 15:
            return "🎭 Master of Truth"
        if completed >= 5:
            return "⚡ Bold Player"
        return "🐣 Rookie"
    if is_vip and completed >= 20:
        return "👑 Легенда 18+"
    if completed >= 30:
        return "🔥 Король вечеринки"
    if completed >= 15:
        return "🎭 Мастер правды"
    if completed >= 5:
        return "⚡ Смелый игрок"
    return "🐣 Новичок"


def lang_of(user_id: int) -> str:
    return db.get_user_lang(user_id) or "ru"


def reply_menu(lang: str = "ru") -> ReplyKeyboardMarkup:
    if lang == "en":
        kb = [
            [KeyboardButton(text="🎮 Start Game"), KeyboardButton(text="🌐 Find Match")],
            [KeyboardButton(text="🛒 Spark Store"), KeyboardButton(text="👤 Profile")],
        ]
        ph = "Tap Start Game or Profile..."
    else:
        kb = [
            [KeyboardButton(text="🎮 Начать игру"), KeyboardButton(text="🌐 Найти пару")],
            [KeyboardButton(text="🛒 Spark Store"), KeyboardButton(text="👤 Профиль")],
        ]
        ph = "Нажмите «Начать игру» или «Профиль»..."
    return ReplyKeyboardMarkup(keyboard=kb, resize_keyboard=True, input_field_placeholder=ph)


def lang_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🇷🇺 Русский", callback_data="lang:ru"),
                InlineKeyboardButton(text="🇬🇧 English", callback_data="lang:en"),
            ]
        ]
    )


def age_gate_keyboard(lang: str) -> InlineKeyboardMarkup:
    if lang == "en":
        return InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="✅ Yes, I am 18+", callback_data="age:confirm"),
                    InlineKeyboardButton(text="❌ Under 18", callback_data="age:deny"),
                ]
            ]
        )
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ Да, мне есть 18 лет", callback_data="age:confirm"),
                InlineKeyboardButton(text="❌ Мне нет 18", callback_data="age:deny"),
            ]
        ]
    )


def get_webapp_url() -> str:
    url = os.getenv("WEBAPP_URL", "").strip() or os.getenv("WEBHOOK_URL", "").strip()
    if not url and os.getenv("RAILWAY_PUBLIC_DOMAIN"):
        url = f"https://{os.getenv('RAILWAY_PUBLIC_DOMAIN').strip()}"
    if not url:
        url = "https://worker-production-60453201.up.railway.app"
    return url.rstrip("/")


def main_inline_keyboard(is_group: bool = False, lang: str = "ru") -> InlineKeyboardMarkup:
    if is_group:
        if lang == "en":
            return InlineKeyboardMarkup(inline_keyboard=[
                [InlineKeyboardButton(text="🎯 Truth", callback_data="pick:truth"), InlineKeyboardButton(text="🔥 Dare", callback_data="pick:dare")],
                [InlineKeyboardButton(text="✅ Ready Check", callback_data="grp:ready_prompt"), InlineKeyboardButton(text="🎲 Random Ready", callback_data="grp:random")],
                [InlineKeyboardButton(text="📂 Categories", callback_data="menu:categories"), InlineKeyboardButton(text="⚔️ Duel", callback_data="duel:start")],
                [InlineKeyboardButton(text="🏆 Chat Leaders", callback_data="menu:chat_leaders"), InlineKeyboardButton(text="🏁 Game Target", callback_data="game:menu")],
            ])
        return InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="🎯 Правда", callback_data="pick:truth"), InlineKeyboardButton(text="🔥 Действие", callback_data="pick:dare")],
            [InlineKeyboardButton(text="✅ Кто играет?", callback_data="grp:ready_prompt"), InlineKeyboardButton(text="🎲 Случайный игрок", callback_data="grp:random")],
            [InlineKeyboardButton(text="📂 Категории", callback_data="menu:categories"), InlineKeyboardButton(text="⚔️ Дуэль", callback_data="duel:start")],
            [InlineKeyboardButton(text="🏆 Лидеры чата", callback_data="menu:chat_leaders"), InlineKeyboardButton(text="🏁 Цель игры", callback_data="game:menu")],
        ])

    webapp_url = get_webapp_url()
    if lang == "en":
        rows = [
            [InlineKeyboardButton(text="📱 Offline Game (In Person)", callback_data="offline:start")],
            [InlineKeyboardButton(text="🌐 Online Mode", callback_data="menu:online")],
            [InlineKeyboardButton(text="📂 Categories", callback_data="menu:categories"), InlineKeyboardButton(text="🎁 Daily Bonus", callback_data="menu:bonus")],
        ]
        if webapp_url:
            rows.insert(0, [InlineKeyboardButton(text="🔥 Open Mini App", web_app=WebAppInfo(url=webapp_url))])
        return InlineKeyboardMarkup(inline_keyboard=rows)
    rows = [
        [InlineKeyboardButton(text="📱 Оффлайн-игра (вживую)", callback_data="offline:start")],
        [InlineKeyboardButton(text="🌐 Онлайн-режим", callback_data="menu:online")],
        [InlineKeyboardButton(text="📂 Категории", callback_data="menu:categories"), InlineKeyboardButton(text="🎁 Бонус дня", callback_data="menu:bonus")],
    ]
    if webapp_url:
        rows.insert(0, [InlineKeyboardButton(text="🔥 Открыть Mini App", web_app=WebAppInfo(url=webapp_url))])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def categories_keyboard(user_id: int, chat_id: int, lang: str = "ru", offline: bool = False) -> InlineKeyboardMarkup:
    prefix = "offcat:" if offline else "cat:"
    selected = db.get_selected_categories(user_id)
    vip_active = db.is_vip(user_id)
    rows = []
    for key, cat in CATEGORIES.items():
        locked = cat["vip"] and not vip_active
        mark = "🔒" if locked else ("✅" if key in selected else "⬜")
        vip_tag = " [VIP]" if cat["vip"] else ""
        title = EN_CAT_TITLES.get(key, cat["title"]) if lang == "en" else cat["title"]
        rows.append([InlineKeyboardButton(text=f"{mark} {cat['emoji']} {title}{vip_tag}", callback_data=f"{prefix}{key}")])
    pub_mark = "🔒" if not vip_active else ("✅" if "public" in selected else "⬜")
    pub_title = "From Players [VIP]" if lang == "en" else "От игроков [VIP]"
    rows.append([InlineKeyboardButton(text=f"{pub_mark} 👥 {pub_title}", callback_data=f"{prefix}public")])
    custom_cnt = db.count_local_custom_tasks(chat_id)
    custom_mark = "✅" if "custom" in selected else "⬜"
    c_title = f"Custom ({custom_cnt})" if lang == "en" else f"Свои задания ({custom_cnt})"
    rows.append([InlineKeyboardButton(text=f"{custom_mark} 📝 {c_title}", callback_data=f"{prefix}custom")])
    if offline:
        rows.append([InlineKeyboardButton(text="⬅️ Back to Offline Round" if lang == "en" else "⬅️ Вернуться в оффлайн-игру", callback_data="offline:back")])
    else:
        rows.append([InlineKeyboardButton(text="➕ Add Custom Task" if lang == "en" else "➕ Добавить своё задание", callback_data="menu:add_custom")])
        rows.append([InlineKeyboardButton(text="⬅️ Menu" if lang == "en" else "⬅️ Главное меню", callback_data="menu:home")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def task_action_keyboard(kind: str, lang: str = "ru") -> InlineKeyboardMarkup:
    row1 = []
    if kind == "truth":
        row1.append(
            InlineKeyboardButton(
                text="✅ Answered (+10 🪙)" if lang == "en" else "✅ Ответил(а) (+10 🪙)",
                callback_data="task:done_truth",
            )
        )
    row1.append(
        InlineKeyboardButton(
            text=f"⚡ Skip (-{PENALTY_SPARKS} SCoins)" if lang == "en" else f"⚡ Отказаться (-{PENALTY_SPARKS} SCoins)",
            callback_data="task:penalty",
        )
    )
    return InlineKeyboardMarkup(
        inline_keyboard=[
            row1,
            [
                InlineKeyboardButton(text="🎯 More Truth" if lang == "en" else "🎯 Ещё Правда", callback_data="pick:truth"),
                InlineKeyboardButton(text="🔥 More Dare" if lang == "en" else "🔥 Ещё Действие", callback_data="pick:dare"),
            ],
            [InlineKeyboardButton(text="📂 Categories" if lang == "en" else "📂 Категории", callback_data="menu:categories")],
        ]
    )


def vip_keyboard(lang: str = "ru") -> InlineKeyboardMarkup:
    if lang == "en":
        rows = [
            [InlineKeyboardButton(text="🔥 1 Day — 25 ⭐ (base)", callback_data="buy:day")],
            [InlineKeyboardButton(text="🪙 1 Month — 188 ⭐ (was 750 ⭐, -75%)", callback_data="buy:month")],
            [InlineKeyboardButton(text="💎 6 Months — 1125 ⭐ (was 4500 ⭐, -75%)", callback_data="buy:halfyear")],
            [InlineKeyboardButton(text="👑 1 Year — 2281 ⭐ (was 9125 ⭐, -75%)", callback_data="buy:year")],
            [InlineKeyboardButton(text="⬅️ Back", callback_data="menu:home")],
        ]
    else:
        rows = [
            [InlineKeyboardButton(text="🔥 1 день — 25 ⭐ (базовая)", callback_data="buy:day")],
            [InlineKeyboardButton(text="🪙 1 месяц — 188 ⭐ (было 750 ⭐, -75%)", callback_data="buy:month")],
            [InlineKeyboardButton(text="💎 6 месяцев — 1125 ⭐ (было 4500 ⭐, -75%)", callback_data="buy:halfyear")],
            [InlineKeyboardButton(text="👑 1 год — 2281 ⭐ (было 9125 ⭐, -75%)", callback_data="buy:year")],
            [InlineKeyboardButton(text="⬅️ Назад", callback_data="menu:home")],
        ]
    return InlineKeyboardMarkup(inline_keyboard=rows)


def shop_keyboard(lang: str = "ru") -> InlineKeyboardMarkup:
    if lang == "en":
        rows = [
            [InlineKeyboardButton(text="👑 VIP 1 Day — 2500 🪙", callback_data="shop:vip_day:2500")],
            [InlineKeyboardButton(text="🧊 Streak Freeze — 250 🪙", callback_data="shop:freeze:250")],
            [InlineKeyboardButton(text="⚡ Remove 1 Penalty — 150 🪙", callback_data="shop:unpenalty:150")],
            [InlineKeyboardButton(text="🔥 Title «Spark» — 500 🪙", callback_data="shop:title_spark:500")],
            [InlineKeyboardButton(text="👑 Title «Legend» — 1500 🪙", callback_data="shop:title_legend:1500")],
            [InlineKeyboardButton(text="⬅️ Menu", callback_data="menu:home")],
        ]
    else:
        rows = [
            [InlineKeyboardButton(text="👑 VIP на 1 день — 2500 🪙", callback_data="shop:vip_day:2500")],
            [InlineKeyboardButton(text="🧊 Заморозка серии — 250 🪙", callback_data="shop:freeze:250")],
            [InlineKeyboardButton(text="⚡ Снять 1 штраф — 150 🪙", callback_data="shop:unpenalty:150")],
            [InlineKeyboardButton(text="🔥 Титул «Огонёк» — 500 🪙", callback_data="shop:title_spark:500")],
            [InlineKeyboardButton(text="👑 Титул «Легенда» — 1500 🪙", callback_data="shop:title_legend:1500")],
            [InlineKeyboardButton(text="⬅️ Главное меню", callback_data="menu:home")],
        ]
    return InlineKeyboardMarkup(inline_keyboard=rows)


def match_keyboard(lang: str = "ru") -> InlineKeyboardMarkup:
    if lang == "en":
        return InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="🎯 Truth", callback_data="match:ask:truth"),
                    InlineKeyboardButton(text="🔥 Dare", callback_data="match:ask:dare"),
                ],
                [
                    InlineKeyboardButton(text="🎁 Gift VIP", callback_data="match:gift_vip"),
                    InlineKeyboardButton(text="🤝 Exchange Contacts", callback_data="match:contacts"),
                ],
                [InlineKeyboardButton(text="🚪 Leave", callback_data="match:leave")],
            ]
        )
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🎯 Правда", callback_data="match:ask:truth"),
                InlineKeyboardButton(text="🔥 Действие", callback_data="match:ask:dare"),
            ],
            [
                InlineKeyboardButton(text="🎁 Подарить VIP", callback_data="match:gift_vip"),
                InlineKeyboardButton(text="🤝 Обменяться контактами", callback_data="match:contacts"),
            ],
            [InlineKeyboardButton(text="🚪 Выйти", callback_data="match:leave")],
        ]
    )


def partner_msg_keyboard(sender_id: int, msg_id: int) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="😂", callback_data="react:😂"),
                InlineKeyboardButton(text="🔥", callback_data="react:🔥"),
                InlineKeyboardButton(text="❤️", callback_data="react:❤️"),
                InlineKeyboardButton(text="💀", callback_data="react:💀"),
            ],
            [InlineKeyboardButton(text="🚨 Пожаловаться / Report", callback_data=f"report_msg:{sender_id}:{msg_id}")],
        ]
    )


def punishment_keyboard(chat_id: int, game_row) -> InlineKeyboardMarkup:
    votes = [game_row["p1_votes"], game_row["p2_votes"], game_row["p3_votes"], game_row["p4_votes"]]
    rows = [
        [InlineKeyboardButton(text=f"{label} ({votes[idx - 1]})", callback_data=f"punish:{chat_id}:{idx}")]
        for idx, label in enumerate(PUNISHMENTS, 1)
    ]
    rows.append([InlineKeyboardButton(text="🔄 Новая партия (50 🪙)", callback_data="game:set:50")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


async def safe_delete(msg: Message) -> None:
    try:
        await msg.delete()
    except Exception:
        pass


def format_categories_summary(user_id: int, chat_id: int, lang: str) -> str:
    selected = db.get_selected_categories(user_id)
    vip_active = db.is_vip(user_id)
    names = []
    for key in selected:
        if key == "custom":
            names.append(f"📝 {'Custom' if lang == 'en' else 'Свои'} ({db.count_local_custom_tasks(chat_id)})")
        elif key == "public" and vip_active:
            names.append("👥 Players" if lang == "en" else "👥 От игроков")
        elif key in CATEGORIES:
            cat = CATEGORIES[key]
            if not cat["vip"] or vip_active:
                t = EN_CAT_TITLES.get(key, cat["title"]) if lang == "en" else cat["title"]
                names.append(f"{cat['emoji']} {t}")
    return ", ".join(names) if names else ("🎲 Classic" if lang == "en" else "🎲 Классика")


async def ensure_ready(message: Message, user_id: int, name: str) -> str | None:
    db.ensure_user(user_id, name, getattr(message.from_user, "username", None) if hasattr(message, "from_user") and message.from_user else None)
    if db.is_banned(user_id):
        await message.answer("🚫 Доступ ограничен администратором.")
        return None
    lang = db.get_user_lang(user_id)
    if not lang:
        await message.answer(
            "🪙 <b>Spark: Truth or Dare</b>\n\nВыберите язык / Choose your language:",
            parse_mode="HTML",
            reply_markup=lang_keyboard(),
        )
        return None
    if not db.is_adult_confirmed(user_id):
        msg = (
            "🔞 <b>Age Verification (18+)</b>\n\nThis game contains adult 18+ categories.\nPlease confirm you are 18 or older:"
            if lang == "en"
            else "🔞 <b>Подтверждение возраста</b>\n\nВ игре есть категории для взрослых (18+).\nПодтвердите, что вам уже исполнилось 18 лет:"
        )
        await message.answer(msg, parse_mode="HTML", reply_markup=age_gate_keyboard(lang))
        return None
    return lang


async def send_home(message: Message, user_id: int, name: str) -> None:
    lang = await ensure_ready(message, user_id, name)
    if not lang:
        return
    is_group = message.chat.type in ("group", "supergroup")
    row = db.get_user_profile(user_id, name)
    vip_str = db.get_vip_until(user_id)
    total_users, online_users = db.get_public_counts()
    mode_lbl = {"duo": "👥 2 игрока / Duo", "group": "🎉 Компания 3+ / Group", "both": "🎲 Любой / Any"}.get(row["game_mode"], "🎲 Any")
    if lang == "en":
        vip_line = f"👑 Status: <b>{vip_str}</b>" if vip_str else "🔒 VIP 18+: inactive"
        text = (
            "🪙 <b>Spark: Truth or Dare</b>\n\n"
            f"Categories: {format_categories_summary(user_id, message.chat.id, lang)}\n"
            f"Mode: <b>{mode_lbl}</b> | SCoins: <b>{row['score']} 🪙</b>\n"
            f"{vip_line}\n"
            f"👥 Players: <b>{total_users}</b> | 🟢 Online: <b>{online_users}</b>"
        )
    else:
        vip_line = f"👑 Статус: <b>{vip_str}</b>" if vip_str else "🔒 VIP 18+: не активен"
        text = (
            "🪙 <b>Spark: Правда или действие</b>\n\n"
            f"Категории: {format_categories_summary(user_id, message.chat.id, lang)}\n"
            f"Режим: <b>{mode_lbl}</b> | SCoins: <b>{row['score']} 🪙</b>\n"
            f"{vip_line}\n"
            f"👥 Всего игроков: <b>{total_users}</b> | 🟢 Онлайн: <b>{online_users}</b>"
        )
    if not is_group:
        await message.answer(text, parse_mode="HTML", reply_markup=reply_menu(lang))
    else:
        await message.answer(text, parse_mode="HTML", reply_markup=main_inline_keyboard(True, lang))


async def send_profile(target: Message, user_id: int, name: str) -> None:
    lang = lang_of(user_id)
    row = db.get_user_profile(user_id, name)
    vip_active = db.is_vip(user_id)
    vip_str = db.get_vip_until(user_id)
    title = get_title(int(row["completed"]), vip_active, row["custom_title"], lang)
    if lang == "en":
        status = vip_str if vip_str else "Free"
        text = (
            f"👤 <b>Profile: {escape(name)}</b>\n\n"
            f"🆔 ID: <code>{user_id}</code>\n"
            f"🎖 Title: <b>{escape(title)}</b>\n"
            f"👑 Subscription: <b>{escape(status)}</b>\n"
            f"🪙 SCoins: <b>{row['score']}</b>\n"
            f"✅ Completed: <b>{row['completed']}</b> | ⚡ Penalties: <b>{row['penalties']}</b>\n"
            f"🔥 Streak: <b>{row['streak']}</b> (🧊 freezes: {row['streak_freezes']})"
        )
        rows = []
        if not vip_active:
            rows.append([InlineKeyboardButton(text="⭐ Buy VIP 18+", callback_data="menu:vip")])
        rows.append([InlineKeyboardButton(text="🛒 Spark Store", callback_data="menu:shop")])
        rows.append([InlineKeyboardButton(text="🤝 Referral / Partner", callback_data="profile:ref")])
        rows.append([InlineKeyboardButton(text="💡 Support & Ideas", callback_data="support:start")])
        rows.append([InlineKeyboardButton(text="🌐 Switch Language (RU/EN)", callback_data="profile:lang")])
        rows.append([InlineKeyboardButton(text="🔄 Reset Settings", callback_data="profile:reset")])
    else:
        status = vip_str if vip_str else "Базовый (без VIP)"
        text = (
            f"👤 <b>Профиль: {escape(name)}</b>\n\n"
            f"🆔 ID: <code>{user_id}</code>\n"
            f"🎖 Титул: <b>{escape(title)}</b>\n"
            f"👑 Подписка: <b>{escape(status)}</b>\n"
            f"🪙 SCoins: <b>{row['score']}</b>\n"
            f"✅ Выполнено: <b>{row['completed']}</b> | ⚡ Штрафов: <b>{row['penalties']}</b>\n"
            f"🔥 Серия дней: <b>{row['streak']}</b> (🧊 заморозок: {row['streak_freezes']})"
        )
        rows = []
        if not vip_active:
            rows.append([InlineKeyboardButton(text="⭐ Купить VIP 18+", callback_data="menu:vip")])
        rows.append([InlineKeyboardButton(text="🛒 Spark Store", callback_data="menu:shop")])
        rows.append([InlineKeyboardButton(text="🤝 Партнёрская программа", callback_data="profile:ref")])
        rows.append([InlineKeyboardButton(text="💡 Поддержка / Идеи", callback_data="support:start")])
        rows.append([InlineKeyboardButton(text="🌐 Сменить язык (RU/EN)", callback_data="profile:lang")])
        rows.append([InlineKeyboardButton(text="🔄 Сбросить настройки", callback_data="profile:reset")])

    if user_id == db.CREATOR_ID:
        rows.append(
            [
                InlineKeyboardButton(text="📊 Статистика", callback_data="admin:stats"),
                InlineKeyboardButton(text="🎁 Подарить VIP", callback_data="admin:give_vip"),
                InlineKeyboardButton(text="📢 Реклама", callback_data="admin:ads"),
            ]
        )
    rows.append([InlineKeyboardButton(text="⬅️ Menu" if lang == "en" else "⬅️ Главное меню", callback_data="menu:home")])
    await target.answer(text, parse_mode="HTML", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))


async def apply_chat_score_update(message: Message, user_id: int, name: str, delta: int) -> None:
    if message.chat.type not in ("group", "supergroup"):
        return
    res = db.add_chat_score(message.chat.id, user_id, name, delta)
    if res and res["finished"]:
        winner = res["winner"]
        loser = res["loser"]
        game_full = db._connect().execute(
            "SELECT * FROM chat_games WHERE chat_id = ?", (message.chat.id,)
        ).fetchone()
        await message.answer(
            f"🏁 <b>ПАРТИЯ ЗАВЕРШЕНА!</b> (Цель {res['target']} 🪙 достигнута)\n\n"
            f"🥇 Победитель: <b>{escape(winner['name'])}</b> ({winner['score']} 🪙)\n"
            f"💀 Проигравший (меньше всех SCoins): <b>{escape(loser['name'])}</b> ({loser['score']} 🪙)\n\n"
            "Голосуйте за наказание для проигравшего:",
            parse_mode="HTML",
            reply_markup=punishment_keyboard(message.chat.id, game_full),
        )


async def check_sponsor_subscriptions(bot: Bot, user_id: int) -> list:
    if db.is_vip(user_id):
        return []
    missing = []
    for ch in db.list_sponsor_channels(active_only=True):
        ref = int(ch["chat_ref"]) if ch["chat_ref"].lstrip("-").isdigit() else ch["chat_ref"]
        try:
            member = await bot.get_chat_member(ref, user_id)
            if member.status not in ("member", "administrator", "creator"):
                missing.append(ch)
        except Exception as e:
            logging.warning(f"Sponsor check skip ({ch['chat_ref']}): {e}")
    return missing


async def send_sponsor_gate(target_message: Message, missing: list, lang: str) -> None:
    rows = [
        [InlineKeyboardButton(text=f"📢 {'Subscribe' if lang == 'en' else 'Нажмите подписаться'}: {ch['title']}", url=ch["url"])]
        for ch in missing
    ]
    rows.append([InlineKeyboardButton(text="✅ I Subscribed / Continue" if lang == "en" else "✅ Я подписался / Продолжить", callback_data="subcheck:verify")])
    rows.append([InlineKeyboardButton(text="⭐ Buy VIP (No Ads & No Subs)" if lang == "en" else "⭐ Купить VIP (без подписок)", callback_data="menu:vip")])
    txt = (
        "📢 <b>Sponsor Subscription Required</b>\n\nSubscribe to the channels below to continue playing for free, or unlock VIP 18+:"
        if lang == "en"
        else "📢 <b>Для продолжения бесплатной игры</b>\n\nНажмите «Подписаться» на каналы спонсоров ниже, затем «Я подписался», или оформите VIP 18+ без подписок и рекламы:"
    )
    await target_message.answer(txt, parse_mode="HTML", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))


async def issue_task(target_message: Message, user_id: int, name: str, kind: str) -> None:
    lang = await ensure_ready(target_message, user_id, name)
    if not lang:
        return
    if target_message.chat.type == "private":
        missing = await check_sponsor_subscriptions(target_message.bot, user_id)
        if missing:
            await send_sponsor_gate(target_message, missing, lang)
            return
    row = db.get_user_profile(user_id, name)
    user_mode = "group" if target_message.chat.type in ("group", "supergroup") else (row["game_mode"] or "both")
    vip_active = db.is_vip(user_id)
    selected = db.get_selected_categories(user_id)
    pool: list[tuple[str, str, bool]] = []

    def match_mode(item_mode: str) -> bool:
        return user_mode == "both" or item_mode == "both" or item_mode == user_mode

    for key in selected:
        if key == "custom":
            for t in db.get_local_custom_tasks(target_message.chat.id, kind):
                pool.append(("📝 Custom" if lang == "en" else "📝 Свои задания", t, False))
        elif key == "public" and vip_active:
            for t in db.get_approved_public_tasks(kind):
                pool.append(("👥 Players [VIP]" if lang == "en" else "👥 От игроков [VIP]", t, True))
        elif key in CATEGORIES:
            cat = CATEGORIES[key]
            if not cat["vip"] or vip_active:
                ct = EN_CAT_TITLES.get(key, cat["title"]) if lang == "en" else cat["title"]
                src_items = EN_CATEGORIES.get(key, {}).get(kind, cat[kind]) if lang == "en" else cat[kind]
                for item in src_items:
                    if match_mode(item["mode"]):
                        pool.append((f"{cat['emoji']} {ct}", item["text"], cat["vip"]))

    if not pool:
        for item in CATEGORIES["classic"][kind]:
            pool.append(("🎲 Classic" if lang == "en" else "🎲 Классика", item["text"], False))

    cat_label, task_text, is_vip_task = random.choice(pool)
    db.set_active_task(
        user_id=user_id,
        chat_id=target_message.chat.id,
        category=cat_label,
        kind=kind,
        task_text=task_text,
        is_vip_task=is_vip_task,
    )

    if lang == "en":
        kind_label = "🎯 TRUTH" if kind == "truth" else "🔥 DARE"
        hint = "Reply in chat or tap Done." if kind == "truth" else "Send a photo, video, circle or voice message!"
        player_lbl = "Player"
    else:
        kind_label = "🎯 ПРАВДА" if kind == "truth" else "🔥 ДЕЙСТВИЕ"
        hint = "Напишите ответ или нажмите кнопку." if kind == "truth" else "Отправьте фото, видео, кружочек или голосовое!"
        player_lbl = "Игрок"

    kb = task_action_keyboard(kind, lang)
    if not vip_active:
        ad = db.get_next_ad()
        if ad:
            kb.inline_keyboard.append([InlineKeyboardButton(text=f"📢 {ad['text']}", url=ad["url"])])
    await target_message.answer(
        f"<b>{kind_label}</b> • {cat_label}\n"
        f"{player_lbl}: <b>{escape(name)}</b>\n\n"
        f"{escape(task_text)}\n\n"
        f"<i>{hint}</i>",
        parse_mode="HTML",
        reply_markup=kb,
    )


@router.message(Command("start", "play", "menu"))
async def cmd_start(message: Message, state: FSMContext, bot: Bot) -> None:
    await state.clear()
    parts = (message.text or "").split(maxsplit=1)
    if len(parts) == 2 and parts[1].startswith("ref_"):
        ref_raw = parts[1][4:]
        if ref_raw.isdigit():
            ok, lvl2 = db.apply_referral(message.from_user.id, message.from_user.full_name, int(ref_raw))
            if ok:
                try:
                    await bot.send_message(int(ref_raw), f"🤝 По вашей партнёрской ссылке пришёл игрок! Вам начислено +100 SCoins 🪙.")
                    if lvl2:
                        await bot.send_message(lvl2, f"🤝 Бонус 2-го уровня партнёрки: +25 SCoins 🪙!")
                except Exception:
                    pass
    await send_home(message, message.from_user.id, message.from_user.full_name)


@router.message(Command("stats"))
async def cmd_stats(message: Message) -> None:
    if message.from_user.id != db.CREATOR_ID:
        return
    s = db.get_admin_stats()
    await message.answer(
        f"📊 <b>Статистика (только создатель)</b>\n\n"
        f"👥 Пользователей: <b>{s['total_users']}</b>\n"
        f"👑 VIP-игроков: <b>{s['vip_users']}</b>\n"
        f"🎮 Активных партий в чатах: <b>{s['active_chats']}</b>\n"
        f"🎭 Анонимных групп: <b>{s['active_lobbies']}</b> | 🔎 Пар 1v1: <b>{s['active_pairs']}</b>\n"
        f"📸 Отчётов: <b>{s['total_subs']}</b> | 📢 Показов рекламы: <b>{s['ad_views']}</b>\n"
        f"📝 На модерации: <b>{s['pending_tasks']}</b> (одобрено: {s['approved_tasks']})\n"
        f"⭐ Получено Stars ботом: <b>{db.get_stars_total()} ⭐</b>",
        parse_mode="HTML",
    )


@router.message(Command("give_vip"))
async def cmd_give_vip(message: Message) -> None:
    if message.from_user.id != db.CREATOR_ID:
        return
    parts = (message.text or "").split(maxsplit=1)
    if len(parts) < 2 or not parts[1].strip().isdigit():
        await message.answer("Укажите числовой Telegram ID: <code>/give_vip 123456789</code>", parse_mode="HTML")
        return
    target_id = int(parts[1].strip())
    db.grant_lifetime_vip(target_id)
    await message.answer(f"👑 Пожизненный VIP выдан пользователю <code>{target_id}</code>.", parse_mode="HTML")


@router.callback_query(F.data.startswith("lang:"))
async def cb_lang(callback: CallbackQuery) -> None:
    lang = callback.data.split(":", 1)[1]
    db.set_user_lang(callback.from_user.id, callback.from_user.full_name, lang)
    await safe_delete(callback.message)
    await callback.answer("Language updated ✅" if lang == "en" else "Язык выбран ✅")
    await send_home(callback.message, callback.from_user.id, callback.from_user.full_name)


@router.callback_query(F.data == "age:confirm")
async def cb_age_confirm(callback: CallbackQuery) -> None:
    db.set_adult_confirmed(callback.from_user.id, callback.from_user.full_name)
    await safe_delete(callback.message)
    await callback.answer("✅ 18+")
    await send_home(callback.message, callback.from_user.id, callback.from_user.full_name)


@router.callback_query(F.data == "age:deny")
async def cb_age_deny(callback: CallbackQuery) -> None:
    await callback.answer("18+ only / Доступ только с 18 лет.", show_alert=True)




@router.message(F.text.in_({"🎮 Начать игру", "🎮 Start Game"}))
async def btn_start_game(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name)
    if not lang:
        return
    is_group = message.chat.type in ("group", "supergroup")
    kb = main_inline_keyboard(is_group, lang)
    await message.answer(
        "🎮 <b>Choose Truth or Dare, categories or mode:</b>" if lang == "en" else "🎮 <b>Выберите «Правда» или «Действие», категории или состав игроков:</b>",
        parse_mode="HTML",
        reply_markup=kb,
    )


@router.callback_query(F.data == "menu:add_custom")
async def cb_menu_add_custom(callback: CallbackQuery, state: FSMContext) -> None:
    await safe_delete(callback.message)
    await btn_custom_start(callback.message, state)
    await callback.answer()

@router.message(F.text.in_({"🎯 Правда", "🎯 Truth"}))
async def btn_truth(message: Message) -> None:
    await issue_task(message, message.from_user.id, message.from_user.full_name, "truth")


@router.message(F.text.in_({"🔥 Действие", "🔥 Dare"}))
async def btn_dare(message: Message) -> None:
    await issue_task(message, message.from_user.id, message.from_user.full_name, "dare")


@router.message(F.text.in_({"📂 Категории", "📂 Categories"}))
async def btn_categories(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name)
    if not lang:
        return
    await message.answer(
        "📂 <b>Select categories (multiple allowed):</b>" if lang == "en" else "📂 <b>Выберите категории (можно несколько сразу):</b>",
        parse_mode="HTML",
        reply_markup=categories_keyboard(message.from_user.id, message.chat.id, lang),
    )


@router.message(F.text.in_({"👤 Профиль", "👤 Profile"}))
async def btn_profile(message: Message) -> None:
    if not await ensure_ready(message, message.from_user.id, message.from_user.full_name):
        return
    await send_profile(message, message.from_user.id, message.from_user.full_name)


@router.message(F.text.in_({"🎁 Бонус дня", "🎁 Daily Bonus"}))
async def btn_bonus(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name)
    if not lang:
        return
    ok, reward, streak, total = db.claim_daily_bonus(message.from_user.id, message.from_user.full_name)
    if ok:
        txt = (
            f"🎁 <b>Daily bonus claimed!</b>\n+{reward} SCoins | Streak: <b>{streak}</b> d. | Balance: <b>{total} SCoins</b>"
            if lang == "en"
            else f"🎁 <b>Ежедневный бонус получен!</b>\n+{reward} SCoins | Серия: <b>{streak}</b> дн. | Баланс: <b>{total} SCoins</b>"
        )
        await message.answer(txt, parse_mode="HTML", reply_markup=reply_menu(lang))
    else:
        txt = (
            f"⏳ Already claimed today. Streak: <b>{streak}</b> d., SCoins: <b>{total} SCoins</b>."
            if lang == "en"
            else f"⏳ Сегодня бонус уже получен. Серия: <b>{streak}</b> дн., SCoins: <b>{total} SCoins</b>."
        )
        await message.answer(txt, parse_mode="HTML")


@router.message(F.text == "🛒 Spark Store")
async def btn_shop(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name)
    if not lang:
        return
    row = db.get_user_profile(message.from_user.id, message.from_user.full_name)
    txt = (
        f"🛒 <b>Spark Store</b> (Your balance: <b>{row['score']} SCoins</b>)\n\nExchange SCoins for VIP, titles and perks:"
        if lang == "en"
        else f"🛒 <b>Spark Store</b> (Ваш баланс: <b>{row['score']} SCoins</b>)\n\nОбменивайте SCoins на VIP-доступ, титулы и бонусы:"
    )
    await message.answer(txt, parse_mode="HTML", reply_markup=shop_keyboard(lang))


@router.message(F.text.in_({"➕ Свои задания", "➕ Add Task"}))
async def btn_custom_start(message: Message, state: FSMContext) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name)
    if not lang:
        return
    await state.set_state(CustomTaskForm.choosing_scope)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="📝 This chat only" if lang == "en" else "📝 Только в этот чат", callback_data="cscope:local")],
            [InlineKeyboardButton(text="👥 Submit to Players [VIP]" if lang == "en" else "👥 Предложить в «От игроков» [VIP]", callback_data="cscope:public")],
            [InlineKeyboardButton(text="Cancel" if lang == "en" else "Отмена", callback_data="cscope:cancel")],
        ]
    )
    await message.answer(
        f"📝 <b>{'Add custom task' if lang == 'en' else 'Добавление задания'}</b> ({db.count_local_custom_tasks(message.chat.id)}):",
        parse_mode="HTML",
        reply_markup=kb,
    )


@router.callback_query(F.data.startswith("cscope:"))
async def cb_custom_scope(callback: CallbackQuery, state: FSMContext) -> None:
    scope = callback.data.split(":", 1)[1]
    if scope == "cancel":
        await state.clear()
        await safe_delete(callback.message)
        await callback.answer()
        return
    await state.update_data(scope=scope)
    await state.set_state(CustomTaskForm.choosing_kind)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🎯 Правда / Truth", callback_data="ckind:truth"),
                InlineKeyboardButton(text="🔥 Действие / Dare", callback_data="ckind:dare"),
            ],
            [InlineKeyboardButton(text="Отмена / Cancel", callback_data="cscope:cancel")],
        ]
    )
    await callback.message.edit_text("Выберите тип задания / Choose type:", reply_markup=kb)
    await callback.answer()


@router.callback_query(F.data.startswith("ckind:"))
async def cb_custom_kind(callback: CallbackQuery, state: FSMContext) -> None:
    await state.update_data(kind=callback.data.split(":", 1)[1])
    await state.set_state(CustomTaskForm.entering_text)
    await callback.message.edit_text("✏️ Отправьте текст задания / Send task text:")
    await callback.answer()


@router.message(CustomTaskForm.entering_text, F.text)
async def on_custom_task_text(message: Message, state: FSMContext, bot: Bot) -> None:
    data = await state.get_data()
    kind = data.get("kind", "truth")
    scope = data.get("scope", "local")
    text = message.text.strip()
    await state.clear()
    lang = lang_of(message.from_user.id)

    if scope == "public":
        tid = db.add_public_task(message.from_user.id, message.chat.id, kind, text)
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="✅ Одобрить", callback_data=f"modtask:approve:{tid}"),
                    InlineKeyboardButton(text="❌ Отклонить", callback_data=f"modtask:reject:{tid}"),
                ]
            ]
        )
        await bot.send_message(
            db.CREATOR_ID,
            f"📝 <b>На премодерацию (#{tid})</b>\n"
            f"От: {escape(message.from_user.full_name)} (<code>{message.from_user.id}</code>)\n"
            f"Тип: {'Правда' if kind == 'truth' else 'Действие'}\n\n{escape(text)}",
            parse_mode="HTML",
            reply_markup=kb,
        )
        await message.answer(
            "⏳ Sent for admin review!" if lang == "en" else "⏳ Задание отправлено на модерацию!",
            reply_markup=reply_menu(lang) if message.chat.type == "private" else main_inline_keyboard(True, lang),
        )
    else:
        db.add_custom_task(message.from_user.id, message.chat.id, kind, text)
        await message.answer(
            "✅ Saved locally!" if lang == "en" else "✅ Сохранено в локальную базу чата!",
            reply_markup=reply_menu(lang) if message.chat.type == "private" else main_inline_keyboard(True, lang),
        )


@router.callback_query(F.data.startswith("modtask:"))
async def cb_mod_task(callback: CallbackQuery) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        await callback.answer("Только для создателя.", show_alert=True)
        return
    _, action, tid_s = callback.data.split(":")
    status = "approved" if action == "approve" else "rejected"
    db.set_public_task_status(int(tid_s), status)
    await callback.message.edit_text(
        f"{callback.message.text}\n\n{'✅ Одобрено' if status == 'approved' else '❌ Отклонено'}"
    )
    await callback.answer("Готово")


@router.message(F.text.in_({"🌐 Найти пару", "🌐 Find Match"}))
async def btn_match_join(message: Message, bot: Bot) -> None:
    if message.chat.type != "private":
        await message.answer("🌐 Поиск пары работает в личных сообщениях с ботом.")
        return
    if not await ensure_ready(message, message.from_user.id, message.from_user.full_name):
        return
    await handle_match_join(message, message.from_user.id, message.from_user.full_name, bot)


async def handle_match_join(target: Message, user_id: int, name: str, bot: Bot) -> None:
    lang = lang_of(user_id)
    partner_id, partner_name = db.enqueue_or_match(user_id, name)
    if partner_id is None:
        await target.answer(
            f"🔎 {'Searching for a player...' if lang == 'en' else 'Ищем свободного игрока...'}\n"
            f"💬 {GROUP_INVITE_URL}",
            reply_markup=InlineKeyboardMarkup(
                inline_keyboard=[[InlineKeyboardButton(text="❌ Cancel" if lang == "en" else "❌ Отменить поиск", callback_data="match:leave")]]
            ),
        )
        return
    await target.answer(
        "🎉 <b>Match found!</b>" if lang == "en" else "🎉 <b>Соперник найден!</b> Пишите сюда, шлите фото/кружочки, ставьте реакции.",
        parse_mode="HTML",
        reply_markup=match_keyboard(lang),
    )
    if partner_name:
        plang = lang_of(partner_id)
        await bot.send_message(
            partner_id,
            "🎉 <b>Match found!</b>" if plang == "en" else "🎉 <b>Соперник найден!</b> Можете начинать переписку и отправлять задания.",
            parse_mode="HTML",
            reply_markup=match_keyboard(plang),
        )


@router.callback_query(F.data == "match:join")
async def cb_match_join(callback: CallbackQuery, bot: Bot) -> None:
    if callback.message.chat.type != "private":
        await callback.answer("Откройте личные сообщения с ботом!", show_alert=True)
        return
    await safe_delete(callback.message)
    await handle_match_join(callback.message, callback.from_user.id, callback.from_user.full_name, bot)
    await callback.answer()


@router.callback_query(F.data == "match:leave")
async def cb_match_leave(callback: CallbackQuery, state: FSMContext, bot: Bot) -> None:
    await state.clear()
    lang = lang_of(callback.from_user.id)
    partner = db.leave_match(callback.from_user.id)
    await safe_delete(callback.message)
    await callback.message.answer("🚪 Left match." if lang == "en" else "🚪 Вы вышли из случайной игры.", reply_markup=main_inline_keyboard(False, lang))
    if partner:
        await bot.send_message(partner, "🚪 Собеседник завершил игру.", reply_markup=main_inline_keyboard(False, lang_of(partner)))
    await callback.answer()


@router.callback_query(F.data.startswith("match:ask:"))
async def cb_match_ask(callback: CallbackQuery, bot: Bot) -> None:
    partner = db.get_partner(callback.from_user.id)
    if not partner:
        await callback.answer("Сначала найдите соперника.", show_alert=True)
        return
    kind = callback.data.split(":")[2]
    lang = lang_of(callback.from_user.id)
    plang = lang_of(partner)
    await safe_delete(callback.message)
    await callback.message.answer(
        f"⏳ Вы выбрали: <b>{'Правду' if kind == 'truth' else 'Действие'}</b>. Ждём задание от соперника..."
        if lang != "en"
        else f"⏳ You chose <b>{'Truth' if kind == 'truth' else 'Dare'}</b>. Waiting for your match's prompt...",
        parse_mode="HTML",
    )
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🎲 Auto" if plang == "en" else "🎲 Автовыбор", callback_data=f"match:auto:{kind}"),
                InlineKeyboardButton(text="✏️ Write own" if plang == "en" else "✏️ Написать своё", callback_data=f"match:custom:{kind}"),
            ]
        ]
    )
    notify_txt = (
        f"🔔 <b>Your match chose {'TRUTH' if kind == 'truth' else 'DARE'}!</b>\nPick auto-task or write your own:"
        if plang == "en"
        else f"🔔 <b>Соперник выбрал {'Правду' if kind == 'truth' else 'Действие'}!</b>\nВыберите автоподбор или напишите своё задание:"
    )
    await bot.send_message(partner, notify_txt, parse_mode="HTML", reply_markup=kb)
    await callback.answer()


@router.callback_query(F.data == "match:back")
async def cb_match_back(callback: CallbackQuery) -> None:
    await callback.message.edit_text("🎮", reply_markup=match_keyboard(lang_of(callback.from_user.id)))
    await callback.answer()


@router.callback_query(F.data.startswith("match:auto:"))
async def cb_match_auto(callback: CallbackQuery, bot: Bot) -> None:
    partner = db.get_partner(callback.from_user.id)
    if not partner:
        await callback.answer("Сначала найдите соперника.", show_alert=True)
        return
    kind = callback.data.split(":")[2]
    cat_key = random.choice(["classic", "party", "confessions", "funny", "romantic"])
    task_text = random.choice([i["text"] for i in CATEGORIES[cat_key][kind] if i["mode"] in ("duo", "both")])
    label = "🎯 ПРАВДА" if kind == "truth" else "🔥 ДЕЙСТВИЕ"
    db.add_score(callback.from_user.id, callback.from_user.full_name, 10, completed_inc=1)
    await bot.send_message(
        partner,
        f"📨 <b>Задание от соперника ({label}):</b>\n\n{escape(task_text)}",
        parse_mode="HTML",
        reply_markup=match_keyboard(lang_of(partner)),
    )
    await safe_delete(callback.message)
    await callback.message.answer(f"✅ Отправлено:\n<i>{escape(task_text)}</i>", parse_mode="HTML", reply_markup=match_keyboard(lang_of(callback.from_user.id)))
    await callback.answer()


@router.callback_query(F.data.startswith("match:custom:"))
async def cb_match_custom(callback: CallbackQuery, state: FSMContext) -> None:
    await state.update_data(match_kind=callback.data.split(":")[2])
    await state.set_state(MatchCustomForm.entering_prompt)
    await callback.message.edit_text("✏️ Напишите свой вопрос или задание для соперника:")
    await callback.answer()


@router.message(MatchCustomForm.entering_prompt, F.text)
async def on_match_custom_text(message: Message, state: FSMContext, bot: Bot) -> None:
    data = await state.get_data()
    kind = data.get("match_kind", "truth")
    await state.clear()
    partner = db.get_partner(message.from_user.id)
    if not partner:
        await message.answer("Соперник уже вышел.", reply_markup=main_inline_keyboard(False, lang_of(message.from_user.id)))
        return
    label = "🎯 ПРАВДА" if kind == "truth" else "🔥 ДЕЙСТВИЕ"
    await bot.send_message(
        partner,
        f"📨 <b>Своё задание от соперника ({label}):</b>\n\n{escape(message.text.strip())}",
        parse_mode="HTML",
        reply_markup=match_keyboard(lang_of(partner)),
    )
    await message.answer("✅ Отправлено!", reply_markup=match_keyboard(lang_of(message.from_user.id)))


@router.callback_query(F.data == "match:contacts")
async def cb_match_contacts(callback: CallbackQuery, bot: Bot) -> None:
    partner = db.get_partner(callback.from_user.id)
    if not partner:
        await callback.answer("Вы не в паре.", show_alert=True)
        return
    plang = lang_of(partner)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="✅ Exchange" if plang == "en" else "✅ Обменяться",
                    callback_data=f"contacts:accept:{callback.from_user.id}",
                ),
                InlineKeyboardButton(
                    text="❌ Decline" if plang == "en" else "❌ Отказать",
                    callback_data=f"contacts:decline:{callback.from_user.id}",
                ),
            ]
        ]
    )
    await callback.message.answer("⏳ Запрос на обмен контактами отправлен.")
    await bot.send_message(
        partner,
        "🤝 Your match wants to exchange contacts!" if plang == "en" else "🤝 Соперник хочет обменяться контактами!",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data.startswith("contacts:"))
async def cb_contacts_decision(callback: CallbackQuery, bot: Bot) -> None:
    _, action, requester_s = callback.data.split(":")
    requester_id = int(requester_s)
    await safe_delete(callback.message)
    if action == "decline":
        await callback.message.answer("❌ Вы отказались от обмена контактами.")
        try:
            await bot.send_message(requester_id, "❌ Собеседник отказался от обмена контактами.")
        except Exception:
            pass
        await callback.answer()
        return

    u1 = await bot.get_chat(requester_id)
    u2 = await bot.get_chat(callback.from_user.id)
    link1 = f"@{u1.username}" if u1.username else f"<a href='tg://user?id={u1.id}'>{escape(u1.full_name)}</a>"
    link2 = f"@{u2.username}" if u2.username else f"<a href='tg://user?id={u2.id}'>{escape(u2.full_name)}</a>"
    await callback.message.answer(f"🤝 <b>Взаимный коннект!</b> Контакт: {link1}", parse_mode="HTML")
    try:
        await bot.send_message(requester_id, f"🤝 <b>Взаимный коннект!</b> Контакт: {link2}", parse_mode="HTML")
    except Exception:
        pass
    await callback.answer("Контакты открыты 🤝")


@router.callback_query(F.data == "match:gift_vip")
async def cb_match_gift_vip(callback: CallbackQuery) -> None:
    partner = db.get_partner(callback.from_user.id)
    if not partner:
        await callback.answer("Вы не в паре.", show_alert=True)
        return
    lang = lang_of(callback.from_user.id)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="🔥 1 день — 25 ⭐" if lang != "en" else "🔥 1 Day — 25 ⭐", callback_data=f"giftbuy:{partner}:1:25")],
            [InlineKeyboardButton(text="✨ 1 месяц — 188 ⭐ (-75%)" if lang != "en" else "✨ 1 Month — 188 ⭐ (-75%)", callback_data=f"giftbuy:{partner}:30:188")],
            [InlineKeyboardButton(text="💎 6 месяцев — 1125 ⭐ (-75%)" if lang != "en" else "💎 6 Months — 1125 ⭐ (-75%)", callback_data=f"giftbuy:{partner}:180:1125")],
            [InlineKeyboardButton(text="👑 1 год — 2281 ⭐ (-75%)" if lang != "en" else "👑 1 Year — 2281 ⭐ (-75%)", callback_data=f"giftbuy:{partner}:365:2281")],
            [InlineKeyboardButton(text="⬅️ Назад" if lang != "en" else "⬅️ Back", callback_data="match:back")],
        ]
    )
    await callback.message.edit_text(
        ("🎁 <b>Подарить VIP напарнику</b>\n"
     "• 1 день: <b>25 ⭐</b>\n"
     "• 1 мес: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 6 мес: <s>4500 ⭐</s> → <b>1125 ⭐</b> (-75%)\n"
     "• 1 год: <s>9125 ⭐</s> → <b>2281 ⭐</b> (-75%)")
    if lang != "en" else
    ("🎁 <b>Gift VIP to match</b>\n"
     "• 1 Day: <b>25 ⭐</b>\n"
     "• 1 Month: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 6 Months: <s>4500 ⭐</s> → <b>1125 ⭐</b> (-75%)\n"
     "• 1 Year: <s>9125 ⭐</s> → <b>2281 ⭐</b> (-75%)"),
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data.startswith("giftbuy:"))
async def cb_gift_buy(callback: CallbackQuery) -> None:
    _, partner_s, days_s, amount_s = callback.data.split(":")
    await callback.message.answer_invoice(
        title=f"🎁 Подарок VIP ({days_s} дн.)",
        description="VIP-доступ 18+ в подарок вашему сопернику по игре Spark",
        payload=f"gift_vip:{partner_s}:{days_s}",
        currency="XTR",
        prices=[LabeledPrice(label=f"Подарок VIP ({days_s} дн.)", amount=int(amount_s))],
    )
    await callback.answer()


@router.callback_query(F.data.startswith("react:"))
async def cb_react(callback: CallbackQuery, bot: Bot) -> None:
    emoji = callback.data.split(":", 1)[1]
    partner = db.get_partner(callback.from_user.id)
    if partner:
        await bot.send_message(partner, f"Реакция собеседника: {emoji}")
    await callback.answer(f"{emoji} отправлено!")


@router.callback_query(F.data == "menu:mode")
async def cb_mode_menu(callback: CallbackQuery) -> None:
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="👥 Вдвоём (2 игрока / Duo)", callback_data="setmode:duo")],
            [InlineKeyboardButton(text="🎉 Компания (3+ игрока / Group)", callback_data="setmode:group")],
            [InlineKeyboardButton(text="🎲 Любой состав / Any", callback_data="setmode:both")],
        ]
    )
    await callback.message.edit_text("Выберите количество игроков / Player count:", reply_markup=kb)
    await callback.answer()


@router.callback_query(F.data.startswith("setmode:"))
async def cb_set_mode(callback: CallbackQuery) -> None:
    mode = callback.data.split(":", 1)[1]
    db.set_game_mode(callback.from_user.id, mode)
    await safe_delete(callback.message)
    await callback.answer("Режим обновлён ✅")
    await send_home(callback.message, callback.from_user.id, callback.from_user.full_name)


@router.callback_query(F.data == "menu:shop")
async def cb_shop(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    row = db.get_user_profile(callback.from_user.id, callback.from_user.full_name)
    await safe_delete(callback.message)
    await callback.message.answer(
        f"🛒 <b>Spark Store</b> ({row['score']} 🪙 SCoins):",
        parse_mode="HTML",
        reply_markup=shop_keyboard(lang),
    )
    await callback.answer()


@router.callback_query(F.data.startswith("shop:"))
async def cb_shop_buy(callback: CallbackQuery) -> None:
    _, item_key, cost_s = callback.data.split(":")
    cost = int(cost_s)
    ok, balance, bought = db.buy_shop_item(
        callback.from_user.id, callback.from_user.full_name, item_key, cost
    )
    if not ok:
        await callback.answer(f"Недостаточно SCoins! Нужно {cost} 🪙 (у вас {balance} 🪙).", show_alert=True)
        return
    await safe_delete(callback.message)
    await callback.answer("Покупка успешна! 🪙", show_alert=True)
    await send_profile(callback.message, callback.from_user.id, callback.from_user.full_name)




@router.callback_query(F.data == "profile:ref")
async def cb_profile_ref(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    row = db.get_user_profile(callback.from_user.id, callback.from_user.full_name)
    link = f"https://t.me/pravda_deistvie_game_bot?start=ref_{callback.from_user.id}"
    if lang == "en":
        txt = (
            f"🤝 <b>Partner Program (2 levels)</b>\n\n"
            f"• Level 1: <b>+100 SCoins</b> per invited player (they get +50 SCoins)\n"
            f"• Level 2: <b>+25 SCoins</b> when your friend invites someone\n\n"
            f"Invited: <b>{row['ref_count']}</b>\n"
            f"Your link:\n<code>{link}</code>"
        )
    else:
        txt = (
            f"🤝 <b>Партнёрская программа (2 уровня)</b>\n\n"
            f"• 1-й уровень: <b>+100 SCoins</b> за каждого приглашённого (ему +50 SCoins)\n"
            f"• 2-й уровень: <b>+25 SCoins</b>, когда ваш друг приглашает игрока\n\n"
            f"Приглашено вами: <b>{row['ref_count']}</b>\n"
            f"Ваша ссылка:\n<code>{link}</code>"
        )
    await safe_delete(callback.message)
    await callback.message.answer(txt, parse_mode="HTML", reply_markup=main_inline_keyboard(False, lang))
    await callback.answer()

@router.callback_query(F.data == "profile:lang")
async def cb_profile_lang(callback: CallbackQuery) -> None:
    await callback.message.edit_text("Выберите язык / Choose language:", reply_markup=lang_keyboard())
    await callback.answer()


@router.callback_query(F.data == "profile:reset")
async def cb_profile_reset(callback: CallbackQuery) -> None:
    db.reset_user_settings(callback.from_user.id)
    await safe_delete(callback.message)
    await callback.answer("Сброшено (VIP-подписка сохранена) ✅", show_alert=True)
    await ensure_ready(callback.message, callback.from_user.id, callback.from_user.full_name)




@router.callback_query(F.data == "admin:ads")
async def cb_admin_ads(callback: CallbackQuery) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        await callback.answer("Только для создателя.", show_alert=True)
        return
    ads = db.list_ads()
    sponsors = db.list_sponsor_channels()
    lines = ["📢 <b>Реклама и обязательные подписки спонсоров</b>\n\n<b>1. Кнопки под заданиями:</b>"]
    rows = []
    for a in ads:
        st = "🟢" if a["is_active"] else "🔴"
        lines.append(f"{st} #{a['id']} {escape(a['text'])} (показов: {a['views']})")
        rows.append([InlineKeyboardButton(text=f"{st} Слот #{a['id']}", callback_data=f"adtoggle:{a['id']}")])
    lines.append("\n<b>2. Каналы для обязательной подписки (для не-VIP):</b>")
    for s in sponsors:
        st = "🟢" if s["is_active"] else "🔴"
        lines.append(f"{st} #{s['id']} {escape(s['title'])} ({escape(s['chat_ref'])})")
        rows.append([InlineKeyboardButton(text=f"{st} Спонсор #{s['id']}", callback_data=f"sptoggle:{s['id']}")])
    rows.append([
        InlineKeyboardButton(text="➕ Добавить рекламу", callback_data="adadd:start"),
        InlineKeyboardButton(text="➕ Добавить спонсора", callback_data="spadd:start"),
    ])
    rows.append([InlineKeyboardButton(text="⬅️ Назад", callback_data="menu:profile")])
    await safe_delete(callback.message)
    await callback.message.answer("\n".join(lines), parse_mode="HTML", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await callback.answer()


@router.callback_query(F.data.startswith("sptoggle:"))
async def cb_sp_toggle(callback: CallbackQuery) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        return
    db.toggle_sponsor_channel(int(callback.data.split(":")[1]))
    await cb_admin_ads(callback)


@router.callback_query(F.data == "spadd:start")
async def cb_sp_add_start(callback: CallbackQuery, state: FSMContext) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        return
    await state.set_state(AdminSponsorForm.entering_sponsor)
    await callback.message.edit_text(
        "📢 Отправьте спонсорский канал в формате:\n"
        "<code>@username_или_ID | Название кнопки | https://t.me/ссылка</code>\n\n"
        "<i>Важно: добавьте бота админом в этот канал, чтобы он мог проверять подписку!</i>",
        parse_mode="HTML",
    )
    await callback.answer()


@router.message(AdminSponsorForm.entering_sponsor, F.text)
async def on_admin_sponsor_text(message: Message, state: FSMContext) -> None:
    if message.from_user.id != db.CREATOR_ID:
        await state.clear()
        return
    raw = message.text.strip()
    await state.clear()
    parts = [x.strip() for x in raw.split("|")]
    if len(parts) < 3:
        await message.answer(
            "❌ Формат: @channel | Название | https://t.me/...",
            reply_markup=reply_menu(lang_of(message.from_user.id)),
        )
        return
    sp_id = db.add_sponsor_channel(parts[0], parts[1], parts[2])
    await message.answer(
        f"✅ Спонсорский канал #{sp_id} добавлен! Игроки без VIP увидят кнопку «Нажмите подписаться».",
        reply_markup=reply_menu(lang_of(message.from_user.id)),
    )


@router.callback_query(F.data == "subcheck:verify")
async def cb_subcheck_verify(callback: CallbackQuery, bot: Bot) -> None:
    lang = lang_of(callback.from_user.id)
    missing = await check_sponsor_subscriptions(bot, callback.from_user.id)
    if missing:
        await callback.answer("Вы ещё не подписались на все каналы!" if lang != "en" else "Please subscribe to all channels first!", show_alert=True)
        return
    await safe_delete(callback.message)
    await callback.answer("✅ Подписка подтверждена!" if lang != "en" else "✅ Verified!")
    await send_home(callback.message, callback.from_user.id, callback.from_user.full_name)


@router.callback_query(F.data.startswith("adtoggle:"))
async def cb_ad_toggle(callback: CallbackQuery) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        return
    db.toggle_ad(int(callback.data.split(":")[1]))
    await cb_admin_ads(callback)


@router.callback_query(F.data == "adadd:start")
async def cb_ad_add_start(callback: CallbackQuery, state: FSMContext) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        return
    await state.set_state(AdminAdForm.entering_ad)
    await callback.message.edit_text(
        "📢 Отправьте рекламный слот в формате:\n<code>Текст кнопки | https://ссылка</code>",
        parse_mode="HTML",
    )
    await callback.answer()


@router.message(AdminAdForm.entering_ad, F.text)
async def on_admin_ad_text(message: Message, state: FSMContext) -> None:
    if message.from_user.id != db.CREATOR_ID:
        await state.clear()
        return
    raw = message.text.strip()
    await state.clear()
    if "|" not in raw:
        await message.answer("❌ Формат: Текст | https://ссылка", reply_markup=reply_menu(lang_of(message.from_user.id)))
        return
    text_part, url_part = [x.strip() for x in raw.split("|", 1)]
    ad_id = db.add_ad_slot(text_part, url_part)
    await message.answer(f"✅ Реклама #{ad_id} добавлена в ротацию!", reply_markup=reply_menu(lang_of(message.from_user.id)))

@router.callback_query(F.data == "admin:stats")
async def cb_admin_stats(callback: CallbackQuery) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        await callback.answer("Только для создателя.", show_alert=True)
        return
    s = db.get_admin_stats()
    await safe_delete(callback.message)
    await callback.message.answer(
        f"📊 <b>Статистика (только создатель)</b>\n\n"
        f"👥 Пользователей: <b>{s['total_users']}</b>\n"
        f"👑 VIP-игроков: <b>{s['vip_users']}</b>\n"
        f"🎮 Активных партий в чатах: <b>{s['active_chats']}</b>\n"
        f"🎭 Анонимных групп: <b>{s['active_lobbies']}</b> | 🔎 Пар 1v1: <b>{s['active_pairs']}</b>\n"
        f"📸 Отчётов: <b>{s['total_subs']}</b> | 📢 Показов рекламы: <b>{s['ad_views']}</b>\n"
        f"📝 На модерации: <b>{s['pending_tasks']}</b> (одобрено: {s['approved_tasks']})\n"
        f"⭐ Получено Stars ботом: <b>{db.get_stars_total()} ⭐</b>",
        parse_mode="HTML",
        reply_markup=main_inline_keyboard(False, lang_of(callback.from_user.id)),
    )
    await callback.answer()


@router.callback_query(F.data == "admin:give_vip")
async def cb_admin_give_vip(callback: CallbackQuery, state: FSMContext) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        await callback.answer("Только для создателя.", show_alert=True)
        return
    await state.set_state(AdminGiveVipForm.entering_user)
    await callback.message.edit_text("👑 Отправьте <b>@username</b> игрока (или числовой ID) для выдачи VIP:", parse_mode="HTML")
    await callback.answer()


@router.message(AdminGiveVipForm.entering_user, F.text)
async def on_admin_give_vip_id(message: Message, state: FSMContext) -> None:
    if message.from_user.id != db.CREATOR_ID:
        await state.clear()
        return
    raw = message.text.strip()
    await state.clear()
    lang = lang_of(message.from_user.id)
    target_id = int(raw) if raw.isdigit() else db.find_user_by_username(raw)
    if not target_id:
        await message.answer("❌ Игрок не найден в базе. Он должен хотя бы раз нажать /start в боте (или введите числовой ID).", reply_markup=reply_menu(lang))
        return
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="1 день", callback_data=f"admvip:{target_id}:1"), InlineKeyboardButton(text="1 месяц", callback_data=f"admvip:{target_id}:30")],
        [InlineKeyboardButton(text="6 месяцев", callback_data=f"admvip:{target_id}:180"), InlineKeyboardButton(text="1 год", callback_data=f"admvip:{target_id}:365")],
        [InlineKeyboardButton(text="♾ Вечный VIP", callback_data=f"admvip:{target_id}:0")],
    ])
    await message.answer(f"👑 Выберите срок VIP для <code>{target_id}</code>:", parse_mode="HTML", reply_markup=kb)


@router.callback_query(F.data.startswith("admvip:"))
async def cb_admin_vip_grant(callback: CallbackQuery, bot: Bot) -> None:
    if callback.from_user.id != db.CREATOR_ID:
        return
    _, tid_s, days_s = callback.data.split(":")
    tid, days = int(tid_s), int(days_s)
    if days == 0:
        db.grant_lifetime_vip(tid)
        lbl = "♾ Вечный VIP"
    else:
        db.grant_vip(tid, "VIP", days)
        lbl = f"{days} дн."
    await safe_delete(callback.message)
    await callback.message.answer(f"✅ Пользователю <code>{tid}</code> выдан VIP ({lbl})!", parse_mode="HTML")
    try:
        await bot.send_message(tid, f"🎁 Администратор выдал вам VIP-статус ({lbl})! 🎉 Поздравляем, вы VIP-персона!")
    except Exception:
        pass
    await callback.answer()


@router.callback_query(F.data == "game:menu")
async def cb_game_menu(callback: CallbackQuery) -> None:
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🎯 30 🪙", callback_data="game:set:30"),
                InlineKeyboardButton(text="🔥 50 🪙", callback_data="game:set:50"),
                InlineKeyboardButton(text="👑 100 🪙", callback_data="game:set:100"),
            ],
            [InlineKeyboardButton(text="⬅️ Назад", callback_data="menu:home")],
        ]
    )
    await callback.message.edit_text(
        "🏁 <b>Новая партия в чате</b>\nВыберите порог SCoins — у кого в конце меньше всего, для того выбирается наказание:",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data.startswith("game:set:"))
async def cb_game_set(callback: CallbackQuery) -> None:
    target = int(callback.data.split(":")[2])
    db.start_chat_game(callback.message.chat.id, target)
    await safe_delete(callback.message)
    await callback.message.answer(
        f"🏁 <b>Партия в чате запущена!</b> Цель: <b>{target} 🪙</b>. Поехали!",
        parse_mode="HTML",
        reply_markup=main_inline_keyboard(True, lang_of(callback.from_user.id)),
    )
    await callback.answer()


@router.callback_query(F.data == "menu:chat_leaders")
async def cb_chat_leaders(callback: CallbackQuery) -> None:
    game, players = db.get_chat_leaderboard(callback.message.chat.id)
    if not players:
        await callback.answer("В этой партии ещё нет SCoins.", show_alert=True)
        return
    target = game["target_score"] if game else 50
    lines = [f"🏆 <b>Лидеры чата</b> (цель: {target} 🪙):\n"]
    for idx, p in enumerate(players, 1):
        lines.append(f"{idx}. <b>{escape(p['name'])}</b> — {p['score']} 🪙")
    await safe_delete(callback.message)
    await callback.message.answer("\n".join(lines), parse_mode="HTML", reply_markup=main_inline_keyboard(True, lang_of(callback.from_user.id)))
    await callback.answer()


@router.callback_query(F.data.startswith("punish:"))
async def cb_punish_vote(callback: CallbackQuery) -> None:
    _, chat_id_s, idx_s = callback.data.split(":")
    game_row = db.vote_punishment(int(chat_id_s), callback.from_user.id, int(idx_s))
    if not game_row:
        await callback.answer("Вы уже проголосовали!", show_alert=True)
        return
    await callback.message.edit_reply_markup(reply_markup=punishment_keyboard(int(chat_id_s), game_row))
    await callback.answer("Голос учтён!")


@router.callback_query(F.data == "duel:start")
async def cb_duel_start(callback: CallbackQuery) -> None:
    db.ensure_user(callback.from_user.id, callback.from_user.full_name, callback.from_user.username)
    if not db.is_adult_confirmed(callback.from_user.id):
        await callback.answer("Сначала подтвердите 18+ через /start в личке с ботом", show_alert=True)
        return
    task_text = random.choice([i["text"] for i in CATEGORIES["party"]["dare"]])
    duel_id = db.create_duel(callback.message.chat.id, callback.from_user.id, callback.from_user.full_name, task_text)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="⚔️ Принять вызов!", callback_data=f"duel:join:{duel_id}")],
            [InlineKeyboardButton(text="❌ Отменить", callback_data=f"duel:cancel:{duel_id}")],
        ]
    )
    await safe_delete(callback.message)
    await callback.message.answer(
        f"⚔️ <b>ДУЭЛЬ!</b>\nИгрок 1: <b>{escape(callback.from_user.full_name)}</b> ждёт соперника.\n\nЗадание: <i>{escape(task_text)}</i>",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data.startswith("duel:cancel:"))
async def cb_duel_cancel(callback: CallbackQuery) -> None:
    await safe_delete(callback.message)
    await callback.answer("Дуэль отменена")


@router.callback_query(F.data.startswith("duel:join:"))
async def cb_duel_join(callback: CallbackQuery) -> None:
    db.ensure_user(callback.from_user.id, callback.from_user.full_name, callback.from_user.username)
    duel_id = int(callback.data.split(":")[2])
    duel = db.join_duel(duel_id, callback.from_user.id, callback.from_user.full_name)
    if not duel:
        with db._connect() as conn:
            row = conn.execute("SELECT player1_id, player2_id FROM duels WHERE id = ?", (duel_id,)).fetchone()
        if row and int(row["player1_id"]) == callback.from_user.id:
            await callback.answer("Нельзя принять собственный вызов — его должен нажать другой игрок!", show_alert=True)
        elif row and row["player2_id"] is not None:
            await callback.answer("Этот вызов уже приняли!", show_alert=True)
        else:
            await callback.answer("Вызов устарел или недоступен.", show_alert=True)
        return
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text=f"👍 {duel['player1_name']} (0)", callback_data=f"duel:vote:{duel_id}:1"),
                InlineKeyboardButton(text=f"👍 {duel['player2_name']} (0)", callback_data=f"duel:vote:{duel_id}:2"),
            ]
        ]
    )
    await callback.message.edit_text(
        f"⚔️ <b>ДУЭЛЬ!</b> <b>{escape(duel['player1_name'])}</b> vs <b>{escape(duel['player2_name'])}</b>\n\n<i>{escape(duel['task_text'])}</i>",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer("Вы в дуэли!")


@router.callback_query(F.data.startswith("duel:vote:"))
async def cb_duel_vote(callback: CallbackQuery) -> None:
    _, _, duel_id_s, slot_s = callback.data.split(":")
    duel = db.vote_duel(int(duel_id_s), callback.from_user.id, int(slot_s))
    if not duel:
        await callback.answer("Вы уже голосовали.", show_alert=True)
        return
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text=f"👍 {duel['player1_name']} ({duel['votes1']})", callback_data=f"duel:vote:{duel['id']}:1"),
                InlineKeyboardButton(text=f"👍 {duel['player2_name']} ({duel['votes2']})", callback_data=f"duel:vote:{duel['id']}:2"),
            ]
        ]
    )
    await callback.message.edit_reply_markup(reply_markup=kb)
    await callback.answer("+3 🪙 победителю!")




def _pick_offline_pair(players: list[str]) -> tuple[str, str]:
    asker = random.choice(players)
    candidates = [p for p in players if p != asker]
    target = random.choice(candidates) if candidates else asker
    return asker, target


async def _send_offline_round(target_msg: Message, owner_id: int) -> None:
    g = db.get_offline_game(owner_id)
    if not g:
        return
    lang = lang_of(owner_id)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🎯 Truth" if lang == "en" else "🎯 Правда", callback_data="offpick:truth"),
                InlineKeyboardButton(text="🔥 Dare" if lang == "en" else "🔥 Действие", callback_data="offpick:dare"),
            ],
            [
                InlineKeyboardButton(text="📂 Categories" if lang == "en" else "📂 Категории", callback_data="offline:cats"),
                InlineKeyboardButton(text="🏁 End Game" if lang == "en" else "🏁 Закончить", callback_data="offline:stop"),
            ],
        ]
    )
    txt = (
        f"📱 <b>Offline Mode</b>\n\n🎲 <b>{escape(g['asker'])}</b> asks → <b>{escape(g['target'])}</b>\n\n{escape(g['target'])}, choose Truth or Dare:"
        if lang == "en"
        else f"📱 <b>Оффлайн-игра</b>\n\n🎲 Задаёт: <b>{escape(g['asker'])}</b> → Выполняет: <b>{escape(g['target'])}</b>\n\n{escape(g['target'])}, выбирай Правду или Действие:"
    )
    await target_msg.answer(txt, parse_mode="HTML", reply_markup=kb)


@router.callback_query(F.data == "offline:start")
async def cb_offline_start(callback: CallbackQuery, state: FSMContext) -> None:
    lang = lang_of(callback.from_user.id)
    await safe_delete(callback.message)
    await state.set_state(OfflineSetupForm.entering_players)
    await callback.message.answer(
        "📱 <b>Оффлайн-игра на одном телефоне</b>\n\nВведите имена игроков через запятую (минимум 2), например:\n<code>Аня, Дима, Максим</code>"
        if lang != "en"
        else "📱 <b>Offline Game</b>\n\nEnter player names separated by commas (at least 2), e.g.:\n<code>Alex, Kate, Max</code>",
        parse_mode="HTML",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="❌ Отмена / Cancel", callback_data="offline:cancel")]]),
    )
    await callback.answer()


@router.callback_query(F.data == "offline:cancel")
async def cb_offline_cancel(callback: CallbackQuery, state: FSMContext) -> None:
    await state.clear()
    await safe_delete(callback.message)
    await send_home(callback.message, callback.from_user.id, callback.from_user.full_name)
    await callback.answer()


@router.message(OfflineSetupForm.entering_players, F.text)
async def on_offline_players(message: Message, state: FSMContext) -> None:
    raw = message.text.strip()
    players = [p.strip() for p in raw.replace("\n", ",").split(",") if p.strip()]
    if len(players) < 2:
        await message.answer("Введите хотя бы 2 имени через запятую (например: Аня, Дима).")
        return
    await state.clear()
    stats = {p: {"done": 0, "fail": 0} for p in players}
    asker, target = _pick_offline_pair(players)
    db.save_offline_game(message.from_user.id, players, stats, asker, target, None)
    await _send_offline_round(message, message.from_user.id)


@router.callback_query(F.data.startswith("offpick:"))
async def cb_offline_pick(callback: CallbackQuery) -> None:
    kind = callback.data.split(":", 1)[1]
    g = db.get_offline_game(callback.from_user.id)
    if not g:
        await callback.answer("Оффлайн-игра не активна.", show_alert=True)
        return
    db.save_offline_game(callback.from_user.id, g["players"], g["stats"], g["asker"], g["target"], kind)
    lang = lang_of(callback.from_user.id)
    await safe_delete(callback.message)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🎲 Auto" if lang == "en" else "🎲 Автоматически", callback_data=f"offtask:auto:{kind}"),
                InlineKeyboardButton(text="🗣 Own" if lang == "en" else "🗣 Своё", callback_data=f"offtask:own:{kind}"),
            ]
        ]
    )
    kind_ru = "Правду" if kind == "truth" else "Действие"
    kind_en = "Truth" if kind == "truth" else "Dare"
    await callback.message.answer(
        f"📱 <b>{escape(g['target'])}</b> выбрал(а): <b>{kind_ru}</b>\n\n<b>{escape(g['asker'])}</b>, выберите задание:"
        if lang != "en"
        else f"📱 <b>{escape(g['target'])}</b> chose <b>{kind_en}</b>\n\n<b>{escape(g['asker'])}</b>, choose task mode:",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data.startswith("offtask:"))
async def cb_offline_task(callback: CallbackQuery) -> None:
    _, mode_choice, kind = callback.data.split(":")
    g = db.get_offline_game(callback.from_user.id)
    if not g:
        await callback.answer("Игра не найдена.", show_alert=True)
        return
    lang = lang_of(callback.from_user.id)
    await safe_delete(callback.message)
    if mode_choice == "own":
        task_body = (
            f"🗣 <b>{escape(g['asker'])}</b> говорит своё задание вслух для <b>{escape(g['target'])}</b>!"
            if lang != "en"
            else f"🗣 <b>{escape(g['asker'])}</b> says a custom task aloud for <b>{escape(g['target'])}</b>!"
        )
    else:
        user_mode = "duo" if len(g["players"]) == 2 else "group"
        vip_active = db.is_vip(callback.from_user.id)
        selected = db.get_selected_categories(callback.from_user.id)
        pool = []
        for key in selected:
            if key in CATEGORIES:
                cat = CATEGORIES[key]
                if not cat["vip"] or vip_active:
                    ct = EN_CAT_TITLES.get(key, cat["title"]) if lang == "en" else cat["title"]
                    src_items = EN_CATEGORIES.get(key, {}).get(kind, cat[kind]) if lang == "en" else cat[kind]
                    for item in src_items:
                        if item["mode"] in ("both", user_mode):
                            pool.append((f"{cat['emoji']} {ct}", item["text"]))
        if not pool:
            ct = "Classic" if lang == "en" else "Классика"
            pool = [(f"🎲 {ct}", i["text"]) for i in CATEGORIES["classic"][kind]]
        cat_lbl, chosen_txt = random.choice(pool)
        lbl_hdr = "Task" if lang == "en" else "Задание"
        task_body = f"📂 <i>{cat_lbl}</i>\n📋 <b>{lbl_hdr}:</b>\n{escape(chosen_txt)}"

    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ Done" if lang == "en" else "✅ Выполнил(а)", callback_data="offres:done"),
                InlineKeyboardButton(text="❌ Failed" if lang == "en" else "❌ Не выполнил(а)", callback_data="offres:fail"),
            ],
            [InlineKeyboardButton(text="🏁 End Game" if lang == "en" else "🏁 Закончить игру", callback_data="offline:stop")],
        ]
    )
    await callback.message.answer(
        f"🎲 <b>{escape(g['asker'])}</b> → <b>{escape(g['target'])}</b>\n\n{task_body}",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data.startswith("offres:"))
async def cb_offline_result(callback: CallbackQuery) -> None:
    res = callback.data.split(":", 1)[1]
    g = db.get_offline_game(callback.from_user.id)
    if not g:
        await callback.answer("Игра не найдена.", show_alert=True)
        return
    stats = g["stats"]
    t = g["target"]
    if t not in stats:
        stats[t] = {"done": 0, "fail": 0}
    if res == "done":
        stats[t]["done"] += 1
    else:
        stats[t]["fail"] += 1
    asker, target = _pick_offline_pair(g["players"])
    db.save_offline_game(callback.from_user.id, g["players"], stats, asker, target, None)
    await safe_delete(callback.message)
    await _send_offline_round(callback.message, callback.from_user.id)
    await callback.answer()




@router.callback_query(F.data == "offline:cats")
async def cb_offline_cats(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    kb = categories_keyboard(callback.from_user.id, callback.message.chat.id, lang, offline=True)
    await callback.message.edit_text(
        "📂 <b>Выберите категории для оффлайн-игры:</b>" if lang != "en" else "📂 <b>Choose categories for offline game:</b>",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data == "offline:back")
async def cb_offline_back(callback: CallbackQuery) -> None:
    await safe_delete(callback.message)
    await _send_offline_round(callback.message, callback.from_user.id)
    await callback.answer()

@router.callback_query(F.data == "offline:stop")
async def cb_offline_stop(callback: CallbackQuery) -> None:
    g = db.get_offline_game(callback.from_user.id)
    db.delete_offline_game(callback.from_user.id)
    await safe_delete(callback.message)
    lang = lang_of(callback.from_user.id)
    if g:
        lines = ["🏁 <b>Итоги оффлайн-партии</b> (SCoins не начисляются):\n"]
        for name, st in g["stats"].items():
            lines.append(f"• <b>{escape(name)}</b>: ✅ {st['done']} | ❌ {st['fail']}")
        await callback.message.answer("\n".join(lines), parse_mode="HTML", reply_markup=main_inline_keyboard(False, lang))
    else:
        await send_home(callback.message, callback.from_user.id, callback.from_user.full_name)
    await callback.answer()



@router.callback_query(F.data == "menu:online")
async def cb_online_menu(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="🔎 Find Match (1v1)" if lang == "en" else "🔎 Найти пару (1 на 1)", callback_data="match:join")],
            [InlineKeyboardButton(text="🎭 Anonymous Group (3–6)" if lang == "en" else "🎭 Анонимная группа (3–6)", callback_data="anon:menu")],
            [InlineKeyboardButton(text="👥 Player Count (2 / 3+)" if lang == "en" else "👥 Состав (2 / 3+)", callback_data="menu:mode")],
            [
                InlineKeyboardButton(text="💬 Players Chat" if lang == "en" else "💬 Чат игроков", url=GROUP_INVITE_URL),
                InlineKeyboardButton(text="📢 News" if lang == "en" else "📢 Новости", url=NEWS_CHANNEL_URL),
            ],
            [InlineKeyboardButton(text="⬅️ Back" if lang == "en" else "⬅️ Назад", callback_data="menu:home")],
        ]
    )
    total_users, online_users = db.get_public_counts()
    await callback.message.edit_text(
        f"🌐 <b>Online Mode</b>\n🟢 Online now: <b>{online_users}</b> (total: <b>{total_users}</b>)"
        if lang == "en"
        else f"🌐 <b>Онлайн-режим</b>\n🟢 Сейчас онлайн: <b>{online_users}</b> (всего: <b>{total_users}</b>)\n\nВыберите формат игры:",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


def group_ready_keyboard(lang: str = "ru") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ I'm In" if lang == "en" else "✅ Играю", callback_data="grp:join"),
                InlineKeyboardButton(text="❌ Pass" if lang == "en" else "❌ Пас", callback_data="grp:leave"),
            ],
            [
                InlineKeyboardButton(text="🎲 Pick Ready Player" if lang == "en" else "🎲 Выбрать игрока", callback_data="grp:random"),
            ],
        ]
    )


def format_ready_text(chat_id: int, lang: str = "ru") -> str:
    players = db.get_chat_ready_players(chat_id)
    names = ", ".join(escape(p["name"]) for p in players) if players else ("nobody yet" if lang == "en" else "пока никого")
    if lang == "en":
        return f"✅ <b>Ready Check</b>\nOnly confirmed players participate in random turns.\n\nPlaying ({len(players)}): {names}"
    return f"✅ <b>Подтверждение участия</b>\nВ случайном выборе участвуют только те, кто нажал «Играю».\n\nИграют ({len(players)}): {names}"


@router.callback_query(F.data == "grp:ready_prompt")
async def cb_grp_ready_prompt(callback: CallbackQuery) -> None:
    if callback.message.chat.type not in ("group", "supergroup"):
        await callback.answer("Доступно только в групповых чатах.", show_alert=True)
        return
    lang = lang_of(callback.from_user.id)
    await callback.message.answer(
        format_ready_text(callback.message.chat.id, lang),
        parse_mode="HTML",
        reply_markup=group_ready_keyboard(lang),
    )
    await callback.answer()


@router.callback_query(F.data.in_({"grp:join", "grp:leave"}))
async def cb_grp_ready_toggle(callback: CallbackQuery) -> None:
    if callback.message.chat.type not in ("group", "supergroup"):
        await callback.answer()
        return
    ready = callback.data == "grp:join"
    db.set_chat_ready(callback.message.chat.id, callback.from_user.id, callback.from_user.full_name, ready)
    lang = lang_of(callback.from_user.id)
    try:
        await callback.message.edit_text(
            format_ready_text(callback.message.chat.id, lang),
            parse_mode="HTML",
            reply_markup=group_ready_keyboard(lang),
        )
    except Exception:
        pass
    await callback.answer("✅ Вы в игре!" if ready else "❌ Вы в пасе")


@router.callback_query(F.data == "grp:random")
async def cb_grp_random(callback: CallbackQuery) -> None:
    if callback.message.chat.type not in ("group", "supergroup"):
        await callback.answer()
        return
    players = db.get_chat_ready_players(callback.message.chat.id)
    lang = lang_of(callback.from_user.id)
    if not players:
        await callback.answer("Никто ещё не нажал «✅ Играю»!" if lang != "en" else "No one confirmed yet!", show_alert=True)
        return
    chosen = random.choice(players)
    kind = random.choice(["truth", "dare"])
    await issue_task(callback.message, int(chosen["user_id"]), chosen["name"], kind)
    await callback.answer(f"🎲 {chosen['name']}")


def anon_lobby_keyboard(lobby_id: int, viewer_id: int, lang: str = "ru") -> InlineKeyboardMarkup:
    members = db.get_anon_lobby_members(lobby_id)
    rows = [
        [
            InlineKeyboardButton(text="🎯 Truth" if lang == "en" else "🎯 Правда", callback_data="anon:task:truth"),
            InlineKeyboardButton(text="🔥 Dare" if lang == "en" else "🔥 Действие", callback_data="anon:task:dare"),
        ]
    ]
    for m in members:
        if int(m["user_id"]) != viewer_id:
            rows.append(
                [
                    InlineKeyboardButton(
                        text=f"🤝 Контакт: {m['display_name'][:24]}" if lang != "en" else f"🤝 Contact: {m['display_name'][:24]}",
                        callback_data=f"anoncontact:{m['user_id']}",
                    )
                ]
            )
    rows.append([InlineKeyboardButton(text="🚪 Leave Group" if lang == "en" else "🚪 Выйти из группы", callback_data="anon:leave")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


@router.callback_query(F.data == "anon:menu")
async def cb_anon_menu(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    existing = db.get_user_anon_lobby(callback.from_user.id)
    if existing:
        members = db.get_anon_lobby_members(int(existing["id"]))
        names = ", ".join(escape(m["display_name"]) for m in members)
        await callback.message.edit_text(
            f"🎭 <b>Анонимная группа #{existing['id']}</b> ({len(members)}/{existing['target_size']})\n"
            f"Участники (имена профиля): {names}\n\n"
            "Пишите сообщения или медиа прямо сюда — бот перешлёт их всей группе без @username.",
            parse_mode="HTML",
            reply_markup=anon_lobby_keyboard(int(existing["id"]), callback.from_user.id, lang),
        )
        await callback.answer()
        return

    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="👥 3 игрока", callback_data="anon:join:3"),
                InlineKeyboardButton(text="👥 4 игрока", callback_data="anon:join:4"),
            ],
            [
                InlineKeyboardButton(text="👥 5 игроков", callback_data="anon:join:5"),
                InlineKeyboardButton(text="👥 6 игроков", callback_data="anon:join:6"),
            ],
            [InlineKeyboardButton(text="⬅️ Назад" if lang != "en" else "⬅️ Back", callback_data="menu:online")],
        ]
    )
    await callback.message.edit_text(
        "🎭 <b>Анонимная групповая игра</b>\n\n"
        "Выберите количество участников. Внутри отображаются только имена профиля (без @username), "
        "а обменяться контактами можно по кнопке с именем нужного игрока:",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data.startswith("anon:join:"))
async def cb_anon_join(callback: CallbackQuery, bot: Bot) -> None:
    if callback.message.chat.type != "private":
        await callback.answer("Откройте личные сообщения с ботом!", show_alert=True)
        return
    size = int(callback.data.split(":")[2])
    lang = lang_of(callback.from_user.id)
    lobby_id, is_full, members = db.join_or_create_anon_lobby(
        callback.from_user.id, callback.from_user.full_name, size
    )
    if not is_full:
        await callback.message.edit_text(
            f"⏳ <b>Ожидание анонимной группы #{lobby_id}</b>: {len(members)}/{size}\n"
            f"Как только соберётся {size} чел., игра начнётся автоматически!",
            parse_mode="HTML",
            reply_markup=InlineKeyboardMarkup(
                inline_keyboard=[[InlineKeyboardButton(text="🚪 Выйти" if lang != "en" else "🚪 Leave", callback_data="anon:leave")]]
            ),
        )
        await callback.answer()
        return

    names = ", ".join(escape(m["display_name"]) for m in members)
    await safe_delete(callback.message)
    for m in members:
        uid = int(m["user_id"])
        mlang = lang_of(uid)
        try:
            await bot.send_message(
                uid,
                f"🎉 <b>Анонимная группа #{lobby_id} собрана ({size}/{size})!</b>\n"
                f"Игроки: {names}\n\n"
                "Пишите сообщения, шлите медиа или жмите «Правда» / «Действие» — все увидят только ваше имя профиля. "
                "Чтобы обменяться @username с конкретным игроком, нажмите кнопку с его именем.",
                parse_mode="HTML",
                reply_markup=anon_lobby_keyboard(lobby_id, uid, mlang),
            )
        except Exception:
            pass
    await callback.answer("Группа собрана! 🎉")


@router.callback_query(F.data == "anon:leave")
async def cb_anon_leave(callback: CallbackQuery, bot: Bot) -> None:
    lobby_id, remaining = db.leave_anon_lobby(callback.from_user.id)
    lang = lang_of(callback.from_user.id)
    await safe_delete(callback.message)
    await callback.message.answer(
        "🚪 Вы вышли из анонимной группы.",
        reply_markup=main_inline_keyboard(False, lang),
    )
    if lobby_id and remaining:
        for m in remaining:
            try:
                await bot.send_message(
                    int(m["user_id"]),
                    f"🚪 <b>{escape(callback.from_user.full_name)}</b> вышел(ла) из группы.",
                    parse_mode="HTML",
                )
            except Exception:
                pass
    await callback.answer()


@router.callback_query(F.data.startswith("anon:task:"))
async def cb_anon_task(callback: CallbackQuery, bot: Bot) -> None:
    kind = callback.data.split(":")[2]
    lobby = db.get_user_anon_lobby(callback.from_user.id)
    if not lobby or lobby["status"] != "active":
        await callback.answer("Сначала соберите активную группу.", show_alert=True)
        return
    lobby_id = int(lobby["id"])
    lang = lang_of(callback.from_user.id)
    vip_active = db.is_vip(callback.from_user.id)
    pool = []
    for key in db.get_selected_categories(callback.from_user.id):
        if key in CATEGORIES and (not CATEGORIES[key]["vip"] or vip_active):
            cat = CATEGORIES[key]
            ct = EN_CAT_TITLES.get(key, cat["title"]) if lang == "en" else cat["title"]
            src = EN_CATEGORIES.get(key, {}).get(kind, cat[kind]) if lang == "en" else cat[kind]
            for item in src:
                pool.append((f"{cat['emoji']} {ct}", item["text"]))
    if not pool:
        for item in CATEGORIES["classic"][kind]:
            pool.append(("🎲 Классика", item["text"]))
    cat_label, task_text = random.choice(pool)
    kind_lbl = "🎯 ПРАВДА" if kind == "truth" else "🔥 ДЕЙСТВИЕ"
    members = db.get_anon_lobby_members(lobby_id)
    for m in members:
        uid = int(m["user_id"])
        try:
            await bot.send_message(
                uid,
                f"🎭 <b>{escape(callback.from_user.full_name)}</b> • {kind_lbl} ({cat_label})\n\n{escape(task_text)}",
                parse_mode="HTML",
                reply_markup=anon_lobby_keyboard(lobby_id, uid, lang_of(uid)),
            )
        except Exception:
            pass
    await callback.answer()


@router.callback_query(F.data.startswith("anoncontact:"))
async def cb_anon_contact_req(callback: CallbackQuery, bot: Bot) -> None:
    target_id = int(callback.data.split(":")[1])
    tlang = lang_of(target_id)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="✅ Exchange" if tlang == "en" else "✅ Обменяться",
                    callback_data=f"contacts:accept:{callback.from_user.id}",
                ),
                InlineKeyboardButton(
                    text="❌ Decline" if tlang == "en" else "❌ Отказать",
                    callback_data=f"contacts:decline:{callback.from_user.id}",
                ),
            ]
        ]
    )
    await callback.answer("⏳ Запрос на обмен контактами отправлен!", show_alert=True)
    try:
        await bot.send_message(
            target_id,
            f"🤝 Игрок <b>{escape(callback.from_user.full_name)}</b> из анонимной группы хочет обменяться контактами (@username)!",
            parse_mode="HTML",
            reply_markup=kb,
        )
    except Exception:
        pass


@router.callback_query(F.data == "support:start")
async def cb_support_start(callback: CallbackQuery, state: FSMContext) -> None:
    lang = lang_of(callback.from_user.id)
    await state.set_state(SupportForm.entering_feedback)
    await callback.message.answer(
        "💡 <b>Support & Feature Ideas</b>\nWrite your question, bug report, or idea — it will be sent straight to the creator.\n"
        f"Also join our community topic: {GROUP_INVITE_URL}"
        if lang == "en"
        else "💡 <b>Поддержка и идеи по боту</b>\nНапишите ваш вопрос, баг или предложение — что добавить в бота! Сообщение уйдёт напрямую создателю.\n"
        f"Общий чат игроков и топик поддержки: {GROUP_INVITE_URL}",
        parse_mode="HTML",
    )
    await callback.answer()


@router.message(SupportForm.entering_feedback, F.text)
async def on_support_feedback(message: Message, state: FSMContext, bot: Bot) -> None:
    await state.clear()
    lang = lang_of(message.from_user.id)
    uname = f" (@{message.from_user.username})" if message.from_user.username else ""
    text = (
        f"💡 <b>Идея / Поддержка</b>\n"
        f"От: {escape(message.from_user.full_name)}{escape(uname)} (<code>{message.from_user.id}</code>)\n\n"
        f"{escape(message.text)}"
    )
    for dest in ({db.CREATOR_ID, int(MOD_CHAT_ID)} if MOD_CHAT_ID else {db.CREATOR_ID}):
        try:
            await bot.send_message(dest, text, parse_mode="HTML")
        except Exception:
            pass
    await message.answer(
        "✅ Thanks! Sent to the creator." if lang == "en" else "✅ Спасибо! Ваше сообщение передано создателю.",
        reply_markup=reply_menu(lang) if message.chat.type == "private" else main_inline_keyboard(True, lang),
    )

@router.callback_query(F.data == "menu:home")
async def cb_home(callback: CallbackQuery) -> None:
    await safe_delete(callback.message)
    await send_home(callback.message, callback.from_user.id, callback.from_user.full_name)
    await callback.answer()


@router.callback_query(F.data == "menu:profile")
async def cb_profile(callback: CallbackQuery) -> None:
    await safe_delete(callback.message)
    await send_profile(callback.message, callback.from_user.id, callback.from_user.full_name)
    await callback.answer()


@router.callback_query(F.data == "menu:vip")
async def cb_vip(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    await safe_delete(callback.message)
    await callback.message.answer(
        ("⭐ <b>VIP 18+</b>\n\n"
     "• 1 Day: <b>25 ⭐</b>\n"
     "• 1 Month: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 6 Months: <s>4500 ⭐</s> → <b>1125 ⭐</b> (-75%)\n"
     "• 1 Year: <s>9125 ⭐</s> → <b>2281 ⭐</b> (-75%)")
    if lang == "en" else
    ("⭐ <b>VIP 18+</b>\n\n"
     "• 1 день: <b>25 ⭐</b>\n"
     "• 1 месяц: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 6 месяцев: <s>4500 ⭐</s> → <b>1125 ⭐</b> (-75%)\n"
     "• 1 год: <s>9125 ⭐</s> → <b>2281 ⭐</b> (-75%)"),
        parse_mode="HTML",
        reply_markup=vip_keyboard(lang),
    )
    await callback.answer()


@router.callback_query(F.data == "menu:categories")
async def cb_categories(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    db.ensure_user(callback.from_user.id, callback.from_user.full_name)
    await callback.message.edit_text(
        "📂 <b>Select categories:</b>" if lang == "en" else "📂 <b>Выберите категории (можно несколько сразу):</b>",
        parse_mode="HTML",
        reply_markup=categories_keyboard(callback.from_user.id, callback.message.chat.id, lang),
    )
    await callback.answer()


@router.callback_query(F.data.startswith("cat:") | F.data.startswith("offcat:"))
async def cb_toggle_category(callback: CallbackQuery) -> None:
    prefix, cat_key = callback.data.split(":", 1)
    is_offline = (prefix == "offcat")
    lang = lang_of(callback.from_user.id)
    if cat_key == "public":
        if not db.is_vip(callback.from_user.id):
            await callback.answer("VIP only ⭐", show_alert=True)
            return
    elif cat_key != "custom":
        cat = CATEGORIES.get(cat_key)
        if not cat:
            await callback.answer("Not found", show_alert=True)
            return
        if cat["vip"] and not db.is_vip(callback.from_user.id):
            await callback.answer("VIP 18+ only ⭐", show_alert=True)
            await callback.message.answer(
                f"🔒 <b>{cat['emoji']} {cat['title']}</b> — VIP:",
                parse_mode="HTML",
                reply_markup=vip_keyboard(lang),
            )
            return
    db.ensure_user(callback.from_user.id, callback.from_user.full_name)
    db.toggle_category(callback.from_user.id, cat_key)
    await callback.message.edit_reply_markup(
        reply_markup=categories_keyboard(callback.from_user.id, callback.message.chat.id, lang, offline=is_offline)
    )
    await callback.answer("✅")


@router.callback_query(F.data.startswith("pick:"))
async def cb_pick(callback: CallbackQuery) -> None:
    kind = callback.data.split(":", 1)[1]
    await safe_delete(callback.message)
    await issue_task(callback.message, callback.from_user.id, callback.from_user.full_name, kind)
    await callback.answer()


@router.callback_query(F.data == "task:done_truth")
async def cb_done_truth(callback: CallbackQuery) -> None:
    active = db.pop_active_task(callback.from_user.id, callback.message.chat.id)
    if not active:
        await callback.answer("Нет активного задания.", show_alert=True)
        return
    await safe_delete(callback.message)
    is_group = callback.message.chat.type in ("group", "supergroup")
    is_online = is_group or (db.get_partner(callback.from_user.id) is not None)
    bonus = (15 if active["is_vip"] else 10) if is_online else 0
    total = db.add_score(callback.from_user.id, callback.from_user.full_name, bonus, completed_inc=1)
    lang = lang_of(callback.from_user.id)
    msg_score = f"+{bonus} SCoins ({total} 🪙)" if is_online else "(соло/вживую — SCoins начисляются в онлайн-игре)"
    await callback.message.answer(
        f"✅ <b>{escape(callback.from_user.full_name)}</b> {msg_score}",
        parse_mode="HTML",
        reply_markup=main_inline_keyboard(is_group, lang),
    )
    await apply_chat_score_update(callback.message, callback.from_user.id, callback.from_user.full_name, bonus)
    await callback.answer()


@router.callback_query(F.data == "task:penalty")
async def cb_penalty(callback: CallbackQuery) -> None:
    active = db.pop_active_task(callback.from_user.id, callback.message.chat.id)
    if not active:
        await callback.answer("Нет активного задания.", show_alert=True)
        return
    await safe_delete(callback.message)
    total = db.add_score(callback.from_user.id, callback.from_user.full_name, -PENALTY_SPARKS, penalty_inc=1)
    lang = lang_of(callback.from_user.id)
    is_group = callback.message.chat.type in ("group", "supergroup")
    await callback.message.answer(
        f"⚡ <b>{escape(callback.from_user.full_name)}</b> -{PENALTY_SPARKS} SCoins ({total} 🪙)",
        parse_mode="HTML",
        reply_markup=main_inline_keyboard(is_group, lang),
    )
    await apply_chat_score_update(callback.message, callback.from_user.id, callback.from_user.full_name, -PENALTY_SPARKS)
    await callback.answer()


@router.message(F.photo | F.video | F.video_note | F.voice)
async def on_media(message: Message, bot: Bot) -> None:
    if message.chat.type == "private":
        partner = db.get_partner(message.from_user.id)
        if partner:
            if MOD_CHAT_ID:
                try:
                    await message.copy_to(
                        int(MOD_CHAT_ID),
                        caption=f"📥 Анонимная игра\nОт: {message.from_user.full_name} (ID: {message.from_user.id})",
                    )
                except Exception:
                    pass
            copied = await message.copy_to(partner)
            await bot.send_message(
                partner,
                "👆 Медиа от соперника",
                reply_markup=partner_msg_keyboard(message.from_user.id, copied.message_id),
            )
            return
        anon_lobby = db.get_user_anon_lobby(message.from_user.id)
        if anon_lobby and anon_lobby["status"] == "active":
            if MOD_CHAT_ID:
                try:
                    await message.copy_to(
                        int(MOD_CHAT_ID),
                        caption=f"📥 Анонимная группа #{anon_lobby['id']}\nОт: {message.from_user.full_name} (ID: {message.from_user.id})",
                    )
                except Exception:
                    pass
            for m in db.get_anon_lobby_members(int(anon_lobby["id"])):
                uid = int(m["user_id"])
                if uid != message.from_user.id:
                    try:
                        await message.copy_to(uid)
                        await bot.send_message(uid, f"🎭 Медиа от <b>{escape(message.from_user.full_name)}</b>", parse_mode="HTML")
                    except Exception:
                        pass
            return

    active = db.pop_active_task(message.from_user.id, message.chat.id)
    if not active:
        if MOD_CHAT_ID and message.chat.id != int(MOD_CHAT_ID):
            try:
                mod_kb = InlineKeyboardMarkup(inline_keyboard=[[
                    InlineKeyboardButton(text="🚫 Бан", callback_data=f"modban:{message.from_user.id}:1"),
                    InlineKeyboardButton(text="✅ Ок", callback_data=f"modban:{message.from_user.id}:0"),
                ]])
                await message.copy_to(
                    int(MOD_CHAT_ID),
                    caption=f"📥 Медиа в боте\nОт: {message.from_user.full_name} (ID: {message.from_user.id})",
                    reply_markup=mod_kb,
                )
            except Exception as e:
                logging.warning(f"Mod copy error: {e}")
        return

    media_type, file_id = (
        ("photo", message.photo[-1].file_id) if message.photo else
        ("video", message.video.file_id) if message.video else
        ("video_note", message.video_note.file_id) if message.video_note else
        ("voice", message.voice.file_id)
    )
    sub_id = db.save_submission(
        message.from_user.id, message.from_user.full_name, message.chat.id, media_type, file_id, active["task_text"]
    )
    if MOD_CHAT_ID:
        try:
            mod_kb = InlineKeyboardMarkup(inline_keyboard=[[
                InlineKeyboardButton(text="🚫 Бан", callback_data=f"modban:{message.from_user.id}:1"),
                InlineKeyboardButton(text="✅ Ок", callback_data=f"modban:{message.from_user.id}:0"),
            ]])
            await message.copy_to(
                int(MOD_CHAT_ID),
                caption=f"📥 Медиа-отчёт ({media_type})\nОт: {message.from_user.full_name} (ID: {message.from_user.id})\nЗадание: {active['task_text'][:120]}",
                reply_markup=mod_kb,
            )
        except Exception as e:
            logging.warning(f"Mod forward error: {e}")

    is_online = message.chat.type in ("group", "supergroup") or (db.get_partner(message.from_user.id) is not None)
    bonus = (15 if active["is_vip"] else 10) if is_online else 0
    total = db.add_score(message.from_user.id, message.from_user.full_name, bonus, completed_inc=1)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="🚨 Пожаловаться / Report", callback_data=f"report:{sub_id}")],
            [
                InlineKeyboardButton(text="🎯 Правда / Truth", callback_data="pick:truth"),
                InlineKeyboardButton(text="🔥 Действие / Dare", callback_data="pick:dare"),
            ],
        ]
    )
    await message.reply(
        f"✅ <b>{escape(message.from_user.full_name)}</b> +{bonus} SCoins ({total} 🪙)",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await apply_chat_score_update(message, message.from_user.id, message.from_user.full_name, bonus)


@router.message(F.chat.type == "private", F.text)
async def on_private_text(message: Message, bot: Bot) -> None:
    partner = db.get_partner(message.from_user.id)
    if partner:
        await bot.send_message(
            partner,
            f"💬 Соперник: {message.text}",
            reply_markup=partner_msg_keyboard(message.from_user.id, message.message_id),
        )
        return
    anon_lobby = db.get_user_anon_lobby(message.from_user.id)
    if anon_lobby and anon_lobby["status"] == "active":
        lobby_id = int(anon_lobby["id"])
        for m in db.get_anon_lobby_members(lobby_id):
            uid = int(m["user_id"])
            if uid != message.from_user.id:
                try:
                    await bot.send_message(
                        uid,
                        f"🎭 <b>{escape(message.from_user.full_name)}</b>: {escape(message.text)}",
                        parse_mode="HTML",
                        reply_markup=anon_lobby_keyboard(lobby_id, uid, lang_of(uid)),
                    )
                except Exception:
                    pass
        return
    await send_home(message, message.from_user.id, message.from_user.full_name)


@router.callback_query(F.data.startswith("report:"))
async def cb_report(callback: CallbackQuery, bot: Bot) -> None:
    sub_id = int(callback.data.split(":", 1)[1])
    sub = db.mark_reported(sub_id)
    target = int(MOD_CHAT_ID) if MOD_CHAT_ID else db.CREATOR_ID
    if sub:
        cnt, autoban = db.increment_reports_and_autoban(int(sub['user_id']), threshold=3)
        note = " 🚫 АВТОБЛОК (3+ жалобы)!" if autoban else f" (жалоб: {cnt}/3)"
        try:
            await bot.send_message(target, f"🚨 Жалоба на отчёт #{sub_id} от {sub['user_name']} ({sub['user_id']}){note}")
        except Exception:
            pass
    await callback.answer("Отправлено на модерацию.", show_alert=True)


@router.callback_query(F.data.startswith("report_msg:"))
async def cb_report_msg(callback: CallbackQuery, bot: Bot) -> None:
    target = int(MOD_CHAT_ID) if MOD_CHAT_ID else db.CREATOR_ID
    try:
        await bot.send_message(target, f"🚨 Жалоба в случайной игре: {callback.data}")
    except Exception:
        pass
    await callback.answer("Отправлено на модерацию.", show_alert=True)


@router.callback_query(F.data.startswith("buy:"))
async def cb_buy(callback: CallbackQuery) -> None:
    plan = callback.data.split(":", 1)[1]
    if plan == "day":
        title, amount, payload = "Spark VIP 18+ (1 день)", 25, "vip_day"
    elif plan == "month":
        title, amount, payload = "Spark VIP 18+ (1 мес: 188 ⭐ вместо 750 ⭐, -75%)", 188, "vip_month"
    elif plan == "halfyear":
        title, amount, payload = "Spark VIP 18+ (6 мес: 1125 ⭐ вместо 4500 ⭐, -75%)", 1125, "vip_halfyear"
    else:
        title, amount, payload = "Spark VIP 18+ (1 год: 2281 ⭐ вместо 9125 ⭐, -75%)", 2281, "vip_year"

    await callback.message.answer_invoice(
        title=title,
        description="VIP 18+ Spark: Truth or Dare",
        payload=payload,
        currency="XTR",
        prices=[LabeledPrice(label=title, amount=amount)],
    )
    await callback.answer()


@router.pre_checkout_query()
async def on_pre_checkout(query: PreCheckoutQuery) -> None:
    await query.answer(ok=True)


@router.message(F.successful_payment)
async def on_payment_success(message: Message, bot: Bot) -> None:
    payload = message.successful_payment.invoice_payload
    db.record_star_payment(message.from_user.id, message.successful_payment.total_amount, payload)
    lang = lang_of(message.from_user.id)
    if payload.startswith("gift_vip:"):
        _, partner_s, days_s = payload.split(":")
        partner_id = int(partner_s)
        days = int(days_s)
        until = db.grant_vip(partner_id, "VIP Gift", days)
        await message.answer(f"🎁 Подарок отправлен! Вы подарили напарнику VIP на {days} дн.")
        try:
            await bot.send_message(
                partner_id,
                f"🎁 <b>Вам подарили VIP-статус на {days} дн.!</b>\n🎉 Поздравляем, вы VIP-персона (до {until.strftime('%d.%m.%Y %H:%M')})!",
                parse_mode="HTML",
            )
        except Exception:
            pass
        return

    days = 365 if payload == "vip_year" else (180 if payload == "vip_halfyear" else (30 if payload == "vip_month" else 1))
    until = db.grant_vip(message.from_user.id, message.from_user.full_name, days)
    await message.answer(
        f"🎉 <b>{'Congratulations, you are a VIP!' if lang == 'en' else 'Поздравляем, вы VIP-персона!'}</b>\n\n"
        f"{'Active until' if lang == 'en' else 'Активно до'}: <b>{until.strftime('%d.%m.%Y %H:%M')}</b>.",
        parse_mode="HTML",
        reply_markup=categories_keyboard(message.from_user.id, message.chat.id, lang),
    )


async def configure_bot_profile(bot: Bot) -> None:
    for coro in (
        bot.set_my_short_description(
            "✨ Spark: Truth or Dare | Правда или действие 18+ — игра для компаний, чатов и знакомств!"
        ),
        bot.set_my_description(
            "Spark: Truth or Dare — Правда или действие для компаний, групповых чатов и анонимного поиска пары (18+).\n\n"
            "• 10 категорий (Классика, Вечеринка, Романтика, Философия, Ржака, Голосовые/Кружочки, Экстрим, Хардкор, Интим 18+)\n"
            "• Выбор языка RU/EN, режим 2 игрока или компания 3+, Spark Store 🪙\n"
            "• Партии на SCoins, дуэли, премодерация заданий и анонимный чат с реакциями"
        ),
        bot.set_my_commands(
            [
                BotCommand(command="start", description="Меню и кнопки / Menu"),
                BotCommand(command="play", description="Начать игру в чате / Play"),
            ]
        ),
        bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(
                text="🔥 Mini App",
                web_app=WebAppInfo(url=get_webapp_url()),
            )
        ),
    ):
        try:
            await coro
        except Exception as e:
            logging.warning(f"Profile config skip: {e}")


async def cleanup_stale_sessions_loop() -> None:
    while True:
        try:
            res = db.cleanup_stale_sessions()
            if any(res.values()):
                logging.info(f"Stale cleanup: {res}")
        except Exception as e:
            logging.warning(f"Stale cleanup error: {e}")
        await asyncio.sleep(900)


async def main() -> None:
    if not BOT_TOKEN:
        raise RuntimeError("Укажите BOT_TOKEN в файле .env")
    db.init_db()
    bot = Bot(token=BOT_TOKEN)
    await configure_bot_profile(bot)
    dp = Dispatcher(storage=MemoryStorage())
    dp.include_router(router)
    cleanup_task = asyncio.create_task(cleanup_stale_sessions_loop())

    webhook_base = get_webapp_url()

    from aiohttp import web
    from pathlib import Path

    webapp_file = Path(__file__).resolve().parent / "webapp" / "index.html"
    spark_css_file = Path(__file__).resolve().parent / "webapp" / "spark.css"
    spark_js_file = Path(__file__).resolve().parent / "webapp" / "spark.js"
    mascot_file = Path(__file__).resolve().parent / "webapp" / "spark-mascot.jpg"
    mascot_png = Path(__file__).resolve().parent / "webapp" / "spark-mascot.png"

    async def handle_index(request: web.Request) -> web.Response:
        if webapp_file.exists():
            return web.FileResponse(webapp_file)
        return web.Response(text="Spark Mini App")

    async def handle_spark_css(request: web.Request) -> web.Response:
        if spark_css_file.exists():
            return web.FileResponse(spark_css_file)
        return web.Response(status=404)

    async def handle_spark_js(request: web.Request) -> web.Response:
        if spark_js_file.exists():
            return web.FileResponse(spark_js_file)
        return web.Response(status=404)

    async def handle_mascot(request: web.Request) -> web.Response:
        if mascot_file.exists():
            return web.FileResponse(mascot_file)
        return web.Response(status=404)

    async def handle_mascot_png(request: web.Request) -> web.Response:
        if mascot_png.exists():
            return web.FileResponse(mascot_png)
        return web.Response(status=404)

    async def handle_api_task(request: web.Request) -> web.Response:
        cat = request.query.get("cat", "classic")
        kind = request.query.get("kind", "truth")
        uid = int(request.query.get("user_id", "0") or 0)
        if cat not in CATEGORIES:
            cat = "classic"
        if kind not in ("truth", "dare"):
            kind = "truth"
        if CATEGORIES[cat]["vip"] and not db.is_vip(uid):
            return web.json_response({
                "category": cat,
                "kind": kind,
                "locked": True,
                "text": "🔒 Категория «" + CATEGORIES[cat]["title"] + "» открывается с VIP 18+. Активируйте VIP в Store за 2500 🪙 или в боте!",
            })
        item = random.choice(CATEGORIES[cat][kind])
        return web.json_response({"category": cat, "kind": kind, "locked": False, "text": item["text"]})

    async def handle_api_profile(request: web.Request) -> web.Response:
        uid = int(request.query.get("user_id", "0") or 0)
        name = request.query.get("name", "Player")
        if not uid:
            return web.json_response({"score": 0, "vip": False, "title": ""})
        row = db.get_user_profile(uid, name)
        return web.json_response({
            "score": int(row["score"]),
            "vip": db.is_vip(uid),
            "title": row["custom_title"] or "",
        })

    async def handle_api_complete(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0))
        name = str(data.get("name", "Player"))
        ok = bool(data.get("ok", True))
        if not uid:
            return web.json_response({"score": 0})
        delta = 10 if ok else -PENALTY_SPARKS
        score = db.add_score(uid, name, delta, completed_inc=(1 if ok else 0), penalty_inc=(0 if ok else 1))
        return web.json_response({"score": score})

    async def handle_api_shop(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0))
        name = str(data.get("name", "Player"))
        item_key = str(data.get("item_key", ""))
        cost = int(data.get("cost", 0))
        ok, balance, _ = db.buy_shop_item(uid, name, item_key, cost)
        return web.json_response({"ok": ok, "score": balance})

    async def handle_api_custom(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0))
        kind = str(data.get("kind", "truth"))
        text = str(data.get("text", "")).strip()
        if uid and text and kind in ("truth", "dare"):
            db.add_custom_task(uid, uid, kind, text)
        return web.json_response({"ok": True})

    app = web.Application()
    app.router.add_get("/", handle_index)
    app.router.add_get("/spark.css", handle_spark_css)
    app.router.add_get("/spark.js", handle_spark_js)
    app.router.add_get("/spark-mascot.jpg", handle_mascot)
    app.router.add_get("/spark-mascot.png", handle_mascot_png)
    app.router.add_get("/api/task", handle_api_task)
    app.router.add_get("/api/profile", handle_api_profile)
    app.router.add_post("/api/complete", handle_api_complete)
    app.router.add_post("/api/shop", handle_api_shop)
    app.router.add_post("/api/custom", handle_api_custom)

    try:
        if webhook_base and (os.getenv("WEBHOOK_URL") or os.getenv("RAILWAY_PUBLIC_DOMAIN")):
            from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application

            webhook_path = "/webhook"
            await bot.set_webhook(f"{webhook_base}{webhook_path}")
            SimpleRequestHandler(dispatcher=dp, bot=bot).register(app, path=webhook_path)
            setup_application(app, dp, bot=bot)
            runner = web.AppRunner(app)
            await runner.setup()
            port = int(os.getenv("PORT", "8080"))
            await web.TCPSite(runner, "0.0.0.0", port).start()
            logging.info(f"Webhook + Mini App server started on 0.0.0.0:{port}")
            await asyncio.Event().wait()
        else:
            runner = web.AppRunner(app)
            await runner.setup()
            port = int(os.getenv("PORT", "8080"))
            await web.TCPSite(runner, "0.0.0.0", port).start()
            logging.info(f"Mini App server started on 0.0.0.0:{port} (polling mode)")
            await bot.delete_webhook(drop_pending_updates=False)
            await dp.start_polling(bot)
    finally:
        cleanup_task.cancel()


if __name__ == "__main__":
    asyncio.run(main())
