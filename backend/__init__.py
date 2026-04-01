"""
社交媒体隐私审计系统 - FastAPI 后端 (v2.0) - 模块化版本
Social Media Privacy Audit System - FastAPI Backend

改进说明 (v2.0 Changes):
  - Python 3.9 类型注解兼容 (Tuple/Dict/List from typing)
  - 新增异步后台任务系统 (/cluster 改为异步，轮询 /tasks/{id})
  - K-Means 聚类关键词提取 (每簇 Top-8 特征词)
  - 新增 processing_ms 耗时字段
  - 改进 ID 正则，降低误报率
  - 实体去重逻辑修复（跨规则/模型重叠处理）
  - 新增 /demo 端点返回示例散点数据
  - 新增 /tasks/{task_id} 轮询端点
  - 健康检查增加详细依赖状态
  - **模块化重构：拆分为多个文件**

依赖安装:
    pip install fastapi uvicorn jieba spacy scikit-learn opencc-python-reimplemented pandas numpy python-multipart

运行:
    python -m spacy download zh_core_web_sm
    uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

API 文档: http://localhost:8000/docs
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routes import router

app = FastAPI(
    title="社交媒体隐私审计系统",
    description="Social Media Privacy Audit System API v2.0",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(router)