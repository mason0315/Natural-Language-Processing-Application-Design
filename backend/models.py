"""
社交媒体隐私审计系统 - Pydantic 数据模型
"""

from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class TextRequest(BaseModel):
    text: str = Field(..., description="待分析文本（最长 500 字）")
    max_length: int = Field(500, ge=1, le=2000)


class Entity(BaseModel):
    text: str
    type: str
    risk: str           # high | medium | low
    start: int
    end: int
    weight: int         # 该实体风险贡献分


class Token(BaseModel):
    text: str
    pos: str


class AnalysisResult(BaseModel):
    entities: List[Entity]
    risk_level: int            # 0=安全 1=中风险 2=高风险
    risk_score: int            # 0-100
    risk_reasons: List[str]
    desensitized: str
    tokens: List[Token]
    processing_ms: int


class ClusterPoint(BaseModel):
    x: float
    y: float
    cluster: int
    risk_level: int
    color: str
    text: str


class ClusterKeyword(BaseModel):
    cluster: int
    keywords: List[str]
    count: int
    risk_distribution: Dict[str, int]   # {"safe":n, "medium":n, "high":n}
    dominant_risk: int


class ClusterResult(BaseModel):
    task_id: str
    status: str                 # pending | running | done | error
    points: Optional[List[ClusterPoint]] = None
    k: Optional[int] = None
    method: Optional[str] = None
    total: Optional[int] = None
    risk_counts: Optional[Dict[str, int]] = None
    cluster_keywords: Optional[List[ClusterKeyword]] = None
    dominant_cluster: Optional[int] = None
    elbow_inertias: Optional[List[float]] = None
    error: Optional[str] = None
    processing_ms: Optional[int] = None