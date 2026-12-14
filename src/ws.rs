use crate::state::{generate_mines, AppState, WsEvent};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, State,
    },
    response::IntoResponse,
};
use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use std::sync::{atomic::Ordering, Arc};

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "snake_case")]
enum ClientWsAction {
    SwitchGame { game: String },
    TttMove { cell: usize, player: String },
    MinesPick { cell: usize },
    RpsPick { user_id: i64, choice: String },
    DrawCard { deck: String, kind: String },
    Reset,
    AddBot,
}

pub async fn ws_room_handler(
    ws: WebSocketUpgrade,
    Path(code): Path<String>,
    State(state): State<Arc<AppState>>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(socket, code.to_uppercase(), state))
}

async fn handle_socket(socket: WebSocket, code: String, state: Arc<AppState>) {
    state.online_connections.fetch_add(1, Ordering::Relaxed);
    let room = match state.rooms.get(&code) {
        Some(r) => r.clone(),
        None => {
            state.online_connections.fetch_sub(1, Ordering::Relaxed);
            return;
        }
    };

    let mut rx = room.tx.subscribe();
    let (mut sender, mut receiver) = socket.split();

    // Immediately send current room snapshot
    {
        let snap = room.snapshot.lock().await.clone();
        if let Ok(json) = serde_json::to_string(&WsEvent::RoomUpdate { room: snap }) {
            let _ = sender.send(Message::Text(json.into())).await;
        }
    }

    let send_task = tokio::spawn(async move {
        while let Ok(evt) = rx.recv().await {
            if let Ok(json) = serde_json::to_string(&evt) {
                if sender.send(Message::Text(json.into())).await.is_err() {
                    break;
                }
            }
        }
    });

    let state_clone = state.clone();
    let room_clone = room.clone();
    let recv_task = tokio::spawn(async move {
        while let Some(Ok(Message::Text(txt))) = receiver.next().await {
            if let Ok(cmd) = serde_json::from_str::<ClientWsAction>(&txt) {
                let mut snap = room_clone.snapshot.lock().await;
                match cmd {
                    ClientWsAction::SwitchGame { game } => {
                        snap.game = game;
                        snap.winner = None;
                    }
                    ClientWsAction::TttMove { cell, player } => {
                        if cell < 9 && snap.ttt_board[cell].is_none() && snap.winner.is_none() {
                            let mark = if snap.turn_index % 2 == 0 { "X" } else { "O" };
                            let removed = {
                                let hist = if mark == "X" {
                                    &mut snap.ttt_history_x
                                } else {
                                    &mut snap.ttt_history_o
                                };
                                let old = if hist.len() >= 3 {
                                    Some(hist.remove(0))
                                } else {
                                    None
                                };
                                hist.push(cell);
                                old
                            };
                            if let Some(oldest) = removed {
                                snap.ttt_board[oldest] = None;
                            }
                            snap.ttt_board[cell] = Some(mark.to_string());
                            if check_ttt_win(&snap.ttt_board, mark) {
                                snap.winner = Some(player);
                            } else {
                                snap.turn_index = (snap.turn_index + 1) % snap.players.len().max(2);
                            }
                        }
                    }
                    ClientWsAction::MinesPick { cell } => {
                        if cell < 16 && !snap.mines_revealed.contains(&cell) && snap.winner.is_none() {
                            snap.mines_revealed.push(cell);
                            if snap.mines_bombs.contains(&cell) {
                                let loser = snap
                                    .players
                                    .get(snap.turn_index)
                                    .map(|p| p.name.clone())
                                    .unwrap_or_else(|| "Игрок".into());
                                snap.winner = Some(format!("💥 {} подорвался — Действие!", loser));
                            } else {
                                snap.turn_index = (snap.turn_index + 1) % snap.players.len().max(2);
                            }
                        }
                    }
                    ClientWsAction::RpsPick { user_id, choice } => {
                        snap.rps_choices.retain(|(uid, _)| *uid != user_id);
                        snap.rps_choices.push((user_id, choice));
                        if snap.rps_choices.len() >= 2 {
                            let (u1, c1) = &snap.rps_choices[0];
                            let (_u2, c2) = &snap.rps_choices[1];
                            snap.winner = Some(resolve_rps(*u1, c1, c2));
                        }
                    }
                    ClientWsAction::DrawCard { deck, kind } => {
                        if let Some((deck_title, real_kind, text)) =
                            state_clone.catalog.pick_task(&deck, &kind, &snap.heat, true)
                        {
                            snap.active_card = Some(crate::state::ActiveCardState {
                                deck_title,
                                kind: real_kind,
                                text,
                                twist: None,
                            });
                        }
                    }
                    ClientWsAction::Reset => {
                        snap.ttt_board = Default::default();
                        snap.ttt_history_x.clear();
                        snap.ttt_history_o.clear();
                        snap.mines_revealed.clear();
                        snap.mines_bombs = generate_mines();
                        snap.rps_choices.clear();
                        snap.winner = None;
                        snap.turn_index = 0;
                    }
                    ClientWsAction::AddBot => {
                        if snap.players.len() < 2 {
                            snap.players.push(crate::state::RoomPlayer {
                                user_id: -1,
                                name: "SPARK Бот ⚡".to_string(),
                                score: 0,
                                is_bot: true,
                            });
                        }
                    }
                }
                let updated = snap.clone();
                drop(snap);
                let _ = room_clone.tx.send(WsEvent::RoomUpdate { room: updated });
            }
        }
    });

    tokio::select! {
        _ = send_task => {},
        _ = recv_task => {},
    }

    state.online_connections.fetch_sub(1, Ordering::Relaxed);
}

fn check_ttt_win(board: &[Option<String>; 9], mark: &str) -> bool {
    const LINES: [[usize; 3]; 8] = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6],
    ];
    LINES.iter().any(|l| {
        l.iter()
            .all(|&idx| board[idx].as_deref() == Some(mark))
    })
}

fn resolve_rps(_u1: i64, c1: &str, c2: &str) -> String {
    if c1 == c2 {
        return "Ничья! Ещё раунд".to_string();
    }
    let p1_wins = matches!(
        (c1, c2),
        ("rock", "scissors") | ("scissors", "paper") | ("paper", "rock")
    );
    if p1_wins {
        "Победил Игрок 1 — Игрок 2 выполняет Действие!".to_string()
    } else {
        "Победил Игрок 2 — Игрок 1 выполняет Действие!".to_string()
    }
}
