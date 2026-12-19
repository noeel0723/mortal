import { useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Appearance } from '../src/engine/appearance';
import { genderLabels } from '../src/data/veyra';
import { basicOutfitLabels } from '../src/engine/personalStyle';
import type { Gender } from '../src/engine/types';
import { anchorLabels, avatarManifest, avatarSlots, avatarTemplateFor, completeFemaleAvatar, completeFemaleFace, completeMaleAvatar, completeMaleFace,
  femaleAvatarDefaults, fittedBasicOutfitLabels, hairstyleArtworkComparison, hairstyleNeedsOutfitReview, hairstyleReviewedForOutfit,
  maleAvatarDefaults } from '../src/portraits/avatarManifest';
import type { AvatarAnchor, AvatarComponent, AvatarOutfitContext, AvatarSelection, AvatarSlot, AvatarTemplateId } from '../src/portraits/avatarManifest';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions';
import { inspectAvatarAppearance } from '../src/portraits/avatarCatalogQueries';
import { resolveVisualMapping } from '../src/portraits/avatarCompatibility';
import { avatarFaceComponents, avatarFramePercent, avatarHairstyleComponents, avatarPrototypeComponents, composeAvatar, resolveAvatarAppearance,
  resolveAvatarFace, resolveAvatarHairstyle, resolveAvatarPrototype, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene';
import type { AvatarResolution, AvatarScene } from '../src/portraits/avatarScene';
import { portraitSrc } from '../src/portraits/portrait';
import { portraitAge, portraitAgeStages } from '../src/portraits/portraitAge';
import { portraitAging } from '../src/portraits/portraitAging';
import { elderAgingRegions } from '../src/portraits/elderAgingFrames';
import { AvatarPngLayers, WebAvatarPng } from './avatarPng';
import { AvatarInheritancePreview } from './avatarInheritancePreview';
import { MatureHairReviewWorkbench } from './matureHairReviewWorkbench';
import { OutfitReviewWorkbench } from './outfitReviewWorkbench';
import { webAvatarSource } from './avatarSources';
import { ageDetailRegions, ageShadowColor, matureStudyLandmarks } from './matureStudy';
import { elderRegionLabels, elderStudyLandmarks } from './elderStudy';
import './avatarPreview.css';

const references = import.meta.glob<string>('../assets/avatars/references/*_reference.png', {
  eager: true, import: 'default', query: '?url',
});
// The workbench can load calibration passes independently of the gameplay allowlist.
const calibrationPngs = import.meta.glob<string>([
  '../assets/avatars/layers/aligned/*_{infant,child,teen,mature,elder}_*.png',
  '../assets/avatars/layers/palettes/*_{infant,child,teen,mature,elder}_*.png',
  '../assets/avatars/layers/pigment/*.png',
], { eager: true, import: 'default', query: '?url' });
const previewOutfitPngs = import.meta.glob<string>([
  '../assets/avatars/layers/preview-outfits/**/*.png',
  '../assets/avatars/layers/preview-anatomy/**/*.png',
  '../assets/avatars/layers/aligned/outfit_*.png',
  '../assets/avatars/layers/aligned/collar_*.png',
], { eager: true, import: 'default', query: '?url' });
const garmentSources = import.meta.glob<string>('../assets/avatars/layers/outfits/**/*.png', {
  eager: true, import: 'default', query: '?url',
});
const matureMasks = import.meta.glob<string>('../assets/avatars/diagnostics/mature/*.png', {
  eager: true, import: 'default', query: '?url',
});
const elderMasks = import.meta.glob<string>('../assets/avatars/diagnostics/elder/*.png', {
  eager: true, import: 'default', query: '?url',
});
const matureReference = (sex: 'male' | 'female') => references[`../assets/avatars/references/${sex}_mature_reference.png`];
const previewSource = (path: string) => webAvatarSource(path) ?? calibrationPngs[`../assets/avatars/${path}`] ?? previewOutfitPngs[`../assets/avatars/${path}`];
const garmentSourceFor = (path: string) => garmentSources[`../assets/avatars/${path}`];
const faceFields = new Set<AvatarComponent>(avatarFaceComponents);
const hairstyleFields = new Set<AvatarComponent>(avatarHairstyleComponents);
const prototypeFields = new Set<AvatarComponent>(avatarPrototypeComponents);
const slotLabels: Record<AvatarSlot, string> = {
  backHair: 'Back hair', upperBody: 'Upper body', outfit: 'Outfit', head: 'Base head', aging: 'Runtime aging', collar: 'Front collar', tattoo: 'Tattoo', makeup: 'Makeup',
  freckles: 'Freckles', eyebrows: 'Eyebrows', eyes: 'Eyes', nose: 'Nose', mouth: 'Mouth', facialHair: 'Facial hair',
  neckAccessory: 'Neck accessory', earrings: 'Earrings', piercing: 'Piercing', glasses: 'Glasses', frontHair: 'Front hair', headwear: 'Headwear',
};

function CompatibilityDetails({ scene, failedIds = [] }: { scene: AvatarScene<string>; failedIds?: readonly string[] }) {
  if (!scene.compatibility) return null;
  return <section className="panel compatibility-panel">
    <header className="panel-header"><div><h2>Visual compatibility</h2><p>Requested appearance and the asset used for this preview.</p></div></header>
    <div className="compatibility-table">
      <table>
        <thead><tr><th>Component</th><th>Requested ID</th><th>Resolved asset IDs</th><th>Decision</th></tr></thead>
        <tbody>{scene.compatibility.map(({ component, requested, resolved, assetIds, status, reason }) => {
          const loadFailed = assetIds.some((id) => failedIds.includes(id));
          return <tr key={component} data-testid={`compatibility-${component}`}>
            <th scope="row">{component}</th><td>{requested}</td>
            <td>{resolved && resolved !== requested && <strong>{resolved} </strong>}{assetIds.map((id) => <code key={id}>{id}</code>)}</td>
            <td><strong>{loadFailed ? 'invalid-asset' : status}</strong>{(loadFailed || reason) &&
              <p>{loadFailed ? 'A mapped PNG failed to load.' : reason}</p>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </section>;
}
const anchors = (Object.keys(anchorLabels) as AvatarAnchor[]).filter((anchor) => anchor !== 'origin');
const templateChoices = portraitAgeStages.flatMap((stage) => (['man', 'woman'] as const).map((gender) => {
  const id = avatarTemplateFor(stage.id, gender)!;
  const status = stage.id === 'mature' && matureReference(gender === 'man' ? 'male' : 'female') ? 'anatomy study' : 'planned';
  return { id, gender, stage, label: avatarManifest.templates[id]?.label ?? `${genderLabels[gender]} ${stage.label.toLowerCase()} · ${status}` };
}));
const assets = Object.entries(avatarManifest.layers);

const portraitSizes = [
  { label: 'Profile', pixels: 144 },
  { label: 'Relationships', pixels: 44 },
  { label: 'Compact list', pixels: 36 },
] as const;

function PortraitSizes({ scene, reference, comparisonScene, fallback, label: subject, renderLayers, referenceBackground }: {
  scene?: AvatarScene<string>; reference?: string; fallback?: string; label: string;
  comparisonScene?: AvatarScene<string>;
  renderLayers?: (scene: AvatarScene<string>) => ReactNode;
  referenceBackground?: string;
}) {
  return <section className="panel portrait-sizes">
    <header className="panel-header"><div><h2>Portrait sizes</h2>{(reference || comparisonScene) &&
      <p>Composition on the left, selected comparison on the right.</p>}</div></header>
    <div className="size-examples">
      {portraitSizes.map(({ label, pixels }) => <figure className="size-example" key={pixels}>
        <figcaption>{label} · {pixels}px</figcaption>
        <div className="size-pair">
          <div className="portrait-thumbnail" data-testid={`composition-${pixels}`} role="img" aria-label={`Composited ${subject} at ${pixels} pixels`}
            style={{ width: pixels, height: pixels, background: scene?.background }}>
            {scene ? renderLayers?.(scene) ?? <AvatarPngLayers scene={scene} /> : <img className="procedural-portrait" src={fallback} alt="" />}
          </div>
          {reference && <img className="portrait-thumbnail" src={reference} width={pixels} height={pixels} style={{ backgroundColor: referenceBackground }}
            alt={`${scene?.template.label ?? subject} reference at ${pixels} pixels`} />}
          {comparisonScene && <div className="portrait-thumbnail" role="img" aria-label={`Comparison at ${pixels} pixels`}
            style={{ width: pixels, height: pixels, background: comparisonScene.background }}>
            <AvatarPngLayers scene={comparisonScene} />
          </div>}
        </div>
      </figure>)}
    </div>
  </section>;
}

type PreviewPreset = 'base' | 'male-face' | 'male-avatar' | 'female-face' | 'female-avatar' | 'modular' | 'teen-face' | 'teen-hair' |
  'teen-avatar' | 'child-face' | 'child-hair' | 'child-avatar' | 'infant-face' | 'infant-hair' | 'infant-avatar';
const presetLayers: Record<PreviewPreset, AvatarSelection> = {
  base: {}, 'male-face': completeMaleFace, 'male-avatar': completeMaleAvatar,
  'female-face': completeFemaleFace, 'female-avatar': completeFemaleAvatar, modular: {}, 'teen-face': {}, 'teen-hair': {}, 'teen-avatar': {}, 'child-face': {},
  'child-hair': {}, 'child-avatar': {}, 'infant-face': {}, 'infant-hair': {}, 'infant-avatar': {},
};

type PreviewIdentity = { age: number; gender: Gender; appearance: Appearance; onChange: (appearance: Appearance) => void };
const infantFaceDefaults: Appearance = {
  ...maleAvatarDefaults, eyes: 'Almond', eyeColor: 'Amber', eyebrows: 'Classic', hairColor: 'Copper',
  nose: 'Button', mouth: 'Natural', skin: 0,
};

function AppearanceControls({ appearance, age, gender, templateId, onChange, fields, preserveEquipment }: PreviewIdentity &
  { templateId?: AvatarTemplateId; fields?: ReadonlySet<AvatarComponent>; preserveEquipment?: boolean }) {
  const catalog = templateId ? avatarManifest.catalog[templateId] : undefined;
  const template = templateId ? avatarManifest.templates[templateId] : undefined;
  const fittedOutfits = fittedBasicOutfitLabels(templateId);
  const outfits = basicOutfitLabels({ age: templateId && /^(mature|elder)-/.test(templateId) ? 24 : age, gender });
  return <section className="panel appearance-panel">
    <header className="panel-header"><div><h2>Appearance</h2><p>{catalog ? 'Choose a part or palette to inspect its PNG coverage.' : 'These choices carry across age stages.'}</p></div></header>
    <div className="layer-form">
      {avatarAppearanceFields.filter(({ component }) => !fields || !component || fields.has(component))
        .map(({ label, current, component, options }) => {
        const mapping = component ? catalog?.[component] ?? {} : {};
        const decision = (key?: string) => templateId && component && key ?
          resolveVisualMapping(templateId, component, key, mapping).decision : undefined;
        const available = (key?: string) => {
          if (!catalog || !component || !key) return true;
          const status = decision(key)?.status;
          return status === 'exact' || status === 'substituted' || status === 'represented';
        };
        const createOption = ({ id, label: title, key, basicOutfit }: typeof options[number]) => {
          let name = title;
          if (templateId === 'adult-female' && component === 'hair' && id === 'Bun') name = 'Natural Messy Bun';
          if (basicOutfit !== undefined) name = fittedOutfits?.[basicOutfit] ?? outfits[basicOutfit]!;
          const match = decision(key);
          return <option key={id} value={id}>
            {name}
            {match?.status === 'substituted' ? ` · Uses ${match.resolved}` : match?.status === 'represented' ?
              ` · Age representation ${match.resolved === '0' ? 'Charcoal Crewneck' : match.resolved}` : available(key) ? '' : ' · Missing PNG'}
          </option>;
        };
        const pngHair = component === 'hair' ? options.filter(({ key }) => available(key)) : [];
        return <label key={label}>{label}
          <select aria-label={label} value={current(appearance)} onChange={(event) => {
            const option = options.find(({ id }) => id === event.target.value);
            if (!option) return;
            const changed = option.apply(appearance);
            if (preserveEquipment && component === 'ear') changed.piercing = appearance.piercing;
            if (preserveEquipment && component === 'piercing') changed.wear = appearance.wear;
            onChange(changed);
          }}>
            {component === 'hair' && template && catalog ? <>
              {pngHair.length > 0 && <optgroup label={`${template.label} PNG options`}>{pngHair.map(createOption)}</optgroup>}
              <optgroup label="Procedural only">{options.filter(({ key }) => !available(key)).map(createOption)}</optgroup>
            </> : component === 'outfit' ? <>
              <optgroup label="Basic Outfits">{options.filter(({ basicOutfit }) => basicOutfit !== undefined).map(createOption)}</optgroup>
              <optgroup label="Wardrobe Items">{options.filter(({ basicOutfit }) => basicOutfit === undefined).map(createOption)}</optgroup>
            </> : component === 'hat' ? <>
              <optgroup label="Basic Headwear">{options.filter(({ basicAccessory }) => basicAccessory).map(createOption)}</optgroup>
              <optgroup label="Wardrobe Headwear">{options.filter(({ basicAccessory }) => !basicAccessory).map(createOption)}</optgroup>
            </> : options.map(createOption)}
          </select>
        </label>;
      })}
    </div>
  </section>;
}

function TemplatePreview({ templateId, preset, resolution, uniform, ...identity }: PreviewIdentity & {
  templateId: AvatarTemplateId; preset: PreviewPreset; resolution: AvatarResolution<string>; uniform?: AvatarOutfitContext;
}) {
  const [selection, setSelection] = useState<AvatarSelection>(presetLayers[preset]);
  const [hiddenLayers, setHiddenLayers] = useState<ReadonlySet<AvatarSlot>>(new Set());
  const [baseVisible, setBaseVisible] = useState(true);
  const [guidesVisible, setGuidesVisible] = useState(true);
  const [hiddenAnchors, setHiddenAnchors] = useState<ReadonlySet<AvatarAnchor>>(new Set());
  const [actualSize, setActualSize] = useState(false);
  const [focused, setFocused] = useState<AvatarAnchor | null>(null);
  const [imageErrors, setImageErrors] = useState<string[]>([]);
  const [boundsVisible, setBoundsVisible] = useState(false);
  const [referenceOpacity, setReferenceOpacity] = useState(0);
  const [compareSource, setCompareSource] = useState(false);
  const [hairComparison, setHairComparison] = useState('reference');
  const modular = preset === 'modular';
  const child = templateId.startsWith('child-');
  const infant = templateId.startsWith('infant-');
  const faceOnly = preset === 'teen-face' || preset === 'child-face' || preset === 'infant-face';
  const hairstyle = preset === 'teen-hair' || preset === 'child-hair' || preset === 'infant-hair';
  const prototype = preset === 'teen-avatar' || preset === 'child-avatar' || preset === 'infant-avatar';
  const calibration = infant || child || faceOnly || hairstyle || prototype;
  const usesAppearance = modular || faceOnly || hairstyle || prototype;
  const scene = faceOnly ? resolveAvatarFace(templateId, identity.appearance, previewSource) :
    prototype ? resolveAvatarPrototype(templateId, identity.appearance, previewSource) :
      hairstyle ? resolveAvatarHairstyle(templateId, identity.appearance, previewSource) :
      modular ? (resolution.mode === 'png' ? resolution.scene : resolution.preview ??
      resolveAvatarAppearance(templateId, identity.appearance, webAvatarSource, avatarManifest, identity.age, undefined, uniform)) :
      composeAvatar(templateId, selection, previewSource);
  const { template } = scene;
  const [width, height] = template.size;
  const showUndressed = prototype && hiddenLayers.has('outfit') && hiddenLayers.has('collar');
  const visibleLayers = scene.layers.filter(({ slot }) => (baseVisible || slot !== 'head') && !hiddenLayers.has(slot))
    .map((layer) => showUndressed && layer.slot === 'head' ? { ...layer, clipShape: undefined } : layer);
  const visibleErrors = imageErrors.filter((id) => scene.layers.some((layer) => layer.id === id));
  const issues = [...new Set([...scene.issues, ...(modular && resolution.mode === 'procedural' ? resolution.issues : []),
    ...visibleErrors.map((id) => `Could not display ${id}.`)])];
  const visibleScene = { ...scene, layers: visibleLayers.some(({ slot }) => slot === 'headwear') ? visibleLayers :
    visibleLayers.map((layer) => layer.clips === undefined ? layer : { ...layer, clips: undefined }) };
  const reference = references[`../assets/avatars/${template.reference.file}`];
  const adultTemplate = avatarTemplateFor('adult', identity.gender);
  const infantHairSource = infant && hairstyle ? hairstyleArtworkComparison(templateId, identity.appearance.hair) : undefined;
  const sourceTemplate = infant ? infantHairSource?.templateId : adultTemplate;
  const sourceAppearance = infantHairSource ? { ...identity.appearance, hair: infantHairSource.style } : identity.appearance;
  const adultSource = hairstyle && sourceTemplate && (child ? hairComparison === 'adult' : compareSource) ?
    resolveAvatarHairstyle(sourceTemplate, sourceAppearance, webAvatarSource) : undefined;
  const teenTemplate = avatarTemplateFor('teen', identity.gender);
  const teenSource = child && teenTemplate && (hairstyle ? hairComparison === 'teen' : faceOnly && compareSource) ?
    (hairstyle ? resolveAvatarHairstyle : resolveAvatarFace)(teenTemplate, identity.appearance, previewSource) : undefined;
  const childTemplate = avatarTemplateFor('child', identity.gender);
  const childSource = infant && faceOnly && compareSource && childTemplate ?
    resolveAvatarFace(childTemplate, identity.appearance, previewSource) : undefined;
  const comparison = adultSource ?? teenSource ?? childSource;
  const comparisonStage = childSource ? 'Child' : teenSource ? 'Teen' : 'Adult';
  const optionalSlots = avatarSlots.filter((slot) => slot !== 'head' && slot !== 'upperBody' && slot !== 'aging');
  const unavailable = optionalSlots.filter((slot) => !assets.some(([, asset]) =>
    asset.slot === slot && asset.templates.includes(templateId) && previewSource(asset.file) !== undefined));
  const configured = optionalSlots.filter((slot) => !unavailable.includes(slot));
  const outfitChoice = scene.compatibility?.find(({ component }) => component === 'outfit')?.resolved ??
    identity.appearance.wear?.outfit ?? String(identity.appearance.outfit);
  const visualHair = scene.compatibility?.find(({ component }) => component === 'hair');
  const reviewedStyle = visualHair?.resolved as Appearance['hair'] | undefined;
  const checkedHairstyle = prototype && !issues.length && reviewedStyle &&
    hairstyleReviewedForOutfit(templateId, outfitChoice, reviewedStyle);
  const showHairReview = prototype && reviewedStyle && !issues.length ||
    (hairstyle || prototype) && hairstyleNeedsOutfitReview(templateId, identity.appearance.hair);
  const sourceOutfitId = scene.layers.find(({ slot }) => slot === 'outfit')?.id;
  const sourceOutfitFile = sourceOutfitId ? avatarManifest.layers[sourceOutfitId]?.sourceFile : undefined;
  const originalGarment = sourceOutfitFile && garmentSources[`../assets/avatars/${sourceOutfitFile}`];
  const sourceGarment = (prototype || uniform) && compareSource ? originalGarment : undefined;
  const comparingSource = Boolean(comparison || sourceGarment);

  function selectLayer(slot: AvatarSlot, id?: string) {
    setSelection((previous) => {
      const next = { ...previous, [slot]: id };
      if (id && slot === 'earrings') delete next.piercing;
      if (id && slot === 'piercing') delete next.earrings;
      return next;
    });
  }

  return <div className={calibration ? 'workbench workbench--facial' : 'workbench'}>
    <section className="panel composition">
      <header className="panel-header"><div><h2>Layer composition</h2><p>{width} × {height} px · Upper-left origin</p></div>
        <div className="options">
          <label><input type="checkbox" checked={guidesVisible} onChange={(event) => setGuidesVisible(event.target.checked)} /> Show anchors</label>
          <label><input type="checkbox" checked={actualSize} onChange={(event) => setActualSize(event.target.checked)} /> 1:1 pixels</label>
          {calibration && <label><input type="checkbox" checked={boundsVisible}
            onChange={(event) => setBoundsVisible(event.target.checked)} /> Show bounds</label>}
        </div>
      </header>
      <div className={`frame-scroll${actualSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard checker" data-testid="composition"
          style={{ aspectRatio: `${width} / ${height}`, width: actualSize ? width : undefined, background: scene.background }}>
          <AvatarPngLayers key={visibleLayers.map(({ source }) => source).join('|')} scene={visibleScene} onError={(id) =>
            setImageErrors((previous) => previous.includes(id) ? previous : [...previous, id])} />
          {calibration && reference && !comparingSource && referenceOpacity > 0 && <img className="reference-overlay"
            src={reference} style={{ opacity: referenceOpacity / 100 }} alt="" />}
          {boundsVisible && <div className="guides" aria-hidden="true">
            {visibleLayers.filter(({ slot }) => slot !== 'head').map(({ id, frame, slot }) =>
              <span key={id} className="component-bounds" style={avatarFramePercent(frame, template)} title={slotLabels[slot]} />)}
          </div>}
          {guidesVisible && <div className="guides" aria-hidden="true">
            {!hiddenAnchors.has('chin') && <div className="centerline" style={{ left: `${template.anchors.chin[0] / width * 100}%` }} />}
            {!hiddenAnchors.has('leftEye') && <div className="eyeline" style={{ top: `${template.anchors.leftEye[1] / height * 100}%` }} />}
            {anchors.map((key, index) => {
              if (hiddenAnchors.has(key)) return null;
              const [x, y] = template.anchors[key];
              return <span key={key} className={`marker${focused === key ? ' marker--focused' : ''}`}
                style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }} data-anchor={key} title={anchorLabels[key]}>
                {index + 1}
              </span>;
            })}
          </div>}
        </div>
      </div>
      <RenderStatus resolution={resolution} broken={resolution.mode === 'png' &&
        resolution.scene.layers.some(({ id }) => visibleErrors.includes(id))} />
      {calibration && <p className={issues.length ? 'problem' : 'supported'} role="status" data-testid="avatar-support">
        {issues.length ? `${infant ? 'Infant' : child ? 'Child' : 'Teen'} preview has missing or incompatible layers.` :
          infant ? `Infant ${prototype ? 'complete composition' : hairstyle ? 'hairstyle calibration' : faceOnly ? 'facial calibration' : 'clean base'} · Developer workbench.` :
          child ? `Child ${prototype ? 'complete composition' : hairstyle ? 'hairstyle calibration' : faceOnly ? 'facial calibration' : 'clean base'} · Developer workbench.` :
          prototype ? 'Complete Teen composition · Developer workbench.' :
            hairstyle ? 'Hairstyle prototype · Preview only. Open Complete Teen Avatar to see the fitted outfit.' :
              'Facial prototype · Preview only. Open Hairstyle Calibration to see fitted hair.'}
      </p>}
      {showHairReview &&
        <p className="fit-note">{checkedHairstyle ?
          'Hair occlusion checked with this basic outfit.' : child && hairstyle ?
            'Check garment occlusion in Complete Child Avatar.' : 'This hairstyle still needs an outfit occlusion check.'}</p>}
      {modular && <p className={issues.length ? 'problem' : 'supported'} role="status" data-testid="avatar-support">
        {issues.length ? 'The strict catalog check shows a procedural fallback comparison. Web gameplay uses PNG artwork.' : 'Fully supported by the PNG renderer.'}
      </p>}
      {modular && issues.length > 0 && <figure className="fallback-sample">
        <img className="portrait-thumbnail" width={96} height={96} src={portraitSrc(identity.appearance, identity.age, identity.gender)} alt="" />
        <figcaption>Procedural comparison</figcaption>
      </figure>}
      {modular && templateId === 'adult-female' && <p data-testid="upper-body-requirement">
        {scene.layers.some(({ slot }) => slot === 'upperBody') ? 'Upper body skin required by this outfit.' : 'This outfit uses the base head and neck.'}
      </p>}
      {issues.length > 0 && <ul className="problem">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
    </section>

    <section className="panel reference">
      <header className="panel-header"><div><h2>{sourceGarment ? 'Source garment' : comparison ? `${comparisonStage} source fit` : 'Complete reference'}</h2>
        <p>{sourceGarment ? 'Original adult source canvas' :
          comparison ? `${comparison.template.size.join(' × ')} px · Original ${comparisonStage} placement` : `${template.reference.size.join(' × ')} px · Art direction`}</p></div>
        {calibration && reference && <label className="reference-opacity">Reference overlay
          <input type="range" min="0" max="100" value={referenceOpacity} disabled={comparingSource}
            onChange={(event) => setReferenceOpacity(event.target.valueAsNumber)} />
          <output>{referenceOpacity}%</output>
        </label>}
      </header>
      {comparison ? <div className={`frame-scroll${actualSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard checker" data-testid={`${comparisonStage.toLowerCase()}-${hairstyle ? 'hair' : 'face'}-source`}
          style={{ aspectRatio: comparison.template.size.join(' / '), width: actualSize ? width : undefined, background: scene.background }}>
          <AvatarPngLayers scene={comparison} />
        </div>
        {comparison.issues.length > 0 && <ul className="problem">{comparison.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
      </div> : sourceGarment ? <div className={`frame-scroll${actualSize ? ' frame-scroll--native' : ''}`}>
        <img className="reference-image checker" data-testid="source-garment" src={sourceGarment}
          style={{ width: actualSize ? width : undefined }} alt="Original adult garment" />
      </div> : reference ? <div className={`frame-scroll${actualSize ? ' frame-scroll--native' : ''}`}>
        <img className="reference-image checker" src={reference} width={template.reference.size[0]}
          height={template.reference.size[1]} style={{ width: actualSize ? width : undefined, background: calibration ? scene.background : undefined }}
          alt={`${template.label} complete reference`} />
      </div> : <p className="problem">Reference PNG is unavailable.</p>}
      {hairstyle && !child && !infant && <label className="base-choice fit-note">
        <input type="checkbox" checked={compareSource} onChange={(event) => setCompareSource(event.target.checked)} /> Compare with adult source
      </label>}
      {infantHairSource && <label className="base-choice fit-note">
        <input type="checkbox" checked={compareSource} onChange={(event) => setCompareSource(event.target.checked)} /> Adult artwork comparison
      </label>}
      {child && hairstyle && <label className="base-choice fit-note">Hair comparison
        <select aria-label="Hair comparison" value={hairComparison} onChange={(event) => setHairComparison(event.target.value)}>
          <option value="reference">Complete Child reference</option>
          <option value="adult">Adult source fit</option>
          <option value="teen">Teen source fit</option>
        </select>
      </label>}
      {(child || infant) && faceOnly && <label className="base-choice fit-note">
        <input type="checkbox" checked={compareSource} onChange={(event) => setCompareSource(event.target.checked)} /> {infant ? 'Compare with Child fitting' : 'Compare with Teen source'}
      </label>}
      {(prototype || uniform) && originalGarment && <label className="base-choice fit-note">
        <input type="checkbox" checked={compareSource} onChange={(event) => setCompareSource(event.target.checked)} /> Compare with source garment
      </label>}
    </section>

    {preset !== 'base' && <PortraitSizes scene={visibleScene} reference={reference} label={preset.endsWith('-face') ? 'face' : 'avatar'} />}

    {usesAppearance && <AppearanceControls {...identity} templateId={templateId}
      fields={faceOnly ? faceFields : hairstyle ? hairstyleFields : prototype ? prototypeFields : undefined}
      onChange={(next) => { identity.onChange(next); setImageErrors([]); }} />}

    {(prototype || (child || infant) && (faceOnly || hairstyle)) && <CompatibilityDetails scene={scene} failedIds={visibleErrors} />}

    <section className="panel inspector">
      <header className="panel-header"><div><h2>Layers</h2><p>{visibleLayers.length} visible · Back to front</p></div></header>
      <div className="layer-form">
        {usesAppearance ? scene.layers.map(({ slot, source }) => <label className="base-choice" key={slot}>
          <input type="checkbox" checked={!hiddenLayers.has(slot)} onChange={(event) => {
            const next = new Set(hiddenLayers);
            if (event.target.checked) next.delete(slot);
            else next.add(slot);
            setHiddenLayers(next);
          }} /> {slotLabels[slot]} <code>{source.split('/').at(-1)}</code>
        </label>) : <><label className="base-choice"><input type="checkbox" checked={baseVisible}
          onChange={(event) => setBaseVisible(event.target.checked)} /> Base head
          <code>{avatarManifest.layers[template.base]?.file}</code>
        </label>
        {configured.map((slot) => {
          const options = assets.filter(([, asset]) =>
            asset.slot === slot && asset.templates.includes(templateId) && previewSource(asset.file) !== undefined);
          const [id, asset] = options[0]!;
          if (options.length === 1) return <label className="base-choice" key={slot}>
            <input type="checkbox" checked={selection[slot] === id}
              onChange={(event) => selectLayer(slot, event.target.checked ? id : undefined)} />
            {slotLabels[slot]} <code>{asset.label}</code>
          </label>;
          return <label key={slot}>{slotLabels[slot]}<select value={selection[slot] ?? ''}
            onChange={(event) => selectLayer(slot, event.target.value || undefined)}>
            <option value="">Hidden</option>
            {options.map(([id, asset]) => <option key={id} value={id}>{asset.label}</option>)}
          </select></label>;
        })}</>}
      </div>
      {unavailable.length > 0 && <details className="missing"><summary>{unavailable.length} slots awaiting PNGs</summary>
        <ul>{unavailable.map((slot) => <li key={slot}>{slotLabels[slot]}</li>)}</ul>
      </details>}
    </section>

    <section className="panel anchor-panel">
      <header className="panel-header"><div><h2>Anchor coordinates</h2><p>Left and right from the viewer’s perspective.</p></div></header>
      <div className="anchor-grid">
        {anchors.map((key, index) => <div className="anchor-item" key={key}>
          <input type="checkbox" aria-label={`Show ${anchorLabels[key]}`} checked={!hiddenAnchors.has(key)} onChange={(event) => {
            const visible = event.target.checked;
            setHiddenAnchors((previous) => {
              const next = new Set(previous);
              if (visible) next.delete(key);
              else next.add(key);
              return next;
            });
          }} />
          <button type="button" aria-pressed={focused === key}
            onClick={() => { setGuidesVisible(true); setFocused(focused === key ? null : key); }}>
            <span className="label-number">{index + 1}</span>
            <span>{anchorLabels[key]}</span>
            <code>{template.anchors[key].join(', ')}</code>
          </button>
        </div>)}
      </div>
    </section>
  </div>;
}

function MaturePreview({ sex, reference, age, onAge }: {
  sex: 'male' | 'female'; reference: string; age: number; onAge: (age: number) => void;
}) {
  const [appearance, setAppearance] = useState<Appearance>({ ...(sex === 'male' ? maleAvatarDefaults : femaleAvatarDefaults), aging: 4 });
  const resolution = resolvePlayableAvatar(appearance, age, sex === 'male' ? 'man' : 'woman', webAvatarSource, avatarManifest, webAvatarTemplateSupport);
  const [subject, setSubject] = useState('face');
  const [comparisonMode, setComparisonMode] = useState('mature');
  const [opacity, setOpacity] = useState(0);
  const [guides, setGuides] = useState(false);
  const [showFrames, setShowFrames] = useState(false);
  const [nativeSize, setNativeSize] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const adultId = `adult-${sex}` as const;
  const matureId = `mature-${sex}` as const;
  const adultTemplate = avatarManifest.templates[adultId]!;
  const assembledAdult = subject === 'adult' || subject === 'study';
  const hairstyle = subject === 'hair';
  const complete = subject === 'complete';
  const showsPigmentation = hairstyle || complete;
  const templateId = assembledAdult || subject === 'adult-face' ? adultId : matureId;
  const resolve = hairstyle ? resolveAvatarHairstyle : assembledAdult || complete ? resolveAvatarAppearance : resolveAvatarFace;
  const assembled = resolve(templateId, appearance, previewSource, avatarManifest, age);
  const { gray } = portraitAging(age, 'mature', appearance);
  const landmarks = Object.entries(matureStudyLandmarks[sex]) as [AvatarAnchor, readonly [number, number]][];
  const selectedLayers = assembled.layers.filter(({ slot }) => subject !== 'base' || slot === 'head');
  const showHeadwear = selectedLayers.some(({ slot }) => slot === 'headwear' && !hidden.includes(slot));
  const showOutfit = selectedLayers.some(({ slot }) => slot === 'outfit' && !hidden.includes(slot));
  const scene = { ...assembled, layers: selectedLayers.filter(({ slot }) =>
    !hidden.includes(slot) && (slot !== 'aging' || !hidden.includes('head'))).map((layer) => ({
    ...layer, clips: showHeadwear ? layer.clips : undefined, clipShape: showOutfit ? layer.clipShape : undefined,
  })) };
  const compareMature = comparisonMode === 'mature';
  const comparisonScene = showsPigmentation && comparisonMode === 'original-hair' ?
    { ...scene, layers: scene.layers.filter(({ pigment }) => !pigment) } :
    showsPigmentation && comparisonMode === 'adult-hair' ?
      resolve(adultId, appearance, previewSource) : undefined;
  const comparison = comparisonScene ? undefined : compareMature ? reference : references[`../assets/avatars/${adultTemplate.reference.file}`];
  const [width, height] = scene.template.size;
  const boardStyle = { width: nativeSize ? width : undefined, aspectRatio: width / height };
  const details = ageDetailRegions.filter(({ id }) => !hidden.includes(id));
  function renderLayers(board: AvatarScene<string>) {
    const head = board.layers.findIndex(({ slot }) => slot === 'head') + 1;
    if (subject !== 'study' || !head) return <AvatarPngLayers scene={board} />;
    return <>
      <AvatarPngLayers scene={{ ...board, layers: board.layers.slice(0, head) }} />
      {details.map(({ id }) => {
        const mask = matureMasks[`../assets/avatars/diagnostics/mature/${sex}_${id}.png`];
        if (!mask) return null;
        return <span key={id} data-age-detail={id} className="age-detail" aria-hidden="true"
          style={{ backgroundColor: ageShadowColor(appearance.skin), maskImage: `url("${mask}")` }} />;
      })}
      <AvatarPngLayers scene={{ ...board, layers: board.layers.slice(head) }} />
    </>;
  }
  return <div className="workbench workbench--facial">
    <section className="panel composition">
      <header className="panel-header">
        <div><h2>Mature avatar workbench</h2><p>Age {age} · Development preview</p></div>
        <select aria-label="Study composition" value={subject} onChange={(event) => {
          const next = event.target.value;
          setSubject(next);
          if (next === 'hair' || next === 'complete') setComparisonMode('original-hair');
          else if (comparisonMode.endsWith('-hair')) setComparisonMode('mature');
        }}>
          <option value="face">Mature Facial Calibration</option>
          <option value="hair">Mature Hairstyle Calibration</option>
          <option value="complete">Complete Mature Avatar</option>
          <option value="base">Reused Adult Clean Base Head</option>
          <option value="adult-face">Adult face · same appearance</option>
          <option value="adult">Assembled Adult modular portrait</option>
          <option value="study">Feasibility study · diagnostic masks</option>
        </select>
      </header>
      <div className={`frame-scroll${nativeSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard" data-testid="composition" style={{ ...boardStyle, backgroundColor: scene.background }}>
          {renderLayers(scene)}
          {opacity > 0 && comparison && <img src={comparison} className="reference-overlay" alt="" style={{ opacity: opacity / 100 }} />}
          {opacity > 0 && comparisonScene && <div className="reference-overlay" style={{ opacity: opacity / 100 }}>
            <AvatarPngLayers scene={comparisonScene} />
          </div>}
          {guides && <div className="guides" aria-hidden="true">
            {anchors.map((key, i) => {
              const [x, y] = adultTemplate.anchors[key];
              return <span className="marker" key={key} title={anchorLabels[key]} style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }}>{i + 1}</span>;
            })}
            {compareMature && landmarks.map(([key, [x, y]]) =>
              <span className="marker marker--mature" key={key} title={anchorLabels[key]} style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }} />)}
          </div>}
          {showsPigmentation && showFrames && <div className="guides" aria-hidden="true">
            {scene.layers.filter(({ slot }) => slot === 'backHair' || slot === 'frontHair').map(({ frame, id }) =>
              <span key={id} className="component-bounds" style={avatarFramePercent(frame, scene.template)} />)}
          </div>}
        </div>
      </div>
      <div className="options mature-study-options">
        <label><input type="checkbox" checked={guides} onChange={(event) => setGuides(event.target.checked)} /> Show anchors</label>
        <label><input type="checkbox" checked={nativeSize} onChange={(event) => setNativeSize(event.target.checked)} /> 1:1 pixels</label>
        {showsPigmentation && <label><input type="checkbox" checked={showFrames} onChange={(event) => setShowFrames(event.target.checked)} /> Show hair frames</label>}
        <label className="reference-opacity">Reference overlay
          <input type="range" min={0} max={100} value={opacity} onChange={(event) => setOpacity(event.target.valueAsNumber)} />
          {opacity}%
        </label>
      </div>
      <RenderStatus resolution={resolution} />
      {complete && <p className={assembled.issues.length ? 'problem' : 'supported'} data-testid="mature-support">
        {assembled.issues.length ? 'Incomplete modular scene for the selected Appearance.' : 'Fully supported in the Mature workbench.'}
      </p>}
      {subject !== 'base' && assembled.issues.length > 0 &&
        <ul className="problem">{assembled.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
    </section>
    <section className="panel reference">
      <header className="panel-header">
        <div><h2>{comparisonScene ? 'Same appearance' : 'Completed reference'}</h2><p>{comparisonScene ? 'Shared Adult hair geometry' : compareMature ? '1254 × 1254 source pixels' :
          `${adultTemplate.reference.size.join(' × ')} source pixels · scaled to the Adult canvas`}</p></div>
        <select aria-label="Comparison reference" value={comparisonMode} onChange={(event) => setComparisonMode(event.target.value)}>
          <option value="mature">Original Mature reference</option>
          <option value="adult">Original Adult reference</option>
          {showsPigmentation && <>
            <option value="original-hair">Original unpigmented hair</option>
            <option value="adult-hair">{complete ? 'Adult avatar' : 'Adult hairstyle'} · same appearance</option>
          </>}
        </select>
      </header>
      <div className={`frame-scroll${nativeSize ? ' frame-scroll--native' : ''}`}>
        {comparisonScene ? <div className="artboard" data-testid="hair-comparison" style={{ ...boardStyle, backgroundColor: comparisonScene.background }}>
          <AvatarPngLayers scene={comparisonScene} />
        </div> : <img className="reference-image" data-testid="reference-image" src={comparison}
          alt={compareMature ? 'Original Mature reference' : 'Original Adult reference'}
          style={{ ...boardStyle, backgroundColor: scene.background }} />}
      </div>
    </section>
    {showsPigmentation && <section className="panel appearance-panel">
      <header className="panel-header"><h2>Hair pigmentation</h2><p data-testid="gray-level">Gray level {gray} / 4{appearance.hair === 'Bald' ? ' · Bald' : ''}</p></header>
      <div className="layer-form">
        <label>Mature preview age · {age}<input aria-label="Mature preview age" type="range" min={45} max={64} value={age}
          onChange={(event) => onAge(event.target.valueAsNumber)} /></label>
        <label>Aging profile<select value={appearance.aging ?? ''} onChange={(event) =>
          setAppearance({ ...appearance, aging: event.target.value === '' ? undefined : Number(event.target.value) })}>
          <option value="">Undefined</option>
          {Array.from({ length: 12 }, (_, profile) => <option key={profile}>{profile}</option>)}
        </select></label>
        <label className="base-choice"><input type="checkbox" checked={!!appearance.dyed}
          onChange={(event) => setAppearance({ ...appearance, dyed: event.target.checked ? true : undefined })} /> Dyed hair</label>
      </div>
    </section>}
    <section className="panel inspector">
      <header className="panel-header"><div><h2>Layer visibility</h2>
        {subject === 'study' && <p>Diagnostic samples on an Adult portrait. Includes the unapproved forehead region.</p>}</div></header>
      <div className="layer-form">
        {[
          ...[...new Set(selectedLayers.map(({ slot }) => slot))].map((slot) => ({ id: slot, label: slotLabels[slot] })),
          ...(subject === 'study' ? ageDetailRegions : []),
        ].map(({ id, label }) =>
          <label className="base-choice" key={id}><input type="checkbox" checked={!hidden.includes(id)}
            onChange={(event) => setHidden(event.target.checked ? hidden.filter((name) => name !== id) : [...hidden, id])} /> {label}</label>)}
      </div>
    </section>
    <section className="panel">
      <header className="panel-header"><div><h2>Landmark measurements</h2><p>Blue marks Adult anchors. Gold marks visible Mature landmarks.</p></div></header>
      <div className="compatibility-table">
        <table>
          <thead><tr><th>Landmark</th><th>Adult</th><th>Mature</th><th>Δ x, y</th></tr></thead>
          <tbody>{landmarks.map(([key, point]) => {
            const adult = scene.template.anchors[key];
            return <tr key={key}><th scope="row">{anchorLabels[key]}</th><td>{adult.join(', ')}</td><td>{point.join(', ')}</td>
              <td>{point.map((coordinate, index) => coordinate - adult[index]!).join(', ')}</td></tr>;
          })}</tbody>
        </table>
      </div>
    </section>
    <section className="panel portrait-sizes">
      <header className="panel-header"><h2>Runtime frames and pivots</h2></header>
      <div className="compatibility-table">
        <table>
          <thead><tr><th>Layer</th><th>Frame x, y / width × height</th><th>Anchor</th><th>Pivot</th></tr></thead>
          <tbody>{selectedLayers.map(({ id, slot, frame, pigment }) => {
            const { anchor, pivot } = avatarManifest.layers[pigment?.parent ?? id]!;
            return <tr key={id}><th scope="row">{pigment ? `${slotLabels[slot]} gray pass ${pigment.level}` : slotLabels[slot]}<code>{id}</code></th>
              <td>{frame.x}, {frame.y} / {frame.width} × {frame.height}</td>
              <td>{anchorLabels[anchor]}</td><td>{pigment ? scene.template.anchors[anchor].map((p, i) => p - (i === 0 ? frame.x : frame.y)).join(', ') : pivot.join(', ')}</td></tr>;
          })}</tbody>
        </table>
      </div>
    </section>
    <AppearanceControls appearance={appearance} onChange={setAppearance} templateId={templateId} age={assembledAdult ? 24 : age}
      gender={sex === 'male' ? 'man' : 'woman'} fields={assembledAdult || complete ? undefined : hairstyle ? hairstyleFields : faceFields} />
    <PortraitSizes scene={scene} reference={comparison} comparisonScene={comparisonScene}
      label="Mature portrait study" renderLayers={renderLayers} referenceBackground={scene.background} />
  </div>;
}

function RenderStatus({ resolution, broken = false }: { resolution: AvatarResolution<string>; broken?: boolean }) {
  const id = resolution.templateId;
  const availability = id && avatarManifest.templates[id] ? 'Registered' : id ? 'Planned · no artwork registered' : 'No template assigned';
  const decisions = resolution.mode === 'png' ? resolution.scene.compatibility : undefined;
  const mapping = decisions?.some(({ status }) => status === 'represented') ? ' · Age representation' :
    decisions?.some(({ status }) => status === 'substituted') ? ' · Substituted' :
      resolution.mode === 'png' && resolution.stage === 'teen' ? ' · Exact' : '';
  return <dl className="render-status">
    <div><dt>Template availability</dt><dd data-testid="template-availability">{availability}{id && <> · <code>{id}</code></>}</dd></div>
    <div><dt>Strict catalog check</dt><dd data-testid="avatar-rendering">{resolution.mode === 'png' && !broken ? `Modular PNG${mapping}` : 'Procedural fallback'}</dd></div>
  </dl>;
}

function ElderPreview({ sex, age, onAge }: {
  sex: 'male' | 'female'; age: number; onAge: (age: number) => void;
}) {
  const [appearance, setAppearance] = useState<Appearance>({ ...(sex === 'male' ? maleAvatarDefaults : femaleAvatarDefaults), aging: 0 });
  const resolution = resolvePlayableAvatar(appearance, age, sex === 'male' ? 'man' : 'woman', webAvatarSource, avatarManifest, webAvatarTemplateSupport);
  const [mode, setMode] = useState('face');
  const [comparison, setComparison] = useState('reference');
  const [opacity, setOpacity] = useState(0);
  const [nativeSize, setNativeSize] = useState(false);
  const [guides, setGuides] = useState(false);
  const [showFrames, setShowFrames] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const id = `elder-${sex}` as const;
  const template = avatarManifest.templates[id]!;
  const complete = mode === 'complete';
  const full = complete ? resolveAvatarAppearance(id, appearance, previewSource, avatarManifest, age) :
    resolveAvatarFace(id, appearance, previewSource);
  const { gray } = portraitAging(age, 'elder', appearance);
  const chosen = full.layers.filter(({ slot }) => mode === 'base' ? slot === 'head' : mode === 'study' ? slot !== 'aging' : true);
  const scene = { ...full, layers: chosen.filter(({ slot }) => !hidden.includes(slot) && (slot !== 'aging' || !hidden.includes('head'))).map((layer) => ({
    ...layer, clips: hidden.includes('headwear') ? undefined : layer.clips, clipShape: hidden.includes('outfit') ? undefined : layer.clipShape,
  })) };
  const compareStage = comparison === 'adult' || comparison === 'mature' ? comparison : undefined;
  const comparisonScene = compareStage ? (complete ?
    resolveAvatarAppearance(`${compareStage}-${sex}`, appearance, previewSource, avatarManifest, compareStage === 'adult' ? 30 : 55) :
    resolveAvatarFace(`${compareStage}-${sex}`, appearance, previewSource)) : undefined;
  const reference = comparisonScene ? undefined : references[`../assets/avatars/${comparison === 'mature-reference'
    ? `references/${sex}_mature_reference.png` : template.reference.file}`];
  const [width, height] = template.size;
  const boardStyle = { width: nativeSize ? width : undefined, aspectRatio: width / height, backgroundColor: full.background };
  const landmarks = Object.entries(elderStudyLandmarks[sex]) as [keyof typeof elderStudyLandmarks.male, readonly [number, number]][];
  const regions = Object.entries(elderAgingRegions[sex]) as [keyof typeof elderRegionLabels, readonly [number, number, number, number]][];
  const controls = [...new Set(chosen.map(({ slot }) => slot))].map((slot) => ({ id: slot as string, label: slotLabels[slot] }));
  if (mode === 'study') controls.push(...regions.map(([id]) => ({ id, label: elderRegionLabels[id] })));
  function renderLayers(board: AvatarScene<string>) {
    if (mode !== 'study' || hidden.includes('head')) return <AvatarPngLayers scene={board} />;
    return <>
      <AvatarPngLayers scene={{ ...board, layers: board.layers.filter(({ slot }) => slot === 'head') }} />
      {regions.filter(([region]) => !hidden.includes(region)).map(([region, [x, y, w, h]]) => {
        const mask = elderMasks[`../assets/avatars/diagnostics/elder/${sex}_${region}.png`];
        return <span key={region} data-age-detail={region} className="age-detail" aria-hidden="true"
          style={{ ...avatarFramePercent({ x, y, width: w, height: h }, template),
            backgroundColor: ageShadowColor(appearance.skin), maskImage: `url("${mask}")` }} />;
      })}
      <AvatarPngLayers scene={{ ...board, layers: board.layers.filter(({ slot }) => slot !== 'head') }} />
    </>;
  }
  return <div className="workbench workbench--facial">
    <section className="panel composition">
      <header className="panel-header">
        <div><h2>Elder avatar workbench</h2><p>Age {age} · Development preview</p></div>
        <select aria-label="Study composition" value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="face">Elder Facial Calibration</option>
          <option value="complete">Complete Elder Avatar</option>
          <option value="base">Reused Adult Clean Base Head</option>
          <option value="study">Anatomical feasibility · diagnostic regions</option>
        </select>
      </header>
      <div className={`frame-scroll${nativeSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard" data-testid="composition" style={boardStyle}>
          {renderLayers(scene)}
          {opacity > 0 && reference && <img src={reference} className="reference-overlay" alt="" style={{ opacity: opacity / 100 }} />}
          {opacity > 0 && comparisonScene && <div className="reference-overlay" style={{ opacity: opacity / 100 }}>
            <AvatarPngLayers scene={comparisonScene} />
          </div>}
          {guides && <div className="guides" aria-hidden="true">
            {anchors.map((key, index) => {
              const [x, y] = template.anchors[key];
              return <span className="marker" key={key} title={anchorLabels[key]}
                style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }}>{index + 1}</span>;
            })}
            {comparison === 'reference' && landmarks.map(([key, [x, y]]) =>
              <span className="marker marker--mature" key={key} title={anchorLabels[key]}
                style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }} />)}
          </div>}
          {showFrames && <div className="guides" aria-hidden="true">{scene.layers.filter(({ slot }) => slot !== 'head')
            .map(({ id, frame }) => <span key={id} className="component-bounds" style={avatarFramePercent(frame, template)} />)}</div>}
        </div>
      </div>
      <div className="options mature-study-options">
        <label><input type="checkbox" checked={guides} onChange={(event) => setGuides(event.target.checked)} /> Show anchors</label>
        <label><input type="checkbox" checked={showFrames} onChange={(event) => setShowFrames(event.target.checked)} /> Show frames</label>
        <label><input type="checkbox" checked={nativeSize} onChange={(event) => setNativeSize(event.target.checked)} /> 1:1 pixels</label>
        <label className="reference-opacity">Reference overlay
          <input type="range" min={0} max={100} value={opacity} onChange={(event) => setOpacity(event.target.valueAsNumber)} /> {opacity}%
        </label>
      </div>
      <RenderStatus resolution={resolution} />
      {complete ? <p className={full.issues.length ? 'problem' : 'supported'} data-testid="elder-support">
        {full.issues.length ? 'Incomplete modular scene for the selected Appearance.' : 'Fully supported in the Elder workbench.'}
      </p> : <p className="fit-note">Facial calibration · Choose Complete Elder Avatar to inspect hair and wardrobe.</p>}
      {(complete || mode === 'face') && full.issues.length > 0 && <ul className="problem">{full.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
    </section>
    <section className="panel reference">
      <header className="panel-header">
        <div><h2>{comparisonScene ? 'Same appearance' : 'Completed reference'}</h2><p>1254 × 1254 source pixels</p></div>
        <select aria-label="Comparison reference" value={comparison} onChange={(event) => setComparison(event.target.value)}>
          <option value="reference">Original Elder reference</option>
          <option value="adult">{complete ? 'Adult avatar' : 'Adult face'} · age 30</option>
          <option value="mature">{complete ? 'Mature avatar' : 'Mature face'} · age 55</option>
          <option value="mature-reference">Original Mature reference</option>
        </select>
      </header>
      <div className={`frame-scroll${nativeSize ? ' frame-scroll--native' : ''}`}>
        {comparisonScene ? <div className="artboard" data-testid="elder-comparison" style={boardStyle}>
          <AvatarPngLayers scene={comparisonScene} />
        </div> : <img className="reference-image" data-testid="reference-image" src={reference}
          alt={comparison === 'reference' ? 'Original Elder reference' : 'Original Mature reference'} style={boardStyle} />}
      </div>
    </section>
    {complete && <section className="panel appearance-panel">
      <header className="panel-header"><h2>Hair pigmentation</h2><p data-testid="gray-level">Gray level {gray} / 4{appearance.hair === 'Bald' ? ' · Bald' : ''}</p></header>
      <div className="layer-form">
        <label>Elder preview age<input type="number" min={65} step={1} value={age} onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (Number.isSafeInteger(next) && next >= 65) onAge(next);
        }} /></label>
        <label>Aging profile<select value={appearance.aging ?? ''} onChange={(event) =>
          setAppearance({ ...appearance, aging: event.target.value === '' ? undefined : Number(event.target.value) })}>
          <option value="">Undefined</option>
          {Array.from({ length: 12 }, (_, profile) => <option key={profile}>{profile}</option>)}
        </select></label>
        <label className="base-choice"><input type="checkbox" checked={!!appearance.dyed}
          onChange={(event) => setAppearance({ ...appearance, dyed: event.target.checked ? true : undefined })} /> Dyed hair</label>
      </div>
    </section>}
    <AppearanceControls appearance={appearance} onChange={setAppearance} templateId={id} age={age}
      gender={sex === 'male' ? 'man' : 'woman'} fields={complete ? undefined : faceFields} />
    <section className="panel inspector">
      <header className="panel-header"><div><h2>Layer visibility</h2>
        {mode === 'study' && <p>Individual diagnostic masks tinted for the selected skin. Facial Calibration uses the registered composite PNG.</p>}</div></header>
      <div className="layer-form">{controls.map(({ id, label }) =>
        <label className="base-choice" key={id}><input type="checkbox" checked={!hidden.includes(id)}
          onChange={(event) => setHidden(event.target.checked ? hidden.filter((slot) => slot !== id) : [...hidden, id])} /> {label}</label>)}</div>
    </section>
    <PortraitSizes scene={scene} comparisonScene={comparisonScene} reference={reference} renderLayers={renderLayers}
      referenceBackground={full.background} label="Elder facial study" />
    {(complete || mode === 'face') && <CompatibilityDetails scene={full} />}
    <section className="panel">
      <header className="panel-header"><div><h2>Landmark measurements</h2><p>Blue marks shared anchors. Gold marks visible Elder landmarks.</p></div></header>
      <div className="compatibility-table"><table>
        <thead><tr><th>Landmark</th><th>Shared anatomy</th><th>Mature reference</th><th>Elder reference</th><th>Δ x, y</th></tr></thead>
        <tbody>{landmarks.map(([key, point]) => <tr key={key}>
          <th scope="row">{anchorLabels[key]}</th><td>{template.anchors[key].join(', ')}</td><td>{matureStudyLandmarks[sex][key].join(', ')}</td>
          <td>{point.join(', ')}</td><td>{point.map((value, axis) => value - template.anchors[key][axis]!).join(', ')}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className="panel">
      <header className="panel-header"><h2>Runtime frames and pivots</h2></header>
      <div className="compatibility-table"><table>
        <thead><tr><th>Layer</th><th>Frame x, y / width × height</th><th>Anchor</th><th>Pivot</th></tr></thead>
        <tbody>{chosen.map(({ id, frame, slot, pigment }) => {
          const asset = avatarManifest.layers[pigment?.parent ?? id]!;
          const [ax, ay] = template.anchors[asset.anchor];
          const pivot = pigment ? [ax - frame.x, ay - frame.y] : asset.pivot;
          const label = pigment?.elder ? 'Elder level-4 pigment' : pigment ? `Gray pass ${pigment.level}` : slotLabels[slot];
          return <tr key={id}><th scope="row">{label} <code>{id}</code></th>
            <td>{frame.x}, {frame.y} / {frame.width} × {frame.height}</td><td>{anchorLabels[asset.anchor]}</td><td>{pivot.join(', ')}</td></tr>;
        })}</tbody>
      </table></div>
    </section>
  </div>;
}

function ProceduralPreview({ resolution, ...identity }: PreviewIdentity & { resolution: Extract<AvatarResolution<string>, { mode: 'procedural' }> }) {
  const fallback = portraitSrc(identity.appearance, identity.age, identity.gender);
  const registered = resolution.templateId && avatarManifest.templates[resolution.templateId];
  return <div className="workbench procedural-workbench">
    <section className="panel composition">
      <header className="panel-header"><h2>Procedural portrait</h2></header>
      <div className="frame-scroll">
        <div className="artboard" data-testid="composition">
          <img className="procedural-portrait" data-testid="procedural-portrait" src={fallback} alt={`Procedural portrait at age ${identity.age}`} />
        </div>
      </div>
      <RenderStatus resolution={resolution} />
      {registered && <ul className="problem">{resolution.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
    </section>
    <AppearanceControls {...identity} />
    <PortraitSizes fallback={fallback} label="procedural portrait" />
  </div>;
}

function CrossAgePreview({ gender, appearance, onChange }: Pick<PreviewIdentity, 'gender' | 'appearance' | 'onChange'>) {
  const [ages, setAges] = useState<Record<string, number>>({});
  return <>
    <AppearanceControls appearance={appearance} gender={gender} age={24} onChange={onChange} preserveEquipment />
    <section className="panel cross-age-panel">
      <header className="panel-header"><div><h2>Cross-age comparison</h2><p>One Appearance across all six lifespan stages.</p></div>
        <label><input type="checkbox" checked={!!appearance.dyed} onChange={(event) => onChange({ ...appearance, dyed: event.target.checked ? true : undefined })} /> Dyed hair</label>
      </header>
      <div className="cross-age-grid">
        {portraitAgeStages.map(({ id, label, previewAge, from }, index) => {
          const age = ages[id] ?? previewAge;
          const max = portraitAgeStages[index + 1]?.from;
          const { resolution, fallbackReasons, decisions, status, productionEnabled, requiredFiles } =
            inspectAvatarAppearance(appearance, age, gender, previewSource);
          const fallback = <img className="procedural-portrait" src={portraitSrc(appearance, age, gender)} alt="" />;
          const gray = portraitAging(age, id, appearance).gray;
          return <article key={id} className="cross-age-card" data-testid={`cross-age-${id}`}>
            <h3>{label}</h3>
            <label>Age <input aria-label={`${label} age`} type="number" min={from} max={max && max - 1} step={1} value={age} onChange={(event) => {
              const next = event.target.valueAsNumber;
              if (Number.isInteger(next) && next >= from && (max === undefined || next < max)) setAges({ ...ages, [id]: next });
            }} /></label>
            <figure>
              {resolution.mode === 'png' ? <WebAvatarPng key={JSON.stringify(resolution.scene.layers)} scene={resolution.scene}
                className="cross-age-portrait" templateId={resolution.templateId} label={`${label} portrait`} fallback={fallback} /> :
                <span className="cross-age-portrait" data-avatar-renderer="procedural" role="img" aria-label={`${label} portrait`}>{fallback}</span>}
              <figcaption data-testid="cross-age-result"><strong>{status === 'procedural' ? 'Procedural fallback' :
                status === 'exact' ? 'Exact PNG' : status === 'represented' ? 'Age-specific PNG representation' : 'Substituted PNG'}</strong>
              {resolution.mode === 'png' && <span className="cross-age-loading"> · Procedural while PNG is loading or unavailable</span>}
              <br />{productionEnabled ? 'Web gameplay template' : 'Development only'} · Gray level {gray}</figcaption>
            </figure>
            <details><summary>Compatibility and required assets</summary>
              {decisions.length > 0 && <ul>{decisions.map(({ component, requested, resolved, status: mapping, reason, assetIds }) =>
                <li key={component} data-testid={`cross-age-${component}`}><strong>{component}</strong> {requested}
                  {resolved && resolved !== requested ? ` → ${resolved}` : ''} · {mapping}
                  {reason && <div>{reason}</div>}{assetIds.length > 0 && <small>{assetIds.join(', ')}</small>}</li>)}</ul>}
              {fallbackReasons.length > 0 && <ul>{fallbackReasons.map((issue, i) => <li key={i}>{issue}</li>)}</ul>}
              {requiredFiles.length > 0 && <details><summary>{requiredFiles.length} required PNGs</summary>
                <ul>{requiredFiles.map((file) => <li key={file}><small>{file}</small></li>)}</ul></details>}
            </details>
          </article>;
        })}
      </div>
    </section>
  </>;
}

function App() {
  const [age, setAge] = useState(24);
  const [gender, setGender] = useState<Gender>('man');
  const [appearance, setAppearance] = useState(maleAvatarDefaults);
  const [preset, setPreset] = useState<PreviewPreset>('male-avatar');
  const [infantAppearance, setInfantAppearance] = useState(infantFaceDefaults);
  const [view, setView] = useState<'outfits' | 'mature-hair' | 'stage' | 'cross-age' | 'inheritance' | 'uniforms'>(() => {
    const param = new URLSearchParams(window.location.search).get('view');
    return param === 'mature-hair' || param === 'uniforms' || param === 'stage' || param === 'cross-age' || param === 'inheritance' ? param : 'outfits';
  });
  const [uniform, setUniform] = useState<AvatarOutfitContext>('police-duty');
  const crossAge = view === 'cross-age';
  const [crossAgeAppearance, setCrossAgeAppearance] = useState(maleAvatarDefaults);
  const [crossAgeGender, setCrossAgeGender] = useState<Gender>('man');
  const infant = portraitAge(age) === 'infant';
  const previewAppearance = infant ? infantAppearance : appearance;
  const resolution = resolvePlayableAvatar(previewAppearance, age, gender, webAvatarSource, avatarManifest, webAvatarTemplateSupport,
    undefined, view === 'uniforms' ? uniform : undefined);
  const template = resolution.templateId;
  const registered = template && avatarManifest.templates[template] && avatarManifest.catalog[template];
  const adult = resolution.stage === 'adult';
  const child = resolution.stage === 'child';
  const studySex = template === 'mature-male' ? 'male' : template === 'mature-female' ? 'female' : undefined;
  const studyReference = studySex && matureReference(studySex);
  const elderSex = template === 'elder-male' ? 'male' : template === 'elder-female' ? 'female' : undefined;
  const effectivePreset = preset === 'base' ? 'base' :
    adult ? (/^(teen|child|infant)-/.test(preset) ? 'modular' : preset) :
      infant ? (preset === 'infant-hair' || preset === 'infant-avatar' ? preset : 'infant-face') :
        child ? (preset === 'child-hair' || preset === 'child-avatar' ? preset : 'child-face') :
      (preset === 'teen-hair' || preset === 'teen-avatar' ? preset : 'teen-face');
  const identity = { age, gender, appearance: previewAppearance, onChange: infant ? setInfantAppearance : setAppearance };

  function selectGender(next: Gender, targetStage = resolution.stage) {
    if (next === gender) return;
    setGender(next);
    setAppearance(next === 'woman' ? femaleAvatarDefaults : maleAvatarDefaults);
    setInfantAppearance(infantFaceDefaults);
    setPreset((current) => ((targetStage === 'infant' && (current === 'infant-hair' || current === 'infant-avatar')) ||
      (targetStage === 'teen' && (current === 'teen-hair' || current === 'teen-avatar')) ||
      (targetStage === 'child' && (current === 'child-hair' || current === 'child-avatar'))) ? current :
      next === 'woman' ? 'female-avatar' : next === 'man' ? 'male-avatar' : 'modular');
  }

  return <main className={`preview-shell${view === 'outfits' || view === 'mature-hair' ? ' preview-shell--wide' : ''}`}>
    <header className="page-header">
      <h1>Mortal Avatar Preview</h1>
      <div className="template-settings">
        {view !== 'inheritance' && <label>Gender<select aria-label="Gender" value={crossAge ? crossAgeGender : gender} onChange={(event) => {
          const next = event.target.value as Gender;
          if (crossAge) setCrossAgeGender(next);
          else selectGender(next);
        }}>
          {Object.entries(genderLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>}
        <label>View<select aria-label="View" value={view} onChange={(event) => {
          const next = event.target.value as typeof view;
          if (next === 'cross-age') {
            setCrossAgeAppearance(previewAppearance);
            setCrossAgeGender(gender);
          } else if (next === 'mature-hair' && age < 45) {
            setAge(55);
          }
          setView(next);
        }}><option value="outfits">Outfit fit editor</option><option value="mature-hair">Mature / Elder hair review</option><option value="stage">Stage workbench</option><option value="cross-age">Cross-age comparison</option>
          <option value="inheritance">Inheritance diagnostics</option><option value="uniforms">Uniform review</option></select></label>
        {view === 'uniforms' && <label>Uniform<select value={uniform} onChange={(event) => setUniform(event.target.value as AvatarOutfitContext)}>
          <option value="police-duty">Police Uniform</option><option value="judicial-duty">Judge Robe</option>
          <option value="incarcerated">Prison Uniform</option>
        </select></label>}
        {(view === 'outfits' || view === 'mature-hair' || view === 'stage' || view === 'uniforms') && <><label>Age stage<select aria-label="Age stage" value={resolution.stage} onChange={(event) => {
          const next = portraitAgeStages.find(({ id }) => id === event.target.value);
          if (next) setAge(next.previewAge);
        }}>
          {portraitAgeStages.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <label>Representative age<input type="number" min={0} step={1} value={age} onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (Number.isSafeInteger(next) && next >= 0) setAge(next);
        }} /></label>
        <label>Template<select aria-label="Template" value={template ?? ''} onChange={(event) => {
          const next = templateChoices.find(({ id }) => id === event.target.value);
          if (!next) return;
          selectGender(next.gender, next.stage.id);
          setAge(next.stage.previewAge);
        }}>
          {!template && <option value="">Procedural only</option>}
          {templateChoices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        {view === 'stage' && registered && !studySex && !elderSex && <label>Preset<select aria-label="Preset" value={effectivePreset} onChange={(event) => setPreset(event.target.value as PreviewPreset)}>
          <option value="base">Clean Base Head</option>
          {template === 'adult-male' && <>
            <option value="male-face">Complete Male Face</option>
            <option value="male-avatar">Complete Male Avatar</option>
          </>}
          {template === 'adult-female' && <>
            <option value="female-face">Complete Female Face</option>
            <option value="female-avatar">Complete Female Avatar</option>
          </>}
          {adult ? <option value="modular">Modular Appearance</option> : infant ? <>
            <option value="infant-face">Facial Calibration</option>
            <option value="infant-hair">Hairstyle Calibration</option>
            <option value="infant-avatar">Complete Infant Avatar</option>
          </> : child ? <>
            <option value="child-face">Facial Calibration</option>
            <option value="child-hair">Hairstyle Calibration</option>
            <option value="child-avatar">Complete Child Avatar</option>
          </> : <>
            <option value="teen-face">Facial Calibration</option>
            <option value="teen-hair">Hairstyle Calibration</option>
            <option value="teen-avatar">Complete Teen Avatar</option>
          </>}
        </select></label>}</>}
      </div>
    </header>
    {view === 'outfits' ? <OutfitReviewWorkbench
      stage={resolution.stage}
      age={age}
      gender={gender}
      templateId={template}
      appearance={previewAppearance}
      onChangeAppearance={infant ? setInfantAppearance : setAppearance}
      onChangeAge={setAge}
      sourceFor={previewSource}
      garmentSourceFor={garmentSourceFor}
    /> : view === 'mature-hair' ? <MatureHairReviewWorkbench
      age={age}
      gender={gender}
      appearance={appearance}
      onChangeAppearance={setAppearance}
      onChangeAge={setAge}
      sourceFor={previewSource}
    /> : view === 'uniforms' && registered && template ? <>
      {!avatarManifest.templates[template]?.contextualOutfits?.[uniform] &&
        <p className="fit-note">This age template uses its ordinary outfit. Select Adult, Mature, or Elder to review the uniform.</p>}
      <TemplatePreview key={`${template}/uniforms`} templateId={template} preset="modular" uniform={uniform}
        resolution={resolution} {...identity} />
    </> : view === 'inheritance' ? <AvatarInheritancePreview sourceFor={previewSource} /> :
      crossAge ? <CrossAgePreview gender={crossAgeGender} appearance={crossAgeAppearance} onChange={setCrossAgeAppearance} /> :
      elderSex && registered ? <ElderPreview key={elderSex} sex={elderSex} age={age} onAge={setAge} /> :
      studySex && studyReference ? <MaturePreview key={studySex} sex={studySex} reference={studyReference} age={age} onAge={setAge} /> :
      registered && template ? <TemplatePreview key={`${template}/${effectivePreset}`} templateId={template} preset={effectivePreset}
      resolution={resolution} {...identity} /> : resolution.mode === 'procedural' && <ProceduralPreview resolution={resolution} {...identity} />}
  </main>;
}

createRoot(document.getElementById('avatar-preview')!).render(<App />);
