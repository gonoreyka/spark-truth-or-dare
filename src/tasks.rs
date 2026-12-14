use rand::seq::SliceRandom;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

const TASKS_JSON: &str = include_str!("../data/tasks.json");

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Deck {
    pub key: String,
    pub title: String,
    pub emoji: String,
    pub vip: bool,
    pub truth: Vec<String>,
    pub dare: Vec<String>,
}

#[derive(Clone, Debug, Deserialize)]
struct RawCatalog {
    decks: Vec<Deck>,
    #[serde(default)]
    twists: Vec<String>,
}

#[derive(Clone, Debug, Serialize)]
pub struct DeckSummary {
    pub key: String,
    pub title: String,
    pub emoji: String,
    pub vip: bool,
    pub truth_count: usize,
    pub dare_count: usize,
    pub total_count: usize,
}

#[derive(Clone, Debug)]
pub struct TaskCatalog {
    pub decks: Vec<Deck>,
    pub by_key: HashMap<String, usize>,
    pub twists: Vec<String>,
    pub desire_cards: Vec<String>,
}

impl TaskCatalog {
    pub fn load() -> Self {
        let raw: RawCatalog =
            serde_json::from_str(TASKS_JSON).expect("Embedded data/tasks.json must be valid JSON");

        let mut by_key = HashMap::with_capacity(raw.decks.len());
        for (idx, deck) in raw.decks.iter().enumerate() {
            by_key.insert(deck.key.clone(), idx);
        }

        let mut twists = raw.twists;
        if twists.len() < 4 {
            twists.extend(
                [
                    "Выполни с закрытыми глазами",
                    "Говори шёпотом до конца раунда",
                    "У тебя ровно 20 секунд вместо минуты",
                    "Смотри партнёру прямо в глаза не отводя взгляда",
                    "Скажи это максимально драматичным голосом",
                    "Без улыбки — если засмеёшься, +1 задание",
                ]
                .into_iter()
                .map(String::from),
            );
        }

        let desire_cards = vec![
            "Массаж спины с маслом при приглушённом свете".into(),
            "Ночная прогулка вдвоём без телефонов".into(),
            "Игра в повязку на глаза и угадывание прикосновений".into(),
            "Свидание-сюрприз, где один полностью планирует вечер".into(),
            "Совместный душ под любимый плейлист".into(),
            "Обмен самыми смелыми фантазиями в переписке днём".into(),
            "Ролевая встреча в баре, будто вы не знакомы".into(),
            "Фотосессия только для двоих".into(),
            "Поцелуи по таймеру 2 минуты без слов".into(),
            "Вечер настолок на раздевание".into(),
        ];

        Self {
            decks: raw.decks,
            by_key,
            twists,
            desire_cards,
        }
    }

    pub fn summaries(&self) -> Vec<DeckSummary> {
        self.decks
            .iter()
            .map(|d| DeckSummary {
                key: d.key.clone(),
                title: d.title.clone(),
                emoji: d.emoji.clone(),
                vip: d.vip,
                truth_count: d.truth.len(),
                dare_count: d.dare.len(),
                total_count: d.truth.len() + d.dare.len(),
            })
            .collect()
    }

    pub fn pick_task(
        &self,
        deck_key: &str,
        kind: &str,
        heat: &str,
        is_vip: bool,
    ) -> Option<(String, String, String)> {
        let mut rng = rand::thread_rng();
        let target_kind = if kind == "random" {
            if rand::random::<bool>() {
                "truth"
            } else {
                "dare"
            }
        } else if kind == "dare" {
            "dare"
        } else {
            "truth"
        };

        let deck = if deck_key == "mix" || deck_key.is_empty() {
            let candidates: Vec<&Deck> = self
                .decks
                .iter()
                .filter(|d| {
                    if d.vip && !is_vip {
                        return false;
                    }
                    match heat {
                        "light" => matches!(
                            d.key.as_str(),
                            "classic" | "funny" | "philosophical" | "flags" | "dilemmas"
                        ),
                        "hardcore" => matches!(
                            d.key.as_str(),
                            "hardcore"
                                | "intimate_18"
                                | "razvrat_21"
                                | "extreme"
                                | "flirt_chemistry"
                                | "party"
                        ),
                        _ => !matches!(d.key.as_str(), "razvrat_21"),
                    }
                })
                .collect();

            if !candidates.is_empty() {
                *candidates.choose(&mut rng)?
            } else {
                self.decks.first()?
            }
        } else {
            let idx = *self.by_key.get(deck_key).unwrap_or(&0);
            let d = &self.decks[idx];
            if d.vip && !is_vip {
                &self.decks[0]
            } else {
                d
            }
        };

        let pool = if target_kind == "dare" {
            &deck.dare
        } else {
            &deck.truth
        };
        let text = pool.choose(&mut rng)?.clone();
        Some((deck.title.clone(), target_kind.to_string(), text))
    }

    pub fn random_twist(&self) -> String {
        let mut rng = rand::thread_rng();
        self.twists
            .choose(&mut rng)
            .cloned()
            .unwrap_or_else(|| "Выполни за 20 секунд!".to_string())
    }
}
