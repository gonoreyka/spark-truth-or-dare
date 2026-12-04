import json
import os
import urllib.request
import urllib.error

API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
RAW_PROMPT = os.environ.get("PROMPT", "").strip()


def write_reply(text: str) -> None:
    with open("gemini_reply.txt", "w", encoding="utf-8") as f:
        f.write(text)


def main() -> None:
    if not API_KEY:
        write_reply("❌ Не задан `GEMINI_API_KEY` в Settings → Secrets and variables → Actions.")
        return

    prompt = RAW_PROMPT
    for prefix in ("/ai ", "@gemini "):
        if prompt.startswith(prefix):
            prompt = prompt[len(prefix):].strip()
            break

    # Collect lightweight repo file list
    files = []
    for root, dirs, filenames in os.walk("."):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d != "__pycache__"]
        for name in filenames:
            path = os.path.join(root, name).lstrip("./")
            files.append(path)

    system_instruction = (
        "Ты — автономный разработчик репозитория spark-truth-or-dare. "
        "Отвечай строго в JSON формате: "
        '{"reply": "краткий ответ пользователю по-русски", "edits": [{"path": "относительный/путь", "content": "полное новое содержимое файла"}]}. '
        "Если менять файлы не нужно, оставь edits пустым массивом []."
    )

    user_msg = f"Файлы репозитория: {', '.join(files[:60])}\n\nЗапрос пользователя:\n{prompt}"

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={API_KEY}"
    payload = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"role": "user", "parts": [{"text": user_msg}]}],
        "generationConfig": {"responseMimeType": "application/json"},
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        result = json.loads(text)
    except Exception as e:
        write_reply(f"❌ Ошибка Gemini API: `{e}`")
        return

    edits = result.get("edits") or []
    changed = []
    for item in edits:
        path = item.get("path", "").lstrip("/")
        content = item.get("content")
        if not path or content is None or ".." in path:
            continue
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        changed.append(path)

    reply = result.get("reply", "Готово.")
    if changed:
        reply += "\n\nИзменённые файлы:\n" + "\n".join(f"- `{p}`" for p in changed)
    write_reply(reply)


if __name__ == "__main__":
    main()
