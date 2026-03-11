import { useState, useEffect, useCallback } from 'react';
import { BookOpen, Star, Trash2, Edit2, Check, X, Download, ChevronRight, Loader2, Sparkles } from 'lucide-react';

const API = 'http://localhost:8000';

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// XMP export helper (mirrors the logic in App.jsx)
function exportPresetToXMP(preset) {
  const crsMap = {
    temperature: 'Temperature', tint: 'Tint', exposure: 'Exposure2012', contrast: 'Contrast2012',
    highlights: 'Highlights2012', shadows: 'Shadows2012', whites: 'Whites2012', blacks: 'Blacks2012',
    texture: 'Texture', clarity: 'Clarity2012', dehaze: 'Dehaze', vibrance: 'Vibrance', saturation: 'Saturation',
    hueRed: 'HueAdjustmentRed', hueOrange: 'HueAdjustmentOrange', hueYellow: 'HueAdjustmentYellow',
    hueGreen: 'HueAdjustmentGreen', hueAqua: 'HueAdjustmentAqua', hueBlue: 'HueAdjustmentBlue',
    huePurple: 'HueAdjustmentPurple', hueMagenta: 'HueAdjustmentMagenta',
    satRed: 'SaturationAdjustmentRed', satOrange: 'SaturationAdjustmentOrange',
    satYellow: 'SaturationAdjustmentYellow', satGreen: 'SaturationAdjustmentGreen',
    satAqua: 'SaturationAdjustmentAqua', satBlue: 'SaturationAdjustmentBlue',
    satPurple: 'SaturationAdjustmentPurple', satMagenta: 'SaturationAdjustmentMagenta',
    lumRed: 'LuminanceAdjustmentRed', lumOrange: 'LuminanceAdjustmentOrange',
    lumYellow: 'LuminanceAdjustmentYellow', lumGreen: 'LuminanceAdjustmentGreen',
    lumAqua: 'LuminanceAdjustmentAqua', lumBlue: 'LuminanceAdjustmentBlue',
    lumPurple: 'LuminanceAdjustmentPurple', lumMagenta: 'LuminanceAdjustmentMagenta',
    calibrateRedHue: 'RedHue', calibrateRedSat: 'RedSaturation',
    calibrateGreenHue: 'GreenHue', calibrateGreenSat: 'GreenSaturation',
    calibrateBlueHue: 'BlueHue', calibrateBlueSat: 'BlueSaturation',
    postCropVignetteAmount: 'PostCropVignetteAmount', grainAmount: 'GrainAmount',
    colorGradingHighlightsHue: 'ColorGradeHighlightHue', colorGradingHighlightsSat: 'ColorGradeHighlightSat',
    colorGradingMidtonesHue: 'ColorGradeMidtoneHue', colorGradingMidtonesSat: 'ColorGradeMidtoneSat',
    colorGradingShadowsHue: 'ColorGradeShadowHue', colorGradingShadowsSat: 'ColorGradeShadowSat',
  };

  const params = preset.params || {};
  let body = '';
  for (const [key, val] of Object.entries(params)) {
    if (crsMap[key] && val !== undefined && val !== null) {
      body += `   <crs:${crsMap[key]}>${val}</crs:${crsMap[key]}>\n`;
    }
  }

  const formatCurve = (name, points) => {
    if (!points || !Array.isArray(points)) return '';
    let s = `   <crs:${name}>\n    <rdf:Seq>\n`;
    points.forEach(p => { if (Array.isArray(p)) s += `     <rdf:li>${p[0]}, ${p[1]}</rdf:li>\n`; });
    return s + `    </rdf:Seq>\n   </crs:${name}>\n`;
  };

  if (params.toneCurveRGB) body += formatCurve('ToneCurvePV2012', params.toneCurveRGB);
  if (params.toneCurveRed) body += formatCurve('ToneCurvePV2012Red', params.toneCurveRed);
  if (params.toneCurveGreen) body += formatCurve('ToneCurvePV2012Green', params.toneCurveGreen);
  if (params.toneCurveBlue) body += formatCurve('ToneCurvePV2012Blue', params.toneCurveBlue);

  const xmp = `<?xml version="1.0" encoding="UTF-8"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"
    crs:PresetType="Normal" crs:Version="16.2" crs:ProcessVersion="15" crs:HasSettings="True">
   <crs:Name><rdf:Alt><rdf:li xml:lang="x-default">${preset.name}</rdf:li></rdf:Alt></crs:Name>
${body}  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>`;

  const blob = new Blob([xmp], { type: 'application/rdf+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${preset.name}.xmp`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function PresetPanel({ onApplyPreset }) {
  const [presets, setPresets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [applyingId, setApplyingId] = useState(null);

  const fetchPresets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/presets`);
      const data = await res.json();
      if (data.success) setPresets(data.presets);
    } catch (e) {
      console.error('Failed to fetch presets', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPresets(); }, [fetchPresets]);

  const handleApply = async (preset) => {
    setApplyingId(preset.id);
    try {
      // Fetch full preset with thumbnail included (not strictly needed for apply
      // but consistent — we apply params directly from the list)
      onApplyPreset(preset.params, {
        analysis: preset.analysis,
        style_intent: preset.style_intent,
        reference_analysis: preset.reference_analysis,
        match_strategy: preset.match_strategy,
      });
    } finally {
      setApplyingId(null);
    }
  };

  const handleRename = async (id) => {
    if (!editName.trim()) return;
    try {
      await fetch(`${API}/api/presets/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName.trim() }),
      });
      setPresets(ps => ps.map(p => p.id === id ? { ...p, name: editName.trim() } : p));
    } finally {
      setEditingId(null);
      setEditName('');
    }
  };

  const handleDelete = async (id) => {
    try {
      await fetch(`${API}/api/presets/${id}`, { method: 'DELETE' });
      setPresets(ps => ps.filter(p => p.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-zinc-600">
        <Loader2 className="w-6 h-6 animate-spin mb-2" />
        <p className="text-sm">加载预设库...</p>
      </div>
    );
  }

  if (presets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-center text-zinc-600 space-y-2 px-4">
        <BookOpen className="w-8 h-8 opacity-40" />
        <p className="text-sm">预设库为空</p>
        <p className="text-xs text-zinc-700">分析照片后点击「保存为预设」，将 AI 调色参数存入预设库</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-zinc-500">{presets.length} 个预设</span>
        <button onClick={fetchPresets} className="text-xs text-zinc-600 hover:text-zinc-300 transition-colors">刷新</button>
      </div>

      {presets.map(preset => (
        <div
          key={preset.id}
          className="group rounded-xl border border-zinc-800 bg-zinc-900/40 hover:border-zinc-700 hover:bg-zinc-900/70 transition-all overflow-hidden"
        >
          {/* Preset header row */}
          <div className="flex items-center gap-2 p-3">
            <Star className="w-3.5 h-3.5 text-amber-400/70 shrink-0" />

            {editingId === preset.id ? (
              <input
                autoFocus
                value={editName}
                onChange={e => setEditName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleRename(preset.id); if (e.key === 'Escape') setEditingId(null); }}
                className="flex-1 bg-zinc-800 border border-indigo-500/50 rounded px-2 py-0.5 text-xs text-zinc-100 outline-none"
              />
            ) : (
              <span
                className="flex-1 text-sm font-medium text-zinc-200 truncate cursor-pointer"
                onDoubleClick={() => { setEditingId(preset.id); setEditName(preset.name); }}
                title="双击重命名"
              >
                {preset.name}
              </span>
            )}

            {/* Action buttons */}
            <div className="flex items-center gap-1 shrink-0">
              {editingId === preset.id ? (
                <>
                  <button onClick={() => handleRename(preset.id)} className="p-1 text-green-400 hover:text-green-300 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setEditingId(null)} className="p-1 text-zinc-500 hover:text-zinc-300 transition-colors"><X className="w-3.5 h-3.5" /></button>
                </>
              ) : deletingId === preset.id ? (
                <>
                  <span className="text-[10px] text-red-400 mr-1">确认删除?</span>
                  <button onClick={() => handleDelete(preset.id)} className="p-1 text-red-400 hover:text-red-300 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setDeletingId(null)} className="p-1 text-zinc-500 hover:text-zinc-300 transition-colors"><X className="w-3.5 h-3.5" /></button>
                </>
              ) : (
                <>
                  <button onClick={() => { setEditingId(preset.id); setEditName(preset.name); }}
                    className="p-1 text-zinc-600 hover:text-zinc-300 opacity-0 group-hover:opacity-100 transition-all" title="重命名">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => exportPresetToXMP(preset)}
                    className="p-1 text-zinc-600 hover:text-indigo-400 opacity-0 group-hover:opacity-100 transition-all" title="导出 XMP">
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setDeletingId(preset.id)}
                    className="p-1 text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all" title="删除">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Apply button + date */}
          {editingId !== preset.id && deletingId !== preset.id && (
            <div className="flex items-center justify-between px-3 pb-3 gap-2">
              <span className="text-[10px] text-zinc-600">{formatDate(preset.createdAt)}</span>
              <button
                onClick={() => handleApply(preset)}
                disabled={applyingId === preset.id}
                className="flex items-center gap-1 px-3 py-1 bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 text-xs font-medium rounded-lg transition-colors border border-indigo-500/30"
              >
                {applyingId === preset.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <ChevronRight className="w-3 h-3" />}
                应用参数
              </button>
            </div>
          )}

          {/* AI insight snippet */}
          {(preset.analysis || preset.reference_analysis) && (
            <div className="px-3 pb-3 border-t border-zinc-800/60 pt-2 mt-1">
              <div className="flex items-start gap-1.5">
                <Sparkles className="w-3 h-3 text-indigo-400/60 shrink-0 mt-0.5" />
                <p className="text-[10px] text-zinc-500 leading-relaxed line-clamp-2">
                  {preset.analysis || preset.reference_analysis}
                </p>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
