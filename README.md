# SPARK 18+ · Rust + Svelte 5 Telegram Bot & Mini App

100% Full-Bleed Neo-Pop Telegram Mini App & Bot powered by:
- **Backend**: Rust (`Axum 0.8` + `Tokio` + `Teloxide 0.13` + `SQLx SQLite WAL` + native `WebSockets`)
- **Frontend**: Svelte 5 + Vite (~47 kB gzip) with 6-layer procedural 60 FPS Spark mascot rig, 3-state dynamic heat morphing, and 4 real-time Arena mini-games
- **Content**: 15 embedded Russian decks (1 746 tasks) in `data/tasks.json`

## Local Run
```bash
cd frontend && npm install && npm run build && cd ..
BOT_TOKEN="your_token" WEBAPP_URL="https://your-domain" cargo run --release
```

## Deploy (Railway / Docker)
Push `main` to GitHub — Railway automatically builds the multi-stage `Dockerfile` (`frontend` → `rust-builder` → `debian:bookworm-slim`) and runs `/app/spark-server`.
