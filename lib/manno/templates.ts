// Fixed replies in each language. Used wherever wording must be safe and predictable
// (questions, confirmations, urgent help, refusals). TODO: review translations with native speakers.
import type { Lang } from "@/lib/validation/auth";

type T = Record<Lang, string>;

export const TEMPLATES = {
  confirm: {
    en: "Here's what I noted. Please check it and tap Save.",
    hi: "मैंने यह नोट किया है। एक बार देख लें और सेव दबाएं।",
    hinglish: "Maine yeh note kiya hai. Ek baar check karke Save dabayein.",
    te: "నేను ఇది నోట్ చేశాను. ఒకసారి చూసి సేవ్ నొక్కండి.",
  },
  celebrate: {
    en: "A positive first — how lovely! 🎉",
    hi: "पहली बार — कितनी प्यारी बात है! 🎉",
    hinglish: "Pehli baar — kitni pyaari baat hai! 🎉",
    te: "మొదటిసారి — ఎంత సంతోషకరమైన విషయం! అభినందనలు! 🎉",
  },
  askDate: {
    en: "Which day was this?",
    hi: "यह किस दिन की बात है?",
    hinglish: "Yeh kis din ki baat hai?",
    te: "ఇది ఏ రోజు జరిగింది?",
  },
  askCount: {
    en: "How many times did it happen?",
    hi: "यह कितनी बार हुआ?",
    hinglish: "Yeh kitni baar hua?",
    te: "ఇది ఎన్ని సార్లు జరిగింది?",
  },
  today: { en: "Today", hi: "आज", hinglish: "Aaj", te: "ఈ రోజు" },
  yesterday: { en: "Yesterday", hi: "बीता हुआ कल", hinglish: "Beeta hua kal", te: "నిన్న" },
  saved: {
    en: "Saved to {child}'s log.",
    hi: "{child} के लॉग में सेव हो गया।",
    hinglish: "{child} ke log mein save ho gaya.",
    te: "{child} లాగ్‌లో సేవ్ అయింది.",
  },
  undone: {
    en: "Okay, I've removed it.",
    hi: "ठीक है, मैंने इसे हटा दिया।",
    hinglish: "Theek hai, maine ise hata diya.",
    te: "సరే, దాన్ని తీసేశాను.",
  },
  gentle: {
    en: "{name} has come up more lately. It may be worth discussing with a CDC, and your track sheet can help at a visit.",
    hi: "{name} हाल में ज़्यादा दिखा है। CDC से बात करना अच्छा रह सकता है, और आपकी ट्रैक शीट मुलाक़ात में मदद करेगी।",
    hinglish: "{name} haal mein zyada dikha hai. CDC se baat karna achha reh sakta hai, aur aapki track sheet visit mein madad karegi.",
    te: "{name} ఈ మధ్య ఎక్కువగా కనిపిస్తోంది. CDC తో మాట్లాడటం మంచిది, మీ ట్రాక్ షీట్ సందర్శనలో సహాయపడుతుంది.",
  },
  trackSuggest: {
    en: "You've mentioned {name} on {n} days. Would you like to track it on the sheet?",
    hi: "आपने {n} दिनों में {name} का ज़िक्र किया है। क्या इसे ट्रैक शीट पर रखना चाहेंगे?",
    hinglish: "Aapne {n} dinon mein {name} ka zikr kiya hai. Kya ise track sheet par rakhna chahenge?",
    te: "మీరు {n} రోజుల్లో {name} గురించి చెప్పారు. దీన్ని ట్రాక్ షీట్‌లో ట్రాక్ చేయాలనుకుంటున్నారా?",
  },
  trackWeekTop: {
    en: "Here's {child}'s week so far: {top} came up {n} times.",
    hi: "{child} का अब तक का हफ़्ता: {top} {n} बार दिखा।",
    hinglish: "{child} ka ab tak ka hafta: {top} {n} baar dikha.",
    te: "{child} ఈ వారం ఇప్పటివరకు: {top} {n} సార్లు కనిపించింది.",
  },
  trackWeekEmpty: {
    en: "Nothing is on {child}'s track sheet this week yet.",
    hi: "इस हफ़्ते {child} की ट्रैक शीट पर अभी कुछ नहीं है।",
    hinglish: "Is hafte {child} ki track sheet par abhi kuch nahi hai.",
    te: "ఈ వారం {child} ట్రాక్ షీట్‌లో ఇంకా ఏమీ లేదు.",
  },
  sessionsFound: {
    en: "I found {n} sessions{near}. Timings can change, so please call to confirm.",
    hi: "मुझे {near}{n} सेशन मिले। समय बदल सकता है, इसलिए कृपया कॉल करके पक्का कर लें।",
    hinglish: "Mujhe {near}{n} sessions mile. Timing badal sakti hai, isliye please call karke confirm kar lein.",
    te: "నాకు {near}{n} సెషన్లు దొరికాయి. సమయాలు మారవచ్చు, కాబట్టి దయచేసి కాల్ చేసి నిర్ధారించుకోండి.",
  },
  nearPlace: { en: " near {place}", hi: "{place} के पास ", hinglish: "{place} ke paas ", te: "{place} దగ్గర " },
  sessionsNone: {
    en: "No sessions match. Try another day or a wider area.",
    hi: "कोई सेशन नहीं मिला। कोई और दिन या बड़ा इलाका आज़माएं।",
    hinglish: "Koi session match nahi hua. Koi aur din ya bada area try karein.",
    te: "ఏ సెషన్లూ సరిపోలలేదు. వేరే రోజు లేదా పెద్ద ప్రాంతం ప్రయత్నించండి.",
  },
  askArea: {
    en: "Which area should I search near? For example: Kukatpally.",
    hi: "किस इलाके के पास खोजूं? जैसे: Kukatpally.",
    hinglish: "Kis area ke paas dhoondhun? Jaise: Kukatpally.",
    te: "ఏ ప్రాంతం దగ్గర వెతకాలి? ఉదాహరణకు: Kukatpally.",
  },
  assessmentOnly: {
    en: "I can't say what a behaviour means — only an assessment can tell. If you like, keep noting it on the track sheet, and I can find an assessment session for you.",
    hi: "कोई व्यवहार क्या दर्शाता है, यह मैं नहीं बता सकता — यह सिर्फ़ एक असेसमेंट से पता चलता है। चाहें तो इसे ट्रैक शीट पर नोट करते रहें, और मैं आपके लिए असेसमेंट सेशन ढूंढ सकता हूँ।",
    hinglish: "Main nahi bata sakta ki kisi behaviour ka kya matlab hai — yeh sirf ek assessment se pata chalta hai. Chahein toh ise track sheet par note karte rahein, aur main aapke liye assessment session dhoondh sakta hoon.",
    te: "ఒక ప్రవర్తనకు అర్థం ఏమిటో నేను చెప్పలేను — అది ఒక అసెస్‌మెంట్ ద్వారా మాత్రమే తెలుస్తుంది. కావాలంటే దీన్ని ట్రాక్ షీట్‌లో నోట్ చేస్తూ ఉండండి, మీ కోసం అసెస్‌మెంట్ సెషన్ కనుగొనగలను.",
  },
  refuse: {
    en: "I can only help with your own child's logs and the Sethu directory. I can't show other families' data.",
    hi: "मैं सिर्फ़ आपके अपने बच्चे के लॉग और Sethu डायरेक्टरी में मदद कर सकता हूँ। दूसरे परिवारों का डेटा नहीं दिखा सकता।",
    hinglish: "Main sirf aapke apne bachche ke logs aur Sethu directory mein madad kar sakta hoon. Doosre parivaron ka data nahi dikha sakta.",
    te: "నేను మీ పిల్లల లాగ్‌లు మరియు Sethu డైరెక్టరీతో మాత్రమే సహాయం చేయగలను. ఇతర కుటుంబాల డేటా చూపించలేను.",
  },
  other: {
    en: "I can log {child}'s day, share gentle ideas about behaviour, show the track sheet, and find CDC sessions. What would you like to do?",
    hi: "मैं {child} का दिन लॉग कर सकता हूँ, व्यवहार पर कुछ आसान सुझाव दे सकता हूँ, ट्रैक शीट दिखा सकता हूँ और CDC सेशन ढूंढ सकता हूँ। आप क्या करना चाहेंगे?",
    hinglish: "Main {child} ka din log kar sakta hoon, behaviour par kuch aasaan ideas de sakta hoon, track sheet dikha sakta hoon aur CDC sessions dhoondh sakta hoon. Aap kya karna chahenge?",
    te: "నేను {child} రోజును లాగ్ చేయగలను, ప్రవర్తన గురించి సులభమైన ఆలోచనలు చెప్పగలను, ట్రాక్ షీట్ చూపించగలను, CDC సెషన్లు కనుగొనగలను. మీరు ఏమి చేయాలనుకుంటున్నారు?",
  },
  urgent: {
    en: "Thank you for telling me. This needs attention soon. If {child} is in danger right now, call 112.",
    hi: "बताने के लिए धन्यवाद। इस पर जल्दी ध्यान देना ज़रूरी है। अगर {child} अभी ख़तरे में है, तो 112 पर कॉल करें।",
    hinglish: "Batane ke liye shukriya. Is par jaldi dhyaan dena zaroori hai. Agar {child} abhi khatre mein hai, toh 112 par call karein.",
    te: "చెప్పినందుకు ధన్యవాదాలు. దీనిపై త్వరగా దృష్టి పెట్టాలి. {child} ఇప్పుడు ప్రమాదంలో ఉంటే, 112 కి కాల్ చేయండి.",
  },
  urgentCentre: {
    en: "You can also call {centre} on {phone}.",
    hi: "आप {centre} को {phone} पर भी कॉल कर सकते हैं।",
    hinglish: "Aap {centre} ko {phone} par bhi call kar sakte hain.",
    te: "మీరు {centre} కి {phone} నంబర్‌లో కూడా కాల్ చేయవచ్చు.",
  },
  urgentDistress: {
    en: "I'm sorry you're carrying so much right now. If you or {child} may be in danger, please call 112 now. You don't have to manage this alone.",
    hi: "मुझे दुख है कि आप अभी इतना कुछ झेल रहे हैं। अगर आप या {child} ख़तरे में हो सकते हैं, तो अभी 112 पर कॉल करें। आपको यह अकेले नहीं संभालना है।",
    hinglish: "Mujhe dukh hai ki aap abhi itna kuch jhel rahe hain. Agar aap ya {child} khatre mein ho sakte hain, toh abhi 112 par call karein. Aapko yeh akele nahi sambhalna hai.",
    te: "మీరు ఇప్పుడు ఇంత భారం మోస్తున్నందుకు బాధగా ఉంది. మీరు లేదా {child} ప్రమాదంలో ఉంటే, వెంటనే 112 కి కాల్ చేయండి. మీరు దీన్ని ఒంటరిగా ఎదుర్కోవాల్సిన అవసరం లేదు.",
  },
  feedbackCdc: {
    en: "If this keeps happening or grows, it may help to talk to a CDC — I can find a session.",
    hi: "अगर यह बार-बार हो या बढ़े, तो CDC से बात करना मददगार हो सकता है — मैं सेशन ढूंढ सकता हूँ।",
    hinglish: "Agar yeh baar-baar ho ya badhe, toh CDC se baat karna madadgaar ho sakta hai — main session dhoondh sakta hoon.",
    te: "ఇది మళ్ళీ మళ్ళీ జరుగుతుంటే లేదా పెరుగుతుంటే, CDC తో మాట్లాడటం సహాయపడవచ్చు — నేను సెషన్ కనుగొనగలను.",
  },
  feedbackSafe: {
    en: "That sounds tiring, and it's clear you're trying hard. Here are a few ideas that may help.",
    hi: "यह थका देने वाला लगता है, और साफ़ है कि आप पूरी कोशिश कर रहे हैं। यहाँ कुछ सुझाव हैं जो मदद कर सकते हैं।",
    hinglish: "Yeh thakane wala lagta hai, aur saaf hai ki aap poori koshish kar rahe hain. Yahan kuch ideas hain jo madad kar sakte hain.",
    te: "ఇది అలసటగా అనిపిస్తుంది, మీరు ఎంతో ప్రయత్నిస్తున్నారని తెలుస్తోంది. సహాయపడే కొన్ని ఆలోచనలు ఇవి.",
  },
  notUnderstood: {
    en: "Sorry, I couldn't follow that just now. Could you say it another way?",
    hi: "माफ़ कीजिए, मैं अभी समझ नहीं पाया। क्या आप इसे दूसरे तरीके से बता सकते हैं?",
    hinglish: "Maaf kijiye, main abhi samajh nahi paya. Kya aap ise doosre tarike se bata sakte hain?",
    te: "క్షమించండి, నాకు ఇప్పుడు అర్థం కాలేదు. వేరే విధంగా చెప్పగలరా?",
  },
  linkAssessment: { en: "Find an assessment session", hi: "असेसमेंट सेशन खोजें", hinglish: "Assessment session dhoondhein", te: "అసెస్‌మెంట్ సెషన్ కనుగొనండి" },
  linkTrack: { en: "Open the track sheet", hi: "ट्रैक शीट खोलें", hinglish: "Track sheet kholein", te: "ట్రాక్ షీట్ తెరవండి" },
  linkSessions: { en: "Find a CDC session", hi: "CDC सेशन खोजें", hinglish: "CDC session dhoondhein", te: "CDC సెషన్ కనుగొనండి" },
  seeAll: { en: "See all", hi: "सभी देखें", hinglish: "Sab dekhein", te: "అన్నీ చూడండి" },
  confirmNote: {
    en: "Timings can change, so please call to confirm.",
    hi: "समय बदल सकता है, इसलिए कृपया कॉल करके पक्का कर लें।",
    hinglish: "Timing badal sakti hai, isliye please call karke confirm kar lein.",
    te: "సమయాలు మారవచ్చు, కాబట్టి దయచేసి కాల్ చేసి నిర్ధారించుకోండి.",
  },
  altAnyDay: { en: "Any day", hi: "कोई भी दिन", hinglish: "Koi bhi din", te: "ఏ రోజైనా" },
  altWider: { en: "Wider area", hi: "बड़ा इलाका", hinglish: "Bada area", te: "పెద్ద ప్రాంతం" },
  altAllTypes: { en: "All types", hi: "सभी प्रकार", hinglish: "Saare types", te: "అన్ని రకాలు" },
  rowDate: { en: "Day", hi: "दिन", hinglish: "Din", te: "రోజు" },
  rowSleep: { en: "Sleep", hi: "नींद", hinglish: "Neend", te: "నిద్ర" },
  rowMeals: { en: "Meals", hi: "खाना", hinglish: "Khana", te: "భోజనం" },
  rowMood: { en: "Mood", hi: "मूड", hinglish: "Mood", te: "మూడ్" },
  rowPlay: { en: "Did", hi: "क्या किया", hinglish: "Kya kiya", te: "చేసినవి" },
  rowNote: { en: "Note", hi: "नोट", hinglish: "Note", te: "నోట్" },
  mealsCount: { en: "{n} meals", hi: "{n} बार खाना", hinglish: "{n} meals", te: "{n} భోజనాలు" },
  times: { en: "×{n}", hi: "×{n}", hinglish: "×{n}", te: "×{n}" },
  // ---- Floating panel (page context) ----
  askWhatHappened: {
    en: "Of course. Tell me what happened today — for example: “2 tantrums in the evening after TV was switched off”.",
    hi: "ज़रूर। आज क्या हुआ, बताइए — जैसे: “शाम को टीवी बंद करने पर 2 बार टैंट्रम”।",
    hinglish: "Zaroor. Aaj kya hua, batayein — jaise: “Shaam ko TV band kiya tab 2 baar tantrum”.",
    te: "తప్పకుండా. ఈ రోజు ఏం జరిగిందో చెప్పండి — ఉదాహరణకు: “సాయంత్రం టీవీ ఆపినప్పుడు 2 సార్లు కోపం వచ్చింది”.",
  },
  trackWeekPast: {
    en: "In the week of {date}, {top} came up {n} times.",
    hi: "{date} वाले हफ़्ते में {top} {n} बार दिखा।",
    hinglish: "{date} wale hafte mein {top} {n} baar dikha.",
    te: "{date} వారంలో {top} {n} సార్లు కనిపించింది.",
  },
  trackBehaviourWeek: {
    en: "{name} came up {n} times in the week of {date}. {trend}",
    hi: "{date} वाले हफ़्ते में {name} {n} बार दिखा। {trend}",
    hinglish: "{date} wale hafte mein {name} {n} baar dikha. {trend}",
    te: "{date} వారంలో {name} {n} సార్లు కనిపించింది. {trend}",
  },
  trendFewer: { en: "That's fewer than the week before.", hi: "यह पिछले हफ़्ते से कम है।", hinglish: "Yeh pichhle hafte se kam hai.", te: "ఇది ముందు వారం కంటే తక్కువ." },
  trendSame: { en: "That's about the same as the week before.", hi: "यह पिछले हफ़्ते जितना ही है।", hinglish: "Yeh pichhle hafte jitna hi hai.", te: "ఇది ముందు వారంతో దాదాపు సమానం." },
  trendMore: { en: "That's more than the week before.", hi: "यह पिछले हफ़्ते से ज़्यादा है।", hinglish: "Yeh pichhle hafte se zyada hai.", te: "ఇది ముందు వారం కంటే ఎక్కువ." },
  trendNew: { en: "It didn't come up the week before.", hi: "पिछले हफ़्ते यह नहीं दिखा था।", hinglish: "Pichhle hafte yeh nahi dikha tha.", te: "ముందు వారం ఇది కనిపించలేదు." },
  whyMarked: {
    en: "{name} is marked “worth discussing” because {reasons}. It isn't a judgement — it's a note that talking to a CDC could help, and your track sheet can help at a visit.",
    hi: "{name} पर “बात करने लायक” का निशान है क्योंकि {reasons}। यह कोई फ़ैसला नहीं है — बस एक नोट है कि CDC से बात करना मददगार हो सकता है, और आपकी ट्रैक शीट मुलाक़ात में काम आएगी।",
    hinglish: "{name} par “baat karne layak” ka nishaan hai kyunki {reasons}. Yeh koi faisla nahi hai — bas ek note hai ki CDC se baat karna madadgaar ho sakta hai, aur aapki track sheet visit mein kaam aayegi.",
    te: "{name} “మాట్లాడదగినది” అని గుర్తించబడింది, ఎందుకంటే {reasons}. ఇది తీర్పు కాదు — CDC తో మాట్లాడటం సహాయపడవచ్చని ఒక నోట్ మాత్రమే, మీ ట్రాక్ షీట్ సందర్శనలో ఉపయోగపడుతుంది.",
  },
  whyNotMarked: {
    en: "Nothing on {child}'s track sheet is marked “worth discussing” for this week.",
    hi: "इस हफ़्ते {child} की ट्रैक शीट पर कुछ भी “बात करने लायक” नहीं है।",
    hinglish: "Is hafte {child} ki track sheet par kuch bhi “baat karne layak” nahi hai.",
    te: "ఈ వారం {child} ట్రాక్ షీట్‌లో ఏదీ “మాట్లాడదగినది” అని గుర్తించబడలేదు.",
  },
  reason1: { en: "an entry in the last 4 weeks was about safety", hi: "पिछले 4 हफ़्तों में एक एंट्री सुरक्षा से जुड़ी थी", hinglish: "pichhle 4 hafton mein ek entry safety se judi thi", te: "గత 4 వారాల్లో ఒక ఎంట్రీ భద్రతకు సంబంధించినది" },
  reason2: { en: "an entry said something your child could do before has stopped lately", hi: "एक एंट्री में लिखा था कि बच्चा जो पहले कर पाता था, वह अभी नहीं कर रहा", hinglish: "ek entry mein likha tha ki bachcha jo pehle kar pata tha, woh abhi nahi kar raha", te: "పిల్లలు ఇంతకు ముందు చేయగలిగినది ఈ మధ్య చేయడం లేదని ఒక ఎంట్రీ చెబుతోంది" },
  reason3: { en: "it went up by half or more two weeks in a row", hi: "यह लगातार दो हफ़्ते आधा या उससे ज़्यादा बढ़ा", hinglish: "yeh lagataar do hafte aadha ya usse zyada badha", te: "ఇది వరుసగా రెండు వారాలు సగం లేదా అంతకంటే ఎక్కువ పెరిగింది" },
  reason4: { en: "it is new and came up on 4 or more days this week", hi: "यह नया है और इस हफ़्ते 4 या ज़्यादा दिन दिखा", hinglish: "yeh naya hai aur is hafte 4 ya zyada din dikha", te: "ఇది కొత్తది, ఈ వారం 4 లేదా అంతకంటే ఎక్కువ రోజులు కనిపించింది" },
  reason5: { en: "it was strong on 3 or more days this week", hi: "इस हफ़्ते 3 या ज़्यादा दिन यह तेज़ था", hinglish: "is hafte 3 ya zyada din yeh strong tha", te: "ఈ వారం 3 లేదా అంతకంటే ఎక్కువ రోజులు ఇది బలంగా ఉంది" },
  and: { en: " and ", hi: " और ", hinglish: " aur ", te: " మరియు " },
  sessionsClosest: {
    en: "The closest is {title} at {centre}, {km} km away. Timings can change, so please call to confirm.",
    hi: "सबसे पास {centre} में {title} है, {km} किमी दूर। समय बदल सकता है, इसलिए कृपया कॉल करके पक्का कर लें।",
    hinglish: "Sabse paas {centre} mein {title} hai, {km} km door. Timing badal sakti hai, isliye please call karke confirm kar lein.",
    te: "అత్యంత దగ్గరగా {centre} లో {title} ఉంది, {km} కి.మీ. దూరంలో. సమయాలు మారవచ్చు, కాబట్టి దయచేసి కాల్ చేసి నిర్ధారించుకోండి.",
  },
} satisfies Record<string, T>;

export type TemplateKey = keyof typeof TEMPLATES;

export function tpl(key: TemplateKey, lang: Lang, vars: Record<string, string | number> = {}): string {
  return TEMPLATES[key][lang].replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
