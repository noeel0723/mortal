import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Appearance } from '../src/engine/appearance';
import { outfitDefaults } from '../src/engine/personalStyle';
import { anchorLabels, avatarManifest, avatarSlots, completeFemaleAvatar, completeFemaleFace, completeMaleAvatar, completeMaleFace,
  femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest';
import type { AvatarAnchor, AvatarSelection, AvatarSlot, AvatarTemplate, AvatarTemplateId } from '../src/portraits/avatarManifest';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions';
import { composeAvatar, resolveAvatarAppearance } from '../src/portraits/avatarScene';
import type { AvatarScene } from '../src/portraits/avatarScene';
import { AvatarPngLayers } from './avatarPng';
import { webAvatarSource } from './avatarSources';
import './avatarPreview.css';

const references = import.meta.glob<string>('../assets/avatars/references/*_reference.png', {
  eager: true, import: 'default', query: '?url',
});
const femalePrototypeSources = import.meta.glob<string>([
  '../assets/avatars/references/female_adult_base.png',
  '../assets/avatars/layers/aligned/**/*_female_*.png',
  '../assets/avatars/layers/palettes/**/*_female_*.png',
  '../assets/avatars/layers/palettes/female_adult_base.skin-*.png',
], { eager: true, import: 'default', query: '?url' });
const previewAvatarSource = (file: string) => femalePrototypeSources[`../assets/avatars/${file}`] ?? webAvatarSource(file);
const slotLabels: Record<AvatarSlot, string> = {
  backHair: 'Back hair', outfit: 'Outfit', head: 'Base head', collar: 'Front collar', tattoo: 'Tattoo', makeup: 'Makeup',
  freckles: 'Freckles', eyebrows: 'Eyebrows', eyes: 'Eyes', nose: 'Nose', mouth: 'Mouth', facialHair: 'Facial hair',
  neckAccessory: 'Neck accessory', earrings: 'Earrings', piercing: 'Piercing', glasses: 'Glasses', frontHair: 'Front hair', headwear: 'Headwear',
};
const anchors = (Object.keys(anchorLabels) as AvatarAnchor[]).filter((anchor) => anchor !== 'origin');
const templates = Object.entries(avatarManifest.templates) as [AvatarTemplateId, AvatarTemplate][];
const assets = Object.entries(avatarManifest.layers);

const portraitSizes = [
  { label: 'Profile', pixels: 144 },
  { label: 'Relationships', pixels: 44 },
  { label: 'Compact list', pixels: 36 },
] as const;

function PortraitSizes({ scene, reference, label: subject }: { scene: AvatarScene<string>; reference: string | undefined; label: string }) {
  return <section className="panel portrait-sizes">
    <header className="panel-header"><div><h2>Portrait sizes</h2><p>Composition on the left, original reference on the right.</p></div></header>
    <div className="size-examples">
      {portraitSizes.map(({ label, pixels }) => <figure className="size-example" key={pixels}>
        <figcaption>{label} · {pixels}px</figcaption>
        <div className="size-pair">
          <div className="portrait-thumbnail" data-testid={`composition-${pixels}`} role="img" aria-label={`Composited ${subject} at ${pixels} pixels`}
            style={{ width: pixels, height: pixels, background: scene.background }}>
            <AvatarPngLayers scene={scene} />
          </div>
          {reference && <img className="portrait-thumbnail" src={reference} width={pixels} height={pixels}
            alt={`${scene.template.label} reference at ${pixels} pixels`} />}
        </div>
      </figure>)}
    </div>
  </section>;
}

type PreviewPreset = 'base' | 'male-face' | 'male-avatar' | 'female-face' | 'female-avatar' | 'modular';
const presetLayers: Record<PreviewPreset, AvatarSelection> = {
  base: {}, 'male-face': completeMaleFace, 'male-avatar': completeMaleAvatar,
  'female-face': completeFemaleFace, 'female-avatar': completeFemaleAvatar, modular: {},
};

function AppearanceControls({ appearance, templateId, onChange }: {
  appearance: Appearance; templateId: AvatarTemplateId; onChange: (appearance: Appearance) => void;
}) {
  const catalog = avatarManifest.catalog[templateId];
  return <section className="panel appearance-panel">
    <header className="panel-header"><div><h2>Appearance</h2><p>Choose a part or palette to inspect its PNG coverage.</p></div></header>
    <div className="layer-form">
      {avatarAppearanceFields.map(({ label, current, component, options }) => {
        const mapping = component ? catalog?.[component] ?? {} : {};
        const available = (key?: string) => !component || !key || Object.hasOwn(mapping, key);
        const createOption = ({ id, label: title, key, basicOutfit }: typeof options[number]) => {
          let name = title;
          if (templateId === 'adult-female') {
            if (component === 'hair' && id === 'Bun') name = 'Natural Messy Bun';
            if (basicOutfit !== undefined && !available(key)) name = outfitDefaults[basicOutfit]!;
          }
          return <option key={id} value={id}>
            {name}
            {available(key) ? '' : ' · Missing PNG'}
          </option>;
        };
        const pngHair = component === 'hair' ? options.filter(({ key }) => available(key)) : [];
        return <label key={label}>{label}
          <select aria-label={label} value={current(appearance)} onChange={(event) => {
            const option = options.find(({ id }) => id === event.target.value);
            if (option) onChange(option.apply(appearance));
          }}>
            {component === 'hair' ? <>
              {pngHair.length > 0 && <optgroup label={`${avatarManifest.templates[templateId].label} PNG options`}>{pngHair.map(createOption)}</optgroup>}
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

function TemplatePreview({ templateId, preset }: { templateId: AvatarTemplateId; preset: PreviewPreset }) {
  const [selection, setSelection] = useState<AvatarSelection>(presetLayers[preset]);
  const [appearance, setAppearance] = useState(templateId === 'adult-female' ? femaleAvatarDefaults : maleAvatarDefaults);
  const [hiddenLayers, setHiddenLayers] = useState<ReadonlySet<AvatarSlot>>(new Set());
  const [baseVisible, setBaseVisible] = useState(true);
  const [guidesVisible, setGuidesVisible] = useState(true);
  const [hiddenAnchors, setHiddenAnchors] = useState<ReadonlySet<AvatarAnchor>>(new Set());
  const [actualSize, setActualSize] = useState(false);
  const [focused, setFocused] = useState<AvatarAnchor | null>(null);
  const [imageErrors, setImageErrors] = useState<string[]>([]);
  const modular = preset === 'modular';
  const scene = modular ? resolveAvatarAppearance(templateId, appearance, previewAvatarSource) : composeAvatar(templateId, selection, previewAvatarSource);
  const { template } = scene;
  const [width, height] = template.size;
  const visibleLayers = scene.layers.filter(({ slot }) => (baseVisible || slot !== 'head') && !hiddenLayers.has(slot));
  const visibleErrors = imageErrors.filter((id) => scene.layers.some((layer) => layer.id === id));
  const issues = [...scene.issues, ...visibleErrors.map((id) => `Could not display ${id}.`)];
  const visibleScene = { ...scene, layers: visibleLayers.some(({ slot }) => slot === 'headwear') ? visibleLayers :
    visibleLayers.map((layer) => layer.clips === undefined ? layer : { ...layer, clips: undefined }) };
  const reference = references[`../assets/avatars/${template.reference.file}`];
  const optionalSlots = avatarSlots.filter((slot) => slot !== 'head');
  const unavailable = optionalSlots.filter((slot) => !assets.some(([, asset]) =>
    asset.slot === slot && asset.templates.includes(templateId) && previewAvatarSource(asset.file) !== undefined));
  const configured = optionalSlots.filter((slot) => !unavailable.includes(slot));

  function selectLayer(slot: AvatarSlot, id?: string) {
    setSelection((previous) => {
      const next = { ...previous, [slot]: id };
      if (id && slot === 'earrings') delete next.piercing;
      if (id && slot === 'piercing') delete next.earrings;
      return next;
    });
  }

  return <div className="workbench">
    <section className="panel composition">
      <header className="panel-header"><div><h2>Layer composition</h2><p>{width} × {height} px · Upper-left origin</p></div>
        <div className="options">
          <label><input type="checkbox" checked={guidesVisible} onChange={(event) => setGuidesVisible(event.target.checked)} /> Show anchors</label>
          <label><input type="checkbox" checked={actualSize} onChange={(event) => setActualSize(event.target.checked)} /> 1:1 pixels</label>
        </div>
      </header>
      <div className={`frame-scroll${actualSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard checker" data-testid="composition"
          style={{ aspectRatio: `${width} / ${height}`, width: actualSize ? width : undefined, background: scene.background }}>
          <AvatarPngLayers key={visibleLayers.map(({ source }) => source).join('|')} scene={visibleScene} onError={(id) =>
            setImageErrors((previous) => previous.includes(id) ? previous : [...previous, id])} />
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
      {modular && <p className={issues.length ? 'problem' : 'supported'} role="status" data-testid="avatar-support">
        {issues.length ? 'Gameplay uses the procedural fallback.' : 'Fully supported by the PNG renderer.'}
      </p>}
      {modular && templateId === 'adult-female' && <p className="problem">Female PNG gameplay activation awaits visual approval.</p>}
      {issues.length > 0 && <ul className="problem">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
    </section>

    <section className="panel reference">
      <header className="panel-header"><div><h2>Complete reference</h2>
        <p>{template.reference.size.join(' × ')} px · Art direction</p></div></header>
      {reference ? <div className={`frame-scroll${actualSize ? ' frame-scroll--native' : ''}`}>
        <img className="reference-image checker" src={reference} width={template.reference.size[0]}
          height={template.reference.size[1]} style={{ width: actualSize ? width : undefined }}
          alt={`${template.label} complete reference`} />
      </div> : <p className="problem">Reference PNG is unavailable.</p>}
    </section>

    {preset !== 'base' && <PortraitSizes scene={visibleScene} reference={reference} label={preset.endsWith('-face') ? 'face' : 'avatar'} />}

    {modular && <AppearanceControls appearance={appearance} templateId={templateId}
      onChange={(next) => { setAppearance(next); setImageErrors([]); }} />}

    <section className="panel inspector">
      <header className="panel-header"><div><h2>Layers</h2><p>{visibleLayers.length} visible · Back to front</p></div></header>
      <div className="layer-form">
        {modular ? scene.layers.map(({ slot, source }) => <label className="base-choice" key={slot}>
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
            asset.slot === slot && asset.templates.includes(templateId) && previewAvatarSource(asset.file) !== undefined);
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

function App() {
  const [template, setTemplate] = useState<AvatarTemplateId>('adult-male');
  const [preset, setPreset] = useState<PreviewPreset>('male-avatar');
  return <main className="preview-shell">
    <header className="page-header">
      <div><h1>Mortal Avatar Preview</h1><p>Inspect the adult PNG templates and alignment guides.</p></div>
      <div className="template-settings">
        <label>Template<select value={template} onChange={(event) => {
          const next = event.target.value as AvatarTemplateId;
          setTemplate(next);
          setPreset(next === 'adult-male' ? 'male-avatar' : 'female-avatar');
        }}>
          {templates.map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
        </select></label>
        <label>Preset<select value={preset} onChange={(event) => setPreset(event.target.value as PreviewPreset)}>
          <option value="base">Clean Base Head</option>
          {template === 'adult-male' ? <>
            <option value="male-face">Complete Male Face</option>
            <option value="male-avatar">Complete Male Avatar</option>
          </> : <>
            <option value="female-face">Complete Female Face</option>
            <option value="female-avatar">Complete Female Avatar</option>
          </>}
          <option value="modular">Modular Appearance</option>
        </select></label>
      </div>
    </header>
    <TemplatePreview key={`${template}/${preset}`} templateId={template} preset={preset} />
  </main>;
}

createRoot(document.getElementById('avatar-preview')!).render(<App />);
