import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Appearance } from '../src/engine/appearance';
import { basicOutfitLabels } from '../src/engine/personalStyle';
import type { Gender } from '../src/engine/types';
import { anchorLabels, avatarManifest } from '../src/portraits/avatarManifest';
import type { AvatarAnchor, AvatarTemplateId } from '../src/portraits/avatarManifest';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions';
import { avatarBackgroundLabels, avatarBackgrounds, avatarHairRamps } from '../src/portraits/avatarPalettes';
import { avatarFramePercent, resolveAvatarAppearance } from '../src/portraits/avatarScene';
import type { AvatarFrame, AvatarLayer, AvatarScene, AvatarSource } from '../src/portraits/avatarScene';
import { AvatarPngLayers } from './avatarPng';
import { faceViewport } from './portraitFraming';

const matureElderHairPngs = import.meta.glob<string>('../assets/avatars/layers/hair/mature-elder/**/*.png', {
  eager: true, import: 'default', query: '?url',
});

type HairSex = 'male' | 'female';
type HairColor = Appearance['hairColor'];

export type PreviewHairStyle = {
  id: string;
  label: string;
  sex: HairSex;
  frontUrl?: string;
  frontFile?: string;
  backUrl?: string;
  backFile?: string;
};

type HairTransform = { offsetX: number; offsetY: number; scale: number };

const defaultTransform: HairTransform = { offsetX: 0, offsetY: 0, scale: 1 };
const allAnchors = (Object.keys(anchorLabels) as AvatarAnchor[]).filter((anchor) => anchor !== 'origin');
const hairColorOptions = Object.keys(avatarHairRamps) as HairColor[];
const editableFieldLabels = new Set(['Skin tone', 'Eyes', 'Eye color', 'Eyebrows', 'Nose', 'Mouth', 'Facial hair', 'Outfit', 'Eyewear']);
const reviewSizes = [
  { label: 'Profile', pixels: 144, closeUp: false },
  { label: 'Relationships (face)', pixels: 48, closeUp: true },
  { label: 'Relationships (bust)', pixels: 44, closeUp: false },
  { label: 'Compact list', pixels: 36, closeUp: true },
] as const;

function titleCaseStem(stem: string) {
  return stem
    .replace(/^hair_(male|female)_/, '')
    .split('_')
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ');
}

function buildPreviewHairCatalog(): Record<HairSex, PreviewHairStyle[]> {
  const bySex: Record<HairSex, Map<string, PreviewHairStyle>> = { male: new Map(), female: new Map() };
  for (const [path, url] of Object.entries(matureElderHairPngs)) {
    const match = path.match(/mature-elder\/(male|female)\/([^/]+)\.png$/);
    if (!match) continue;
    const sex = match[1] as HairSex;
    const rawName = match[2]!;
    const isBack = rawName.endsWith('_back');
    const isFront = rawName.endsWith('_front');
    const id = rawName.replace(/_(front|back)$/, '');
    const map = bySex[sex];
    const entry = map.get(id) ?? { id, label: titleCaseStem(id), sex };
    if (isBack) {
      entry.backUrl = url;
      entry.backFile = `layers/hair/mature-elder/${sex}/${rawName}.png`;
    } else if (isFront || !entry.frontUrl) {
      entry.frontUrl = url;
      entry.frontFile = `layers/hair/mature-elder/${sex}/${rawName}.png`;
    }
    map.set(id, entry);
  }
  return {
    male: [...bySex.male.values()].sort((a, b) => a.label.localeCompare(b.label)),
    female: [...bySex.female.values()].sort((a, b) => a.label.localeCompare(b.label)),
  };
}

export const previewHairCatalog = buildPreviewHairCatalog();

const rampStops = [0, 28, 85, 145, 225] as const;
const rgbFromHex = (color: number): [number, number, number] => [color >> 16, (color >> 8) & 255, color & 255];

function buildHairRampTable(color: HairColor): [number, number, number][] {
  const ramp = avatarHairRamps[color].map(rgbFromHex);
  return Array.from({ length: 256 }, (_, value) => {
    const high = rampStops.findIndex((stop) => value < stop);
    if (high < 0) return ramp[ramp.length - 1]!;
    if (high === 0) return ramp[0]!;
    const weight = (value - rampStops[high - 1]!) / (rampStops[high]! - rampStops[high - 1]!);
    return [
      Math.round(ramp[high - 1]![0] * (1 - weight) + ramp[high]![0] * weight),
      Math.round(ramp[high - 1]![1] * (1 - weight) + ramp[high]![1] * weight),
      Math.round(ramp[high - 1]![2] * (1 - weight) + ramp[high]![2] * weight),
    ];
  });
}

const hairRampTables = Object.fromEntries(
  hairColorOptions.map((color) => [color, buildHairRampTable(color)]),
) as Record<HairColor, [number, number, number][]>;

const loadedImages = new Map<string, Promise<HTMLImageElement>>();
function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = loadedImages.get(url);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
  loadedImages.set(url, promise);
  return promise;
}

const recoloredCache = new Map<string, string>();

export function useRecoloredHairUrl(sourceUrl: string | undefined, hairColor: HairColor, grayPercent: number): string | undefined {
  const cacheKey = sourceUrl ? `${sourceUrl}|${hairColor}|${grayPercent}` : '';
  const [dataUrl, setDataUrl] = useState<string | undefined>(() =>
    !sourceUrl ? undefined : hairColor === 'Copper' && grayPercent === 0 ? sourceUrl : recoloredCache.get(cacheKey),
  );

  useEffect(() => {
    if (!sourceUrl) {
      setDataUrl(undefined);
      return;
    }
    if (hairColor === 'Copper' && grayPercent === 0) {
      setDataUrl(sourceUrl);
      return;
    }
    const existing = recoloredCache.get(cacheKey);
    if (existing) {
      setDataUrl(existing);
      return;
    }
    let active = true;
    void loadImage(sourceUrl).then((img) => {
      if (!active) return;
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const table = hairRampTables[hairColor];
      const grayWeight = Math.max(0, Math.min(1, grayPercent / 100));
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3]!;
        if (a === 0) continue;
        const r = data[i]!;
        const g = data[i + 1]!;
        const b = data[i + 2]!;
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        let [nr, ng, nb] = hairColor === 'Copper' ? [r, g, b] : table[Math.min(255, Math.max(0, Math.round(luma)))]!;
        if (grayWeight > 0) {
          const isEligibleInterior = a >= 245 && r >= 100 && r <= 239 && r - g >= 28 && r - b >= 26;
          if (isEligibleInterior) {
            const target = Math.min(255, Math.round(luma) + 68);
            nr = Math.round(nr * (1 - grayWeight) + target * grayWeight);
            ng = Math.round(ng * (1 - grayWeight) + Math.min(255, target + 2) * grayWeight);
            nb = Math.round(nb * (1 - grayWeight) + Math.min(255, target + 8) * grayWeight);
          } else {
            const outlineGray = Math.min(255, Math.round(luma) + 18);
            const outlineBlend = grayWeight * 0.72;
            nr = Math.round(nr * (1 - outlineBlend) + outlineGray * outlineBlend);
            ng = Math.round(ng * (1 - outlineBlend) + (outlineGray + 2) * outlineBlend);
            nb = Math.round(nb * (1 - outlineBlend) + (outlineGray + 6) * outlineBlend);
          }
        }
        data[i] = nr;
        data[i + 1] = ng;
        data[i + 2] = nb;
      }
      ctx.putImageData(imageData, 0, 0);
      const rendered = canvas.toDataURL('image/png');
      recoloredCache.set(cacheKey, rendered);
      setDataUrl(rendered);
    });
    return () => { active = false; };
  }, [cacheKey, grayPercent, hairColor, sourceUrl]);

  return dataUrl ?? sourceUrl;
}

function transformedHairFrame(size: readonly [number, number], pivot: readonly [number, number], transform: HairTransform): AvatarFrame {
  const [width, height] = size;
  const [px, py] = pivot;
  const scaledW = Math.round(width * transform.scale);
  const scaledH = Math.round(height * transform.scale);
  const x = Math.round(px - px * transform.scale + transform.offsetX);
  const y = Math.round(py - py * transform.scale + transform.offsetY);
  return { x, y, width: scaledW, height: scaledH };
}

export function injectPreviewHair(
  baseScene: AvatarScene<string>,
  style: PreviewHairStyle | undefined,
  frontUrl: string | undefined,
  backUrl: string | undefined,
  transform: HairTransform = defaultTransform,
  showHair = true,
): AvatarScene<string> {
  const withoutHair = baseScene.layers.filter(({ slot }) => slot !== 'frontHair' && slot !== 'backHair');
  if (!showHair || !style) return { ...baseScene, layers: withoutHair };
  const frame = transformedHairFrame(baseScene.template.size, baseScene.template.anchors.crown, transform);
  const nextLayers: AvatarLayer<string>[] = [...withoutHair];
  if (backUrl) {
    nextLayers.unshift({
      id: `preview_${style.id}_back`,
      slot: 'backHair',
      source: backUrl,
      frame,
    });
  }
  if (frontUrl) {
    const headwearIndex = nextLayers.findIndex(({ slot }) => slot === 'headwear');
    const frontLayer: AvatarLayer<string> = {
      id: `preview_${style.id}_front`,
      slot: 'frontHair',
      source: frontUrl,
      frame,
    };
    if (headwearIndex >= 0) nextLayers.splice(headwearIndex, 0, frontLayer);
    else nextLayers.push(frontLayer);
  }
  return { ...baseScene, layers: nextLayers };
}

export function MatureHairReviewWorkbench({
  age,
  gender,
  appearance,
  onChangeAppearance,
  onChangeAge,
  sourceFor,
}: {
  age: number;
  gender: Gender;
  appearance: Appearance;
  onChangeAppearance: (appearance: Appearance) => void;
  onChangeAge: (age: number) => void;
  sourceFor: AvatarSource<string>;
}) {
  const sex: HairSex = gender === 'woman' ? 'female' : 'male';
  const catalog = previewHairCatalog[sex];
  const [selectedId, setSelectedId] = useState<string>(() => {
    const preferred = catalog.find((item) => item.id === 'hair_male_mature_swept_back');
    return preferred?.id ?? catalog[0]?.id ?? '';
  });
  const [transforms, setTransforms] = useState<Record<string, HairTransform>>({});
  const [grayPercent, setGrayPercent] = useState<number>(() => (age >= 65 ? 85 : 35));
  const [bgIndex, setBgIndex] = useState<number>(appearance.background ?? 1);
  const [showHair, setShowHair] = useState(true);
  const [showAnchors, setShowAnchors] = useState(false);
  const [showFrame, setShowFrame] = useState(false);
  const [nativeSize, setNativeSize] = useState(false);

  useEffect(() => {
    if (!catalog.some((item) => item.id === selectedId)) {
      const preferred = catalog.find((item) => item.id === 'hair_male_mature_swept_back');
      setSelectedId(preferred?.id ?? catalog[0]?.id ?? '');
    }
  }, [catalog, selectedId]);

  const activeStyle = catalog.find((item) => item.id === selectedId) ?? catalog[0];
  const activeTransform = (activeStyle && transforms[activeStyle.id]) ?? defaultTransform;

  const frontRecolored = useRecoloredHairUrl(activeStyle?.frontUrl, appearance.hairColor, grayPercent);
  const backRecolored = useRecoloredHairUrl(activeStyle?.backUrl, appearance.hairColor, grayPercent);

  const effectiveStage = age >= 65 ? 'elder' : 'mature';
  const effectiveAge = age < 45 ? 55 : age;
  const activeTemplateId = `${effectiveStage}-${sex}` as AvatarTemplateId;
  const baldAppearance = useMemo<Appearance>(() => ({
    ...appearance,
    hair: 'Bald',
    background: bgIndex,
  }), [appearance, bgIndex]);

  const baseScene = useMemo(
    () => resolveAvatarAppearance(activeTemplateId, baldAppearance, sourceFor, avatarManifest, effectiveAge),
    [activeTemplateId, baldAppearance, effectiveAge, sourceFor],
  );
  const scene = useMemo(
    () => injectPreviewHair(baseScene, activeStyle, frontRecolored, backRecolored, activeTransform, showHair),
    [activeStyle, activeTransform, backRecolored, baseScene, frontRecolored, showHair],
  );

  // Side-by-side comparison scene on the opposite mature/elder stage
  const compareStage = effectiveStage === 'elder' ? 'mature' : 'elder';
  const compareAge = compareStage === 'elder' ? 75 : 55;
  const compareTemplateId = `${compareStage}-${sex}` as AvatarTemplateId;
  const compareGray = compareStage === 'elder' ? 88 : 35;
  const compareFront = useRecoloredHairUrl(activeStyle?.frontUrl, appearance.hairColor, compareGray);
  const compareBack = useRecoloredHairUrl(activeStyle?.backUrl, appearance.hairColor, compareGray);
  const compareBase = useMemo(
    () => resolveAvatarAppearance(compareTemplateId, baldAppearance, sourceFor, avatarManifest, compareAge),
    [baldAppearance, compareAge, compareTemplateId, sourceFor],
  );
  const compareScene = useMemo(
    () => injectPreviewHair(compareBase, activeStyle, compareFront, compareBack, activeTransform, showHair),
    [activeStyle, activeTransform, compareBack, compareBase, compareFront, showHair],
  );

  const [width, height] = scene.template.size;
  const boardStyle: CSSProperties = { width: nativeSize ? width : undefined, aspectRatio: width / height, backgroundColor: scene.background };
  const closeUpViewport = faceViewport(scene);
  const compareCloseUpViewport = faceViewport(compareScene);
  const outfits = basicOutfitLabels({ age: 24, gender });

  function updateTransform(patch: Partial<HairTransform>) {
    if (!activeStyle) return;
    setTransforms((prev) => ({
      ...prev,
      [activeStyle.id]: { ...(prev[activeStyle.id] ?? defaultTransform), ...patch },
    }));
  }

  return <div className="workbench workbench--facial">
    <section className="panel appearance-panel">
      <header className="panel-header">
        <div>
          <h2>Mature / Elder hair review ({sex === 'male' ? 'Male' : 'Female'})</h2>
          <p>
            Preview-only catalog reading directly from <code>assets/avatars/layers/hair/mature-elder/{sex}/</code> ({catalog.length} {catalog.length === 1 ? 'style' : 'styles'}).
            Not yet integrated into gameplay.
          </p>
        </div>
        <div className="options">
          <button type="button" onClick={() => { onChangeAge(55); setGrayPercent(35); }}
            style={{ fontWeight: effectiveStage === 'mature' ? 700 : 400, padding: '.3rem .65rem', borderRadius: '.4rem', border: '1px solid #a6c0d7', background: effectiveStage === 'mature' ? '#eaf4fe' : '#fff' }}>
            Mature (55)
          </button>
          <button type="button" onClick={() => { onChangeAge(75); setGrayPercent(88); }}
            style={{ fontWeight: effectiveStage === 'elder' ? 700 : 400, padding: '.3rem .65rem', borderRadius: '.4rem', border: '1px solid #a6c0d7', background: effectiveStage === 'elder' ? '#eaf4fe' : '#fff' }}>
            Elder (75)
          </button>
        </div>
      </header>
      {catalog.length === 0 ? (
        <p className="fit-note">
          Belum ada asset rambut di <code>assets/avatars/layers/hair/mature-elder/{sex}/</code>. Tambahkan PNG transparan 1254×1254 ke folder tersebut dan akan otomatis muncul di sini.
        </p>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem', padding: '.7rem' }}>
          {catalog.map((item) => {
            const active = item.id === activeStyle?.id;
            return <button key={item.id} type="button" onClick={() => setSelectedId(item.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '.5rem', padding: '.4rem .7rem',
                borderRadius: '.5rem', border: active ? '2px solid #2875b3' : '1px solid #c4d7e8',
                background: active ? '#eaf4fe' : '#f8fbfe', fontWeight: active ? 700 : 500,
              }}>
              {item.frontUrl && <img src={item.frontUrl} alt="" width={36} height={36}
                style={{ imageRendering: 'pixelated', background: '#fff', borderRadius: '.3rem', border: '1px solid #dbe7f2' }} />}
              <span>{item.label}</span>
            </button>;
          })}
        </div>
      )}
    </section>

    <section className="panel composition">
      <header className="panel-header">
        <div>
          <h2>{activeStyle?.label ?? 'No hairstyle selected'}</h2>
          <p>{effectiveStage === 'elder' ? 'Elder' : 'Mature'} · Age {effectiveAge} · {appearance.hairColor} · Gray {grayPercent}%</p>
        </div>
        {activeStyle?.frontFile && <code>{activeStyle.frontFile}</code>}
      </header>
      <div className={`frame-scroll${nativeSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard" data-testid="mature-hair-composition" style={boardStyle}>
          <AvatarPngLayers scene={scene} />
          {showAnchors && <div className="guides" aria-hidden="true">
            {allAnchors.map((key, index) => {
              const [x, y] = scene.template.anchors[key];
              return <span className="marker" key={key} title={anchorLabels[key]}
                style={{ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%` }}>{index + 1}</span>;
            })}
          </div>}
          {showFrame && <div className="guides" aria-hidden="true">
            {scene.layers.filter(({ slot }) => slot === 'frontHair' || slot === 'backHair').map(({ id, frame }) =>
              <span key={id} className="component-bounds" style={avatarFramePercent(frame, scene.template)} />)}
          </div>}
        </div>
      </div>
      <div className="options mature-study-options">
        <label><input type="checkbox" checked={showHair} onChange={(e) => setShowHair(e.target.checked)} /> Show hair</label>
        <label><input type="checkbox" checked={showAnchors} onChange={(e) => setShowAnchors(e.target.checked)} /> Show anchors</label>
        <label><input type="checkbox" checked={showFrame} onChange={(e) => setShowFrame(e.target.checked)} /> Show hair frame</label>
        <label><input type="checkbox" checked={nativeSize} onChange={(e) => setNativeSize(e.target.checked)} /> 1:1 pixels</label>
      </div>
    </section>

    <section className="panel reference">
      <header className="panel-header">
        <div>
          <h2>{compareStage === 'elder' ? 'Elder comparison (75)' : 'Mature comparison (55)'}</h2>
          <p>{appearance.hairColor} · Simulated gray {compareGray}%</p>
        </div>
      </header>
      <div className={`frame-scroll${nativeSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard" style={{ ...boardStyle, backgroundColor: compareScene.background }}>
          <AvatarPngLayers scene={compareScene} />
        </div>
      </div>
    </section>

    <section className="panel appearance-panel">
      <header className="panel-header">
        <div><h2>Color, Graying &amp; Position Calibration</h2><p>Live client-side preview using Mortal&apos;s exact hair color ramps.</p></div>
        <button type="button" onClick={() => activeStyle && setTransforms((prev) => ({ ...prev, [activeStyle.id]: defaultTransform }))}
          style={{ padding: '.3rem .65rem', borderRadius: '.4rem', border: '1px solid #a6c0d7', background: '#fff' }}>
          Reset position
        </button>
      </header>
      <div className="layer-form">
        <label>Hair color
          <select value={appearance.hairColor} onChange={(e) => onChangeAppearance({ ...appearance, hairColor: e.target.value as HairColor })}>
            {hairColorOptions.map((color) => <option key={color} value={color}>{color}</option>)}
          </select>
        </label>
        <label>Gray / Silver blend · {grayPercent}%
          <input type="range" min={0} max={100} value={grayPercent} onChange={(e) => setGrayPercent(e.target.valueAsNumber)} />
        </label>
        <label>Background
          <select value={bgIndex} onChange={(e) => setBgIndex(Number(e.target.value))}>
            {avatarBackgrounds.map((hex, i) => <option key={hex} value={i}>{avatarBackgroundLabels[i] ?? `Tone ${i + 1}`}</option>)}
          </select>
        </label>
        <label>Offset X ({activeTransform.offsetX}px)
          <input type="range" min={-80} max={80} value={activeTransform.offsetX}
            onChange={(e) => updateTransform({ offsetX: e.target.valueAsNumber })} />
        </label>
        <label>Offset Y ({activeTransform.offsetY}px)
          <input type="range" min={-80} max={80} value={activeTransform.offsetY}
            onChange={(e) => updateTransform({ offsetY: e.target.valueAsNumber })} />
        </label>
        <label>Scale ({activeTransform.scale.toFixed(3)}×)
          <input type="range" min={0.85} max={1.15} step={0.005} value={activeTransform.scale}
            onChange={(e) => updateTransform({ scale: e.target.valueAsNumber })} />
        </label>
      </div>
      <div className="options mature-study-options">
        <button type="button" onClick={() => setGrayPercent(0)} style={{ padding: '.2rem .55rem', borderRadius: '.35rem', border: '1px solid #c4d7e8', background: '#fff' }}>0% Base</button>
        <button type="button" onClick={() => setGrayPercent(35)} style={{ padding: '.2rem .55rem', borderRadius: '.35rem', border: '1px solid #c4d7e8', background: '#fff' }}>35% Early Mature</button>
        <button type="button" onClick={() => setGrayPercent(65)} style={{ padding: '.2rem .55rem', borderRadius: '.35rem', border: '1px solid #c4d7e8', background: '#fff' }}>65% Salt &amp; Pepper</button>
        <button type="button" onClick={() => setGrayPercent(90)} style={{ padding: '.2rem .55rem', borderRadius: '.35rem', border: '1px solid #c4d7e8', background: '#fff' }}>90% Elder Silver</button>
      </div>
    </section>

    <section className="panel appearance-panel">
      <header className="panel-header"><div><h2>Base face &amp; wardrobe</h2><p>Test how the hairstyle pairs with different faces, beards, skin tones, and outfits.</p></div></header>
      <div className="layer-form">
        {avatarAppearanceFields
          .filter(({ label }) => editableFieldLabels.has(label))
          .map((field) => {
            const current = field.current(appearance);
            return <label key={field.label}>{field.label}
              <select value={current} onChange={(e) => {
                const chosen = field.options.find((opt) => opt.id === e.target.value);
                if (chosen) onChangeAppearance(chosen.apply(appearance));
              }}>
                {field.options.map((opt) => {
                  const text = opt.basicOutfit !== undefined ? (outfits[opt.basicOutfit] ?? opt.label) : opt.label;
                  return <option key={opt.id} value={opt.id}>{text}</option>;
                })}
              </select>
            </label>;
          })}
      </div>
    </section>

    <section className="panel portrait-sizes">
      <header className="panel-header"><div><h2>In-game portrait sizes</h2><p>Active stage on the left, comparison stage on the right.</p></div></header>
      <div className="size-examples">
        {reviewSizes.map(({ label, pixels, closeUp }) => <figure className="size-example" key={label}>
          <figcaption>{label} · {pixels}px</figcaption>
          <div className="size-pair">
            <div className="portrait-thumbnail" style={{ width: pixels, height: pixels, background: scene.background }}>
              <AvatarPngLayers scene={scene} viewport={closeUp ? closeUpViewport : undefined} smooth={pixels <= 48} />
            </div>
            <div className="portrait-thumbnail" style={{ width: pixels, height: pixels, background: compareScene.background }}>
              <AvatarPngLayers scene={compareScene} viewport={closeUp ? compareCloseUpViewport : undefined} smooth={pixels <= 48} />
            </div>
          </div>
        </figure>)}
      </div>
    </section>
  </div>;
}
