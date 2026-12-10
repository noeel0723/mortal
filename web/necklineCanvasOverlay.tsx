import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { AvatarPoint } from '../src/portraits/avatarManifest';
import { roundFitValue } from '../src/portraits/outfitFitConfig';
import type { OutfitFitConfig } from '../src/portraits/outfitFitConfig';
import { baseToCanvasPoint, canvasToBasePoint } from '../src/portraits/outfitNecklineConfig';
import type { FrontCollarBrushStroke } from '../src/portraits/outfitNecklineConfig';

export type CanvasEditTool =
  | 'none'
  | 'neckline-polygon'
  | 'front-collar-polygon'
  | 'front-collar-brush'
  | 'front-collar-erase';

const CANVAS = 1254;

function pointerToCanvas(event: ReactPointerEvent<SVGSVGElement>, svg: SVGSVGElement): AvatarPoint {
  const rect = svg.getBoundingClientRect();
  const x = Math.min(CANVAS, Math.max(0, ((event.clientX - rect.left) / rect.width) * CANVAS));
  const y = Math.min(CANVAS, Math.max(0, ((event.clientY - rect.top) / rect.height) * CANVAS));
  return [roundFitValue(x, 1), roundFitValue(y, 1)];
}

function distSq(a: AvatarPoint, b: AvatarPoint): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

function pointToSegmentDistSq(p: AvatarPoint, a: AvatarPoint, b: AvatarPoint): number {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return distSq(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / lenSq));
  return distSq(p, [a[0] + abx * t, a[1] + aby * t]);
}

export function NecklineCanvasOverlay({
  editTool,
  fit,
  necklineMaskVisible,
  necklinePointsBase,
  selectedNecklinePoint,
  onSelectNecklinePoint,
  onPreviewNecklinePoints,
  onCommitNecklinePoints,
  frontCollarVisible,
  frontCollarPolygonBase,
  selectedFrontPoint,
  onSelectFrontPoint,
  onPreviewFrontPolygon,
  onCommitFrontPolygon,
  frontCollarOverlayUrl,
  brushSize,
  onBeginStroke,
  onAppendStroke,
  onEndStroke,
  overlayOpacity,
}: {
  editTool: CanvasEditTool;
  fit: OutfitFitConfig;
  necklineMaskVisible: boolean;
  necklinePointsBase: readonly AvatarPoint[];
  selectedNecklinePoint: number | null;
  onSelectNecklinePoint: (index: number | null) => void;
  onPreviewNecklinePoints: (nextBase: readonly AvatarPoint[]) => void;
  onCommitNecklinePoints: (nextBase: readonly AvatarPoint[], snapshotBefore: readonly AvatarPoint[]) => void;
  frontCollarVisible: boolean;
  frontCollarPolygonBase: readonly AvatarPoint[];
  selectedFrontPoint: number | null;
  onSelectFrontPoint: (index: number | null) => void;
  onPreviewFrontPolygon: (nextBase: readonly AvatarPoint[]) => void;
  onCommitFrontPolygon: (nextBase: readonly AvatarPoint[], snapshotBefore: readonly AvatarPoint[]) => void;
  frontCollarOverlayUrl?: string;
  brushSize: number;
  onBeginStroke: (stroke: FrontCollarBrushStroke) => void;
  onAppendStroke: (basePoint: AvatarPoint) => void;
  onEndStroke: () => void;
  overlayOpacity: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{
    target: 'neckline' | 'front-collar';
    index: number;
    snapshot: readonly AvatarPoint[];
    latest: readonly AvatarPoint[];
  } | null>(null);
  const brushingRef = useRef(false);
  const [hoverCanvasPt, setHoverCanvasPt] = useState<AvatarPoint | null>(null);

  const necklineCanvasPts = necklinePointsBase.map((pt) => baseToCanvasPoint(pt, fit));
  const frontCanvasPts = frontCollarPolygonBase.map((pt) => baseToCanvasPoint(pt, fit));
  const isInteractive = editTool !== 'none';
  const isBrushTool = editTool === 'front-collar-brush' || editTool === 'front-collar-erase';
  const avgScale = (Math.abs(fit.scaleX) + Math.abs(fit.scaleY)) / 2 || 1;
  const brushDisplayRadius = Math.max(4, brushSize * avgScale);

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!isInteractive || !svgRef.current) return;
    if (event.button !== 0) return;
    event.preventDefault();
    const canvasPt = pointerToCanvas(event, svgRef.current);
    setHoverCanvasPt(canvasPt);

    if (editTool === 'front-collar-brush' || editTool === 'front-collar-erase') {
      svgRef.current.setPointerCapture(event.pointerId);
      brushingRef.current = true;
      const basePt = canvasToBasePoint(canvasPt, fit);
      onBeginStroke({
        mode: editTool === 'front-collar-erase' ? 'erase' : 'brush',
        size: brushSize,
        points: [basePt],
      });
      return;
    }

    const isNeck = editTool === 'neckline-polygon';
    const canvasPts = isNeck ? necklineCanvasPts : frontCanvasPts;
    const basePts = isNeck ? necklinePointsBase : frontCollarPolygonBase;

    // 1. Check if pointer hits an existing vertex (within 22px in 1254 canvas space)
    let hitIndex = -1;
    let bestDist = 22 * 22;
    for (let i = 0; i < canvasPts.length; i++) {
      const d = distSq(canvasPt, canvasPts[i]!);
      if (d <= bestDist) {
        bestDist = d;
        hitIndex = i;
      }
    }

    if (hitIndex !== -1) {
      svgRef.current.setPointerCapture(event.pointerId);
      if (isNeck) onSelectNecklinePoint(hitIndex);
      else onSelectFrontPoint(hitIndex);
      dragRef.current = {
        target: isNeck ? 'neckline' : 'front-collar',
        index: hitIndex,
        snapshot: basePts,
        latest: basePts,
      };
      return;
    }

    // 2. Otherwise, if Shift-click or clicking directly near an edge (within 18px), insert a new point along that edge!
    if (canvasPts.length >= 2) {
      let bestEdge = -1;
      let bestEdgeDist = event.shiftKey ? Infinity : 18 * 18;
      for (let i = 0; i < canvasPts.length; i++) {
        const nextIdx = (i + 1) % canvasPts.length;
        const d = pointToSegmentDistSq(canvasPt, canvasPts[i]!, canvasPts[nextIdx]!);
        if (d <= bestEdgeDist) {
          bestEdgeDist = d;
          bestEdge = i;
        }
      }
      if (bestEdge !== -1) {
        const basePt = canvasToBasePoint(canvasPt, fit);
        const inserted = [...basePts.slice(0, bestEdge + 1), basePt, ...basePts.slice(bestEdge + 1)];
        const newIdx = bestEdge + 1;
        if (isNeck) {
          onSelectNecklinePoint(newIdx);
          onCommitNecklinePoints(inserted, basePts);
        } else {
          onSelectFrontPoint(newIdx);
          onCommitFrontPolygon(inserted, basePts);
        }
        return;
      }
    }

    // 3. If polygon has < 3 points, clicking anywhere adds the next point
    if (basePts.length < 3) {
      const basePt = canvasToBasePoint(canvasPt, fit);
      const next = [...basePts, basePt];
      if (isNeck) {
        onSelectNecklinePoint(next.length - 1);
        onCommitNecklinePoints(next, basePts);
      } else {
        onSelectFrontPoint(next.length - 1);
        onCommitFrontPolygon(next, basePts);
      }
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const canvasPt = pointerToCanvas(event, svgRef.current);
    setHoverCanvasPt(canvasPt);

    if (brushingRef.current) {
      onAppendStroke(canvasToBasePoint(canvasPt, fit));
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;
    const basePt = canvasToBasePoint(canvasPt, fit);
    const next = drag.latest.map((pt, i) => (i === drag.index ? basePt : pt));
    drag.latest = next;
    if (drag.target === 'neckline') onPreviewNecklinePoints(next);
    else onPreviewFrontPolygon(next);
  };

  const handlePointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (svgRef.current?.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId);
    }
    if (brushingRef.current) {
      brushingRef.current = false;
      onEndStroke();
      return;
    }
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.target === 'neckline') onCommitNecklinePoints(drag.latest, drag.snapshot);
    else onCommitFrontPolygon(drag.latest, drag.snapshot);
  };

  const fillAlpha = Math.min(0.65, Math.max(0.08, overlayOpacity * 0.45));
  const strokeAlpha = Math.min(1, Math.max(0.35, overlayOpacity + 0.25));

  return <>
    {frontCollarVisible && frontCollarOverlayUrl && (
      <img
        src={frontCollarOverlayUrl}
        alt=""
        draggable={false}
        className="front-collar-mask-overlay-img"
      />
    )}
    <svg
      ref={svgRef}
      className={`neckline-editor-svg${isInteractive ? ' neckline-editor-svg--interactive' : ''}${isBrushTool ? ' neckline-editor-svg--brush' : ''}`}
      viewBox={`0 0 ${CANVAS} ${CANVAS}`}
      preserveAspectRatio="none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => { if (!brushingRef.current && !dragRef.current) setHoverCanvasPt(null); }}
    >
      {/* Neckline Mask Polygon (blue/cyan = visible neck skin area) */}
      {(necklineMaskVisible || editTool === 'neckline-polygon') && necklineCanvasPts.length >= 2 && <>
        <polygon
          points={necklineCanvasPts.map(([x, y]) => `${x},${y}`).join(' ')}
          fill={`rgba(14, 165, 233, ${fillAlpha})`}
          stroke={`rgba(2, 132, 199, ${strokeAlpha})`}
          strokeWidth="4"
          strokeDasharray={editTool === 'neckline-polygon' ? undefined : '14 8'}
        />
        {editTool === 'neckline-polygon' && necklineCanvasPts.map(([x, y], index) => {
          const isSelected = selectedNecklinePoint === index;
          return (
            <g key={`nk-${index}`}>
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 15 : 11}
                fill={isSelected ? '#f59e0b' : '#0284c7'}
                stroke="#ffffff"
                strokeWidth="3.5"
              />
              <text x={x} y={y + 4.5} textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="800">
                {index + 1}
              </text>
            </g>
          );
        })}
      </>}

      {/* Front Collar Mask Polygon (orange = garment pixels forced in front of neck) */}
      {(frontCollarVisible || editTool === 'front-collar-polygon') && frontCanvasPts.length >= 2 && <>
        <polygon
          points={frontCanvasPts.map(([x, y]) => `${x},${y}`).join(' ')}
          fill={`rgba(234, 88, 12, ${fillAlpha * 0.75})`}
          stroke={`rgba(234, 88, 12, ${strokeAlpha})`}
          strokeWidth="4"
          strokeDasharray={editTool === 'front-collar-polygon' ? undefined : '14 8'}
        />
        {editTool === 'front-collar-polygon' && frontCanvasPts.map(([x, y], index) => {
          const isSelected = selectedFrontPoint === index;
          return (
            <g key={`fc-${index}`}>
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 15 : 11}
                fill={isSelected ? '#f59e0b' : '#ea580c'}
                stroke="#ffffff"
                strokeWidth="3.5"
              />
              <text x={x} y={y + 4.5} textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="800">
                {index + 1}
              </text>
            </g>
          );
        })}
      </>}

      {/* Live Brush / Eraser cursor ring */}
      {isBrushTool && hoverCanvasPt && (
        <circle
          cx={hoverCanvasPt[0]}
          cy={hoverCanvasPt[1]}
          r={brushDisplayRadius}
          fill={editTool === 'front-collar-erase' ? 'rgba(239, 68, 68, 0.16)' : 'rgba(234, 88, 12, 0.22)'}
          stroke={editTool === 'front-collar-erase' ? '#dc2626' : '#ea580c'}
          strokeWidth="3.5"
          strokeDasharray={editTool === 'front-collar-erase' ? '10 6' : undefined}
        />
      )}
    </svg>
  </>;
}
