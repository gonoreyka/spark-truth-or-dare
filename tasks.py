from tasks_free import FREE_CATEGORIES
from tasks_vip import VIP_CATEGORIES
from tasks_part1 import PART1_CATEGORIES
from tasks_part2 import PART2_CATEGORIES
from tasks_part3 import PART3_CATEGORIES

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
            # Актуальный флаг VIP (например, voice_tasks -> True)
            if cat["vip"]:
                CATEGORIES[key]["vip"] = True
        for kind in ("truth", "dare"):
            seen = {item["text"] for item in CATEGORIES[key][kind]}
            for item in cat[kind]:
                if item["text"] not in seen:
                    seen.add(item["text"])
                    CATEGORIES[key][kind].append(item)
