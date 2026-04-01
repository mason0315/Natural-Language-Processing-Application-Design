"""
社交媒体隐私审计系统 - NLP 处理流水线
"""

import re
import time
from typing import List, Dict, Any, Tuple
from collections import Counter

import jieba
import jieba.posseg as pseg

# ── Optional imports with graceful fallback ────────────────────────────────────
try:
    import spacy
    nlp = spacy.load("zh_core_web_sm")
    SPACY_AVAILABLE = True
except Exception:
    SPACY_AVAILABLE = False
    nlp = None

try:
    import opencc
    converter = opencc.OpenCC("t2s")
    OPENCC_AVAILABLE = True
except Exception:
    OPENCC_AVAILABLE = False
    converter = None

from .config import PATTERNS, RISK_WEIGHTS, MASK_MAP, POS_MAP


def step1_normalize(text: str) -> str:
    """Step 1: 预处理 — 去噪 + 繁简转换"""
    # 去除零宽字符
    text = re.sub(r"[\u200b\u200c\u200d\ufeff\u00ad]", "", text)
    # 合并多余空白
    text = re.sub(r"\s+", " ", text).strip()
    # URL 脱敏（保留占位，避免 NER 误识别）
    text = re.sub(r"https?://\S+", "[URL]", text)
    # 繁体转简体
    if OPENCC_AVAILABLE and converter:
        text = converter.convert(text)
    return text


def step2_tokenize(text: str) -> List[Dict[str, str]]:
    """Step 2: 分词 + 词性标注"""
    tokens = []
    for word, flag in pseg.cut(text):
        word = word.strip()
        if not word:
            continue
        pos = POS_MAP.get(flag, flag)
        tokens.append({"text": word, "pos": pos})
    return tokens[:60]


def step3_regex_ner(text: str) -> List[Dict[str, Any]]:
    """Step 3: 正则规则实体匹配（优先级高）"""
    entities = []
    for etype, pattern in PATTERNS.items():
        for m in re.finditer(pattern, text):
            # 对 QQ/微信提取 group(1) 如果有
            matched_text = m.group(1) if m.lastindex and m.lastindex >= 1 else m.group()
            # 重新定位实际文本位置
            actual_start = text.find(matched_text, m.start())
            actual_end = actual_start + len(matched_text)
            entities.append({
                "text": matched_text,
                "type": etype,
                "start": actual_start if actual_start != -1 else m.start(),
                "end": actual_end if actual_start != -1 else m.end(),
                "source": "rule",
            })
    return entities


def step4_model_ner(text: str) -> List[Dict[str, Any]]:
    """Step 4: spaCy NER 模型推理"""
    if not SPACY_AVAILABLE or nlp is None:
        return []
    doc = nlp(text)
    valid_labels = {"PERSON", "ORG", "LOC", "GPE"}
    return [
        {
            "text": ent.text,
            "type": ent.label_,
            "start": ent.start_char,
            "end": ent.end_char,
            "source": "model",
        }
        for ent in doc.ents
        if ent.label_ in valid_labels
    ]


def step5_merge(
    rule_ents: List[Dict[str, Any]],
    model_ents: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Step 5: 实体融合去重 — 规则优先，字符位置对齐，去除重叠"""
    # 规则实体优先
    all_ents = rule_ents + model_ents
    # 按起始位置排序，规则优先（source=rule 排前）
    all_ents.sort(key=lambda e: (e["start"], 0 if e.get("source") == "rule" else 1))
    merged: List[Dict[str, Any]] = []
    last_end = -1
    for e in all_ents:
        if e["start"] >= last_end:
            merged.append(e)
            last_end = e["end"]
    return merged


def step6_score(entities: List[Dict[str, Any]]) -> Tuple[int, int, List[str]]:
    """Step 6: 风险评分 — 权重累加 → 阈值分级"""
    score = 0
    reasons = []
    seen_types: set = set()

    for e in entities:
        w = RISK_WEIGHTS.get(e["type"], 20)
        # 同类型实体叠加衰减（避免重复刷分）
        decay = 1.0 if e["type"] not in seen_types else 0.4
        contrib = min(100, int(w * decay))
        score = min(100, score + contrib)
        seen_types.add(e["type"])
        etype_name = {
            "PHONE": "手机号", "ID": "身份证", "EMAIL": "邮箱", "PLATE": "车牌",
            "QQ": "QQ号", "WECHAT": "微信号", "PERSON": "姓名", "ORG": "机构",
            "LOC": "地点", "GPE": "地名",
        }.get(e["type"], e["type"])
        reasons.append(f'【{etype_name}】"{e["text"]}" 风险贡献 +{contrib}')

    level = 2 if score >= 65 else (1 if score >= 30 else 0)
    return level, score, reasons[:5]


def step7_desensitize(text: str, entities: List[Dict[str, Any]]) -> str:
    """Step 7: 脱敏改写 — 从后往前替换，防止字符偏移错乱"""
    result = text
    for e in sorted(entities, key=lambda x: x["start"], reverse=True):
        mask = MASK_MAP.get(e["type"], "[***]")
        result = result[:e["start"]] + mask + result[e["end"]:]
    return result


def _entity_risk_label(etype: str) -> str:
    w = RISK_WEIGHTS.get(etype, 20)
    if w >= 80:
        return "high"
    elif w >= 45:
        return "medium"
    return "low"


def get_dependencies_status() -> Dict[str, bool]:
    """获取依赖状态"""
    return {
        "spacy": SPACY_AVAILABLE,
        "opencc": OPENCC_AVAILABLE,
    }