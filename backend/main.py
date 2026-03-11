import os
import base64
import rawpy
import imageio
import uuid
import re
import json
import threading
from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from PIL import Image
from io import BytesIO
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from dotenv import load_dotenv

# 从项目根目录的 .env 文件加载环境变量
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '..', '.env'))

app = FastAPI(title="AI Colorist API")

# Setup CORS to allow React frontend (default vite port 5173) to communicate
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For dev, allow all. In prod, lock this down.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_KEY = os.environ.get("DASHSCOPE_API_KEY", "")
if not API_KEY:
    import warnings
    warnings.warn("DASHSCOPE_API_KEY 未设置，请在 .env 文件中配置 API Key")
BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1"
CLIENT = OpenAI(api_key=API_KEY, base_url=BASE_URL)
UPLOAD_DIR = "temp_uploads"
PRESETS_FILE = os.path.join(os.path.dirname(__file__), "presets.json")

# Ensure upload dir exists
os.makedirs(UPLOAD_DIR, exist_ok=True)


# ─────────────────────────────────────────
# Preset Storage
# ─────────────────────────────────────────

class PresetStorage:
    """Thread-safe JSON file-based preset storage."""

    def __init__(self, filepath: str):
        self.filepath = filepath
        self._lock = threading.Lock()
        if not os.path.exists(filepath):
            self._write([])

    def _read(self) -> list:
        try:
            with open(self.filepath, "r", encoding="utf-8") as f:
                return json.load(f)
        except (json.JSONDecodeError, FileNotFoundError):
            return []

    def _write(self, data: list):
        with open(self.filepath, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    def list_all(self) -> list:
        """Return all presets without thumbnail for lightweight listing."""
        with self._lock:
            presets = self._read()
            return [{k: v for k, v in p.items() if k != "thumbnail"} for p in presets]

    def save(self, preset: dict) -> dict:
        """Save a new preset and return it with its generated id."""
        with self._lock:
            presets = self._read()
            preset["id"] = str(uuid.uuid4())
            preset["createdAt"] = datetime.now().isoformat()
            presets.insert(0, preset)  # newest first
            self._write(presets)
            return preset

    def get(self, preset_id: str) -> Optional[dict]:
        """Get a single preset including thumbnail."""
        with self._lock:
            for p in self._read():
                if p["id"] == preset_id:
                    return p
            return None

    def rename(self, preset_id: str, new_name: str) -> Optional[dict]:
        """Rename a preset by id."""
        with self._lock:
            presets = self._read()
            for p in presets:
                if p["id"] == preset_id:
                    p["name"] = new_name
                    self._write(presets)
                    return p
            return None

    def delete(self, preset_id: str) -> bool:
        """Delete a preset by id. Returns True if found and deleted."""
        with self._lock:
            presets = self._read()
            new_presets = [p for p in presets if p["id"] != preset_id]
            if len(new_presets) == len(presets):
                return False
            self._write(new_presets)
            return True


preset_storage = PresetStorage(PRESETS_FILE)


# Pydantic models for preset API
class SavePresetRequest(BaseModel):
    name: str
    params: dict
    analysis: Optional[str] = None
    style_intent: Optional[str] = None
    reference_analysis: Optional[str] = None
    match_strategy: Optional[str] = None
    thumbnail: Optional[str] = None  # base64 data URL

class RenamePresetRequest(BaseModel):
    name: str

def extract_preview(arw_path: str, temp_jpg_path: str) -> str:
    with rawpy.imread(arw_path) as raw:
        rgb = raw.postprocess(half_size=True, use_camera_wb=True)
    imageio.imsave(temp_jpg_path, rgb)
    return temp_jpg_path


def compress_image(image_path: str, max_size: int = 1024, quality: int = 85) -> str:
    """压缩图片，返回压缩后的 base64 字符串"""
    with Image.open(image_path) as img:
        # 如果图片尺寸超过 max_size，则等比缩放
        width, height = img.size
        if width > max_size or height > max_size:
            ratio = min(max_size / width, max_size / height)
            new_size = (int(width * ratio), int(height * ratio))
            img = img.resize(new_size, Image.Resampling.LANCZOS)

        # 转为 RGB（移除 alpha 通道）
        if img.mode in ('RGBA', 'LA', 'P'):
            img = img.convert('RGB')

        # 压缩为 JPEG
        buffer = BytesIO()
        img.save(buffer, format='JPEG', quality=quality, optimize=True)
        return base64.b64encode(buffer.getvalue()).decode('utf-8')


def encode_image(image_path: str) -> str:
    """压缩图片并返回 base64 字符串（用于 API 传输）"""
    # 更激进的压缩以确保不超过 API 限制
    return compress_image(image_path, max_size=800, quality=75)


def encode_image_high_quality(image_path: str) -> str:
    """高质量压缩图片并返回 base64 字符串（用于返回预览）"""
    return compress_image(image_path, max_size=1920, quality=90)

def parse_json_from_text(text: str) -> dict:
    """Extracts JSON block from markdown wrapped response"""
    json_match = re.search(r'```json\s*(.*?)\s*```', text, re.DOTALL)
    if json_match:
        text = json_match.group(1)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Fallback if AI didn't use markdown or parsing fails
        print("Failed to parse JSON exactly, returning raw text text:")
        print(text)
        raise ValueError("Failed to parse JSON response from AI")


def sanitize_params(params: dict) -> dict:
    """
    Clamps AI-generated parameters to safe Lightroom ranges.
    Prevents extreme values that cause grossly over-processed results
    (e.g. electric-blue sky from insane color grading or temperature).
    Also fills in missing parameters with default value of 0.
    """
    def clamp(v, lo, hi):
        try:
            return max(lo, min(hi, float(v)))
        except (TypeError, ValueError):
            return 0  # Default to 0 for invalid values

    scalar_limits = {
        # Basic
        "exposure":    (-2.5,   2.5),
        "contrast":    (-100,   100),
        "highlights":  (-100,  100),
        "shadows":     (-100,  100),
        "whites":      (-100,  100),
        "blacks":      (-100,  100),
        "texture":     (-100,   100),
        "clarity":     (-100,   100),
        "dehaze":      (-80,    80),
        "vibrance":    (-80,    80),
        "saturation":  (-80,    80),
        # White balance – keep within realistic photographic range
        # 注意：色温是绝对值，4000-7500K 覆盖了绝大多数正常场景
        # 低于 4000K 会极蓝，高于 7500K 会极黄红
        "temperature": (4000, 7500),
        "tint":        (-100,   100),
        # HSL
        "hueRed":      (-80,  80),  "satRed":     (-100, 100),  "lumRed":     (-100, 100),
        "hueOrange":   (-80,  80),  "satOrange":  (-100, 100),  "lumOrange":  (-100, 100),
        "hueYellow":   (-80,  80),  "satYellow":  (-100, 100),  "lumYellow":  (-100, 100),
        "hueGreen":    (-80,  80),  "satGreen":   (-100, 100),  "lumGreen":   (-100, 100),
        "hueAqua":     (-80,  80),  "satAqua":    (-100, 100),  "lumAqua":    (-100, 100),
        "hueBlue":     (-80,  80),  "satBlue":    (-100, 100),  "lumBlue":    (-100, 100),
        "huePurple":   (-80,  80),  "satPurple":  (-100, 100),  "lumPurple":  (-100, 100),
        "hueMagenta":  (-80,  80),  "satMagenta": (-100, 100),  "lumMagenta": (-100, 100),
        # Calibration
        "calibrateRedHue":   (-80, 80), "calibrateRedSat":   (-80, 80),
        "calibrateGreenHue": (-80, 80), "calibrateGreenSat": (-80, 80),
        "calibrateBlueHue":  (-80, 80), "calibrateBlueSat":  (-80, 80),
        # Color Grading – cap sat at 50 to avoid neon/electric results
        "colorGradingHighlightsHue": (0, 360), "colorGradingHighlightsSat": (0, 60),
        "colorGradingMidtonesHue":   (0, 360), "colorGradingMidtonesSat":   (0, 60),
        "colorGradingShadowsHue":    (0, 360), "colorGradingShadowsSat":     (0, 60),
        # Effects – vignette limited to avoid obvious dark corners
        "postCropVignetteAmount": (-40, 40),
        "grainAmount":            (0,   80),
    }

    sanitized = {}

    # First, process all provided parameters
    for key, val in params.items():
        if key in scalar_limits:
            lo, hi = scalar_limits[key]
            sanitized[key] = clamp(val, lo, hi)
        elif key in ("toneCurveRGB", "toneCurveRed", "toneCurveGreen", "toneCurveBlue"):
            # Validate curve points: must be list of [x, y] pairs both in 0-255
            if isinstance(val, list):
                clean = []
                for pt in val:
                    if isinstance(pt, (list, tuple)) and len(pt) == 2:
                        x = max(0, min(255, int(pt[0])))
                        y = max(0, min(255, int(pt[1])))
                        clean.append([x, y])
                sanitized[key] = clean if clean else val
            else:
                sanitized[key] = val
        else:
            # Text fields (analysis, style_intent, etc.) pass through as-is
            sanitized[key] = val

    # Then, fill in any missing parameters with default value of 0
    for key in scalar_limits:
        if key not in sanitized:
            sanitized[key] = 0

    # Fill in missing tone curves with default straight curves
    for curve_key in ("toneCurveRGB", "toneCurveRed", "toneCurveGreen", "toneCurveBlue"):
        if curve_key not in sanitized:
            sanitized[curve_key] = [[0, 0], [255, 255]]

    return sanitized



def build_auto_color_prompt() -> str:
    return """
你是一位获得过多次徕卡奥斯卡·巴纳克摄影奖的顶级调色大师。你的任务是接手一张可能存在曝光、色彩问题的原始照片，并输出一套能在 Lightroom 中让它脱胎换骨的专业参数。

请你严格按照以下思考步骤进行分析，然后再给出最终的 JSON 参数。

### 第一步：深度诊断分析 (在脑海中完成)
1.  **场景定位**：这是什么类型的拍摄？（例如：户外人像、城市夜景、自然风光、室内静物等）
2.  **光影缺陷**：是否存在过曝（高光溢出）或欠曝（暗部死黑）？整体对比度是平淡还是过于强烈？
3.  **色彩氛围**：当前的白平衡是否准确？画面是否缺少某种主色调的视觉引导？
4.  **主体识别**：画面中是否有人物？如果有，肤色（主要通过橙色控制）是最重要的，必须保证自然通透。

### 第二步：确定后期基调
基于诊断结果，你决定将这张照片引向哪种高级的视觉风格？（例如：日系清新、复古胶片、赛博朋克夜景、高对比度黑白、或者极简的大地色系等）。

### 第三步：生成精准参数
请根据你的思路，输出完整的 Lightroom 参数。所有值都是数字，除了 `analysis` 和 `style_intent`。

**== 极其重要的约束规则 ==**
1. **安全第一**：除了你明确想要打造某种强烈风格的外，绝大多数参数（如曝光、对比度、白平衡）的调整应该是微调。**如果某个参数在当前场景下不需要改动，请明确输出 0。**
2. **完整输出**：**必须输出所有参数字段，不能遗漏！** 即使某个参数不需要调整，也要输出该字段并设置为 0。
3. **人像保护**：如果画面中有人物，在调整 **HSL -> 橙色 (Orange) 和红色 (Red)** 以及**清晰度 (Clarity) / 纹理 (Texture)** 时必须极其谨慎。大幅度提高清晰度或扭曲橙色色相会毁掉肤色。
4. **曲线重塑**：如果想要”电影感”或”胶片感”，请务必调整 `toneCurveRGB`（例如经典的 S 型曲线搭配轻微提升的暗部起点）。如果不确定，可以给出标准的 `[[0,0], [255,255]]`。
5. **色温警告**：⚠️ **色温 (temperature) 是绝对值 (单位 K)，不是调整量！**
   - 正常日光白平衡：**5000-5500K**（中性，大多数户外照片的推荐值）
   - 阴天/阴影：**6000-7000K**（稍暖）
   - 钨丝灯室内：**3000-3500K**（冷色调环境）
   - 日出日落：**4000-4500K**（暖色调）
   - **除非原图是极端的钨丝灯环境，否则绝对不要输出低于 4000 的值！**
   - **除非原图有严重的色偏问题，否则不要输出高于 7500 的值！**
   - **如果你不确定，输出 5500 作为标准日光值。**
6. **HSL/Calibration 默认值**：⚠️ **HSL 和 Calibration 参数的默认值是 0，表示不调整！**
   - 只在你明确想要改变某种颜色时才输出非零值
   - 例如：如果想让天空更蓝，可以降低 `satBlue`(-20) 和提高 `lumBlue`(+15)
   - **即使不调整，也要输出所有 HSL 和 Calibration 字段并设置为 0！**
7. **暗角警告**：⚠️ **`postCropVignetteAmount` 默认保持 0！**
   - 只有在刻意追求胶片感、复古风格或画面边缘有明显问题需要修正时，才输出非零值
   - **绝对不要输出超过 ±40 的值**，这会导致明显的中心到四周的渐变暗角

**基本调整 (Basic)**
- temperature: 色温 (4000-7500，单位 K。**重要**: 这是设定目标白平衡的绝对值，不是调整量。正常日光约 5000-5500K，阴天约 6500K，钨丝灯约 3200K。如果原图白平衡已经准确，请保持 5500 不变，不要输出极端值)
- tint: 色调 (-100 到 +100, 绿到品红。0 表示不调整，正值偏品红，负值偏绿)
- exposure: 曝光度 (-2.5 到 +2.5，通常微调即可，超过 ±2.0 会导致画面严重过曝/欠曝)
- contrast: 对比度 (-100 到 +100)
- highlights: 高光 (-100 到 +100)
- shadows: 阴影 (-100 到 +100)
- whites: 白色色阶 (-100 到 +100)
- blacks: 黑色色阶 (-100 到 +100)
- texture: 纹理 (-100 到 +100，人像建议不超过 +30)
- clarity: 清晰度 (-100 到 +100，人像建议不超过 +20，避免肤色粗糙)
- dehaze: 去朦胧 (-80 到 +80)
- vibrance: 自然饱和度 (-80 到 +80)
- saturation: 饱和度 (-80 到 +80)

**HSL 调整 (HSL/Color)** - 默认值均为 0（表示不调整），只在有明确调色需求时才输出非零值
- hueRed, hueOrange, hueYellow, hueGreen, hueAqua, hueBlue, huePurple, hueMagenta: 各色相 (-80 到 +80)
  - 常用场景：橙色色相 -10 可以让肤色更偏黄（亚洲人肤色优化）
- satRed, satOrange, satYellow, satGreen, satAqua, satBlue, satPurple, satMagenta: 各饱和度 (-100 到 +100)
  - 常用场景：降低蓝色饱和度 -20 可以让天空更高级；降低绿色饱和度 -30 可以制造胶片感
- lumRed, lumOrange, lumYellow, lumGreen, lumAqua, lumBlue, lumPurple, lumMagenta: 各明亮度 (-100 到 +100)
  - 常用场景：提高橙色明亮度 +15 可以让肤色更通透；提高蓝色明亮度 +20 可以让天空更清透

**色彩分级 (Color Grading)**
- colorGradingHighlightsHue: 高光色相 (0-360)
- colorGradingHighlightsSat: 高光饱和度 (0-60)
- colorGradingMidtonesHue: 中间调色相 (0-360)
- colorGradingMidtonesSat: 中间调饱和度 (0-60)
- colorGradingShadowsHue: 阴影色相 (0-360)
- colorGradingShadowsSat: 阴影饱和度 (0-60)

**效果 (Effects)**
- postCropVignetteAmount: 暗角数量 (-40 到 +40，**默认保持 0**，除非刻意追求胶片感或复古风格，否则不要输出非零值)
- grainAmount: 颗粒数量 (0-80，胶片感常用 15-25)

**色调曲线 (Tone Curve)**
- 必须提供四个通道的曲线控制点数组，格式为 [[x1, y1], [x2, y2], ...]。x 越小代表阴影，越大代表高光，范围 0-255。
- toneCurveRGB: RGB 综合曲线点，起步必须包含起点和终点，如 [[0, 0], [64, 50], [128, 128], [192, 210], [255, 255]]。
- toneCurveRed: 红色通道曲线点
- toneCurveGreen: 绿色通道曲线点
- toneCurveBlue: 蓝色通道曲线点

**校准 (Calibration) - 胶片模拟关键** - 默认值均为 0，只在模拟胶片色彩时才调整
- calibrateRedHue: 原红色相 (-80 到 +80)
- calibrateRedSat: 原红饱和度 (-80 到 +80)
- calibrateGreenHue: 原绿色相 (-80 到 +80)
- calibrateGreenSat: 原绿饱和度 (-80 到 +80)
- calibrateBlueHue: 原蓝色相 (-80 到 +80)
- calibrateBlueSat: 原蓝饱和度 (-80 到 +80)
  - 胶片模拟常用：calibrateBlueHue +30 左右可以让青色偏绿（经典胶片感）

最后，你返回的 JSON 必须在最开头增加两个字段，用于向用户解释你的想法思路：
{
  "analysis": "简要说明你对原图存在问题的诊断（例如：'这是一张逆光人像，主体面部严重欠曝，背景天空高光轻微溢出，整体色彩偏灰'）",
  "style_intent": "说明你期望达到的最终风格及核心调整手段（例如：'打算修复曝光并引导向日系清新风格。主要提高阴影补偿面部光线，压暗高光找回天空细节，并在 HSL 中降低绿色饱和度、提高蓝色明亮度以制造空气感。'）",
  "temperature": ...,
  "tint": ...,
  "exposure": ...,
  "contrast": ...
}
必须返回标准的 JSON 格式，严格包含上述所有的 Key。输出请仅包含 JSON 数据，不要包含其他啰嗦的话。
"""

def build_color_match_prompt() -> str:
    """构建 AI 追色的 prompt - 支持完整的 Lightroom 参数体系"""
    return """
你是一位好莱坞级的电影 DI 调色师。你的任务是将【参考图】的视觉灵魂（色调、光影分布、质感）精准地克隆并移植到【目标图】上。

在给出参数前，请你进行专业的双图拆解匹配：

### 第一步：参考图色彩基因解码 (基因提取)
1. **核心黑白场**：参考图的纯黑部分是真的黑（0,0,0）还是偏灰/偏青？纯白部分是亮白还是偏暖的奶白？
2. **色彩分离 (Color Grading)**：高光偏什么颜色？阴影偏什么颜色？（例如经典的 Teal & Orange：青色阴影+橙色高光）。
3. **主导色系**：除了黑白灰，画面中最抢眼的是哪 1-2 种颜色？它们的色相和饱和度处于什么状态？

### 第二步：目标图现状评估 (起步基础)
计算目标图目前的状态与参考图之间的“落差”，分析如果要跨越这个落差，最大的难点在哪里？（例如：目标图是阴天拍的，非常平；而参考图是强烈的高对比度阳光，那么核心就在于拉大对比度并制造暖色高光）。

### 第三步：生成跨界映射参数
请生成一套能让【目标图】尽可能接近【参考图】风格的 Lightroom 参数。

**== 追色核心原则 ==**
1. **匹配曲线，而非死磕滑块**：追色的灵魂极大程度上取决于 `toneCurveRGB`（对比度/黑白场重塑）和色彩分级区（`colorGrading`）。请重点利用这两个工具。
2. **警惕光污染**：目标图中独有（参考图中没有）的颜色，不要强行调整它们试图融入。比如目标图有一件鲜红的衣服，参考图全是冷色调，不要把红衣服强行调成冷的，这样会导致画面诡异。
3. **相机校准的魔力**：如果参考图有强烈的胶片色彩偏移（比如红变橙，绿变青），请大胆使用 `Calibration` 模块的三原色偏移来模拟底层的色彩转换。
4. **色温警告**：⚠️ **色温 (temperature) 是绝对值 (单位 K)，不是调整量！**
   - 正常日光：**5000-5500K**；阴天：**6000-7000K**；钨丝灯：**3000-3500K**
   - **不要输出低于 4000K 或高于 7500K 的极端值**，除非参考图有明显的极端色偏。
5. **HSL/Calibration 默认值**：⚠️ **默认值是 0，表示不调整！** 只在参考图有明显色彩偏移时才输出非零值。
6. **暗角警告**：⚠️ **`postCropVignetteAmount` 默认保持 0！** 除非参考图有明显的暗角效果，否则不要输出非零值。

**基本调整 (Basic)**
- temperature: 色温 (4000-7500，单位 K。正常日光约 5000-5500K，阴天约 6500K，钨丝灯约 3200K)
- tint: 色调 (-100 到 +100, 绿到品红。0 表示不调整，正值偏品红，负值偏绿)
- exposure: 曝光度 (-2.5 到 +2.5，通常微调即可，超过 ±2.0 会导致画面严重过曝/欠曝)
- contrast: 对比度 (-100 到 +100)
- highlights: 高光 (-100 到 +100)
- shadows: 阴影 (-100 到 +100)
- whites: 白色色阶 (-100 到 +100)
- blacks: 黑色色阶 (-100 到 +100)
- texture: 纹理 (-100 到 +100，人像建议不超过 +30)
- clarity: 清晰度 (-100 到 +100，人像建议不超过 +20，避免肤色粗糙)
- dehaze: 去朦胧 (-80 到 +80)
- vibrance: 自然饱和度 (-80 到 +80)
- saturation: 饱和度 (-80 到 +80)

**HSL 调整 (HSL/Color)** - 默认值均为 0（表示不调整），只在参考图有明显色偏时才输出非零值
- hueRed, hueOrange, hueYellow, hueGreen, hueAqua, hueBlue, huePurple, hueMagenta: 各色相 (-80 到 +80)
  - 常用场景：橙色色相 -10 可以让肤色更偏黄（亚洲人肤色优化）
- satRed, satOrange, satYellow, satGreen, satAqua, satBlue, satPurple, satMagenta: 各饱和度 (-100 到 +100)
  - 常用场景：降低蓝色饱和度 -20 可以让天空更高级；降低绿色饱和度 -30 可以制造胶片感
- lumRed, lumOrange, lumYellow, lumGreen, lumAqua, lumBlue, lumPurple, lumMagenta: 各明亮度 (-100 到 +100)
  - 常用场景：提高橙色明亮度 +15 可以让肤色更通透；提高蓝色明亮度 +20 可以让天空更清透

**色彩分级 (Color Grading)** - 追色的核心工具，重点使用
- colorGradingHighlightsHue: 高光色相 (0-360)
- colorGradingHighlightsSat: 高光饱和度 (0-60)
- colorGradingMidtonesHue: 中间调色相 (0-360)
- colorGradingMidtonesSat: 中间调饱和度 (0-60)
- colorGradingShadowsHue: 阴影色相 (0-360)
- colorGradingShadowsSat: 阴影饱和度 (0-60)

**效果 (Effects)**
- postCropVignetteAmount: 暗角数量 (-40 到 +40，**默认保持 0**，除非参考图有明显暗角或刻意追求胶片感)
- grainAmount: 颗粒数量 (0-80，胶片感常用 15-25)

**色调曲线 (Tone Curve)** - 追色的核心工具，重点使用
- 必须提供四个通道的曲线控制点数组，格式为 [[x1, y1], [x2, y2], ...]。x 越小代表阴影，越大代表高光，范围 0-255。
- toneCurveRGB: RGB 综合曲线点，起步必须包含起点和终点，如 [[0, 0], [64, 50], [128, 128], [192, 210], [255, 255]]。
- toneCurveRed: 红色通道曲线点
- toneCurveGreen: 绿色通道曲线点
- toneCurveBlue: 蓝色通道曲线点

**校准 (Calibration) - 胶片模拟关键** - 默认值均为 0，只在参考图有胶片色彩时才调整
- calibrateRedHue: 原红色相 (-80 到 +80)
- calibrateRedSat: 原红饱和度 (-80 到 +80)
- calibrateGreenHue: 原绿色相 (-80 到 +80)
- calibrateGreenSat: 原绿饱和度 (-80 到 +80)
- calibrateBlueHue: 原蓝色相 (-80 到 +80)
- calibrateBlueSat: 原蓝饱和度 (-80 到 +80)
  - 胶片模拟常用：calibrateBlueHue +30 左右可以让青色偏绿（经典胶片感）

最后，你返回的 JSON 必须在最开头增加两个字段：
{
  "reference_analysis": "一句话概括参考图的核心视觉配方（如：'低反差胶片感，阴影泛青绿，高光暖黄，红色饱和度极低'）",
  "match_strategy": "一句话说明你对目标图采取的核心调整手段（如：'拉平 RGB 曲线暗部模拟褪色感，并在色彩分级中强制给阴影注入青色，同时大幅降低绿色和蓝色的饱和度'）",
  "temperature": ...,
  "tint": ...
}
必须返回标准的 JSON 格式，严格包含上述所有的 Key。输出请仅包含 JSON 数据，不要包含其他啰嗦的话。
"""


async def save_uploaded_file(file: UploadFile, path: str):
    """保存上传的文件"""
    content = await file.read()
    with open(path, "wb") as f:
        f.write(content)


async def process_raw_if_needed(original_path: str, preview_path: str) -> str:
    """如果是 RAW 文件则转换为 JPG"""
    ext = os.path.splitext(original_path)[1].lower()
    if ext in ['.arw', '.cr2', '.cr3', '.nef', '.dng']:
        extract_preview(original_path, preview_path)
        return preview_path
    return original_path


def cleanup_temp_files(paths: list):
    """清理临时文件"""
    for path in paths:
        if os.path.exists(path):
            try:
                os.remove(path)
            except Exception as e:
                print(f"Error cleaning up {path}: {e}")

@app.post("/api/process-image")
async def process_image(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    file_extension = os.path.splitext(file.filename)[1].lower()
    
    # Generate unique filenames to avoid collision during concurrent uploads
    unique_id = str(uuid.uuid4())
    temp_original_path = os.path.join(UPLOAD_DIR, f"{unique_id}{file_extension}")
    temp_jpg_path = os.path.join(UPLOAD_DIR, f"{unique_id}_preview.jpg")
    
    try:
        # Save uploaded file to disk
        content = await file.read()
        with open(temp_original_path, "wb") as f:
            f.write(content)

        # Process RAW if needed
        if file_extension in ['.arw', '.cr2', '.cr3', '.nef', '.dng']:
            process_path = temp_jpg_path
            extract_preview(temp_original_path, temp_jpg_path)
        else:
            process_path = temp_original_path

        base64_img = encode_image(process_path)

        # Build prompt and call Qwen-VL
        response = CLIENT.chat.completions.create(
            model="qwen-vl-plus", # 仍然使用这个名字，但内容变成了优化过的
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": build_auto_color_prompt()
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{base64_img}"
                            }
                        }
                    ]
                }
            ]
        )

        ai_msg = response.choices[0].message.content
        params = sanitize_params(parse_json_from_text(ai_msg))
        
        # We also want to return the base64 preview image to the frontend so it can display it
        # Optimization: Only return base64 if it's not a huge file, or better yet, let frontend handle preview.
        # But since we just extracted a small JPG preview, let's read it and send it to frontend
        preview_b64 = encode_image_high_quality(process_path)
        
        return {
            "success": True,
            "params": params,
            "preview_image": f"data:image/jpeg;base64,{preview_b64}"
        }

    except Exception as e:
        print(f"Error processing image: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
        
    finally:
        # Cleanup temp files
        if os.path.exists(temp_original_path):
            os.remove(temp_original_path)
        if os.path.exists(temp_jpg_path):
            os.remove(temp_jpg_path)


@app.post("/api/color-match")
async def color_match(
    target_file: UploadFile = File(..., alias="targetFile"),
    reference_file: UploadFile = File(..., alias="referenceFile")
):
    """
    AI 追色功能：分析参考图风格并应用到目标图
    """
    # 验证两个文件都存在
    if not target_file.filename or not reference_file.filename:
        raise HTTPException(status_code=400, detail="需要同时上传目标图和参考图")

    # 生成唯一文件名
    unique_id = str(uuid.uuid4())

    target_ext = os.path.splitext(target_file.filename)[1].lower()
    ref_ext = os.path.splitext(reference_file.filename)[1].lower()

    temp_paths = {
        'target_original': os.path.join(UPLOAD_DIR, f"{unique_id}_target{target_ext}"),
        'target_preview': os.path.join(UPLOAD_DIR, f"{unique_id}_target_preview.jpg"),
        'ref_original': os.path.join(UPLOAD_DIR, f"{unique_id}_ref{ref_ext}"),
        'ref_preview': os.path.join(UPLOAD_DIR, f"{unique_id}_ref_preview.jpg"),
    }

    try:
        # 保存两个上传文件
        await save_uploaded_file(target_file, temp_paths['target_original'])
        await save_uploaded_file(reference_file, temp_paths['ref_original'])

        # 处理 RAW 文件（如果需要）
        target_path = await process_raw_if_needed(temp_paths['target_original'], temp_paths['target_preview'])
        ref_path = await process_raw_if_needed(temp_paths['ref_original'], temp_paths['ref_preview'])

        # 编码两张图片
        target_base64 = encode_image(target_path)
        ref_base64 = encode_image(ref_path)

        # 调用 AI 模型进行追色分析
        response = CLIENT.chat.completions.create(
            model="qwen-vl-plus",
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": build_color_match_prompt()
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{target_base64}"}
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{ref_base64}"}
                        }
                    ]
                }
            ]
        )

        ai_msg = response.choices[0].message.content
        params = sanitize_params(parse_json_from_text(ai_msg))

        # 返回目标图预览和追色参数
        return {
            "success": True,
            "params": params,
            "target_preview": f"data:image/jpeg;base64,{encode_image_high_quality(target_path)}",
            "reference_preview": f"data:image/jpeg;base64,{encode_image_high_quality(ref_path)}"
        }

    except Exception as e:
        print(f"Error in color match: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

    finally:
        # 清理所有临时文件
        cleanup_temp_files(temp_paths.values())


# ─────────────────────────────────────────
# Preset Management Endpoints
# ─────────────────────────────────────────

@app.get("/api/presets")
def list_presets():
    """列出所有预设（不含缩略图，节省流量）"""
    return {"success": True, "presets": preset_storage.list_all()}


@app.post("/api/presets")
def save_preset(req: SavePresetRequest):
    """保存新预设 - 自动处理重名和命名规范"""
    if not req.name.strip():
        raise HTTPException(status_code=400, detail="预设名称不能为空")

    # 规范化命名：
    # 1. 根据是否有 match_strategy 判断是追色还是单图调色
    is_color_match = bool(req.match_strategy)
    prefix = "【追色】" if is_color_match else "【AI】"

    # 2. 提取用户输入的名称（去除可能的前缀）
    base_name = req.name.strip()
    for p in ["【追色】", "【AI】"]:
        if base_name.startswith(p):
            base_name = base_name[len(p):].strip()
            break

    # 3. 检查现有预设，自动生成序号
    existing_presets = preset_storage.list_all()
    existing_names = [p["name"] for p in existing_presets]

    # 完整名称
    full_name = f"{prefix}{base_name}"

    # 如果名称已存在，自动添加序号
    final_name = full_name
    counter = 1
    while any(name == final_name for name in existing_names):
        final_name = f"{prefix}{base_name} ({counter})"
        counter += 1

    preset = preset_storage.save({
        "name": final_name,
        "params": req.params,
        "analysis": req.analysis,
        "style_intent": req.style_intent,
        "reference_analysis": req.reference_analysis,
        "match_strategy": req.match_strategy,
        "thumbnail": req.thumbnail,
    })
    # Return without thumbnail to keep response light
    return {"success": True, "preset": {k: v for k, v in preset.items() if k != "thumbnail"}}


@app.get("/api/presets/{preset_id}")
def get_preset(preset_id: str):
    """获取单个预设（含缩略图）"""
    preset = preset_storage.get(preset_id)
    if not preset:
        raise HTTPException(status_code=404, detail="预设不存在")
    return {"success": True, "preset": preset}


@app.put("/api/presets/{preset_id}")
def rename_preset(preset_id: str, req: RenamePresetRequest):
    """重命名预设"""
    if not req.name.strip():
        raise HTTPException(status_code=400, detail="预设名称不能为空")
    preset = preset_storage.rename(preset_id, req.name.strip())
    if not preset:
        raise HTTPException(status_code=404, detail="预设不存在")
    return {"success": True, "preset": {k: v for k, v in preset.items() if k != "thumbnail"}}


@app.delete("/api/presets/{preset_id}")
def delete_preset(preset_id: str):
    """删除预设"""
    found = preset_storage.delete(preset_id)
    if not found:
        raise HTTPException(status_code=404, detail="预设不存在")
    return {"success": True}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
