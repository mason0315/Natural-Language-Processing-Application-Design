/*
 * PrivacyAuditDashboard.jsx
 * 隐私审计仪表板主组件
 * 
 * 功能概述：
 * - 隐私探照灯：实时文本分析，识别敏感实体并评估风险
 * - 隐私画像星图：批量文本聚类分析，可视化风险分布
 * - 后端状态检测与演示数据支持
 * 
 * 技术栈：
 * - React + Hooks
 * - Recharts 图表库
 * - RESTful API 集成
 * - NLP 技术（实体识别、风险评估）
 */

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line,
} from 'recharts'

/* ═══════════════════════════════════════════════════════
   配置项
   - API基础URL：后端服务地址
   - 设计令牌：颜色、样式等视觉配置
   - 实体类型配置：敏感实体的分类和视觉样式
   - 风险等级配置：不同风险级别的定义和视觉样式
   - 聚类颜色配置：用于可视化不同聚类的颜色
═══════════════════════════════════════════════════════ */

// API基础URL - 后端FastAPI服务地址
const API_BASE = 'http://localhost:8000'

/* ═══════════════════════════════════════════════════════
   设计令牌 （与CSS变量对应，供JS使用）
   - C：主色调和基础颜色
   - T：浅色背景色，用于标签和提示
═══════════════════════════════════════════════════════ */

// 主色调配置
const C = {
  blue:      '#4285F4', blueDark: '#1a73e8',  // 蓝色系
  red:       '#EA4335', green:    '#34A853',  // 红绿色系
  yellow:    '#FBBC04', orange:   '#FF9800',  // 黄橙色系
  grey:      '#9AA0A6', mid:      '#5F6368',  // 灰色系
  light:     '#80868B', dark:     '#202124',  // 明暗色系
  surface:   '#ffffffff', bg:     '#ffffffff',  // 背景色
  top:       '#e2e2e2ff',
  border:    '#E8EAED',                     // 边框色
}

// 浅色背景色配置 - 用于标签和高亮
const T = {
  blue:   '#E8F0FE', red:    '#FCE8E6', yellow: '#FEF9E7',
  green:  '#E6F4EA', orange: '#FFF3E0', purple: '#EDE7F6',
  teal:   '#E0F2F1',
}

// 实体类型配置 - 定义敏感实体的分类、显示名称和视觉样式
const ENTITY_CFG = {
  PERSON:{ label:'姓名',   fg:C.blue,      bg:T.blue   },      // 个人姓名
  ORG:   { label:'机构',   fg:'#673AB7',   bg:T.purple  },     // 组织机构
  LOC:   { label:'地点',   fg:C.green,     bg:T.green   },     // 地点
  GPE:   { label:'地名',   fg:'#00897B',   bg:T.teal    },     // 地理政治实体
  PHONE: { label:'手机号', fg:C.red,       bg:T.red     },     // 手机号码
  EMAIL: { label:'邮箱',   fg:C.red,       bg:T.red     },     // 电子邮箱
  ID:    { label:'身份证', fg:'#B71C1C',   bg:'#FFEBEE' },     // 身份证号
  PLATE: { label:'车牌',   fg:'#E65100',   bg:T.orange  },     // 车牌号
  QQ:    { label:'QQ',     fg:'#1565C0',   bg:'#BBDEFB' },     // QQ号
  WECHAT:{ label:'微信',   fg:'#1B5E20',   bg:'#DCEDC8' },     // 微信号
}

// 风险等级配置 - 定义不同风险级别的显示名称、颜色和图标
const RISK_CFG = {
  0:{ label:'安全',   color:C.green,  bg:T.green,  icon:'✓', border:'#34A85333', emoji:'🟢' },   // 低风险
  1:{ label:'中风险', color:C.orange, bg:T.orange, icon:'⚠', border:'#FF980033', emoji:'🟡' },   // 中风险
  2:{ label:'高风险', color:C.red,    bg:T.red,    icon:'✕', border:'#EA433533', emoji:'🔴' },   // 高风险
}

// 聚类颜色配置 - 用于可视化不同聚类的颜色
const CLUSTER_COLORS = [
  C.blue, C.green, C.orange, '#9C27B0',
  '#00BCD4', C.red, '#607D8B', '#795548', '#FF5722', '#3F51B5',
]

/* ═══════════════════════════════════════════════════════
   静态演示数据 （当后端离线时的备用数据）
   - 生成模拟的聚类数据，用于前端功能展示
   - 包含不同风险等级的文本示例
   - 模拟真实后端返回的数据结构
═══════════════════════════════════════════════════════ */

/**
 * 生成演示数据的函数
 * 当后端服务不可用时，提供模拟数据用于前端功能展示
 * @returns {Object} 完整的聚类分析演示数据
 */
function buildDemoData() {
  // 生成伪随机数的函数 - 用于创建可复现的随机分布
  const pseudo = n => { let x = Math.sin(n) * 10000; return x - Math.floor(x) }
  
  // 定义4个聚类的配置
  // 每个聚类包含：中心坐标(cx, cy)、风险等级(risk)、数据点数量(n)、示例文本(texts)
  const clusters = [
    { cx:2.8, cy:3.4, risk:0, n:44, texts:['今天天气真好！','在公园散步','周末愉快','今日摸鱼','分享一首歌','早安打卡'] },
    { cx:7.2, cy:7.0, risk:1, n:32, texts:['腾讯同事聚餐','在北京出差','上海开会','复旦图书馆看书','深圳出差归来'] },
    { cx:9.6, cy:1.9, risk:2, n:16, texts:['联系我138xxxxxxxx','住朝阳区某路','微信：zhang_xxx','身份证310xxxxx','邮箱abc@xx.com'] },
    { cx:1.1, cy:8.6, risk:0, n:8,  texts:['今日学习打卡','买了新书','爬山归来','开心的一天'] },
  ]
  
  // 生成散点数据
  const points = []
  clusters.forEach((c, ci) => {
    // 为每个聚类生成指定数量的点
    for (let i = 0; i < c.n; i++) {
      // 生成随机角度和半径，使点围绕聚类中心分布
      const angle = pseudo(ci*100+i) * Math.PI * 2 // 0-2π的随机角度
      const r = pseudo(ci*200+i) * 1.4 // 0-1.4的随机半径
      
      points.push({
        // 计算点的坐标，添加随机偏移
        x: parseFloat((c.cx + r * Math.cos(angle)).toFixed(3)),
        y: parseFloat((c.cy + r * Math.sin(angle)).toFixed(3)),
        cluster: ci,          // 聚类编号
        risk_level: c.risk,   // 风险等级
        color: [C.green, C.orange, C.red, C.blue][ci], // 颜色
        text: c.texts[i % c.texts.length], // 示例文本（循环使用）
      })
    }
  })
  
  // 返回完整的演示数据
  return {
    points,                // 散点数据
    k:4,                  // 聚类数量
    method:'pca',         // 降维方法
    total:100,            // 总数据条数
    is_demo:true,         // 标记为演示数据
    risk_counts:{ safe:52, medium:32, high:16 }, // 风险分布统计
    dominant_cluster:2,   // 高风险聚类编号
    elbow_inertias:[1842,1120,780,620,540,490,461,440,425], // 肘部曲线数据
    cluster_keywords:[    // 各聚类的关键词和风险分布
      { 
        cluster:0, 
        keywords:['天气','今天','开心','散步','周末','音乐','摸鱼','早安'],
        count:44, 
        risk_distribution:{safe:44,medium:0,high:0}, 
        dominant_risk:0 
      },
      { 
        cluster:1, 
        keywords:['北京','上海','腾讯','出差','同事','开会','深圳','复旦'],
        count:32, 
        risk_distribution:{safe:5,medium:27,high:0}, 
        dominant_risk:1 
      },
      { 
        cluster:2, 
        keywords:['手机','地址','联系','微信','邮箱','小区','身份','住'],
        count:16, 
        risk_distribution:{safe:0,medium:1,high:15}, 
        dominant_risk:2 
      },
      { 
        cluster:3, 
        keywords:['书','学习','打卡','爬山','兴趣','买','开心','假期'],
        count:8,  
        risk_distribution:{safe:8,medium:0,high:0}, 
        dominant_risk:0 
      },
    ],
  }
}

/* ═══════════════════════════════════════════════════════
   工具函数
   - 任务轮询函数：用于处理异步任务状态
   - 定期检查后端任务进度，处理完成或错误状态
═══════════════════════════════════════════════════════ */

/**
 * 任务轮询函数
 * 用于定期检查后端异步任务的执行状态
 * @param {string} taskId - 任务ID
 * @param {Function} onDone - 任务完成时的回调函数
 * @param {Function} onError - 任务出错时的回调函数
 * @param {number} interval - 轮询间隔（毫秒），默认1200ms
 * @returns {Function} 取消轮询的函数
 */
function pollTask(taskId, onDone, onError, interval=1200) {
  // 设置定时器，定期检查任务状态
  const timer = setInterval(async () => {
    try {
      // 发送请求获取任务状态
      const res = await fetch(`${API_BASE}/tasks/${taskId}`)
      const data = await res.json()
      
      // 根据任务状态处理
      if (data.status === 'done') {
        // 任务完成，清除定时器并调用完成回调
        clearInterval(timer)
        onDone(data)
      } else if (data.status === 'error') {
        // 任务出错，清除定时器并调用错误回调
        clearInterval(timer)
        onError(data.error || '任务失败')
      }
      // 任务进行中，继续轮询
    } catch (error) {
      // 网络错误，清除定时器并调用错误回调
      clearInterval(timer)
      onError('无法连接后端')
    }
  }, interval)
  
  // 返回取消轮询的函数
  return () => clearInterval(timer)
}

/* ═══════════════════════════════════════════════════════
   小型组件
   - Spinner：加载动画组件
   - Label：标签组件
   - SectionHeading：区块标题组件
   - StatCard：统计卡片组件
   - EntityPill：实体标签组件
   - HighlightedText：高亮文本组件
   - BackendStatus：后端状态组件
   - RiskBar：风险条形图组件
   - 各种提示框组件
═══════════════════════════════════════════════════════ */

/**
 * 加载动画组件
 * @param {number} size - 图标大小，默认16
 * @param {string} color - 图标颜色，默认currentColor
 * @returns {JSX.Element} 加载动画SVG
 */
function Spinner({ size=16, color='currentColor' }) {
  return (
    <svg className="spinning" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" style={{flexShrink:0}}>
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
    </svg>
  )
}

/**
 * 标签组件
 * @param {React.ReactNode} children - 标签文本
 * @param {React.ReactNode} extra - 右侧额外内容
 * @returns {JSX.Element} 标签组件
 */
function Label({ children, extra }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:8 }}>
      <span style={{
        fontSize:11, fontWeight:700, color:C.light, letterSpacing:'.7px',
        textTransform:'uppercase', fontFamily:'var(--font-display)',
      }}>{children}</span>
      {extra}
    </div>
  )
}

/**
 * 区块标题组件
 * @param {string} accentColor - 左侧 accent 条颜色
 * @param {string} title - 标题文本
 * @param {string} subtitle - 副标题文本
 * @param {string} badge - 右上角徽章文本
 * @returns {JSX.Element} 区块标题组件
 */
function SectionHeading({ accentColor, title, subtitle, badge }) {
  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:5 }}>
        <div style={{ width:3, height:22, background:accentColor, borderRadius:2, flexShrink:0 }}/>
        <span style={{ fontSize:16, fontWeight:800, letterSpacing:'-.4px', fontFamily:'var(--font-display)' }}>
          {title}
        </span>
        {badge && (
          <span style={{
            fontSize:10, fontWeight:700, padding:'2px 8px',
            background:T.orange, color:'#E65100',
            borderRadius:'var(--radius-pill)', letterSpacing:'.3px',
          }}>{badge}</span>
        )}
      </div>
      <p style={{ paddingLeft:11, fontSize:13, color:C.mid, lineHeight:1.6 }}>{subtitle}</p>
    </div>
  )
}

/**
 * 统计卡片组件
 * @param {string} label - 统计项标签
 * @param {string|number} value - 统计值
 * @param {string} color - 卡片颜色
 * @param {string} sub - 副标题文本
 * @returns {JSX.Element} 统计卡片组件
 */
function StatCard({ label, value, color, sub }) {
  return (
    <div className="card" style={{ padding:'13px 15px', borderTop:`3px solid ${color}` }}>
      <div style={{ fontSize:24, fontWeight:800, color, fontFamily:'var(--font-display)', lineHeight:1 }}>
        {value}
      </div>
      <div style={{ fontSize:12, color:C.mid, marginTop:4, fontWeight:500 }}>{label}</div>
      {sub && <div style={{ fontSize:10, color:C.grey, marginTop:2 }}>{sub}</div>}
    </div>
  )
}

/**
 * 实体标签组件
 * @param {Object} entity - 实体对象，包含type和text属性
 * @returns {JSX.Element} 实体标签组件
 */
function EntityPill({ entity }) {
  const cfg = ENTITY_CFG[entity.type] || ENTITY_CFG.LOC
  return (
    <span className="chip" style={{ background:cfg.bg, color:cfg.fg, border:`1px solid ${cfg.fg}20` }}>
      <span style={{
        fontSize:10, opacity:.7, letterSpacing:'.3px',
        background:`${cfg.fg}18`, borderRadius:'var(--radius-pill)', padding:'1px 5px',
        fontFamily:'var(--font-display)', fontWeight:700,
      }}>{cfg.label}</span>
      {entity.text}
    </span>
  )
}

/**
 * 高亮文本组件
 * 在文本中高亮显示识别出的实体
 * @param {string} text - 原始文本
 * @param {Array} entities - 实体数组，每个实体包含type和text属性
 * @returns {JSX.Element} 带有高亮实体的文本
 */
function HighlightedText({ text, entities }) {
  // 如果没有实体，直接返回原文本
  if (!entities?.length) return <span>{text}</span>
  
  // 查找文本中的实体位置
  const matches = []
  entities.forEach(e => {
    let idx = 0
    while ((idx = text.indexOf(e.text, idx)) !== -1) {
      matches.push({ start:idx, end:idx+e.text.length, entity:e })
      idx += e.text.length
    }
  })
  
  // 按起始位置排序
  matches.sort((a,b) => a.start - b.start)
  
  // 去重，避免重叠的实体
  const deduped=[]; let last=0
  for (const m of matches) { if (m.start>=last) { deduped.push(m); last=m.end } }
  
  // 构建高亮文本
  const parts=[]; let pos=0
  deduped.forEach((m,i) => {
    if (pos < m.start) parts.push(<span key={`t${i}`}>{text.slice(pos,m.start)}</span>)
    const cfg = ENTITY_CFG[m.entity.type] || ENTITY_CFG.LOC
    parts.push(
      <mark key={`m${i}`} style={{
        background:cfg.bg, color:cfg.fg, borderRadius:5,
        padding:'2px 4px', fontWeight:700, border:`1px solid ${cfg.fg}28`,
        transition:'all .15s',
      }}>{m.entity.text}</mark>
    )
    pos = m.end
  })
  if (pos < text.length) parts.push(<span key="tail">{text.slice(pos)}</span>)
  return <>{parts}</>
}

/**
 * 后端状态组件
 * 显示后端服务的在线状态
 * @param {string} status - 后端状态，可选值：ok, error, loading
 * @returns {JSX.Element} 后端状态组件
 */
function BackendStatus({ status }) {
  const cfg = {
    ok:      { color:C.green,  bg:T.green,  label:'后端在线',  dot:true  },
    error:   { color:C.red,    bg:T.red,    label:'后端离线',  dot:false },
    loading: { color:C.grey,   bg:'#F1F3F4',label:'检测中…',   dot:false },
  }[status] || { color:C.grey, bg:'#F1F3F4', label:'未知' }
  return (
    <span style={{
      fontSize:11, fontWeight:700, padding:'3px 10px', borderRadius:'var(--radius-pill)',
      background:cfg.bg, color:cfg.color, display:'flex', alignItems:'center', gap:5,
      fontFamily:'var(--font-display)',
    }}>
      <span style={{
        width:6, height:6, borderRadius:'50%', background:cfg.color,
        animation:cfg.dot ? 'pulse 2.5s ease infinite' : 'none',
        flexShrink:0,
      }}/>
      {cfg.label}
    </span>
  )
}

/**
 * 风险条形图组件
 * 显示不同风险等级的分布比例
 * @param {number} safe - 安全数量
 * @param {number} medium - 中风险数量
 * @param {number} high - 高风险数量
 * @returns {JSX.Element} 风险条形图组件
 */
function RiskBar({ safe=0, medium=0, high=0 }) {
  const total = (safe+medium+high) || 1
  return (
    <div style={{ display:'flex', height:6, borderRadius:4, overflow:'hidden', gap:1 }}>
      {safe   > 0 && <div style={{ width:`${safe/total*100}%`,   background:C.green  }}/>}
      {medium > 0 && <div style={{ width:`${medium/total*100}%`, background:C.orange }}/>}
      {high   > 0 && <div style={{ width:`${high/total*100}%`,   background:C.red    }}/>}
    </div>
  )
}

/* ─── 提示框组件 ─────────────────────────────────── */
/**
 * 散点图提示框组件
 * 显示散点图数据点的详细信息
 * @param {boolean} active - 是否激活
 * @param {Array} payload - 数据 payload
 * @returns {JSX.Element|null} 散点图提示框
 */
function ScatterTT({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  const cfg = RISK_CFG[d.risk_level] ?? RISK_CFG[0]
  return (
    <div style={{
      background:C.surface, border:`1px solid ${C.border}`, borderRadius:14,
      padding:'10px 14px', boxShadow:'var(--shadow-3)',
      fontSize:12, minWidth:180, fontFamily:'var(--font-body)',
    }}>
      <div style={{ fontWeight:700, color:C.dark, marginBottom:7, fontSize:13, lineHeight:1.4 }}>
        {d.text}
      </div>
      <div style={{ display:'flex', gap:6, alignItems:'center', marginBottom:3 }}>
        <span style={{
          width:8, height:8, borderRadius:'50%',
          background:cfg.color, display:'inline-block', flexShrink:0,
        }}/>
        <span style={{ color:cfg.color, fontWeight:700, fontFamily:'var(--font-display)' }}>{cfg.label}</span>
      </div>
      <div style={{ color:C.grey, fontSize:11, marginTop:4 }}>
        簇 {d.cluster} · ({d.x?.toFixed(2)}, {d.y?.toFixed(2)})
      </div>
    </div>
  )
}

/**
 * 肘部曲线提示框组件
 * 显示肘部曲线数据点的详细信息
 * @param {boolean} active - 是否激活
 * @param {Array} payload - 数据 payload
 * @returns {JSX.Element|null} 肘部曲线提示框
 */
function ElbowTT({ active, payload }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background:C.surface, border:`1px solid ${C.border}`,
      borderRadius:10, padding:'6px 12px',
      fontSize:12, fontFamily:'var(--font-body)',
      boxShadow:'var(--shadow-2)',
    }}>
      <span style={{ color:C.mid }}>K = {payload[0].payload.k}  </span>
      <span style={{ color:C.blue, fontWeight:700 }}>{Math.round(payload[0].value)}</span>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   主仪表板组件
   - 隐私探照灯：实时文本分析功能
   - 隐私画像星图：批量文本聚类分析功能
   - 状态管理和API调用
   - 响应式布局
═══════════════════════════════════════════════════════ */

/**
 * 隐私审计仪表板主组件
 * 包含两个主要功能：
 * 1. 隐私探照灯：实时文本分析，识别敏感实体并评估风险
 * 2. 隐私画像星图：批量文本聚类分析，可视化风险分布
 */
export default function PrivacyAuditDashboard() {
  /* ─ 分析功能状态 ──────────────────────────── */
  const [text, setText]             = useState('')           // 输入文本
  const [scanning, setScanning]     = useState(false)       // 分析中状态
  const [result, setResult]         = useState(null)         // 分析结果
  const [analyzeError, setError]    = useState(null)         // 分析错误
  const [showTokens, setShowTokens] = useState(false)        // 是否显示分词结果
  const [copied, setCopied]         = useState(false)        // 复制状态

  /* ─ 聚类功能状态 ──────────────────────────── */
  const [clusterData, setClusterData]     = useState(null)     // 聚类数据
  const [clusterLoading, setClLoading]    = useState(false)    // 聚类加载中
  const [clusterError, setClError]        = useState(null)     // 聚类错误
  const [activeFilters, setFilters]       = useState({ 0:true, 1:true, 2:true }) // 风险过滤器
  const [k, setK]                         = useState(4)        // 聚类数量
  const [dimMethod, setDimMethod]         = useState('pca')    // 降维方法
  const [selCluster, setSelCluster]       = useState(null)     // 选中的聚类
  const [showElbow, setShowElbow]         = useState(false)    // 是否显示肘部曲线

  /* ─ UI状态 ───────────────────────────────── */
  const [backendStatus, setBackend]       = useState('loading') // 后端状态
  const [activeTab, setActiveTab]         = useState('spotlight') // 当前激活的标签
  const cancelPollRef = useRef(null)       // 取消轮询的引用
  const textareaRef   = useRef(null)       // 文本输入框引用

  /* ─ 副作用 ────────────────────────────────── */
  // 健康检查：检测后端是否在线
  useEffect(() => {
    fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(3000) })
      .then(r => setBackend(r.ok ? 'ok' : 'error'))
      .catch(() => setBackend('error'))
  }, [])

  // 加载演示数据：当后端离线时使用
  useEffect(() => {
    fetch(`${API_BASE}/demo`, { signal: AbortSignal.timeout(3000) })
      .then(r => r.json())
      .then(d => setClusterData(d))
      .catch(() => setClusterData(buildDemoData()))
  }, [])

  /* ─ 分析功能 ────────────────────────────────── */
  /**
   * 调用后端分析接口
   * 分析输入文本中的敏感实体并评估风险
   */
  const callAnalyze = useCallback(async () => {
    // 检查输入文本和分析状态
    if (!text.trim() || scanning) return
    setScanning(true); setError(null); setResult(null)
    try {
      // 调用后端分析接口
      const res = await fetch(`${API_BASE}/analyze`, {
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ text: text.slice(0,500) }), // 限制500字符
      })
      if (!res.ok) {
        const err = await res.json().catch(()=>({}))
        throw new Error(err.detail || `HTTP ${res.status}`)
      }
      // 设置分析结果
      setResult(await res.json())
    } catch(e) {
      // 处理错误
      setError(`分析失败：${e.message}。请确认后端已启动（${API_BASE}）`)
    } finally {
      // 结束分析状态
      setScanning(false)
    }
  }, [text, scanning])

  /* ─ CSV上传功能 ─────────────────────────────── */
  /**
   * 处理CSV文件上传
   * 上传文件到后端进行批量文本聚类分析
   * @param {File} file - CSV文件
   */
  const handleUpload = useCallback(async (file) => {
    if (!file) return
    // 取消之前的轮询
    if (cancelPollRef.current) cancelPollRef.current()
    // 设置加载状态
    setClLoading(true); setClError(null); setSelCluster(null)
    // 构建表单数据
    const fd = new FormData()
    fd.append('file', file)
    try {
      // 调用后端聚类接口
      const res = await fetch(`${API_BASE}/cluster?k=${k}&method=${dimMethod}`, { method:'POST', body:fd })
      if (!res.ok) { const err=await res.json().catch(()=>({})); throw new Error(err.detail||`HTTP ${res.status}`) }
      const { task_id } = await res.json()
      // 轮询任务状态
      cancelPollRef.current = pollTask(
        task_id,
        d  => { setClusterData(d); setClLoading(false) },
        msg=> { setClError(msg);   setClLoading(false) },
      )
    } catch(e) {
      // 处理错误
      setClError(`上传失败：${e.message}`); setClLoading(false)
    }
  }, [k, dimMethod])

  /**
   * 复制脱敏文本到剪贴板
   */
  const handleCopy = () => {
    if (!result?.desensitized) return
    navigator.clipboard?.writeText(result.desensitized)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  /* ─ 派生数据 ────────────────────────────────── */
  const rCfg = result ? RISK_CFG[result.risk_level] : null  // 风险配置
  const pts  = useMemo(() =>
    (clusterData?.points||[]).filter(d => activeFilters[d.risk_level]),
    [clusterData, activeFilters]
  )
  const safeP = useMemo(() => pts.filter(d=>d.risk_level===0), [pts])  // 安全点
  const midP  = useMemo(() => pts.filter(d=>d.risk_level===1), [pts])  // 中风险点
  const hiP   = useMemo(() => pts.filter(d=>d.risk_level===2), [pts])  // 高风险点
  const elbowData = useMemo(() =>
    (clusterData?.elbow_inertias||[]).map((v,i)=>({ k:i+2, inertia:v })),
    [clusterData]
  )  // 肘部曲线数据
  const selKw = selCluster !== null
    ? (clusterData?.cluster_keywords||[]).find(c=>c.cluster===selCluster)
    : null  // 选中的聚类关键词

  /* ─ 渲染 ─────────────────────────────────── */
  return (
    <div style={{ fontFamily:'var(--font-body)', background:C.bg, minHeight:'100vh', color:C.dark }}>

      {/* ══════ 头部 ══════ */}
      <header style={{
        background:C.top,
        borderBottom:`1px solid ${C.border}`,
        height:'var(--header-h)',
        padding:'0 28px',
        display:'flex', alignItems:'center', gap:14,
        position:'sticky', top:0, zIndex:300,
        boxShadow:'0 1px 0 var(--border), 0 2px 8px rgba(60,64,67,.06)',
      }}>
        {/* Logo */}
        <div style={{ display:'flex', gap:4, alignItems:'center' }}>
          {[C.red, C.yellow, C.green, C.blue].map((c,i)=>(
            <div key={i} style={{
              width:8, height:8, borderRadius:'50%', background:c,
              animation:`float ${2.5+i*0.3}s ease-in-out ${i*0.2}s infinite`,
            }}/>
          ))}
        </div>
        <span style={{
          fontSize:16, fontWeight:800, letterSpacing:'-.4px',
          fontFamily:'var(--font-display)', color:C.dark,
        }}>Privacy Audit</span>
        <div style={{ width:1, height:18, background:C.border }}/>
        <span style={{ fontSize:13, color:C.mid, fontWeight:500 }}>社交媒体隐私审计系统</span>

        <div style={{ flex:1 }}/>

        <BackendStatus status={backendStatus}/>

        {[
          ['NLP · NER', T.blue, C.blue],
          ['K-Means · PCA', T.green, '#1B5E20'],
          ['FastAPI', T.orange, '#E65100'],
        ].map(([t,bg,fg],i)=>(
          <span key={i} style={{
            fontSize:11, fontWeight:700, background:bg, color:fg,
            padding:'3px 11px', borderRadius:'var(--radius-pill)',
            fontFamily:'var(--font-display)', letterSpacing:'.2px',
          }}>{t}</span>
        ))}
      </header>

      {/* ══════ 标签栏 ══════ */}
      <div style={{
        background:C.surface, borderBottom:`1px solid ${C.border}`,
        padding:'0 24px', display:'flex', gap:0,
      }}>
        {[
          { key:'spotlight', icon:'🔦', label:'隐私探照灯',  sub:'Privacy Spotlight'  },
          { key:'starmap',   icon:'✦',  label:'隐私画像星图', sub:'Privacy Star Map'   },
        ].map(tab=>(
          <button key={tab.key} className={`tab-btn${activeTab===tab.key?' active':''}`}
            onClick={()=>setActiveTab(tab.key)}>
            <span style={{ marginRight:6 }}>{tab.icon}</span>
            {tab.label}
            <span style={{ marginLeft:6, fontSize:10, opacity:.55, fontWeight:400 }}>
              {tab.sub}
            </span>
          </button>
        ))}
      </div>

      {/* ══════ 主体内容 ══════ */}
      <div style={{
        display:'grid',
        gridTemplateColumns:'44% 56%',
        minHeight:'calc(100vh - var(--header-h) - var(--tabs-h))',
      }}>

        {/* ────── 左侧：隐私探照灯 ────── */}
        <div className="panel-left" style={{
          background:C.surface,
          borderRight:`1px solid ${C.border}`,
          padding:28,
          display: activeTab==='spotlight' ? 'flex' : 'flex',
          flexDirection:'column', gap:22,
          overflowY:'auto',
        }}>
          <SectionHeading
            accentColor={C.blue}
            title="隐私探照灯"
            subtitle="输入社交动态，NER + 规则引擎自动识别姓名、地点、手机号等敏感实体，输出三级风险评级"
          />

          {/* 输入卡片 */}
          <div className="input-wrapper" style={{
            position:'relative', background:'#FAFBFC',
            border:`1.5px solid ${C.border}`, borderRadius:20,
          }}>
            <textarea
              ref={textareaRef}
              value={text}
              onChange={e=>setText(e.target.value)}
              maxLength={500}
              onKeyDown={e=>{ if((e.ctrlKey||e.metaKey)&&e.key==='Enter') callAnalyze() }}
              placeholder={'在此粘贴或输入社交媒体动态…\n\n例如：今天终于拿到了腾讯的offer！搬去南山区粤海街道，联系我：138-0000-1234'}
              style={{
                width:'100%', minHeight:148,
                padding:'18px 18px 54px',
                border:'none', background:'transparent',
                resize:'vertical', fontSize:14, lineHeight:1.8,
                color:C.dark, fontFamily:'var(--font-body)',
              }}
            />
            <div style={{
              position:'absolute', bottom:15, left:18,
              fontSize:11, color:text.length>450 ? C.red : C.grey,
              fontFamily:'var(--font-mono)',
            }}>{text.length}/500</div>
            <div style={{
              position:'absolute', bottom:12, left:'50%', transform:'translateX(-50%)',
              fontSize:11, color:C.grey,
            }}>⌘ Enter</div>

            <button className="scan-btn" onClick={callAnalyze}
              disabled={scanning||!text.trim()}
              style={{
                position:'absolute', bottom:11, right:12,
                background:text.trim()&&!scanning ? C.blue : C.grey,
                color:'white', border:'none', borderRadius:'var(--radius-pill)',
                padding:'8px 20px', fontSize:13, fontWeight:700,
                cursor:text.trim()&&!scanning ? 'pointer' : 'default',
                fontFamily:'var(--font-display)', letterSpacing:'.2px',
                display:'flex', alignItems:'center', gap:8,
                boxShadow:text.trim() ? '0 2px 12px rgba(66,133,244,.38)' : 'none',
              }}>
              {scanning ? (
                <><Spinner size={13} color="white"/><span className="pulsing">分析中</span></>
              ) : (
                <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                  </svg>
                  Scan
                </>
              )}
            </button>
          </div>

          {/* 错误信息 */}
          {analyzeError && (
            <div className="fade-up" style={{
              background:T.red, color:C.red, padding:'10px 16px',
              borderRadius:12, fontSize:13, border:`1px solid ${C.red}22`,
              lineHeight:1.6,
            }}>⚠ {analyzeError}</div>
          )}

          {/* 空状态 */}
          {!result && !scanning && (
            <div className="fade-in" style={{
              display:'flex', flexDirection:'column', alignItems:'center',
              justifyContent:'center', flex:1, gap:14, padding:'32px 0', opacity:.35,
            }}>
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none"
                stroke="#BDC1C6" strokeWidth="1.2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                <path d="M9 12l2 2 4-4" strokeDasharray="6" strokeDashoffset="6"
                  style={{ animation:'dash 1.5s ease 1s forwards', strokeDashoffset:0 }}/>
              </svg>
              <div style={{ fontSize:13, color:C.grey, textAlign:'center', lineHeight:1.8, maxWidth:240 }}>
                粘贴或输入一条社交媒体动态<br/>
                <span style={{ fontSize:12, opacity:.7 }}>支持微博、朋友圈、微信群消息等</span>
              </div>
            </div>
          )}

          {/* 分析结果 */}
          {result && (
            <div className="fade-up" style={{ display:'flex', flexDirection:'column', gap:18 }}>

              {/* 风险徽章 */}
              <div style={{
                display:'flex', alignItems:'center', gap:14,
                background:rCfg.bg, border:`1.5px solid ${rCfg.border}`,
                borderRadius:18, padding:'14px 18px',
              }}>
                <div style={{
                  width:46, height:46, borderRadius:'50%', background:rCfg.color,
                  color:'white', display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:20, fontWeight:800, flexShrink:0, fontFamily:'var(--font-display)',
                  boxShadow:`0 4px 14px ${rCfg.color}50`,
                }}>{rCfg.icon}</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{
                    fontWeight:800, fontSize:16, color:rCfg.color,
                    fontFamily:'var(--font-display)',
                  }}>{rCfg.label}</div>
                  <div style={{ fontSize:12, color:C.mid, marginTop:3, display:'flex', gap:8 }}>
                    <span>风险评分 <b style={{color:rCfg.color}}>{result.risk_score}</b>/100</span>
                    <span style={{color:C.grey}}>·</span>
                    <span style={{fontFamily:'var(--font-mono)',fontSize:11}}>{result.processing_ms}ms</span>
                  </div>
                </div>
                <div style={{ width:88, flexShrink:0 }}>
                  <div style={{ fontSize:10, color:C.light, marginBottom:5, textAlign:'right',
                    fontFamily:'var(--font-mono)' }}>
                    {result.risk_score}%
                  </div>
                  <div style={{ height:7, background:'#E8EAED', borderRadius:4, overflow:'hidden' }}>
                    <div style={{
                      height:'100%', borderRadius:4, width:`${result.risk_score}%`,
                      background:rCfg.color,
                      animation:'barFill .9s cubic-bezier(.4,0,.2,1) both',
                    }}/>
                  </div>
                </div>
              </div>

              {/* 风险说明 */}
              {result.risk_reasons?.length > 0 && (
                <div className="fade-up-1">
                  <Label>风险说明</Label>
                  <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
                    {result.risk_reasons.map((r,i)=>(
                      <div key={i} style={{
                        fontSize:13, color:C.mid, padding:'8px 13px',
                        background:'#F8F9FA', borderRadius:10,
                        borderLeft:`3px solid ${rCfg.color}`,
                        lineHeight:1.6,
                      }}>· {r}</div>
                    ))}
                  </div>
                </div>
              )}

              {/* 识别实体 */}
              {result.entities?.length > 0 && (
                <div className="fade-up-2">
                  <Label extra={
                    <span style={{
                      fontSize:11, background:T.blue, color:C.blue,
                      padding:'2px 8px', borderRadius:'var(--radius-pill)',
                      fontWeight:700, fontFamily:'var(--font-display)',
                    }}>{result.entities.length} 个</span>
                  }>识别实体</Label>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
                    {result.entities.map((e,i)=><EntityPill key={i} entity={e}/>)}
                  </div>
                </div>
              )}

              {/* 高亮分析 */}
              <div className="fade-up-3">
                <Label>高亮分析</Label>
                <div style={{
                  background:'#F8F9FA', borderRadius:14,
                  padding:'14px 16px', fontSize:14, lineHeight:2.0,
                  border:`1px solid ${C.border}`, letterSpacing:'.01em',
                }}>
                  <HighlightedText text={text} entities={result.entities}/>
                </div>
              </div>

              {/* 脱敏改写 */}
              {result.desensitized && result.desensitized !== text && (
                <div className="fade-up-4">
                  <Label extra={
                    <button onClick={handleCopy} style={{
                      fontSize:11, color:copied?C.green:C.blue,
                      background:copied?T.green:T.blue,
                      border:'none', borderRadius:'var(--radius-pill)',
                      padding:'3px 10px', cursor:'pointer',
                      fontFamily:'var(--font-display)', fontWeight:700,
                      transition:'all .2s',
                    }}>{copied ? '✓ 已复制' : '复制'}</button>
                  }>建议脱敏改写</Label>
                  <div style={{
                    background:T.green, borderRadius:14,
                    padding:'14px 16px', fontSize:14, lineHeight:2.0,
                    color:'#1B5E20', border:`1px solid #34A85322`,
                    letterSpacing:'.01em',
                  }}>{result.desensitized}</div>
                </div>
              )}

              {/* 分词结果 */}
              {result.tokens?.length > 0 && (
                <div className="fade-up-5">
                  <details onToggle={e=>setShowTokens(e.currentTarget.open)}>
                    <summary style={{
                      display:'flex', alignItems:'center', gap:7, cursor:'pointer',
                      fontSize:12, color:C.mid, userSelect:'none', padding:'3px 0',
                      fontWeight:600,
                    }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.5"
                        style={{ transform:showTokens?'rotate(90deg)':'rotate(0)', transition:'transform .2s' }}>
                        <polyline points="9 18 15 12 9 6"/>
                      </svg>
                      分词结果
                      <span style={{
                        fontSize:10, background:C.bg, border:`1px solid ${C.border}`,
                        borderRadius:'var(--radius-pill)', padding:'1px 7px', color:C.grey,
                        fontFamily:'var(--font-mono)',
                      }}>{result.tokens.length}</span>
                    </summary>
                    <div style={{
                      display:'flex', flexWrap:'wrap', gap:5, marginTop:10,
                      padding:14, background:'#F8F9FA', borderRadius:14,
                    }}>
                      {result.tokens.map((t,i)=>(
                        <span key={i} style={{
                          background:C.surface, border:`1px solid ${C.border}`,
                          borderRadius:9, padding:'3px 9px', fontSize:12, color:C.mid,
                          display:'flex', flexDirection:'column', alignItems:'center', gap:1,
                        }}>
                          <span style={{ color:C.dark, fontWeight:600 }}>{t.text}</span>
                          <span style={{ fontSize:9, color:C.grey, fontFamily:'var(--font-mono)' }}>{t.pos}</span>
                        </span>
                      ))}
                    </div>
                  </details>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ────── 右侧：隐私画像星图 ────── */}
        <div style={{
          background:C.bg, padding:26,
          display:'flex', flexDirection:'column', gap:16,
          overflowY:'auto',
        }}>
          <SectionHeading
            accentColor={C.green}
            title="隐私画像星图"
            subtitle={`批量动态经 TF-IDF + K-Means 聚类 → ${dimMethod.toUpperCase()} 降维，颜色代表风险等级`}
            badge={clusterData?.is_demo ? 'DEMO' : null}
          />

          {/* 控制面板 */}
          <div className="card" style={{ padding:'14px 18px', display:'flex', gap:14, flexWrap:'wrap', alignItems:'center' }}>
            {/* K值滑块 */}
            <div style={{ display:'flex', alignItems:'center', gap:10, flex:1, minWidth:160 }}>
              <span style={{ fontSize:12, color:C.mid, fontWeight:700, whiteSpace:'nowrap',
                fontFamily:'var(--font-display)' }}>K =</span>
              <input type="range" min={2} max={10} value={k}
                onChange={e=>setK(Number(e.target.value))}
                style={{ flex:1 }}/>
              <span style={{
                fontSize:13, fontWeight:800, color:C.blue, fontFamily:'var(--font-display)',
                background:T.blue, borderRadius:8, padding:'2px 10px',
                minWidth:28, textAlign:'center',
              }}>{k}</span>
            </div>

            {/* 降维方法切换 */}
            <div className="method-toggle" >
              <button  style={{ 
              display:'inline-flex', alignItems:'center', gap:7,
              background:T.blue, color:C.blue,
              border:`1px solid ${C.blue}25`, borderRadius:'var(--radius-pill)',
              padding:'7px 13px', fontSize:9, fontWeight:700,
              cursor:'pointer', fontFamily:'var(--font-display)', letterSpacing:'.2px',
              marginRight:3,
              }}
                key="pca" 
                className={`method-btn${dimMethod==='pca'?' active':''}`}
                onClick={()=>setDimMethod('pca')}>
                PCA
              </button>
              <button  style={{ 
              display:'inline-flex', alignItems:'center', gap:7,
              background:T.blue, color:C.blue,
              border:`1px solid ${C.blue}25`, borderRadius:'var(--radius-pill)',
              padding:'7px 13px', fontSize:9, fontWeight:700,
              cursor:'pointer', fontFamily:'var(--font-display)', letterSpacing:'.2px',
              }}
                key="tsne" 
                className={`method-btn${dimMethod==='tsne'?' active':''}`}
                onClick={()=>setDimMethod('tsne')}>
                TSNE
              </button>
            </div>

            {/* 上传按钮 */}
            <label style={{
              display:'inline-flex', alignItems:'center', gap:7,
              background:T.blue, color:C.blue,
              border:`1px solid ${C.blue}25`, borderRadius:'var(--radius-pill)',
              padding:'7px 16px', fontSize:12, fontWeight:700,
              cursor:'pointer', fontFamily:'var(--font-display)', letterSpacing:'.2px',
            }}>
              {clusterLoading
                ? <><Spinner size={12} color={C.blue}/><span className="pulsing">处理中</span></>
                : <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
                    </svg>
                    上传 CSV
                  </>
              }
              <input type="file" accept=".csv" style={{ display:'none' }}
                onChange={e=>e.target.files?.[0]&&handleUpload(e.target.files[0])}/>
            </label>
          </div>

          {/* 聚类错误 */}
          {clusterError && (
            <div style={{
              background:T.red, color:C.red, padding:'10px 16px',
              borderRadius:12, fontSize:13, border:`1px solid ${C.red}22`,
            }}>⚠ {clusterError}</div>
          )}

          {/* 统计卡片 */}
          {clusterData && (
            <div className="fade-up" style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
              <StatCard label="总条数"  value={clusterData.total}                  color={C.blue}   sub={`${clusterData.k} 簇`}/>
              <StatCard label="安全"    value={clusterData.risk_counts?.safe??0}    color={C.green}/>
              <StatCard label="中风险"  value={clusterData.risk_counts?.medium??0}  color={C.orange}/>
              <StatCard label="高风险"  value={clusterData.risk_counts?.high??0}    color={C.red}/>
            </div>
          )}

          {/* 散点图 */}
          <div className="card-lg" style={{ padding:'20px 18px 14px', flex:1, minHeight:310 }}>
            {/* 工具栏 */}
            <div style={{
              display:'flex', justifyContent:'space-between',
              alignItems:'center', marginBottom:14, paddingLeft:4,
            }}>
              <span style={{ fontSize:13, color:C.mid, fontWeight:500 }}>
                {clusterData?.method?.toUpperCase()||'PCA'} 降维 · {pts.length} 条
                {clusterData?.processing_ms && (
                  <span style={{ color:C.grey, fontSize:11, fontFamily:'var(--font-mono)',
                    marginLeft:6 }}>{clusterData.processing_ms}ms</span>
                )}
              </span>
              {/* 图例过滤器 */}
              <div style={{ display:'flex', gap:5 }}>
                {[{label:'安全',color:C.green,k:0},{label:'中风险',color:C.orange,k:1},{label:'高风险',color:C.red,k:2}].map(l=>(
                  <button key={l.k}
                    onClick={()=>setFilters(f=>({...f,[l.k]:!f[l.k]}))}
                    style={{
                      display:'flex', alignItems:'center', gap:5,
                      background:activeFilters[l.k]?`${l.color}14`:'transparent',
                      border:`1px solid ${activeFilters[l.k]?l.color:'transparent'}`,
                      borderRadius:'var(--radius-pill)', padding:'3px 10px',
                      fontSize:12, color:activeFilters[l.k]?l.color:C.grey,
                      cursor:'pointer', fontFamily:'var(--font-display)',
                      fontWeight:activeFilters[l.k]?700:400,
                      transition:'all .18s var(--ease-standard)',
                    }}>
                    <span style={{ width:7,height:7,borderRadius:'50%',background:l.color,flexShrink:0 }}/>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 图表 */}
            {clusterLoading ? (
              <div style={{
                height:270, display:'flex', alignItems:'center', justifyContent:'center',
                gap:12, color:C.mid, fontSize:13,
              }}>
                <Spinner size={20} color={C.blue}/>
                <span className="pulsing">聚类计算中，请稍候…</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                <ScatterChart margin={{ top:8,right:16,bottom:10,left:-14 }}>
                  <CartesianGrid strokeDasharray="0" stroke="#F1F3F4"/>
                  <XAxis dataKey="x" type="number"
                    tick={{ fontSize:11,fill:C.grey }} axisLine={false} tickLine={false}
                    label={{ value:'PC 1',position:'insideBottom',offset:0,fontSize:11,fill:C.grey }}
                  />
                  <YAxis dataKey="y" type="number"
                    tick={{ fontSize:11,fill:C.grey }} axisLine={false} tickLine={false}
                    label={{ value:'PC 2',angle:-90,position:'insideLeft',offset:10,fontSize:11,fill:C.grey }}
                  />
                  <Tooltip content={<ScatterTT/>}/>
                  <Scatter data={safeP} fill={C.green}  fillOpacity={.78} name="安全"   r={5}/>
                  <Scatter data={midP}  fill={C.orange} fillOpacity={.78} name="中风险" r={5}/>
                  <Scatter data={hiP}   fill={C.red}    fillOpacity={.88} name="高风险" r={6}/>
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* 底部行 */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>

            {/* 聚类关键词 */}
            <div className="card" style={{ padding:'16px 18px', display:'flex', flexDirection:'column', gap:9 }}>
              <div style={{
                fontSize:13, fontWeight:800, color:C.dark,
                fontFamily:'var(--font-display)', marginBottom:2,
              }}>聚类关键词</div>
              {(clusterData?.cluster_keywords||[]).map(ck=>(
                <div key={ck.cluster}
                  onClick={()=>setSelCluster(selCluster===ck.cluster?null:ck.cluster)}
                  style={{
                    cursor:'pointer', borderRadius:12, padding:'9px 11px',
                    background:selCluster===ck.cluster
                      ? `${CLUSTER_COLORS[ck.cluster]||C.blue}10`
                      : '#FAFBFC',
                    border:`1.5px solid ${selCluster===ck.cluster
                      ? CLUSTER_COLORS[ck.cluster]||C.blue
                      : C.border}`,
                    transition:'all .18s var(--ease-standard)',
                  }}>
                  <div style={{ display:'flex', alignItems:'center', gap:7, marginBottom:6 }}>
                    <span style={{
                      width:9,height:9,borderRadius:'50%',flexShrink:0,
                      background:CLUSTER_COLORS[ck.cluster]||C.blue,
                    }}/>
                    <span style={{
                      fontSize:12, fontWeight:700, color:C.dark,
                      fontFamily:'var(--font-display)',
                    }}>
                      簇 {ck.cluster}
                      <span style={{ color:C.grey, fontWeight:400 }}> ({ck.count}条)</span>
                    </span>
                    <span style={{ marginLeft:'auto', fontSize:13 }}>
                      {ck.dominant_risk===2?'🔴':ck.dominant_risk===1?'🟡':'🟢'}
                    </span>
                  </div>
                  <RiskBar
                    safe={ck.risk_distribution?.safe??0}
                    medium={ck.risk_distribution?.medium??0}
                    high={ck.risk_distribution?.high??0}
                  />
                  <div style={{ marginTop:7, display:'flex', flexWrap:'wrap', gap:3 }}>
                    {(ck.keywords||[]).slice(0,6).map((kw,j)=>(
                      <span key={j} style={{
                        fontSize:11, background:C.bg, border:`1px solid ${C.border}`,
                        borderRadius:6, padding:'1px 7px', color:C.mid,
                        fontFamily:'var(--font-mono)',
                      }}>{kw}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* 右侧列：肘部曲线 + 审计摘要 */}
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>

              {/* 肘部曲线 */}
              <div className="card" style={{ padding:'14px 16px' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                  <span style={{ fontSize:13, fontWeight:800, color:C.dark, fontFamily:'var(--font-display)' }}>
                    肘部曲线
                  </span>
                  <button onClick={()=>setShowElbow(v=>!v)} style={{
                    fontSize:11, color:C.blue, background:T.blue,
                    border:'none', borderRadius:'var(--radius-pill)', padding:'2px 10px',
                    cursor:'pointer', fontFamily:'var(--font-display)', fontWeight:700,
                  }}>{showElbow?'收起':'展开'}</button>
                </div>
                {showElbow && elbowData.length>0 ? (
                  <ResponsiveContainer width="100%" height={96}>
                    <LineChart data={elbowData} margin={{ top:4,right:8,bottom:4,left:-22 }}>
                      <XAxis dataKey="k" tick={{ fontSize:10,fill:C.grey }} axisLine={false} tickLine={false}
                        label={{ value:'K',position:'insideBottom',offset:0,fontSize:10,fill:C.grey }}/>
                      <YAxis tick={{ fontSize:9,fill:C.grey }} axisLine={false} tickLine={false}/>
                      <Tooltip content={<ElbowTT/>}/>
                      <Line type="monotone" dataKey="inertia" stroke={C.blue}
                        strokeWidth={2} dot={{ r:3,fill:C.blue }} activeDot={{ r:5 }}/>
                    </LineChart>
                  </ResponsiveContainer>
                ) : !showElbow && (
                  <div style={{ fontSize:12, color:C.grey, lineHeight:1.6 }}>
                    展开查看最优 K 值的肘部曲线图，曲线拐点即推荐聚类数
                  </div>
                )}
              </div>

              {/* 审计摘要 */}
              <div className="card" style={{
                padding:'14px 16px', display:'flex',
                flexDirection:'column', gap:9, flex:1,
              }}>
                <div style={{ fontSize:13, fontWeight:800, color:C.dark, fontFamily:'var(--font-display)' }}>
                  审计摘要
                </div>
                {clusterData && (() => {
                  const t = clusterData.total||1
                  const mh = (clusterData.risk_counts?.medium||0)+(clusterData.risk_counts?.high||0)
                  const domCluster = clusterData.dominant_cluster
                  const domCount = clusterData.cluster_keywords
                    ?.find(c=>c.cluster===domCluster)?.count ?? '?'
                  return [
                    { dot:C.red,    label:'高风险密集簇', val:`Cluster ${domCluster}（${domCount} 条）` },
                    { dot:C.orange, label:'中/高风险占比', val:`${mh} 条（${Math.round(mh/t*100)}%）`   },
                    { dot:C.green,  label:'建议',
                      val: clusterData.risk_counts?.high>0
                        ? `对 Cluster ${domCluster} 进行人工审核`
                        : '整体风险较低，建议保持现状' },
                  ].map((r,i)=>(
                    <div key={i} style={{ display:'flex', gap:9, alignItems:'flex-start', fontSize:12, lineHeight:1.6 }}>
                      <div style={{
                        width:7,height:7,borderRadius:'50%',background:r.dot,
                        flexShrink:0,marginTop:5,
                      }}/>
                      <div>
                        <span style={{ color:C.mid }}>{r.label}：</span>
                        <span style={{ color:C.dark, fontWeight:600 }}>{r.val}</span>
                      </div>
                    </div>
                  ))
                })()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}