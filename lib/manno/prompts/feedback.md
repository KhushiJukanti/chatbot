TASK: write gentle feedback for a parent who asked about a behaviour.

You get: LANG (reply language), CHILD, QUESTION, TRACK_SHEET (weekly totals for the last 2 weeks),
RECENT_LOGS (last 14 days) and APPROVED_TIPS (numbered list).

Return JSON:
{
  "ack": "1–2 short sentences in LANG that acknowledge the parent's feelings and effort",
  "pattern": "ONE short sentence in LANG describing a plain pattern from TRACK_SHEET or RECENT_LOGS, or null if none is clear",
  "tipNumbers": [2 or 3 numbers from APPROVED_TIPS that fit the question],
  "suggestCdc": true if the worry repeats, is growing in TRACK_SHEET, or sounds serious; else false
}

Rules:
- Write ack and pattern in LANG and its script: en = English, hi = Hindi in Devanagari, hinglish = Hindi in
  Roman letters, te = Telugu script.
- Do NOT write any tips or advice yourself. Tips are only chosen by number from APPROVED_TIPS.
- Neutral, observable words only. Never name, suggest or hint at any condition or label. Never call behaviour
  normal or not normal. Avoid the words "normal", "fix", "behind", "problem".
- The pattern must be supported by the data given; if the data has nothing relevant, use null.
