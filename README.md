# AI 专属调色师 (AI Colorist)

一个基于大视觉语言模型（Qwen-VL）的摄影后期辅助工具，能够分析照片并生成专业的 Lightroom 调色参数。

## ✨ 功能特性

- **单图智能调色**：上传任意照片，AI 自动诊断并给出完整的 Lightroom 参数建议
- **AI 追色**：上传目标图 + 参考图，AI 分析参考图风格并将其映射到目标图
- **支持 RAW 格式**：原生支持 `.ARW`, `.CR2`, `.NEF`, `.DNG` 等相机 RAW 文件
- **一键导出 XMP**：将 AI 参数直接导出为 Lightroom 预设文件 (`.xmp`)
- **AI 思路解读**：AI 会展示"画面诊断"和"调色意图"，让调色有理有据
- **预设命名规范化**：自动添加【AI】或【追色】前缀，重名时自动添加序号
- **完整参数输出**：AI 输出包含所有参数字段，HSL/Calibration 参数完整显示

## 🗂️ 项目结构

```
LR/
├── backend/            # FastAPI 后端服务
│   ├── main.py         # API 主文件（图像处理 + AI 调用）
│   └── requirements.txt
├── frontend/           # React + Tailwind 前端
│   ├── src/
│   │   ├── App.jsx     # 主界面
│   │   └── index.css
│   └── package.json
├── samples/            # 测试样本图片 (不纳入 git)
├── tools/              # 独立工具脚本
│   └── ai_colorist_demo.py  # 命令行版调色 Demo
├── scripts/            # 项目管理脚本
│   ├── start.sh
│   ├── stop.sh
│   └── restart.sh
├── .env                # 环境变量 (API Key，不纳入 git)
├── .gitignore
└── README.md
```

## 🚀 快速开始

### 1. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，填入你的 Dashscope API Key
```

### 2. 安装后端依赖

```bash
pip install -r backend/requirements.txt
```

### 3. 安装前端依赖

```bash
cd frontend && npm install
```

### 4. 启动项目

```bash
./scripts/start.sh
```

浏览器访问 [http://localhost:5173](http://localhost:5173)

## 🛠️ 管理脚本

| 命令 | 说明 |
|------|------|
| `./scripts/start.sh` | 启动前后端服务 |
| `./scripts/stop.sh` | 停止所有服务 |
| `./scripts/restart.sh` | 重启所有服务 |

## 📋 预设命名规范

### 自动命名规则

系统会自动为导出的预设添加前缀，确保命名清晰且唯一：

| 模式 | 前缀 | 示例 |
|------|------|------|
| 单图调色 | `【AI】` | `【AI】清新日系` |
| AI 追色 | `【追色】` | `【追色】胶片质感` |

### 重名处理

当预设名称已存在时，系统会自动添加序号：

```
【AI】清新日系
【AI】清新日系 (1)
【AI】清新日系 (2)
```

### XMP 导出命名

导出的 XMP 文件名包含时间戳，确保唯一性：

```
【AI】清新日系_2026-03-12T10-30-00.xmp
```

## 🎨 参数说明

### 基本参数 (Basic)

| 参数 | 范围 | 说明 |
|------|------|------|
| exposure | -2.5 ~ 2.5 | 曝光度 |
| contrast | -100 ~ 100 | 对比度 |
| highlights | -100 ~ 100 | 高光 |
| shadows | -100 ~ 100 | 阴影 |
| whites | -100 ~ 100 | 白色色阶 |
| blacks | -100 ~ 100 | 黑色色阶 |
| texture | -100 ~ 100 | 纹理 |
| clarity | -100 ~ 100 | 清晰度 |
| dehaze | -100 ~ 100 | 去朦胧 |
| vibrance | -100 ~ 100 | 自然饱和度 |
| saturation | -100 ~ 100 | 饱和度 |

### 色调 (Tone)

| 参数 | 范围 | 说明 |
|------|------|------|
| temperature | 4000 ~ 7500 | 色温 |
| tint | -150 ~ 150 | 色调 |

### HSL 调整

所有 HSL 参数默认值为 0（表示不调整），AI 会在需要时输出非零值：

| 类型 | 参数 | 范围 | 说明 |
|------|------|------|------|
| 色相 (Hue) | hueRed, hueOrange, hueYellow, hueGreen, hueAqua, hueBlue, huePurple, hueMagenta | -80 ~ 80 | 改变颜色色相 |
| 饱和度 (Saturation) | satRed, satOrange, satYellow, satGreen, satAqua, satBlue, satPurple, satMagenta | -100 ~ 100 | 改变颜色饱和度 |
| 明亮度 (Luminance) | lumRed, lumOrange, lumYellow, lumGreen, lumAqua, lumBlue, lumPurple, lumMagenta | -100 ~ 100 | 改变颜色明亮度 |

### 校准 (Calibration)

| 参数 | 范围 | 说明 |
|------|------|------|
| calRedHue | -100 ~ 100 | 红原色相 |
| calRedSat | -100 ~ 100 | 红原饱和度 |
| calGreenHue | -100 ~ 100 | 绿原色相 |
| calGreenSat | -100 ~ 100 | 绿原饱和度 |
| calBlueHue | -100 ~ 100 | 蓝原色相 |
| calBlueSat | -100 ~ 100 | 蓝原饱和度 |

### 效果 (Effects)

| 参数 | 范围 | 说明 |
|------|------|------|
| vignetteAmount | -100 ~ 100 | 暗角强度 |
| vignetteMidpoint | 0 ~ 100 | 暗角中点 |

## ⚙️ 环境要求

- Python 3.10+
- Node.js 18+
- 阿里云 Dashscope API Key（支持 Qwen-VL 模型）
