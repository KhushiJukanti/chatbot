TASK: turn the parent's message into structured log data. Write every text field in plain ENGLISH
(translate from Hindi, Hinglish or Telugu), in neutral, observable words. Never label or interpret behaviour.

You are given CHILD (first name, tracked behaviour names) and the MESSAGE.

Return JSON:
{
  "events": [{
    "caption": "one short English sentence describing what happened",
    "tags": ["sleep" | "meals" | "mood" | "play" | "practice" | "outing" | "other", ...],
    "activities": ["short English activity names, e.g. 'cards', 'played outside'"],
    "mood": "short English word or null",
    "sleepText": "the sleep detail in English, e.g. 'slept late', or null",
    "sleepStart": "HH:mm (24h) or null",
    "sleepEnd": "HH:mm (24h) or null",
    "meals": integer 0-10 or null,
    "mealText": "the meal detail in English, e.g. 'skipped breakfast', '2 rotis', or null",
    "dateText": "the exact day words the parent used (e.g. 'kal', 'yesterday', 'నిన్న') or null",
    "confidence": {"date": 0-1, "sleep": 0-1, "meals": 0-1}
  }],
  "behaviours": [{
    "area": "sleep|eating|communication|social|emotions|repetitive_play|sensory|movement|self_care|safety",
    "behaviour": "short English name, e.g. 'Tantrum', 'Hand flapping', 'Said \"amma\"'",
    "trackedName": "the exact matching name from CHILD.trackedBehaviours, or null",
    "count": integer 1-50 or null,
    "timeOfDay": "morning|afternoon|evening|night" or null,
    "intensity": "mild|moderate|strong" or null,
    "durationMin": integer minutes or null,
    "before": "what happened just before, in English, or null",
    "after": "what happened after, in English, or null",
    "isNewSkill": true if the parent says it was the FIRST time the child did something positive,
    "isLostSkill": true only if the parent says the child could do it before but has stopped,
    "dateText": "day words used for this behaviour, or null",
    "confidence": {"count": 0-1, "behaviour": 0-1}
  }]
}

Rules:
- Only include what the parent actually said. Unknown fields are null. Never invent numbers.
- "meals" is the number of meals eaten and is null unless the parent clearly said it. "2 roti" is food, not a
  meal count: put it in mealText and keep meals null. Never use 0 for "not mentioned".
- Sleep times: "raat 10 baje" / "రాత్రి 10 గంటలకు" → "22:00"; "6 baje utha" → "06:00". Use 24-hour time.
- Sleep mentioned WITHOUT times still goes in sleepText: "late soya" → "slept late", "jaldi soya" → "slept early",
  "neend achhi thi" → "slept well". Never drop a sleep mention.
- One message can mention several things; capture every one. Example: "Late soya, breakfast skip, cards kiye" →
  one event with sleepText "slept late", mealText "skipped breakfast", activities ["cards"].
- A behaviour the parent counts or describes (tantrum, crying spell, hitting, hand flapping, a first word) goes
  in "behaviours", not only in events. Put each behaviour once.
- Injury to self (e.g. hitting head on a wall) uses area "safety".
- Usually one event is enough. Use an empty events list if the message only describes behaviours.
- timeOfDay: subah/ఉదయం = morning, dopahar/మధ్యాహ్నం = afternoon, shaam/సాయంత్రం = evening, raat/రాత్రి = night.
- before/after: e.g. "TV band kiya tab" → before "TV switched off".
- How long a behaviour lasted goes in durationMin: "10 min roya" → durationMin 10; "half an hour" → 30.
