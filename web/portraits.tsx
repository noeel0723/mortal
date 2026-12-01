import { useState } from 'react';
import { appearanceChanged, appearanceIssue, appearanceOptions, facialDetails, appearancePreview, canEditFace, faceFields, hairFields } from '../src/engine/appearance';
import type { Appearance } from '../src/engine/appearance';
import type { Gender, Life } from '../src/engine/types';
import { portraitSize, portraitSrc } from '../src/portraits/portrait';
import { useGame } from './browserStore';
import { Button } from './ui';
import { avatarLayerKey } from '../src/components/avatarLayerReadiness';
import { avatarManifest, avatarTemplateFor, fittedBasicOutfitLabels } from '../src/portraits/avatarManifest';
import { portraitAge } from '../src/portraits/portraitAge';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene';
import { WebAvatarPng } from './avatarPng';
import { webAvatarSource } from './avatarSources';

export function webTeenOutfitLabels({ age, gender }: Pick<Life['character'], 'age' | 'gender'>) {
  const id = avatarTemplateFor(portraitAge(age), gender);
  const labels = id && webAvatarTemplateSupport.includes(id) ? fittedBasicOutfitLabels(id) : undefined;
  return labels?.every((label) => label !== undefined) ? labels : undefined;
}

export function Portrait({ appearance, age, gender, label = '', large = false }: {
  appearance: Appearance; age: number; gender: Gender; label?: string; large?: boolean;
}) {
  const avatar = resolvePlayableAvatar(appearance, age, gender, webAvatarSource, avatarManifest, webAvatarTemplateSupport);
  const className = `portrait${large ? ' portrait--large' : ''}`;
  const src = portraitSrc(appearance, age, gender);
  if (avatar.mode === 'procedural') return <img className={className} src={src} alt={label} width={portraitSize} height={portraitSize} data-avatar-renderer="procedural" />;
  return <WebAvatarPng key={avatarLayerKey(avatar.scene.layers)} scene={avatar.scene} templateId={avatar.templateId} label={label} className={className}
    fallback={<img className={className} src={src} alt="" width={portraitSize} height={portraitSize} style={{ width: '100%' }} />} />;
}

export function PortraitEditor({ appearance, age, gender, hairOnly, onChange }: {
  appearance: Appearance; age: number; gender: Gender; hairOnly: boolean; onChange: (appearance: Appearance) => void;
}) {
  const fields = hairOnly ? hairFields : [...hairFields, ...faceFields, 'eyebrows', 'freckles'] as const;
  const options = { ...appearanceOptions, ...facialDetails };
  const birthPreview = !hairOnly && age === 0;
  return <div className="portrait-editor">
    <div className="portrait-previews">
      <figure><Portrait appearance={appearance} age={age} gender={gender} label="Portrait preview" large />
        {birthPreview && <figcaption>At birth</figcaption>}</figure>
      {birthPreview && <figure><Portrait appearance={appearance} age={24} gender={gender} label="Adult portrait preview" large /><figcaption>As an adult</figcaption></figure>}
    </div>
    <div className="field-grid">
      {fields.map((key) => {
        const { label, values } = options[key];
        return <label key={key}>{label}<select value={appearance[key] ?? values[0]} onChange={(event) => onChange({ ...appearance, [key]: event.target.value })}>
          {values.map((item) => <option key={item} value={item}>{item}</option>)}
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
  const issue = appearanceIssue(life, hairOnly);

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
