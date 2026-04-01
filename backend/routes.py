"""
社交媒体隐私审计系统 - API 路由模块
"""

import time
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks, Query
from fastapi.responses import JSONResponse

from .models import TextRequest, AnalysisResult, ClusterResult
from .nlp_pipeline import (
    step1_normalize, step2_tokenize, step3_regex_ner, step4_model_ner,
    step5_merge, step6_score, step7_desensitize, _entity_risk_label,
    get_dependencies_status
)
from .clustering import (
    run_cluster_job, get_demo_data, is_ml_available, parse_csv_content
)
from .config import RISK_WEIGHTS

# 全局任务存储（生产环境应替换为Redis）
_tasks: dict = {}

router = APIRouter()


@router.get("/", tags=["System"])
def root():
    return {"message": "社交媒体隐私审计系统 API", "version": "2.0.0"}


@router.get("/health", tags=["System"])
def health():
    """服务健康检查，返回各依赖状态"""
    dependencies = get_dependencies_status()
    dependencies["scikit_learn"] = is_ml_available()
    
    return {
        "status": "ok",
        "version": "2.0.0",
        "dependencies": dependencies,
        "note": "spacy=False 时 NER 仅使用正则规则，效果会降低",
    }


@router.post("/analyze", response_model=AnalysisResult, tags=["Analysis"])
def analyze_text(req: TextRequest):
    """
    F1 + F2：单条文本隐私分析
    - NER 七步流水线（预处理 → 分词 → 正则 → 模型 → 融合 → 评分 → 脱敏）
    - 返回实体列表、风险等级、风险评分、脱敏改写
    - 处理时间 ≤ 2s（500字，CPU 环境）
    """
    t0 = time.monotonic()

    text = req.text[: req.max_length]

    # 七步流水线
    norm   = step1_normalize(text)
    tokens = step2_tokenize(norm)
    r_ents = step3_regex_ner(norm)
    m_ents = step4_model_ner(norm)
    ents   = step5_merge(r_ents, m_ents)
    level, score, reasons = step6_score(ents)
    desen  = step7_desensitize(norm, ents)

    enriched = [
        {
            "text": e["text"],
            "type": e["type"],
            "risk": _entity_risk_label(e["type"]),
            "start": e["start"],
            "end": e["end"],
            "weight": RISK_WEIGHTS.get(e["type"], 20),
        }
        for e in ents
    ]

    elapsed = int((time.monotonic() - t0) * 1000)

    return AnalysisResult(
        entities=enriched,
        risk_level=level,
        risk_score=score,
        risk_reasons=reasons,
        desensitized=desen,
        tokens=[{"text": t["text"], "pos": t["pos"]} for t in tokens],
        processing_ms=elapsed,
    )


@router.post("/cluster", tags=["Clustering"])
async def start_cluster(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    k: int = Query(4, ge=2, le=10, description="聚类数量 K"),
    method: str = Query("pca", description="降维方法：pca | tsne"),
    vectorizer: str = Query("tfidf", description="向量化方案（当前仅支持 tfidf）"),
):
    """
    F3：批量动态聚类分析（异步后台任务）

    1. 上传单列 CSV 文件（UTF-8，无表头，每行一条动态）
    2. 返回 task_id
    3. 轮询 GET /tasks/{task_id} 获取结果
    """
    if not is_ml_available():
        raise HTTPException(503, "scikit-learn / numpy 未安装，聚类功能不可用")

    content = await file.read()
    texts = parse_csv_content(content)

    if len(texts) < 3:
        raise HTTPException(400, f"至少需要 3 条动态，当前只有 {len(texts)} 条")

    import uuid
    task_id = str(uuid.uuid4())
    _tasks[task_id] = {"status": "pending", "task_id": task_id}

    # 加入后台任务队列
    background_tasks.add_task(run_cluster_job, _tasks, task_id, texts, k, method)

    return {"task_id": task_id, "status": "pending", "total": len(texts)}


@router.get("/tasks/{task_id}", response_model=ClusterResult, tags=["Clustering"])
def get_task(task_id: str):
    """
    轮询聚类任务状态
    - status: pending → running → done | error
    - done 时返回完整聚类结果
    """
    task = _tasks.get(task_id)
    if task is None:
        raise HTTPException(404, f"任务 {task_id} 不存在")
    return ClusterResult(**task)


@router.get("/demo", tags=["Demo"])
def demo_cluster():
    """
    返回演示用散点数据（无需上传 CSV，用于前端 Demo 模式）
    模拟 100 条动态经聚类降维后的结果
    """
    return get_demo_data()