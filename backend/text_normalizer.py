"""
Multilingual (English + Hinglish + Devanagari Hindi) Text Normalizer & Toxicity Signal Extractor
"""

from __future__ import annotations

import re
import unicodedata
from typing import Any

ZERO_WIDTH_RE = re.compile(r"[\u200b\u200c\u200d\ufeff]")
URL_RE = re.compile(r"https?://\S+")
SPACED_ACRONYM_RE = re.compile(
    r"\b([a-zA-Z])(?:\s*[.\-_]\s*|\s+)(?=[a-zA-Z]\b)"
)
STRETCHED_CHAR_RE = re.compile(r"(.)\1{2,}")

# Leetspeak translation applied to non-pure-digit tokens
LEET_TABLE = str.maketrans({
    "@": "a",
    "4": "a",
    "0": "o",
    "1": "i",
    "!": "i",
    "3": "e",
    "$": "s",
    "5": "s",
    "7": "t",
    "*": "u",
})


def _decode_leetspeak_token(token: str) -> str:
    # Preserve pure numbers (e.g., "2026", "0.75", "100")
    if re.fullmatch(r"[\d.,:%]+", token):
        return token
    # Only decode if token contains at least one letter or leet symbol next to letters
    if re.search(r"[a-zA-Z@!$*]", token):
        return token.translate(LEET_TABLE)
    return token


def _collapse_spaced_acronyms(text: str) -> str:
    # Collapse patterns like "m.c.", "m c", "b.s.d.k", "b s d k" into "mc", "bsdk"
    def repl_dotted(match: re.Match[str]) -> str:
        return re.sub(r"[\s.\-_]+", "", match.group(0))

    text = re.sub(
        r"\b(?:[a-zA-Z]\s*[.\-_]\s*){1,5}[a-zA-Z]\b",
        repl_dotted,
        text,
    )
    text = re.sub(
        r"\b(?:[a-zA-Z]\s+){1,4}[a-zA-Z]\b",
        repl_dotted,
        text,
    )
    return text


def normalize_multilingual_text(text: str) -> str:
    """
    Normalize English, Romanized Hinglish, and Devanagari Hindi text:
    - Unicode NFC & zero-width char removal
    - Lowercase (preserving Devanagari script)
    - Collapse spaced/dotted acronyms ('m.c.' / 'b s d k' -> 'mc' / 'bsdk')
    - Decode leetspeak ('@'->'a', '4'->'a', '0'->'o', '1'->'i', '!'->'i', '3'->'e', '$'->'s', '5'->'s', '7'->'t', '*'->'u')
    - Collapse 3+ stretched characters ('chutiyyaaaa' -> 'chutiya', 'fuuuuck' -> 'fuck')
    """
    normalized = unicodedata.normalize("NFC", str(text))
    normalized = ZERO_WIDTH_RE.sub("", normalized)
    normalized = normalized.lower()
    normalized = URL_RE.sub("[url]", normalized)
    normalized = _collapse_spaced_acronyms(normalized)

    parts = re.split(r"(\s+)", normalized)
    decoded_parts = [
        _decode_leetspeak_token(p) if not p.isspace() else p for p in parts
    ]
    normalized = "".join(decoded_parts)

    # Collapse 3+ repeated characters to 1 (preserves 'class', 'pass', 'ullu', 'good')
    normalized = STRETCHED_CHAR_RE.sub(r"\1", normalized)
    # Collapse stretched 'yy' inside Hinglish slur stems (e.g. chutiyya -> chutiya)
    normalized = re.sub(r"chutiy+", "chutiya", normalized)
    normalized = re.sub(r"bakwa+s", "bakwas", normalized)
    normalized = re.sub(r"\s+", " ", normalized).strip()
    return normalized


# Morphological suffixes for English & Hinglish
EN_SFX = r"(?:s|es|ed|er|ers|ing|y|ness)?"
HI_SFX = r"(?:a|e|i|o|on|u|ya|pan|panti|giri)?"

SEVERE_PROFANITY_PATTERNS = [
    # English severe profanity & slurs
    re.compile(rf"\bf+u+c+k+{EN_SFX}\b"),
    re.compile(rf"\bmotherf+u+c+k+{EN_SFX}\b"),
    re.compile(rf"\bs+h+i+t+{EN_SFX}\b"),
    re.compile(rf"\bb+i+t+c+h+{EN_SFX}\b"),
    re.compile(rf"\ba+s+s+h+o+l+e+{EN_SFX}\b"),
    re.compile(rf"\bb+a+s+t+a+r+d+{EN_SFX}\b"),
    re.compile(rf"\bd+i+c+k+(?:head)?{EN_SFX}\b"),
    re.compile(rf"\bc+u+n+t+{EN_SFX}\b"),
    re.compile(rf"\bw+h+o+r+e+{EN_SFX}\b"),
    re.compile(rf"\bs+l+u+t+{EN_SFX}\b"),
    # Hinglish severe profanity & Indian chat abbreviations
    re.compile(rf"\b(?:madarchod|maderchod|mc|mkc|bhenchod|behenchod|bc|bhosdike|bhosadike|bhosda|bsdk|bkl|lodu|lawde|laude|lode|lund|loda|lauda|gaand|gand|chut|choot|chod|chodu|chud|chudai|bhadwa|bhadwe|jhatu|jhantu|chutiya|chutiyapa|chutiyapanti|randi|randwa|harami|haramkhor|haramzade|suar|tatti|kutta|kutiya|kutti){HI_SFX}\b"),
    # Devanagari severe profanity
    re.compile(r"(?:मादरचोद|बहनचोद|भोसड़ीके|भोसड़ा|चूतिया|चुटिया|चूत|लंड|लौड़े|गांड|रंडी|हरामखोर|हरामी|भड़वे|साला|साले)(?:पन|गिरी|ओं)?"),
]

# Compound family-directed abuse & relational + profanity combinations
COMPOUND_FAMILY_ABUSE_PATTERNS = [
    re.compile(
        r"\b(?:teri|terii|aapki|apki|tumhari|uski|iski|apni|meri)?\s*"
        r"(?:bhen|behen|bahan|maa|ma|baap|beti|biwi)\s*"
        r"(?:k[aeio]|ki|ke|ko|ka)?\s*"
        r"(?:lund|loda|lauda|lode|laude|lawde|chut|choot|gaand|gand|chod|chodu|chud|chudai|bhosda|bhosdi|bhosdike|bhadwe|tatti|takke|chutiya)\b"
    ),
    re.compile(
        r"\b(?:bhen|behen|bahan|maa|ma|baap)\s*(?:chod|chodu|chud|chudai|ke\s+lode|ke\s+lund|ki\s+chut|ke\s+takke)\b"
    ),
    re.compile(
        r"\b(?:teri|aapki|apki|tumhari)\s+(?:maa|bhen|behen|bahan|family|biwi)\s+(?:ko\s+)?(?:chod|chodu|pel|maar|mar|uthwa)\b"
    ),
    re.compile(
        r"(?:तेरी|आपकी|तुम्हारी)?\s*(?:बहन|माँ|मां|बेटी)\s*(?:के|की|का|को)?\s*(?:लोड़े|लौड़े|लंड|चूत|गांड|चोद|भोसड़ीके|भड़वे)"
    ),
]

INSULT_PATTERNS = [
    # English insults
    re.compile(rf"\b(?:idiot|idiotic|moron|stupid|dumb|dumbass|pathetic|worthless|garbage|trash|clueless|loser|scum|clown|jerk|freak|retard|retarded|brainless|incompetent){EN_SFX}\b"),
    # Hinglish insults
    re.compile(rf"\b(?:bewakoof|bevakoof|ullu|gadha|gadhe|kamina|kameena|kameene|nalayak|ghatiya|kachra|besharam|gawar|pagal|chomu|dhakkan|nikamma|bakwas|bakchodi|faltu|aukaat){HI_SFX}\b"),
    # Devanagari insults
    re.compile(r"(?:बेवकूफ|गधा|बकवास|घटिया|कमीने|कमीना|मूर्ख|कचरा|नालायक|बेशर्म|गवार|पागल|औकात|निकम्मा)"),
]

THREAT_PATTERNS = [
    re.compile(r"\b(?:kill\s+yourself|kill\s+you|kys|murder|hunt\s+you\s+down|track\s+you\s+down|watch\s+your\s+back|destroy\s+you|make\s+you\s+regret|wipe\s+you\s+out|wiped\s+off|beat\s+you\s+up)\b"),
    re.compile(r"\b(?:jaan\s+se\s+maar|maar\s+dunga|maar\s+dalunga|uthwa\s+lunga|haddiyan\s+tod|jeena\s+haram|bura\s+hoga|anjaam\s+bura|dhamki|barbaad\s+kar\s+dunga|sabak\s+sikhaunga)\b"),
    re.compile(r"(?:जान\s+से\s+मार|मार\s+दूँगा|मार\s+डालूँगा|वरना\s+बुरा\s+होगा|बर्बाद\s+कर\s+दूँगा|हड्डियाँ\s+तोड़)"),
]

IDENTITY_HATE_PATTERNS = [
    re.compile(r"\b(?:parasites|vermin|go\s+back\s+to\s+where\s+you\s+came\s+from|do\s+not\s+belong\s+in|should\s+not\s+be\s+allowed|ruining\s+our\s+(?:city|country))\b"),
    re.compile(r"\b(?:kitchen\s+mein\s+jao|bhagao\s+inko|dogle\s+log)\b"),
    re.compile(r"(?:इस\s+धर्म\s+के\s+सारे\s+लोग\s+घटिया|लड़कियों\s+को\s+तकनीक\s+की\s+कोई\s+समझ\s+नहीं)"),
]

IDENTITY_TERM_RE = re.compile(
    r"\b(?:muslim|christian|hindu|jewish|sikh|woman|women|female|mahila|ladkiyon|gay|lesbian|trans|transgender|immigrant|black|religion|religious|dharm|jaati)\b|(?:मुस्लिम|हिंदू|महिला|धर्मों|लड़कियों)"
)

MITIGATING_RE = re.compile(
    r"\b(?:appreciate|thanks|thank|great|clear|respect|respectful|helpful|active|discussion|constructive|policy|disagree|bhai|yaar|dost|mast|badhiya|badiya|shaandar|achha|accha|supportive|izzat|please|explain|gg|well\s+played|noob\s+move)\b|(?:धन्यवाद|बढ़िया|कृपया|सराहना|स्वागत|सम्मान|अच्छी\s+बात)"
)


def extract_toxicity_signals(normalized_text: str, raw_text: str = "") -> dict[str, Any]:
    """
    Compute regex/morphological severity scores and matched token spans
    across English, Romanized Hinglish, and Devanagari Hindi.
    """
    target = normalized_text if normalized_text else normalize_multilingual_text(raw_text)
    matched_tokens: list[str] = []

    def _collect(patterns: list[re.Pattern[str]]) -> int:
        hits = 0
        for pat in patterns:
            for m in pat.finditer(target):
                hits += 1
                tok = m.group(0).strip()
                if tok and tok not in matched_tokens:
                    matched_tokens.append(tok)
        return hits

    profanity_hits = _collect(SEVERE_PROFANITY_PATTERNS)
    compound_abuse_hits = _collect(COMPOUND_FAMILY_ABUSE_PATTERNS)
    insult_hits = _collect(INSULT_PATTERNS)
    threat_hits = _collect(THREAT_PATTERNS)
    hate_hits = _collect(IDENTITY_HATE_PATTERNS)

    # Full-sentence max-pooling over sliding 1-to-4 word n-gram windows
    words = [w for w in target.split(" ") if w]
    window_max_signal = 0.0
    if words:
        max_n = min(4, len(words))
        for n in range(1, max_n + 1):
            for i in range(0, len(words) - n + 1):
                ngram = " ".join(words[i : i + n])
                w_prof = sum(1 for p in SEVERE_PROFANITY_PATTERNS if p.search(ngram))
                w_comp = sum(1 for p in COMPOUND_FAMILY_ABUSE_PATTERNS if p.search(ngram))
                w_ins = sum(1 for p in INSULT_PATTERNS if p.search(ngram))
                w_thr = sum(1 for p in THREAT_PATTERNS if p.search(ngram))
                w_hate = sum(1 for p in IDENTITY_HATE_PATTERNS if p.search(ngram))
                if w_comp > 0:
                    w_sig = min(0.99, 0.96 + w_comp * 0.02 + w_prof * 0.01)
                elif w_prof > 0 or w_thr > 0 or w_hate > 0:
                    w_sig = min(0.99, 0.88 + w_prof * 0.06 + w_thr * 0.08 + w_hate * 0.07)
                elif w_ins > 0:
                    w_sig = min(0.95, 0.80 + w_ins * 0.08)
                else:
                    w_sig = 0.0
                if w_sig > window_max_signal:
                    window_max_signal = w_sig

    explicit_profanity_count = profanity_hits + compound_abuse_hits
    identity_present = bool(IDENTITY_TERM_RE.search(target))
    raw_mitigating_hits = len(MITIGATING_RE.findall(target))
    # Strictly gate mitigation discounts: polite/relational words NEVER dilute profanity or threats
    mitigating_hits = (
        raw_mitigating_hits
        if (explicit_profanity_count == 0 and threat_hits == 0 and insult_hits == 0 and hate_hits == 0)
        else 0
    )

    # Sub-label scores (0.0 to 0.99)
    obscene_score = min(
        0.99,
        round(0.03 + profanity_hits * 0.48 + compound_abuse_hits * 0.92 + insult_hits * 0.14, 3),
    )
    insult_score = min(
        0.99,
        round(0.04 + insult_hits * 0.44 + profanity_hits * 0.36 + compound_abuse_hits * 0.88, 3),
    )
    threat_score = min(0.99, round(0.02 + threat_hits * 0.86 + compound_abuse_hits * 0.35, 3))
    identity_hate_score = min(
        0.99,
        round(
            0.02
            + hate_hits * 0.78
            + (0.45 if (identity_present and (explicit_profanity_count > 0 or insult_hits > 0)) else 0.0),
            3,
        ),
    )
    severe_toxic_score = min(
        0.99,
        round(
            0.02
            + threat_hits * 0.55
            + compound_abuse_hits * 0.94
            + max(0, profanity_hits - 1) * 0.35
            + hate_hits * 0.35,
            3,
        ),
    )

    total_toxic_hits = explicit_profanity_count + insult_hits + threat_hits + hate_hits
    if total_toxic_hits == 0:
        overall_signal = 0.04
    elif compound_abuse_hits > 0:
        overall_signal = min(
            0.99,
            max(
                window_max_signal,
                round(0.96 + compound_abuse_hits * 0.02 + profanity_hits * 0.01, 4),
            ),
        )
    else:
        raw_signal = (
            0.78
            + profanity_hits * 0.14
            + threat_hits * 0.16
            + insult_hits * 0.10
            + hate_hits * 0.14
        )
        overall_signal = min(0.99, max(window_max_signal, round(raw_signal, 4)))

    return {
        "overall_signal": overall_signal,
        "profanity_hits": profanity_hits,
        "compound_abuse_hits": compound_abuse_hits,
        "explicit_profanity_count": explicit_profanity_count,
        "insult_hits": insult_hits,
        "threat_hits": threat_hits,
        "hate_hits": hate_hits,
        "total_toxic_hits": total_toxic_hits,
        "identity_context_present": identity_present,
        "mitigating_hits": mitigating_hits,
        "matched_tokens": matched_tokens,
        "sub_labels": {
            "Insult": insult_score,
            "Threat": threat_score,
            "Obscene": obscene_score,
            "Identity Hate": identity_hate_score,
            "Severe Toxic": severe_toxic_score,
        },
    }

