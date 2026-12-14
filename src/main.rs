mod api;
mod bot;
mod db;
mod state;
mod tasks;
mod ws;

use axum::{routing::get, Router};
use std::net::SocketAddr;
use tower_http::{
    compression::CompressionLayer,
    cors::CorsLayer,
    services::{ServeDir, ServeFile},
    trace::TraceLayer,
};
use tracing::info;

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "spark_server=info,tower_http=info".into()),
        )
        .init();

    let cfg = state::AppConfig::from_env();
    let pool = db::init_pool(&cfg.database_url)
        .await
        .expect("Failed to initialize SQLite database");
    let catalog = tasks::TaskCatalog::load();

    info!(
        "Loaded {} SPARK decks into memory",
        catalog.decks.len()
    );

    let app_state = state::AppState::new(cfg.clone(), pool, catalog);

    // Spawn Telegram bot concurrently with HTTP/WebSocket server
    let bot_state = app_state.clone();
    tokio::spawn(async move {
        bot::run_bot(bot_state).await;
    });

    let index_path = format!("{}/index.html", cfg.static_dir);
    let serve_static = ServeDir::new(&cfg.static_dir).fallback(ServeFile::new(index_path));

    let app = Router::new()
        .merge(api::api_router())
        .route("/ws/room/{code}", get(ws::ws_room_handler))
        .fallback_service(serve_static)
        .layer(CompressionLayer::new())
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(app_state);

    let addr = SocketAddr::from(([0, 0, 0, 0], cfg.port));
    info!("SPARK 18+ Rust server listening on http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP port");
    axum::serve(listener, app)
        .await
        .expect("Server crashed");
}
