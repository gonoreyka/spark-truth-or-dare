from tasks_free import FREE_CATEGORIES
from tasks_vip import VIP_CATEGORIES
from tasks_part1 import PART1_CATEGORIES
from tasks_part2 import PART2_CATEGORIES
from tasks_part3 import PART3_CATEGORIES
from tasks_extended import EXTENDED_BASE_BOOST, MEGA_EXPANSION, RAZVRAT_21_DECK

CATEGORIES = {}
for source in (PART1_CATEGORIES, PART2_CATEGORIES, PART3_CATEGORIES, FREE_CATEGORIES, VIP_CATEGORIES):
    for key, cat in source.items():
        if key not in CATEGORIES:
            CATEGORIES[key] = {
                "title": cat["title"],
                "emoji": cat["emoji"],
                "vip": cat["vip"],
                "truth": [],
                "dare": [],
            }
        else:
            if cat["vip"]:
                CATEGORIES[key]["vip"] = True
        for kind in ("truth", "dare"):
            seen = {item["text"] for item in CATEGORIES[key][kind]}
            for item in cat[kind]:
                if item["text"] not in seen:
                    seen.add(item["text"])
                    CATEGORIES[key][kind].append(item)

# Append 2026 bold/spicy expansion cleanly into base categories
CATEGORIES["razvrat_21"] = {
    "title": RAZVRAT_21_DECK["title"],
    "emoji": RAZVRAT_21_DECK["emoji"],
    "vip": True,
    "truth": [],
    "dare": [],
}
for kind in ("truth", "dare"):
    for txt in RAZVRAT_21_DECK.get(kind, []):
        CATEGORIES["razvrat_21"][kind].append({"text": txt, "min_players": 2})

for boost_src in (EXTENDED_BASE_BOOST, MEGA_EXPANSION):
    for key, boost in boost_src.items():
        if key in CATEGORIES:
            for kind in ("truth", "dare"):
                seen = {item["text"] for item in CATEGORIES[key][kind]}
                for txt in boost.get(kind, []):
                    if txt not in seen:
                        seen.add(txt)
                        CATEGORIES[key][kind].append({"text": txt, "min_players": 2})
