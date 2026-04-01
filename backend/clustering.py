"""
社交媒体隐私审计系统 - 聚类处理模块
"""

import io
import time
import uuid
from typing import List, Dict, Any, Optional
from collections import Counter

# ── Optional ML imports with graceful fallback ────────────────────────────────
try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.cluster import KMeans
    from sklearn.decomposition import PCA
    from sklearn.manifold import TSNE
    import numpy as np
    import pandas as pd
    ML_AVAILABLE = True
except Exception:
    ML_AVAILABLE = False
    np = None
    pd = None

from .nlp_pipeline import step1_normalize, step3_regex_ner, step4_model_ner, step5_merge, step6_score
from .config import RISK_COLOR


def _extract_cluster_keywords(
    X_dense: Any,          # np.ndarray
    labels: List[int],
    feature_names: List[str],
    k: int,
    top_n: int = 8,
) -> List[Dict[str, Any]]:
    """每个聚类簇提取 TF-IDF Top-N 关键词"""
    import numpy as np
    cluster_keywords = []
    for ci in range(k):
        indices = [i for i, l in enumerate(labels) if l == ci]
        if not indices:
            cluster_keywords.append({
                "cluster": ci, "keywords": [], "count": 0,
                "risk_distribution": {"safe": 0, "medium": 0, "high": 0},
                "dominant_risk": 0,
            })
            continue
        # 簇内 TF-IDF 向量求均值
        cluster_vecs = X_dense[indices]
        mean_vec = cluster_vecs.mean(axis=0)
        # 取 Top-N 特征词
        top_idx = mean_vec.argsort()[::-1][:top_n]
        keywords = [feature_names[i] for i in top_idx if mean_vec[i] > 0]
        cluster_keywords.append({
            "cluster": ci,
            "keywords": keywords,
            "count": len(indices),
        })
    return cluster_keywords


def run_cluster_job(
    task_store: Dict[str, Dict[str, Any]],
    task_id: str,
    texts: List[str],
    k: int,
    method: str,
) -> None:
    """后台聚类任务（同步函数，由 BackgroundTasks 调用）"""
    import numpy as np
    t0 = time.monotonic()

    try:
        task_store[task_id]["status"] = "running"

        # Step 1: 对每条文本做风险分析
        risk_levels = []
        for t in texts:
            norm = step1_normalize(t[:500])
            ents = step5_merge(step3_regex_ner(norm), step4_model_ner(norm))
            level, _, _ = step6_score(ents)
            risk_levels.append(level)

        # Step 2: TF-IDF 向量化（字符级 n-gram，适合中文）
        vec = TfidfVectorizer(
            analyzer="char",
            ngram_range=(1, 3),
            max_features=800,
            sublinear_tf=True,
        )
        X_sparse = vec.fit_transform(texts)
        X_dense = X_sparse.toarray()
        feature_names: List[str] = vec.get_feature_names_out().tolist()

        # Step 3: K-Means
        effective_k = max(2, min(k, 10, len(texts)))
        km = KMeans(n_clusters=effective_k, random_state=42, n_init="auto", max_iter=300)
        labels: List[int] = km.fit_predict(X_dense).tolist()

        # Step 4: 肘部曲线 (k=2..min(10,n))
        max_k = min(11, len(texts))
        inertias = []
        for ki in range(2, max_k):
            km_tmp = KMeans(n_clusters=ki, random_state=42, n_init="auto")
            km_tmp.fit(X_dense)
            inertias.append(round(float(km_tmp.inertia_), 2))

        # Step 5: 降维
        if method == "tsne" and len(texts) >= 5:
            perplexity = min(30, len(texts) - 1)
            try:
                coords = TSNE(
                    n_components=2, random_state=42,
                    perplexity=perplexity, n_iter=1000,
                ).fit_transform(X_dense)
            except Exception:
                coords = PCA(n_components=2).fit_transform(X_dense)
                method = "pca_fallback"
        else:
            coords = PCA(n_components=2).fit_transform(X_dense)

        # Step 6: 关键词提取
        raw_keywords = _extract_cluster_keywords(X_dense, labels, feature_names, effective_k)

        # Step 7: 拼装 cluster_keywords（含风险分布）
        cluster_risk_map: Dict[int, List[int]] = {}
        for i, l in enumerate(labels):
            cluster_risk_map.setdefault(l, []).append(risk_levels[i])

        cluster_keywords_out: List[Dict[str, Any]] = []
        for ck in raw_keywords:
            ci = ck["cluster"]
            cr = cluster_risk_map.get(ci, [])
            rcnt = Counter(cr)
            dominant = max(rcnt, key=lambda x: rcnt[x] * (x + 1), default=0)
            cluster_keywords_out.append({
                "cluster": ci,
                "keywords": ck["keywords"],
                "count": ck["count"],
                "risk_distribution": {
                    "safe": rcnt.get(0, 0),
                    "medium": rcnt.get(1, 0),
                    "high": rcnt.get(2, 0),
                },
                "dominant_risk": dominant,
            })

        # Step 8: 风险最密集的簇
        dominant_cluster = max(
            cluster_risk_map,
            key=lambda c: (
                cluster_risk_map[c].count(2) * 10
                + cluster_risk_map[c].count(1)
            ),
            default=0,
        )

        # Step 9: 组装散点数据
        risk_counter = Counter(risk_levels)
        points = [
            {
                "x": round(float(coords[i][0]), 4),
                "y": round(float(coords[i][1]), 4),
                "cluster": int(labels[i]),
                "risk_level": risk_levels[i],
                "color": RISK_COLOR[risk_levels[i]],
                "text": texts[i][:80],
            }
            for i in range(len(texts))
        ]

        elapsed = int((time.monotonic() - t0) * 1000)

        task_store[task_id].update({
            "status": "done",
            "points": points,
            "k": effective_k,
            "method": method,
            "total": len(texts),
            "risk_counts": {
                "safe": risk_counter.get(0, 0),
                "medium": risk_counter.get(1, 0),
                "high": risk_counter.get(2, 0),
            },
            "cluster_keywords": cluster_keywords_out,
            "dominant_cluster": int(dominant_cluster),
            "elbow_inertias": inertias,
            "processing_ms": elapsed,
        })

    except Exception as exc:
        task_store[task_id].update({"status": "error", "error": str(exc)})


def get_demo_data() -> Dict[str, Any]:
    """
    返回演示用散点数据（无需上传 CSV，用于前端 Demo 模式）
    模拟 100 条动态经聚类降维后的结果
    """
    import math, random
    random.seed(42)

    clusters_cfg = [
        {"cx": 2.5, "cy": 3.2, "risk": 0, "n": 42, "label": "日常情绪"},
        {"cx": 7.1, "cy": 6.8, "risk": 1, "n": 31, "label": "工作社交"},
        {"cx": 9.5, "cy": 1.8, "risk": 2, "n": 17, "label": "隐私暴露"},
        {"cx": 1.0, "cy": 8.5, "risk": 0, "n": 10, "label": "兴趣爱好"},
    ]
    sample_texts = {
        0: ["今天天气真好！", "在公园散步", "周末愉快", "今日份摸鱼", "分享一首歌"],
        1: ["腾讯同事聚餐", "在北京出差中", "上海开会回来了", "复旦图书馆看书", "深圳出差"],
        2: ["联系我：138xxxxxxxx", "家住朝阳区某路", "微信：zhang_xxx", "住在某小区3栋", "邮箱：abc@xxx.com"],
        3: ["买了新书", "今日学习打卡", "开心的一天", "周末去爬山了"],
    }

    points = []
    for ci, cfg in enumerate(clusters_cfg):
        for i in range(cfg["n"]):
            angle = random.uniform(0, 2 * math.pi)
            r = random.gauss(0, 1.0)
            x = round(cfg["cx"] + r * math.cos(angle), 3)
            y = round(cfg["cy"] + r * math.sin(angle), 3)
            txt_list = sample_texts[cfg["risk"]]
            points.append({
                "x": x, "y": y,
                "cluster": ci,
                "risk_level": cfg["risk"],
                "color": RISK_COLOR[cfg["risk"]],
                "text": txt_list[i % len(txt_list)],
            })

    risk_counter = Counter(p["risk_level"] for p in points)
    return {
        "points": points,
        "k": 4,
        "method": "pca",
        "total": len(points),
        "risk_counts": {
            "safe": risk_counter[0],
            "medium": risk_counter[1],
            "high": risk_counter[2],
        },
        "cluster_keywords": [
            {"cluster": 0, "keywords": ["天气", "今天", "好", "开心", "散步", "周末", "音乐", "摸鱼"],
             "count": 42, "risk_distribution": {"safe": 42, "medium": 0, "high": 0}, "dominant_risk": 0},
            {"cluster": 1, "keywords": ["北京", "上海", "腾讯", "出差", "同事", "开会", "深圳", "复旦"],
             "count": 31, "risk_distribution": {"safe": 5, "medium": 26, "high": 0}, "dominant_risk": 1},
            {"cluster": 2, "keywords": ["手机", "地址", "联系", "微信", "住", "邮箱", "小区", "身份"],
             "count": 17, "risk_distribution": {"safe": 0, "medium": 2, "high": 15}, "dominant_risk": 2},
            {"cluster": 3, "keywords": ["书", "学习", "打卡", "爬山", "周末", "开心", "买", "兴趣"],
             "count": 10, "risk_distribution": {"safe": 10, "medium": 0, "high": 0}, "dominant_risk": 0},
        ],
        "dominant_cluster": 2,
        "elbow_inertias": [1842.3, 1120.5, 780.2, 620.4, 540.1, 490.3, 461.2, 440.8, 425.6],
        "is_demo": True,
    }


def is_ml_available() -> bool:
    """检查机器学习依赖是否可用"""
    return ML_AVAILABLE


def parse_csv_content(content: bytes) -> List[str]:
    """解析CSV内容"""
    try:
        df = pd.read_csv(
            io.StringIO(content.decode("utf-8")),
            header=None,
            names=["text"],
        )
        return df["text"].dropna().astype(str).tolist()[:1000]
    except Exception as e:
        raise ValueError(f"CSV 解析失败：{e}，请确保文件为 UTF-8 编码的单列文本")