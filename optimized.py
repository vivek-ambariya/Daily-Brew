# optimized.py: Retrieval (top-3 KB) + Skip-LLM (order status) + Model Routing (qwen/qwen3.8-27b) + Cache
import glob
import json
import math
import os
import re
import threading
import time
from collections import Counter

from baseline import SYSTEM_PROMPT, call_llm

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_PATH = os.path.join(BASE_DIR, "cache.json")
KB_GLOB = os.path.join(BASE_DIR, "kb", "*")
FAST_MODEL = "qwen/qwen3.8-27b"
_CACHE_LOCK = threading.Lock()

# Hinglish -> English keyword expansion for retrieval
SYNONYMS = {
    "kitne": "days long",
    "din": "days",
    "chalega": "last shelf life finish",
    "kholne": "opened",
    "aaya": "arrived delivery",
    "kab": "when delivery",
    "nahi": "not",
    "pi": "drink",
    "sakte": "can",
    "sasta": "discount offer",
    "paise": "refund price",
}

ORDER_STATUS_PATTERNS = (
    r"\border\b.*\b(arrived|arrive|track|status|where|delayed|late|nahi aaya|kab)\b",
    r"\b(where is my order|my order hasn'?t arrived|mera order)\b",
)


def load_kb_entries():
    entries = []
    for path in sorted(glob.glob(KB_GLOB)):
        with open(path, encoding="utf-8") as f:
            entries.append(f.read().strip())
    return entries


def _tokenize(text):
    words = re.findall(r"[a-z0-9]+", text.lower())
    expanded = list(words)
    for w in words:
        if w in SYNONYMS:
            expanded.extend(SYNONYMS[w].split())
    return expanded


def retrieve_top_k(question, entries, k=3):
    """Lightweight BM25-style retrieval over KB entries."""
    q_tokens = _tokenize(question)
    doc_tokens = [_tokenize(e) for e in entries]
    n_docs = len(doc_tokens)
    avg_dl = sum(len(d) for d in doc_tokens) / max(1, n_docs)

    df = Counter()
    for d in doc_tokens:
        for t in set(d):
            df[t] += 1

    scores = []
    k1, b = 1.5, 0.75
    for idx, d in enumerate(doc_tokens):
        tf = Counter(d)
        dl = len(d)
        score = 0.0
        for t in q_tokens:
            if tf[t] == 0:
                continue
            idf = math.log((n_docs - df[t] + 0.5) / (df[t] + 0.5) + 1.0)
            denom = tf[t] + k1 * (1 - b + b * dl / max(1.0, avg_dl))
            score += idf * (tf[t] * (k1 + 1)) / denom
        scores.append((score, idx))

    scores.sort(key=lambda x: x[0], reverse=True)
    top = [entries[idx] for _, idx in scores[:k]]
    return "\n".join(top)


def is_order_status_query(question):
    q = question.lower()
    # Let damaged/leaked/cancel queries go to LLM with kb-014/kb-015
    if any(w in q for w in ("leaked", "broken", "damaged", "cancel", "refund")):
        return False
    return any(re.search(pat, q) for pat in ORDER_STATUS_PATTERNS)


def load_cache():
    with _CACHE_LOCK:
        if os.path.exists(CACHE_PATH):
            try:
                with open(CACHE_PATH, encoding="utf-8") as f:
                    return json.load(f)
            except (json.JSONDecodeError, OSError):
                return {}
        return {}


def save_cache(cache):
    with _CACHE_LOCK:
        tmp = f"{CACHE_PATH}.tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(cache, f, indent=2, ensure_ascii=False)
        os.replace(tmp, CACHE_PATH)


def answer(question, use_cache=True):
    start = time.time()
    norm_q = re.sub(r"\s+", " ", question.strip().lower())
    cache = load_cache() if use_cache else {}

    if use_cache and norm_q in cache:
        return {
            "question": question,
            "answer": cache[norm_q],
            "input_tokens": 0,
            "output_tokens": 0,
            "latency_s": round(time.time() - start, 4),
            "route": "cache",
        }

    # 1. Skip LLM for pure order-status queries
    if is_order_status_query(question):
        reply = (
            "Daily Brew orders ship in 1–2 business days and delivery takes 3–7 business days "
            "depending on your pin code. Please share your order number and I will hand this "
            "over to our support team right away."
        )
        return {
            "question": question,
            "answer": reply,
            "input_tokens": 0,
            "output_tokens": 0,
            "latency_s": round(time.time() - start, 4),
            "route": "skip_llm",
        }

    # 2. Retrieve top-3 KB entries + 3. Route to fast/cheap model
    entries = load_kb_entries()
    kb_subset = retrieve_top_k(question, entries, k=3)
    text, tok_in, tok_out = call_llm(
        SYSTEM_PROMPT.format(kb=kb_subset), question, model=FAST_MODEL
    )

    if use_cache:
        cache[norm_q] = text
        save_cache(cache)

    return {
        "question": question,
        "answer": text,
        "input_tokens": tok_in,
        "output_tokens": tok_out,
        "latency_s": round(time.time() - start, 2),
        "route": FAST_MODEL,
    }


if __name__ == "__main__":
    with open("eval/questions.txt", encoding="utf-8") as f:
        questions = [q.strip() for q in f if q.strip()]
    # Run cold (use_cache=False) for honest first-pass benchmark
    results = [answer(q, use_cache=False) for q in questions]
    with open("results_optimized.json", "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print("done:", len(results), "questions")
