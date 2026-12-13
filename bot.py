from __future__ import annotations

import asyncio
from collections import deque
import hashlib
import hmac
import json
import logging
import os
import random
import secrets
import string
import time
import tasks_extended
from datetime import date
from html import escape
from urllib.parse import parse_qsl

from aiogram import BaseMiddleware, Bot, Dispatcher, F, Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import (
    BotCommand,
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    InlineQuery,
    InlineQueryResultArticle,
    InputTextMessageContent,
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
from tasks_social import CONVERSATION_TWISTS, CONVERSATION_TWISTS_EN

load_dotenv()
BOT_TOKEN = os.getenv("BOT_TOKEN", "")
MOD_CHAT_ID = os.getenv("MOD_CHAT_ID", "-1005987835641").strip()
BOT_USERNAME = "pravda_deistvie_game_bot"

GROUP_INVITE_URL = "https://t.me/+BOFcZVv8szhkYmVk"
NEWS_CHANNEL_URL = "https://t.me/+iz0jBxU7rBE5ZmZk"

logging.basicConfig(level=logging.INFO)
router = Router()


class ActivityMiddleware(BaseMiddleware):
    async def __call__(self, handler, event, data):
        user = getattr(event, "from_user", None)
        if user and not getattr(user, "is_bot", False):
            try:
                db.touch_user(user.id, user.full_name, user.username)
            except Exception:
                pass
        return await handler(event, data)


router.message.outer_middleware(ActivityMiddleware())
router.callback_query.outer_middleware(ActivityMiddleware())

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
    "flags": "Red & Green Flags",
    "late_night": "Late Night Talk",
    "dilemmas": "Wild Dilemmas",
    "flirt_chemistry": "Flirt & Chemistry",
    "voice_tasks": "Voice & Video Circles",
    "extreme": "Extreme",
    "hardcore": "Hardcore",
    "intimate_18": "Intimate 18+",
}

COMPAT_QUESTIONS = [
    {
        "q": "Идеальный вечер вдвоём — это…",
        "q_en": "Your ideal evening together is…",
        "a": "🍕 Уют дома, плед, кино и долгий разговор",
        "b": "🌃 Ночной город, спонтанный бар и приключения",
        "a_en": "🍕 Cozy night in with movies & deep talk",
        "b_en": "🌃 Late-night city drive & spontaneous bar",
        "bond": "Обсудите прямо сейчас: куда вы реально выберетесь или что устроите в ближайший свободный вечер?",
    },
    {
        "q": "Когда между вами возникает напряжение или спор:",
        "q_en": "When tension or an argument comes up:",
        "a": "⚡ Сразу проговорить всё прямо и эмоционально",
        "b": "🌙 Выдохнуть 20 минут в тишине и обсудить спокойно",
        "a_en": "⚡ Say everything straight out right away",
        "b_en": "🌙 Cool down for 20 minutes, then talk calmly",
        "bond": "Договоритесь на берегу: какой сигнал вы будете подавать друг другу, если эмоции зашкаливают?",
    },
    {
        "q": "Комфортный ритм общения в течение дня:",
        "q_en": "Your ideal texting rhythm during the day:",
        "a": "💬 На связи весь день: кружочки, мемы и голосовые",
        "b": "🔥 Редко днём, но вечером 100% внимания друг другу",
        "a_en": "💬 Texting, voice notes & memes all day",
        "b_en": "🔥 Busy by day, 100% undivided focus at night",
        "bond": "Признайтесь друг другу: что в переписке радует вас сильнее всего, а что быстро утомляет?",
    },
    {
        "q": "Отношение к безумным идеям и авантюрам:",
        "q_en": "How do you handle wild ideas & spontaneity:",
        "a": "✈️ Собраться за 40 минут и сорваться без плана",
        "b": "🗺 Продумать маршрут, детали и красивый комфорт",
        "a_en": "✈️ Pack in 40 minutes and just go",
        "b_en": "🗺 Plan the route, aesthetics & comfort",
        "bond": "Придумайте за 1 минуту одну авантюру, где спонтанность одного соединится с комфортом другого!",
    },
    {
        "q": "Что включает искру и притяжение быстрее всего:",
        "q_en": "What sparks attraction fastest for you:",
        "a": "🧠 Острый ум, дерзкий юмор и подколы",
        "b": "❤️ Тёплая забота, взгляд и тактильная близость",
        "a_en": "🧠 Sharp wit, banter & playful teasing",
        "b_en": "❤️ Warm care, eye contact & closeness",
        "bond": "Скажите друг другу честно: что именно первым зацепило ваше внимание в собеседнике?",
    },
]

_RECENT_TASKS: dict[int, deque[str]] = {}
_WEB_ISSUED_TASKS: dict[str, tuple[int, bool, float]] = {}
_TRAP_CARDS: dict[str, list[dict]] = {}


def _issue_web_task(uid: int, is_vip_task: bool) -> str:
    now_m = time.monotonic()
    if len(_WEB_ISSUED_TASKS) > 3000:
        cutoff = now_m - 3600
        stale = [k for k, v in _WEB_ISSUED_TASKS.items() if v[2] < cutoff]
        for k in stale:
            _WEB_ISSUED_TASKS.pop(k, None)
        if len(_WEB_ISSUED_TASKS) > 3500:
            _WEB_ISSUED_TASKS.clear()
    tid = secrets.token_hex(8)
    _WEB_ISSUED_TASKS[tid] = (uid, is_vip_task, now_m)
    return tid


def _verify_tma_user(request, fallback_uid: int, fallback_name: str) -> tuple[int | None, str | None]:
    """Криптографическая проверка Telegram WebApp initData (HMAC-SHA256)."""
    raw = request.headers.get("X-Telegram-Init-Data", "").strip()
    if not raw:
        auth_h = request.headers.get("Authorization", "").strip()
        if auth_h.lower().startswith("tma "):
            raw = auth_h[4:].strip()
    if not raw or not BOT_TOKEN:
        return fallback_uid, fallback_name
    try:
        parsed = dict(parse_qsl(raw, keep_blank_values=True))
        got_hash = parsed.pop("hash", "")
        if not got_hash:
            return None, None
        data_check = "\n".join(f"{k}={v}" for k, v in sorted(parsed.items()))
        secret_key = hmac.new(b"WebAppData", BOT_TOKEN.encode("utf-8"), hashlib.sha256).digest()
        calc_hash = hmac.new(secret_key, data_check.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(calc_hash, got_hash):
            return None, None
        auth_date = int(parsed.get("auth_date", "0") or 0)
        if auth_date <= 0 or (time.time() - auth_date) > 86400:
            return None, None
        u_raw = parsed.get("user", "")
        if u_raw:
            u = json.loads(u_raw)
            v_uid = int(u.get("id", 0) or 0)
            v_name = str(u.get("first_name") or u.get("username") or fallback_name)[:48]
            if v_uid > 0:
                return v_uid, v_name
        return fallback_uid, fallback_name
    except Exception:
        return None, None


def fmt_num(n: int) -> str:
    return f"{int(n):,}".replace(",", " ")


def pick_non_repeating(scope_id: int, pool: list, text_fn=lambda x: x):
    """Выбирает карточку без повторов последних 28 заданий для данного игрока/чата."""
    if not pool:
        raise ValueError("Empty task pool")
    if len(_RECENT_TASKS) > 2000:
        _RECENT_TASKS.clear()
    hist = _RECENT_TASKS.get(scope_id)
    if hist is None:
        hist = deque(maxlen=28)
        _RECENT_TASKS[scope_id] = hist
    fresh = [item for item in pool if text_fn(item) not in hist]
    chosen = random.choice(fresh if fresh else pool)
    hist.append(text_fn(chosen))
    return chosen


def pick_twist(kind: str, lang: str = "ru") -> str:
    src = CONVERSATION_TWISTS_EN if lang == "en" else CONVERSATION_TWISTS
    arr = src.get("truth" if kind == "truth" else "dare", src["truth"])
    return random.choice(arr)


def compat_verdict(pct: int, lang: str = "ru") -> str:
    if lang == "en":
        if pct >= 90:
            return "💘 Soulmate Frequency"
        if pct >= 78:
            return "🔥 Magnetic Chemistry"
        if pct >= 65:
            return "✨ Explosive Balance"
        return "⚡ Opposites Attract"
    if pct >= 90:
        return "💘 Редкий резонанс на одной волне"
    if pct >= 78:
        return "🔥 Магнитная химия и живой интерес"
    if pct >= 65:
        return "✨ Идеальный баланс сходств и контрастов"
    return "⚡ Притяжение противоположностей"


class CustomTaskForm(StatesGroup):
    choosing_scope = State()
    choosing_kind = State()
    entering_text = State()


class ConfessionForm(StatesGroup):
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
        return "Rookie"
    if is_vip and completed >= 20:
        return "👑 Легенда 18+"
    if completed >= 30:
        return "🔥 Король вечеринки"
    if completed >= 15:
        return "🎭 Мастер правды"
    if completed >= 5:
        return "⚡ Смелый игрок"
    return "Новичок"


def lang_of(user_id: int) -> str:
    return db.get_user_lang(user_id) or "ru"


def reply_menu(lang: str = "ru") -> ReplyKeyboardMarkup:
    webapp_url = get_webapp_url()
    if lang == "en":
        kb = []
        if webapp_url:
            kb.append([KeyboardButton(text="⚡ Play SPARK", web_app=WebAppInfo(url=webapp_url))])
        kb.extend([
            [KeyboardButton(text="🎲 Quick Card"), KeyboardButton(text="🌐 Online 1v1")],
            [KeyboardButton(text="👤 Profile"), KeyboardButton(text="💎 Store & VIP")],
        ])
        ph = "Launch SPARK or tap Quick Card..."
    else:
        kb = []
        if webapp_url:
            kb.append([KeyboardButton(text="⚡ Играть в SPARK", web_app=WebAppInfo(url=webapp_url))])
        kb.extend([
            [KeyboardButton(text="🎲 Быстрая карта"), KeyboardButton(text="🌐 Онлайн 1v1")],
            [KeyboardButton(text="👤 Профиль"), KeyboardButton(text="💎 Магазин & VIP")],
        ])
        ph = "Откройте SPARK или выберите действие..."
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
                [InlineKeyboardButton(text="✦ Truth", callback_data="pick:truth"), InlineKeyboardButton(text="🔥 Dare", callback_data="pick:dare")],
                [InlineKeyboardButton(text="✅ Ready Check", callback_data="grp:ready_prompt"), InlineKeyboardButton(text="🎲 Random Ready", callback_data="grp:random")],
                [InlineKeyboardButton(text="📂 Decks", callback_data="menu:categories"), InlineKeyboardButton(text="⚔️ Duel", callback_data="duel:start")],
                [InlineKeyboardButton(text="🏆 Chat Leaders", callback_data="menu:chat_leaders"), InlineKeyboardButton(text="🏁 Match Goal", callback_data="game:menu")],
            ])
        return InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="✦ Правда", callback_data="pick:truth"), InlineKeyboardButton(text="🔥 Действие", callback_data="pick:dare")],
            [InlineKeyboardButton(text="✅ Кто играет?", callback_data="grp:ready_prompt"), InlineKeyboardButton(text="🎲 Случайный игрок", callback_data="grp:random")],
            [InlineKeyboardButton(text="📂 Колоды", callback_data="menu:categories"), InlineKeyboardButton(text="⚔️ Дуэль", callback_data="duel:start")],
            [InlineKeyboardButton(text="🏆 Лидеры чата", callback_data="menu:chat_leaders"), InlineKeyboardButton(text="🏁 Цель партии", callback_data="game:menu")],
        ])

    webapp_url = get_webapp_url()
    sep = "&" if (webapp_url and "?" in webapp_url) else "?"
    arena_url = f"{webapp_url}{sep}startapp=tab_arena" if webapp_url else ""
    if lang == "en":
        arena_row = [
            InlineKeyboardButton(text="⚔️ Arena 1v1", web_app=WebAppInfo(url=arena_url)) if arena_url else InlineKeyboardButton(text="⚔️ Arena 1v1", callback_data="menu:online"),
            InlineKeyboardButton(text="🌐 Online Match", callback_data="menu:online"),
        ]
        rows = [
            [
                InlineKeyboardButton(text="✦ Truth", callback_data="pick:truth"),
                InlineKeyboardButton(text="◈ Random", callback_data="pick:random"),
                InlineKeyboardButton(text="🔥 Dare", callback_data="pick:dare"),
            ],
            arena_row,
            [
                InlineKeyboardButton(text="📂 Decks", callback_data="menu:categories"),
                InlineKeyboardButton(text="📱 Company", callback_data="offline:start"),
            ],
            [
                InlineKeyboardButton(text="🎁 Bonus", callback_data="menu:bonus"),
                InlineKeyboardButton(text="👑 VIP 18+", callback_data="menu:vip"),
                InlineKeyboardButton(text="👤 Profile", callback_data="menu:profile"),
            ],
        ]
        if webapp_url:
            rows.insert(0, [InlineKeyboardButton(text="⚡ Open SPARK Mini App", web_app=WebAppInfo(url=webapp_url))])
        return InlineKeyboardMarkup(inline_keyboard=rows)
    arena_row = [
        InlineKeyboardButton(text="⚔️ Арена 1v1", web_app=WebAppInfo(url=arena_url)) if arena_url else InlineKeyboardButton(text="⚔️ Арена 1v1", callback_data="menu:online"),
        InlineKeyboardButton(text="🌐 Онлайн-поиск", callback_data="menu:online"),
    ]
    rows = [
        [
            InlineKeyboardButton(text="✦ Правда", callback_data="pick:truth"),
            InlineKeyboardButton(text="◈ Случайно", callback_data="pick:random"),
            InlineKeyboardButton(text="🔥 Действие", callback_data="pick:dare"),
        ],
        arena_row,
        [
            InlineKeyboardButton(text="📂 Колоды", callback_data="menu:categories"),
            InlineKeyboardButton(text="📱 Компания", callback_data="offline:start"),
        ],
        [
            InlineKeyboardButton(text="🎁 Бонус", callback_data="menu:bonus"),
            InlineKeyboardButton(text="👑 VIP 18+", callback_data="menu:vip"),
            InlineKeyboardButton(text="👤 Профиль", callback_data="menu:profile"),
        ],
    ]
    if webapp_url:
        rows.insert(0, [InlineKeyboardButton(text="⚡ Открыть SPARK Mini App", web_app=WebAppInfo(url=webapp_url))])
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
            text="🔄 Reroll" if lang == "en" else "🔄 Другая",
            callback_data="task:reroll",
        )
    )
    row1.append(
        InlineKeyboardButton(
            text=f"⚡ Skip (-{PENALTY_SPARKS})" if lang == "en" else f"⚡ Пас (-{PENALTY_SPARKS})",
            callback_data="task:penalty",
        )
    )
    return InlineKeyboardMarkup(
        inline_keyboard=[
            row1,
            [
                InlineKeyboardButton(
                    text="💬 Conversation Twist (2x Fun)" if lang == "en" else "💬 Поворот для двоих (на общение)",
                    callback_data=f"task:twist:{kind}",
                )
            ],
            [
                InlineKeyboardButton(text="🎯 Truth" if lang == "en" else "🎯 Ещё Правда", callback_data="pick:truth"),
                InlineKeyboardButton(text="🎲 Random" if lang == "en" else "🎲 Случайно", callback_data="pick:random"),
                InlineKeyboardButton(text="🔥 Dare" if lang == "en" else "🔥 Ещё Действие", callback_data="pick:dare"),
            ],
            [InlineKeyboardButton(text="📂 Categories" if lang == "en" else "📂 Категории", callback_data="menu:categories")],
        ]
    )


def vip_keyboard(lang: str = "ru") -> InlineKeyboardMarkup:
    if lang == "en":
        rows = [
            [InlineKeyboardButton(text="👑 1 Year — 1 499 ⭐ (-84% BEST)", callback_data="buy:year")],
            [InlineKeyboardButton(text="💎 6 Months — 999 ⭐ (-78%)", callback_data="buy:halfyear")],
            [InlineKeyboardButton(text="🪙 1 Month — 188 ⭐ (-75%)", callback_data="buy:month")],
            [InlineKeyboardButton(text="🔥 1 Day — 25 ⭐", callback_data="buy:day")],
            [InlineKeyboardButton(text="⬅️ Back", callback_data="menu:home")],
        ]
    else:
        rows = [
            [InlineKeyboardButton(text="👑 1 год — 1 499 ⭐ (-84% ЛУЧШАЯ)", callback_data="buy:year")],
            [InlineKeyboardButton(text="💎 6 месяцев — 999 ⭐ (-78%)", callback_data="buy:halfyear")],
            [InlineKeyboardButton(text="🪙 1 месяц — 188 ⭐ (-75%)", callback_data="buy:month")],
            [InlineKeyboardButton(text="🔥 1 день — 25 ⭐", callback_data="buy:day")],
            [InlineKeyboardButton(text="⬅️ Назад", callback_data="menu:home")],
        ]
    return InlineKeyboardMarkup(inline_keyboard=rows)


def shop_keyboard(lang: str = "ru") -> InlineKeyboardMarkup:
    if lang == "en":
        rows = [
            [InlineKeyboardButton(text="👑 VIP 1 Day — 2500 🪙", callback_data="shop:vip_day:2500")],
            [InlineKeyboardButton(text="🧊 Streak Freeze — 250 🪙", callback_data="shop:freeze:250")],
            [InlineKeyboardButton(text="⚡ Remove 1 Penalty — 150 🪙", callback_data="shop:unpenalty:150")],
            [InlineKeyboardButton(text="🔥 Title «Spark» — 1500 🪙", callback_data="shop:title_spark:1500")],
            [InlineKeyboardButton(text="⚡ Title «Volt» — 3000 🪙", callback_data="shop:title_volt:3000")],
            [InlineKeyboardButton(text="👑 Title «Legend» — 4500 🪙", callback_data="shop:title_legend:4500")],
            [InlineKeyboardButton(text="💎 Title «Diamond» — 7500 🪙", callback_data="shop:title_diamond:7500")],
            [InlineKeyboardButton(text="😈 Title «Temptation» — 12000 🪙", callback_data="shop:title_tempt:12000")],
            [InlineKeyboardButton(text="🪙 +500 SCoins — 10 ⭐", callback_data="buy:coins_500"), InlineKeyboardButton(text="🪙 +1500 SCoins — 30 ⭐", callback_data="buy:coins_1500")],
            [InlineKeyboardButton(text="🪙 +5000 SCoins — 100 ⭐", callback_data="buy:coins_5000"), InlineKeyboardButton(text="🪙 +12000 SCoins — 240 ⭐", callback_data="buy:coins_12000")],
            [InlineKeyboardButton(text="⬅️ Menu", callback_data="menu:home")],
        ]
    else:
        rows = [
            [InlineKeyboardButton(text="👑 VIP на 1 день — 2500 🪙", callback_data="shop:vip_day:2500")],
            [InlineKeyboardButton(text="🧊 Заморозка серии — 250 🪙", callback_data="shop:freeze:250")],
            [InlineKeyboardButton(text="⚡ Снять 1 штраф — 150 🪙", callback_data="shop:unpenalty:150")],
            [InlineKeyboardButton(text="🔥 Титул «Огонёк» — 1500 🪙", callback_data="shop:title_spark:1500")],
            [InlineKeyboardButton(text="⚡ Титул «Искра» — 3000 🪙", callback_data="shop:title_volt:3000")],
            [InlineKeyboardButton(text="👑 Титул «Легенда» — 4500 🪙", callback_data="shop:title_legend:4500")],
            [InlineKeyboardButton(text="💎 Титул «Алмаз» — 7500 🪙", callback_data="shop:title_diamond:7500")],
            [InlineKeyboardButton(text="😈 Титул «Соблазн» — 12000 🪙", callback_data="shop:title_tempt:12000")],
            [InlineKeyboardButton(text="🪙 +500 SCoins — 10 ⭐", callback_data="buy:coins_500"), InlineKeyboardButton(text="🪙 +1500 SCoins — 30 ⭐", callback_data="buy:coins_1500")],
            [InlineKeyboardButton(text="🪙 +5000 SCoins — 100 ⭐", callback_data="buy:coins_5000"), InlineKeyboardButton(text="🪙 +12000 SCoins — 240 ⭐", callback_data="buy:coins_12000")],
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
                    InlineKeyboardButton(text="💘 Compatibility Test", callback_data="compat:start_pair"),
                    InlineKeyboardButton(text="⚡ Icebreaker", callback_data="match:quick"),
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
                InlineKeyboardButton(text="💘 Наша совместимость", callback_data="compat:start_pair"),
                InlineKeyboardButton(text="⚡ Вопрос на сближение", callback_data="match:quick"),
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


async def ensure_ready(message: Message, user_id: int, name: str, username: str | None = None) -> str | None:
    if username is None and hasattr(message, "from_user") and message.from_user:
        if not getattr(message.from_user, "is_bot", False) and message.from_user.id == user_id:
            username = message.from_user.username
    db.ensure_user(user_id, name, username)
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


def format_pulse_banner(pulse: dict, lang: str = "ru") -> str:
    online_s = fmt_num(pulse["online_users"])
    total_s = fmt_num(pulse["total_users"])
    live_waiting = pulse.get("waiting_1v1", 0) + sum(pulse.get("waiting_by_size", {}).values())
    if lang == "en":
        base = f"🟢 Online now: <b>{online_s}</b>  •  👥 Total players: <b>{total_s}</b>"
        if live_waiting > 0:
            base += f"\n🔎 Looking for game right now: <b>{live_waiting}</b>"
        return base
    base = f"🟢 Сейчас онлайн: <b>{online_s}</b>  •  👥 Всего в Spark: <b>{total_s}</b>"
    if live_waiting > 0:
        base += f"\n🔎 Ищут компанию прямо сейчас: <b>{live_waiting}</b>"
    return base


async def send_home(message: Message, user_id: int, name: str, username: str | None = None) -> None:
    lang = await ensure_ready(message, user_id, name, username)
    if not lang:
        return
    is_group = message.chat.type in ("group", "supergroup")
    row = db.get_user_profile(user_id, name)
    vip_str = db.get_vip_until(user_id)
    pulse = db.get_live_pulse()
    mode_lbl = {"duo": "👥 2 игрока / Duo", "group": "🎉 Компания 3+ / Group", "both": "🎲 Любой / Any"}.get(row["game_mode"], "🎲 Any")
    if lang == "en":
        vip_line = f"👑 Status: <b>{vip_str}</b>" if vip_str else "🔒 VIP 18+: inactive"
        text = (
            "⚡ <b>Spark — Truth or Dare</b>\n"
            f"{format_pulse_banner(pulse, lang)}\n\n"
            f"📂 Active decks: {format_categories_summary(user_id, message.chat.id, lang)}\n"
            f"🎛 Mode: <b>{mode_lbl}</b>  •  🪙 <b>{fmt_num(int(row['score']))} SCoins</b>\n"
            f"{vip_line}"
        )
    else:
        vip_line = f"👑 Статус: <b>{vip_str}</b>" if vip_str else "🔒 VIP 18+: не активен"
        text = (
            "⚡ <b>Spark — Правда или Действие</b>\n"
            f"{format_pulse_banner(pulse, lang)}\n\n"
            f"📂 Колоды: {format_categories_summary(user_id, message.chat.id, lang)}\n"
            f"🎛 Режим: <b>{mode_lbl}</b>  •  🪙 <b>{fmt_num(int(row['score']))} SCoins</b>\n"
            f"{vip_line}"
        )
    if not is_group:
        await message.answer(text, parse_mode="HTML", reply_markup=reply_menu(lang))
        launch_label = "✨ <b>Quick launch SPARK:</b>" if lang == "en" else "✨ <b>Быстрый запуск SPARK:</b>"
        await message.answer(launch_label, parse_mode="HTML", reply_markup=main_inline_keyboard(False, lang))
    else:
        await message.answer(text, parse_mode="HTML", reply_markup=main_inline_keyboard(True, lang))


async def send_profile(target: Message, user_id: int, name: str) -> None:
    lang = lang_of(user_id)
    row = db.get_user_profile(user_id, name)
    vip_active = db.is_vip(user_id)
    vip_str = db.get_vip_until(user_id)
    pulse = db.get_live_pulse()
    title = get_title(int(row["completed"]), vip_active, row["custom_title"], lang)
    if lang == "en":
        status = vip_str if vip_str else "Free"
        text = (
            f"👤 <b>Profile: {escape(name)}</b>\n"
            f"🟢 Online: <b>{fmt_num(pulse['online_users'])}</b> • 👥 Total: <b>{fmt_num(pulse['total_users'])}</b>\n\n"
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
        rows.append([
            InlineKeyboardButton(text="🛒 Spark Store", callback_data="menu:shop"),
            InlineKeyboardButton(text="🏆 Top Players", callback_data="menu:leaders"),
        ])
        rows.append([InlineKeyboardButton(text="🤝 Invite Friends (+100 🪙)", callback_data="profile:ref")])
        rows.append([InlineKeyboardButton(text="💡 Support & Ideas", callback_data="support:start")])
        rows.append([InlineKeyboardButton(text="🌐 Switch Language (RU/EN)", callback_data="profile:lang")])
        rows.append([InlineKeyboardButton(text="🔄 Reset Settings", callback_data="profile:reset")])
    else:
        status = vip_str if vip_str else "Базовый (без VIP)"
        text = (
            f"👤 <b>Профиль: {escape(name)}</b>\n"
            f"🟢 Онлайн: <b>{fmt_num(pulse['online_users'])}</b> • 👥 Всего: <b>{fmt_num(pulse['total_users'])}</b>\n\n"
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
        rows.append([
            InlineKeyboardButton(text="🛒 Spark Store", callback_data="menu:shop"),
            InlineKeyboardButton(text="🏆 Топ игроков", callback_data="menu:leaders"),
        ])
        rows.append([InlineKeyboardButton(text="🤝 Пригласить друзей (+100 🪙)", callback_data="profile:ref")])
        rows.append([InlineKeyboardButton(text="💡 Поддержка / Идеи", callback_data="support:start")])
        rows.append([InlineKeyboardButton(text="🌐 Сменить язык (RU/EN)", callback_data="profile:lang")])
        rows.append([InlineKeyboardButton(text="🔄 Сбросить настройки", callback_data="profile:reset")])

    if user_id == db.CREATOR_ID:
        rows.append(
            [
                InlineKeyboardButton(text="📊 Статистика", callback_data="admin:stats"),
                InlineKeyboardButton(text="🎁 Подарить", callback_data="admin:give_vip"),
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


async def issue_task(target_message: Message, user_id: int, name: str, kind: str, username: str | None = None) -> None:
    if kind == "random":
        kind = random.choice(["truth", "dare"])
    lang = await ensure_ready(target_message, user_id, name, username)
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

    scope_id = target_message.chat.id if target_message.chat.type in ("group", "supergroup") else user_id
    cat_label, task_text, is_vip_task = pick_non_repeating(scope_id, pool, text_fn=lambda x: x[1])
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
        hint = "Reply in chat, tap Twist for 2-way play, or tap Answered." if kind == "truth" else "Send a photo, video, circle or voice message!"
        player_lbl = "Player"
    else:
        kind_label = "🎯 ПРАВДА" if kind == "truth" else "🔥 ДЕЙСТВИЕ"
        hint = "Ответьте в чате, нажмите «Поворот для двоих» или кнопку ниже." if kind == "truth" else "Отправьте фото, видео, кружочек или голосовое!"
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
    if len(parts) == 2:
        arg = parts[1].strip()
        if arg.startswith("ref_"):
            ref_raw = arg[4:]
            if ref_raw.isdigit():
                ok, lvl2 = db.apply_referral(message.from_user.id, message.from_user.full_name, int(ref_raw))
                if ok:
                    try:
                        await bot.send_message(int(ref_raw), "🤝 По вашей партнёрской ссылке пришёл игрок! Вам начислено +100 SCoins 🪙.")
                        if lvl2:
                            await bot.send_message(lvl2, "🤝 Бонус 2-го уровня партнёрки: +25 SCoins 🪙!")
                    except Exception:
                        pass
        elif arg.startswith("compat_"):
            code = arg[7:].strip()
            db.ensure_user(message.from_user.id, message.from_user.full_name, message.from_user.username)
            sess = db.get_compat_session(code)
            if sess:
                await send_compat_step(message, message.from_user.id, code, 0, [])
                return
    await send_home(message, message.from_user.id, message.from_user.full_name, message.from_user.username)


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




@router.message(Command("online"))
async def cmd_online(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username)
    if not lang:
        return
    txt, kb = build_online_dashboard(lang)
    await message.answer(txt, parse_mode="HTML", reply_markup=kb)


@router.message(Command("top"))
async def cmd_top(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username)
    if not lang:
        return
    await send_global_leaders(message, message.from_user.id, lang)


@router.message(Command("wall"))
async def cmd_wall(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username)
    if not lang:
        return
    await send_confession_card(message, message.from_user.id, 0, edit=False)


@router.message(Command("compat"))
async def cmd_compat(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username)
    if not lang:
        return
    await send_compat_step(message, message.from_user.id, "new", 0, [])


@router.message(F.text.in_({"🎮 Начать игру", "🎮 Start Game", "🎲 Быстрая карта", "🎲 Quick Card"}))
async def btn_start_game(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username)
    if not lang:
        return
    is_group = message.chat.type in ("group", "supergroup")
    pulse = db.get_live_pulse()
    kb = main_inline_keyboard(is_group, lang)
    header = (
        f"🎮 <b>Choose mode, deck or challenge:</b>\n{format_pulse_banner(pulse, lang)}"
        if lang == "en"
        else f"🎮 <b>Выберите формат общения или колоду:</b>\n{format_pulse_banner(pulse, lang)}"
    )
    await message.answer(header, parse_mode="HTML", reply_markup=kb)


async def start_custom_task_flow(
    target_msg: Message, user_id: int, name: str, username: str | None, state: FSMContext
) -> None:
    lang = await ensure_ready(target_msg, user_id, name, username)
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
    await target_msg.answer(
        f"📝 <b>{'Add custom task' if lang == 'en' else 'Добавление задания'}</b> ({db.count_local_custom_tasks(target_msg.chat.id)}):",
        parse_mode="HTML",
        reply_markup=kb,
    )


@router.callback_query(F.data == "menu:add_custom")
async def cb_menu_add_custom(callback: CallbackQuery, state: FSMContext) -> None:
    await safe_delete(callback.message)
    await start_custom_task_flow(
        callback.message,
        callback.from_user.id,
        callback.from_user.full_name,
        callback.from_user.username,
        state,
    )
    await callback.answer()


@router.message(F.text.in_({"👤 Профиль", "👤 Profile"}))
async def btn_profile(message: Message) -> None:
    if not await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username):
        return
    await send_profile(message, message.from_user.id, message.from_user.full_name)


async def handle_claim_bonus(target_msg: Message, user_id: int, name: str, lang: str) -> None:
    ok, reward, streak, total = db.claim_daily_bonus(user_id, name)
    if ok:
        txt = (
            f"🎁 <b>Daily bonus claimed!</b>\n+{reward} SCoins | Streak: <b>{streak}</b> d. | Balance: <b>{total} SCoins</b>\n"
            "<i>(Weekly streak resets every Monday)</i>"
            if lang == "en"
            else f"🎁 <b>Ежедневный бонус получен!</b>\n+{reward} SCoins | Серия: <b>{streak}</b> дн. | Баланс: <b>{total} SCoins</b>\n"
            "<i>(Недельная серия обновляется каждый понедельник)</i>"
        )
    else:
        txt = (
            f"⏳ Already claimed today.\nStreak: <b>{streak}</b> d. | Balance: <b>{total} SCoins</b>."
            if lang == "en"
            else f"⏳ Сегодня бонус уже получен.\nСерия: <b>{streak}</b> дн. | Баланс: <b>{total} SCoins</b>."
        )
    await target_msg.answer(txt, parse_mode="HTML")


@router.message(Command("bonus"))
async def cmd_bonus(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username)
    if not lang:
        return
    await handle_claim_bonus(message, message.from_user.id, message.from_user.full_name, lang)


@router.callback_query(F.data == "menu:bonus")
async def cb_menu_bonus(callback: CallbackQuery) -> None:
    lang = await ensure_ready(
        callback.message, callback.from_user.id, callback.from_user.full_name, callback.from_user.username
    )
    if not lang:
        await callback.answer()
        return
    await handle_claim_bonus(callback.message, callback.from_user.id, callback.from_user.full_name, lang)
    await callback.answer("🎁")


@router.message(F.text.in_({"🛒 Spark Store", "💎 Магазин & VIP", "💎 Store & VIP"}))
async def btn_shop(message: Message) -> None:
    lang = await ensure_ready(message, message.from_user.id, message.from_user.full_name, message.from_user.username)
    if not lang:
        return
    row = db.get_user_profile(message.from_user.id, message.from_user.full_name)
    txt = (
        f"🛒 <b>Spark Store</b> (Your balance: <b>{row['score']} SCoins</b>)\n\nExchange SCoins for VIP, titles and perks:"
        if lang == "en"
        else f"🛒 <b>Spark Store</b> (Ваш баланс: <b>{row['score']} SCoins</b>)\n\nОбменивайте SCoins на VIP-доступ, титулы и бонусы:"
    )
    await message.answer(txt, parse_mode="HTML", reply_markup=shop_keyboard(lang))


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


@router.message(F.text.in_({"🌐 Найти пару", "🌐 Find Match", "🌐 Онлайн 1v1", "🌐 Online 1v1"}))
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


@router.callback_query(F.data == "match:quick")
async def cb_match_quick(callback: CallbackQuery, bot: Bot) -> None:
    partner = db.get_partner(callback.from_user.id)
    if not partner:
        await callback.answer("Сначала найдите соперника.", show_alert=True)
        return
    cat_key = random.choice(["flags", "late_night", "dilemmas", "romantic", "confessions"])
    cat = CATEGORIES[cat_key]
    item = pick_non_repeating(callback.from_user.id, [i for i in cat["truth"] if i["mode"] in ("duo", "both")], text_fn=lambda x: x["text"])
    twist = pick_twist("truth", "ru")
    msg_txt = (
        f"⚡ <b>Вопрос на сближение ({cat['emoji']} {cat['title']}):</b>\n\n"
        f"{escape(item['text'])}\n\n"
        f"<i>{escape(twist)}</i>"
    )
    await callback.message.answer(msg_txt, parse_mode="HTML", reply_markup=match_keyboard(lang_of(callback.from_user.id)))
    await bot.send_message(partner, msg_txt, parse_mode="HTML", reply_markup=match_keyboard(lang_of(partner)))
    await callback.answer("⚡ Отправлено обоим!")


@router.callback_query(F.data.startswith("match:auto:"))
async def cb_match_auto(callback: CallbackQuery, bot: Bot) -> None:
    partner = db.get_partner(callback.from_user.id)
    if not partner:
        await callback.answer("Сначала найдите соперника.", show_alert=True)
        return
    kind = callback.data.split(":")[2]
    cat_key = random.choice(["classic", "party", "confessions", "funny", "romantic", "flags", "late_night", "dilemmas"])
    candidates = [i["text"] for i in CATEGORIES[cat_key][kind] if i["mode"] in ("duo", "both")]
    task_text = pick_non_repeating(callback.from_user.id, candidates)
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
            [InlineKeyboardButton(text="💎 6 месяцев — 999 ⭐ (-78%)" if lang != "en" else "💎 6 Months — 999 ⭐ (-78%)", callback_data=f"giftbuy:{partner}:180:999")],
            [InlineKeyboardButton(text="👑 1 год — 1499 ⭐ (-84%)" if lang != "en" else "👑 1 Year — 1499 ⭐ (-84%)", callback_data=f"giftbuy:{partner}:365:1499")],
            [InlineKeyboardButton(text="⬅️ Назад" if lang != "en" else "⬅️ Back", callback_data="match:back")],
        ]
    )
    await callback.message.edit_text(
        ("🎁 <b>Подарить VIP напарнику</b>\n"
     "• 1 день: <b>25 ⭐</b>\n"
     "• 1 мес: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 6 мес: <s>4500 ⭐</s> → <b>999 ⭐</b> (-78%)\n"
     "• 1 год: <s>9125 ⭐</s> → <b>1499 ⭐</b> (-84%)")
    if lang != "en" else
    ("🎁 <b>Gift VIP to match</b>\n"
     "• 1 Day: <b>25 ⭐</b>\n"
     "• 1 Month: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 6 Months: <s>4500 ⭐</s> → <b>999 ⭐</b> (-78%)\n"
     "• 1 Year: <s>9125 ⭐</s> → <b>1499 ⭐</b> (-84%)"),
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
    cost = db.SHOP_PRICES.get(item_key, int(cost_s))
    ok, balance, reason = db.buy_shop_item(
        callback.from_user.id, callback.from_user.full_name, item_key, cost
    )
    if not ok:
        if reason == "no_penalties":
            await callback.answer("У вас сейчас 0 штрафов — снимать нечего! ✨", show_alert=True)
        else:
            await callback.answer(f"Недостаточно SCoins! Нужно {cost} 🪙 (у вас {balance} 🪙).", show_alert=True)
        return
    await safe_delete(callback.message)
    await callback.answer("Покупка успешна! 🪙", show_alert=True)
    await send_profile(callback.message, callback.from_user.id, callback.from_user.full_name)


async def send_global_leaders(target_msg: Message, viewer_id: int, lang: str) -> None:
    leaders = db.get_leaderboard(limit=10)
    pulse = db.get_live_pulse()
    medals = {1: "🥇", 2: "🥈", 3: "🥉"}
    lines = [
        f"🏆 <b>{'Spark Global Top-10' if lang == 'en' else 'Глобальный Топ-10 Spark'}</b>",
        f"🟢 {'Online' if lang == 'en' else 'Онлайн'}: <b>{fmt_num(pulse['online_users'])}</b> • 👥 {'Total' if lang == 'en' else 'Всего'}: <b>{fmt_num(pulse['total_users'])}</b>\n",
    ]
    for idx, r in enumerate(leaders, 1):
        prefix = medals.get(idx, f"{idx}.")
        me_tag = " 👈" if int(r["user_id"]) == viewer_id else ""
        lines.append(
            f"{prefix} <b>{escape(r['name'][:22])}</b> — <b>{r['score']} 🪙</b> (✅ {r['completed']}){me_tag}"
        )
    if not leaders:
        lines.append("Пока пусто — станьте первым лидером!")
    await target_msg.answer(
        "\n".join(lines),
        parse_mode="HTML",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="⬅️ Назад" if lang != "en" else "⬅️ Back", callback_data="menu:profile")]]
        ),
    )


@router.callback_query(F.data == "menu:leaders")
async def cb_menu_leaders(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    await safe_delete(callback.message)
    await send_global_leaders(callback.message, callback.from_user.id, lang)
    await callback.answer()


@router.callback_query(F.data == "profile:ref")
async def cb_profile_ref(callback: CallbackQuery) -> None:
    from urllib.parse import quote

    lang = lang_of(callback.from_user.id)
    row = db.get_user_profile(callback.from_user.id, callback.from_user.full_name)
    link = f"https://t.me/{BOT_USERNAME}?start=ref_{callback.from_user.id}"
    share_text = (
        "🔥 Play Spark: Truth or Dare with me! Get +50 SCoins bonus:"
        if lang == "en"
        else "🔥 Залетай со мной в Spark: Правда или Действие! По моей ссылке тебе +50 SCoins:"
    )
    share_url = f"https://t.me/share/url?url={quote(link)}&text={quote(share_text)}"
    leaders = db.get_referral_leaderboard(limit=5)
    if leaders:
        top_lines = "\n".join(
            f"{idx}. {r['name'] or 'Player'} — <b>{r['ref_count']}</b>"
            for idx, r in enumerate(leaders, 1)
        )
        top_block_en = f"\n\n🏆 <b>Top Inviters</b>\n{top_lines}"
        top_block_ru = f"\n\n🏆 <b>Топ приглашений</b>\n{top_lines}"
    else:
        top_block_en = ""
        top_block_ru = ""

    if lang == "en":
        txt = (
            f"🤝 <b>Partner Program (2 levels)</b>\n\n"
            f"• Level 1: <b>+100 SCoins</b> per invited player (they get +50 SCoins)\n"
            f"• Level 2: <b>+25 SCoins</b> when your friend invites someone\n\n"
            f"Invited: <b>{row['ref_count']}</b>\n"
            f"Your link:\n<code>{link}</code>"
            f"{top_block_en}"
        )
    else:
        txt = (
            f"🤝 <b>Партнёрская программа (2 уровня)</b>\n\n"
            f"• 1-й уровень: <b>+100 SCoins</b> за каждого приглашённого (ему +50 SCoins)\n"
            f"• 2-й уровень: <b>+25 SCoins</b>, когда ваш друг приглашает игрока\n\n"
            f"Приглашено вами: <b>{row['ref_count']}</b>\n"
            f"Твоя ссылка:\n<code>{link}</code>"
            f"{top_block_ru}"
        )
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="📤 Share Invite Link" if lang == "en" else "📤 Поделиться ссылкой с другом", url=share_url)],
            [InlineKeyboardButton(text="⬅️ Back" if lang == "en" else "⬅️ В профиль", callback_data="menu:profile")],
        ]
    )
    await safe_delete(callback.message)
    await callback.message.answer(txt, parse_mode="HTML", reply_markup=kb)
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
        cat_lbl, chosen_txt = pick_non_repeating(callback.from_user.id, pool, text_fn=lambda x: x[1])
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



def build_online_dashboard(lang: str) -> tuple[str, InlineKeyboardMarkup]:
    pulse = db.get_live_pulse()
    online_s = fmt_num(pulse["online_users"])
    total_s = fmt_num(pulse["total_users"])
    day_s = fmt_num(pulse["active_today"])
    q_1v1 = pulse["waiting_1v1"]
    pairs = pulse["active_pairs"]
    lobbies = pulse["active_lobbies"]
    waiting_lobbies = sum(1 for v in pulse["waiting_by_size"].values() if v > 0)

    q_tag = f" (⏳ {q_1v1})" if q_1v1 > 0 else ""
    l_tag = f" (⏳ {waiting_lobbies})" if waiting_lobbies > 0 else ""

    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text=(f"🔎 Find Match 1v1{q_tag}" if lang == "en" else f"🔎 Найти пару 1 на 1{q_tag}"), callback_data="match:join")],
            [InlineKeyboardButton(text=(f"🎭 Anonymous Group 3–6{l_tag}" if lang == "en" else f"🎭 Анонимная группа 3–6{l_tag}"), callback_data="anon:menu")],
            [
                InlineKeyboardButton(text="💘 Compatibility" if lang == "en" else "💘 Совместимость", callback_data="menu:compat"),
                InlineKeyboardButton(text="🎭 Confessions" if lang == "en" else "🎭 Признания", callback_data="menu:wall"),
            ],
            [
                InlineKeyboardButton(text="👥 Mode (2 / 3+)" if lang == "en" else "👥 Состав (2 / 3+)", callback_data="menu:mode"),
                InlineKeyboardButton(text="🔄 Refresh" if lang == "en" else "🔄 Обновить онлайн", callback_data="online:refresh"),
            ],
            [
                InlineKeyboardButton(text="💬 Players Chat" if lang == "en" else "💬 Чат игроков", url=GROUP_INVITE_URL),
                InlineKeyboardButton(text="📢 News" if lang == "en" else "📢 Новости", url=NEWS_CHANNEL_URL),
            ],
            [InlineKeyboardButton(text="⬅️ Back" if lang == "en" else "⬅️ Назад", callback_data="menu:home")],
        ]
    )
    if lang == "en":
        txt = (
            "🌐 <b>Spark Live Online</b>\n\n"
            f"🟢 Online right now: <b>{online_s}</b>\n"
            f"👥 Total players: <b>{total_s}</b>  •  🔥 Active 24h: <b>{day_s}</b>\n"
            f"🔎 Waiting 1v1: <b>{q_1v1}</b>  •  🎮 Active pairs: <b>{pairs}</b>\n"
            f"🎭 Active groups: <b>{lobbies}</b>\n\n"
            "Choose how you want to connect:"
        )
    else:
        txt = (
            "🌐 <b>Онлайн-пульс Spark</b>\n\n"
            f"🟢 Сейчас онлайн: <b>{online_s}</b>\n"
            f"👥 Всего игроков: <b>{total_s}</b>  •  🔥 За 24 часа: <b>{day_s}</b>\n"
            f"🔎 Ждут пару 1 на 1: <b>{q_1v1}</b>  •  🎮 Играют в парах: <b>{pairs}</b>\n"
            f"🎭 Активных групп (3–6): <b>{lobbies}</b>\n\n"
            "Выберите формат живого общения:"
        )
    return txt, kb


@router.callback_query(F.data.in_({"menu:online", "online:refresh"}))
async def cb_online_menu(callback: CallbackQuery) -> None:
    lang = lang_of(callback.from_user.id)
    txt, kb = build_online_dashboard(lang)
    try:
        await callback.message.edit_text(txt, parse_mode="HTML", reply_markup=kb)
    except Exception:
        pass
    pulse = db.get_live_pulse()
    await callback.answer(
        f"🟢 Онлайн: {pulse['online_users']} • 👥 Всего: {pulse['total_users']}"
        if callback.data == "online:refresh"
        else None
    )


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

    pulse = db.get_live_pulse()
    wmap = pulse["waiting_by_size"]

    def sz_lbl(sz: int, word: str) -> str:
        w = wmap.get(sz, 0)
        return f"👥 {sz} {word} (⏳ {w}/{sz})" if w > 0 else f"👥 {sz} {word}"

    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text=sz_lbl(3, "игрока"), callback_data="anon:join:3"),
                InlineKeyboardButton(text=sz_lbl(4, "игрока"), callback_data="anon:join:4"),
            ],
            [
                InlineKeyboardButton(text=sz_lbl(5, "игроков"), callback_data="anon:join:5"),
                InlineKeyboardButton(text=sz_lbl(6, "игроков"), callback_data="anon:join:6"),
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
     "• 1 Year: <s>9 125 ⭐</s> → <b>1 499 ⭐</b> (-84%)\n"
     "• 6 Months: <s>4 500 ⭐</s> → <b>999 ⭐</b> (-78%)\n"
     "• 1 Month: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 1 Day: <b>25 ⭐</b>")
    if lang == "en" else
    ("⭐ <b>VIP 18+</b>\n\n"
     "• 1 год: <s>9 125 ⭐</s> → <b>1 499 ⭐</b> (-84%)\n"
     "• 6 месяцев: <s>4 500 ⭐</s> → <b>999 ⭐</b> (-78%)\n"
     "• 1 месяц: <s>750 ⭐</s> → <b>188 ⭐</b> (-75%)\n"
     "• 1 день: <b>25 ⭐</b>"),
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
    await issue_task(
        callback.message,
        callback.from_user.id,
        callback.from_user.full_name,
        kind,
        callback.from_user.username,
    )
    await callback.answer()


@router.callback_query(F.data == "task:reroll")
async def cb_task_reroll(callback: CallbackQuery) -> None:
    active = db.pop_active_task(callback.from_user.id, callback.message.chat.id)
    kind = active["kind"] if active else random.choice(["truth", "dare"])
    await safe_delete(callback.message)
    await issue_task(
        callback.message,
        callback.from_user.id,
        callback.from_user.full_name,
        kind,
        callback.from_user.username,
    )
    await callback.answer("🔄 Новая карточка!")


@router.callback_query(F.data.startswith("task:twist:"))
async def cb_task_twist(callback: CallbackQuery) -> None:
    kind = callback.data.split(":", 2)[2]
    lang = lang_of(callback.from_user.id)
    twist = pick_twist(kind, lang)
    await callback.answer(twist[:198], show_alert=True)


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


# ==================== СТЕНА ПРИЗНАНИЙ (CONFESSIONS WALL) ====================

def build_confession_markup(conf: dict | None, idx: int, total: int, lang: str) -> InlineKeyboardMarkup:
    rows = []
    if conf:
        cid = conf["id"]
        my = conf.get("my_reaction", "")
        rows.append([
            InlineKeyboardButton(
                text=f"{'🔥•' if my == 'fire' else '🔥'} {conf['fire']}",
                callback_data=f"wall:rx:{cid}:fire:{idx}",
            ),
            InlineKeyboardButton(
                text=f"{'❤️•' if my == 'heart' else '❤️'} {conf['heart']}",
                callback_data=f"wall:rx:{cid}:heart:{idx}",
            ),
            InlineKeyboardButton(
                text=f"{'😱•' if my == 'shock' else '😱'} {conf['shock']}",
                callback_data=f"wall:rx:{cid}:shock:{idx}",
            ),
            InlineKeyboardButton(
                text="🚨",
                callback_data=f"wall:rep:{cid}:{idx}",
            ),
        ])
        if total > 1:
            rows.append([
                InlineKeyboardButton(text="⬅️ Пред." if lang != "en" else "⬅️ Prev", callback_data=f"wall:nav:{(idx - 1) % total}"),
                InlineKeyboardButton(text=f"{idx + 1} / {total}", callback_data=f"wall:nav:{(idx + 1) % total}"),
                InlineKeyboardButton(text="След. ➡️" if lang != "en" else "Next ➡️", callback_data=f"wall:nav:{(idx + 1) % total}"),
            ])
    rows.append([
        InlineKeyboardButton(
            text="✍️ Post Secret (+5 🪙)" if lang == "en" else "✍️ Написать анонимно (+5 🪙)",
            callback_data="wall:write",
        )
    ])
    rows.append([InlineKeyboardButton(text="⬅️ Back" if lang == "en" else "⬅️ В меню", callback_data="menu:home")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


async def send_confession_card(target_msg: Message, viewer_id: int, offset: int = 0, edit: bool = False) -> None:
    lang = lang_of(viewer_id)
    conf, real_idx, total = db.get_confession_by_offset(offset, viewer_id=viewer_id)
    if not conf:
        txt = (
            "🎭 <b>Anonymous Confessions Wall</b>\n\nNo confessions yet — be the first to share an anonymous secret (+5 SCoins)!"
            if lang == "en"
            else "🎭 <b>Анонимная стена признаний</b>\n\nПока здесь пусто — станьте первым, кто анонимно поделится секретом или историей (+5 SCoins)!"
        )
    else:
        txt = (
            f"🎭 <b>Anonymous Confession #{conf['id']}</b>\n\n«{escape(conf['text'])}»\n\n<i>100% anonymous • React or share yours</i>"
            if lang == "en"
            else f"🎭 <b>Анонимное признание #{conf['id']}</b>\n\n«{escape(conf['text'])}»\n\n<i>Автор скрыт • Поддержите реакцией или оставьте своё</i>"
        )
    kb = build_confession_markup(conf, real_idx, total, lang)
    if edit:
        try:
            await target_msg.edit_text(txt, parse_mode="HTML", reply_markup=kb)
            return
        except Exception:
            pass
    await target_msg.answer(txt, parse_mode="HTML", reply_markup=kb)


@router.callback_query(F.data == "menu:wall")
async def cb_menu_wall(callback: CallbackQuery) -> None:
    await send_confession_card(callback.message, callback.from_user.id, 0, edit=True)
    await callback.answer()


@router.callback_query(F.data.startswith("wall:nav:"))
async def cb_wall_nav(callback: CallbackQuery) -> None:
    offset = int(callback.data.split(":")[2])
    await send_confession_card(callback.message, callback.from_user.id, offset, edit=True)
    await callback.answer()


@router.callback_query(F.data.startswith("wall:rx:"))
async def cb_wall_react(callback: CallbackQuery) -> None:
    _, _, cid_s, rx, idx_s = callback.data.split(":")
    updated = db.react_confession(int(cid_s), callback.from_user.id, rx)
    if not updated:
        await callback.answer("Признание недоступно.", show_alert=True)
        return
    await send_confession_card(callback.message, callback.from_user.id, int(idx_s), edit=True)
    await callback.answer("Реакция учтена ✨")


@router.callback_query(F.data.startswith("wall:rep:"))
async def cb_wall_report(callback: CallbackQuery, bot: Bot) -> None:
    _, _, cid_s, idx_s = callback.data.split(":")
    added, conf_row, auto_hidden = db.report_confession(int(cid_s), callback.from_user.id)
    if not added:
        await callback.answer("Вы уже отправляли жалобу на это признание.", show_alert=True)
        return
    if conf_row:
        dest = int(MOD_CHAT_ID) if MOD_CHAT_ID else db.CREATOR_ID
        mod_kb = InlineKeyboardMarkup(
            inline_keyboard=[[
                InlineKeyboardButton(text="🗑 Скрыть", callback_data=f"modconf:hide:{conf_row['id']}"),
                InlineKeyboardButton(text="🚫 Бан автора", callback_data=f"modban:{conf_row['author_id']}:1"),
            ]]
        )
        note = " (АВТОСКРЫТО 3+ жалоб)" if auto_hidden else f" (жалоб: {conf_row['reports_count']}/3)"
        try:
            await bot.send_message(
                dest,
                f"🚨 <b>Жалоба на признание #{conf_row['id']}</b>{note}\nАвтор ID: <code>{conf_row['author_id']}</code>\n\n{escape(conf_row['text'])}",
                parse_mode="HTML",
                reply_markup=mod_kb,
            )
        except Exception:
            pass
    if auto_hidden:
        await send_confession_card(callback.message, callback.from_user.id, int(idx_s), edit=True)
    await callback.answer("Жалоба отправлена модераторам.", show_alert=True)


@router.callback_query(F.data == "wall:write")
async def cb_wall_write(callback: CallbackQuery, state: FSMContext) -> None:
    lang = lang_of(callback.from_user.id)
    await state.set_state(ConfessionForm.entering_text)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[[InlineKeyboardButton(text="❌ Отмена / Cancel", callback_data="wall:cancel")]]
    )
    await callback.message.answer(
        "✍️ <b>Напишите своё анонимное признание</b> (от 10 до 400 символов, без ссылок и @тегов):\n\n"
        "<i>Никто не увидит ваше имя или профиль, а за публикацию вы получите +5 SCoins 🪙.</i>"
        if lang != "en"
        else "✍️ <b>Send your anonymous confession</b> (10–400 chars, no links or @handles):",
        parse_mode="HTML",
        reply_markup=kb,
    )
    await callback.answer()


@router.callback_query(F.data == "wall:cancel")
async def cb_wall_cancel(callback: CallbackQuery, state: FSMContext) -> None:
    await state.clear()
    await safe_delete(callback.message)
    await callback.answer()


@router.message(ConfessionForm.entering_text, F.text)
async def on_confession_text(message: Message, state: FSMContext) -> None:
    await state.clear()
    ok, res = db.add_confession(message.from_user.id, message.text)
    if not ok:
        err_map = {
            "too_short": "Слишком коротко — напишите хотя бы 10 символов.",
            "links_forbidden": "На Стене признаний запрещены ссылки и @юзернеймы (для полной анонимности).",
            "banned": "Доступ к публикациям ограничен.",
        }
        await message.answer(f"❌ {err_map.get(str(res), 'Не удалось опубликовать.')}")
        return
    db.add_score(message.from_user.id, message.from_user.full_name, 5)
    await message.answer("✅ Ваше признание анонимно опубликовано на Стене! Начислено +5 SCoins 🪙.")
    await send_confession_card(message, message.from_user.id, 0, edit=False)


# ==================== ТЕСТ СОВМЕСТИМОСТИ (COMPATIBILITY CHECK) ====================

async def send_compat_step(
    target_msg: Message, user_id: int, code: str, step: int, answers: list[int], edit: bool = False
) -> None:
    lang = lang_of(user_id)
    q = COMPAT_QUESTIONS[step]
    ans_str = "".join(str(x) for x in answers)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text=q["a_en"] if lang == "en" else q["a"], callback_data=f"compat:ans:{code}:{step}:{ans_str}0")],
            [InlineKeyboardButton(text=q["b_en"] if lang == "en" else q["b"], callback_data=f"compat:ans:{code}:{step}:{ans_str}1")],
            [InlineKeyboardButton(text="❌ Отмена / Cancel", callback_data="menu:home")],
        ]
    )
    hdr = (
        f"💘 <b>Compatibility Check ({step + 1}/{len(COMPAT_QUESTIONS)})</b>\n\n{escape(q['q_en'])}"
        if lang == "en"
        else f"💘 <b>Проверка совместимости ({step + 1}/{len(COMPAT_QUESTIONS)})</b>\n\n{escape(q['q'])}"
    )
    if edit:
        try:
            await target_msg.edit_text(hdr, parse_mode="HTML", reply_markup=kb)
            return
        except Exception:
            pass
    await target_msg.answer(hdr, parse_mode="HTML", reply_markup=kb)


def format_compat_result(res: dict, lang: str = "ru") -> str:
    pct = int(res["score_pct"])
    verdict = compat_verdict(pct, lang)
    a1 = res["creator_answers"]
    a2 = res["partner_answers"]
    diff_indices = [i for i in range(min(len(a1), len(a2))) if a1[i] != a2[i]]
    bond_idx = diff_indices[0] if diff_indices else random.randrange(len(COMPAT_QUESTIONS))
    bond_prompt = COMPAT_QUESTIONS[bond_idx]["bond"]
    matches = sum(1 for x, y in zip(a1, a2) if x == y)
    if lang == "en":
        return (
            f"💘 <b>Compatibility: {pct}%</b> — {verdict}\n"
            f"👥 <b>{escape(res['creator_name'])}</b> × <b>{escape(res['partner_name'])}</b>\n"
            f"✅ Direct matches: <b>{matches}/{len(COMPAT_QUESTIONS)}</b> (+15 🪙 bonus)\n\n"
            f"💬 <b>Your Bonding Topic:</b>\n{escape(bond_prompt)}"
        )
    return (
        f"💘 <b>Совместимость: {pct}%</b>\n"
        f"✨ Вердикт: <b>{verdict}</b>\n"
        f"👥 <b>{escape(res['creator_name'])}</b> × <b>{escape(res['partner_name'])}</b>\n"
        f"✅ Точных совпадений вайба: <b>{matches} из {len(COMPAT_QUESTIONS)}</b> (+15 🪙)\n\n"
        f"💬 <b>Ваш общий вопрос на сближение:</b>\n{escape(bond_prompt)}"
    )


@router.callback_query(F.data == "menu:compat")
async def cb_menu_compat(callback: CallbackQuery) -> None:
    await send_compat_step(callback.message, callback.from_user.id, "new", 0, [], edit=True)
    await callback.answer()


@router.callback_query(F.data == "compat:start_pair")
async def cb_compat_start_pair(callback: CallbackQuery) -> None:
    await send_compat_step(callback.message, callback.from_user.id, "pair", 0, [], edit=False)
    await callback.answer()


@router.callback_query(F.data.startswith("compat:ans:"))
async def cb_compat_ans(callback: CallbackQuery, bot: Bot) -> None:
    from urllib.parse import quote

    _, _, code, step_s, ans_s = callback.data.split(":")
    step = int(step_s)
    answers = [1 if ch == "1" else 0 for ch in ans_s]
    if len(answers) < len(COMPAT_QUESTIONS):
        await send_compat_step(callback.message, callback.from_user.id, code, step + 1, answers, edit=True)
        await callback.answer()
        return

    lang = lang_of(callback.from_user.id)
    if code in ("new", "pair"):
        new_code = db.create_compat_session(callback.from_user.id, callback.from_user.full_name, answers)
        link = f"https://t.me/{BOT_USERNAME}?start=compat_{new_code}"
        partner = db.get_partner(callback.from_user.id) if code == "pair" else None
        if partner:
            pkb = InlineKeyboardMarkup(
                inline_keyboard=[[InlineKeyboardButton(text="💘 Пройти тест совместимости", callback_data=f"compat:join:{new_code}")]]
            )
            await bot.send_message(
                partner,
                "💘 <b>Соперник прошёл тест совместимости и ждёт ваши 5 ответов!</b>\nУзнаем ваш процент химии и общий вопрос:",
                parse_mode="HTML",
                reply_markup=pkb,
            )
            await callback.message.edit_text(
                "💘 <b>Ваши ответы сохранены!</b>\nПриглашение отправлено вашему собеседнику в паре — ждём его ответы ✨",
                parse_mode="HTML",
            )
            await callback.answer("Отправлено собеседнику!")
            return

        share_txt = "💘 Проверим нашу совместимость в Spark за 15 секунд? Жми ссылку:"
        share_url = f"https://t.me/share/url?url={quote(link)}&text={quote(share_txt)}"
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="📤 Отправить тест партнёру / другу", url=share_url)],
                [InlineKeyboardButton(text="⬅️ В меню", callback_data="menu:home")],
            ]
        )
        await callback.message.edit_text(
            f"💘 <b>Ваши 5 ответов готовы!</b>\n\n"
            f"Отправьте эту ссылку человеку, с которым хотите проверить химию (как только он ответит, результат придёт вам обоим + по 15 🪙):\n"
            f"<code>{link}</code>",
            parse_mode="HTML",
            reply_markup=kb,
        )
        await callback.answer("✅ Ссылка создана!")
        return

    res = db.complete_compat_session(code, callback.from_user.id, callback.from_user.full_name, answers)
    if not res:
        await callback.answer("Сессия теста не найдена.", show_alert=True)
        return
    result_html = format_compat_result(res, lang)
    res_kb = main_inline_keyboard(callback.message.chat.type in ("group", "supergroup"), lang)
    await callback.message.edit_text(result_html, parse_mode="HTML", reply_markup=res_kb)
    if res["creator_id"] and res["creator_id"] != callback.from_user.id:
        try:
            await bot.send_message(
                res["creator_id"],
                format_compat_result(res, lang_of(res["creator_id"])),
                parse_mode="HTML",
                reply_markup=match_keyboard(lang_of(res["creator_id"])) if db.get_partner(res["creator_id"]) else main_inline_keyboard(False, lang_of(res["creator_id"])),
            )
        except Exception:
            pass
    await callback.answer("💘 Готово!")


@router.callback_query(F.data.startswith("compat:join:"))
async def cb_compat_join(callback: CallbackQuery) -> None:
    code = callback.data.split(":")[2]
    await send_compat_step(callback.message, callback.from_user.id, code, 0, [], edit=True)
    await callback.answer()


# ==================== МОДЕРАЦИЯ И INLINE-РЕЖИМ ====================

@router.callback_query(F.data.startswith("modban:"))
async def cb_mod_ban(callback: CallbackQuery) -> None:
    allowed_mod = callback.from_user.id == db.CREATOR_ID or (
        MOD_CHAT_ID and str(callback.message.chat.id) == MOD_CHAT_ID
    )
    if not allowed_mod:
        await callback.answer("Недостаточно прав.", show_alert=True)
        return
    _, uid_s, flag_s = callback.data.split(":")
    uid, ban_flag = int(uid_s), flag_s == "1"
    if ban_flag:
        db.set_banned(uid, True)
    try:
        await callback.message.edit_reply_markup(reply_markup=None)
    except Exception:
        pass
    await callback.answer(f"Пользователь {uid} заблокирован 🚫" if ban_flag else "Проверено ✅")


@router.callback_query(F.data.startswith("modconf:hide:"))
async def cb_mod_conf_hide(callback: CallbackQuery) -> None:
    allowed_mod = callback.from_user.id == db.CREATOR_ID or (
        MOD_CHAT_ID and str(callback.message.chat.id) == MOD_CHAT_ID
    )
    if not allowed_mod:
        await callback.answer("Недостаточно прав.", show_alert=True)
        return
    cid = int(callback.data.split(":")[2])
    db.hide_confession(cid)
    try:
        await callback.message.edit_text(f"{callback.message.text}\n\n🗑 Скрыто модератором")
    except Exception:
        pass
    await callback.answer("Признание скрыто 🗑")


@router.inline_query()
async def on_inline_query(inline_query: InlineQuery) -> None:
    uid = inline_query.from_user.id
    db.touch_user(uid, inline_query.from_user.full_name, inline_query.from_user.username)
    ref_link = f"https://t.me/{BOT_USERNAME}?start=ref_{uid}"
    play_kb = InlineKeyboardMarkup(
        inline_keyboard=[[InlineKeyboardButton(text="🔥 Открыть Spark | Сыграть в ответ", url=ref_link)]]
    )

    cards = [
        ("truth_classic", "🎯 Случайная Правда", "Вопросы для яркого разговора", "classic", "truth"),
        ("dare_party", "🔥 Случайное Действие", "Дерзкий вызов прямо в чат", "party", "dare"),
        ("flags_card", "🚩 Ред или Грин флаг?", "Проверим ваши границы и триггеры", "flags", "truth"),
        ("night_card", "🌙 Ночной разговор (на двоих)", "Глубокий вопрос для сближения", "late_night", "truth"),
        ("dilemma_card", "⚖️ Дилемма «Что если»", "Спор без очевидного ответа", "dilemmas", "truth"),
    ]
    results = []
    for slug, title, desc, cat_key, kind in cards:
        cat = CATEGORIES[cat_key]
        chosen = random.choice(cat[kind])["text"]
        twist = pick_twist(kind, "ru")
        badge = "🎯 ПРАВДА" if kind == "truth" else "🔥 ДЕЙСТВИЕ"
        body = (
            f"✨ <b>Spark • {badge}</b> ({cat['emoji']} {cat['title']})\n\n"
            f"<b>{escape(chosen)}</b>\n\n"
            f"<i>{escape(twist)}</i>"
        )
        results.append(
            InlineQueryResultArticle(
                id=f"{slug}_{secrets.token_hex(3)}",
                title=title,
                description=f"{desc}: {chosen[:60]}…",
                input_message_content=InputTextMessageContent(message_text=body, parse_mode="HTML"),
                reply_markup=play_kb,
            )
        )

    results.append(
        InlineQueryResultArticle(
            id=f"invite_{uid}",
            title="🤝 Пригласить в Spark (+50 SCoins другу)",
            description="Отправить приглашение на игру, тест совместимости и 18+ колоды",
            input_message_content=InputTextMessageContent(
                message_text=(
                    "✨ <b>Сыграем в Spark: Правда или действие?</b>\n"
                    "14 разговорных и 18+ колод, тест совместимости и рулетка!\n"
                    "Заходи по ссылке (+50 🪙 бонус на старт):"
                ),
                parse_mode="HTML",
            ),
            reply_markup=play_kb,
        )
    )
    await inline_query.answer(results, cache_time=1, is_personal=True)


@router.message(F.chat.type == "private", F.text)
async def on_private_text(message: Message, bot: Bot) -> None:
    prof = db.get_user_profile(message.from_user.id, message.from_user.full_name)
    title_tag = f" [{escape(prof['custom_title'])}]" if prof and prof["custom_title"] else ""
    partner = db.get_partner(message.from_user.id)
    if partner:
        await bot.send_message(
            partner,
            f"💬 Соперник{title_tag}: {escape(message.text)}",
            parse_mode="HTML",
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
                        f"🎭 <b>{escape(message.from_user.full_name)}</b>{title_tag}: {escape(message.text)}",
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
    coin_packs = {
        "coins_500": ("500 SCoins", 10, "coins_500"),
        "coins_1500": ("1500 SCoins", 30, "coins_1500"),
        "coins_5000": ("5000 SCoins", 100, "coins_5000"),
        "coins_12000": ("12000 SCoins", 240, "coins_12000"),
    }
    if plan in coin_packs:
        title, amount, payload = coin_packs[plan]
    elif plan == "day":
        title, amount, payload = "Spark VIP 18+ (1 день)", 25, "vip_day"
    elif plan == "month":
        title, amount, payload = "Spark VIP 18+ (1 мес: 188 ⭐ вместо 750 ⭐, -75%)", 188, "vip_month"
    elif plan == "halfyear":
        title, amount, payload = "Spark VIP 18+ (6 мес: 999 ⭐ вместо 4500 ⭐, -78%)", 999, "vip_halfyear"
    else:
        title, amount, payload = "Spark VIP 18+ (1 год: 1499 ⭐ вместо 9125 ⭐, -84%)", 1499, "vip_year"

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

    if payload.startswith("coins_"):
        coins = int(payload.split("_", 1)[1])
        new_bal = db.add_score(message.from_user.id, message.from_user.full_name, coins)
        await message.answer(
            f"🪙 <b>+{coins} SCoins зачислено!</b>\nТекущий баланс: <b>{new_bal} 🪙</b>",
            parse_mode="HTML",
            reply_markup=reply_menu(lang),
        )
        return

    if payload == "item_bailout":
        db.grant_inventory_item(message.from_user.id, "bailout_shields", 1)
        await message.answer("🛡 <b>Щит от наказания активирован!</b>", parse_mode="HTML")
        return
    if payload == "item_reverse":
        db.grant_inventory_item(message.from_user.id, "mirror_items", 1)
        await message.answer("🪞 <b>Зеркало сопернику добавлено в инвентарь!</b>", parse_mode="HTML")
        return
    if payload == "item_trap":
        db.grant_inventory_item(message.from_user.id, "trap_items", 1)
        await message.answer("🕵️‍♂️ <b>Тайная карта-подстава готова к использованию!</b>", parse_mode="HTML")
        return
    if payload == "item_desire":
        db.unlock_user_item(message.from_user.id, "unlocked_decks", "desire_18", 0)
        await message.answer("🔥 <b>Пакет 18+ «Тайные совпадения» открыт!</b>", parse_mode="HTML")
        return
    if payload == "item_spin":
        await message.answer("🎡 <b>Дополнительное вращение колеса начислено!</b>", parse_mode="HTML")
        return
    if payload == "item_streak_freeze":
        db.update_couple_streak(message.from_user.id, freeze=True)
        await message.answer("❄️ <b>Серия дней заморожена и спасена!</b>", parse_mode="HTML")
        return
    if payload.startswith("duel_gift:"):
        opp_id = int(payload.split(":", 1)[1] or 0)
        db.grant_inventory_item(message.from_user.id, "gift_duels_sent", 1)
        db.unlock_user_item(message.from_user.id, "unlocked_titles", "patron", 0)
        if opp_id > 0:
            db.grant_vip(opp_id, "Champion", 1)
            db.add_score(opp_id, "Champion", 1000)
            try:
                await bot.send_message(opp_id, "👑 <b>Вы получили Трофей Дуэли!</b>\n+24ч Spark VIP и +1 000 SCoins!", parse_mode="HTML")
            except Exception:
                pass
        await message.answer("👑 <b>Трофей победителю отправлен!</b>", parse_mode="HTML")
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
            "✨ Spark: Правда или действие 18+ — живое общение, совместимость, признания и вечеринки!"
        ),
        bot.set_my_description(
            "Spark: Truth or Dare — игра для настоящего общения, свиданий, компаний и анонимных знакомств (18+).\n\n"
            "• 14 колод: Классика, Ред/Грин флаги, Ночной разговор, Дилеммы, Флирт и химия, Вечеринка, Интим 18+\n"
            "• Проверка совместимости пары, Анонимная стена признаний, Рулетка на компанию\n"
            "• Поиск пары 1v1, анонимные группы 3–6 чел., дуэли и обновлённый Mini App со Спарком"
        ),
        bot.set_my_commands(
            [
                BotCommand(command="start", description="Главное меню / Start"),
                BotCommand(command="play", description="Играть в чате / Play"),
                BotCommand(command="online", description="Кто онлайн и поиск игры / Online"),
                BotCommand(command="compat", description="Тест совместимости / Compatibility"),
                BotCommand(command="wall", description="Стена признаний / Confessions"),
                BotCommand(command="top", description="Топ игроков / Leaderboard"),
            ]
        ),
        bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(
                text="⚡ SPARK",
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

    webapp_dir = Path(__file__).resolve().parent / "webapp"
    webapp_file = webapp_dir / "index.html"
    spark_css_file = webapp_dir / "spark.css"
    spark_js_file = webapp_dir / "spark.js"
    mascot_png = webapp_dir / "spark-mascot.png"
    spark_anim_webp = webapp_dir / "spark-anim.webp"

    SKINS_CATALOG = [
        {"id": "imp_classic", "name": "Классик", "desc": "Базовый Спарки", "cost_sc": 0},
        {"id": "skin_glasses", "name": "🕶 Очки", "desc": "Тёмные стильные очки", "cost_sc": 250},
        {"id": "skin_crown", "name": "👑 Корона", "desc": "Золотая корона вечеринки", "cost_sc": 500},
        {"id": "skin_visor", "name": "🥽 Кибер-визор", "desc": "Неоновый циан-розовый визор", "cost_sc": 900},
        {"id": "cyber_arcade", "name": "Кибер-Аркада", "desc": "Электрик-визор и неон-звёзды", "cost_sc": 500},
        {"id": "ice_pixel", "name": "Ледяной Пиксель", "desc": "Ледяной чертёнок", "cost_sc": 800},
        {"id": "gold_king", "name": "Золотой Король", "desc": "Королевское золото", "cost_sc": 1200},
        {"id": "lava_hardcore", "name": "Лава-Хардкор", "desc": "Вулканический 18+", "cost_sc": 1500},
        {"id": "pixel_rave", "name": "Пиксель-Рейв", "desc": "Кислотный рейв-костюм", "cost_sc": 2000},
    ]

    WINS_4X4 = [
        (0, 1, 2, 3), (4, 5, 6, 7), (8, 9, 10, 11), (12, 13, 14, 15),
        (0, 4, 8, 12), (1, 5, 9, 13), (2, 6, 10, 14), (3, 7, 11, 15),
        (0, 5, 10, 15), (3, 6, 9, 12),
    ]

    def _pick_bot_tictac_4x4(board: list[str], moves_o: list[int]) -> int | None:
        avail = [i for i, v in enumerate(board) if v == ""]
        if not avail:
            return None
        # 1. Immediate win for Bot ('O') taking into account sliding max-5 queue
        for idx in avail:
            b2 = list(board)
            if len(moves_o) >= 5:
                b2[moves_o[0]] = ""
            b2[idx] = "O"
            if any(b2[a] == b2[b] == b2[c] == b2[d] == "O" for a, b, c, d in WINS_4X4):
                return idx
        # 2. Block player ('X') 3-in-a-row threat
        for a, b, c, d in WINS_4X4:
            line = [board[a], board[b], board[c], board[d]]
            if line.count("X") == 3 and line.count("") == 1:
                return [a, b, c, d][line.index("")]
        # 3. Extend Bot 2-in-a-row or block X 2-in-a-row
        for a, b, c, d in WINS_4X4:
            vals = (board[a], board[b], board[c], board[d])
            if vals.count("O") == 2 and vals.count("X") == 0:
                empties = [pos for pos in (a, b, c, d) if board[pos] == ""]
                if empties:
                    return random.choice(empties)
        # 4. Control inner core squares first
        centers = [pos for pos in (5, 6, 9, 10) if board[pos] == ""]
        if centers:
            return random.choice(centers)
        return random.choice(avail)

    def _profile_payload(uid: int, name: str) -> dict:
        pulse = db.get_live_pulse()
        if uid <= 0:
            return {
                "score": 0,
                "vip": False,
                "vip_until": None,
                "title": "Новичок",
                "active_title": "⚡ Искра",
                "active_skin": "imp_classic",
                "unlocked_skins": ["imp_classic"],
                "completed": 0,
                "penalties": 0,
                "streak": 0,
                "freezes": 0,
                "custom_count": 0,
                "bonus_claimed_today": False,
                "ref_count": 0,
                "ref_link": f"https://t.me/{BOT_USERNAME}",
                "pulse": {
                    "total_users": pulse["total_users"],
                    "online_users": pulse["online_users"],
                    "active_today": pulse["active_today"],
                    "waiting_1v1": pulse["waiting_1v1"],
                    "active_pairs": pulse["active_pairs"],
                    "active_lobbies": pulse["active_lobbies"],
                },
            }
        row = db.get_user_profile(uid, name)
        vip_flag = db.is_vip(uid)
        lang = db.get_user_lang(uid) or "ru"
        today_str = date.today().isoformat()
        try:
            u_titles = json.loads(row["unlocked_titles"] or '["spark"]')
        except Exception:
            u_titles = ["spark"]
        try:
            u_decks = json.loads(row["unlocked_decks"] or '[]')
        except Exception:
            u_decks = []
        try:
            u_quizzes = json.loads(row["unlocked_quizzes"] or '["quiz_movies"]')
        except Exception:
            u_quizzes = ["quiz_movies"]
        try:
            u_skins = json.loads((row["unlocked_skins"] if "unlocked_skins" in row.keys() else None) or '["imp_classic"]')
        except Exception:
            u_skins = ["imp_classic"]
        active_skin = (row["active_skin"] if "active_skin" in row.keys() else None) or "imp_classic"
        return {
            "bot_username": BOT_USERNAME,
            "lang": lang,
            "score": int(row["score"]),
            "vip": vip_flag,
            "vip_until": db.get_vip_until(uid),
            "title": row["active_title"] or get_title(int(row["completed"]), vip_flag, row["custom_title"], lang),
            "active_title": row["active_title"] or "⚡ Искра",
            "unlocked_titles": u_titles,
            "unlocked_decks": u_decks,
            "unlocked_quizzes": u_quizzes,
            "active_skin": active_skin,
            "unlocked_skins": u_skins,
            "weekly_xp": int(row["weekly_xp"] or 0),
            "couple_streak": int(row["couple_streak"] or 0),
            "duels_won": int(row["duels_won"] or 0) if "duels_won" in row.keys() else 0,
            "inventory": {
                "shields": int(row["bailout_shields"] or 0),
                "mirrors": int(row["mirror_items"] or 0),
                "traps": int(row["trap_items"] or 0),
            },
            "completed": int(row["completed"]),
            "penalties": int(row["penalties"]),
            "streak": int(row["streak"]),
            "freezes": int(row["streak_freezes"]),
            "custom_count": db.count_local_custom_tasks(uid),
            "bonus_claimed_today": row["last_bonus_date"] == today_str,
            "ref_count": int(row["ref_count"]),
            "ref_link": f"https://t.me/{BOT_USERNAME}?start=ref_{uid}",
            "pulse": {
                "total_users": pulse["total_users"],
                "online_users": pulse["online_users"],
                "active_today": pulse["active_today"],
                "waiting_1v1": pulse["waiting_1v1"],
                "active_pairs": pulse["active_pairs"],
                "active_lobbies": pulse["active_lobbies"],
            },
        }

    async def handle_index(request: web.Request) -> web.Response:
        if webapp_file.exists():
            return web.FileResponse(webapp_file, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
        return web.Response(text="Spark Mini App")

    async def handle_spark_css(request: web.Request) -> web.Response:
        if spark_css_file.exists():
            return web.FileResponse(spark_css_file, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
        return web.Response(status=404)

    async def handle_spark_js(request: web.Request) -> web.Response:
        if spark_js_file.exists():
            return web.FileResponse(spark_js_file, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
        return web.Response(status=404)

    async def handle_mascot_png(request: web.Request) -> web.Response:
        if mascot_png.exists():
            return web.FileResponse(mascot_png, headers={"Cache-Control": "public, max-age=86400"})
        return web.Response(status=404)

    async def handle_mascot_mp4(request: web.Request) -> web.Response:
        mascot_mp4 = Path(__file__).resolve().parent / "webapp" / "spark-anim.mp4"
        if mascot_mp4.exists():
            return web.FileResponse(mascot_mp4, headers={"Cache-Control": "public, max-age=86400"})
        return web.Response(status=404)

    async def handle_spark_anim(request: web.Request) -> web.Response:
        if spark_anim_webp.exists():
            return web.FileResponse(spark_anim_webp, headers={"Cache-Control": "public, max-age=86400"})
        return web.Response(status=404)

    async def handle_spark_glb(request: web.Request) -> web.Response:
        glb_path = Path(__file__).resolve().parent / "webapp" / "spark.glb"
        if glb_path.exists():
            return web.FileResponse(glb_path, headers={"Cache-Control": "public, max-age=86400", "Content-Type": "model/gltf-binary"})
        return web.Response(status=404)

    async def handle_api_categories(request: web.Request) -> web.Response:
        uid = int(request.query.get("user_id", "0") or 0)
        vip_active = db.is_vip(uid) if uid > 0 else False
        cats = [
            {
                "key": key,
                "title": cat["title"],
                "emoji": cat["emoji"],
                "vip": bool(cat["vip"]),
                "locked": bool(cat["vip"] and not vip_active),
                "count": len(cat["truth"]) + len(cat["dare"]),
            }
            for key, cat in CATEGORIES.items()
        ]
        return web.json_response({
            "categories": cats,
            "custom_count": db.count_local_custom_tasks(uid) if uid > 0 else 0,
        })

    async def handle_api_stats(request: web.Request) -> web.Response:
        uid = int(request.query.get("user_id", "0") or 0)
        if uid > 0:
            db.touch_user(uid)
        pulse = db.get_live_pulse()
        leaders_raw = db.get_leaderboard(limit=15)
        leaders = []
        for r in leaders_raw:
            lid = int(r["user_id"])
            lvip = db.is_vip(lid)
            leaders.append({
                "user_id": lid,
                "name": str(r["name"])[:26],
                "score": int(r["score"]),
                "completed": int(r["completed"]),
                "streak": int(r["streak"]),
                "title": get_title(int(r["completed"]), lvip, None, "ru"),
                "is_me": lid == uid and uid > 0,
            })
        return web.json_response({
            "pulse": {
                "total_users": pulse["total_users"],
                "online_users": pulse["online_users"],
                "active_today": pulse["active_today"],
                "waiting_1v1": pulse["waiting_1v1"],
                "active_pairs": pulse["active_pairs"],
                "active_lobbies": pulse["active_lobbies"],
            },
            "leaderboard": leaders,
        })

    async def handle_api_task(request: web.Request) -> web.Response:
        cat = request.query.get("cat", "classic")
        kind = request.query.get("kind", "truth")
        lang_req = request.query.get("lang", "")
        heat = request.query.get("heat", "medium").lower()
        if heat not in ("light", "medium", "hardcore"):
            heat = "medium"
        mode_req = request.query.get("mode", "both").lower()
        if mode_req not in ("duo", "group", "both"):
            mode_req = "both"
        raw_uid = int(request.query.get("user_id", "0") or 0)
        uid, _ = _verify_tma_user(request, raw_uid, "Player")
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        if uid > 0:
            db.touch_user(uid)
        lang = lang_req if lang_req in ("ru", "en") else ((db.get_user_lang(uid) or "ru") if uid > 0 else "ru")
        if kind == "random":
            kind = random.choice(["truth", "dare"])
        elif kind not in ("truth", "dare"):
            kind = "truth"

        vip_active = db.is_vip(uid) if uid > 0 else False
        disliked = db.get_disliked_task_hashes(uid) if uid > 0 else set()

        room_key = request.query.get("room", "").strip().upper()
        trap_key = room_key if (room_key and _TRAP_CARDS.get(room_key)) else (str(uid) if _TRAP_CARDS.get(str(uid)) else "")
        if trap_key:
            trap = _TRAP_CARDS[trap_key].pop(0)
            if not _TRAP_CARDS[trap_key]:
                _TRAP_CARDS.pop(trap_key, None)
            tid = _issue_web_task(uid, False)
            return web.json_response({
                "id": tid,
                "category": "trap",
                "category_title": "Secret Trap" if lang == "en" else "Тайная ловушка",
                "emoji": "🕵️",
                "kind": trap["kind"],
                "heat": heat,
                "locked": False,
                "is_trap": True,
                "text": trap["text"],
                "twist": pick_twist(trap["kind"], lang),
            })

        def _filter_disliked(items, text_fn=lambda x: x):
            if not disliked:
                return items
            filtered = [x for x in items if db._task_hash(text_fn(x)) not in disliked]
            return filtered or items

        if cat == "custom" and uid > 0:
            custom_list = db.get_local_custom_tasks(uid, kind)
            if custom_list:
                chosen_text = pick_non_repeating(uid, _filter_disliked(custom_list))
                tid = _issue_web_task(uid, False)
                return web.json_response({
                    "id": tid,
                    "category": "custom",
                    "category_title": "Custom Cards" if lang == "en" else "Свои задания",
                    "emoji": "📝",
                    "kind": kind,
                    "heat": heat,
                    "locked": False,
                    "text": chosen_text,
                    "twist": pick_twist(kind, lang),
                })
            cat = "classic"

        if cat in tasks_extended.SCOINS_DECKS:
            deck = tasks_extended.SCOINS_DECKS[cat]
            unlocked = []
            if uid > 0:
                try:
                    unlocked = json.loads(db.get_user_profile(uid, "Player")["unlocked_decks"] or "[]")
                except Exception:
                    unlocked = []
            if cat not in unlocked and not vip_active:
                return web.json_response({
                    "id": None,
                    "category": cat,
                    "category_title": deck["title"],
                    "emoji": "🪙",
                    "kind": kind,
                    "heat": heat,
                    "locked": True,
                    "cost_sc": deck["cost_sc"],
                    "text": f"🔒 Колода «{deck['title']}» открывается за {deck['cost_sc']} SCoins в Магазине!",
                    "twist": "",
                })
            chosen_text = pick_non_repeating(uid, _filter_disliked(deck[kind]))
            tid = _issue_web_task(uid, cat == "blitz_madness")
            return web.json_response({
                "id": tid,
                "category": cat,
                "category_title": deck["title"],
                "emoji": "⚡" if cat == "blitz_madness" else "🎭",
                "kind": kind,
                "heat": heat,
                "locked": False,
                "text": chosen_text,
                "twist": "⏱ Блиц 15 сек · ×2 SCoins!" if cat == "blitz_madness" else pick_twist(kind, lang),
            })

        cat_source = EN_CATEGORIES if (lang == "en" and EN_CATEGORIES) else CATEGORIES
        if cat == "all_combo":
            if not vip_active:
                return web.json_response({
                    "id": None,
                    "category": "all_combo",
                    "category_title": "All Collection" if lang == "en" else "Вся коллекция",
                    "emoji": "👑",
                    "kind": kind,
                    "heat": heat,
                    "locked": True,
                    "text": f"🔒 {'Unlock in VIP 18+' if lang == 'en' else 'Доступно в VIP 18+'}",
                    "twist": "",
                })
            combo_pool = []
            for cobj in cat_source.values():
                for item in cobj.get(kind, []):
                    combo_pool.append(item["text"] if isinstance(item, dict) else str(item))
            if lang != "en":
                for dobj in tasks_extended.SCOINS_DECKS.values():
                    for txt in dobj.get(kind, []):
                        combo_pool.append(txt)
            chosen_text = pick_non_repeating(uid or 0, _filter_disliked(combo_pool))
            tid = _issue_web_task(uid, True)
            return web.json_response({
                "id": tid,
                "category": "all_combo",
                "category_title": "All Collection" if lang == "en" else "Вся коллекция",
                "emoji": "👑",
                "kind": kind,
                "heat": heat,
                "locked": False,
                "text": chosen_text,
                "twist": pick_twist(kind, lang),
            })

        def _cat_meta(k: str, cobj: dict) -> tuple[bool, str, str]:
            base = CATEGORIES.get(k, {})
            return (
                bool(cobj.get("vip", base.get("vip", False))),
                str(cobj.get("title", base.get("title", k.title()))),
                str(cobj.get("emoji", base.get("emoji", "⚡"))),
            )

        if cat == "mix":
            heat_cats = {
                "light": ("classic", "funny", "philosophical", "dilemmas"),
                "medium": ("party", "romantic", "flirt_chemistry", "flags", "confessions"),
                "hardcore": ("late_night", "extreme", "hardcore", "intimate_18", "voice_tasks"),
            }
            avail_keys = [k for k, c in cat_source.items() if not _cat_meta(k, c)[0] or vip_active]
            preferred = [k for k in avail_keys if k in heat_cats.get(heat, ())]
            cat = random.choice(preferred or avail_keys) if avail_keys else "classic"
        elif cat not in cat_source:
            cat = "classic"

        cat_obj = cat_source[cat]
        is_vip_cat, cat_title, cat_emoji = _cat_meta(cat, cat_obj)
        if is_vip_cat and not vip_active:
            return web.json_response({
                "id": None,
                "category": cat,
                "category_title": cat_title,
                "emoji": cat_emoji,
                "kind": kind,
                "heat": heat,
                "locked": True,
                "text": f"🔒 {'Unlock in VIP 18+' if lang == 'en' else 'Доступно в VIP 18+'}",
                "twist": "",
            })

        items_pool = list(cat_obj[kind])
        if mode_req in ("duo", "group"):
            mode_filtered = [
                it for it in items_pool
                if (it.get("mode", "both") if isinstance(it, dict) else "both") in ("both", mode_req)
            ]
            if mode_filtered:
                items_pool = mode_filtered
        if len(items_pool) >= 6:
            n = len(items_pool)
            t1, t2 = max(2, n // 3), max(4, (2 * n) // 3)
            if heat == "light":
                items_pool = items_pool[:t1]
            elif heat == "medium":
                items_pool = items_pool[t1:t2] or items_pool
            else:
                items_pool = items_pool[t2:] or items_pool

        chosen_item = pick_non_repeating(uid or 0, _filter_disliked(items_pool, text_fn=lambda x: x["text"]), text_fn=lambda x: x["text"])
        tid = _issue_web_task(uid, is_vip_cat)
        return web.json_response({
            "id": tid,
            "category": cat,
            "category_title": cat_title,
            "emoji": cat_emoji,
            "kind": kind,
            "heat": heat,
            "locked": False,
            "text": chosen_item["text"],
            "twist": pick_twist(kind, lang),
        })

    async def handle_api_profile(request: web.Request) -> web.Response:
        raw_uid = int(request.query.get("user_id", "0") or 0)
        raw_name = request.query.get("name", "Player")
        uid, name = _verify_tma_user(request, raw_uid, raw_name)
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        username = request.query.get("username", "") or None
        if uid > 0 and username:
            db.ensure_user(uid, name, username)
        return web.json_response(_profile_payload(uid, name))

    async def handle_api_complete(request: web.Request) -> web.Response:
        data = await request.json()
        raw_uid = int(data.get("user_id", 0) or 0)
        raw_name = str(data.get("name", "Player"))
        uid, name = _verify_tma_user(request, raw_uid, raw_name)
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        ok = bool(data.get("ok", True))
        task_id = str(data.get("task_id") or "")
        if uid <= 0:
            return web.json_response({"score": 0, "delta": 0})
        issued = _WEB_ISSUED_TASKS.pop(task_id, None) if task_id else None
        if task_id and issued is None:
            prof = _profile_payload(uid, name)
            return web.json_response({"score": prof["score"], "delta": 0, "duplicate": True, "profile": prof})
        is_vip_task = bool(issued[1]) if issued else False
        elapsed = (time.monotonic() - float(issued[2])) if (issued and len(issued) >= 3) else 99.0
        reason = None
        cap_reached = False
        if ok:
            if elapsed < 12.0:
                db.add_score(uid, name, 0, completed_inc=1)
                delta = 0
                reason = "too_fast"
            else:
                reward = 8 if is_vip_task else 5
                cap = 120 if db.is_vip(uid) else 60
                delta, cap_reached = db.award_card_scoins(uid, name, reward, cap)
                if cap_reached and delta == 0:
                    reason = "daily_cap"
                db.add_weekly_xp(uid, 16 if is_vip_task else 10)
                db.update_couple_streak(uid)
        else:
            db.add_score(uid, name, 0, penalty_inc=1)
            delta = 0
        prof = _profile_payload(uid, name)
        return web.json_response({"score": prof["score"], "delta": delta, "reason": reason, "cap_reached": cap_reached, "profile": prof})

    async def handle_api_bonus(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0) or 0)
        name = str(data.get("name", "Player"))
        if uid <= 0:
            return web.json_response({"ok": False, "error": "Откройте Spark внутри Telegram"})
        ok, reward, streak, total = db.claim_daily_bonus(uid, name)
        return web.json_response({
            "ok": ok,
            "reward": reward,
            "streak": streak,
            "score": total,
            "profile": _profile_payload(uid, name),
        })

    async def handle_api_shop(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0) or 0)
        name = str(data.get("name", "Player"))
        item_key = str(data.get("item_key", ""))
        if uid <= 0:
            return web.json_response({"ok": False, "error": "Откройте Spark внутри Telegram"})
        if item_key.startswith("deck:"):
            deck_id = item_key.split(":", 1)[1]
            deck = tasks_extended.SCOINS_DECKS.get(deck_id)
            if not deck:
                return web.json_response({"ok": False, "error": "Колода не найдена"})
            ok, bal, _ = db.unlock_user_item(uid, "unlocked_decks", deck_id, deck["cost_sc"])
            return web.json_response({"ok": ok, "score": bal, "reason": "ok" if ok else "Недостаточно SCoins", "profile": _profile_payload(uid, name)})
        if item_key.startswith("quiz:"):
            qid = item_key.split(":", 1)[1]
            qpack = tasks_extended.QUIZ_PACKS.get(qid)
            if not qpack:
                return web.json_response({"ok": False, "error": "Пакет не найден"})
            ok, bal, _ = db.unlock_user_item(uid, "unlocked_quizzes", qid, qpack["cost_sc"])
            return web.json_response({"ok": ok, "score": bal, "reason": "ok" if ok else "Недостаточно SCoins", "profile": _profile_payload(uid, name)})
        if item_key.startswith("title:"):
            tid = item_key.split(":", 1)[1]
            t_obj = next((t for t in tasks_extended.TITLES_CATALOG if t["id"] == tid), None)
            if not t_obj:
                return web.json_response({"ok": False, "error": "Титул не найден"})
            ok, bal, _ = db.unlock_user_item(uid, "unlocked_titles", tid, t_obj["cost_sc"])
            if ok:
                db.equip_title(uid, t_obj["name"])
            return web.json_response({"ok": ok, "score": bal, "reason": "ok" if ok else "Недостаточно SCoins", "profile": _profile_payload(uid, name)})
        if item_key.startswith("equip_title:"):
            tid = item_key.split(":", 1)[1]
            t_obj = next((t for t in tasks_extended.TITLES_CATALOG if t["id"] == tid), None)
            if t_obj:
                db.equip_title(uid, t_obj["name"])
                return web.json_response({"ok": True, "profile": _profile_payload(uid, name)})
            return web.json_response({"ok": False, "error": "Титул не найден"})
        if item_key.startswith("skin:"):
            sid = item_key.split(":", 1)[1]
            s_obj = next((s for s in SKINS_CATALOG if s["id"] == sid), None)
            if not s_obj:
                return web.json_response({"ok": False, "error": "Скин не найден"})
            eff_cost = 0 if db.is_vip(uid) else s_obj["cost_sc"]
            ok, bal, _ = db.unlock_user_item(uid, "unlocked_skins", sid, eff_cost)
            if ok:
                db.equip_skin(uid, sid)
            return web.json_response({"ok": ok, "score": bal, "reason": "ok" if ok else "Недостаточно SCoins", "profile": _profile_payload(uid, name)})
        if item_key.startswith("equip_skin:"):
            sid = item_key.split(":", 1)[1]
            s_obj = next((s for s in SKINS_CATALOG if s["id"] == sid), None)
            if not s_obj:
                return web.json_response({"ok": False, "error": "Скин не найден"})
            prof_now = _profile_payload(uid, name)
            if s_obj["cost_sc"] == 0 or db.is_vip(uid) or sid in (prof_now.get("unlocked_skins") or []):
                db.equip_skin(uid, sid)
                return web.json_response({"ok": True, "profile": _profile_payload(uid, name)})
            return web.json_response({"ok": False, "reason": "Сначала откройте скин"})
        if item_key == "bailout_sc":
            row = db.get_user_profile(uid, name)
            if int(row["score"]) < 600:
                return web.json_response({"ok": False, "reason": "Нужно 600 SCoins", "score": int(row["score"])})
            bal = db.add_score(uid, name, -600)
            db.grant_inventory_item(uid, "bailout_shields", 1)
            return web.json_response({"ok": True, "score": bal, "profile": _profile_payload(uid, name)})
        if item_key == "use_shield":
            row = db.get_user_profile(uid, name)
            shields = int(row["bailout_shields"] or 0)
            if shields <= 0:
                return web.json_response({"ok": False, "error": "Нет щитов в инвентаре"})
            db.grant_inventory_item(uid, "bailout_shields", -1)
            return web.json_response({"ok": True, "profile": _profile_payload(uid, name)})
        legacy_costs = {
            "vip_day": 2500,
            "vip_24h": 2500,
            "freeze": 200,
            "unpenalty": 300,
            "title_spark": 400,
            "title_legend": 800,
            "title_volt": 500,
            "title_diamond": 1000,
            "title_tempt": 1200,
        }
        mapped_key = "vip_day" if item_key == "vip_24h" else item_key
        cost = legacy_costs.get(item_key)
        if cost is None:
            return web.json_response({"ok": False, "error": "Товар не найден", "score": int(db.get_user_profile(uid, name)["score"])})
        ok, balance, reason = db.buy_shop_item(uid, name, mapped_key, cost)
        if not ok and not reason:
            reason = "insufficient_funds"
        err_messages = {
            "unauthorized": "Откройте Spark внутри Telegram",
            "unknown_item": "Товар не найден",
            "insufficient_funds": f"Не хватает SCoins (баланс: {balance})",
            "no_penalties": "У вас сейчас 0 штрафов — списывать нечего!",
        }
        return web.json_response({
            "ok": ok,
            "score": balance,
            "error": "" if ok else err_messages.get(reason, "Не удалось выполнить покупку"),
            "profile": _profile_payload(uid, name) if uid > 0 else None,
        })

    async def handle_api_invoice(request: web.Request) -> web.Response:
        data = await request.json()
        plan = str(data.get("plan", "day"))
        opponent_id = int(data.get("opponent_id", 0) or 0)
        plans = {
            "day": ("Spark VIP 18+ (1 день)", 25, "vip_day"),
            "month": ("Spark VIP 18+ (1 месяц, -75%)", 188, "vip_month"),
            "halfyear": ("Spark VIP 18+ (6 месяцев, -78%)", 999, "vip_halfyear"),
            "year": ("Spark VIP 18+ (1 год, -84%)", 1499, "vip_year"),
            "bailout_15": ("Щит: Откуп от наказания", 15, "item_bailout"),
            "reverse_25": ("Зеркало: Перевод задания сопернику", 25, "item_reverse"),
            "trap_19": ("Тайная карта-подстава", 19, "item_trap"),
            "desire_29": ("Пакет 18+ Тайные совпадения", 29, "item_desire"),
            "spin_9": ("Дополнительное вращение колеса", 9, "item_spin"),
            "duel_gift_15": ("Трофей победителю дуэли (24ч VIP + 1000 SC)", 15, f"duel_gift:{opponent_id}"),
            "streak_freeze_12": ("Заморозка серии дней", 12, "item_streak_freeze"),
            "coins_500": ("500 Spark Coins", 10, "coins_500"),
            "coins_1500": ("1 500 Spark Coins", 30, "coins_1500"),
            "coins_5000": ("5 000 Spark Coins", 100, "coins_5000"),
            "coins_12000": ("12 000 Spark Coins", 240, "coins_12000"),
        }
        title, amount, payload = plans.get(plan, plans["day"])
        try:
            link = await bot.create_invoice_link(
                title=title,
                description="Открывает все 18+ и VIP-колоды Spark без рекламы и обязательных подписок",
                payload=payload,
                provider_token="",
                currency="XTR",
                prices=[LabeledPrice(label=title, amount=amount)],
            )
            return web.json_response({"ok": True, "url": link})
        except Exception as e:
            logging.warning(f"Invoice link error: {e}")
            return web.json_response({"ok": False, "error": "Откройте покупку VIP в чате с ботом"})

    async def handle_api_custom(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0) or 0)
        name = str(data.get("name", "Player"))
        kind = str(data.get("kind", "truth"))
        scope = str(data.get("scope", "local"))
        text = " ".join(str(data.get("text", "")).strip().split())
        if uid <= 0:
            return web.json_response({"ok": False, "error": "Откройте приложение в Telegram"})
        if len(text) < 5 or kind not in ("truth", "dare"):
            return web.json_response({"ok": False, "error": "Введите текст задания (минимум 5 символов)"})
        text = text[:280]
        if scope == "public":
            tid = db.add_public_task(uid, uid, kind, text)
            kb = InlineKeyboardMarkup(
                inline_keyboard=[[
                    InlineKeyboardButton(text="✅ Одобрить", callback_data=f"modtask:approve:{tid}"),
                    InlineKeyboardButton(text="❌ Отклонить", callback_data=f"modtask:reject:{tid}"),
                ]]
            )
            try:
                await bot.send_message(
                    db.CREATOR_ID,
                    f"📝 <b>Из Mini App на модерацию (#{tid})</b>\nОт: {escape(name)} (<code>{uid}</code>)\nТип: {'Правда' if kind == 'truth' else 'Действие'}\n\n{escape(text)}",
                    parse_mode="HTML",
                    reply_markup=kb,
                )
            except Exception:
                pass
        else:
            db.add_custom_task(uid, uid, kind, text)
        return web.json_response({"ok": True, "custom_count": db.count_local_custom_tasks(uid)})

    async def handle_api_custom_list(request: web.Request) -> web.Response:
        raw_uid = int(request.query.get("user_id", "0") or 0)
        uid, _ = _verify_tma_user(request, raw_uid, "Player")
        if not uid or uid <= 0:
            return web.json_response({"items": []})
        with db._connect() as conn:
            rows = conn.execute(
                "SELECT id, kind, task_text FROM custom_tasks WHERE owner_id = ? AND chat_id = ? ORDER BY id DESC LIMIT 100",
                (uid, uid),
            ).fetchall()
        items = [{"id": int(r[0]), "kind": str(r[1]), "text": str(r[2])} for r in rows]
        return web.json_response({"items": items})

    async def handle_api_custom_delete(request: web.Request) -> web.Response:
        data = await request.json()
        raw_uid = int(data.get("user_id", 0) or 0)
        uid, _ = _verify_tma_user(request, raw_uid, "Player")
        tid = int(data.get("id", 0) or 0)
        if not uid or uid <= 0 or tid <= 0:
            return web.json_response({"ok": False, "error": "Invalid params"}, status=400)
        with db._connect() as conn:
            conn.execute("DELETE FROM custom_tasks WHERE id = ? AND owner_id = ?", (tid, uid))
        return web.json_response({"ok": True, "custom_count": db.count_local_custom_tasks(uid)})

    async def handle_api_trap(request: web.Request) -> web.Response:
        data = await request.json()
        raw_uid = int(data.get("user_id", 0) or 0)
        uid, _ = _verify_tma_user(request, raw_uid, "Player")
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        room = str(data.get("room", "")).strip().upper()
        kind = str(data.get("kind", "dare"))
        if kind not in ("truth", "dare"):
            kind = "dare"
        text = " ".join(str(data.get("text", "")).strip().split())[:280]
        if len(text) < 4:
            return web.json_response({"ok": False, "error": "Слишком короткий текст"}, status=400)
        key = room if room else str(uid)
        _TRAP_CARDS.setdefault(key, []).append({"kind": kind, "text": text, "from": uid})
        if len(_TRAP_CARDS) > 1000:
            _TRAP_CARDS.pop(next(iter(_TRAP_CARDS)), None)
        return web.json_response({"ok": True})

    async def handle_api_confessions_get(request: web.Request) -> web.Response:
        uid = int(request.query.get("user_id", "0") or 0)
        items = db.get_confessions_feed(limit=20, viewer_id=uid)
        return web.json_response({"items": items})

    async def handle_api_confessions_post(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0) or 0)
        name = str(data.get("name", "Player"))
        text = str(data.get("text", ""))
        if uid <= 0:
            return web.json_response({"ok": False, "error": "Откройте приложение в Telegram"})
        ok, res = db.add_confession(uid, text)
        if not ok:
            errs = {
                "too_short": "Напишите хотя бы 10 символов",
                "links_forbidden": "Без ссылок и @юзернеймов (полная анонимность)",
                "banned": "Доступ ограничен",
            }
            return web.json_response({"ok": False, "error": errs.get(str(res), "Ошибка публикации")})
        score = db.add_score(uid, name, 5)
        return web.json_response({
            "ok": True,
            "id": res,
            "score": score,
            "items": db.get_confessions_feed(limit=20, viewer_id=uid),
        })

    async def handle_api_confessions_react(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0) or 0)
        cid = int(data.get("id", 0) or 0)
        rx = str(data.get("reaction", ""))
        updated = db.react_confession(cid, uid, rx)
        if not updated:
            return web.json_response({"ok": False})
        return web.json_response({"ok": True, "item": updated})

    async def handle_api_confessions_report(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0) or 0)
        cid = int(data.get("id", 0) or 0)
        added, conf_row, auto_hidden = db.report_confession(cid, uid)
        if added and conf_row:
            dest = int(MOD_CHAT_ID) if MOD_CHAT_ID else db.CREATOR_ID
            mod_kb = InlineKeyboardMarkup(
                inline_keyboard=[[
                    InlineKeyboardButton(text="🗑 Скрыть", callback_data=f"modconf:hide:{conf_row['id']}"),
                    InlineKeyboardButton(text="🚫 Бан автора", callback_data=f"modban:{conf_row['author_id']}:1"),
                ]]
            )
            try:
                await bot.send_message(
                    dest,
                    f"🚨 <b>Жалоба из Mini App на признание #{conf_row['id']}</b>\nАвтор ID: <code>{conf_row['author_id']}</code>\n\n{escape(conf_row['text'])}",
                    parse_mode="HTML",
                    reply_markup=mod_kb,
                )
            except Exception:
                pass
        return web.json_response({"ok": True, "added": added, "hidden": auto_hidden})

    async def handle_api_compat_get(request: web.Request) -> web.Response:
        code = request.query.get("code", "").strip()
        if code:
            sess = db.get_compat_session(code)
            return web.json_response({"questions": COMPAT_QUESTIONS, "session": sess})
        return web.json_response({"questions": COMPAT_QUESTIONS, "session": None})

    async def handle_api_compat_post(request: web.Request) -> web.Response:
        data = await request.json()
        mode = str(data.get("mode", "local"))
        uid = int(data.get("user_id", 0) or 0)
        name1 = str(data.get("name1", "Игрок 1")).strip() or "Игрок 1"
        name2 = str(data.get("name2", "Игрок 2")).strip() or "Игрок 2"
        ans1 = [int(x) for x in (data.get("answers1") or [])[:5]]
        ans2 = [int(x) for x in (data.get("answers2") or [])[:5]]
        code = str(data.get("code", "")).strip()

        if mode == "create_link":
            new_code = db.create_compat_session(uid, name1, ans1)
            link = f"https://t.me/{BOT_USERNAME}?start=compat_{new_code}"
            return web.json_response({"ok": True, "code": new_code, "link": link})

        if mode == "complete_link" and code:
            res = db.complete_compat_session(code, uid, name2, ans2)
            if not res:
                return web.json_response({"ok": False, "error": "Сессия не найдена"})
            pct = int(res["score_pct"])
            diff_idx = [i for i in range(5) if res["creator_answers"][i] != res["partner_answers"][i]]
            bond = COMPAT_QUESTIONS[diff_idx[0] if diff_idx else 0]["bond"]
            if res["creator_id"] and res["creator_id"] != uid:
                try:
                    await bot.send_message(
                        res["creator_id"],
                        format_compat_result(res, lang_of(res["creator_id"])),
                        parse_mode="HTML",
                    )
                except Exception:
                    pass
            return web.json_response({
                "ok": True,
                "score_pct": pct,
                "verdict": compat_verdict(pct, "ru"),
                "matches": res.get("matches", 0),
                "bond": bond,
                "name1": res["creator_name"],
                "name2": res["partner_name"],
            })

        # Локальный режим на одном телефоне (Pass & Play в Mini App)
        pct, matches = db.compute_compatibility_score(ans1, ans2, seed=sum(ans1) * 7 + sum(ans2) * 13 + uid)
        diff_idx = [i for i in range(min(len(ans1), len(ans2))) if ans1[i] != ans2[i]]
        bond = COMPAT_QUESTIONS[diff_idx[0] if diff_idx else random.randrange(len(COMPAT_QUESTIONS))]["bond"]
        return web.json_response({
            "ok": True,
            "score_pct": pct,
            "verdict": compat_verdict(pct, "ru"),
            "matches": matches,
            "bond": bond,
            "name1": name1,
            "name2": name2,
        })

    app = web.Application()
    app.router.add_get("/", handle_index)
    app.router.add_get("/spark.css", handle_spark_css)
    app.router.add_get("/spark.js", handle_spark_js)
    app.router.add_get("/spark-mascot.png", handle_mascot_png)
    app.router.add_get("/spark-anim.mp4", handle_mascot_mp4)
    app.router.add_get("/spark-anim.webp", handle_spark_anim)
    app.router.add_get("/spark.glb", handle_spark_glb)
    if (webapp_dir / "assets").is_dir():
        app.router.add_static("/assets", webapp_dir / "assets")
    app.router.add_get("/api/categories", handle_api_categories)
    app.router.add_get("/api/stats", handle_api_stats)
    async def handle_api_task_feedback(request: web.Request) -> web.Response:
        try:
            data = await request.json()
        except Exception:
            data = {}
        raw_uid = int(data.get("user_id") or 0)
        uid, _ = _verify_tma_user(request, raw_uid, "Player")
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        text = str(data.get("text") or "").strip()
        vote = int(data.get("vote") or 0)
        if not text or vote not in (1, -1):
            return web.json_response({"ok": False, "error": "Invalid feedback"}, status=400)
        if uid > 0:
            db.set_task_feedback(uid, text, vote)
        return web.json_response({"ok": True, "vote": vote})

    async def handle_api_task_feedback_reset(request: web.Request) -> web.Response:
        try:
            data = await request.json()
        except Exception:
            data = {}
        raw_uid = int(data.get("user_id") or 0)
        uid, _ = _verify_tma_user(request, raw_uid, "Player")
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        cleared = db.reset_disliked_tasks(uid) if uid > 0 else 0
        return web.json_response({"ok": True, "cleared": cleared})

    app.router.add_get("/api/task", handle_api_task)
    app.router.add_post("/api/task/feedback", handle_api_task_feedback)
    app.router.add_post("/api/task/feedback/reset", handle_api_task_feedback_reset)
    app.router.add_get("/api/profile", handle_api_profile)
    app.router.add_post("/api/complete", handle_api_complete)
    app.router.add_post("/api/bonus", handle_api_bonus)
    app.router.add_post("/api/shop", handle_api_shop)
    app.router.add_post("/api/invoice", handle_api_invoice)

    _TTS_SEM = asyncio.Semaphore(4)
    _TTS_MEM_CACHE: dict[str, bytes] = {}

    async def handle_api_tts(request: web.Request) -> web.StreamResponse:
        import hashlib
        text = (request.query.get("text") or "").strip()[:400]
        if not text:
            return web.Response(status=400, text="empty text")
        lang = (request.query.get("lang") or "ru").lower()
        voices = (
            [("en-US-EmmaMultilingualNeural", "+8%")]
            if lang.startswith("en")
            else [("ru-RU-SvetlanaNeural", "+10%")]
        )
        key = hashlib.sha256(f"{voices[0][0]}:{voices[0][1]}:{text}".encode("utf-8")).hexdigest()[:24]
        cached_bytes = _TTS_MEM_CACHE.get(key)
        if cached_bytes:
            return web.Response(
                body=cached_bytes,
                content_type="audio/mpeg",
                headers={"Cache-Control": "public, max-age=86400"},
            )
        cache_dir = Path("/tmp/spark_tts_cache")
        cache_dir.mkdir(parents=True, exist_ok=True)
        mp3_path = cache_dir / f"{key}.mp3"
        if mp3_path.exists() and mp3_path.stat().st_size > 256:
            data = mp3_path.read_bytes()
            if len(_TTS_MEM_CACHE) > 150:
                _TTS_MEM_CACHE.pop(next(iter(_TTS_MEM_CACHE)), None)
            _TTS_MEM_CACHE[key] = data
            return web.Response(
                body=data,
                content_type="audio/mpeg",
                headers={"Cache-Control": "public, max-age=86400"},
            )

        last_exc: Exception | None = None
        try:
            async with _TTS_SEM:
                if mp3_path.exists() and mp3_path.stat().st_size > 256:
                    data = mp3_path.read_bytes()
                else:
                    files = sorted(cache_dir.glob("*.mp3"), key=lambda p: p.stat().st_mtime)
                    for old in files[:-250]:
                        old.unlink(missing_ok=True)
                    data = b""
                    try:
                        import edge_tts
                        voice, rate = voices[0]
                        comm = edge_tts.Communicate(text, voice, rate=rate)
                        await asyncio.wait_for(comm.save(str(mp3_path)), timeout=5.5)
                        if mp3_path.exists() and mp3_path.stat().st_size > 256:
                            data = mp3_path.read_bytes()
                    except Exception as e_exc:
                        last_exc = e_exc
                        mp3_path.unlink(missing_ok=True)
                    if not data:
                        import io
                        from gtts import gTTS
                        short_lang = "en" if lang.startswith("en") else "ru"
                        def _gen_gtts() -> bytes:
                            buf = io.BytesIO()
                            gTTS(text=text, lang=short_lang, slow=False).write_to_fp(buf)
                            return buf.getvalue()
                        data = await asyncio.wait_for(asyncio.to_thread(_gen_gtts), timeout=6.0)
                        if len(data) > 256:
                            mp3_path.write_bytes(data)
                    if not data or len(data) <= 256:
                        raise last_exc or RuntimeError("empty tts output")
                if len(_TTS_MEM_CACHE) > 150:
                    _TTS_MEM_CACHE.pop(next(iter(_TTS_MEM_CACHE)), None)
                _TTS_MEM_CACHE[key] = data
                return web.Response(
                    body=data,
                    content_type="audio/mpeg",
                    headers={"Cache-Control": "public, max-age=86400"},
                )
        except Exception as exc:
            mp3_path.unlink(missing_ok=True)
            err_msg = f"{type(exc).__name__}: {exc}".strip(": ")
            return web.Response(status=503, text=f"tts unavailable: {err_msg}")

    app.router.add_get("/api/tts", handle_api_tts)
    app.router.add_get("/api/custom", handle_api_custom_list)
    app.router.add_post("/api/custom", handle_api_custom)
    app.router.add_post("/api/custom/delete", handle_api_custom_delete)
    app.router.add_post("/api/trap", handle_api_trap)
    app.router.add_get("/api/confessions", handle_api_confessions_get)
    app.router.add_post("/api/confessions", handle_api_confessions_post)
    app.router.add_post("/api/confessions/react", handle_api_confessions_react)
    app.router.add_post("/api/confessions/report", handle_api_confessions_report)
    app.router.add_get("/api/compat", handle_api_compat_get)
    ROOMS: dict[str, dict] = {}

    def _prune_rooms() -> None:
        now = time.time()
        stale = [k for k, v in ROOMS.items() if now - v.get("updated_at", 0) > 1800]
        for k in stale:
            ROOMS.pop(k, None)
        if len(ROOMS) > 2000:
            oldest = sorted(ROOMS.items(), key=lambda kv: kv[1].get("updated_at", 0))[:500]
            for k, _ in oldest:
                ROOMS.pop(k, None)

    def _pick_dare(deck: str) -> str:
        if deck in tasks_extended.SCOINS_DECKS:
            return random.choice(tasks_extended.SCOINS_DECKS[deck]["dare"])
        cat_obj = CATEGORIES.get(deck) or CATEGORIES.get("classic")
        return random.choice(cat_obj["dare"]) if cat_obj and cat_obj.get("dare") else "Сделай комплимент сопернику!"

    def _safe_room(room: dict) -> dict:
        safe = dict(room)
        if room.get("winner") is None:
            safe["mine_indices"] = []
        return safe

    def _settle_room_escrow(room: dict) -> None:
        if room.get("escrow_paid") or room.get("escrow_pot", 0) <= 0 or room.get("winner") is None:
            return
        w_idx = int(room["winner"])
        if 0 <= w_idx < len(room["players"]):
            w = room["players"][w_idx]
            if w["id"] > 0:
                db.transfer_escrow(w["id"], w["name"], int(room["escrow_pot"]))
                db.grant_inventory_item(w["id"], "duels_won", 1)
                db.add_weekly_xp(w["id"], 25)
        room["escrow_paid"] = True

    async def handle_api_room_create(request: web.Request) -> web.Response:
        _prune_rooms()
        data = await request.json()
        uid, name = _verify_tma_user(request, int(data.get("user_id", 0) or 0), str(data.get("name", "Игрок 1"))[:32])
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        game = str(data.get("game", "tod"))
        deck = str(data.get("deck", "classic"))
        stake_sc = min(5000, max(0, int(data.get("stake_sc", 0) or 0)))
        mines_count = min(8, max(2, int(data.get("mines_count", 3) or 3)))
        escrow_pot = 0
        if stake_sc > 0 and uid > 0:
            ok_pay, bal = db.transfer_escrow(uid, name, -stake_sc)
            if not ok_pay:
                return web.json_response({"ok": False, "error": f"Недостаточно SCoins для ставки {stake_sc} (баланс: {bal})"})
            escrow_pot = stake_sc
        code = "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(6))
        mines = sorted(random.sample(range(16), mines_count))
        ROOMS[code] = {
            "code": code,
            "game": game,
            "deck": deck,
            "grid_size": 4,
            "stake_sc": stake_sc,
            "escrow_pot": escrow_pot,
            "escrow_paid": False,
            "mines_count": mines_count,
            "updated_at": time.time(),
            "players": [{"id": uid, "name": name}],
            "turn": 0,
            "pot_sc": 0,
            "board": [""] * 16,
            "movesX": [],
            "movesO": [],
            "mine_indices": mines,
            "revealed": [],
            "winner": None,
            "loser": None,
            "punishment": None,
            "card": None,
            "desire": {},
            "traps": [],
        }
        return web.json_response({"ok": True, "code": code, "room": _safe_room(ROOMS[code])})

    async def handle_api_room_join(request: web.Request) -> web.Response:
        _prune_rooms()
        data = await request.json()
        code = str(data.get("code", "")).strip().upper()
        uid, name = _verify_tma_user(request, int(data.get("user_id", 0) or 0), str(data.get("name", "Игрок 2"))[:32])
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        room = ROOMS.get(code)
        if not room:
            return web.json_response({"ok": False, "error": "Комната не найдена или устарела"})
        already = any(p["id"] == uid for p in room["players"])
        if not already:
            if len(room["players"]) >= 2:
                return web.json_response({"ok": False, "error": "В комнате уже есть 2 игрока"})
            stake = int(room.get("stake_sc", 0))
            if stake > 0 and uid > 0:
                ok_pay, bal = db.transfer_escrow(uid, name, -stake)
                if not ok_pay:
                    return web.json_response({"ok": False, "error": f"Для входа нужна ставка {stake} SC (у вас: {bal})"})
                room["escrow_pot"] = int(room.get("escrow_pot", 0)) + stake
            room["players"].append({"id": uid, "name": name})
        room["updated_at"] = time.time()
        return web.json_response({"ok": True, "code": code, "room": _safe_room(room)})

    async def handle_api_room_state(request: web.Request) -> web.Response:
        code = str(request.query.get("code", "")).strip().upper()
        room = ROOMS.get(code)
        if not room:
            return web.json_response({"ok": False, "error": "Комната не найдена"})
        return web.json_response({"ok": True, "room": _safe_room(room)})

    async def handle_api_room_action(request: web.Request) -> web.Response:
        data = await request.json()
        code = str(data.get("code", "")).strip().upper()
        uid, _ = _verify_tma_user(request, int(data.get("user_id", 0) or 0), "Player")
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        action = str(data.get("action", ""))
        room = ROOMS.get(code)
        if not room:
            return web.json_response({"ok": False, "error": "Комната не найдена"})
        room["updated_at"] = time.time()
        has_bot = any(p["id"] == -1 for p in room["players"])
        if has_bot and (action == "tod_draw" or (action == "switch_game" and str(data.get("game", "")) == "tod")):
            return web.json_response({
                "ok": False,
                "error": "Правда/Действие — только с реальным игроком! С ботом играй в Мины 4×4 или Крестики 4×4",
                "room": _safe_room(room),
            })
        # Server-side turn guard when 2 distinct players are in an online room
        if action in ("tictac_tap", "mines_tap", "tod_draw", "tod_done") and len(room["players"]) >= 2:
            cur_player = room["players"][room["turn"]]
            if cur_player["id"] > 0 and uid > 0 and cur_player["id"] != uid:
                return web.json_response({"ok": False, "error": f"Сейчас ходит {cur_player['name']}", "room": _safe_room(room)})
        if action == "tod_draw":
            kind = str(data.get("kind", "random"))
            if kind == "random":
                kind = random.choice(["truth", "dare"])
            elif kind not in ("truth", "dare"):
                kind = "truth"
            r_deck = str(data.get("deck") or room.get("deck") or "classic")
            room["deck"] = r_deck
            if r_deck in tasks_extended.SCOINS_DECKS:
                pool = tasks_extended.SCOINS_DECKS[r_deck][kind]
                chosen_text = random.choice(pool)
            else:
                c_obj = CATEGORIES.get(r_deck) or CATEGORIES.get("classic")
                chosen_text = random.choice(c_obj[kind])["text"]
            room["card"] = {
                "kind": kind,
                "text": chosen_text,
                "twist": pick_twist(kind, "ru"),
                "player_idx": room["turn"],
            }
        elif action == "tod_done":
            room["card"] = None
            room["turn"] = 1 - room["turn"]
        elif action == "tictac_tap":
            idx = int(data.get("index", -1))
            if 0 <= idx < 16 and room["board"][idx] == "" and room["winner"] is None:
                mark = "X" if room["turn"] == 0 else "O"
                q = room["movesX"] if mark == "X" else room["movesO"]
                if len(q) >= 5:
                    old = q.pop(0)
                    room["board"][old] = ""
                q.append(idx)
                room["board"][idx] = mark
                if any(room["board"][a] == room["board"][b] == room["board"][c] == room["board"][d] == mark for a, b, c, d in WINS_4X4):
                    room["winner"] = room["turn"]
                    room["loser"] = 1 - room["turn"]
                    room["punishment"] = _pick_dare(room["deck"])
                    _settle_room_escrow(room)
                else:
                    room["turn"] = 1 - room["turn"]
        elif action == "mines_tap":
            idx = int(data.get("index", -1))
            if 0 <= idx < 16 and idx not in room["revealed"] and room["winner"] is None:
                room["revealed"].append(idx)
                if idx in room["mine_indices"]:
                    room["loser"] = room["turn"]
                    room["winner"] = 1 - room["turn"]
                    room["punishment"] = _pick_dare(room["deck"])
                    _settle_room_escrow(room)
                else:
                    room["pot_sc"] = int(room.get("pot_sc", 0)) + 15
                    safe_total = 16 - len(room["mine_indices"])
                    if len(room["revealed"]) >= safe_total:
                        room["winner"] = room["turn"]
                        room["loser"] = 1 - room["turn"]
                        room["punishment"] = _pick_dare(room["deck"])
                        _settle_room_escrow(room)
                    else:
                        room["turn"] = 1 - room["turn"]
        elif action == "reset":
            mines_count = min(8, max(2, int(data.get("mines_count", room.get("mines_count", 3)) or 3)))
            room["mines_count"] = mines_count
            room["grid_size"] = 4
            room["board"] = [""] * 16
            room["movesX"] = []
            room["movesO"] = []
            room["pot_sc"] = 0
            room["escrow_paid"] = False
            room["mine_indices"] = sorted(random.sample(range(16), mines_count))
            room["revealed"] = []
            room["winner"] = None
            room["loser"] = None
            room["punishment"] = None
            room["card"] = None
            room["turn"] = 0
        elif action == "add_bot":
            if len(room["players"]) == 1:
                room["players"].append({"id": -1, "name": "Spark Bot"})
                if room.get("game") == "tod":
                    room["game"] = "tictac"
                    room["card"] = None
        elif action == "switch_game":
            gname = str(data.get("game", "tod"))
            if gname in ("tod", "mines", "tictac"):
                room["game"] = gname
                room["winner"] = None
                room["loser"] = None
                room["punishment"] = None
                room["card"] = None

        # Smart Bot 4x4 auto-move if Player 2 is Spark Bot (-1)
        if room["winner"] is None and len(room["players"]) == 2 and room["players"][room["turn"]]["id"] == -1:
            if room["game"] == "tod":
                room["game"] = "tictac"
                room["card"] = None
                room["turn"] = 0
            elif room["game"] == "tictac":
                b_idx = _pick_bot_tictac_4x4(room["board"], room["movesO"])
                if b_idx is not None:
                    if len(room["movesO"]) >= 5:
                        old = room["movesO"].pop(0)
                        room["board"][old] = ""
                    room["movesO"].append(b_idx)
                    room["board"][b_idx] = "O"
                    if any(room["board"][a] == room["board"][b] == room["board"][c] == room["board"][d] == "O" for a, b, c, d in WINS_4X4):
                        room["winner"] = 1
                        room["loser"] = 0
                        room["punishment"] = _pick_dare(room["deck"])
                        _settle_room_escrow(room)
                    else:
                        room["turn"] = 0
            elif room["game"] == "mines":
                unrev = [i for i in range(16) if i not in room["revealed"]]
                if unrev:
                    b_idx = random.choice(unrev)
                    room["revealed"].append(b_idx)
                    if b_idx in room["mine_indices"]:
                        room["loser"] = 1
                        room["winner"] = 0
                        room["punishment"] = _pick_dare(room["deck"])
                        _settle_room_escrow(room)
                    else:
                        room["pot_sc"] = int(room.get("pot_sc", 0)) + 15
                        safe_total = 16 - len(room["mine_indices"])
                        if len(room["revealed"]) >= safe_total:
                            room["winner"] = 1
                            room["loser"] = 0
                            room["punishment"] = _pick_dare(room["deck"])
                            _settle_room_escrow(room)
                        else:
                            room["turn"] = 0
        return web.json_response({"ok": True, "room": _safe_room(room)})

    async def handle_api_wheel(request: web.Request) -> web.Response:
        data = await request.json()
        uid, name = _verify_tma_user(request, int(data.get("user_id", 0) or 0), str(data.get("name", "Player")))
        if uid is None:
            return web.json_response({"ok": False, "error": "Invalid initData"}, status=401)
        extra_paid = bool(data.get("extra_paid", False))
        wedges = [25, 50, 75, 100, 150, 250]
        weights = [30, 28, 18, 13, 7, 4]
        idx = random.choices(range(len(wedges)), weights=weights, k=1)[0]
        prize = wedges[idx]
        if uid > 0:
            ok_spin, new_bal = db.spin_wheel_db(uid, name, prize, extra_paid)
            if not ok_spin:
                return web.json_response({"ok": False, "error": "Сегодня бесплатное вращение уже использовано. Доп. вращение — 9 ⭐"})
            prof = _profile_payload(uid, name)
        else:
            new_bal = prize
            prof = None
        return web.json_response({"ok": True, "prize": prize, "wedge_index": idx, "score": new_bal, "profile": prof})

    async def handle_api_party_get(request: web.Request) -> web.Response:
        uid, _ = _verify_tma_user(request, int(request.query.get("user_id", "0") or 0), "Player")
        if uid is None or uid <= 0:
            return web.json_response({"ok": True, "party": None})
        return web.json_response({"ok": True, "party": db.get_offline_game(uid)})

    async def handle_api_party_post(request: web.Request) -> web.Response:
        data = await request.json()
        uid, _ = _verify_tma_user(request, int(data.get("user_id", 0) or 0), "Player")
        if uid is None or uid <= 0:
            return web.json_response({"ok": True})
        if data.get("clear"):
            db.delete_offline_game(uid)
            return web.json_response({"ok": True})
        players = [str(p)[:24] for p in (data.get("players") or [])[:12]]
        stats = data.get("stats") if isinstance(data.get("stats"), dict) else {}
        db.save_offline_game(uid, players, stats, str(data.get("asker", "")), str(data.get("target", "")), data.get("kind"))
        return web.json_response({"ok": True})

    _PAIR_ROOMS: dict[tuple[int, int], str] = {}

    def _get_or_create_pair_room(u1: int, n1: str, u2: int, n2: str) -> str:
        pair = (min(u1, u2), max(u1, u2))
        code = _PAIR_ROOMS.get(pair)
        if code and code in ROOMS:
            return code
        code = "M" + "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(5))
        ROOMS[code] = {
            "code": code,
            "game": "tod",
            "deck": "classic",
            "grid_size": 4,
            "stake_sc": 0,
            "escrow_pot": 0,
            "escrow_paid": False,
            "mines_count": 3,
            "updated_at": time.time(),
            "players": [{"id": u1, "name": n1[:32]}, {"id": u2, "name": n2[:32]}],
            "turn": 0,
            "pot_sc": 0,
            "board": [""] * 16,
            "movesX": [],
            "movesO": [],
            "mine_indices": sorted(random.sample(range(16), 3)),
            "revealed": [],
            "winner": None,
            "loser": None,
            "punishment": None,
            "card": None,
            "desire": {},
            "traps": [],
        }
        _PAIR_ROOMS[pair] = code
        return code

    async def handle_api_match_join(request: web.Request) -> web.Response:
        data = await request.json()
        uid, name = _verify_tma_user(request, int(data.get("user_id", 0) or 0), str(data.get("name", "Player")))
        if uid is None or uid <= 0:
            return web.json_response({"ok": False, "error": "Откройте Spark внутри Telegram"})
        partner_id, partner_name = db.enqueue_or_match(uid, name)
        if partner_id:
            code = _get_or_create_pair_room(uid, name, partner_id, partner_name or "Игрок")
            try:
                await bot.send_message(partner_id, f"🔥 Напарник найден: <b>{escape(name)}</b>! Заходи в Mini App → Арена.", parse_mode="HTML")
            except Exception:
                pass
            return web.json_response({"ok": True, "matched": True, "partner_id": partner_id, "partner_name": partner_name, "room_code": code, "room": _safe_room(ROOMS[code])})
        return web.json_response({"ok": True, "matched": False})

    async def handle_api_match_status(request: web.Request) -> web.Response:
        uid, name = _verify_tma_user(request, int(request.query.get("user_id", "0") or 0), "Player")
        if uid is None or uid <= 0:
            return web.json_response({"matched": False})
        pid = db.get_partner(uid)
        if not pid:
            return web.json_response({"matched": False, "partner_id": None})
        p_prof = db.get_user_profile(pid, "Соперник")
        p_name = p_prof["name"] if p_prof else "Соперник"
        code = _get_or_create_pair_room(uid, name, pid, p_name)
        return web.json_response({"matched": True, "partner_id": pid, "partner_name": p_name, "room_code": code, "room": _safe_room(ROOMS[code])})

    async def handle_api_match_leave(request: web.Request) -> web.Response:
        data = await request.json()
        uid, _ = _verify_tma_user(request, int(data.get("user_id", 0) or 0), "Player")
        if uid and uid > 0:
            db.leave_match(uid)
        return web.json_response({"ok": True})

    async def handle_api_lang(request: web.Request) -> web.Response:
        data = await request.json()
        uid, name = _verify_tma_user(request, int(data.get("user_id", 0) or 0), str(data.get("name", "Player")))
        lang_val = "en" if str(data.get("lang", "ru")) == "en" else "ru"
        if uid and uid > 0:
            db.set_user_lang(uid, name, lang_val)
        return web.json_response({"ok": True, "lang": lang_val})

    async def handle_health(request: web.Request) -> web.Response:
        return web.json_response({"ok": True})

    async def handle_api_league(request: web.Request) -> web.Response:
        return web.json_response({"ok": True, "league": db.get_weekly_league(20)})

    async def handle_api_analytics(request: web.Request) -> web.Response:
        data = await request.json()
        uid = int(data.get("user_id", 0) or 0)
        ev = str(data.get("event", ""))[:64]
        meta = data.get("meta") if isinstance(data.get("meta"), dict) else {}
        if ev:
            db.log_analytics(uid, ev, meta)
        return web.json_response({"ok": True})

    async def handle_api_desire_cards(request: web.Request) -> web.Response:
        uid = int(request.query.get("user_id", "0") or 0)
        vip_flag = db.is_vip(uid) if uid > 0 else False
        cards = [c for c in tasks_extended.DESIRE_CARDS if not c["vip"] or vip_flag]
        return web.json_response({"ok": True, "vip": vip_flag, "cards": cards})

    async def handle_api_quiz_pack(request: web.Request) -> web.Response:
        pid = str(request.query.get("pack", "quiz_movies"))
        uid = int(request.query.get("user_id", "0") or 0)
        pack = tasks_extended.QUIZ_PACKS.get(pid, tasks_extended.QUIZ_PACKS["quiz_movies"])
        vip_flag = db.is_vip(uid) if uid > 0 else False
        unlocked = ["quiz_movies"]
        if uid > 0:
            try:
                unlocked = json.loads(db.get_user_profile(uid, "Player")["unlocked_quizzes"] or '["quiz_movies"]')
            except Exception:
                pass
        locked = (pid not in unlocked) and (not (pack["vip_only"] and vip_flag)) and pack["cost_sc"] > 0
        return web.json_response({"ok": True, "id": pid, "title": pack["title"], "cost_sc": pack["cost_sc"], "locked": locked, "items": [] if locked else pack["items"]})

    app.router.add_post("/api/compat", handle_api_compat_post)
    app.router.add_post("/api/room/create", handle_api_room_create)
    app.router.add_post("/api/room/join", handle_api_room_join)
    app.router.add_get("/api/room/state", handle_api_room_state)
    app.router.add_post("/api/room/action", handle_api_room_action)
    app.router.add_get("/api/league", handle_api_league)
    app.router.add_post("/api/analytics", handle_api_analytics)
    app.router.add_get("/health", handle_health)
    app.router.add_post("/api/wheel", handle_api_wheel)
    app.router.add_get("/api/desire/cards", handle_api_desire_cards)
    app.router.add_get("/api/quiz/pack", handle_api_quiz_pack)
    app.router.add_get("/api/party", handle_api_party_get)
    app.router.add_post("/api/party", handle_api_party_post)
    app.router.add_post("/api/match/join", handle_api_match_join)
    app.router.add_get("/api/match/status", handle_api_match_status)
    app.router.add_post("/api/match/leave", handle_api_match_leave)
    app.router.add_post("/api/lang", handle_api_lang)

    try:
        if webhook_base and (os.getenv("WEBHOOK_URL") or os.getenv("RAILWAY_PUBLIC_DOMAIN")):
            from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application

            webhook_path = "/webhook"
            webhook_secret = os.getenv("WEBHOOK_SECRET") or hashlib.sha256(BOT_TOKEN.encode("utf-8")).hexdigest()[:32]
            await bot.set_webhook(f"{webhook_base}{webhook_path}", secret_token=webhook_secret)
            SimpleRequestHandler(dispatcher=dp, bot=bot, secret_token=webhook_secret).register(app, path=webhook_path)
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
