import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { anchorLabels, avatarManifest, avatarSlots } from '../src/portraits/avatarManifest';
import type { AvatarAnchor, AvatarSelection, AvatarSlot, AvatarTemplate, AvatarTemplateId } from '../src/portraits/avatarManifest';
import { composeAvatar } from '../src/portraits/avatarScene';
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

function TemplatePreview({ templateId }: { templateId: AvatarTemplateId }) {
  const [selection, setSelection] = useState<AvatarSelection>({});
  const [baseVisible, setBaseVisible] = useState(true);
  const [guidesVisible, setGuidesVisible] = useState(true);
  const [actualSize, setActualSize] = useState(false);
  const [focused, setFocused] = useState<AvatarAnchor | null>(null);
  const [imageErrors, setImageErrors] = useState<string[]>([]);
  const scene = composeAvatar(templateId, selection, webAvatarSource);
  const { template } = scene;
  const [width, height] = template.size;
  const visibleLayers = scene.layers.filter(({ slot }) => baseVisible || slot !== 'head');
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
          <AvatarPngLayers scene={{ ...scene, layers: visibleLayers }} onError={(id) =>
            setImageErrors((previous) => previous.includes(id) ? previous : [...previous, id])} />
          {guidesVisible && <div className="guides" aria-hidden="true">
            <div className="centerline" style={{ left: `${template.anchors.chin[0] / width * 100}%` }} />
            <div className="eyeline" style={{ top: `${template.anchors.leftEye[1] / height * 100}%` }} />
            {anchors.map((key, index) => {
              const [x, y] = template.anchors[key];
              return <span key={key} className={`marker${focused === key ? ' marker--focused' : ''}`}
                style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }} title={anchorLabels[key]}>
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

    <section className="panel inspector">
      <header className="panel-header"><div><h2>Layers</h2><p>{visibleLayers.length} visible · Back to front</p></div></header>
      <div className="layer-form">
        <label className="base-choice"><input type="checkbox" checked={baseVisible}
          onChange={(event) => setBaseVisible(event.target.checked)} /> Base head
          <code>{avatarManifest.layers[template.base]?.file}</code>
        </label>
        {configured.map((slot) => <label key={slot}>{slotLabels[slot]}<select value={selection[slot] ?? ''}
          onChange={(event) => setSelection((previous) => ({ ...previous, [slot]: event.target.value || undefined }))}>
          <option value="">Hidden</option>
          {assets.filter(([, asset]) => asset.slot === slot && asset.templates.includes(templateId) && webAvatarSource(asset.file) !== undefined)
            .map(([id, asset]) => <option key={id} value={id}>{asset.label}</option>)}
        </select></label>)}
      </div>
      {unavailable.length > 0 && <details className="missing"><summary>{unavailable.length} slots awaiting PNGs</summary>
        <ul>{unavailable.map((slot) => <li key={slot}>{slotLabels[slot]}</li>)}</ul>
      </details>}
    </section>

    <section className="panel anchor-panel">
      <header className="panel-header"><div><h2>Anchor coordinates</h2><p>Left and right from the viewer’s perspective.</p></div></header>
      <div className="anchor-grid">
        {anchors.map((key, index) => <button key={key} type="button" aria-pressed={focused === key}
          onClick={() => { setGuidesVisible(true); setFocused(focused === key ? null : key); }}>
          <span className="label-number">{index + 1}</span>
          <span>{anchorLabels[key]}</span>
          <code>{template.anchors[key].join(', ')}</code>
        </button>)}
      </div>
    </section>
  </div>;
}

function App() {
  const [template, setTemplate] = useState<AvatarTemplateId>('adult-male');
  return <main className="preview-shell">
    <header className="page-header">
      <div><h1>Mortal Avatar Preview</h1><p>Inspect the adult PNG templates and alignment guides.</p></div>
      <label>Template<select value={template} onChange={(event) => setTemplate(event.target.value as AvatarTemplateId)}>
        {templates.map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
      </select></label>
    </header>
    <TemplatePreview key={template} templateId={template} />
  </main>;
}

createRoot(document.getElementById('avatar-preview')!).render(<App />);
