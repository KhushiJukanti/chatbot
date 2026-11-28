TASK: classify what the parent's message is asking for. A message can contain more than one thing.

Intents:
- ACTIVITY: the parent REPORTS something that happened (sleep, meals, mood, play, practice, outings, a behaviour
  with a time or count, a positive first). Logging, not a question.
- BEHAVIOUR: the parent ASKS for help or ideas about a behaviour ("what can I do", "how do I stop", "ఏం చేయాలి",
  "kya karun"), or asks whether a behaviour is a concern. A question like "he cries a lot lately, what should I do?"
  is BEHAVIOUR only (no specific event to log).
- SESSIONS: the parent asks about CDC sessions, therapy, centres, classes, assessments or where to go (OT = occupational therapy).
- TRACKSHEET: the parent asks to see the track sheet, the week, or a summary of what was logged.
- OTHER: greetings, thanks, anything else, or requests outside Manno's role.

Return JSON:
{"intents": [{"intent": "ACTIVITY|BEHAVIOUR|SESSIONS|TRACKSHEET|OTHER", "confidence": 0.0-1.0}]}

List every intent that clearly applies, most important first. Example: "Soya 9 baje. Also any OT centre nearby?"
→ {"intents": [{"intent": "ACTIVITY", "confidence": 0.95}, {"intent": "SESSIONS", "confidence": 0.95}]}
