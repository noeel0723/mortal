import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { AvatarPoint, AvatarTemplate } from '../src/portraits/avatarManifest';
import type { OutfitFitConfig } from '../src/portraits/outfitFitConfig';
import {
  baseToCanvasPoint,
  buildDefaultFrontCollarPolygon,
  buildNecklineShapePreset,
  canvasToBasePoint,
  canvasToBasePolygon,
  clampNeckDepth,
  clampNeckOffset,
  clampNeckTaper,
  clampNeckWidth,
  necklineLimits,
  necklineShapeLabels,
  outfitNecklineStoragePath,
  templateNeckSeamSpecs,
} from '../src/portraits/outfitNecklineConfig';
import type { NecklineMaskShapeId, OutfitNecklineConfig } from '../src/portraits/outfitNecklineConfig';
import type { CanvasEditTool } from './necklineCanvasOverlay';

export type VisualDebugState = {
  showOriginalNeck: boolean;
  showNeckExtension: boolean;
  showNecklineMask: boolean;
  showFrontCollarMask: boolean;
  showRearCollar: boolean;
  showUpperBody: boolean;
  showAnatomyBounds: boolean;
  highlightTransparentGaps: boolean;
};

export function NecklineOcclusionPanel({
  template,
  fit,
  config,
  hasUnsavedChanges,
  hasSavedOverride,
  savedCount,
  hasUpperBody,
  gapPixelCount,
  editTool,
  onChangeEditTool,
  overlayOpacity,
  onChangeOverlayOpacity,
  brushSize,
  onChangeBrushSize,
  selectedNecklinePoint,
  onSelectNecklinePoint,
  selectedFrontPoint,
  onSelectFrontPoint,
  visualDebug,
  onChangeVisualDebug,
  onPreviewConfig,
  onCommitConfig,
  onBeginSlider,
  onEndSlider,
  onSaveNeckline,
  onResetNeckline,
  onUndo,
  onRedo,
  undoCount,
  redoCount,
  onCopyConfig,
  onPasteConfig,
  hasClipboard,
  onExportConfig,
  onImportConfig,
  isSaving,
  feedback,
  defaultShape,
}: {
  template: AvatarTemplate;
  fit: OutfitFitConfig;
  config: OutfitNecklineConfig;
  hasUnsavedChanges: boolean;
  hasSavedOverride: boolean;
  savedCount: number;
  hasUpperBody: boolean;
  gapPixelCount: number | null;
  editTool: CanvasEditTool;
  onChangeEditTool: (tool: CanvasEditTool) => void;
  overlayOpacity: number;
  onChangeOverlayOpacity: (opacity: number) => void;
  brushSize: number;
  onChangeBrushSize: (size: number) => void;
  selectedNecklinePoint: number | null;
  onSelectNecklinePoint: (idx: number | null) => void;
  selectedFrontPoint: number | null;
  onSelectFrontPoint: (idx: number | null) => void;
  visualDebug: VisualDebugState;
  onChangeVisualDebug: (next: VisualDebugState) => void;
  onPreviewConfig: (next: OutfitNecklineConfig) => void;
  onCommitConfig: (next: OutfitNecklineConfig) => void;
  onBeginSlider: () => void;
  onEndSlider: () => void;
  onSaveNeckline: () => void;
  onResetNeckline: () => void;
  onUndo: () => void;
  onRedo: () => void;
  undoCount: number;
  redoCount: number;
  onCopyConfig: () => void;
  onPasteConfig: () => void;
  hasClipboard: boolean;
  onExportConfig: () => void;
  onImportConfig: (event: ChangeEvent<HTMLInputElement>) => void;
  isSaving: boolean;
  feedback: { kind: 'ok' | 'warn' | 'error'; text: string } | null;
  defaultShape: NecklineMaskShapeId;
}) {
  const [sectionOpen, setSectionOpen] = useState(true);
  const [shapePreset, setShapePreset] = useState<NecklineMaskShapeId>(defaultShape);
  const importRef = useRef<HTMLInputElement>(null);

  const spec = templateNeckSeamSpecs[config.templateId];

  const handleToggleNecklineMask = (enabled: boolean) => {
    let nextPoints = config.necklineMaskPoints;
    if (enabled && nextPoints.length < 3) {
      nextPoints = canvasToBasePolygon(buildNecklineShapePreset(shapePreset, template), fit);
    }
    onCommitConfig({ ...config, necklineMaskEnabled: enabled, necklineMaskPoints: nextPoints });
    if (enabled) {
      onChangeVisualDebug({ ...visualDebug, showNecklineMask: true });
    } else if (editTool === 'neckline-polygon') {
      onChangeEditTool('none');
    }
  };

  const handleApplyNecklineShape = (shape: NecklineMaskShapeId) => {
    setShapePreset(shape);
    const pts = canvasToBasePolygon(buildNecklineShapePreset(shape, template), fit);
    onCommitConfig({ ...config, necklineMaskEnabled: true, necklineMaskPoints: pts });
    onSelectNecklinePoint(0);
    onChangeVisualDebug({ ...visualDebug, showNecklineMask: true });
  };

  const handleAddNecklinePoint = () => {
    const pts = config.necklineMaskPoints;
    if (pts.length < 3) {
      handleApplyNecklineShape(shapePreset);
      return;
    }
    const idx = selectedNecklinePoint !== null && selectedNecklinePoint < pts.length ? selectedNecklinePoint : pts.length - 1;
    const nextIdx = (idx + 1) % pts.length;
    const a = pts[idx]!;
    const b = pts[nextIdx]!;
    const mid: AvatarPoint = [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)];
    const inserted = [...pts.slice(0, idx + 1), mid, ...pts.slice(idx + 1)];
    onCommitConfig({ ...config, necklineMaskPoints: inserted });
    onSelectNecklinePoint(idx + 1);
  };

  const handleRemoveNecklinePoint = () => {
    const pts = config.necklineMaskPoints;
    if (pts.length <= 3 || selectedNecklinePoint === null || selectedNecklinePoint >= pts.length) return;
    const next = pts.filter((_, i) => i !== selectedNecklinePoint);
    onCommitConfig({ ...config, necklineMaskPoints: next });
    onSelectNecklinePoint(Math.min(selectedNecklinePoint, next.length - 1));
  };

  const handleEditNecklinePointCoord = (axis: 0 | 1, canvasVal: number) => {
    if (!Number.isFinite(canvasVal) || selectedNecklinePoint === null) return;
    const basePt = config.necklineMaskPoints[selectedNecklinePoint];
    if (!basePt) return;
    const currCanvas = baseToCanvasPoint(basePt, fit);
    const nextCanvas: AvatarPoint = axis === 0
      ? [Math.min(1254, Math.max(0, canvasVal)), currCanvas[1]]
      : [currCanvas[0], Math.min(1254, Math.max(0, canvasVal))];
    const nextBase = canvasToBasePoint(nextCanvas, fit);
    const nextPoints = config.necklineMaskPoints.map((pt, i) => (i === selectedNecklinePoint ? nextBase : pt));
    onCommitConfig({ ...config, necklineMaskPoints: nextPoints });
  };

  const handleToggleFrontCollar = (enabled: boolean) => {
    let nextPoly = config.frontCollarPolygon;
    if (enabled && nextPoly.length < 3 && config.frontCollarStrokes.length === 0) {
      nextPoly = canvasToBasePolygon(buildDefaultFrontCollarPolygon(template), fit);
    }
    onCommitConfig({ ...config, frontCollarMaskEnabled: enabled, frontCollarPolygon: nextPoly });
    if (enabled) {
      onChangeVisualDebug({ ...visualDebug, showFrontCollarMask: true });
    } else if (editTool.startsWith('front-collar')) {
      onChangeEditTool('none');
    }
  };

  const handleAddFrontPoint = () => {
    const pts = config.frontCollarPolygon;
    if (pts.length < 3) {
      const seeded = canvasToBasePolygon(buildDefaultFrontCollarPolygon(template), fit);
      onCommitConfig({ ...config, frontCollarMaskEnabled: true, frontCollarPolygon: seeded });
      onSelectFrontPoint(0);
      return;
    }
    const idx = selectedFrontPoint !== null && selectedFrontPoint < pts.length ? selectedFrontPoint : pts.length - 1;
    const nextIdx = (idx + 1) % pts.length;
    const a = pts[idx]!;
    const b = pts[nextIdx]!;
    const mid: AvatarPoint = [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)];
    const inserted = [...pts.slice(0, idx + 1), mid, ...pts.slice(idx + 1)];
    onCommitConfig({ ...config, frontCollarPolygon: inserted });
    onSelectFrontPoint(idx + 1);
  };

  const handleRemoveFrontPoint = () => {
    const pts = config.frontCollarPolygon;
    if (pts.length <= 3 || selectedFrontPoint === null || selectedFrontPoint >= pts.length) return;
    const next = pts.filter((_, i) => i !== selectedFrontPoint);
    onCommitConfig({ ...config, frontCollarPolygon: next });
    onSelectFrontPoint(Math.min(selectedFrontPoint, next.length - 1));
  };

  const handleEditFrontPointCoord = (axis: 0 | 1, canvasVal: number) => {
    if (!Number.isFinite(canvasVal) || selectedFrontPoint === null) return;
    const basePt = config.frontCollarPolygon[selectedFrontPoint];
    if (!basePt) return;
    const currCanvas = baseToCanvasPoint(basePt, fit);
    const nextCanvas: AvatarPoint = axis === 0
      ? [Math.min(1254, Math.max(0, canvasVal)), currCanvas[1]]
      : [currCanvas[0], Math.min(1254, Math.max(0, canvasVal))];
    const nextBase = canvasToBasePoint(nextCanvas, fit);
    const nextPoints = config.frontCollarPolygon.map((pt, i) => (i === selectedFrontPoint ? nextBase : pt));
    onCommitConfig({ ...config, frontCollarPolygon: nextPoints });
  };

  const selectedNeckCanvas = selectedNecklinePoint !== null && config.necklineMaskPoints[selectedNecklinePoint]
    ? baseToCanvasPoint(config.necklineMaskPoints[selectedNecklinePoint]!, fit)
    : null;
  const selectedFrontCanvas = selectedFrontPoint !== null && config.frontCollarPolygon[selectedFrontPoint]
    ? baseToCanvasPoint(config.frontCollarPolygon[selectedFrontPoint]!, fit)
    : null;

  return (
    <section className="panel fit-group-panel fit-group-panel--neckline">
      <header className="fit-group-header fit-group-header--collapsible" onClick={() => setSectionOpen((o) => !o)}>
        <h2>{sectionOpen ? '▾' : '▸'} Neckline & Occlusion</h2>
        <div className="fit-canvas-badges">
          {hasUnsavedChanges && <span className="review-badge review-badge--unsaved">Unsaved</span>}
          {editTool !== 'none' && <span className="review-badge review-badge--editing">Editing</span>}
          <span className="fit-group-meta">{savedCount} saved</span>
        </div>
      </header>

      {sectionOpen && <div className="fit-group-body neckline-panel-body">
        {/* Sub-group 1: Neck Extension */}
        <details className="neckline-subgroup" open>
          <summary>
            <span>Neck Extension</span>
            <span className="subgroup-status">{config.neckExtensionEnabled ? 'Enabled' : 'Off'}</span>
          </summary>
          <div className="neckline-subgroup-body">
            <div className="lock-aspect-row">
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={config.neckExtensionEnabled}
                  onChange={(e) => onCommitConfig({ ...config, neckExtensionEnabled: e.target.checked })}
                />
                <span>Enable Neck Extension</span>
              </label>
              <button
                type="button"
                className="chip-btn"
                onClick={() => onCommitConfig({
                  ...config,
                  neckOffsetX: 0,
                  neckOffsetY: 0,
                  neckWidth: 1,
                  neckDepth: spec.defaultDepth,
                  neckTaper: spec.defaultTaper,
                })}
              >
                Reset Neck Extension
              </button>
            </div>

            <div className="transform-control-grid">
              <label className="slider-row">
                <span className="slider-label">Neck Offset X</span>
                <input
                  type="range"
                  min={necklineLimits.offsetMin}
                  max={necklineLimits.offsetMax}
                  step={1}
                  disabled={!config.neckExtensionEnabled}
                  value={config.neckOffsetX}
                  onPointerDown={onBeginSlider}
                  onPointerUp={onEndSlider}
                  onKeyDown={onBeginSlider}
                  onKeyUp={onEndSlider}
                  onBlur={onEndSlider}
                  onChange={(e) => onPreviewConfig({ ...config, neckOffsetX: clampNeckOffset(e.target.valueAsNumber) })}
                />
                <input
                  type="number"
                  aria-label="Neck Offset X numeric"
                  disabled={!config.neckExtensionEnabled}
                  min={necklineLimits.offsetMin}
                  max={necklineLimits.offsetMax}
                  step={1}
                  value={config.neckOffsetX}
                  onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) onCommitConfig({ ...config, neckOffsetX: clampNeckOffset(e.target.valueAsNumber) }); }}
                />
              </label>

              <label className="slider-row">
                <span className="slider-label">Neck Offset Y</span>
                <input
                  type="range"
                  min={necklineLimits.offsetMin}
                  max={necklineLimits.offsetMax}
                  step={1}
                  disabled={!config.neckExtensionEnabled}
                  value={config.neckOffsetY}
                  onPointerDown={onBeginSlider}
                  onPointerUp={onEndSlider}
                  onKeyDown={onBeginSlider}
                  onKeyUp={onEndSlider}
                  onBlur={onEndSlider}
                  onChange={(e) => onPreviewConfig({ ...config, neckOffsetY: clampNeckOffset(e.target.valueAsNumber) })}
                />
                <input
                  type="number"
                  aria-label="Neck Offset Y numeric"
                  disabled={!config.neckExtensionEnabled}
                  min={necklineLimits.offsetMin}
                  max={necklineLimits.offsetMax}
                  step={1}
                  value={config.neckOffsetY}
                  onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) onCommitConfig({ ...config, neckOffsetY: clampNeckOffset(e.target.valueAsNumber) }); }}
                />
              </label>

              <label className="slider-row">
                <span className="slider-label">Neck Width</span>
                <input
                  type="range"
                  min={necklineLimits.widthMin}
                  max={necklineLimits.widthMax}
                  step={0.01}
                  disabled={!config.neckExtensionEnabled}
                  value={config.neckWidth}
                  onPointerDown={onBeginSlider}
                  onPointerUp={onEndSlider}
                  onKeyDown={onBeginSlider}
                  onKeyUp={onEndSlider}
                  onBlur={onEndSlider}
                  onChange={(e) => onPreviewConfig({ ...config, neckWidth: clampNeckWidth(e.target.valueAsNumber) })}
                />
                <input
                  type="number"
                  aria-label="Neck Width numeric"
                  disabled={!config.neckExtensionEnabled}
                  min={necklineLimits.widthMin}
                  max={necklineLimits.widthMax}
                  step={0.02}
                  value={config.neckWidth}
                  onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) onCommitConfig({ ...config, neckWidth: clampNeckWidth(e.target.valueAsNumber) }); }}
                />
              </label>

              <label className="slider-row">
                <span className="slider-label">Neck Depth</span>
                <input
                  type="range"
                  min={necklineLimits.depthMin}
                  max={necklineLimits.depthMax}
                  step={1}
                  disabled={!config.neckExtensionEnabled}
                  value={config.neckDepth}
                  onPointerDown={onBeginSlider}
                  onPointerUp={onEndSlider}
                  onKeyDown={onBeginSlider}
                  onKeyUp={onEndSlider}
                  onBlur={onEndSlider}
                  onChange={(e) => onPreviewConfig({ ...config, neckDepth: clampNeckDepth(e.target.valueAsNumber) })}
                />
                <input
                  type="number"
                  aria-label="Neck Depth numeric"
                  disabled={!config.neckExtensionEnabled}
                  min={necklineLimits.depthMin}
                  max={necklineLimits.depthMax}
                  step={2}
                  value={config.neckDepth}
                  onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) onCommitConfig({ ...config, neckDepth: clampNeckDepth(e.target.valueAsNumber) }); }}
                />
              </label>

              <label className="slider-row">
                <span className="slider-label">Neck Taper</span>
                <input
                  type="range"
                  min={necklineLimits.taperMin}
                  max={necklineLimits.taperMax}
                  step={1}
                  disabled={!config.neckExtensionEnabled}
                  value={config.neckTaper}
                  onPointerDown={onBeginSlider}
                  onPointerUp={onEndSlider}
                  onKeyDown={onBeginSlider}
                  onKeyUp={onEndSlider}
                  onBlur={onEndSlider}
                  onChange={(e) => onPreviewConfig({ ...config, neckTaper: clampNeckTaper(e.target.valueAsNumber) })}
                />
                <input
                  type="number"
                  aria-label="Neck Taper numeric"
                  disabled={!config.neckExtensionEnabled}
                  min={necklineLimits.taperMin}
                  max={necklineLimits.taperMax}
                  step={1}
                  value={config.neckTaper}
                  onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) onCommitConfig({ ...config, neckTaper: clampNeckTaper(e.target.valueAsNumber) }); }}
                />
              </label>
            </div>
          </div>
        </details>

        {/* Sub-group 2: Neckline Mask */}
        <details className="neckline-subgroup" open>
          <summary>
            <span>Neckline Mask</span>
            <span className="subgroup-status">
              {config.necklineMaskEnabled ? `${config.necklineMaskPoints.length} pts` : 'Off'}
            </span>
          </summary>
          <div className="neckline-subgroup-body">
            <div className="toggle-chip-grid">
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={config.necklineMaskEnabled}
                  onChange={(e) => handleToggleNecklineMask(e.target.checked)}
                />
                <span>Enable Neckline Mask</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showNecklineMask}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showNecklineMask: e.target.checked })}
                />
                <span>Show Mask Overlay</span>
              </label>
            </div>

            <div className="mask-shape-row">
              <select
                aria-label="Neckline shape starter"
                value={shapePreset}
                onChange={(e) => setShapePreset(e.target.value as NecklineMaskShapeId)}
              >
                {(Object.keys(necklineShapeLabels) as NecklineMaskShapeId[]).map((id) => (
                  <option key={id} value={id}>{necklineShapeLabels[id]}</option>
                ))}
              </select>
              <button type="button" className="chip-btn" onClick={() => handleApplyNecklineShape(shapePreset)}>
                Seed Shape
              </button>
              <button
                type="button"
                className={editTool === 'neckline-polygon' ? 'chip-btn chip-btn--active' : 'chip-btn'}
                onClick={() => {
                  if (!config.necklineMaskEnabled) handleToggleNecklineMask(true);
                  onChangeEditTool(editTool === 'neckline-polygon' ? 'none' : 'neckline-polygon');
                }}
              >
                {editTool === 'neckline-polygon' ? 'Done Editing' : 'Edit Points'}
              </button>
            </div>

            <div className="transform-action-row">
              <button type="button" onClick={handleAddNecklinePoint} disabled={!config.necklineMaskEnabled}>
                + Add Point
              </button>
              <button
                type="button"
                onClick={handleRemoveNecklinePoint}
                disabled={!config.necklineMaskEnabled || config.necklineMaskPoints.length <= 3 || selectedNecklinePoint === null}
              >
                − Remove Point
              </button>
              <button
                type="button"
                onClick={() => {
                  onCommitConfig({ ...config, necklineMaskEnabled: false, necklineMaskPoints: [] });
                  onSelectNecklinePoint(null);
                  if (editTool === 'neckline-polygon') onChangeEditTool('none');
                }}
              >
                Reset Mask
              </button>
            </div>

            {config.necklineMaskPoints.length > 0 && (
              <div className="point-editor-box">
                <div className="point-editor-header">
                  <span>
                    Selected Point:{' '}
                    <strong>{selectedNecklinePoint !== null ? `#${selectedNecklinePoint + 1}` : 'Click a point'}</strong>
                  </span>
                  <span className="fit-group-meta">Click edge / Shift+Click to add</span>
                </div>
                {selectedNeckCanvas && (
                  <div className="pivot-inputs-row">
                    <label>
                      <span>X (px)</span>
                      <input
                        type="number"
                        aria-label="Neckline point X"
                        min={0}
                        max={1254}
                        step={1}
                        value={Math.round(selectedNeckCanvas[0])}
                        onChange={(e) => handleEditNecklinePointCoord(0, e.target.valueAsNumber)}
                      />
                    </label>
                    <label>
                      <span>Y (px)</span>
                      <input
                        type="number"
                        aria-label="Neckline point Y"
                        min={0}
                        max={1254}
                        step={1}
                        value={Math.round(selectedNeckCanvas[1])}
                        onChange={(e) => handleEditNecklinePointCoord(1, e.target.valueAsNumber)}
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            <label className="slider-row">
              <span className="slider-label">Overlay Opacity</span>
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={Math.round(overlayOpacity * 100)}
                onChange={(e) => onChangeOverlayOpacity(e.target.valueAsNumber / 100)}
              />
              <input
                type="number"
                aria-label="Mask Overlay Opacity"
                min={10}
                max={90}
                step={5}
                value={Math.round(overlayOpacity * 100)}
                onChange={(e) => {
                  if (Number.isFinite(e.target.valueAsNumber)) {
                    onChangeOverlayOpacity(Math.min(0.9, Math.max(0.1, e.target.valueAsNumber / 100)));
                  }
                }}
              />
            </label>
          </div>
        </details>

        {/* Sub-group 3: Front Collar Mask */}
        <details className="neckline-subgroup" open>
          <summary>
            <span>Front Collar Mask</span>
            <span className="subgroup-status">
              {config.frontCollarMaskEnabled
                ? `${config.frontCollarPolygon.length} pts · ${config.frontCollarStrokes.length} strokes`
                : 'Off'}
            </span>
          </summary>
          <div className="neckline-subgroup-body">
            <div className="toggle-chip-grid">
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={config.frontCollarMaskEnabled}
                  onChange={(e) => handleToggleFrontCollar(e.target.checked)}
                />
                <span>Enable Front Collar Mask</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showFrontCollarMask}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showFrontCollarMask: e.target.checked })}
                />
                <span>Show Front Collar Mask</span>
              </label>
            </div>

            <div className="front-tool-bar" role="group" aria-label="Front collar mask editing tool">
              <button
                type="button"
                className={editTool === 'front-collar-polygon' ? 'chip-btn chip-btn--active' : 'chip-btn'}
                onClick={() => {
                  if (!config.frontCollarMaskEnabled) handleToggleFrontCollar(true);
                  onChangeEditTool(editTool === 'front-collar-polygon' ? 'none' : 'front-collar-polygon');
                }}
              >
                Edit Polygon
              </button>
              <button
                type="button"
                className={editTool === 'front-collar-brush' ? 'chip-btn chip-btn--active' : 'chip-btn'}
                onClick={() => {
                  if (!config.frontCollarMaskEnabled) handleToggleFrontCollar(true);
                  onChangeEditTool(editTool === 'front-collar-brush' ? 'none' : 'front-collar-brush');
                }}
              >
                Mask Brush
              </button>
              <button
                type="button"
                className={editTool === 'front-collar-erase' ? 'chip-btn chip-btn--active' : 'chip-btn'}
                onClick={() => {
                  if (!config.frontCollarMaskEnabled) handleToggleFrontCollar(true);
                  onChangeEditTool(editTool === 'front-collar-erase' ? 'none' : 'front-collar-erase');
                }}
              >
                Mask Eraser
              </button>
              {editTool !== 'none' && (
                <button type="button" className="chip-btn" onClick={() => onChangeEditTool('none')}>
                  Stop
                </button>
              )}
            </div>

            <label className="slider-row">
              <span className="slider-label">Brush Size (px)</span>
              <input
                type="range"
                min={necklineLimits.brushMin}
                max={necklineLimits.brushMax}
                step={2}
                value={brushSize}
                onChange={(e) => onChangeBrushSize(e.target.valueAsNumber)}
              />
              <input
                type="number"
                aria-label="Brush Size numeric"
                min={necklineLimits.brushMin}
                max={necklineLimits.brushMax}
                step={2}
                value={brushSize}
                onChange={(e) => {
                  if (Number.isFinite(e.target.valueAsNumber)) {
                    onChangeBrushSize(Math.min(necklineLimits.brushMax, Math.max(necklineLimits.brushMin, e.target.valueAsNumber)));
                  }
                }}
              />
            </label>

            <div className="transform-action-row">
              <button type="button" onClick={handleAddFrontPoint} disabled={!config.frontCollarMaskEnabled}>
                + Add Point
              </button>
              <button
                type="button"
                onClick={handleRemoveFrontPoint}
                disabled={!config.frontCollarMaskEnabled || config.frontCollarPolygon.length <= 3 || selectedFrontPoint === null}
              >
                − Remove Point
              </button>
              <button
                type="button"
                onClick={() => {
                  onCommitConfig({ ...config, frontCollarMaskEnabled: false, frontCollarPolygon: [], frontCollarStrokes: [] });
                  onSelectFrontPoint(null);
                  if (editTool.startsWith('front-collar')) onChangeEditTool('none');
                }}
              >
                Reset Front Mask
              </button>
            </div>

            {selectedFrontCanvas && editTool === 'front-collar-polygon' && (
              <div className="point-editor-box">
                <div className="point-editor-header">
                  <span>Front Collar Point <strong>#{selectedFrontPoint! + 1}</strong></span>
                  {config.frontCollarStrokes.length > 0 && (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => onCommitConfig({ ...config, frontCollarStrokes: [] })}
                    >
                      Clear Strokes ({config.frontCollarStrokes.length})
                    </button>
                  )}
                </div>
                <div className="pivot-inputs-row">
                  <label>
                    <span>X (px)</span>
                    <input
                      type="number"
                      aria-label="Front collar point X"
                      min={0}
                      max={1254}
                      step={1}
                      value={Math.round(selectedFrontCanvas[0])}
                      onChange={(e) => handleEditFrontPointCoord(0, e.target.valueAsNumber)}
                    />
                  </label>
                  <label>
                    <span>Y (px)</span>
                    <input
                      type="number"
                      aria-label="Front collar point Y"
                      min={0}
                      max={1254}
                      step={1}
                      value={Math.round(selectedFrontCanvas[1])}
                      onChange={(e) => handleEditFrontPointCoord(1, e.target.valueAsNumber)}
                    />
                  </label>
                </div>
              </div>
            )}

            <p className="fit-storage-caption">
              Front Collar samples original garment pixels only — rear collar &amp; inner clothing label remain behind the neck.
            </p>
          </div>
        </details>

        {/* Sub-group 4: Visual Debugging */}
        <details className="neckline-subgroup" open>
          <summary>
            <span>Visual Debugging</span>
            {visualDebug.highlightTransparentGaps && gapPixelCount !== null && (
              <span className="subgroup-status">{gapPixelCount}px gap</span>
            )}
          </summary>
          <div className="neckline-subgroup-body">
            <div className="toggle-chip-grid">
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showOriginalNeck}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showOriginalNeck: e.target.checked })}
                />
                <span>Show Original Neck</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showNeckExtension}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showNeckExtension: e.target.checked })}
                />
                <span>Show Neck Extension</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showNecklineMask}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showNecklineMask: e.target.checked })}
                />
                <span>Show Neckline Mask</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showFrontCollarMask}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showFrontCollarMask: e.target.checked })}
                />
                <span>Show Front Collar Mask</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showRearCollar}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showRearCollar: e.target.checked })}
                />
                <span>Show Rear Collar</span>
              </label>
              <label className={`compact-check${!hasUpperBody ? ' compact-check--muted' : ''}`}>
                <input
                  type="checkbox"
                  checked={hasUpperBody && visualDebug.showUpperBody}
                  disabled={!hasUpperBody}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showUpperBody: e.target.checked })}
                />
                <span>Show Upper Body{!hasUpperBody ? ' (N/A)' : ''}</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.showAnatomyBounds}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, showAnatomyBounds: e.target.checked })}
                />
                <span>Show Anatomy Bounds</span>
              </label>
              <label className="compact-check">
                <input
                  type="checkbox"
                  checked={visualDebug.highlightTransparentGaps}
                  onChange={(e) => onChangeVisualDebug({ ...visualDebug, highlightTransparentGaps: e.target.checked })}
                />
                <span>Highlight Transparent Gaps</span>
              </label>
            </div>
          </div>
        </details>

        {/* Sub-group 5: Neckline Configuration */}
        <details className="neckline-subgroup" open>
          <summary>
            <span>Neckline Configuration</span>
            <span className="subgroup-status">
              {hasUnsavedChanges ? 'Unsaved' : hasSavedOverride ? 'Saved' : 'Default'}
            </span>
          </summary>
          <div className="neckline-subgroup-body">
            <div className="transform-action-row">
              <button type="button" onClick={onUndo} disabled={undoCount === 0}>
                ↶ Undo{undoCount ? ` (${undoCount})` : ''}
              </button>
              <button type="button" onClick={onRedo} disabled={redoCount === 0}>
                ↷ Redo{redoCount ? ` (${redoCount})` : ''}
              </button>
              <button type="button" onClick={onResetNeckline}>
                Reset Neckline
              </button>
            </div>

            <div className="fit-config-actions">
              <button
                type="button"
                className="primary-fit-btn"
                disabled={isSaving || !hasUnsavedChanges}
                onClick={onSaveNeckline}
              >
                {isSaving ? 'Saving…' : 'Save Neckline'}
              </button>
              <button type="button" onClick={onCopyConfig}>Copy Config</button>
              <button type="button" disabled={!hasClipboard} onClick={onPasteConfig}>Paste Config</button>
              <button type="button" onClick={onExportConfig}>Export JSON</button>
              <button type="button" onClick={() => importRef.current?.click()}>Import JSON</button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={onImportConfig}
              />
            </div>

            {feedback && (
              <p className={`fit-feedback fit-feedback--${feedback.kind}`}>{feedback.text}</p>
            )}
            <p className="fit-storage-caption">
              Saved independently in <code>{outfitNecklineStoragePath}</code> (transform fits in <code>outfitFitOverrides.json</code> are untouched).
            </p>
          </div>
        </details>
      </div>}
    </section>
  );
}
