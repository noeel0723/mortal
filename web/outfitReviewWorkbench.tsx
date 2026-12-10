import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Appearance } from '../src/engine/appearance';
import type { Gender } from '../src/engine/types';
import { anchorLabels, avatarManifest, avatarSlots } from '../src/portraits/avatarManifest';
import type { AvatarAnchor, AvatarComponent, AvatarLayerAsset, AvatarPoint, AvatarSlot, AvatarTemplateId } from '../src/portraits/avatarManifest';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions';
import { avatarBackgroundLabels, avatarBackgrounds, avatarVariantFile } from '../src/portraits/avatarPalettes';
import { avatarFramePercent, resolveAvatarAppearance } from '../src/portraits/avatarScene';
import type { AvatarFrame, AvatarLayer, AvatarScene, AvatarSource } from '../src/portraits/avatarScene';
import {
  anatomyReviewStatusLabels,
  anatomyReviewStatusOrder,
  outfitAnatomyReviewApiPath,
  outfitAnatomyReviewLocalBackupKey,
  outfitAnatomyReviewStoragePath,
  sanitizeAnatomyReviewStore,
} from '../src/portraits/outfitAnatomyReviewConfig';
import type {
  OutfitAnatomyReviewRecord,
  OutfitAnatomyReviewStatus,
  OutfitAnatomyReviewStore,
} from '../src/portraits/outfitAnatomyReviewConfig';
import {
  applyOutfitFitToFrame,
  applyOutfitFitToPolygon,
  clampFitOffset,
  clampFitPivot,
  clampFitScale,
  defaultOutfitFit,
  fitEquals,
  isDefaultOutfitFit,
  outfitFitApiPath,
  outfitFitKey,
  outfitFitLimits,
  outfitFitLocalBackupKey,
  outfitFitStoragePath,
  roundFitValue,
  sanitizeOutfitFitStore,
  templateShoulderGuides,
} from '../src/portraits/outfitFitConfig';
import type { OutfitFitConfig, OutfitFitStore } from '../src/portraits/outfitFitConfig';
import {
  baseToCanvasPolygon,
  defaultOutfitNecklineConfig,
  hasAnyActiveNecklineOverride,
  isNecklineConfigEmpty,
  necklineConfigEquals,
  outfitNecklineApiPath,
  outfitNecklineLocalBackupKey,
  outfitNecklineStoragePath,
  sanitizeOutfitNecklineStore,
} from '../src/portraits/outfitNecklineConfig';
import type {
  FrontCollarBrushStroke,
  NecklineMaskShapeId,
  OutfitNecklineConfig,
  OutfitNecklineStore,
} from '../src/portraits/outfitNecklineConfig';
import type { PortraitStage } from '../src/portraits/portraitAge';
import { portraitAging } from '../src/portraits/portraitAging';
import { AvatarPngLayers } from './avatarPng';
import {
  renderDynamicNeckExtension,
  renderFrontCollarMaskedLayer,
  renderTransparentGapOverlay,
} from './necklineCanvas';
import { NecklineCanvasOverlay } from './necklineCanvasOverlay';
import type { CanvasEditTool } from './necklineCanvasOverlay';
import { NecklineOcclusionPanel } from './necklineOcclusionPanel';
import type { VisualDebugState } from './necklineOcclusionPanel';
import { neckExtensionAssets, outfitAnatomyProfiles } from './outfitAnatomyCatalog';
import type { NeckExtensionStatus, OutfitAnatomyProfile } from './outfitAnatomyCatalog';
import { outfitPreviewCatalog, outfitPreviewSummary } from './outfitPreviewCatalog';
import type { OutfitReviewCategory, OutfitReviewStatus, PreviewOutfitEntry } from './outfitPreviewCatalog';
import { faceViewport } from './portraitFraming';

const closedSlotOrder = new Map<AvatarSlot, number>(avatarSlots.map((slot, index) => [slot, index]));
const openOutfitSlots = avatarSlots.flatMap((slot): AvatarSlot[] =>
  slot === 'outfit' ? [] : slot === 'collar' ? ['outfit', slot] : [slot]);
const openSlotOrder = new Map<AvatarSlot, number>(openOutfitSlots.map((slot, index) => [slot, index]));
// When custom Neckline/Occlusion is active on closed outfits, keep rear garment behind neckExtension & head,
// and front collar strictly in front of head!
const occlusionSlotOrder = new Map<AvatarSlot, number>(
  avatarSlots.flatMap((slot): AvatarSlot[] =>
    slot === 'upperBody' ? [] : slot === 'outfit' ? ['outfit', 'upperBody'] : [slot],
  ).map((slot, index) => [slot, index]),
);
const allAnchors = (Object.keys(anchorLabels) as AvatarAnchor[]).filter((anchor) => anchor !== 'origin');

const categoryLabels: Record<OutfitReviewCategory, string> = {
  basic: 'Basic Outfits',
  wardrobe: 'Wardrobe Outfits',
  uniforms: 'Uniforms',
};
const technicalStatusLabels: Record<OutfitReviewStatus, string> = {
  'ready-for-review': 'Ready for Review',
  'needs-fitting': 'Needs Fitting',
  'missing-dependency': 'Missing Dependency',
  incompatible: 'Incompatible',
};
const neckExtensionStatusLabels: Record<NeckExtensionStatus, string> = {
  'not-needed': 'Not Needed (Base head seals cleanly)',
  active: 'Active (Age-specific non-destructive)',
  'handled-by-upper-body': 'Handled by Female Upper Body',
  'partial-needs-body-asset': 'Partial — Dedicated Body Asset Needed',
  'unavailable-needs-body-asset': 'Unavailable — Dedicated Body Asset Needed',
};
const slotLabels: Record<AvatarSlot, string> = {
  backHair: 'Back hair', upperBody: 'Upper body / Neck ext', outfit: 'Outfit', head: 'Base head', aging: 'Runtime aging',
  collar: 'Front collar', tattoo: 'Tattoo', makeup: 'Makeup', freckles: 'Freckles', eyebrows: 'Eyebrows',
  eyes: 'Eyes', nose: 'Nose', mouth: 'Mouth', facialHair: 'Facial hair', neckAccessory: 'Neck accessory',
  earrings: 'Earrings', piercing: 'Piercing', glasses: 'Glasses', frontHair: 'Front hair', headwear: 'Headwear',
};
const reviewSizes = [
  { label: 'Profile', pixels: 144, closeUp: false },
  { label: 'Relationships (face)', pixels: 48, closeUp: true },
  { label: 'Relationships (bust)', pixels: 44, closeUp: false },
  { label: 'Compact list', pixels: 36, closeUp: true },
] as const;

type BackgroundChoiceId = 'checker' | 'scene' | 'white' | 'slate' | 'dark' | `swatch-${number}`;
const backgroundChoices: readonly { id: BackgroundChoiceId; label: string; color?: string }[] = [
  { id: 'checker', label: 'Transparent (Checker)' },
  { id: 'scene', label: 'Avatar Default' },
  { id: 'white', label: 'White', color: '#ffffff' },
  { id: 'slate', label: 'Neutral Slate', color: '#cbd5e1' },
  { id: 'dark', label: 'Dark Charcoal', color: '#1e293b' },
  ...avatarBackgrounds.map((hex, idx) => ({
    id: `swatch-${idx}` as const,
    label: avatarBackgroundLabels[idx] ?? `Palette ${idx + 1}`,
    color: `#${hex.toString(16).padStart(6, '0')}`,
  })),
];

type PreviewRenderMode = 'original-auto' | 'saved-manual' | 'neckline-corrected';
const previewModeLabels: Record<PreviewRenderMode, string> = {
  'original-auto': 'Original Auto Fit',
  'saved-manual': 'Saved Manual Fit',
  'neckline-corrected': 'Neckline Corrected Fit',
};

const zoomSteps = [50, 75, 100, 125, 150, 200, 250, 300] as const;
const adultFemaleTemplates = new Set<AvatarTemplateId>(['adult-female', 'mature-female', 'elder-female']);
const reviewAppearanceFields = avatarAppearanceFields.filter(({ component }) => component !== 'outfit');

type FitHistory = { past: OutfitFitConfig[]; future: OutfitFitConfig[] };
type NecklineHistory = { past: OutfitNecklineConfig[]; future: OutfitNecklineConfig[] };
type NecklineFilter = 'all' | 'closed' | 'open';
type CompareLayoutMode = 'three-way' | 'pair';

type AnatomyGuidesState = {
  anchors: boolean;
  bounds: boolean;
  centerLine: boolean;
  necklineGuide: boolean;
  shoulderGuides: boolean;
  chinAnchor: boolean;
  neckAnchor: boolean;
  collarAnchors: boolean;
};

type LayerVisibilityState = {
  hair: boolean;
  baseHead: boolean;
  upperBody: boolean;
  neckExtension: boolean;
  outfit: boolean;
  frontCollar: boolean;
};

function resolveSkinFile(asset: AvatarLayerAsset, skin: Appearance['skin']) {
  if (!asset.palette || skin === asset.palette.original) return asset.file;
  return avatarVariantFile(asset.file, asset.palette.family, skin);
}

function guessDefaultNecklineShape(entry?: PreviewOutfitEntry): NecklineMaskShapeId {
  if (!entry) return 'crew';
  const name = entry.label.toLowerCase();
  if (name.includes('off shoulder') || name.includes('off-shoulder')) return 'off-shoulder';
  if (name.includes('turtleneck')) return 'turtleneck';
  if (name.includes('hoodie')) return 'hoodie';
  if (name.includes('jacket') || name.includes('suit') || name.includes('cardigan')) return 'jacket';
  if (name.includes('polo')) return 'polo';
  if (name.includes('shirt') || name.includes('blouse')) return 'shirt';
  if (entry.neckline === 'open') return 'open';
  return 'crew';
}

function loadInitialSavedFits(): Record<string, OutfitFitConfig> {
  try {
    const raw = window.localStorage.getItem(outfitFitLocalBackupKey);
    if (!raw) return {};
    return sanitizeOutfitFitStore(JSON.parse(raw)).fits;
  } catch {
    return {};
  }
}

function loadInitialAnatomyReviews(): Record<string, OutfitAnatomyReviewRecord> {
  try {
    const raw = window.localStorage.getItem(outfitAnatomyReviewLocalBackupKey);
    if (!raw) return {};
    return sanitizeAnatomyReviewStore(JSON.parse(raw)).reviews;
  } catch {
    return {};
  }
}

function loadInitialNecklines(): Record<string, OutfitNecklineConfig> {
  try {
    const raw = window.localStorage.getItem(outfitNecklineLocalBackupKey);
    if (!raw) return {};
    return sanitizeOutfitNecklineStore(JSON.parse(raw)).necklines;
  } catch {
    return {};
  }
}

function pointsToSvgString(points: readonly AvatarPoint[]): string {
  return points.map(([x, y]) => `${x},${y}`).join(' ');
}

function buildPreviewOutfitScene(options: {
  templateId: AvatarTemplateId;
  appearance: Appearance;
  age: number;
  entry: PreviewOutfitEntry;
  sourceFor: AvatarSource<string>;
  fit: OutfitFitConfig;
  anatomyProfile?: OutfitAnatomyProfile;
  enablePhase2Anatomy: boolean;
  basisFit?: OutfitFitConfig;
  necklineConfig?: OutfitNecklineConfig;
  dynamicNeckExt?: { dataUrl: string; frame: AvatarFrame } | null;
  frontCollarMaskedUrl?: string | null;
  showRearCollar?: boolean;
}): {
  scene: AvatarScene<string>;
  missingDeps: string[];
  activeNeckAperture?: readonly AvatarPoint[];
  activeExposedSkin?: readonly AvatarPoint[];
  activeNeckExtensionClip?: readonly AvatarPoint[];
  activeNeckExtensionFrame?: AvatarFrame;
  activeUpperBodyFrame?: AvatarFrame;
  usesCustomNecklineMask: boolean;
  usesCustomFrontCollar: boolean;
} {
  const {
    templateId,
    appearance,
    age,
    entry,
    sourceFor,
    fit,
    anatomyProfile,
    enablePhase2Anatomy,
    basisFit,
    necklineConfig,
    dynamicNeckExt,
    frontCollarMaskedUrl,
    showRearCollar = true,
  } = options;

  const baseScene = resolveAvatarAppearance(templateId, appearance, sourceFor, avatarManifest, age);
  const template = baseScene.template;
  const [canvasWidth, canvasHeight] = template.size;
  const missingDeps: string[] = [];

  const outfitSource = sourceFor(entry.outfitFile);
  if (!outfitSource) missingDeps.push(`Missing outfit runtime PNG: ${entry.outfitFile}`);

  const collarSource = entry.collarFile ? sourceFor(entry.collarFile) : undefined;
  if (entry.collarFile && !collarSource) missingDeps.push(`Missing front collar PNG: ${entry.collarFile}`);

  const chosenUpperBody = enablePhase2Anatomy && anatomyProfile
    ? anatomyProfile.upperBody
    : entry.upperBody;
  const allowUpperBody = Boolean(chosenUpperBody && adultFemaleTemplates.has(templateId));

  let upperBodyLayer: AvatarLayer<string> | undefined;
  let activeUpperBodyFrame: AvatarFrame | undefined;
  let activeExposedSkin: readonly AvatarPoint[] | undefined;

  if (allowUpperBody && chosenUpperBody) {
    const upperAsset = avatarManifest.layers[chosenUpperBody.asset];
    if (!upperAsset) {
      missingDeps.push(`Missing upper-body manifest layer: ${chosenUpperBody.asset}`);
    } else {
      const skinPath = resolveSkinFile(upperAsset, appearance.skin);
      const upperSource = sourceFor(skinPath);
      if (!upperSource) {
        missingDeps.push(`Missing upper-body skin PNG: ${skinPath}`);
      } else {
        const [ax, ay] = template.anchors[upperAsset.anchor];
        activeUpperBodyFrame = {
          x: ax - upperAsset.pivot[0],
          y: ay - upperAsset.pivot[1],
          width: upperAsset.size[0],
          height: upperAsset.size[1],
        };
        activeExposedSkin = chosenUpperBody.exposedSkin;
        upperBodyLayer = {
          id: chosenUpperBody.asset,
          slot: 'upperBody',
          source: upperSource,
          clipShape: chosenUpperBody.exposedSkin,
          frame: activeUpperBodyFrame,
        };
      }
    }
  }

  const polygonDelta = enablePhase2Anatomy && anatomyProfile?.basisFit === 'saved-manual' && basisFit
    ? {
      offsetX: fit.offsetX - basisFit.offsetX,
      offsetY: fit.offsetY - basisFit.offsetY,
      scaleX: basisFit.scaleX > 0 ? fit.scaleX / basisFit.scaleX : 1,
      scaleY: basisFit.scaleY > 0 ? fit.scaleY / basisFit.scaleY : 1,
      pivotX: fit.pivotX,
      pivotY: fit.pivotY,
    }
    : fit;

  const usesCustomNecklineMask = Boolean(
    enablePhase2Anatomy && necklineConfig?.necklineMaskEnabled && necklineConfig.necklineMaskPoints.length >= 3,
  );
  const customNecklineCanvasPts = usesCustomNecklineMask && necklineConfig
    ? baseToCanvasPolygon(necklineConfig.necklineMaskPoints, fit)
    : undefined;

  // Neck Extension: user's parameterized dynamic neck extension (Phase 2.1) OR Phase 2 auto neck extension.
  let neckExtensionLayer: AvatarLayer<string> | undefined;
  let activeNeckExtensionClip: readonly AvatarPoint[] | undefined;
  let activeNeckExtensionFrame: AvatarFrame | undefined;

  if (enablePhase2Anatomy && !upperBodyLayer && necklineConfig?.neckExtensionEnabled && dynamicNeckExt) {
    activeNeckExtensionFrame = dynamicNeckExt.frame;
    activeNeckExtensionClip = customNecklineCanvasPts;
    neckExtensionLayer = {
      id: `${entry.id}:neck-extension`,
      slot: 'upperBody',
      source: dynamicNeckExt.dataUrl,
      ...(activeNeckExtensionClip ? { clipShape: activeNeckExtensionClip } : {}),
      frame: activeNeckExtensionFrame,
    };
  } else if (enablePhase2Anatomy && !upperBodyLayer && !necklineConfig?.neckExtensionEnabled && anatomyProfile?.neckExtension) {
    const extMeta = neckExtensionAssets[anatomyProfile.neckExtension.fitGroup];
    const extFile = extMeta?.files[appearance.skin] ?? extMeta?.files[0];
    const extSource = extFile ? sourceFor(extFile) : undefined;
    if (extSource) {
      const [ex, ey, ew, eh] = anatomyProfile.neckExtension.frame;
      activeNeckExtensionFrame = { x: ex, y: ey, width: ew, height: eh };
      activeNeckExtensionClip = customNecklineCanvasPts
        ?? applyOutfitFitToPolygon(anatomyProfile.neckExtension.clipShape, polygonDelta, [canvasWidth, canvasHeight]);
      neckExtensionLayer = {
        id: `${entry.id}:neck-extension`,
        slot: 'upperBody',
        source: extSource,
        clipShape: activeNeckExtensionClip,
        frame: activeNeckExtensionFrame,
      };
    }
  }

  // Head neckline clipping:
  // - If user enabled Neckline Mask (Phase 2.1): SVG clipPath is applied via slotClipPathUrl so face stays 100% intact.
  // - If user enabled Front Collar Mask WITHOUT Neckline Mask: keep full base head unclipped so neck sinks cleanly behind Front Collar!
  // - Otherwise: fall back cleanly to existing Phase 2 / Phase 1 neckAperture!
  const usesCustomFrontCollar = Boolean(enablePhase2Anatomy && necklineConfig?.frontCollarMaskEnabled);
  const rawAperture = enablePhase2Anatomy && anatomyProfile?.neckAperture
    ? anatomyProfile.neckAperture
    : entry.neckAperture;
  const activeNeckAperture = !upperBodyLayer && !usesCustomNecklineMask && !usesCustomFrontCollar && rawAperture
    ? applyOutfitFitToPolygon(rawAperture, polygonDelta, [canvasWidth, canvasHeight])
    : undefined;

  const retained = baseScene.layers
    .filter(({ slot }) => slot !== 'outfit' && slot !== 'collar' && slot !== 'upperBody')
    .map((layer) => {
      if (layer.slot !== 'head') return layer;
      if (upperBodyLayer && chosenUpperBody && !usesCustomNecklineMask) {
        return {
          ...layer,
          clipShape: [[0, 0], [canvasWidth, 0], [canvasWidth, chosenUpperBody.neckJoin], [0, chosenUpperBody.neckJoin]] as const,
        };
      }
      if (activeNeckAperture) {
        return { ...layer, clipShape: activeNeckAperture };
      }
      return { ...layer, clipShape: undefined };
    });

  const injected: AvatarLayer<string>[] = [];
  if (upperBodyLayer) injected.push(upperBodyLayer);
  else if (neckExtensionLayer) injected.push(neckExtensionLayer);

  const fittedOutfitFrame = applyOutfitFitToFrame(entry.outfitFrame, fit);
  const fittedCollarFrame = entry.collarFrame ? applyOutfitFitToFrame(entry.collarFrame, fit) : undefined;

  if (usesCustomFrontCollar) {
    // Rear garment behind neck & head: intact original garment (outfitFile + optional collarFile placed in outfit slot!)
    if (outfitSource) {
      injected.push({
        id: `${entry.id}:outfit`,
        slot: 'outfit',
        source: outfitSource,
        frame: fittedOutfitFrame,
      });
    }
    if (showRearCollar && collarSource && fittedCollarFrame) {
      injected.push({
        id: `${entry.id}:rear-collar`,
        slot: 'outfit',
        source: collarSource,
        frame: fittedCollarFrame,
      });
    }
    // Front collar in front of neck & head: strictly masked original garment pixels!
    if (frontCollarMaskedUrl) {
      injected.push({
        id: `${entry.id}:collar`,
        slot: 'collar',
        source: frontCollarMaskedUrl,
        frame: { x: 0, y: 0, width: canvasWidth, height: canvasHeight },
      });
    }
  } else {
    // Existing unmodified rendering behavior when Front Collar Mask is not enabled.
    if (outfitSource) {
      injected.push({
        id: `${entry.id}:outfit`,
        slot: 'outfit',
        source: outfitSource,
        frame: fittedOutfitFrame,
      });
    }
    if (collarSource && fittedCollarFrame) {
      injected.push({
        id: `${entry.id}:collar`,
        slot: 'collar',
        source: collarSource,
        frame: fittedCollarFrame,
      });
    }
  }

  const hasCollarInFront = Boolean(usesCustomFrontCollar || (collarSource && fittedCollarFrame));
  const order = upperBodyLayer
    ? (hasCollarInFront ? occlusionSlotOrder : openSlotOrder)
    : (usesCustomFrontCollar || neckExtensionLayer)
      ? occlusionSlotOrder
      : closedSlotOrder;
  const layers = [...retained, ...injected].sort((a, b) => (order.get(a.slot) ?? 0) - (order.get(b.slot) ?? 0));

  return {
    scene: {
      ...baseScene,
      layers,
      issues: [...baseScene.issues.filter((issue) => !/outfit|collar|upper/i.test(issue)), ...missingDeps],
    },
    missingDeps,
    activeNeckAperture: customNecklineCanvasPts ?? activeNeckAperture,
    activeExposedSkin,
    activeNeckExtensionClip,
    activeNeckExtensionFrame,
    activeUpperBodyFrame,
    usesCustomNecklineMask,
    usesCustomFrontCollar,
  };
}

function filterSceneByVisibility(scene: AvatarScene<string>, vis: LayerVisibilityState): AvatarScene<string> {
  const layers = scene.layers.filter(({ id, slot }) => {
    if (!vis.hair && (slot === 'frontHair' || slot === 'backHair')) return false;
    if (!vis.baseHead && (slot === 'head' || slot === 'aging')) return false;
    if (slot === 'upperBody') {
      const isNeckExt = id.endsWith(':neck-extension');
      if (isNeckExt && !vis.neckExtension) return false;
      if (!isNeckExt && !vis.upperBody) return false;
    }
    if (!vis.outfit && slot === 'outfit') return false;
    if (!vis.frontCollar && slot === 'collar') return false;
    return true;
  });
  return {
    ...scene,
    layers: layers.some(({ slot }) => slot === 'headwear')
      ? layers
      : layers.map((layer) => layer.clips === undefined ? layer : { ...layer, clips: undefined }),
  };
}

export function OutfitReviewWorkbench({
  stage,
  age,
  gender,
  templateId,
  appearance,
  onChangeAppearance,
  onChangeAge,
  sourceFor,
  garmentSourceFor,
}: {
  stage: PortraitStage;
  age: number;
  gender: Gender;
  templateId?: AvatarTemplateId;
  appearance: Appearance;
  onChangeAppearance: (next: Appearance) => void;
  onChangeAge: (next: number) => void;
  sourceFor: AvatarSource<string>;
  garmentSourceFor: (path: string) => string | undefined;
}) {
  const uniqueId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const headClipId = `mortal-head-neck-clip-${uniqueId}`;

  const [category, setCategory] = useState<OutfitReviewCategory>('basic');
  const [necklineFilter, setNecklineFilter] = useState<NecklineFilter>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [showNormalized, setShowNormalized] = useState(false);
  const [actualSize, setActualSize] = useState(false);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [pixelated, setPixelated] = useState(true);
  const [bgChoice, setBgChoice] = useState<BackgroundChoiceId>('scene');
  const [lockAspectRatio, setLockAspectRatio] = useState(true);
  const [outfitOpacity, setOutfitOpacity] = useState(100);
  const [canvasMode, setCanvasMode] = useState<PreviewRenderMode>('neckline-corrected');
  const [peekingBefore, setPeekingBefore] = useState(false);
  const [compareLayout, setCompareLayout] = useState<CompareLayoutMode>('three-way');
  const [compareLeft, setCompareLeft] = useState<PreviewRenderMode>('saved-manual');
  const [compareRight, setCompareRight] = useState<PreviewRenderMode>('neckline-corrected');
  const [imageErrors, setImageErrors] = useState<string[]>([]);

  // Interactive Neckline & Occlusion Editor state
  const [editTool, setEditTool] = useState<CanvasEditTool>('none');
  const [maskOverlayOpacity, setMaskOverlayOpacity] = useState<number>(0.45);
  const [brushSize, setBrushSize] = useState<number>(28);
  const [selectedNecklinePoint, setSelectedNecklinePoint] = useState<number | null>(null);
  const [selectedFrontPoint, setSelectedFrontPoint] = useState<number | null>(null);

  const [guides, setGuides] = useState<AnatomyGuidesState>({
    anchors: false,
    bounds: false,
    centerLine: true,
    necklineGuide: true,
    shoulderGuides: true,
    chinAnchor: false,
    neckAnchor: true,
    collarAnchors: true,
  });

  const [visualDebug, setVisualDebug] = useState<VisualDebugState>({
    showOriginalNeck: false,
    showNeckExtension: true,
    showNecklineMask: true,
    showFrontCollarMask: true,
    showRearCollar: true,
    showUpperBody: true,
    showAnatomyBounds: false,
    highlightTransparentGaps: false,
  });

  const [anatomyOverlays, setAnatomyOverlays] = useState({
    neckCoverage: false,
    necklineAperture: false,
    upperBodyOverlay: false,
  });

  const [visibility, setVisibility] = useState<LayerVisibilityState>({
    hair: true,
    baseHead: true,
    upperBody: true,
    neckExtension: true,
    outfit: true,
    frontCollar: true,
  });

  // 1. Fit overrides store (src/portraits/outfitFitOverrides.json)
  const [savedFits, setSavedFits] = useState<Record<string, OutfitFitConfig>>(loadInitialSavedFits);
  const [draftFits, setDraftFits] = useState<Record<string, OutfitFitConfig>>({});
  const [historyByKey, setHistoryByKey] = useState<Record<string, FitHistory>>({});
  const [saveMessage, setSaveMessage] = useState<{ kind: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // 2. Anatomy Review status store (src/portraits/outfitAnatomyReviews.json)
  const [savedReviews, setSavedReviews] = useState<Record<string, OutfitAnatomyReviewRecord>>(loadInitialAnatomyReviews);
  const [draftReviews, setDraftReviews] = useState<Record<string, OutfitAnatomyReviewRecord>>({});
  const [reviewMessage, setReviewMessage] = useState<{ kind: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [isSavingReview, setIsSavingReview] = useState(false);

  // 3. Independent Neckline & Occlusion overrides store (src/portraits/outfitNecklineOverrides.json)
  const [savedNecklines, setSavedNecklines] = useState<Record<string, OutfitNecklineConfig>>(loadInitialNecklines);
  const [draftNecklines, setDraftNecklines] = useState<Record<string, OutfitNecklineConfig>>({});
  const [necklineHistoryByKey, setNecklineHistoryByKey] = useState<Record<string, NecklineHistory>>({});
  const [necklineClipboard, setNecklineClipboard] = useState<Omit<OutfitNecklineConfig, 'assetId' | 'templateId' | 'updatedAt'> | null>(null);
  const [necklineMessage, setNecklineMessage] = useState<{ kind: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [isSavingNeckline, setIsSavingNeckline] = useState(false);

  // Synthesized runtime client canvases (dynamic neck extension, masked front collar, transparent gap highlight)
  const [dynamicNeckExt, setDynamicNeckExt] = useState<{ dataUrl: string; frame: AvatarFrame } | null>(null);
  const [frontCollarRendered, setFrontCollarRendered] = useState<{ dataUrl: string; overlayUrl?: string } | null>(null);
  const [gapHighlight, setGapHighlight] = useState<{ dataUrl: string; gapPixelCount: number } | null>(null);

  const dragSnapshotRef = useRef<{ key: string; fit: OutfitFitConfig } | null>(null);
  const neckSliderSnapshotRef = useRef<{ key: string; cfg: OutfitNecklineConfig } | null>(null);
  const activeStrokeSnapshotRef = useRef<{ key: string; cfg: OutfitNecklineConfig } | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const importReviewInputRef = useRef<HTMLInputElement>(null);

  // Load saved fits, anatomy reviews, and neckline overrides from dev server project files on mount.
  useEffect(() => {
    let active = true;
    void fetch(outfitFitApiPath, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((payload: unknown) => {
        if (!active) return;
        const clean = sanitizeOutfitFitStore(payload).fits;
        setSavedFits(clean);
        try { window.localStorage.setItem(outfitFitLocalBackupKey, JSON.stringify({ version: 1, fits: clean })); } catch {}
      })
      .catch(() => {});

    void fetch(outfitAnatomyReviewApiPath, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((payload: unknown) => {
        if (!active) return;
        const clean = sanitizeAnatomyReviewStore(payload).reviews;
        setSavedReviews(clean);
        try { window.localStorage.setItem(outfitAnatomyReviewLocalBackupKey, JSON.stringify({ version: 1, reviews: clean })); } catch {}
      })
      .catch(() => {});

    void fetch(outfitNecklineApiPath, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((payload: unknown) => {
        if (!active) return;
        const clean = sanitizeOutfitNecklineStore(payload).necklines;
        setSavedNecklines(clean);
        try { window.localStorage.setItem(outfitNecklineLocalBackupKey, JSON.stringify({ version: 1, necklines: clean })); } catch {}
      })
      .catch(() => {});

    return () => { active = false; };
  }, []);

  const reviewGender: 'man' | 'woman' = gender === 'woman' ? 'woman' : 'man';
  const stageGenderEntries = useMemo(
    () => outfitPreviewCatalog.filter((item) => item.stage === stage && item.gender === reviewGender),
    [stage, reviewGender],
  );
  const categoryCounts: Record<OutfitReviewCategory, number> = useMemo(() => ({
    basic: stageGenderEntries.filter((item) => item.category === 'basic').length,
    wardrobe: stageGenderEntries.filter((item) => item.category === 'wardrobe').length,
    uniforms: stageGenderEntries.filter((item) => item.category === 'uniforms').length,
  }), [stageGenderEntries]);

  const categoryEntries = useMemo(
    () => stageGenderEntries.filter((item) => item.category === category),
    [stageGenderEntries, category],
  );
  const hasOpenAndClosed = useMemo(
    () => categoryEntries.some((item) => item.neckline === 'open') && categoryEntries.some((item) => item.neckline === 'closed'),
    [categoryEntries],
  );
  const effectiveNecklineFilter: NecklineFilter = hasOpenAndClosed ? necklineFilter : 'all';
  const available = useMemo(
    () => effectiveNecklineFilter === 'all'
      ? categoryEntries
      : categoryEntries.filter((item) => item.neckline === effectiveNecklineFilter),
    [categoryEntries, effectiveNecklineFilter],
  );

  const currentIndex = Math.max(0, available.findIndex((item) => item.id === selectedId));
  const selected = available[currentIndex];
  const template = templateId ? avatarManifest.templates[templateId] : undefined;

  const activeKey = selected && templateId ? outfitFitKey(templateId, selected.id) : '';
  const anatomyProfile = activeKey ? outfitAnatomyProfiles[activeKey] : undefined;

  const baselineFit = useMemo(
    () => (selected && templateId && template ? defaultOutfitFit(selected.id, templateId, template) : undefined),
    [selected, templateId, template],
  );
  const savedFitForSelected = activeKey ? savedFits[activeKey] : undefined;
  const currentFit = useMemo(() => {
    if (!baselineFit || !activeKey) return undefined;
    return draftFits[activeKey] ?? savedFits[activeKey] ?? baselineFit;
  }, [activeKey, baselineFit, draftFits, savedFits]);

  const persistedBaseline = savedFitForSelected ?? baselineFit;
  const hasUnsavedFitChanges = Boolean(currentFit && persistedBaseline && !fitEquals(currentFit, persistedBaseline));
  const hasCustomSavedFit = Boolean(savedFitForSelected && baselineFit && !isDefaultOutfitFit(savedFitForSelected, baselineFit));
  const isModifiedFromDefault = Boolean(currentFit && baselineFit && !isDefaultOutfitFit(currentFit, baselineFit));

  // Neckline config for active outfit
  const defaultNeckline = useMemo(
    () => (selected && templateId ? defaultOutfitNecklineConfig(selected.id, templateId) : undefined),
    [selected, templateId],
  );
  const savedNecklineForSelected = activeKey ? savedNecklines[activeKey] : undefined;
  const currentNeckline = useMemo(() => {
    if (!defaultNeckline || !activeKey) return undefined;
    return draftNecklines[activeKey] ?? savedNecklines[activeKey] ?? defaultNeckline;
  }, [activeKey, defaultNeckline, draftNecklines, savedNecklines]);

  const persistedNecklineBaseline = savedNecklineForSelected ?? defaultNeckline;
  const hasUnsavedNeckline = Boolean(
    currentNeckline && persistedNecklineBaseline && !necklineConfigEquals(currentNeckline, persistedNecklineBaseline),
  );
  const hasSavedNecklineOverride = Boolean(savedNecklineForSelected && hasAnyActiveNecklineOverride(savedNecklineForSelected));

  // Independent review status for active outfit (NEVER auto-approved!)
  const savedReviewForSelected = activeKey ? savedReviews[activeKey] : undefined;
  const currentReviewStatus: OutfitAnatomyReviewStatus =
    (activeKey && draftReviews[activeKey]?.status)
    ?? savedReviewForSelected?.status
    ?? 'pending-review';
  const currentReviewNote: string =
    (activeKey && draftReviews[activeKey] !== undefined ? draftReviews[activeKey]?.note ?? '' : savedReviewForSelected?.note ?? '');
  const hasUnsavedReview = Boolean(
    activeKey && draftReviews[activeKey] !== undefined && (
      draftReviews[activeKey]!.status !== (savedReviewForSelected?.status ?? 'pending-review')
      || (draftReviews[activeKey]!.note ?? '') !== (savedReviewForSelected?.note ?? '')
    ),
  );

  // Sync dynamic Neck Extension canvas whenever skin tone, template, or neck extension params change
  const headSkinUrl = useMemo(() => {
    if (!template) return undefined;
    const headAsset = avatarManifest.layers[template.base];
    if (!headAsset) return undefined;
    return sourceFor(resolveSkinFile(headAsset, appearance.skin));
  }, [appearance.skin, sourceFor, template]);

  useEffect(() => {
    let active = true;
    if (!templateId || !headSkinUrl || !currentNeckline?.neckExtensionEnabled) {
      setDynamicNeckExt(null);
      return;
    }
    void renderDynamicNeckExtension(headSkinUrl, templateId, {
      offsetX: currentNeckline.neckOffsetX,
      offsetY: currentNeckline.neckOffsetY,
      width: currentNeckline.neckWidth,
      depth: currentNeckline.neckDepth,
      taper: currentNeckline.neckTaper,
    }).then((result) => {
      if (active) setDynamicNeckExt(result);
    }).catch(() => {
      if (active) setDynamicNeckExt(null);
    });
    return () => { active = false; };
  }, [
    currentNeckline?.neckDepth,
    currentNeckline?.neckExtensionEnabled,
    currentNeckline?.neckOffsetX,
    currentNeckline?.neckOffsetY,
    currentNeckline?.neckTaper,
    currentNeckline?.neckWidth,
    headSkinUrl,
    templateId,
  ]);

  // Sync Front Collar Masked Layer canvas (samples original garment pixels only!)
  const outfitRuntimeUrl = selected ? sourceFor(selected.outfitFile) : undefined;
  const collarRuntimeUrl = selected?.collarFile ? sourceFor(selected.collarFile) : undefined;

  useEffect(() => {
    let active = true;
    if (!selected || !currentFit || !outfitRuntimeUrl || !currentNeckline?.frontCollarMaskEnabled) {
      setFrontCollarRendered(null);
      return;
    }
    const outfitFrame = applyOutfitFitToFrame(selected.outfitFrame, currentFit);
    const collarFrame = selected.collarFrame ? applyOutfitFitToFrame(selected.collarFrame, currentFit) : undefined;
    void renderFrontCollarMaskedLayer({
      outfitUrl: outfitRuntimeUrl,
      outfitFrame,
      collarUrl: collarRuntimeUrl,
      collarFrame,
      polygonBase: currentNeckline.frontCollarPolygon,
      strokesBase: currentNeckline.frontCollarStrokes,
      fit: currentFit,
      includeOverlay: visualDebug.showFrontCollarMask || editTool.startsWith('front-collar'),
      overlayOpacity: maskOverlayOpacity,
    }).then((result) => {
      if (active) setFrontCollarRendered(result);
    }).catch(() => {
      if (active) setFrontCollarRendered(null);
    });
    return () => { active = false; };
  }, [
    collarRuntimeUrl,
    currentFit,
    currentNeckline?.frontCollarMaskEnabled,
    currentNeckline?.frontCollarPolygon,
    currentNeckline?.frontCollarStrokes,
    editTool,
    maskOverlayOpacity,
    outfitRuntimeUrl,
    selected,
    visualDebug.showFrontCollarMask,
  ]);

  const unsavedDraftCount = useMemo(() => {
    let count = 0;
    for (const [key, draft] of Object.entries(draftFits)) {
      const saved = savedFits[key];
      const tpl = avatarManifest.templates[draft.templateId];
      const compareTo = saved ?? (tpl ? defaultOutfitFit(draft.assetId, draft.templateId, tpl) : undefined);
      if (compareTo && !fitEquals(draft, compareTo)) count++;
    }
    return count;
  }, [draftFits, savedFits]);

  const savedFitCount = Object.keys(savedFits).length;
  const savedNecklineCount = Object.keys(savedNecklines).length;
  const approvedReviewCount = useMemo(
    () => Object.values(savedReviews).filter((r) => r.status === 'anatomy-approved').length,
    [savedReviews],
  );
  const savedReviewCount = Object.keys(savedReviews).length;
  const currentHistory = activeKey ? (historyByKey[activeKey] ?? { past: [], future: [] }) : { past: [], future: [] };
  const currentNecklineHistory = activeKey ? (necklineHistoryByKey[activeKey] ?? { past: [], future: [] }) : { past: [], future: [] };

  // --- Transform Fit draft & history callbacks ---
  const previewDraft = useCallback((next: OutfitFitConfig) => {
    const key = outfitFitKey(next.templateId, next.assetId);
    setDraftFits((prev) => ({ ...prev, [key]: next }));
  }, []);

  const commitDraft = useCallback((next: OutfitFitConfig) => {
    const key = outfitFitKey(next.templateId, next.assetId);
    setDraftFits((prevDrafts) => {
      const prevFit = prevDrafts[key] ?? savedFits[key]
        ?? (avatarManifest.templates[next.templateId] ? defaultOutfitFit(next.assetId, next.templateId, avatarManifest.templates[next.templateId]!) : next);
      if (!fitEquals(prevFit, next)) {
        setHistoryByKey((prevHist) => {
          const entry = prevHist[key] ?? { past: [], future: [] };
          return { ...prevHist, [key]: { past: [...entry.past.slice(-49), prevFit], future: [] } };
        });
      }
      return { ...prevDrafts, [key]: next };
    });
    setSaveMessage(null);
  }, [savedFits]);

  const beginSliderGesture = useCallback(() => {
    if (!activeKey || !currentFit) return;
    if (!dragSnapshotRef.current || dragSnapshotRef.current.key !== activeKey) {
      dragSnapshotRef.current = { key: activeKey, fit: currentFit };
    }
  }, [activeKey, currentFit]);

  const endSliderGesture = useCallback(() => {
    const snapshot = dragSnapshotRef.current;
    dragSnapshotRef.current = null;
    if (!snapshot || snapshot.key !== activeKey || !currentFit) return;
    if (fitEquals(snapshot.fit, currentFit)) return;
    setHistoryByKey((prevHist) => {
      const entry = prevHist[activeKey] ?? { past: [], future: [] };
      return { ...prevHist, [activeKey]: { past: [...entry.past.slice(-49), snapshot.fit], future: [] } };
    });
    setSaveMessage(null);
  }, [activeKey, currentFit]);

  const handleUndo = useCallback(() => {
    if (!activeKey || !currentFit) return;
    const hist = historyByKey[activeKey];
    if (!hist || hist.past.length === 0) return;
    const previous = hist.past[hist.past.length - 1]!;
    setHistoryByKey((prev) => ({
      ...prev,
      [activeKey]: { past: hist.past.slice(0, -1), future: [currentFit, ...hist.future.slice(0, 49)] },
    }));
    setDraftFits((prev) => ({ ...prev, [activeKey]: previous }));
    setSaveMessage(null);
  }, [activeKey, currentFit, historyByKey]);

  const handleRedo = useCallback(() => {
    if (!activeKey || !currentFit) return;
    const hist = historyByKey[activeKey];
    if (!hist || hist.future.length === 0) return;
    const next = hist.future[0]!;
    setHistoryByKey((prev) => ({
      ...prev,
      [activeKey]: { past: [...hist.past.slice(-49), currentFit], future: hist.future.slice(1) },
    }));
    setDraftFits((prev) => ({ ...prev, [activeKey]: next }));
    setSaveMessage(null);
  }, [activeKey, currentFit, historyByKey]);

  // --- Neckline & Occlusion draft & history callbacks ---
  const previewNecklineDraft = useCallback((next: OutfitNecklineConfig) => {
    const key = outfitFitKey(next.templateId, next.assetId);
    setDraftNecklines((prev) => ({ ...prev, [key]: next }));
  }, []);

  const commitNecklineDraft = useCallback((next: OutfitNecklineConfig, explicitPrev?: OutfitNecklineConfig) => {
    const key = outfitFitKey(next.templateId, next.assetId);
    setDraftNecklines((prevDrafts) => {
      const prevCfg = explicitPrev ?? prevDrafts[key] ?? savedNecklines[key] ?? defaultOutfitNecklineConfig(next.assetId, next.templateId);
      if (!necklineConfigEquals(prevCfg, next)) {
        setNecklineHistoryByKey((prevHist) => {
          const entry = prevHist[key] ?? { past: [], future: [] };
          return { ...prevHist, [key]: { past: [...entry.past.slice(-49), prevCfg], future: [] } };
        });
      }
      return { ...prevDrafts, [key]: next };
    });
    setNecklineMessage(null);
  }, [savedNecklines]);

  const beginNecklineSlider = useCallback(() => {
    if (!activeKey || !currentNeckline) return;
    if (!neckSliderSnapshotRef.current || neckSliderSnapshotRef.current.key !== activeKey) {
      neckSliderSnapshotRef.current = { key: activeKey, cfg: currentNeckline };
    }
  }, [activeKey, currentNeckline]);

  const endNecklineSlider = useCallback(() => {
    const snap = neckSliderSnapshotRef.current;
    neckSliderSnapshotRef.current = null;
    if (!snap || snap.key !== activeKey || !currentNeckline) return;
    if (necklineConfigEquals(snap.cfg, currentNeckline)) return;
    setNecklineHistoryByKey((prevHist) => {
      const entry = prevHist[activeKey] ?? { past: [], future: [] };
      return { ...prevHist, [activeKey]: { past: [...entry.past.slice(-49), snap.cfg], future: [] } };
    });
    setNecklineMessage(null);
  }, [activeKey, currentNeckline]);

  const handleNecklineUndo = useCallback(() => {
    if (!activeKey || !currentNeckline) return;
    const hist = necklineHistoryByKey[activeKey];
    if (!hist || hist.past.length === 0) return;
    const previous = hist.past[hist.past.length - 1]!;
    setNecklineHistoryByKey((prev) => ({
      ...prev,
      [activeKey]: { past: hist.past.slice(0, -1), future: [currentNeckline, ...hist.future.slice(0, 49)] },
    }));
    setDraftNecklines((prev) => ({ ...prev, [activeKey]: previous }));
    setNecklineMessage(null);
  }, [activeKey, currentNeckline, necklineHistoryByKey]);

  const handleNecklineRedo = useCallback(() => {
    if (!activeKey || !currentNeckline) return;
    const hist = necklineHistoryByKey[activeKey];
    if (!hist || hist.future.length === 0) return;
    const next = hist.future[0]!;
    setNecklineHistoryByKey((prev) => ({
      ...prev,
      [activeKey]: { past: [...hist.past.slice(-49), currentNeckline], future: hist.future.slice(1) },
    }));
    setDraftNecklines((prev) => ({ ...prev, [activeKey]: next }));
    setNecklineMessage(null);
  }, [activeKey, currentNeckline, necklineHistoryByKey]);

  // Keyboard shortcuts: when editing neckline/front collar, Ctrl+Z/Y controls Neckline Undo/Redo; otherwise Transform Undo/Redo!
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        if (editTool !== 'none' || currentNecklineHistory.past.length > 0 && currentHistory.past.length === 0) handleNecklineUndo();
        else handleUndo();
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        if (editTool !== 'none' || currentNecklineHistory.future.length > 0 && currentHistory.future.length === 0) handleNecklineRedo();
        else handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentHistory.future.length, currentHistory.past.length, currentNecklineHistory.future.length, currentNecklineHistory.past.length, editTool, handleNecklineRedo, handleNecklineUndo, handleRedo, handleUndo]);

  // --- Persistence handlers ---
  const persistFitStore = useCallback(async (nextFits: Record<string, OutfitFitConfig>, successText: string) => {
    setIsSaving(true);
    setSaveMessage(null);
    const payload: OutfitFitStore = { version: 1, fits: nextFits };
    try { window.localStorage.setItem(outfitFitLocalBackupKey, JSON.stringify(payload)); } catch {}
    try {
      const response = await fetch(outfitFitApiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setSavedFits(nextFits);
      setSaveMessage({ kind: 'ok', text: `${successText} (${outfitFitStoragePath})` });
    } catch {
      setSavedFits(nextFits);
      setSaveMessage({ kind: 'warn', text: 'Dev save endpoint unavailable — saved locally. Use Export JSON to persist.' });
    } finally {
      setIsSaving(false);
    }
  }, []);

  const persistReviewStore = useCallback(async (nextReviews: Record<string, OutfitAnatomyReviewRecord>, successText: string) => {
    setIsSavingReview(true);
    setReviewMessage(null);
    const payload: OutfitAnatomyReviewStore = { version: 1, reviews: nextReviews };
    try { window.localStorage.setItem(outfitAnatomyReviewLocalBackupKey, JSON.stringify(payload)); } catch {}
    try {
      const response = await fetch(outfitAnatomyReviewApiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setSavedReviews(nextReviews);
      setReviewMessage({ kind: 'ok', text: `${successText} (${outfitAnatomyReviewStoragePath})` });
    } catch {
      setSavedReviews(nextReviews);
      setReviewMessage({ kind: 'warn', text: 'Dev review endpoint unavailable — saved locally. Use Export Reviews.' });
    } finally {
      setIsSavingReview(false);
    }
  }, []);

  const persistNecklineStore = useCallback(async (nextNecklines: Record<string, OutfitNecklineConfig>, successText: string) => {
    setIsSavingNeckline(true);
    setNecklineMessage(null);
    const payload: OutfitNecklineStore = { version: 1, necklines: nextNecklines };
    try { window.localStorage.setItem(outfitNecklineLocalBackupKey, JSON.stringify(payload)); } catch {}
    try {
      const response = await fetch(outfitNecklineApiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setSavedNecklines(nextNecklines);
      setNecklineMessage({ kind: 'ok', text: `${successText} (${outfitNecklineStoragePath})` });
    } catch {
      setSavedNecklines(nextNecklines);
      setNecklineMessage({ kind: 'warn', text: 'Dev neckline endpoint unavailable — saved locally. Use Export JSON.' });
    } finally {
      setIsSavingNeckline(false);
    }
  }, []);

  const handleSaveCurrentFit = useCallback(() => {
    if (!activeKey || !currentFit || !baselineFit) return;
    const nextSaved = { ...savedFits };
    if (isDefaultOutfitFit(currentFit, baselineFit)) delete nextSaved[activeKey];
    else nextSaved[activeKey] = { ...currentFit, updatedAt: new Date().toISOString() };
    setDraftFits((prev) => { const c = { ...prev }; delete c[activeKey]; return c; });
    void persistFitStore(nextSaved, `Saved fit for ${selected?.label ?? currentFit.assetId}`);
  }, [activeKey, baselineFit, currentFit, persistFitStore, savedFits, selected?.label]);

  const handleSaveAllDrafts = useCallback(() => {
    const nextSaved = { ...savedFits };
    for (const [key, draft] of Object.entries(draftFits)) {
      const tpl = avatarManifest.templates[draft.templateId];
      const base = tpl ? defaultOutfitFit(draft.assetId, draft.templateId, tpl) : undefined;
      if (base && isDefaultOutfitFit(draft, base)) delete nextSaved[key];
      else nextSaved[key] = { ...draft, updatedAt: new Date().toISOString() };
    }
    setDraftFits({});
    void persistFitStore(nextSaved, 'Saved all pending outfit fits');
  }, [draftFits, persistFitStore, savedFits]);

  const handleSaveCurrentNeckline = useCallback(() => {
    if (!activeKey || !currentNeckline) return;
    const nextSaved = { ...savedNecklines };
    if (isNecklineConfigEmpty(currentNeckline)) delete nextSaved[activeKey];
    else nextSaved[activeKey] = { ...currentNeckline, updatedAt: new Date().toISOString() };
    setDraftNecklines((prev) => { const c = { ...prev }; delete c[activeKey]; return c; });
    void persistNecklineStore(nextSaved, `Saved neckline config for ${selected?.label ?? currentNeckline.assetId}`);
  }, [activeKey, currentNeckline, persistNecklineStore, savedNecklines, selected?.label]);

  const handleResetCurrentNeckline = useCallback(() => {
    if (!defaultNeckline) return;
    commitNecklineDraft(defaultNeckline);
    setSelectedNecklinePoint(null);
    setSelectedFrontPoint(null);
    setEditTool('none');
  }, [commitNecklineDraft, defaultNeckline]);

  const handleCopyNeckline = useCallback(() => {
    if (!currentNeckline) return;
    const { assetId: _a, templateId: _t, updatedAt: _u, ...rest } = currentNeckline;
    setNecklineClipboard(rest);
    try { void navigator.clipboard?.writeText(JSON.stringify(rest, null, 2)); } catch {}
    setNecklineMessage({ kind: 'ok', text: `Copied neckline configuration from ${selected?.label ?? currentNeckline.assetId}.` });
  }, [currentNeckline, selected?.label]);

  const handlePasteNeckline = useCallback(() => {
    if (!necklineClipboard || !selected || !templateId) return;
    commitNecklineDraft({
      ...necklineClipboard,
      assetId: selected.id,
      templateId,
    });
    setNecklineMessage({ kind: 'ok', text: `Pasted neckline configuration onto ${selected.label} (click Save Neckline to persist).` });
  }, [commitNecklineDraft, necklineClipboard, selected, templateId]);

  const handleExportNecklinesJson = useCallback(() => {
    const merged: Record<string, OutfitNecklineConfig> = { ...savedNecklines };
    for (const [key, draft] of Object.entries(draftNecklines)) {
      if (isNecklineConfigEmpty(draft)) delete merged[key];
      else merged[key] = draft;
    }
    const payload: OutfitNecklineStore = { version: 1, necklines: merged };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'outfitNecklineOverrides.json';
    link.click();
    URL.revokeObjectURL(url);
    setNecklineMessage({ kind: 'ok', text: `Exported ${Object.keys(merged).length} neckline configuration(s) as JSON.` });
  }, [draftNecklines, savedNecklines]);

  const handleImportNecklinesJson = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void file.text().then((text) => {
      const imported = sanitizeOutfitNecklineStore(JSON.parse(text));
      const merged = { ...savedNecklines, ...imported.necklines };
      setDraftNecklines({});
      void persistNecklineStore(merged, `Imported ${Object.keys(imported.necklines).length} neckline configuration(s)`);
    }).catch((error: unknown) => {
      setNecklineMessage({ kind: 'error', text: `Failed to import neckline JSON: ${String(error)}` });
    });
  }, [persistNecklineStore, savedNecklines]);

  const handleResetFit = useCallback(() => {
    if (!baselineFit) return;
    commitDraft(baselineFit);
  }, [baselineFit, commitDraft]);

  const handleReviewChange = (status: OutfitAnatomyReviewStatus, note: string) => {
    if (!activeKey || !selected || !templateId) return;
    setDraftReviews((prev) => ({
      ...prev,
      [activeKey]: { assetId: selected.id, templateId, status, ...(note.trim() ? { note } : {}) },
    }));
    setReviewMessage(null);
  };

  const handleSaveReviewStatus = useCallback(() => {
    if (!activeKey || !selected || !templateId) return;
    const nextReviews = { ...savedReviews };
    const trimmedNote = currentReviewNote.trim();
    if (currentReviewStatus === 'pending-review' && !trimmedNote) delete nextReviews[activeKey];
    else nextReviews[activeKey] = {
      assetId: selected.id,
      templateId,
      status: currentReviewStatus,
      ...(trimmedNote ? { note: trimmedNote } : {}),
      updatedAt: new Date().toISOString(),
    };
    setDraftReviews((prev) => { const c = { ...prev }; delete c[activeKey]; return c; });
    void persistReviewStore(nextReviews, `Saved status "${anatomyReviewStatusLabels[currentReviewStatus]}" for ${selected.label}`);
  }, [activeKey, currentReviewNote, currentReviewStatus, persistReviewStore, savedReviews, selected, templateId]);

  const handleExportJson = useCallback(() => {
    const merged: Record<string, OutfitFitConfig> = { ...savedFits };
    for (const [key, draft] of Object.entries(draftFits)) {
      const tpl = avatarManifest.templates[draft.templateId];
      const base = tpl ? defaultOutfitFit(draft.assetId, draft.templateId, tpl) : undefined;
      if (base && isDefaultOutfitFit(draft, base)) delete merged[key];
      else merged[key] = draft;
    }
    const payload: OutfitFitStore = { version: 1, fits: merged };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'outfitFitOverrides.json';
    link.click();
    URL.revokeObjectURL(url);
    setSaveMessage({ kind: 'ok', text: `Exported ${Object.keys(merged).length} outfit fit configuration(s) as JSON.` });
  }, [draftFits, savedFits]);

  const handleImportJson = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void file.text().then((text) => {
      const imported = sanitizeOutfitFitStore(JSON.parse(text));
      const merged = { ...savedFits, ...imported.fits };
      setDraftFits({});
      void persistFitStore(merged, `Imported ${Object.keys(imported.fits).length} outfit fit configuration(s)`);
    }).catch((error: unknown) => {
      setSaveMessage({ kind: 'error', text: `Failed to import JSON: ${String(error)}` });
    });
  }, [persistFitStore, savedFits]);

  const handleExportReviewsJson = useCallback(() => {
    const merged: Record<string, OutfitAnatomyReviewRecord> = { ...savedReviews, ...draftReviews };
    const payload: OutfitAnatomyReviewStore = { version: 1, reviews: merged };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'outfitAnatomyReviews.json';
    link.click();
    URL.revokeObjectURL(url);
    setReviewMessage({ kind: 'ok', text: `Exported ${Object.keys(merged).length} anatomy review record(s).` });
  }, [draftReviews, savedReviews]);

  const handleImportReviewsJson = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void file.text().then((text) => {
      const imported = sanitizeAnatomyReviewStore(JSON.parse(text));
      const merged = { ...savedReviews, ...imported.reviews };
      setDraftReviews({});
      void persistReviewStore(merged, `Imported ${Object.keys(imported.reviews).length} anatomy review record(s)`);
    }).catch((error: unknown) => {
      setReviewMessage({ kind: 'error', text: `Failed to import reviews JSON: ${String(error)}` });
    });
  }, [persistReviewStore, savedReviews]);

  const updateOffset = (axis: 'offsetX' | 'offsetY', value: number, live: boolean) => {
    if (!currentFit) return;
    const next: OutfitFitConfig = { ...currentFit, [axis]: clampFitOffset(value) };
    if (live) previewDraft(next);
    else commitDraft(next);
  };

  const updateScaleAxis = (axis: 'scaleX' | 'scaleY', value: number, live: boolean) => {
    if (!currentFit) return;
    const nextVal = clampFitScale(value);
    let nextX = axis === 'scaleX' ? nextVal : currentFit.scaleX;
    let nextY = axis === 'scaleY' ? nextVal : currentFit.scaleY;
    if (lockAspectRatio) {
      const ratio = currentFit.scaleX > 0 ? currentFit.scaleY / currentFit.scaleX : 1;
      if (axis === 'scaleX') nextY = clampFitScale(nextVal * ratio);
      else nextX = clampFitScale(ratio > 0 ? nextVal / ratio : nextVal);
    }
    const next: OutfitFitConfig = { ...currentFit, scaleX: nextX, scaleY: nextY };
    if (live) previewDraft(next);
    else commitDraft(next);
  };

  const updateUniformScale = (value: number, live: boolean) => {
    if (!currentFit) return;
    const target = clampFitScale(value);
    const currentUniform = (currentFit.scaleX + currentFit.scaleY) / 2;
    const factor = currentUniform > 0 ? target / currentUniform : 1;
    const next: OutfitFitConfig = lockAspectRatio
      ? { ...currentFit, scaleX: clampFitScale(currentFit.scaleX * factor), scaleY: clampFitScale(currentFit.scaleY * factor) }
      : { ...currentFit, scaleX: target, scaleY: target };
    if (live) previewDraft(next);
    else commitDraft(next);
  };

  const updatePivot = (axis: 'pivotX' | 'pivotY', value: number) => {
    if (!currentFit || !template) return;
    const max = axis === 'pivotX' ? template.size[0] : template.size[1];
    commitDraft({ ...currentFit, [axis]: clampFitPivot(value, max) });
  };

  const resetPivotToNeck = () => {
    if (!currentFit || !template) return;
    const [nx, ny] = template.anchors.neck;
    commitDraft({ ...currentFit, pivotX: nx, pivotY: ny });
  };

  const stepZoom = (delta: number) => {
    setActualSize(false);
    setZoomPercent((curr) => {
      const idx = zoomSteps.findIndex((step) => step >= curr);
      const baseIdx = idx === -1 ? zoomSteps.length - 1 : idx;
      const nextIdx = Math.min(zoomSteps.length - 1, Math.max(0, baseIdx + delta));
      return zoomSteps[nextIdx]!;
    });
  };

  // --- Brush stroke handlers for Front Collar Mask ---
  const handleBeginStroke = (stroke: FrontCollarBrushStroke) => {
    if (!activeKey || !currentNeckline) return;
    activeStrokeSnapshotRef.current = { key: activeKey, cfg: currentNeckline };
    previewNecklineDraft({
      ...currentNeckline,
      frontCollarMaskEnabled: true,
      frontCollarStrokes: [...currentNeckline.frontCollarStrokes, stroke],
    });
  };

  const handleAppendStroke = (basePoint: AvatarPoint) => {
    if (!currentNeckline || currentNeckline.frontCollarStrokes.length === 0) return;
    const last = currentNeckline.frontCollarStrokes[currentNeckline.frontCollarStrokes.length - 1]!;
    const prevPt = last.points[last.points.length - 1];
    if (prevPt && Math.hypot(basePoint[0] - prevPt[0], basePoint[1] - prevPt[1]) < 4) return;
    const updatedLast: FrontCollarBrushStroke = { ...last, points: [...last.points, basePoint] };
    previewNecklineDraft({
      ...currentNeckline,
      frontCollarStrokes: [...currentNeckline.frontCollarStrokes.slice(0, -1), updatedLast],
    });
  };

  const handleEndStroke = () => {
    const snap = activeStrokeSnapshotRef.current;
    activeStrokeSnapshotRef.current = null;
    if (!snap || snap.key !== activeKey || !currentNeckline) return;
    commitNecklineDraft(currentNeckline, snap.cfg);
  };

  const isMatureOrElder = stage === 'mature' || stage === 'elder';
  const gray = isMatureOrElder ? portraitAging(age, stage, appearance).gray : 0;

  // Build all 3 comparison scenes (Original Auto Fit, Saved Manual Fit, Neckline Corrected Fit)
  const effectiveVisibility: LayerVisibilityState = {
    ...visibility,
    neckExtension: visibility.neckExtension && visualDebug.showNeckExtension,
    upperBody: visibility.upperBody && visualDebug.showUpperBody,
  };

  const originalAutoComposed = selected && templateId && baselineFit
    ? buildPreviewOutfitScene({
      templateId, appearance, age, entry: selected, sourceFor, fit: baselineFit,
      anatomyProfile, enablePhase2Anatomy: false,
    })
    : undefined;

  const savedManualFit = savedFitForSelected ?? currentFit ?? baselineFit;
  const savedManualComposed = selected && templateId && savedManualFit
    ? buildPreviewOutfitScene({
      templateId, appearance, age, entry: selected, sourceFor, fit: savedManualFit,
      anatomyProfile, enablePhase2Anatomy: false,
    })
    : undefined;

  const necklineCorrectedComposed = selected && templateId && currentFit
    ? buildPreviewOutfitScene({
      templateId, appearance, age, entry: selected, sourceFor, fit: currentFit,
      anatomyProfile, enablePhase2Anatomy: true, basisFit: savedFitForSelected,
      necklineConfig: currentNeckline,
      dynamicNeckExt,
      frontCollarMaskedUrl: frontCollarRendered?.dataUrl ?? null,
      showRearCollar: visualDebug.showRearCollar,
    })
    : undefined;

  const sceneMap: Record<PreviewRenderMode, typeof necklineCorrectedComposed> = {
    'original-auto': originalAutoComposed,
    'saved-manual': savedManualComposed,
    'neckline-corrected': necklineCorrectedComposed,
  };

  const effectiveCanvasMode: PreviewRenderMode = peekingBefore ? 'original-auto' : canvasMode;
  const activeComposed = sceneMap[effectiveCanvasMode];
  const fullScene = activeComposed?.scene;
  const visibleScene = fullScene ? filterSceneByVisibility(fullScene, effectiveVisibility) : undefined;
  const visibleSceneMap: Record<PreviewRenderMode, AvatarScene<string> | undefined> = {
    'original-auto': originalAutoComposed ? filterSceneByVisibility(originalAutoComposed.scene, effectiveVisibility) : undefined,
    'saved-manual': savedManualComposed ? filterSceneByVisibility(savedManualComposed.scene, effectiveVisibility) : undefined,
    'neckline-corrected': necklineCorrectedComposed ? filterSceneByVisibility(necklineCorrectedComposed.scene, effectiveVisibility) : undefined,
  };

  // Transparent Gap Highlighter computation (only runs when Highlight Transparent Gaps is toggled ON!)
  const customNecklineCanvasPts = useMemo(
    () => (currentNeckline?.necklineMaskEnabled && currentNeckline.necklineMaskPoints.length >= 3 && currentFit
      ? baseToCanvasPolygon(currentNeckline.necklineMaskPoints, currentFit)
      : undefined),
    [currentFit, currentNeckline?.necklineMaskEnabled, currentNeckline?.necklineMaskPoints],
  );

  useEffect(() => {
    let active = true;
    if (!visualDebug.highlightTransparentGaps || !visibleScene || !template) {
      setGapHighlight(null);
      return;
    }
    const chinKeepY = template.anchors.chin[1] + 2;
    const layerInputs = visibleScene.layers
      .filter(({ slot }) => slot === 'outfit' || slot === 'upperBody' || slot === 'head' || slot === 'collar')
      .map((layer) => ({
        url: layer.source,
        frame: layer.frame,
        slot: layer.slot,
        clipPolygon: layer.slot === 'head' && activeComposed?.usesCustomNecklineMask
          ? customNecklineCanvasPts
          : layer.clipShape,
        chinKeepY: layer.slot === 'head' && activeComposed?.usesCustomNecklineMask ? chinKeepY : undefined,
      }));
    void renderTransparentGapOverlay({
      layers: layerInputs,
      chinY: template.anchors.chin[1],
      collarY: template.anchors.leftCollar[1],
    }).then((res) => {
      if (active) setGapHighlight(res);
    }).catch(() => {
      if (active) setGapHighlight(null);
    });
    return () => { active = false; };
  }, [
    activeComposed?.usesCustomNecklineMask,
    customNecklineCanvasPts,
    template,
    visibleScene,
    visualDebug.highlightTransparentGaps,
  ]);

  if (!templateId || !template) {
    return <section className="panel outfit-review-empty">
      <header className="panel-header"><h2>Outfit Fit Editor unavailable</h2></header>
      <p className="problem">Select Male or Female to calibrate age-specific PNG outfits.</p>
    </section>;
  }

  const [width, height] = template.size;
  const visibleErrors = fullScene ? imageErrors.filter((id) => fullScene.layers.some((layer) => layer.id === id)) : [];
  const effectiveTechStatus: OutfitReviewStatus = !selected
    ? 'incompatible'
    : (necklineCorrectedComposed && (necklineCorrectedComposed.missingDeps.length > 0 || visibleErrors.length > 0))
      ? 'missing-dependency'
      : selected.status;

  const originalGarmentUrl = selected
    ? (showNormalized && selected.normalizedSourceFile
      ? sourceFor(selected.normalizedSourceFile)
      : garmentSourceFor(selected.sourceFile))
    : undefined;

  const selectedBg = backgroundChoices.find((item) => item.id === bgChoice);
  const artboardBg = bgChoice === 'checker'
    ? undefined
    : bgChoice === 'scene'
      ? (visibleScene?.background ?? '#edf4fa')
      : selectedBg?.color;

  const hasUpperBody = Boolean((anatomyProfile?.upperBody ?? selected?.upperBody) && adultFemaleTemplates.has(templateId));
  const hasNeckExtension = Boolean(
    !hasUpperBody && (currentNeckline?.neckExtensionEnabled || anatomyProfile?.neckExtension),
  );
  const hasFrontCollar = Boolean(selected?.collarFile || currentNeckline?.frontCollarMaskEnabled);
  const outfitSlotOpacity = outfitOpacity < 100
    ? { outfit: outfitOpacity / 100, collar: outfitOpacity / 100 }
    : undefined;
  const uniformScaleValue = currentFit ? roundFitValue((currentFit.scaleX + currentFit.scaleY) / 2, 4) : 1;
  const shoulderSpec = templateShoulderGuides[templateId];
  const catalog = avatarManifest.catalog[templateId];

  const activeHeadClipUrl = activeComposed?.usesCustomNecklineMask && customNecklineCanvasPts
    ? { head: `url(#${headClipId})` }
    : undefined;
  const correctedHeadClipUrl = necklineCorrectedComposed?.usesCustomNecklineMask && customNecklineCanvasPts
    ? { head: `url(#${headClipId})` }
    : undefined;

  const chinKeepRatio = Math.min(1, Math.max(0, (template.anchors.chin[1] + 2) / height));

  const stepOutfit = (delta: number) => {
    if (!available.length) return;
    const nextIdx = (currentIndex + delta + available.length) % available.length;
    setSelectedId(available[nextIdx]!.id);
    setShowNormalized(false);
    setPeekingBefore(false);
    setSelectedNecklinePoint(null);
    setSelectedFrontPoint(null);
    setSaveMessage(null);
    setReviewMessage(null);
    setNecklineMessage(null);
  };

  const jumpToBrownJacket = () => {
    const brown = outfitPreviewCatalog.find((e) => e.id === 'preview:wardrobe:adult-male:brown-jacket');
    if (!brown) return;
    setCategory('wardrobe');
    setNecklineFilter('all');
    setSelectedId(brown.id);
    setShowNormalized(false);
    setPeekingBefore(false);
    setSelectedNecklinePoint(null);
    setSelectedFrontPoint(null);
  };

  const renderSelectOption = (item: PreviewOutfitEntry) => {
    const key = outfitFitKey(templateId, item.id);
    const hasFitDraft = Boolean(draftFits[key] && !fitEquals(draftFits[key]!, savedFits[key] ?? defaultOutfitFit(item.id, templateId, template)));
    const hasFitSaved = Boolean(savedFits[key]);
    const hasNeckSaved = Boolean(savedNecklines[key] && hasAnyActiveNecklineOverride(savedNecklines[key]));
    const rev = savedReviews[key]?.status;
    const prof = outfitAnatomyProfiles[key];
    const fitTag = hasFitDraft ? ' *' : hasFitSaved ? ' ●' : '';
    const neckTag = hasNeckSaved ? ' ◐' : '';
    const revTag = rev === 'anatomy-approved'
      ? ' ✓'
      : rev && rev !== 'pending-review'
        ? ' !'
        : prof && prof.advisory !== 'ready-for-review'
          ? ' ⚠'
          : '';
    return (
      <option key={item.id} value={item.id}>
        {item.label}{item.neckline !== 'unspecified' ? ` (${item.neckline})` : ''}{prof?.upperBody ? ' · Upper body' : ''}{fitTag}{neckTag}{revTag}
      </option>
    );
  };

  const artboardWidthStyle = actualSize ? `${width}px` : `${zoomPercent}%`;

  const renderAnatomyOverlays = () => {
    const chin = template.anchors.chin;
    const neck = template.anchors.neck;
    const leftCollar = template.anchors.leftCollar;
    const rightCollar = template.anchors.rightCollar;
    const pivotX = currentFit?.pivotX ?? neck[0];
    const pivotY = currentFit?.pivotY ?? neck[1];

    const showPolygonSvg = anatomyOverlays.neckCoverage
      || anatomyOverlays.necklineAperture
      || anatomyOverlays.upperBodyOverlay;

    const headLayer = visibleScene?.layers.find(({ slot }) => slot === 'head');
    const outfitLayer = visibleScene?.layers.find(({ slot }) => slot === 'outfit');
    const collarLayer = visibleScene?.layers.find(({ slot }) => slot === 'collar');

    return <>
      {/* Original Base Head Neck Debug Ghost (when Show Original Neck is checked) */}
      {visualDebug.showOriginalNeck && headSkinUrl && (
        <img
          src={headSkinUrl}
          alt=""
          draggable={false}
          className="original-neck-debug-ghost"
        />
      )}

      {/* Transparent Gap Highlighter Overlay */}
      {visualDebug.highlightTransparentGaps && gapHighlight && (
        <img
          src={gapHighlight.dataUrl}
          alt=""
          draggable={false}
          className="gap-highlight-overlay"
        />
      )}

      {/* Layer bounds (Show Bounds + Show Anatomy Bounds) */}
      {(guides.bounds || visualDebug.showAnatomyBounds) && visibleScene && <div className="guides" aria-hidden="true">
        {guides.bounds && visibleScene.layers.filter(({ slot }) => slot !== 'head').map(({ id, frame, slot }) => (
          <span
            key={id}
            className={`component-bounds${slot === 'outfit' ? ' component-bounds--outfit' : slot === 'collar' ? ' component-bounds--collar' : ''}`}
            style={avatarFramePercent(frame, visibleScene.template)}
            title={slotLabels[slot]}
          />
        ))}
        {visualDebug.showAnatomyBounds && <>
          {headLayer && <span className="anatomy-bound anatomy-bound--head" style={avatarFramePercent(headLayer.frame, template)} title="Base Head Bounds" />}
          {activeComposed?.activeUpperBodyFrame && (
            <span className="anatomy-bound anatomy-bound--upper" style={avatarFramePercent(activeComposed.activeUpperBodyFrame, template)} title="Female Upper Body Bounds" />
          )}
          {activeComposed?.activeNeckExtensionFrame && (
            <span className="anatomy-bound anatomy-bound--ext" style={avatarFramePercent(activeComposed.activeNeckExtensionFrame, template)} title="Neck Extension Bounds" />
          )}
          {outfitLayer && <span className="anatomy-bound anatomy-bound--outfit" style={avatarFramePercent(outfitLayer.frame, template)} title="Outfit Bounds" />}
          {collarLayer && <span className="anatomy-bound anatomy-bound--collar" style={avatarFramePercent(collarLayer.frame, template)} title="Front Collar Bounds" />}
        </>}
      </div>}

      {/* Phase 2 SVG vector anatomy overlays */}
      {showPolygonSvg && activeComposed && (
        <svg className="anatomy-svg-overlay" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          {anatomyOverlays.neckCoverage && (
            <rect
              x={leftCollar[0] - 18}
              y={chin[1] + 10}
              width={(rightCollar[0] - leftCollar[0]) + 36}
              height={Math.max(40, (shoulderSpec.shoulderY - chin[1]))}
              fill="rgba(16, 185, 129, 0.14)"
              stroke="#059669"
              strokeWidth="4"
              strokeDasharray="14 8"
            />
          )}
          {anatomyOverlays.necklineAperture && activeComposed.activeNeckAperture && (
            <polygon
              points={pointsToSvgString(activeComposed.activeNeckAperture)}
              fill="rgba(37, 99, 235, 0.10)"
              stroke="#2563eb"
              strokeWidth="5"
              strokeDasharray="16 8"
            />
          )}
          {anatomyOverlays.upperBodyOverlay && activeComposed.activeExposedSkin && <>
            <polygon
              points={pointsToSvgString(activeComposed.activeExposedSkin)}
              fill="rgba(147, 51, 234, 0.16)"
              stroke="#9333ea"
              strokeWidth="5"
              strokeDasharray="16 8"
            />
            {anatomyProfile?.upperBody && (
              <line
                x1={0}
                y1={anatomyProfile.upperBody.neckJoin}
                x2={width}
                y2={anatomyProfile.upperBody.neckJoin}
                stroke="#9333ea"
                strokeWidth="4"
                strokeDasharray="10 6"
              />
            )}
          </>}
        </svg>
      )}

      {/* Template anatomy guide lines & anchor pins */}
      <div className="guides" aria-hidden="true">
        {guides.centerLine && (
          <div className="centerline guide-centerline" style={{ left: `${neck[0] / width * 100}%` }} />
        )}
        {guides.necklineGuide && <>
          <div className="guide-neckline" style={{ top: `${neck[1] / height * 100}%` }} />
          <div
            className="guide-collar-span"
            style={{
              left: `${Math.min(leftCollar[0], rightCollar[0]) / width * 100}%`,
              width: `${Math.abs(rightCollar[0] - leftCollar[0]) / width * 100}%`,
              top: `${((leftCollar[1] + rightCollar[1]) / 2) / height * 100}%`,
            }}
          />
        </>}
        {guides.shoulderGuides && <>
          <div className="guide-shoulder-v" style={{ left: `${shoulderSpec.leftX / width * 100}%` }} />
          <div className="guide-shoulder-v" style={{ left: `${shoulderSpec.rightX / width * 100}%` }} />
          <div
            className="guide-shoulder-h"
            style={{
              left: `${shoulderSpec.leftX / width * 100}%`,
              width: `${(shoulderSpec.rightX - shoulderSpec.leftX) / width * 100}%`,
              top: `${shoulderSpec.shoulderY / height * 100}%`,
            }}
          />
        </>}
        {guides.anchors && allAnchors.map((key, index) => {
          const [x, y] = template.anchors[key];
          return <span key={key} className="marker" style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }} title={anchorLabels[key]}>
            {index + 1}
          </span>;
        })}
        {guides.chinAnchor && (
          <span
            className="anchor-pin anchor-pin--chin"
            style={{ left: `${chin[0] / width * 100}%`, top: `${chin[1] / height * 100}%` }}
            title={`Chin (${chin[0]}, ${chin[1]})`}
          >C</span>
        )}
        {guides.collarAnchors && <>
          <span
            className="anchor-pin anchor-pin--collar"
            style={{ left: `${leftCollar[0] / width * 100}%`, top: `${leftCollar[1] / height * 100}%` }}
            title={`Left Collar (${leftCollar[0]}, ${leftCollar[1]})`}
          >L</span>
          <span
            className="anchor-pin anchor-pin--collar"
            style={{ left: `${rightCollar[0] / width * 100}%`, top: `${rightCollar[1] / height * 100}%` }}
            title={`Right Collar (${rightCollar[0]}, ${rightCollar[1]})`}
          >R</span>
        </>}
        {guides.neckAnchor && (
          <span
            className="anchor-pin anchor-pin--neck"
            style={{ left: `${pivotX / width * 100}%`, top: `${pivotY / height * 100}%` }}
            title={`Neckline Pivot (${pivotX}, ${pivotY})`}
          >+</span>
        )}
      </div>

      {/* Phase 2.1 Interactive Neckline Polygon & Front Collar Brush/Polygon Overlay */}
      {currentFit && currentNeckline && effectiveCanvasMode === 'neckline-corrected' && (
        <NecklineCanvasOverlay
          editTool={editTool}
          fit={currentFit}
          necklineMaskVisible={visualDebug.showNecklineMask && currentNeckline.necklineMaskEnabled}
          necklinePointsBase={currentNeckline.necklineMaskPoints}
          selectedNecklinePoint={selectedNecklinePoint}
          onSelectNecklinePoint={setSelectedNecklinePoint}
          onPreviewNecklinePoints={(pts) => previewNecklineDraft({ ...currentNeckline, necklineMaskPoints: pts })}
          onCommitNecklinePoints={(pts, snap) => commitNecklineDraft(
            { ...currentNeckline, necklineMaskPoints: pts },
            { ...currentNeckline, necklineMaskPoints: snap },
          )}
          frontCollarVisible={visualDebug.showFrontCollarMask && currentNeckline.frontCollarMaskEnabled}
          frontCollarPolygonBase={currentNeckline.frontCollarPolygon}
          selectedFrontPoint={selectedFrontPoint}
          onSelectFrontPoint={setSelectedFrontPoint}
          onPreviewFrontPolygon={(pts) => previewNecklineDraft({ ...currentNeckline, frontCollarPolygon: pts })}
          onCommitFrontPolygon={(pts, snap) => commitNecklineDraft(
            { ...currentNeckline, frontCollarPolygon: pts },
            { ...currentNeckline, frontCollarPolygon: snap },
          )}
          frontCollarOverlayUrl={frontCollarRendered?.overlayUrl}
          brushSize={brushSize}
          onBeginStroke={handleBeginStroke}
          onAppendStroke={handleAppendStroke}
          onEndStroke={handleEndStroke}
          overlayOpacity={maskOverlayOpacity}
        />
      )}
    </>;
  };

  const necklineDisplay = anatomyProfile
    ? (anatomyProfile.detectedNeckline === 'open'
      ? 'Open Neckline'
      : anatomyProfile.detectedNeckline === 'wide-closed'
        ? 'Closed Folder · Wide Collar'
        : 'Closed Neckline')
    : (selected?.neckline ?? '—');

  const compatibilityDisplay = anatomyProfile
    ? (anatomyProfile.advisory === 'ready-for-review'
      ? 'Compatible · Ready for manual visual review'
      : `Advisory: ${anatomyReviewStatusLabels[anatomyProfile.advisory]}`)
    : technicalStatusLabels[effectiveTechStatus];

  return <div className="outfit-editor-root">
    {/* Shared SVG <clipPath> definition for arbitrary user-edited Neckline Mask polygons (keeps face above chin 100% intact!) */}
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <clipPath id={headClipId} clipPathUnits="objectBoundingBox">
          <rect x="0" y="0" width="1" height={chinKeepRatio} />
          {customNecklineCanvasPts && customNecklineCanvasPts.length >= 3 && (
            <polygon
              points={customNecklineCanvasPts.map(([x, y]) => `${x / width},${y / height}`).join(' ')}
            />
          )}
        </clipPath>
      </defs>
    </svg>

    {/* Side-by-side workspace: Live Canvas (sticky left) + Fit Editor & Neckline/Occlusion Controls (compact right) */}
    <div className="fit-editor-layout">
      <div className="fit-editor-canvas-col">
        <section className="panel composition fit-canvas-panel">
          <header className="panel-header fit-canvas-header">
            <div>
              <h2>
                {selected ? `${selected.label} · ${previewModeLabels[effectiveCanvasMode]}` : 'Fitted Composition'}
              </h2>
              <p>
                {templateId} ({width} × {height} px)
                {selected ? ` · Fit group: ${selected.fitGroup}` : ''}
                {editTool !== 'none' ? ` · Active tool: ${editTool.replace(/-/g, ' ')}` : ''}
              </p>
            </div>
            <div className="fit-canvas-badges">
              {hasUnsavedFitChanges && <span className="review-badge review-badge--unsaved">Unsaved Fit</span>}
              {hasUnsavedNeckline && <span className="review-badge review-badge--unsaved">Unsaved Neckline</span>}
              <span className={`review-badge review-badge--review-${currentReviewStatus}`}>
                {anatomyReviewStatusLabels[currentReviewStatus]}
              </span>
            </div>
          </header>

          <div className="fit-canvas-toolbar">
            <div className="zoom-controls" aria-label="Zoom controls">
              <button type="button" onClick={() => stepZoom(-1)} disabled={!actualSize && zoomPercent <= zoomSteps[0]!} title="Zoom Out">−</button>
              <span className="zoom-readout">{actualSize ? '1:1' : `${zoomPercent}%`}</span>
              <button type="button" onClick={() => stepZoom(1)} disabled={!actualSize && zoomPercent >= zoomSteps[zoomSteps.length - 1]!} title="Zoom In">+</button>
              <button type="button" className={!actualSize && zoomPercent === 100 ? 'chip-btn chip-btn--active' : 'chip-btn'} onClick={() => { setActualSize(false); setZoomPercent(100); }}>Fit</button>
              <button type="button" className={actualSize ? 'chip-btn chip-btn--active' : 'chip-btn'} onClick={() => setActualSize((prev) => !prev)}>1:1 Pixels</button>
            </div>

            <div className="canvas-quick-toggles">
              <label className="compact-select">
                <span>Mode</span>
                <select
                  aria-label="Canvas Fit Mode"
                  value={canvasMode}
                  onChange={(e) => setCanvasMode(e.target.value as PreviewRenderMode)}
                >
                  <option value="neckline-corrected">Neckline Corrected</option>
                  <option value="saved-manual">Saved Manual Fit</option>
                  <option value="original-auto">Original Auto Fit</option>
                </select>
              </label>
              <label className="compact-check" title="Nearest-neighbor pixel rendering">
                <input type="checkbox" checked={pixelated} onChange={(e) => setPixelated(e.target.checked)} />
                <span>Nearest-neighbor</span>
              </label>
              <label className="compact-select">
                <span>Bg</span>
                <select aria-label="Background Color Selection" value={bgChoice} onChange={(e) => setBgChoice(e.target.value as BackgroundChoiceId)}>
                  {backgroundChoices.map((choice) => (
                    <option key={choice.id} value={choice.id}>{choice.label}</option>
                  ))}
                </select>
              </label>
              {selected && (
                <button
                  type="button"
                  className={peekingBefore ? 'chip-btn chip-btn--active' : 'chip-btn'}
                  onPointerDown={() => setPeekingBefore(true)}
                  onPointerUp={() => setPeekingBefore(false)}
                  onPointerLeave={() => setPeekingBefore(false)}
                  onBlur={() => setPeekingBefore(false)}
                >
                  Hold: Original
                </button>
              )}
            </div>
          </div>

          {!selected ? (
            <p className="problem">
              {category === 'uniforms'
                ? 'Uniforms are restricted to Adult, Mature, and Elder templates. Switch Age Stage to Adult, Mature, or Elder to review uniforms.'
                : 'No outfits exist in this category for the selected age stage and gender.'}
            </p>
          ) : <>
            <div className={`frame-scroll fit-frame-scroll${actualSize || zoomPercent > 100 ? ' fit-frame-scroll--scrollable' : ''}`}>
              <div
                className={`artboard${bgChoice === 'checker' ? ' checker' : ''}`}
                data-testid="outfit-review-composition"
                style={{
                  aspectRatio: `${width} / ${height}`,
                  width: artboardWidthStyle,
                  background: artboardBg,
                }}
              >
                {visibleScene && <AvatarPngLayers
                  scene={visibleScene}
                  smooth={!pixelated}
                  slotOpacity={outfitSlotOpacity}
                  slotClipPathUrl={activeHeadClipUrl}
                  onError={(id) => setImageErrors((prev) => prev.includes(id) ? prev : [...prev, id])}
                />}
                {renderAnatomyOverlays()}
              </div>
            </div>

            {currentFit && (
              <div className="canvas-statusbar">
                <span>Offset: <strong>{currentFit.offsetX}px, {currentFit.offsetY}px</strong></span>
                <span>Scale: <strong>{(currentFit.scaleX * 100).toFixed(1)}% × {(currentFit.scaleY * 100).toFixed(1)}%</strong></span>
                <span>Neck Ext: <strong>{currentNeckline?.neckExtensionEnabled ? `Custom (${currentNeckline.neckDepth}px)` : (anatomyProfile?.neckExtensionStatus ?? 'off')}</strong></span>
                <span>Neck Mask: <strong>{currentNeckline?.necklineMaskEnabled ? `${currentNeckline.necklineMaskPoints.length} pts` : 'off'}</strong></span>
                <span>Front Collar: <strong>{currentNeckline?.frontCollarMaskEnabled ? 'Custom Mask' : 'auto'}</strong></span>
              </div>
            )}

            {necklineCorrectedComposed && necklineCorrectedComposed.missingDeps.length > 0 && (
              <ul className="problem">{necklineCorrectedComposed.missingDeps.map((item) => <li key={item}>{item}</li>)}</ul>
            )}
            {visibleErrors.length > 0 && (
              <ul className="problem">{visibleErrors.map((id) => <li key={id}>Failed to load layer: {id}</li>)}</ul>
            )}
          </>}
        </section>
      </div>

      {/* Right column: Grouped Outfit Fit Editor, Neckline & Occlusion Editor, and Anatomy Review */}
      <aside className="fit-editor-controls-col" aria-label="Outfit Fit Editor">
        {/* Group 1: Outfit Selection */}
        <section className="panel fit-group-panel">
          <header className="fit-group-header">
            <h2>1. Outfit Selection</h2>
            <div className="fit-canvas-badges">
              {templateId === 'adult-male' && selected?.id !== 'preview:wardrobe:adult-male:brown-jacket' && (
                <button type="button" className="chip-btn" onClick={jumpToBrownJacket} title="Jump to Adult Male Brown Jacket">
                  Brown Jacket
                </button>
              )}
              <span className="fit-group-meta">{available.length ? `${currentIndex + 1} / ${available.length}` : '0 outfits'}</span>
            </div>
          </header>
          <div className="fit-group-body">
            <div className="outfit-category-tabs" role="tablist" aria-label="Outfit category">
              {(['basic', 'wardrobe', 'uniforms'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={category === cat}
                  className={`category-tab${category === cat ? ' category-tab--active' : ''}`}
                  onClick={() => { setCategory(cat); setNecklineFilter('all'); setShowNormalized(false); setPeekingBefore(false); }}
                >
                  {categoryLabels[cat]} <span>({categoryCounts[cat]})</span>
                </button>
              ))}
            </div>

            {hasOpenAndClosed && (
              <div className="neckline-filter-row" role="group" aria-label="Neckline filter">
                {(['all', 'closed', 'open'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={effectiveNecklineFilter === filter ? 'chip-btn chip-btn--active' : 'chip-btn'}
                    onClick={() => setNecklineFilter(filter)}
                  >
                    {filter === 'all' ? 'All Necklines' : filter === 'closed' ? 'Closed Neckline' : 'Open Neckline'}
                  </button>
                ))}
              </div>
            )}

            <label className="outfit-select-field">
              <span>Outfit ({stage} · {reviewGender === 'woman' ? 'Female' : 'Male'})</span>
              <select
                aria-label="Outfit selection"
                value={selected?.id ?? ''}
                disabled={!available.length}
                onChange={(event) => {
                  setSelectedId(event.target.value);
                  setShowNormalized(false);
                  setPeekingBefore(false);
                  setSelectedNecklinePoint(null);
                  setSelectedFrontPoint(null);
                  setSaveMessage(null);
                  setReviewMessage(null);
                  setNecklineMessage(null);
                }}
              >
                {!available.length && <option value="">No compatible outfits for this stage</option>}
                {hasOpenAndClosed && effectiveNecklineFilter === 'all' ? <>
                  <optgroup label="Closed Neckline">
                    {available.filter((item) => item.neckline === 'closed').map(renderSelectOption)}
                  </optgroup>
                  <optgroup label="Open Neckline">
                    {available.filter((item) => item.neckline === 'open').map(renderSelectOption)}
                  </optgroup>
                </> : available.map(renderSelectOption)}
              </select>
            </label>

            <div className="outfit-nav-buttons outfit-nav-buttons--full">
              <button type="button" disabled={available.length <= 1} onClick={() => stepOutfit(-1)}>← Previous Outfit</button>
              <button type="button" disabled={available.length <= 1} onClick={() => stepOutfit(1)}>Next Outfit →</button>
            </div>
          </div>
        </section>

        {/* Group 2: Transform Controls */}
        <section className="panel fit-group-panel">
          <header className="fit-group-header">
            <h2>2. Transform Controls</h2>
            <span className="fit-group-meta">Canvas 1254 × 1254 px</span>
          </header>
          <div className="fit-group-body">
            {!currentFit ? (
              <p className="fit-empty-note">Select a compatible outfit to adjust transform controls.</p>
            ) : <>
              <div className="transform-control-grid">
                <label className="slider-row">
                  <span className="slider-label">Offset X (px)</span>
                  <input
                    type="range"
                    min={outfitFitLimits.offsetMin}
                    max={outfitFitLimits.offsetMax}
                    step={1}
                    value={currentFit.offsetX}
                    onPointerDown={beginSliderGesture}
                    onPointerUp={endSliderGesture}
                    onKeyDown={beginSliderGesture}
                    onKeyUp={endSliderGesture}
                    onBlur={endSliderGesture}
                    onChange={(e) => updateOffset('offsetX', e.target.valueAsNumber, true)}
                  />
                  <input
                    type="number"
                    aria-label="Offset X numeric"
                    min={outfitFitLimits.offsetMin}
                    max={outfitFitLimits.offsetMax}
                    step={1}
                    value={currentFit.offsetX}
                    onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) updateOffset('offsetX', e.target.valueAsNumber, false); }}
                  />
                </label>

                <label className="slider-row">
                  <span className="slider-label">Offset Y (px)</span>
                  <input
                    type="range"
                    min={outfitFitLimits.offsetMin}
                    max={outfitFitLimits.offsetMax}
                    step={1}
                    value={currentFit.offsetY}
                    onPointerDown={beginSliderGesture}
                    onPointerUp={endSliderGesture}
                    onKeyDown={beginSliderGesture}
                    onKeyUp={endSliderGesture}
                    onBlur={endSliderGesture}
                    onChange={(e) => updateOffset('offsetY', e.target.valueAsNumber, true)}
                  />
                  <input
                    type="number"
                    aria-label="Offset Y numeric"
                    min={outfitFitLimits.offsetMin}
                    max={outfitFitLimits.offsetMax}
                    step={1}
                    value={currentFit.offsetY}
                    onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) updateOffset('offsetY', e.target.valueAsNumber, false); }}
                  />
                </label>

                <label className="slider-row">
                  <span className="slider-label">Uniform Scale</span>
                  <input
                    type="range"
                    min={outfitFitLimits.scaleMin}
                    max={outfitFitLimits.scaleMax}
                    step={0.005}
                    value={uniformScaleValue}
                    onPointerDown={beginSliderGesture}
                    onPointerUp={endSliderGesture}
                    onKeyDown={beginSliderGesture}
                    onKeyUp={endSliderGesture}
                    onBlur={endSliderGesture}
                    onChange={(e) => updateUniformScale(e.target.valueAsNumber, true)}
                  />
                  <input
                    type="number"
                    aria-label="Uniform Scale numeric"
                    min={outfitFitLimits.scaleMin}
                    max={outfitFitLimits.scaleMax}
                    step={0.01}
                    value={uniformScaleValue}
                    onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) updateUniformScale(e.target.valueAsNumber, false); }}
                  />
                </label>

                <div className="lock-aspect-row">
                  <label className="compact-check">
                    <input type="checkbox" checked={lockAspectRatio} onChange={(e) => setLockAspectRatio(e.target.checked)} />
                    <span>Lock Aspect Ratio</span>
                  </label>
                  <button type="button" className="chip-btn" onClick={resetPivotToNeck} title="Snap pivot to template neck anchor">
                    Neck Pivot ({currentFit.pivotX}, {currentFit.pivotY})
                  </button>
                </div>

                <label className="slider-row">
                  <span className="slider-label">Scale X</span>
                  <input
                    type="range"
                    min={outfitFitLimits.scaleMin}
                    max={outfitFitLimits.scaleMax}
                    step={0.005}
                    value={currentFit.scaleX}
                    onPointerDown={beginSliderGesture}
                    onPointerUp={endSliderGesture}
                    onKeyDown={beginSliderGesture}
                    onKeyUp={endSliderGesture}
                    onBlur={endSliderGesture}
                    onChange={(e) => updateScaleAxis('scaleX', e.target.valueAsNumber, true)}
                  />
                  <input
                    type="number"
                    aria-label="Scale X numeric"
                    min={outfitFitLimits.scaleMin}
                    max={outfitFitLimits.scaleMax}
                    step={0.01}
                    value={currentFit.scaleX}
                    onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) updateScaleAxis('scaleX', e.target.valueAsNumber, false); }}
                  />
                </label>

                <label className="slider-row">
                  <span className="slider-label">Scale Y</span>
                  <input
                    type="range"
                    min={outfitFitLimits.scaleMin}
                    max={outfitFitLimits.scaleMax}
                    step={0.005}
                    value={currentFit.scaleY}
                    onPointerDown={beginSliderGesture}
                    onPointerUp={endSliderGesture}
                    onKeyDown={beginSliderGesture}
                    onKeyUp={endSliderGesture}
                    onBlur={endSliderGesture}
                    onChange={(e) => updateScaleAxis('scaleY', e.target.valueAsNumber, true)}
                  />
                  <input
                    type="number"
                    aria-label="Scale Y numeric"
                    min={outfitFitLimits.scaleMin}
                    max={outfitFitLimits.scaleMax}
                    step={0.01}
                    value={currentFit.scaleY}
                    onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) updateScaleAxis('scaleY', e.target.valueAsNumber, false); }}
                  />
                </label>

                <div className="pivot-inputs-row">
                  <label>
                    <span>Pivot X</span>
                    <input
                      type="number"
                      aria-label="Pivot X"
                      min={0}
                      max={width}
                      step={1}
                      value={currentFit.pivotX}
                      onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) updatePivot('pivotX', e.target.valueAsNumber); }}
                    />
                  </label>
                  <label>
                    <span>Pivot Y</span>
                    <input
                      type="number"
                      aria-label="Pivot Y"
                      min={0}
                      max={height}
                      step={1}
                      value={currentFit.pivotY}
                      onChange={(e) => { if (Number.isFinite(e.target.valueAsNumber)) updatePivot('pivotY', e.target.valueAsNumber); }}
                    />
                  </label>
                </div>
              </div>

              <div className="transform-action-row">
                <button type="button" onClick={handleUndo} disabled={currentHistory.past.length === 0}>
                  ↶ Undo{currentHistory.past.length ? ` (${currentHistory.past.length})` : ''}
                </button>
                <button type="button" onClick={handleRedo} disabled={currentHistory.future.length === 0}>
                  ↷ Redo{currentHistory.future.length ? ` (${currentHistory.future.length})` : ''}
                </button>
                <button type="button" onClick={handleResetFit} disabled={!isModifiedFromDefault}>
                  Reset Fit
                </button>
              </div>
            </>}
          </div>
        </section>

        {/* Group 3: Neckline & Occlusion Editor (Phase 2.1 — right below Transform Controls!) */}
        {selected && currentFit && currentNeckline && (
          <NecklineOcclusionPanel
            key={activeKey}
            template={template}
            fit={currentFit}
            config={currentNeckline}
            hasUnsavedChanges={hasUnsavedNeckline}
            hasSavedOverride={hasSavedNecklineOverride}
            savedCount={savedNecklineCount}
            hasUpperBody={hasUpperBody}
            gapPixelCount={gapHighlight ? gapHighlight.gapPixelCount : null}
            editTool={editTool}
            onChangeEditTool={setEditTool}
            overlayOpacity={maskOverlayOpacity}
            onChangeOverlayOpacity={setMaskOverlayOpacity}
            brushSize={brushSize}
            onChangeBrushSize={setBrushSize}
            selectedNecklinePoint={selectedNecklinePoint}
            onSelectNecklinePoint={setSelectedNecklinePoint}
            selectedFrontPoint={selectedFrontPoint}
            onSelectFrontPoint={setSelectedFrontPoint}
            visualDebug={visualDebug}
            onChangeVisualDebug={setVisualDebug}
            onPreviewConfig={previewNecklineDraft}
            onCommitConfig={(next) => commitNecklineDraft(next)}
            onBeginSlider={beginNecklineSlider}
            onEndSlider={endNecklineSlider}
            onSaveNeckline={handleSaveCurrentNeckline}
            onResetNeckline={handleResetCurrentNeckline}
            onUndo={handleNecklineUndo}
            onRedo={handleNecklineRedo}
            undoCount={currentNecklineHistory.past.length}
            redoCount={currentNecklineHistory.future.length}
            onCopyConfig={handleCopyNeckline}
            onPasteConfig={handlePasteNeckline}
            hasClipboard={Boolean(necklineClipboard)}
            onExportConfig={handleExportNecklinesJson}
            onImportConfig={handleImportNecklinesJson}
            isSaving={isSavingNeckline}
            feedback={necklineMessage}
            defaultShape={guessDefaultNecklineShape(selected)}
          />
        )}

        {/* Group 4: Anatomy Review (Phase 2) */}
        <section className="panel fit-group-panel fit-group-panel--anatomy">
          <header className="fit-group-header">
            <h2>4. Anatomy Review</h2>
            <span className="fit-group-meta">{approvedReviewCount} approved · {savedReviewCount} reviewed</span>
          </header>
          <div className="fit-group-body">
            {!selected ? (
              <p className="fit-empty-note">Select a compatible outfit to review anatomy &amp; neckline coverage.</p>
            ) : <>
              <div className="toggle-chip-grid">
                <label className="compact-check">
                  <input
                    type="checkbox"
                    checked={anatomyOverlays.neckCoverage}
                    onChange={(e) => setAnatomyOverlays((o) => ({ ...o, neckCoverage: e.target.checked }))}
                  />
                  <span>Show Neck Coverage</span>
                </label>
                <label className="compact-check">
                  <input
                    type="checkbox"
                    checked={anatomyOverlays.necklineAperture}
                    onChange={(e) => setAnatomyOverlays((o) => ({ ...o, necklineAperture: e.target.checked }))}
                  />
                  <span>Show Neckline Aperture</span>
                </label>
                <label className={`compact-check${!hasUpperBody ? ' compact-check--muted' : ''}`}>
                  <input
                    type="checkbox"
                    checked={hasUpperBody && anatomyOverlays.upperBodyOverlay}
                    disabled={!hasUpperBody}
                    onChange={(e) => setAnatomyOverlays((o) => ({ ...o, upperBodyOverlay: e.target.checked }))}
                  />
                  <span>Upper Body Mask{!hasUpperBody ? ' (N/A)' : ''}</span>
                </label>
                <label className="compact-check">
                  <input
                    type="checkbox"
                    checked={guides.shoulderGuides}
                    onChange={(e) => setGuides((g) => ({ ...g, shoulderGuides: e.target.checked }))}
                  />
                  <span>Show Shoulder Guides</span>
                </label>
              </div>

              <dl className="anatomy-info-grid">
                <div><dt>Avatar Template</dt><dd><code>{templateId}</code></dd></div>
                <div><dt>Fit Group</dt><dd><code>{selected.fitGroup}</code></dd></div>
                <div><dt>Neckline Type</dt><dd>{necklineDisplay}</dd></div>
                <div><dt>Body Asset</dt><dd>{anatomyProfile?.bodyAsset ?? 'Base head only'}</dd></div>
                <div><dt>Neck Extension</dt><dd>{currentNeckline?.neckExtensionEnabled ? 'Active (Manual Neckline Editor)' : (anatomyProfile ? neckExtensionStatusLabels[anatomyProfile.neckExtensionStatus] : 'Not Needed')}</dd></div>
                <div><dt>Compatibility</dt><dd>{compatibilityDisplay}</dd></div>
              </dl>

              {anatomyProfile && anatomyProfile.advisory !== 'ready-for-review' && (
                <p className="fit-feedback fit-feedback--warn">
                  <strong>Advisory ({anatomyReviewStatusLabels[anatomyProfile.advisory]}):</strong> {anatomyProfile.notes.join(' ')}
                </p>
              )}

              <div className="anatomy-review-status-box">
                <label className="outfit-select-field">
                  <span>Manual Review Status (independent of fits &amp; necklines)</span>
                  <select
                    aria-label="Outfit Anatomy Review Status"
                    value={currentReviewStatus}
                    onChange={(e) => handleReviewChange(e.target.value as OutfitAnatomyReviewStatus, currentReviewNote)}
                  >
                    {anatomyReviewStatusOrder.map((st) => (
                      <option key={st} value={st}>{anatomyReviewStatusLabels[st]}</option>
                    ))}
                  </select>
                </label>
                <label className="outfit-select-field">
                  <span>Review Note (optional)</span>
                  <input
                    type="text"
                    className="review-note-input"
                    placeholder="e.g. Collar seam and neck extension aligned cleanly"
                    value={currentReviewNote}
                    onChange={(e) => handleReviewChange(currentReviewStatus, e.target.value)}
                  />
                </label>
                <div className="fit-config-actions">
                  <button
                    type="button"
                    className="primary-fit-btn"
                    disabled={isSavingReview || !hasUnsavedReview}
                    onClick={handleSaveReviewStatus}
                  >
                    {isSavingReview ? 'Saving…' : 'Save Review Status'}
                  </button>
                  <button type="button" onClick={handleExportReviewsJson}>Export Reviews</button>
                  <button type="button" onClick={() => importReviewInputRef.current?.click()}>Import Reviews</button>
                  <input
                    ref={importReviewInputRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={handleImportReviewsJson}
                  />
                </div>
                {reviewMessage && (
                  <p className={`fit-feedback fit-feedback--${reviewMessage.kind}`}>{reviewMessage.text}</p>
                )}
              </div>
            </>}
          </div>
        </section>

        {/* Group 5: Anatomy Guides */}
        <section className="panel fit-group-panel">
          <header className="fit-group-header">
            <h2>5. Anatomy Guides</h2>
            <span className="fit-group-meta">{templateId}</span>
          </header>
          <div className="fit-group-body">
            <div className="toggle-chip-grid">
              <label className="compact-check">
                <input type="checkbox" checked={guides.centerLine} onChange={(e) => setGuides((g) => ({ ...g, centerLine: e.target.checked }))} />
                <span>Center Line</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={guides.necklineGuide} onChange={(e) => setGuides((g) => ({ ...g, necklineGuide: e.target.checked }))} />
                <span>Neckline Guide</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={guides.shoulderGuides} onChange={(e) => setGuides((g) => ({ ...g, shoulderGuides: e.target.checked }))} />
                <span>Shoulder Guides</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={guides.chinAnchor} onChange={(e) => setGuides((g) => ({ ...g, chinAnchor: e.target.checked }))} />
                <span>Chin Anchor</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={guides.neckAnchor} onChange={(e) => setGuides((g) => ({ ...g, neckAnchor: e.target.checked }))} />
                <span>Neck Anchor</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={guides.collarAnchors} onChange={(e) => setGuides((g) => ({ ...g, collarAnchors: e.target.checked }))} />
                <span>Collar Anchors</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={guides.anchors} onChange={(e) => setGuides((g) => ({ ...g, anchors: e.target.checked }))} />
                <span>Show Anchors</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={guides.bounds} onChange={(e) => setGuides((g) => ({ ...g, bounds: e.target.checked }))} />
                <span>Show Bounds</span>
              </label>
            </div>
          </div>
        </section>

        {/* Group 6: Layer Visibility */}
        <section className="panel fit-group-panel">
          <header className="fit-group-header">
            <h2>6. Layer Visibility</h2>
            <span className="fit-group-meta">Opacity {outfitOpacity}%</span>
          </header>
          <div className="fit-group-body">
            <div className="toggle-chip-grid">
              <label className="compact-check">
                <input type="checkbox" checked={visibility.hair} onChange={(e) => setVisibility((v) => ({ ...v, hair: e.target.checked }))} />
                <span>Hair</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={visibility.baseHead} onChange={(e) => setVisibility((v) => ({ ...v, baseHead: e.target.checked }))} />
                <span>Base Head</span>
              </label>
              <label className={`compact-check${!hasUpperBody ? ' compact-check--muted' : ''}`}>
                <input
                  type="checkbox"
                  checked={hasUpperBody && visibility.upperBody}
                  disabled={!hasUpperBody}
                  onChange={(e) => setVisibility((v) => ({ ...v, upperBody: e.target.checked }))}
                />
                <span>Upper Body{!hasUpperBody ? ' (N/A)' : ''}</span>
              </label>
              <label className={`compact-check${!hasNeckExtension ? ' compact-check--muted' : ''}`}>
                <input
                  type="checkbox"
                  checked={hasNeckExtension && visibility.neckExtension}
                  disabled={!hasNeckExtension}
                  onChange={(e) => setVisibility((v) => ({ ...v, neckExtension: e.target.checked }))}
                />
                <span>Neck Extension{!hasNeckExtension ? ' (N/A)' : ''}</span>
              </label>
              <label className="compact-check">
                <input type="checkbox" checked={visibility.outfit} onChange={(e) => setVisibility((v) => ({ ...v, outfit: e.target.checked }))} />
                <span>Outfit</span>
              </label>
              <label className={`compact-check${!hasFrontCollar ? ' compact-check--muted' : ''}`}>
                <input
                  type="checkbox"
                  checked={hasFrontCollar && visibility.frontCollar}
                  disabled={!hasFrontCollar}
                  onChange={(e) => setVisibility((v) => ({ ...v, frontCollar: e.target.checked }))}
                />
                <span>Front Collar{!hasFrontCollar ? ' (N/A)' : ''}</span>
              </label>
            </div>

            <label className="slider-row slider-row--opacity">
              <span className="slider-label">Outfit Opacity (%)</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={outfitOpacity}
                onChange={(e) => setOutfitOpacity(e.target.valueAsNumber)}
              />
              <input
                type="number"
                aria-label="Outfit Opacity numeric"
                min={0}
                max={100}
                step={5}
                value={outfitOpacity}
                onChange={(e) => {
                  const v = e.target.valueAsNumber;
                  if (Number.isFinite(v)) setOutfitOpacity(Math.min(100, Math.max(0, Math.round(v))));
                }}
              />
            </label>
          </div>
        </section>

        {/* Group 7: Fit Configuration */}
        <section className="panel fit-group-panel">
          <header className="fit-group-header">
            <h2>7. Fit Configuration</h2>
            <span className="fit-group-meta">{savedFitCount} saved</span>
          </header>
          <div className="fit-group-body">
            <div className="fit-save-status-row">
              {hasUnsavedFitChanges
                ? <span className="review-badge review-badge--unsaved">Unsaved Changes</span>
                : hasCustomSavedFit
                  ? <span className="review-badge review-badge--ready-for-review">Saved Fit Active</span>
                  : <span className="review-badge review-badge--incompatible">Default Fit</span>}
              {unsavedDraftCount > 1 && (
                <span className="fit-group-meta">{unsavedDraftCount} outfits with unsaved drafts</span>
              )}
            </div>

            <div className="fit-config-actions">
              <button
                type="button"
                className="primary-fit-btn"
                disabled={!selected || isSaving || !hasUnsavedFitChanges}
                onClick={handleSaveCurrentFit}
              >
                {isSaving ? 'Saving…' : 'Save Fit'}
              </button>
              {unsavedDraftCount > 1 && (
                <button type="button" disabled={isSaving} onClick={handleSaveAllDrafts}>
                  Save All ({unsavedDraftCount})
                </button>
              )}
              <button type="button" onClick={handleExportJson}>Export JSON</button>
              <button type="button" onClick={() => importInputRef.current?.click()}>Import JSON</button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={handleImportJson}
              />
            </div>

            {saveMessage && (
              <p className={`fit-feedback fit-feedback--${saveMessage.kind}`}>{saveMessage.text}</p>
            )}

            <p className="fit-storage-caption">
              Fits: <code>{outfitFitStoragePath}</code> · Necklines: <code>{outfitNecklineStoragePath}</code> · Reviews: <code>{outfitAnatomyReviewStoragePath}</code> ({outfitPreviewSummary.totalSourceFiles} source files).
            </p>
          </div>
        </section>
      </aside>
    </div>

    {/* Comparison & Inspection Panels */}
    {selected && <div className="workbench outfit-comparison-grid">
      {/* 3-Way Before / After Comparison */}
      <section className="panel before-after-panel appearance-panel">
        <header className="panel-header">
          <div>
            <h2>Before / After Comparison</h2>
            <p>
              Compare Original Auto Fit, Saved Manual Fit, and Neckline Corrected Fit with identical face, hair, skin tone, background, and framing.
            </p>
          </div>
          <div className="compare-controls">
            <div className="neckline-filter-row" role="group" aria-label="Comparison layout">
              <button
                type="button"
                className={compareLayout === 'three-way' ? 'chip-btn chip-btn--active' : 'chip-btn'}
                onClick={() => setCompareLayout('three-way')}
              >
                All 3 Stages
              </button>
              <button
                type="button"
                className={compareLayout === 'pair' ? 'chip-btn chip-btn--active' : 'chip-btn'}
                onClick={() => setCompareLayout('pair')}
              >
                2-Way Pair
              </button>
            </div>
            {compareLayout === 'pair' && <>
              <label className="compact-select">
                <span>Left</span>
                <select aria-label="Compare Left Mode" value={compareLeft} onChange={(e) => setCompareLeft(e.target.value as PreviewRenderMode)}>
                  <option value="original-auto">Original Auto Fit</option>
                  <option value="saved-manual">Saved Manual Fit</option>
                  <option value="neckline-corrected">Neckline Corrected Fit</option>
                </select>
              </label>
              <label className="compact-select">
                <span>Right</span>
                <select aria-label="Compare Right Mode" value={compareRight} onChange={(e) => setCompareRight(e.target.value as PreviewRenderMode)}>
                  <option value="original-auto">Original Auto Fit</option>
                  <option value="saved-manual">Saved Manual Fit</option>
                  <option value="neckline-corrected">Neckline Corrected Fit</option>
                </select>
              </label>
            </>}
            {currentFit && (
              <span className="fit-delta-summary">
                ΔX {currentFit.offsetX >= 0 ? `+${currentFit.offsetX}` : currentFit.offsetX}px ·
                ΔY {currentFit.offsetY >= 0 ? `+${currentFit.offsetY}` : currentFit.offsetY}px ·
                S {(currentFit.scaleX * 100).toFixed(1)}% / {(currentFit.scaleY * 100).toFixed(1)}%
              </span>
            )}
          </div>
        </header>
        <div className={compareLayout === 'three-way' ? 'before-after-triple' : 'before-after-pair'}>
          {(compareLayout === 'three-way'
            ? (['original-auto', 'saved-manual', 'neckline-corrected'] as const)
            : ([compareLeft, compareRight] as const)
          ).map((mode, idx) => {
            const scene = visibleSceneMap[mode];
            const clipUrl = mode === 'neckline-corrected' ? correctedHeadClipUrl : undefined;
            const subtitle = mode === 'original-auto'
              ? 'Initial auto-fit'
              : mode === 'saved-manual'
                ? (hasCustomSavedFit ? 'From outfitFitOverrides.json' : 'No saved manual override')
                : (hasAnyActiveNecklineOverride(currentNeckline)
                  ? 'Manual fit + Neckline & Occlusion overrides'
                  : 'Manual fit + Phase 2 anatomy');
            return (
              <figure className="compare-card" key={`${mode}-${idx}`}>
                <figcaption>
                  <strong>{previewModeLabels[mode]}</strong>
                  <span>{subtitle}</span>
                </figcaption>
                <div className={`artboard${bgChoice === 'checker' ? ' checker' : ''}`} style={{ aspectRatio: `${width} / ${height}`, background: artboardBg }}>
                  {scene && <AvatarPngLayers scene={scene} smooth={!pixelated} slotClipPathUrl={clipUrl} />}
                </div>
              </figure>
            );
          })}
        </div>
      </section>

      {/* Original Garment Artwork */}
      <section className="panel reference">
        <header className="panel-header">
          <div>
            <h2>{showNormalized && selected.normalizedSourceFile ? 'Normalized Runtime Source' : 'Original Garment Artwork'}</h2>
            <p>{selected.sourceSize.join(' × ')} px · <code>{selected.sourceFile}</code></p>
          </div>
          {selected.normalizedSourceFile && (
            <label className="options">
              <input type="checkbox" checked={showNormalized} onChange={(e) => setShowNormalized(e.target.checked)} />
              Show 1254 × 1254 normalized
            </label>
          )}
        </header>
        <div className="frame-scroll">
          <div className="artboard checker" style={{ aspectRatio: '1 / 1' }}>
            {originalGarmentUrl
              ? <img className="reference-image" src={originalGarmentUrl} alt={`Original artwork for ${selected.label}`} />
              : <p className="problem">Original garment source not found: {selected.sourceFile}</p>}
          </div>
        </div>
      </section>

      {/* Portrait & Thumbnail Comparison */}
      <section className="panel">
        <header className="panel-header">
          <div>
            <h2>Portrait & Thumbnail Comparison</h2>
            <p>Live gameplay portrait &amp; thumbnail sizes (Neckline Corrected Fit) via <code>AvatarPngLayers</code>.</p>
          </div>
        </header>
        <div className="size-examples">
          {visibleSceneMap['neckline-corrected'] && reviewSizes.map(({ label, pixels, closeUp }) => (
            <figure className="size-example" key={`${label}-${pixels}`}>
              <figcaption>{label} · {pixels}px</figcaption>
              <div
                className="portrait-thumbnail"
                role="img"
                aria-label={`${selected.label} ${label} at ${pixels}px`}
                style={{ width: pixels, height: pixels, background: visibleSceneMap['neckline-corrected']!.background }}
              >
                <AvatarPngLayers
                  scene={visibleSceneMap['neckline-corrected']!}
                  viewport={closeUp ? faceViewport(visibleSceneMap['neckline-corrected']!, 'face') : undefined}
                  slotClipPathUrl={correctedHeadClipUrl}
                  smooth
                />
              </div>
            </figure>
          ))}
        </div>
      </section>

      {/* Outfit Metadata & Visual Compatibility */}
      <section className="panel compatibility-panel appearance-panel">
        <header className="panel-header">
          <div>
            <h2>Outfit Metadata & Anatomy Record</h2>
            <p>Independent fit, neckline, and review records keyed by template ID and asset ID. Preview-only (isolated from gameplay).</p>
          </div>
          <span className={`review-badge review-badge--review-${currentReviewStatus}`}>
            {anatomyReviewStatusLabels[currentReviewStatus]}
          </span>
        </header>
        <div className="compatibility-table">
          <table>
            <tbody>
              <tr><th>Asset ID & Template</th><td><strong>{selected.label}</strong> <code>{selected.id}</code> <code>{templateId}</code></td></tr>
              <tr><th>Original Source Path</th><td><code>{selected.sourceFile}</code> ({selected.sourceSize[0]} × {selected.sourceSize[1]} px{selected.normalizedSourceFile ? ' → 1254 × 1254 normalized' : ''})</td></tr>
              <tr><th>Active Fit Config</th><td><code>{currentFit ? JSON.stringify(currentFit) : '—'}</code></td></tr>
              <tr><th>Active Neckline Config</th><td><code>{currentNeckline ? JSON.stringify({
                neckExtensionEnabled: currentNeckline.neckExtensionEnabled,
                neckOffsetX: currentNeckline.neckOffsetX,
                neckOffsetY: currentNeckline.neckOffsetY,
                neckWidth: currentNeckline.neckWidth,
                neckDepth: currentNeckline.neckDepth,
                neckTaper: currentNeckline.neckTaper,
                necklineMaskEnabled: currentNeckline.necklineMaskEnabled,
                necklineMaskPoints: currentNeckline.necklineMaskPoints.length,
                frontCollarMaskEnabled: currentNeckline.frontCollarMaskEnabled,
                frontCollarPolygon: currentNeckline.frontCollarPolygon.length,
                frontCollarStrokes: currentNeckline.frontCollarStrokes.length,
              }) : '—'}</code></td></tr>
              <tr><th>Body Asset & Neck Ext</th><td>{anatomyProfile?.bodyAsset ?? 'Base head only'} · {anatomyProfile ? neckExtensionStatusLabels[anatomyProfile.neckExtensionStatus] : 'Not Needed'}</td></tr>
              <tr><th>Runtime Outfit Layer</th><td><code>{selected.outfitFile}</code> (base: {selected.outfitFrame.join(', ')})</td></tr>
              <tr><th>Content Hash</th><td><code>{selected.hash}</code> · Shared across {selected.duplicateCount} folder {selected.duplicateCount === 1 ? 'path' : 'paths'}</td></tr>
              {(selected.notes.length > 0 || (anatomyProfile && anatomyProfile.notes.length > 0)) && (
                <tr>
                  <th>Validation & Anatomy Notes</th>
                  <td>
                    <ul>
                      {anatomyProfile?.notes.map((note) => <li key={`a-${note}`}>{note}</li>)}
                      {selected.notes.map((note) => <li key={`v-${note}`}>{note}</li>)}
                    </ul>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Character Customization */}
      <section className="panel appearance-panel">
        <header className="panel-header">
          <div>
            <h2>Character Customization</h2>
            <p>Verify neck extension &amp; upper body skin tone match across all 6 skin palettes, hairstyles, facial features, and aging.</p>
          </div>
          {isMatureOrElder && <div className="options">
            <label>Aging age <input type="number" min={stage === 'elder' ? 65 : 45} max={stage === 'elder' ? 110 : 64} value={age}
              onChange={(e) => { const v = e.target.valueAsNumber; if (Number.isSafeInteger(v)) onChangeAge(v); }} /></label>
            <label><input type="checkbox" checked={!!appearance.dyed}
              onChange={(e) => onChangeAppearance({ ...appearance, dyed: e.target.checked ? true : undefined })} /> Dyed hair (gray {gray}/4)</label>
          </div>}
        </header>
        <div className="layer-form">
          {reviewAppearanceFields.map(({ label, current, component, options }) => {
            const mapping = component && catalog ? catalog[component as AvatarComponent] ?? {} : {};
            const filtered = component === 'hair' && catalog
              ? options.filter(({ key }) => !key || Object.hasOwn(mapping, key) || key === current(appearance))
              : options;
            return <label key={label}>{label}
              <select aria-label={label} value={current(appearance)} onChange={(event) => {
                const option = options.find(({ id }) => id === event.target.value);
                if (option) onChangeAppearance(option.apply(appearance));
              }}>
                {filtered.map(({ id, label: title }) => <option key={id} value={id}>{title}</option>)}
              </select>
            </label>;
          })}
        </div>
      </section>
    </div>}
  </div>;
}
