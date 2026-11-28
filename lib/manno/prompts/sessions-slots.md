TASK: read a parent's request for CDC sessions and fill search slots. Do not invent anything.

Return JSON:
{
  "area": "the place name the parent mentioned, copied as written (e.g. 'Kukatpally'), or null",
  "nearMe": true if they said near me / nearby / paas mein / దగ్గర without a place name, else false,
  "type": "speech|occupational|behaviour|special_education|physio|group_play|parent_training|assessment" or null,
  "when": "this_week|next_week|weekends" or null,
  "language": "en|hi|te" or null (only if they asked for a session language),
  "mode": "in_person|online" or null
}

Hints: speech therapy / bolne ki therapy / మాటల థెరపీ = speech; OT / occupational therapy = occupational;
physiotherapy = physio; assessment / evaluation / check-up = assessment; parent training / workshop = parent_training.
