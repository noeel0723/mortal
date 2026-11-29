import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { anchorLabels, avatarManifest, avatarSlots, completeMaleAvatar, completeMaleFace } from '../src/portraits/avatarManifest';
import type { AvatarAnchor, AvatarSelection, AvatarSlot, AvatarTemplate, AvatarTemplateId } from '../src/portraits/avatarManifest';
import { composeAvatar } from '../src/portraits/avatarScene';
import type { AvatarScene } from '../src/portraits/avatarScene';
import { AvatarPngLayers } from './avatarPng';
import { webAvatarSource } from './avatarSources';
import './avatarPreview.css';

const references = import.meta.glob<string>('../assets/avatars/references/*_reference.png', {
  eager: true, import: 'default', query: '?url',
});
const slotLabels: Record<AvatarSlot, string> = {
  backHair: 'Back hair', outfit: 'Outfit', head: 'Base head', collar: 'Front collar', tattoo: 'Tattoo', makeup: 'Makeup',
  eyebrows: 'Eyebrows', eyes: 'Eyes', nose: 'Nose', mouth: 'Mouth', facialHair: 'Facial hair',
  neckAccessory: 'Neck accessory', earrings: 'Earrings', glasses: 'Glasses', frontHair: 'Front hair', headwear: 'Headwear',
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
            style={{ width: pixels, height: pixels }}>
            <AvatarPngLayers scene={scene} />
          </div>
          {reference && <img className="portrait-thumbnail" src={reference} width={pixels} height={pixels}
            alt={`Original male reference at ${pixels} pixels`} />}
        </div>
      </figure>)}
    </div>
  </section>;
}

type PreviewPreset = 'base' | 'male-face' | 'male-avatar';
const presetLayers: Record<PreviewPreset, AvatarSelection> = { base: {}, 'male-face': completeMaleFace, 'male-avatar': completeMaleAvatar };

function TemplatePreview({ templateId, preset }: { templateId: AvatarTemplateId; preset: PreviewPreset }) {
  const [selection, setSelection] = useState<AvatarSelection>(presetLayers[preset]);
  const [baseVisible, setBaseVisible] = useState(true);
  const [guidesVisible, setGuidesVisible] = useState(true);
  const [hiddenAnchors, setHiddenAnchors] = useState<ReadonlySet<AvatarAnchor>>(new Set());
  const [actualSize, setActualSize] = useState(false);
  const [focused, setFocused] = useState<AvatarAnchor | null>(null);
  const [imageErrors, setImageErrors] = useState<string[]>([]);
  const scene = composeAvatar(templateId, selection, webAvatarSource);
  const { template } = scene;
  const [width, height] = template.size;
  const visibleLayers = scene.layers.filter(({ slot }) => baseVisible || slot !== 'head');
  const visibleScene = { ...scene, layers: visibleLayers };
  const reference = references[`../assets/avatars/${template.reference.file}`];
  const optionalSlots = avatarSlots.filter((slot) => slot !== 'head');
  const unavailable = optionalSlots.filter((slot) => !assets.some(([, asset]) =>
    asset.slot === slot && asset.templates.includes(templateId) && webAvatarSource(asset.file) !== undefined));
  const configured = optionalSlots.filter((slot) => !unavailable.includes(slot));

  return <div className="workbench">
    <section className="panel composition">
      <header className="panel-header"><div><h2>Layer composition</h2><p>{width} × {height} px · Upper-left origin</p></div>
        <div className="options">
          <label><input type="checkbox" checked={guidesVisible} onChange={(event) => setGuidesVisible(event.target.checked)} /> Show anchors</label>
          <label><input type="checkbox" checked={actualSize} onChange={(event) => setActualSize(event.target.checked)} /> 1:1 pixels</label>
        </div>
      </header>
      <div className={`frame-scroll${actualSize ? ' frame-scroll--native' : ''}`}>
        <div className="artboard checker" style={{ aspectRatio: `${width} / ${height}`, width: actualSize ? width : undefined }} data-testid="composition">
          <AvatarPngLayers scene={visibleScene} onError={(id) =>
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
      {(scene.issues.length > 0 || imageErrors.length > 0) && <p className="problem" role="status">
        {[...scene.issues, ...imageErrors.map((id) => `Could not display ${id}.`)].join(' ')}
      </p>}
    </section>

    <section className="panel reference">
      <header className="panel-header"><div><h2>Complete reference</h2>
        <p>{template.reference.size.join(' × ')} px · Art direction</p></div></header>
      {reference ? <img className="reference-image checker" src={reference} width={template.reference.size[0]}
        height={template.reference.size[1]} alt={`${template.label} complete reference`} /> : <p className="problem">Reference PNG is unavailable.</p>}
    </section>

    {preset !== 'base' && <PortraitSizes scene={visibleScene} reference={reference} label={preset === 'male-avatar' ? 'avatar' : 'face'} />}

    <section className="panel inspector">
      <header className="panel-header"><div><h2>Layers</h2><p>{visibleLayers.length} visible · Back to front</p></div></header>
      <div className="layer-form">
        <label className="base-choice"><input type="checkbox" checked={baseVisible}
          onChange={(event) => setBaseVisible(event.target.checked)} /> Base head
          <code>{avatarManifest.layers[template.base]?.file}</code>
        </label>
        {configured.map((slot) => {
          const options = assets.filter(([, asset]) =>
            asset.slot === slot && asset.templates.includes(templateId) && webAvatarSource(asset.file) !== undefined);
          const [id, asset] = options[0]!;
          if (options.length === 1) return <label className="base-choice" key={slot}>
            <input type="checkbox" checked={selection[slot] === id}
              onChange={(event) => setSelection((previous) => ({ ...previous, [slot]: event.target.checked ? id : undefined }))} />
            {slotLabels[slot]} <code>{asset.label}</code>
          </label>;
          return <label key={slot}>{slotLabels[slot]}<select value={selection[slot] ?? ''}
            onChange={(event) => setSelection((previous) => ({ ...previous, [slot]: event.target.value || undefined }))}>
            <option value="">Hidden</option>
            {options.map(([id, asset]) => <option key={id} value={id}>{asset.label}</option>)}
          </select></label>;
        })}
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
          setPreset(next === 'adult-male' ? 'male-avatar' : 'base');
        }}>
          {templates.map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
        </select></label>
        <label>Preset<select value={preset} onChange={(event) => setPreset(event.target.value as PreviewPreset)}>
          <option value="base">Base Head</option>
          {template === 'adult-male' && <>
            <option value="male-face">Complete Male Face</option>
            <option value="male-avatar">Complete Male Avatar</option>
          </>}
        </select></label>
      </div>
    </header>
    <TemplatePreview key={`${template}/${preset}`} templateId={template} preset={preset} />
  </main>;
}

createRoot(document.getElementById('avatar-preview')!).render(<App />);
