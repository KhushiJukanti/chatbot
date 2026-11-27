// Approximate centre points for Hyderabad localities, used to turn "Kukatpally, Hyderabad" into a map point
// for distance sorting. Public geography, not CDC data. Approximate: TODO: review. Next step: a geocoding API.

export interface Place {
  name: string;
  lat: number;
  lng: number;
  aliases: string[];
}

export const PLACES: Place[] = [
  { name: "Kukatpally", lat: 17.4948, lng: 78.3996, aliases: ["kukatpally", "kphb", "కూకట్‌పల్లి", "కూకట్పల్లి", "कूकटपल्ली"] },
  { name: "Miyapur", lat: 17.4968, lng: 78.3614, aliases: ["miyapur", "మియాపూర్", "मियापुर"] },
  { name: "Kondapur", lat: 17.46, lng: 78.36, aliases: ["kondapur", "కొండాపూర్"] },
  { name: "Madhapur", lat: 17.4483, lng: 78.3915, aliases: ["madhapur", "hitech city", "hi-tech city", "hitec city", "మాదాపూర్", "माधापुर"] },
  { name: "Gachibowli", lat: 17.4401, lng: 78.3489, aliases: ["gachibowli", "గచ్చిబౌలి", "गाचीबोवली"] },
  { name: "Jubilee Hills", lat: 17.4326, lng: 78.4071, aliases: ["jubilee hills", "జూబ్లీ హిల్స్"] },
  { name: "Banjara Hills", lat: 17.4156, lng: 78.4347, aliases: ["banjara hills", "బంజారా హిల్స్"] },
  { name: "Ameerpet", lat: 17.4375, lng: 78.4482, aliases: ["ameerpet", "అమీర్‌పేట్", "అమీర్పేట్", "अमीरपेट"] },
  { name: "Begumpet", lat: 17.4447, lng: 78.4664, aliases: ["begumpet", "బేగంపేట్"] },
  { name: "Secunderabad", lat: 17.4399, lng: 78.4983, aliases: ["secunderabad", "సికింద్రాబాద్", "सिकंदराबाद"] },
  { name: "Mehdipatnam", lat: 17.395, lng: 78.44, aliases: ["mehdipatnam", "మెహదీపట్నం"] },
  { name: "Charminar", lat: 17.3616, lng: 78.4747, aliases: ["charminar", "old city", "చార్మినార్"] },
  { name: "Uppal", lat: 17.4058, lng: 78.5591, aliases: ["uppal", "ఉప్పల్"] },
  { name: "Dilsukhnagar", lat: 17.3687, lng: 78.5247, aliases: ["dilsukhnagar", "దిల్‌సుఖ్‌నగర్"] },
  { name: "LB Nagar", lat: 17.3457, lng: 78.5522, aliases: ["lb nagar", "l.b. nagar", "l b nagar", "ఎల్బీ నగర్"] },
  { name: "Kompally", lat: 17.535, lng: 78.4836, aliases: ["kompally", "కొంపల్లి"] },
  // City-wide fallback last, so a specific locality always wins.
  { name: "Hyderabad", lat: 17.385, lng: 78.4867, aliases: ["hyderabad", "హైదరాబాద్", "हैदराबाद"] },
];

/** Finds the most specific known place mentioned in free text, e.g. "Kukatpally, Hyderabad" → Kukatpally. */
export function resolveArea(text: string | null | undefined): Place | null {
  if (!text) return null;
  const q = text.toLowerCase().normalize("NFC");
  for (const p of PLACES) if (p.aliases.some((a) => q.includes(a.normalize("NFC")))) return p;
  return null;
}

/** Great-circle distance in km (same formula as the SQL query). */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
