import { useState, useRef } from 'react';
import { UploadCloud, Sliders, Image as ImageIcon, Loader2, Sparkles, Download, Copy, Check, Play, RefreshCw, BookOpen, Star, X } from 'lucide-react';
import PresetPanel from './PresetPanel.jsx';

const paramConfig = [
  // 基本调整
  { key: 'temperature', label: '色温', min: 4000, max: 7500, step: 50, category: 'basic' },
  { key: 'tint', label: '色调', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'exposure', label: '曝光度', min: -2.5, max: 2.5, step: 0.1, category: 'basic' },
  { key: 'contrast', label: '对比度', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'highlights', label: '高光', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'shadows', label: '阴影', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'whites', label: '白色色阶', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'blacks', label: '黑色色阶', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'texture', label: '纹理', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'clarity', label: '清晰度', min: -100, max: 100, step: 1, category: 'basic' },
  { key: 'dehaze', label: '去朦胧', min: -80, max: 80, step: 1, category: 'basic' },
  { key: 'vibrance', label: '自然饱和度', min: -80, max: 80, step: 1, category: 'basic' },
  { key: 'saturation', label: '饱和度', min: -80, max: 80, step: 1, category: 'basic' },

  // HSL - 色相
  { key: 'hueRed', label: '红色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },
  { key: 'hueOrange', label: '橙色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },
  { key: 'hueYellow', label: '黄色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },
  { key: 'hueGreen', label: '绿色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },
  { key: 'hueAqua', label: '水蓝色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },
  { key: 'hueBlue', label: '蓝色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },
  { key: 'huePurple', label: '紫色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },
  { key: 'hueMagenta', label: '洋红色相', min: -80, max: 80, step: 1, category: 'hsl-hue' },

  // HSL - 饱和度
  { key: 'satRed', label: '红色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },
  { key: 'satOrange', label: '橙色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },
  { key: 'satYellow', label: '黄色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },
  { key: 'satGreen', label: '绿色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },
  { key: 'satAqua', label: '水蓝色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },
  { key: 'satBlue', label: '蓝色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },
  { key: 'satPurple', label: '紫色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },
  { key: 'satMagenta', label: '洋红色饱和度', min: -100, max: 100, step: 1, category: 'hsl-sat' },

  // HSL - 明亮度
  { key: 'lumRed', label: '红色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },
  { key: 'lumOrange', label: '橙色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },
  { key: 'lumYellow', label: '黄色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },
  { key: 'lumGreen', label: '绿色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },
  { key: 'lumAqua', label: '水蓝色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },
  { key: 'lumBlue', label: '蓝色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },
  { key: 'lumPurple', label: '紫色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },
  { key: 'lumMagenta', label: '洋红色明亮度', min: -100, max: 100, step: 1, category: 'hsl-lum' },

  // 校准
  { key: 'calibrateRedHue', label: '原红色相', min: -80, max: 80, step: 1, category: 'calibration' },
  { key: 'calibrateRedSat', label: '原红饱和度', min: -80, max: 80, step: 1, category: 'calibration' },
  { key: 'calibrateGreenHue', label: '原绿色相', min: -80, max: 80, step: 1, category: 'calibration' },
  { key: 'calibrateGreenSat', label: '原绿饱和度', min: -80, max: 80, step: 1, category: 'calibration' },
  { key: 'calibrateBlueHue', label: '原蓝色相', min: -80, max: 80, step: 1, category: 'calibration' },
  { key: 'calibrateBlueSat', label: '原蓝饱和度', min: -80, max: 80, step: 1, category: 'calibration' },

  // 效果
  { key: 'postCropVignetteAmount', label: '暗角数量', min: -40, max: 40, step: 1, category: 'effects' },
  { key: 'grainAmount', label: '颗粒数量', min: 0, max: 80, step: 1, category: 'effects' },
];

const colorGradingConfig = [
  { key: 'colorGradingHighlightsHue', label: '高光色相', hue: true },
  { key: 'colorGradingHighlightsSat', label: '高光饱和度', min: 0, max: 60 },
  { key: 'colorGradingMidtonesHue', label: '中间调色相', hue: true },
  { key: 'colorGradingMidtonesSat', label: '中间调饱和度', min: 0, max: 60 },
  { key: 'colorGradingShadowsHue', label: '阴影色相', hue: true },
  { key: 'colorGradingShadowsSat', label: '阴影饱和度', min: 0, max: 60 },
];

// 分类配置
const categoryConfig = [
  { key: 'basic', label: '基本调整' },
  { key: 'hsl-hue', label: 'HSL - 色相' },
  { key: 'hsl-sat', label: 'HSL - 饱和度' },
  { key: 'hsl-lum', label: 'HSL - 明亮度' },
  { key: 'calibration', label: '校准 (Calibration)' },
  { key: 'effects', label: '效果' },
];

function App() {
  const [mode, setMode] = useState('single'); // 'single' | 'color-match'
  const [sidebarView, setSidebarView] = useState('params'); // 'params' | 'presets'
  const [image, setImage] = useState(null);
  const [targetFile, setTargetFile] = useState(null);
  const [referenceImage, setReferenceImage] = useState(null);
  const [referenceFile, setReferenceFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [aiInsight, setAiInsight] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [referenceDragActive, setReferenceDragActive] = useState(false);
  const [error, setError] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({ basic: true });
  const [copied, setCopied] = useState(false);
  // Save modal state
  const [saveModal, setSaveModal] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);
  const referenceInputRef = useRef(null);

  // 刷新预设列表（用于保存后更新）
  const refreshPresetList = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/presets');
      const data = await res.json();
      if (data.success) {
        // 预设列表已更新
        console.log('Preset list refreshed:', data.presets?.length || 0);
      }
    } catch (e) {
      console.error('Failed to fetch preset list', e);
    }
  };

  const toggleCategory = (category) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleReferenceDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setReferenceDragActive(true);
    } else if (e.type === "dragleave") {
      setReferenceDragActive(false);
    }
  };

  const flattenParams = (params) => {
    let flat = {};
    const recurse = (obj) => {
      if (!obj) return;
      for (const [key, value] of Object.entries(obj)) {
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          recurse(value);
        } else {
          flat[key] = value;
        }
      }
    };
    recurse(params);
    return flat;
  };

  const exportToXMP = () => {
    if (!results) return;

    // 生成规范的预设名称
    const prefix = mode === 'color-match' ? '【追色】' : '【AI】';
    const baseName = saveName.trim() || 'AI 专属调色';
    const presetName = `${prefix}${baseName}`;

    // 添加时间戳确保文件名唯一
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const fileName = `${presetName}_${timestamp}.xmp`;

    let xmpContent = `<?xml version="1.0" encoding="UTF-8"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 7.0-c000 1.000000, 0000/00/00-00:00:00        ">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"
    crs:PresetType="Normal"
    crs:Cluster=""
    crs:UUID="E0A89AF5CEEA40C99E0F2BFA6F7E50ED"
    crs:SupportsAmount="False"
    crs:SupportsColor="True"
    crs:SupportsMonochrome="True"
    crs:SupportsHighDynamicRange="True"
    crs:SupportsNormalDynamicRange="True"
    crs:SupportsSceneReferred="True"
    crs:SupportsOutputReferred="True"
    crs:CameraModelRestriction=""
    crs:Copyright=""
    crs:ContactInfo=""
    crs:Version="16.2"
    crs:ProcessVersion="15"
    crs:HasSettings="True">
   <crs:Name>
    <rdf:Alt>
     <rdf:li xml:lang="x-default">${presetName}</rdf:li>
    </rdf:Alt>
   </crs:Name>
   <crs:ShortName>
    <rdf:Alt>
     <rdf:li xml:lang="x-default">${presetName}</rdf:li>
    </rdf:Alt>
   </crs:ShortName>
   <crs:SortName>
    <rdf:Alt>
     <rdf:li xml:lang="x-default">${presetName}</rdf:li>
    </rdf:Alt>
   </crs:SortName>
   <crs:Group>
    <rdf:Alt>
     <rdf:li xml:lang="x-default">AI Presets</rdf:li>
    </rdf:Alt>
   </crs:Group>
`;

    // Map our results to CRS tags
    const crsMap = {
      temperature: 'Temperature', tint: 'Tint', exposure: 'Exposure2012', contrast: 'Contrast2012',
      highlights: 'Highlights2012', shadows: 'Shadows2012', whites: 'Whites2012', blacks: 'Blacks2012',
      texture: 'Texture', clarity: 'Clarity2012', dehaze: 'Dehaze', vibrance: 'Vibrance', saturation: 'Saturation',
      
      hueRed: 'HueAdjustmentRed', hueOrange: 'HueAdjustmentOrange', hueYellow: 'HueAdjustmentYellow', hueGreen: 'HueAdjustmentGreen',
      hueAqua: 'HueAdjustmentAqua', hueBlue: 'HueAdjustmentBlue', huePurple: 'HueAdjustmentPurple', hueMagenta: 'HueAdjustmentMagenta',
      
      satRed: 'SaturationAdjustmentRed', satOrange: 'SaturationAdjustmentOrange', satYellow: 'SaturationAdjustmentYellow', satGreen: 'SaturationAdjustmentGreen',
      satAqua: 'SaturationAdjustmentAqua', satBlue: 'SaturationAdjustmentBlue', satPurple: 'SaturationAdjustmentPurple', satMagenta: 'SaturationAdjustmentMagenta',
      
      lumRed: 'LuminanceAdjustmentRed', lumOrange: 'LuminanceAdjustmentOrange', lumYellow: 'LuminanceAdjustmentYellow', lumGreen: 'LuminanceAdjustmentGreen',
      lumAqua: 'LuminanceAdjustmentAqua', lumBlue: 'LuminanceAdjustmentBlue', lumPurple: 'LuminanceAdjustmentPurple', lumMagenta: 'LuminanceAdjustmentMagenta',

      calibrateRedHue: 'RedHue', calibrateRedSat: 'RedSaturation', calibrateGreenHue: 'GreenHue', calibrateGreenSat: 'GreenSaturation',
      calibrateBlueHue: 'BlueHue', calibrateBlueSat: 'BlueSaturation',
      
      postCropVignetteAmount: 'PostCropVignetteAmount', grainAmount: 'GrainAmount',

      colorGradingHighlightsHue: 'ColorGradeHighlightHue',
      colorGradingHighlightsSat: 'ColorGradeHighlightSat',
      colorGradingMidtonesHue: 'ColorGradeMidtoneHue',
      colorGradingMidtonesSat: 'ColorGradeMidtoneSat',
      colorGradingShadowsHue: 'ColorGradeShadowHue',
      colorGradingShadowsSat: 'ColorGradeShadowSat'
    };

    for (const [key, val] of Object.entries(results)) {
      if (crsMap[key] && val !== undefined && val !== null) {
        xmpContent += `   <crs:${crsMap[key]}>${val}</crs:${crsMap[key]}>\n`;
      }
    }

    // Helper to format curve points
    const formatCurve = (curveName, points) => {
      if (!points || !Array.isArray(points) || points.length === 0) return '';
      let str = `   <crs:${curveName}>\n    <rdf:Seq>\n`;
      points.forEach(point => {
        if (Array.isArray(point) && point.length === 2) {
          str += `     <rdf:li>${point[0]}, ${point[1]}</rdf:li>\n`;
        }
      });
      str += `    </rdf:Seq>\n   </crs:${curveName}>\n`;
      return str;
    };

    if (results.toneCurveRGB) xmpContent += formatCurve('ToneCurvePV2012', results.toneCurveRGB);
    if (results.toneCurveRed) xmpContent += formatCurve('ToneCurvePV2012Red', results.toneCurveRed);
    if (results.toneCurveGreen) xmpContent += formatCurve('ToneCurvePV2012Green', results.toneCurveGreen);
    if (results.toneCurveBlue) xmpContent += formatCurve('ToneCurvePV2012Blue', results.toneCurveBlue);

    xmpContent += `  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>`;

    const blob = new Blob([xmpContent], { type: 'application/rdf+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = () => {
    if (!results) return;
    const { analysis, style_intent, reference_analysis, match_strategy, reasoning, ...paramsOnly } = results;
    navigator.clipboard.writeText(JSON.stringify(paramsOnly, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSavePreset = async () => {
    if (!saveName.trim() || !results) return;
    setSaving(true);
    try {
      // 根据当前模式自动添加前缀
      const prefix = mode === 'color-match' ? '【追色】' : '【AI】';
      const finalName = saveName.trim().startsWith('【') ? saveName.trim() : `${prefix}${saveName.trim()}`;

      await fetch('http://localhost:8000/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: finalName,
          params: results,
          thumbnail: image || null,
          ...(aiInsight || {}),
        }),
      });
      // 保存成功后刷新预设列表
      await refreshPresetList();
      setSaveModal(false);
      setSaveName('');
      setSidebarView('presets'); // switch to preset tab after saving
    } catch (e) {
      console.error('Failed to save preset', e);
    } finally {
      setSaving(false);
    }
  };

  const handleApplyPreset = (params, insight) => {
    setResults(params);
    setAiInsight(insight || null);
    setSidebarView('params');
  };

  const processFile = async (file) => {
    if (!file) return;

    setTargetFile(file);
    const objectUrl = URL.createObjectURL(file);
    setImage(objectUrl);
    setLoading(true);
    setError('');
    setResults(null);
    setAiInsight(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('http://localhost:8000/api/process-image', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Failed to process image');
      }

      const data = await response.json();
      if (data.success) {
        const params = data.params || {};
        // Extract text reasoning fields before flattening numerical params
        const { analysis, style_intent, reasoning, ...numericalParams } = params;
        setAiInsight({ analysis, style_intent });
        setResults(flattenParams(numericalParams));
        if (data.preview_image) {
          setImage(data.preview_image);
        }
      } else {
        throw new Error(data.message || 'Error occurred');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleProcessColorMatch = async () => {
    if (!targetFile || !referenceFile) {
      setError('请先上传目标图和参考图');
      return;
    }

    setLoading(true);
    setError('');
    setResults(null);
    setAiInsight(null);

    const formData = new FormData();
    formData.append('targetFile', targetFile);
    formData.append('referenceFile', referenceFile);

    try {
      const response = await fetch('http://localhost:8000/api/color-match', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Failed to process color match');
      }

      const data = await response.json();
      if (data.success) {
        const params = data.params || {};
        // Extract text reasoning fields
        const { reference_analysis, match_strategy, reasoning, ...numericalParams } = params;
        setAiInsight({ reference_analysis, match_strategy });
        setResults(flattenParams(numericalParams));
        if (data.target_preview) setImage(data.target_preview);
        if (data.reference_preview) setReferenceImage(data.reference_preview);
      } else {
        throw new Error(data.message || 'Error occurred');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setTargetFile(file);
      setImage(URL.createObjectURL(file));
      if (mode === 'single') {
        processFile(file);
      } else {
        setError('已选择目标图，请继续上传或更改参考图，然后点击开始分析');
      }
    }
  };

  const handleReferenceDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setReferenceDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const refFile = e.dataTransfer.files[0];
      setReferenceFile(refFile);
      const refUrl = URL.createObjectURL(refFile);
      setReferenceImage(refUrl);
      if (mode === 'color-match') {
         setError('已选择参考图，请继续上传或更改目标图，然后点击开始分析');
      }
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setTargetFile(file);
      setImage(URL.createObjectURL(file));
      if (mode === 'single') {
        processFile(file);
      } else {
         setError('已更换目标图');
      }
    }
  };

  const handleReferenceChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      const refFile = e.target.files[0];
      setReferenceFile(refFile);
      const refUrl = URL.createObjectURL(refFile);
      setReferenceImage(refUrl);
    }
  };

  const handleClear = () => {
    setImage(null);
    setReferenceImage(null);
    setReferenceFile(null);
    setResults(null);
    setAiInsight(null);
    setError('');
  };

  return (
    <div className="flex h-screen w-full bg-zinc-950 text-zinc-300 overflow-hidden font-sans">

      {/* Main Image Area */}
      <main className="flex-1 flex flex-col relative h-full">
        <header className="h-14 border-b border-zinc-900 flex items-center px-6 bg-zinc-950/80 backdrop-blur-sm z-10 absolute top-0 w-full">
          <Sparkles className="w-5 h-5 text-indigo-400 mr-2" />
          <h1 className="text-sm font-medium tracking-wide text-zinc-100">AI 专属调色师工作台</h1>

          {/* Mode Switcher */}
          <div className="absolute left-1/2 -translate-x-1/2 flex gap-2">
            <button
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                mode === 'single'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
              }`}
              onClick={() => {
                setMode('single');
                handleClear();
              }}
            >
              单图调色
            </button>
            <button
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                mode === 'color-match'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
              }`}
              onClick={() => {
                setMode('color-match');
                handleClear();
              }}
            >
              AI 追色
            </button>
          </div>
        </header>

        <div className="flex-1 p-6 pt-20 flex items-center justify-center bg-zinc-950/50 relative overflow-hidden">
          {image ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
              {mode === 'color-match' ? (
                // Color match preview
                <div className="flex flex-col w-full h-full max-w-6xl">
                  <div className="flex-1 grid grid-cols-2 gap-6 min-h-0 relative">
                    {/* Target Image Column */}
                    <div className="relative flex flex-col h-full bg-zinc-900/40 rounded-xl p-4 border border-zinc-800/50">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-medium text-zinc-300">目标图 (需要被调色的原图)</p>
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs rounded-lg transition-colors border border-zinc-700"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> 更换
                        </button>
                      </div>
                      <div className="flex-1 min-h-0 relative flex items-center justify-center">
                        <img src={image} className="max-w-full max-h-full object-contain rounded-lg shadow-xl" alt="Target" />
                      </div>
                    </div>

                    {/* Reference Image Column */}
                    <div className="relative flex flex-col h-full bg-zinc-900/40 rounded-xl p-4 border border-zinc-800/50">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-medium text-pink-300/80">参考图 (期望达到的风格)</p>
                        <button 
                          onClick={() => referenceInputRef.current?.click()}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs rounded-lg transition-colors border border-zinc-700"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> 更换
                        </button>
                      </div>
                      <div className="flex-1 min-h-0 relative flex items-center justify-center border-2 border-dashed border-zinc-800 rounded-lg hover:border-pink-500/50 hover:bg-zinc-900/50 transition-colors"
                           onDragEnter={handleReferenceDrag} onDragLeave={handleReferenceDrag} onDragOver={handleReferenceDrag} onDrop={handleReferenceDrop}
                           onClick={() => !referenceImage && referenceInputRef.current?.click()}>
                        {referenceImage ? (
                          <img src={referenceImage} className="max-w-full max-h-full object-contain rounded-lg shadow-xl" alt="Reference" />
                        ) : (
                          <div className="text-center text-zinc-500 flex flex-col items-center">
                            <UploadCloud className="w-8 h-8 mb-2 opacity-50" />
                            <p className="text-sm">点击或拖拽上传参考图</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* AI Analysis Trigger Bar */}
                  <div className="mt-6 flex justify-center pb-4">
                    <button
                      onClick={handleProcessColorMatch}
                      disabled={!targetFile || !referenceFile || loading}
                      className="group flex items-center gap-2 px-8 py-3.5 bg-indigo-500 hover:bg-indigo-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-medium rounded-xl transition-all shadow-lg shadow-indigo-500/20 disabled:shadow-none"
                    >
                      {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
                      开始 AI 追色分析
                    </button>
                    <input ref={fileInputRef} type="file" className="hidden" accept="image/*,.arw,.cr2,.nef,.dng" onChange={handleChange} />
                    <input ref={referenceInputRef} type="file" className="hidden" accept="image/*,.arw,.cr2,.nef,.dng" onChange={handleReferenceChange} />
                  </div>
                </div>
              ) : (
                // Single image mode
                <div className="relative w-full h-full flex flex-col max-w-5xl">
                  <div className="flex justify-end mb-4">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 text-sm font-medium rounded-lg transition-colors border border-zinc-700/50 shadow-sm"
                    >
                      <RefreshCw className="w-4 h-4" /> 重新上传照片
                    </button>
                  </div>
                  <div className="flex-1 relative flex items-center justify-center bg-zinc-900/30 rounded-2xl border border-zinc-800/50 p-6 overflow-hidden">
                    <img src={image} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl transition-all duration-500" alt="Preview" />
                  </div>
                  <input ref={fileInputRef} type="file" className="hidden" accept="image/*,.arw,.cr2,.nef,.dng" onChange={handleChange} />
                </div>
              )}
            </div>
          ) : (
            // Upload area
            mode === 'color-match' ? (
              // Color match mode: two upload areas
              <div className="grid grid-cols-2 gap-6 w-full max-w-3xl">
                {/* Target image upload */}
                <div
                  className={`aspect-square border-2 border-dashed rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                    dragActive ? 'border-indigo-500 bg-indigo-500/10 scale-[1.02]' : 'border-zinc-800 hover:border-indigo-500 hover:bg-zinc-900/30'
                  }`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="text-center p-6">
                    <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center mx-auto mb-3">
                      <UploadCloud className={`w-8 h-8 ${dragActive ? 'text-indigo-400' : 'text-zinc-400'}`} />
                    </div>
                    <p className="text-zinc-200 font-medium mb-1">目标照片</p>
                    <p className="text-zinc-500 text-sm">需要被调色的原图</p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept="image/*,.arw,.cr2,.nef,.dng"
                    onChange={handleChange}
                  />
                </div>

                {/* Reference image upload */}
                <div
                  className={`aspect-square border-2 border-dashed rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                    referenceDragActive ? 'border-pink-500 bg-pink-500/10 scale-[1.02]' : 'border-zinc-800 hover:border-pink-500 hover:bg-zinc-900/30'
                  }`}
                  onDragEnter={handleReferenceDrag}
                  onDragLeave={handleReferenceDrag}
                  onDragOver={handleReferenceDrag}
                  onDrop={handleReferenceDrop}
                  onClick={() => referenceInputRef.current?.click()}
                >
                  <div className="text-center p-6">
                    <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center mx-auto mb-3">
                      <UploadCloud className={`w-8 h-8 ${referenceDragActive ? 'text-pink-400' : 'text-zinc-400'}`} />
                    </div>
                    <p className="text-zinc-200 font-medium mb-1">参考照片</p>
                    <p className="text-zinc-500 text-sm">期望达到的风格</p>
                  </div>
                  <input
                    ref={referenceInputRef}
                    type="file"
                    className="hidden"
                    accept="image/*,.arw,.cr2,.nef,.dng"
                    onChange={handleReferenceChange}
                  />
                </div>
              </div>
            ) : (
              // Single image mode upload area
              <div
                className={`w-full max-w-2xl aspect-video border-2 border-dashed rounded-xl flex flex-col items-center justify-center transition-all duration-300 ${dragActive ? 'border-indigo-500 bg-indigo-500/10 scale-[1.02]' : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/30'}`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud className={`w-12 h-12 mb-4 transition-colors ${dragActive ? 'text-indigo-400' : 'text-zinc-600'}`} />
                <p className="text-lg font-medium text-zinc-200 mb-1">将照片拖拽到此处上传</p>
                <p className="text-sm text-zinc-500">支持读取原生 RAW 格式 (.ARW, .CR2, .NEF) 以及常规图片</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/*,.arw,.cr2,.nef,.dng"
                  onChange={handleChange}
                />
              </div>
            )
          )}

          {loading && (
            <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm flex flex-col items-center justify-center z-20">
              <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-4" />
              <p className="text-zinc-300 font-medium animate-pulse">
                {mode === 'color-match'
                  ? '上传中并交由 AI 分析参考图风格，可能需要10-20秒...'
                  : '正在上传并由 AI 分析光影色彩，可能需要10-20秒...'}
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Right Sidebar - Controls */}
      <aside className="w-80 border-l border-zinc-900 bg-zinc-950/90 flex flex-col h-full shrink-0 overflow-y-auto shadow-2xl z-20">
        <div className="p-5 border-b border-zinc-900 flex items-center justify-between sticky top-0 bg-zinc-950/90 backdrop-blur-md z-10">
          {/* Sidebar tab switcher */}
          <div className="flex gap-1">
            <button
              onClick={() => setSidebarView('params')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                sidebarView === 'params' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              参数面板
            </button>
            <button
              onClick={() => setSidebarView('presets')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                sidebarView === 'presets' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              预设库
            </button>
          </div>
        </div>

        <div className="p-5 space-y-6">
          {sidebarView === 'presets' && (
            <PresetPanel onApplyPreset={handleApplyPreset} />
          )}
          {sidebarView === 'params' && error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-md text-sm">
              {error}
            </div>
          )}

          {!results && !loading && (
            <div className="flex flex-col items-center justify-center h-48 text-center text-zinc-600 space-y-3">
              <ImageIcon className="w-8 h-8 opacity-50" />
              <p className="text-sm">
                {mode === 'color-match'
                  ? '上传目标图和参考图\n查看 AI 追色参数'
                  : '上传一张照片查看\nAI 专属调色参数'}
              </p>
            </div>
          )}

          {results && (
            <div className="space-y-6 animate-in fade-in duration-700 slide-in-from-right-4">

              {/* AI Insight Panel */}
              {aiInsight && (
                <div className="rounded-xl border border-indigo-500/20 overflow-hidden">
                  <div className="bg-indigo-500/10 px-3 py-2 flex items-center gap-2 border-b border-indigo-500/15">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">AI 调色师的分析</span>
                  </div>
                  <div className="divide-y divide-indigo-500/10">
                    {/* Single mode: analysis + style_intent */}
                    {aiInsight.analysis && (
                      <div className="p-3">
                        <p className="text-[10px] font-semibold text-indigo-400/70 uppercase tracking-wider mb-1">📸 画面诊断</p>
                        <p className="text-xs text-zinc-300 leading-relaxed">{aiInsight.analysis}</p>
                      </div>
                    )}
                    {aiInsight.style_intent && (
                      <div className="p-3">
                        <p className="text-[10px] font-semibold text-indigo-400/70 uppercase tracking-wider mb-1">🎨 调色意图</p>
                        <p className="text-xs text-zinc-300 leading-relaxed">{aiInsight.style_intent}</p>
                      </div>
                    )}
                    {/* Color-match mode: reference_analysis + match_strategy */}
                    {aiInsight.reference_analysis && (
                      <div className="p-3">
                        <p className="text-[10px] font-semibold text-pink-400/70 uppercase tracking-wider mb-1">🔍 参考图配方</p>
                        <p className="text-xs text-zinc-300 leading-relaxed">{aiInsight.reference_analysis}</p>
                      </div>
                    )}
                    {aiInsight.match_strategy && (
                      <div className="p-3">
                        <p className="text-[10px] font-semibold text-pink-400/70 uppercase tracking-wider mb-1">⚡ 追色策略</p>
                        <p className="text-xs text-zinc-300 leading-relaxed">{aiInsight.match_strategy}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}



              {/* Render parameter groups */}
              {categoryConfig.map(({ key: category, label }) => {
                const categoryParams = paramConfig.filter(p => p.category === category);
                const hasValues = categoryParams.some(p => results[p.key] !== undefined && results[p.key] !== null);

                // 基本分类始终显示；HSL、Calibration 和 Effects 在有值或 AI 已输出参数时也显示
                const shouldShow = category === 'basic' || hasValues;
                if (!shouldShow) return null;

                const isExpanded = expandedCategories[category] ?? (category === 'basic');

                return (
                  <div key={category} className="border border-zinc-800 rounded-lg overflow-hidden">
                    <button
                      onClick={() => toggleCategory(category)}
                      className="w-full px-4 py-3 bg-zinc-900/50 flex items-center justify-between hover:bg-zinc-900 transition-colors"
                    >
                      <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{label}</span>
                      <span className={`text-zinc-500 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>▼</span>
                    </button>
                    {isExpanded && (
                      <div className="p-4 space-y-4 bg-zinc-900/20">
                        {categoryParams.map(({ key, label: paramLabel, min, max, step }) => {
                          const val = results[key];
                          // 如果参数有值则显示，无值则不显示
                          if (val === undefined || val === null) return null;

                          const percentage = ((val - min) / (max - min)) * 100;

                          return (
                            <div key={key} className="group cursor-default">
                              <div className="flex justify-between items-center mb-1.5">
                                <label className="text-xs font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors">{paramLabel}</label>
                                <span className="text-xs text-zinc-300 font-mono bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">{val}</span>
                              </div>

                              <div className="relative h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                                <div
                                  className="absolute h-full bg-zinc-400 group-hover:bg-indigo-400 transition-all duration-500 ease-out"
                                  style={{
                                    width: `${percentage}%`,
                                    ...(min < 0 && max > 0 ? {
                                      left: val < 0 ? `${percentage}%` : '50%',
                                      width: val < 0 ? `${50 - percentage}%` : `${percentage - 50}%`
                                    } : {})
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Color Grading section */}
              {colorGradingConfig.some(p => results[p.key]) && (
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                  <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">色彩分级</h3>
                  {colorGradingConfig.map(({ key, label, hue, min = 0, max = 360 }) => {
                    const val = results[key];
                    if (!val && val !== 0) return null;

                    const percentage = hue ? (val / max) * 100 : ((val - min) / (max - min)) * 100;

                    return (
                      <div key={key} className="group cursor-default">
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="text-xs font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors">{label}</label>
                          <span className="text-xs text-zinc-300 font-mono bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">{val}</span>
                        </div>

                        {hue ? (
                          <div className="relative h-1.5 w-full bg-gradient-to-r from-red-500 via-green-500 to-blue-500 rounded-full overflow-hidden">
                            <div
                              className="absolute h-full w-1 bg-white/80 shadow"
                              style={{ left: `${percentage}%` }}
                            />
                          </div>
                        ) : (
                          <div className="relative h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              className="absolute h-full bg-zinc-400 group-hover:bg-indigo-400 transition-all duration-500 ease-out"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Save as Preset + export/copy buttons */}
              <div className="flex flex-col gap-2">
                <button
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-sm font-semibold rounded-md transition-colors border border-amber-500/30"
                  onClick={() => { setSaveName(''); setSaveModal(true); }}
                >
                  <Star className="w-4 h-4" />
                  保存为预设
                </button>
                <div className="flex gap-2">
                  <button
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-semibold rounded-md transition-colors border border-zinc-700"
                    onClick={copyToClipboard}
                  >
                    {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    {copied ? '已复制' : '复制参数'}
                  </button>
                  <button
                    className="flex-[2] flex items-center justify-center gap-2 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold rounded-md transition-colors shadow-lg shadow-indigo-500/20"
                    onClick={exportToXMP}
                  >
                    <Download className="w-4 h-4" />
                    导出 XMP
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Save Preset Modal */}
      {saveModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setSaveModal(false)}>
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 w-96 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400" /> 保存为预设
              </h3>
              <button onClick={() => setSaveModal(false)} className="text-zinc-500 hover:text-zinc-300"><X className="w-4 h-4" /></button>
            </div>

            {/* 命名规则提示 */}
            <div className="mb-3 p-2.5 bg-zinc-800/50 rounded-lg border border-zinc-700/50">
              <p className="text-[10px] text-zinc-400 leading-relaxed">
                <span className="font-semibold text-indigo-400">命名规则：</span>
                <span className="text-indigo-300/80">{mode === 'color-match' ? '【追色】' : '【AI】'}</span> + 描述名称
              </p>
              <p className="text-[10px] text-zinc-500 mt-1">
                重名时自动添加序号，如「清新日系 (1)」
              </p>
            </div>

            <input
              autoFocus
              type="text"
              placeholder="如：清新日系、胶片复古、赛博朋克..."
              value={saveName}
              onChange={e => setSaveName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSavePreset(); if (e.key === 'Escape') setSaveModal(false); }}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500 transition-colors"
            />
            <div className="flex gap-2 mt-4">
              <button onClick={() => setSaveModal(false)} className="flex-1 py-2 text-sm text-zinc-400 hover:text-zinc-200 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors">取消</button>
              <button
                onClick={handleSavePreset}
                disabled={!saveName.trim() || saving}
                className="flex-[2] py-2 text-sm font-semibold text-white bg-indigo-500 hover:bg-indigo-600 disabled:bg-zinc-700 disabled:text-zinc-500 rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Star className="w-4 h-4" />}
                {saving ? '保存中...' : '确认保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
