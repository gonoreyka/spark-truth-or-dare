use crate::tasks::TaskCatalog;
use dashmap::DashMap;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use std::{
    env,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    },
};
use tokio::sync::{broadcast, Mutex};

#[derive(Clone, Debug)]
#[allow(dead_code)]
pub struct AppConfig {
    pub bot_token: String,
    pub bot_username: String,
    pub webapp_url: String,
    pub database_url: String,
    pub port: u16,
    pub static_dir: String,
}

impl AppConfig {
    pub fn from_env() -> Self {
        let _ = dotenvy::dotenv();
        Self {
            bot_token: env::var("BOT_TOKEN")
                .or_else(|_| env::var("TELOXIDE_TOKEN"))
                .unwrap_or_default(),
            bot_username: env::var("BOT_USERNAME")
                .unwrap_or_else(|_| "pravda_deistvie_game_bot".to_string()),
            webapp_url: env::var("WEBAPP_URL")
                .unwrap_or_else(|_| "http://localhost:8080".to_string()),
            database_url: env::var("DATABASE_URL")
                .unwrap_or_else(|_| "sqlite://spark.db?mode=rwc".to_string()),
            port: env::var("PORT")
                .ok()
                .and_then(|v| v.parse().ok())
                .unwrap_or(8080),
            static_dir: env::var("STATIC_DIR").unwrap_or_else(|_| "frontend/dist".to_string()),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct RoomPlayer {
    pub user_id: i64,
    pub name: String,
    pub score: i64,
    pub is_bot: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct RoomSnapshot {
    pub code: String,
    pub game: String,
    pub heat: String,
    pub deck: String,
    pub players: Vec<RoomPlayer>,
    pub turn_index: usize,
    pub active_card: Option<ActiveCardState>,
    pub ttt_board: [Option<String>; 9],
    pub ttt_history_x: Vec<usize>,
    pub ttt_history_o: Vec<usize>,
    pub mines_revealed: Vec<usize>,
    pub mines_bombs: Vec<usize>,
    pub rps_choices: Vec<(i64, String)>,
    pub winner: Option<String>,
    pub trap_text: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ActiveCardState {
    pub deck_title: String,
    pub kind: String,
    pub text: String,
    pub twist: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum WsEvent {
    RoomUpdate { room: RoomSnapshot },
    SparkFx { kind: String, label: String },
    Matched { code: String, opponent: String },
    Error { message: String },
}

pub struct LiveRoom {
    pub snapshot: Mutex<RoomSnapshot>,
    pub tx: broadcast::Sender<WsEvent>,
}

#[derive(Clone, Debug)]
#[allow(dead_code)]
pub struct MatchTicket {
    pub user_id: i64,
    pub name: String,
    pub heat: String,
    pub deck: String,
    pub matched_code: Option<String>,
    pub opponent_name: Option<String>,
}

pub struct AppState {
    pub config: AppConfig,
    pub db: SqlitePool,
    pub catalog: TaskCatalog,
    pub rooms: DashMap<String, Arc<LiveRoom>>,
    pub match_queue: Mutex<Vec<MatchTicket>>,
    pub online_connections: AtomicUsize,
    pub http: reqwest::Client,
}

impl AppState {
    pub fn new(config: AppConfig, db: SqlitePool, catalog: TaskCatalog) -> Arc<Self> {
        Arc::new(Self {
            config,
            db,
            catalog,
            rooms: DashMap::new(),
            match_queue: Mutex::new(Vec::new()),
            online_connections: AtomicUsize::new(0),
            http: reqwest::Client::new(),
        })
    }

    pub fn online_display_count(&self) -> usize {
        // Real active WS connections + baseline active Telegram community
        2400 + self.online_connections.load(Ordering::Relaxed)
    }

    pub fn create_room(&self, host_id: i64, host_name: String, heat: String, deck: String) -> RoomSnapshot {
        let code = format!(
            "{:04X}",
            rand::random::<u16>()
        );
        let snap = RoomSnapshot {
            code: code.clone(),
            game: "tictac".to_string(),
            heat,
            deck,
            players: vec![RoomPlayer {
                user_id: host_id,
                name: host_name,
                score: 0,
                is_bot: false,
            }],
            turn_index: 0,
            active_card: None,
            ttt_board: Default::default(),
            ttt_history_x: vec![],
            ttt_history_o: vec![],
            mines_revealed: vec![],
            mines_bombs: generate_mines(),
            rps_choices: vec![],
            winner: None,
            trap_text: None,
        };
        let (tx, _) = broadcast::channel(64);
        self.rooms.insert(
            code,
            Arc::new(LiveRoom {
                snapshot: Mutex::new(snap.clone()),
                tx,
            }),
        );
        snap
    }
}

pub fn generate_mines() -> Vec<usize> {
    use rand::seq::SliceRandom;
    let mut cells: Vec<usize> = (0..16).collect();
    cells.shuffle(&mut rand::thread_rng());
    cells.into_iter().take(3).collect()
}
