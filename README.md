# 社交媒体隐私审计系统
# Social Media Privacy Audit System

## 项目概述

这是一个帮助用户识别和保护个人隐私信息的工具，专为社交媒体用户设计。系统能够分析文本中的敏感信息（如手机号、身份证号、邮箱等），评估隐私风险，并提供自动脱敏功能。

**适合人群**：
- 社交媒体用户
- 内容创作者
- 数据安全关注者
- 对隐私保护有需求的个人

**无需编程经验**：本项目提供了完整的用户界面，您只需按照指南启动系统即可使用。

---

## 项目结构

```
社交媒体隐私审计系统/
├── backend/                 # 后端模块化代码
│   ├── __init__.py          # FastAPI应用配置
│   ├── main.py              # 应用入口
│   ├── config.py            # 配置和常量定义
│   ├── models.py            # Pydantic数据模型
│   ├── nlp_pipeline.py      # NLP处理流水线
│   ├── clustering.py        # 聚类处理逻辑
│   └── routes.py            # API路由定义
├── requirements.txt         # Python依赖包列表
├── privacy-audit-frontend/  # 完整的React前端项目
│   ├── src/
│   │   ├── App.jsx          # 前端应用入口
│   │   ├── PrivacyAuditDashboard.jsx # 仪表板组件
│   │   ├── index.css        # 全局样式
│   │   ├── main.jsx         # React渲染入口
│   │   └── assets/          # 图片等静态资源
│   ├── package.json         # 前端依赖配置
│   └── vite.config.js       # 前端构建配置
├── venv/                    # Python虚拟环境（自动生成）
├── start_backend.ps1        # 后端启动脚本（Windows）
├── start_backend.sh         # 后端启动脚本（Mac/Linux）
└── README.md                # 项目说明文档（本文件）
```

---

## 文件作用说明

### 后端文件（Python）

1. **backend/ 目录**
   - **作用**：模块化的后端代码结构，提高代码可维护性和可扩展性
   - **各文件功能**：
     - `__init__.py`: FastAPI应用实例和中间件配置
     - `main.py`: 应用入口点
     - `config.py`: 所有配置常量、正则表达式模式、风险权重等
     - `models.py`: Pydantic数据模型定义
     - `nlp_pipeline.py`: 七步NLP处理流水线（预处理→分词→正则NER→模型NER→融合→评分→脱敏）
     - `clustering.py`: 批量文本聚类分析逻辑（TF-IDF + K-Means + PCA/t-SNE）
     - `routes.py`: 所有API路由定义

2. **requirements.txt**
   - **作用**：告诉系统需要安装哪些Python软件包
   - **内容**：列出所有依赖的库，如FastAPI、jieba分词、spaCy、scikit-learn等
   - **使用**：安装时会自动下载这些依赖

3. **start_backend.ps1 / start_backend.sh**
   - **作用**：一键启动后端服务的脚本
   - **功能**：自动激活虚拟环境并启动Uvicorn服务器
   - **使用**：
     - Windows: `.\start_backend.ps1`
     - Mac/Linux: `./start_backend.sh`

### 前端文件（React）

1. **privacy-audit-frontend/src/App.jsx**
   - **作用**：前端应用的主入口
   - **功能**：将仪表板组件整合到页面中
   - **技术**：React框架的基本结构

2. **privacy-audit-frontend/src/PrivacyAuditDashboard.jsx**
   - **作用**：系统的用户界面
   - **功能**：
     - 提供文本输入区域
     - 显示分析结果
     - 可视化隐私风险
     - 支持文件上传和批量分析
   - **技术**：React组件，包含数据可视化

3. **privacy-audit-frontend/src/index.css**
   - **作用**：控制界面的外观样式
   - **内容**：定义按钮、卡片、表格等元素的样式
   - **效果**：使界面更加美观易用

4. **privacy-audit-frontend/src/main.jsx**
   - **作用**：React应用的启动文件
   - **功能**：将React组件渲染到浏览器中
   - **技术**：React的标准启动流程

5. **privacy-audit-frontend/package.json**
   - **作用**：管理前端项目的依赖
   - **内容**：列出React、Recharts等前端库
   - **使用**：安装前端依赖时使用

---

## 核心功能

### 1. 隐私探照灯
- **功能**：分析单个文本中的敏感信息
- **支持识别**：手机号、身份证号、邮箱、车牌号、QQ号、微信号、人名、机构、地点
- **风险评估**：自动计算风险分数，分为安全、中风险、高风险三个等级
- **脱敏处理**：自动将敏感信息替换为安全的占位符

### 2. 隐私画像星图
- **功能**：批量分析多个文本的隐私风险
- **数据可视化**：使用散点图展示文本的风险分布
- **聚类分析**：自动将类似的文本分组
- **文件支持**：支持上传CSV文件进行批量分析

---

## 安装和运行指南

### 环境要求
- **操作系统**：Windows 10/11，macOS，Linux
- **软件**：
  - Python 3.7或更高版本
  - Node.js 16或更高版本（用于前端）
  - 现代浏览器（Chrome、Firefox、Edge）

### 安装步骤

#### 1. 下载项目
确保您已经拥有完整的项目文件。

#### 2. 安装后端依赖

**Windows用户**：
1. 打开命令提示符（CMD）或PowerShell
2. 导航到项目目录：
   ```
   cd "d:\一些东西\自然语言处理\Natural Language Processing Application Design"
   ```
3. 安装依赖：
   ```
   pip install -r requirements.txt
   ```

**Mac/Linux用户**：
1. 打开终端
2. 导航到项目目录：
   ```
   cd "路径/到/项目"
   ```
3. 安装依赖：
   ```
   pip3 install -r requirements.txt
   ```

#### 3. 安装前端依赖

1. 进入前端目录：
   ```
   cd privacy-audit-frontend
   ```
2. 安装前端依赖：
   ```
   npm install
   ```

### 运行系统

#### 1. 启动后端服务

**方式一：使用启动脚本（推荐）**

**Windows用户**：
```powershell
.\start_backend.ps1
```

**Mac/Linux用户**：
```bash
chmod +x start_backend.sh
./start_backend.sh
```

**方式二：手动启动**

**在项目根目录运行**：
```
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

看到类似以下信息表示启动成功：
```
Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

#### 2. 启动前端服务

**在privacy-audit-frontend目录运行**：
```
npm run dev
```

看到类似以下信息表示启动成功：
```
VITE v8.0.2  ready in 491 ms

➜  Local:   http://localhost:5173/
```

### 访问系统

1. 打开浏览器
2. 访问前端地址：http://localhost:5173
3. 开始使用隐私审计功能

---

## 使用方法

### 隐私探照灯使用
1. 在文本输入框中粘贴您要分析的内容
2. 点击"开始分析"按钮
3. 系统会自动识别敏感信息并显示风险评估结果
4. 查看脱敏后的文本，确保隐私信息已被保护

### 隐私画像星图使用
1. 点击"隐私画像星图"标签
2. 点击"选择文件"按钮上传包含文本数据的CSV文件
3. 调整聚类参数（可选）
4. 点击"开始聚类"按钮
5. 查看可视化结果，了解文本的隐私风险分布

---

## 技术原理

### 后端分析流程

后端采用模块化设计，主要流程由 `nlp_pipeline.py` 实现：

1. **文本规范化** (`preprocess_text`)：清理文本，去除多余字符，统一编码
2. **中文分词** (`tokenize_text`)：使用 jieba 将文本分割成词语
3. **规则匹配** (`extract_entities_by_rules`)：使用 `config.py` 中定义的正则表达式识别敏感信息
4. **模型识别** (`extract_entities_by_model`)：使用 spaCy 模型识别人名、机构、地点等
5. **实体融合** (`merge_entities`)：合并规则和模型的识别结果，去重和优化
6. **风险评分** (`calculate_risk_score`)：根据 `config.py` 中的风险权重计算风险分数
7. **脱敏处理** (`desensitize_text`)：替换敏感信息为安全占位符

批量分析流程由 `clustering.py` 实现：
- **特征提取**：使用 TF-IDF 将文本转换为向量
- **聚类分析**：使用 K-Means 算法对文本进行分组
- **降维可视化**：使用 PCA 或 t-SNE 将高维数据降至2D/3D

### 前端界面
- 使用React框架构建用户界面
- 使用Recharts库创建数据可视化图表
- 响应式设计，适配不同屏幕尺寸

---

## 常见问题

### 1. 后端服务启动失败
- **原因**：可能是端口8000被占用
- **解决**：使用其他端口启动，例如：
  ```
  uvicorn backend.main:app --reload --host 0.0.0.0 --port 8001
  ```
  或修改 `backend/__init__.py` 中的默认端口配置

### 2. 前端无法连接后端
- **原因**：后端服务未运行或端口不同
- **解决**：确保后端服务正在运行，且前端配置的API地址正确

### 3. 分析速度慢
- **原因**：文本过长或服务器性能有限
- **解决**：分析短文本，或在性能更好的电脑上运行

### 4. 识别结果不准确
- **原因**：某些敏感信息格式不标准
- **解决**：尝试调整输入文本的格式，或提供更清晰的信息

---

## 安全说明

- **隐私保护**：系统仅在本地处理您的文本，不会将敏感信息发送到外部服务器
- **数据安全**：分析完成后，系统不会存储您的原始文本
- **离线使用**：核心功能支持离线使用，无需网络连接

---

## 系统要求

### 硬件要求
- **CPU**：至少2核处理器
- **内存**：至少4GB RAM
- **存储空间**：至少1GB可用空间

### 软件要求
- **Python**：3.7或更高版本
- **Node.js**：16或更高版本
- **浏览器**：Chrome 90+、Firefox 88+、Edge 90+

---

## 扩展功能

系统设计具有良好的扩展性，未来可以：
- 支持更多语言的文本分析
- 集成更多敏感信息类型的识别
- 添加实时监控和预警功能
- 提供API接口供其他应用调用

---

## 总结

社交媒体隐私审计系统是一个用户友好的工具，帮助您识别和保护个人隐私信息。无论您是普通用户还是专业人士，都可以轻松使用它来保护自己的隐私安全。

系统的核心价值在于：
- **简单易用**：提供直观的用户界面
- **功能强大**：支持多种敏感信息识别
- **安全可靠**：本地处理，保护您的隐私
- **可视化分析**：直观展示隐私风险

希望这个工具能够帮助您更好地保护个人隐私！

---

**版本**：v1.0.0
**发布日期**：2026-03-24
**使用许可**：仅供学习和研究使用
