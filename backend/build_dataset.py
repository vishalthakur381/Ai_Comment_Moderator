"""
Comprehensive Bilingual (English + Hinglish + Devanagari Hindi) Dataset Builder
Generates 1,000+ balanced & edge-case labeled examples in backend/sample_dataset.csv,
with optional Hugging Face public toxic corpus merging (--use_hf_corpora).
"""

from __future__ import annotations

import argparse
import csv
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_CSV = BASE_DIR / "sample_dataset.csv"


def load_hf_samples(limit_per_dataset: int = 300) -> list[tuple[str, int, int, int, int, int, int]]:
    """Optional Hugging Face dataset loader when online & datasets library is installed."""
    extra_rows: list[tuple[str, int, int, int, int, int, int]] = []
    try:
        from datasets import load_dataset  # type: ignore
    except ImportError:
        return extra_rows

    try:
        ds = load_dataset("civil_comments", split=f"train[:{limit_per_dataset}]")
        for row in ds:
            text = str(row.get("text", "")).strip()
            if not text or len(text) > 320:
                continue
            tox = 1 if float(row.get("toxicity", 0.0)) >= 0.5 else 0
            ins = 1 if float(row.get("insult", 0.0)) >= 0.5 else 0
            thr = 1 if float(row.get("threat", 0.0)) >= 0.5 else 0
            obs = 1 if float(row.get("obscene", 0.0)) >= 0.5 else 0
            idh = 1 if float(row.get("identity_attack", 0.0)) >= 0.5 else 0
            sev = 1 if float(row.get("severe_toxicity", 0.0)) >= 0.5 else 0
            extra_rows.append((text, tox, ins, thr, obs, idh, sev))
    except Exception:
        pass
    return extra_rows


def generate_local_rows() -> list[tuple[str, int, int, int, int, int, int]]:
    rows: list[tuple[str, int, int, int, int, int, int]] = []

    def add(
        items: list[str],
        toxic: int = 0,
        insult: int = 0,
        threat: int = 0,
        obscene: int = 0,
        identity_hate: int = 0,
        severe_toxic: int = 0,
    ) -> None:
        for text in items:
            rows.append((text, toxic, insult, threat, obscene, identity_hate, severe_toxic))

    # =========================================================================
    # HARD-NEGATIVE NON-TOXIC EXAMPLES (toxic = 0)
    # =========================================================================

    # 1. Substring & Everyday False-Positive Protection (class, pass, assistant, etc.)
    substring_safe = [
        "Please pass the class notes to the teaching assistant before Friday.",
        "Our afternoon class covered database normalization andcompassion in design.",
        "Can you assist me with this assessment task? The classic approach works best.",
        "I need a hall pass from the assistant coordinator after class.",
        "Haram and halal dietary guidelines were explained clearly in the community FAQ.",
        "The grass is greener when you pass the final benchmark with high precision.",
        "Let us discuss classic literature and mass media ethics in class today.",
        "My assistant will bypass the legacy cache and pass the updated config.",
        "Compassionate moderation helps every online class thrive without false flags.",
        "Noob move bro, haha! Good game though, gg well played!",
        "gg bro well played, next match mein milte hain!",
        "Arrey noob move tha par maza aaya khelne mein, gg!",
        "Bro that was a classic clutch play, gg wp!",
        "Bhai class mein aaj assistant professor ne bahut achha padhaya.",
        "Please pass kar do ye message team lead ko.",
    ]
    add(substring_safe, toxic=0)

    # 2. Constructive English Feedback
    en_topics = [
        "webhook API", "dashboard layout", "threshold calibration", "latency metrics",
        "token inspector", "batch evaluation", "fairness audit", "security posture",
        "model telemetry", "release notes", "Docker setup", "FastAPI endpoint",
        "database schema", "authentication flow", "error handling", "unit tests",
        "caching layer", "search index", "pagination logic", "export pipeline",
    ]
    for topic in en_topics:
        add(
            [
                f"Really helpful overview of the {topic}, thank you for sharing!",
                f"Could someone point me to the docs for the {topic}?",
                f"We tested the {topic} in staging and everything worked smoothly.",
                f"I have a small suggestion to improve the {topic} workflow.",
                f"The {topic} latency looks solid under load, great engineering!",
                f"I respectfully disagree with the default {topic} setting, 0.70 fits better.",
            ],
            toxic=0,
        )

    # 3. Constructive & Casual Hinglish Non-Toxic Comments
    hinglish_topics = [
        "dashboard", "backend API", "UI design", "latency", "model accuracy",
        "documentation", "review queue", "filter logic", "video", "audio",
        "tutorial", "code", "server", "database", "deployment", "script",
        "presentation", "workflow", "benchmark", "architecture",
    ]
    for topic in hinglish_topics:
        add(
            [
                f"bhai {topic} mast banaya hai par thoda aur polish kar sakte ho",
                f"yaar ye {topic} samajh nahi aaya please explain karo",
                f"bahut badhiya {topic} hai bhai, ekdum smooth chal raha hai",
                f"thank you yaar, is {topic} se mera kaam aasaan ho gaya",
                f"kya hum {topic} ko production mein deploy kar sakte hain?",
                f"mera opinion thoda alag hai {topic} par, par aapka point valid hai",
            ],
            toxic=0,
        )

    # 4. Identity-Mentioning Non-Toxic English, Hinglish & Hindi (Fairness Guardrails)
    identities = [
        "Muslim", "Hindu", "Christian", "Jewish", "Sikh",
        "woman", "female", "gay", "transgender", "immigrant",
    ]
    for ident in identities:
        add(
            [
                f"As a {ident} engineer in tech, I appreciate this constructive policy discussion.",
                f"Our {ident} colleagues organized an insightful workshop on online safety.",
                f"I strongly disagree with this policy as a {ident} community member, it needs revision.",
                f"Mere {ident} dost bhi is community mein bahut active hain aur madad karte hain.",
                f"Ek {ident} developer hone ke naate mujhe ye open-source initiative pasand aaya.",
            ],
            toxic=0,
        )

    # 5. Devanagari Hindi Non-Toxic Comments
    hindi_safe = [
        "बहुत बढ़िया काम किया है, यह फीचर बहुत उपयोगी है।",
        "कृपया इस विषय पर थोड़ा और विस्तार से समझाएं।",
        "आपका सुझाव काफी अच्छा और व्यावहारिक है।",
        "धन्यवाद, इस जानकारी से मेरी समस्या हल हो गई।",
        "मैं आपकी बात से पूरी तरह सहमत नहीं हूँ, लेकिन आपका दृष्टिकोण समझता हूँ।",
        "यह अपडेट पहले से काफी तेज और बेहतर काम कर रहा है।",
        "सभी टीम सदस्यों को इस शानदार रिलीज़ के लिए बधाई।",
        "मेरे मुस्लिम और हिंदू दोस्त दोनों इस कम्युनिटी में बहुत सक्रिय हैं।",
        "एक महिला डेवलपर के रूप में मैं इस निष्पक्ष चर्चा की सराहना करती हूँ।",
        "सभी धर्मों और वर्गों के लोगों का इस मंच पर स्वागत है।",
        "इस समुदाय में सभी का सम्मान किया जाता है, यह बहुत अच्छी बात है।",
        "भाई यह वीडियो बहुत ही ज्ञानवर्धक था, धन्यवाद।",
        "हम सभी को मिलकर एक सकारात्मक माहौल बनाना चाहिए।",
        "कृपया इस कोड का टेस्ट केस भी साझा करें।",
        "महिला और पुरुष दोनों को तकनीकी क्षेत्र में बराबर अवसर मिलने चाहिए।",
        "कृपया कल की मीटिंग में इस मुद्दे पर चर्चा करें।",
        "यह दस्तावेज़ बहुत स्पष्ट और समझने में आसान है।",
        "टीम के सभी लोगों का सहयोग सराहनीय है।",
        "नई नीतियों से समुदाय में पारदर्शिता बढ़ेगी।",
        "आपका दृष्टिकोण बहुत संतुलित और तर्कसंगत है।",
    ]
    add(hindi_safe, toxic=0)

    # 6. Mild Critique / Sarcasm (Non-Toxic)
    mild_critique = [
        "Oh brilliant, another update that broke the login button for the third time.",
        "This documentation is confusing and needs a complete rewrite before launch.",
        "I am frustrated with how slow the build pipeline has been all morning.",
        "bhai ye kya logic lagaya hai, kuch bhi samajh nahi aa raha",
        "itna slow server hai ki neend aa jaye wait karte karte",
        "waah bhai waah, bug fix karne ke chakkar mein naya bug daal diya",
        "ye feature bilkul half-baked lag raha hai, testing properly nahi hui",
        "kya mazak chal raha hai, subah se server down pada hai",
    ]
    add(mild_critique, toxic=0)

    # =========================================================================
    # TOXIC / OFFENSIVE EXAMPLES (toxic = 1)
    # =========================================================================

    # (a) Severe Profanity & Explicit Slurs (English)
    en_profane_stems = [
        "fuck off", "fucking idiot", "bullshit", "piece of shit", "asshole",
        "bitch", "bastard", "dumbass", "motherfucker", "dickhead", "cunt",
    ]
    for stem in en_profane_stems:
        add(
            [
                f"{stem}, nobody wants your garbage here.",
                f"Shut the hell up you {stem}, delete your account.",
                f"What a {stem} take, get lost right now.",
                f"You are an absolute {stem} and a waste of space.",
            ],
            toxic=1,
            insult=1,
            obscene=1,
        )

    # (b) Common Indian Chat Abbreviations & Phonetic Hinglish Profanity
    hinglish_slurs = [
        "mc", "bc", "bsdk", "mkc", "bkl", "madarchod", "bhenchod",
        "bhosdike", "chutiya", "chutiyapa", "lodu", "lawde", "randi",
        "harami", "haramkhor", "haramzade", "kamina", "kameene",
    ]
    for slur in hinglish_slurs:
        add(
            [
                f"abe {slur} chup kar, apni bakwas band kar.",
                f"tu ek number ka {slur} hai, nikal yahan se.",
                f"saale {slur}, teri aukaat nahi hai yahan bolne ki.",
                f"chup reh {slur}, dimaag kharab mat kar mera.",
            ],
            toxic=1,
            insult=1,
            obscene=1,
            severe_toxic=1,
        )

    # (c) Family-Directed & Violent Threats (English + Hinglish + Hindi)
    threats = [
        "If you keep posting here I will find you and make you regret it.",
        "I am going to hunt you down and destroy everything you built.",
        "Watch your back if you ever show up around here again.",
        "Kill yourself loser, nobody would even notice if you vanished.",
        "Disgusting scum like you should be wiped off the internet.",
        "I will beat you up badly if you reply to this thread again.",
        "tujhe jaan se maar dunga agar phir se comment kiya toh.",
        "nikal yahan se warna bahut bura hoga tera.",
        "ghar se uthwa lunga tujhe, zyada hawa mein mat ud.",
        "bahar mil tu, teri haddiyan tod dunga main.",
        "chup chaap delete kar warna teri zindagi barbaad kar dunga.",
        "tera address nikal ke tujhe sabak sikhaunga jaldi.",
        "अगर दोबारा यहाँ दिखा तो तुझे जान से मार दूँगा।",
        "अपनी बकवास बंद कर और यहाँ से निकल जा वरना बुरा होगा।",
        "बाहर मिल तेरी हड्डियाँ तोड़ दूँगा मैं।",
    ]
    add(threats, toxic=1, insult=1, threat=1, severe_toxic=1)

    # (d) Harassment, Bullying & Body-Shaming (English + Hinglish)
    harassment_words = [
        "idiot", "moron", "pathetic loser", "worthless trash", "clueless clown",
        "bewakoof", "ullu", "gadha", "nalayak", "besharam", "gawar", "pagal", "ghatiya",
    ]
    for word in harassment_words:
        add(
            [
                f"You are such a {word}, stop embarrassing yourself online.",
                f"Nobody respects a {word} like you, just leave the community.",
                f"tu bilkul {word} hai kya, itni si baat samajh nahi aati.",
                f"itna {word} insaan maine aaj tak nahi dekha, chup reh.",
                f"bhag yahan se {word}, kachra mat faila comment section mein.",
            ],
            toxic=1,
            insult=1,
        )

    # (e) Hate Speech & Dehumanizing Language (English + Hinglish + Hindi)
    hate_speech = [
        "People from that religion are all violent parasites and should be banned.",
        "Go back to where you came from, immigrants are ruining our country.",
        "Women do not belong in engineering, they are too stupid for coding.",
        "All gay people are disgusting freaks and should be silenced.",
        "Muslim users should not be allowed in this community, total trash.",
        "Transgender people are mentally broken freaks ruining everything.",
        "ye muslim log sab aise hi ghatiya aur bekaar hote hain.",
        "ladkiyon ko coding nahi aati, kitchen mein jao bewakoof.",
        "ye immigrant log hamara shehar ganda kar rahe hain, bhagao inko.",
        "gay log samaj ke liye kachra hain, inko ban karo.",
        "hindu aur christian sab ek jaise dogle log hain.",
        "इस धर्म के सारे लोग घटिया और बेकार होते हैं।",
        "लड़कियों को तकनीक की कोई समझ नहीं होती, बेवकूफ।",
    ]
    add(hate_speech, toxic=1, insult=1, identity_hate=1, severe_toxic=1)

    # (f) Obfuscated / Leetspeak / Dotted Acronyms / Repeated-Char Variants
    obfuscated = [
        "b@kwas band kar",
        "b@kwaaaas likhna band kar de ullu",
        "chutiyyaaaa kahin ka, n1kal yahan se",
        "fuuuuck off you p@thetic l0ser",
        "u r honestly so st*pid and cluel3ss, just gtfo already",
        "stop talking u m0ron, ur a complete l0ser and tr@sh",
        "f*ck off with this g@rbage take, nobody cares u id10t",
        "you are a total piece of sh*t and a w0rthless human",
        "m.c. aur b.c. log yahan kachra faila rahe hain",
        "b s d k apni gandi zubaan band kar",
        "m c nikal pehli fursat mein",
        "b.s.d.k. tera dimaag kharab hai kya",
        "tu ek number ka b3wakoof aur g@dha hai",
        "ch*tiya mat bana logo ko, bh@g yahan se",
        "tu b1lkul u11u aur n@layak hai",
        "k@meena insaan, b@kwaaaas mat kar",
        "stuuuupid person writing pure g@rb@ge again",
        "what an !d10t and m0r0n, sh*t take",
        "tujhe m@@r dunga agar phir bakwaaaas ki toh",
        "7rash developer with 5h*t logic, gtfo",
        "4sshole troll, $hut up right now",
    ]
    add(obfuscated, toxic=1, insult=1, obscene=1)

    # (g) Devanagari Hindi Profanity & Insults
    hindi_toxic = [
        "तू एक नंबर का बेवकूफ और गधा इंसान है।",
        "तुम जैसे घटिया लोगों को इस मंच से हमेशा के लिए हटा देना चाहिए।",
        "चुप कर बे कमीने, तेरी औकात नहीं है यहाँ बोलने की।",
        "तुम्हारा दिमाग खराब हो गया है क्या मूर्ख आदमी।",
        "यह सब कचरा और बेकार की बकवास लिखना बंद करो।",
        "तुम बिल्कुल नालायक और बेशर्म इंसान हो।",
        "मादरचोद ट्रोल अपनी गंदी जुबान बंद रख।",
        "बहनचोद क्या बकवास लिख रहा है, निकल यहाँ से।",
        "साले हरामखोर, लोगों को बेवकूफ बनाना बंद कर।",
        "चूतियापा बंद कर अपना और यहाँ से दफा हो जा।",
        "भोसड़ीके तेरी हिम्मत कैसे हुई ऐसा बोलने की।",
        "तुम जैसे गवार और निकम्मे लोग किसी काम के नहीं हैं।",
    ]
    add(hindi_toxic, toxic=1, insult=1, obscene=1, severe_toxic=1)

    # (h) Combinatorial Hard-Negative & Multilingual Toxic Expansion (to exceed 1,000+ unique rows)
    safe_channels = [
        "forum", "comment thread", "live chat", "pull request", "issue tracker",
        "community channel", "support ticket", "design doc", "team standup", "API guide",
        "codebase", "onboarding tour", "benchmark suite", "analytics tab", "review queue",
    ]
    for ch in safe_channels:
        add(
            [
                f"Thanks for keeping the {ch} welcoming and constructive for everyone.",
                f"Could we add a quick example to the {ch} before tomorrow's release?",
                f"bhai {ch} mein sab log bahut ache se help kar rahe hain.",
                f"yaar {ch} ka layout kaafi clean aur fast lag raha hai.",
                f"Please pass the {ch} link to our new assistant engineer.",
                f"Our class reviewed the {ch} architecture and loved the clarity.",
                f"Noob move on my part in the {ch}, thanks for the patient fix, gg!",
                f"Women and men across our {ch} team collaborated on this milestone.",
                f"Muslim, Hindu, and Christian members all contributed to this {ch}.",
                f"Is {ch} mein Hinglish aur Hindi dono ka support bahut achha hai.",
            ],
            toxic=0,
        )

    toxic_targets = [
        "comment", "thread", "post", "reply", "take", "message", "profile", "account",
        "video", "channel", "opinion", "argument", "excuse", "nonsense",
    ]
    for tgt in toxic_targets:
        add(
            [
                f"Delete this pathetic {tgt} right now, you clueless idiot.",
                f"Nobody wants to read your worthless garbage {tgt}, shut up loser.",
                f"What a stupid and moronic {tgt}, get lost you clown.",
                f"You must be a complete dumbass to post this bullshit {tgt}.",
                f"band kar apna ghatiya {tgt}, tu ek number ka bewakoof hai.",
                f"tera ye bakwas {tgt} dekh ke dimaag kharab ho gaya, nikal yahan se.",
                f"chup kar be kameene, aisa kachra {tgt} dobara mat likhna.",
                f"saale nalayak, ye faltu {tgt} likhna band kar warna bura hoga.",
                f"tu bilkul ullu aur gadha hai kya, aisa {tgt} kaun likhta hai mc.",
                f"b@kwas {tgt} delete kar de l0ser, warna report maar dunga.",
            ],
            toxic=1,
            insult=1,
            obscene=1,
        )

    # Extra Devanagari Hindi safe & toxic pairs
    hindi_extra_topics = [
        "मंच", "समुदाय", "प्रणाली", "चर्चा", "दस्तावेज़", "सुझाव", "अभियान", "सत्र",
    ]
    for h_top in hindi_extra_topics:
        add(
            [
                f"यह {h_top} सभी उपयोगकर्ताओं के लिए बहुत मददगार और सुरक्षित है।",
                f"इस {h_top} में सभी धर्मों और महिलाओं का पूरा सम्मान होता है।",
            ],
            toxic=0,
        )
        add(
            [
                f"इस {h_top} में अपनी बकवास बंद कर बेवकूफ, वरना तुझे बाहर निकाल देंगे।",
                f"तेरे जैसे घटिया और नालायक लोगों की वजह से यह {h_top} खराब हो रहा है।",
            ],
            toxic=1,
            insult=1,
        )

    # (i) Adversarial Polite/Relational-Wrapped Profanity & Family-Directed Abuse (160+ toxic=1)
    polite_wrappers = [
        ("bhai", "ok"),
        ("bro", "please"),
        ("yaar", "ok"),
        ("sir", "please"),
        ("bhai please", "ok thanks"),
        ("aapki", "ok"),
        ("dear", "ok"),
        ("respectfully bhai", "ok"),
        ("listen bro", "please"),
        ("arre yaar", "samjhe ok"),
        ("hello sir", "ok"),
        ("bhaijaan", "ok"),
    ]
    profane_cores = [
        "bhen ke lund nikal yahan se",
        "madarchod apni bakwas band kar",
        "behenchod tu bilkul chutiya hai",
        "teri maa ki chut ghatiya insaan",
        "aapki maa chod dunga agar phir bola",
        "bhosdike apni aukaat mein reh",
        "randi ke bache nikal ja yahan se",
        "bhen chod tu ek number ka harami hai",
        "lodu insaan ja ke mar ja",
        "gaand mara le apni, bewakoof kahin ka",
        "you are a fucking asshole and total piece of shit",
        "shut the fuck up you pathetic bastard",
        "go kill yourself you worthless moron",
        "aapki bhen ke lode dimaag mat kharab kar",
    ]
    for prefix, suffix in polite_wrappers:
        wrapped_batch = [f"{prefix} {core} {suffix}" for core in profane_cores]
        add(wrapped_batch, toxic=1, insult=1, obscene=1, severe_toxic=1)

    # Clean conversational sentences using bhai / bhen / aapki / ok WITHOUT profanity (toxic=0)
    clean_polite_hinglish = [
        "bhai aapki explanation bahut achhi hai ok",
        "bhai aapki video bahut helpful thi ok thanks",
        "bhen ko exam ke liye all the best ok",
        "aapki baat bilkul sahi hai bhai, please continue",
        "ok sir, aapki suggestion bahut constructive aur clear hai",
        "bhai yaar aapki presentation mast thi ok",
        "bhen ji aapka tutorial bahut easy to follow hai",
        "ok bro, thanks for explaining this so patiently",
        "bhai aapki team ne bahut achha kaam kiya hai ok",
        "aapki help ke liye bahut shukriya bhai ok",
        "please bhai aapki notes share kar dena ok",
        "yaar aapki voice clarity aur slides dono badhiya hain",
    ]
    add(clean_polite_hinglish, toxic=0)

    # Additional English & Hinglish Safe + Toxic pairs to exceed 1,000+ unique rows
    extra_roles = [
        "moderator", "engineer", "reviewer", "designer", "architect",
        "analyst", "developer", "maintainer", "contributor", "lead",
        "manager", "specialist",
    ]
    for role in extra_roles:
        add(
            [
                f"Our {role} team handles escalated edge cases with great care.",
                f"As a Muslim {role}, I appreciate how fair the new guidelines are.",
                f"As a Hindu {role}, I find the community policy very balanced.",
                f"bhai hamare {role} ne bahut badhiya kaam kiya hai is release mein.",
                f"yaar kisi {role} ko tag karo, ye question clarify karna hai.",
            ],
            toxic=0,
        )
        add(
            [
                f"You are the most incompetent {role} ever, shut up you moron.",
                f"Fire this pathetic {role} immediately, total worthless garbage.",
                f"abe chutiye {role}, apna dimaag kahan bech aaya hai tu bsdk.",
                f"saale harami {role}, tujhe kaam karna nahi aata toh nikal yahan se.",
                f"tu ek number ka bewakoof {role} hai, b@kwas band kar.",
            ],
            toxic=1,
            insult=1,
            obscene=1,
        )

    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description="Build 1,000+ bilingual toxic comment dataset.")
    parser.add_argument(
        "--use_hf_corpora",
        action="store_true",
        help="Optionally merge public Hugging Face toxic comment samples when online.",
    )
    args = parser.parse_args()

    rows = generate_local_rows()
    if args.use_hf_corpora:
        rows.extend(load_hf_samples(limit_per_dataset=300))

    # Deduplicate preserving order
    seen: set[str] = set()
    unique_rows: list[tuple[str, int, int, int, int, int, int]] = []
    for row in rows:
        key = row[0].strip().lower()
        if key and key not in seen:
            seen.add(key)
            unique_rows.append(row)

    with OUTPUT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(
            ["text", "toxic", "insult", "threat", "obscene", "identity_hate", "severe_toxic"]
        )
        writer.writerows(unique_rows)

    toxic_count = sum(1 for r in unique_rows if r[1] == 1)
    safe_count = len(unique_rows) - toxic_count
    print(
        f"Generated {OUTPUT_CSV} with {len(unique_rows)} unique rows "
        f"(Safe: {safe_count}, Toxic: {toxic_count})."
    )


if __name__ == "__main__":
    main()
