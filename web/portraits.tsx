import { memo, useState } from 'react';
import { appearanceChanged, appearanceIssue, appearanceOptions, facialDetails, appearancePreview, canEditFace, faceFields, hairFields } from '../src/engine/appearance';
import type { Appearance } from '../src/engine/appearance';
import type { Gender, Life } from '../src/engine/types';
import { useGame } from './browserStore';
import { Button } from './ui';
import { avatarManifest, avatarTemplateFor, fittedBasicOutfitLabels } from '../src/portraits/avatarManifest';
import type { AvatarOutfitContext } from '../src/portraits/avatarManifest';
import { avatarSkinMidtones, avatarSkinTones } from '../src/portraits/avatarPalettes';
import { portraitAge } from '../src/portraits/portraitAge';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene';
import { WebAvatarPng } from './avatarPng';
import { webAvatarSource } from './avatarSources';
import { webAppearanceCatalog } from './appearanceCatalog';
import { faceViewport, frameWithinViewport } from './portraitFraming';
import { resolveWebPortrait } from './resolvePortrait';

const recoverySources = import.meta.glob<string>('./portrait-recovery/*.png', { eager: true, import: 'default', query: '?inline' });

export function webFittedOutfitLabels({ age, gender }: Pick<Life['character'], 'age' | 'gender'>) {
  const stage = portraitAge(age);
  const id = avatarTemplateFor(stage, gender);
  const labels = id && webAvatarTemplateSupport.includes(id) ? fittedBasicOutfitLabels(id) : undefined;
  if (stage === 'infant' && labels?.[0]) return labels.map((label) => label ?? labels[0]!);
  return labels?.every((label) => label !== undefined) ? labels : undefined;
}

export const Portrait = memo(function Portrait({ appearance, age, gender, label = '', large = false, focusFace = false, headOnly = false, context, smooth }: {
  appearance: Appearance; age: number; gender: Gender; label?: string; large?: boolean; focusFace?: boolean; headOnly?: boolean;
  context?: AvatarOutfitContext; smooth?: boolean;
}) {
  const avatar = resolveWebPortrait(appearance, age, gender, webAvatarSource, context);
  const closeUp = focusFace || headOnly;
  const smoothRendering = smooth ?? true;
  const className = `portrait${large ? ' portrait--large' : ''}${closeUp ? ' portrait--face' : ''}${headOnly ? ' portrait--head' : ''}`;
  const template = avatarManifest.templates[avatar.templateId];
  const framing = headOnly ? 'head' : 'face';
  const recoveryViewport = closeUp && template ? faceViewport({ template, layers: [] }, framing) : undefined;
  const recovery = <img className="portrait-recovery" src={recoverySources[`./portrait-recovery/${avatar.templateId}.png`]}
    style={{
      imageRendering: smoothRendering ? 'auto' : 'pixelated',
      ...(recoveryViewport && template && { position: 'absolute' as const, ...frameWithinViewport({
        x: 0, y: 0, width: template.size[0], height: template.size[1],
      }, recoveryViewport) }),
    }}
    alt="" width={120} height={120} />;
  if (avatar.mode === 'fallback-image') return <span className={className}
    role={label ? 'img' : undefined} aria-label={label || undefined}
    data-avatar-renderer="png" data-avatar-template={avatar.templateId} data-avatar-state="fallback-image">
    {recovery}
  </span>;
  const scene = headOnly ? { ...avatar.scene, layers: avatar.scene.layers.filter(({ slot }) =>
    slot !== 'upperBody' && slot !== 'outfit' && slot !== 'collar' && slot !== 'neckAccessory') } : avatar.scene;
  return <WebAvatarPng scene={scene} templateId={avatar.templateId} label={label} className={className}
    viewport={closeUp ? faceViewport(scene, framing) : undefined} recovery={recovery}
    adapted={avatar.adapted} transparent smooth={smoothRendering} />;
});

export function PortraitEditor({ appearance, age, gender, hairOnly, onChange }: {
  appearance: Appearance; age: number; gender: Gender; hairOnly: boolean; onChange: (appearance: Appearance) => void;
}) {
  const fields = hairOnly ? hairFields : [...hairFields, ...faceFields, 'eyebrows', 'freckles'] as const;
  const options = { ...appearanceOptions, ...facialDetails };
  const birthPreview = !hairOnly && age === 0;
  const context = { age, gender };
  const adult = birthPreview ? resolveWebPortrait(appearance, 24, gender, webAvatarSource) : undefined;
  const adultHair = adult?.mode === 'png' ?
    adult.scene.compatibility?.find(({ component, resolved }) => component === 'hair' && resolved !== appearance.hair)?.resolved : undefined;
  return <div className="portrait-editor">
    <div className={birthPreview ? 'portrait-previews portrait-previews--birth' : 'portrait-previews'}>
      <figure><Portrait appearance={appearance} age={age} gender={gender} label="Portrait preview" large />
        {birthPreview && <figcaption>At birth</figcaption>}</figure>
      {birthPreview && <figure><Portrait appearance={appearance} age={24} gender={gender} label="Adult portrait preview" large />
        <figcaption>As an adult{adultHair && ` · ${adultHair}`}</figcaption></figure>}
    </div>
    {birthPreview && <fieldset className="skin-tone-picker">
      <legend>Skin tone</legend>
      <div className="skin-tone-options">
        {avatarSkinTones.map((skin, index) => <input key={skin} type="radio" name="portrait-skin"
          aria-label={`Skin tone ${index + 1} of ${avatarSkinTones.length}`} value={skin}
          style={{ backgroundColor: `#${avatarSkinMidtones[index]!.toString(16).padStart(6, '0')}` }}
          checked={appearance.skin === skin}
          disabled={!!webAppearanceCatalog.editorIssue(context, appearance, { ...appearance, skin })}
          onChange={() => onChange({ ...appearance, skin })} />)}
      </div>
    </fieldset>}
    <div className="field-grid">
      {fields.map((key) => {
        const { label, values } = options[key];
        const current = appearance[key] ?? values[0];
        const available = values.filter((item) => webAppearanceCatalog.editorChoice(context, appearance, key, item));
        return <label key={key}>{label}<select value={current} onChange={(event) => onChange({ ...appearance, [key]: event.target.value })}>
          {!available.some((item) => item === current) && <option value={current} disabled>{current} (saved choice)</option>}
          {available.map((item) => <option key={item} value={item}>{item}</option>)}
        </select></label>;
      })}
    </div>
  </div>;
}

export function AppearancePage({ life, back }: { life: Life; back: () => void }) {
  const { busy, dispatch } = useGame();
  const { appearance, age } = life.character;
  const [draft, setDraft] = useState(appearance);
  const hairOnly = !canEditFace(age);
  const issue = appearanceIssue(life, hairOnly) ?? webAppearanceCatalog.editorIssue(life.character, appearance, appearancePreview(appearance, draft, age));

  async function save() {
    const action = hairOnly ? { type: 'change-hair' as const, choices: { hair: draft.hair, hairColor: draft.hairColor } } :
      { type: 'change-appearance' as const, choices: draft };
    if (await dispatch(action)) back();
  }

  return <div className="appearance-panel">
    <PortraitEditor appearance={appearancePreview(appearance, draft, age)} age={age} gender={life.character.gender} hairOnly={hairOnly} onChange={setDraft} />
    {issue && <p className="play-empty">{issue}</p>}
    <Button icon="save" kind="primary" disabled={busy || !!issue || !appearanceChanged(appearance, draft, hairOnly)} onClick={() => void save()}>
      {hairOnly ? 'Save Hairstyle' : 'Save Appearance'}
    </Button>
    <Button icon="close" disabled={busy} onClick={back}>Cancel</Button>
  </div>;
}
