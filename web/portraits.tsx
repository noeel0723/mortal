import { memo, useState } from 'react';
import { appearanceChanged, appearanceIssue, appearanceOptions, facialDetails, appearancePreview, canEditFace, faceFields, hairFields } from '../src/engine/appearance';
import type { Appearance } from '../src/engine/appearance';
import type { Gender, Life } from '../src/engine/types';
import { portraitSize, portraitSrc } from '../src/portraits/portrait';
import { useGame } from './browserStore';
import { Button } from './ui';
import { avatarManifest, avatarTemplateFor, fittedBasicOutfitLabels } from '../src/portraits/avatarManifest';
import { portraitAge } from '../src/portraits/portraitAge';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene';
import { WebAvatarPng } from './avatarPng';
import { webAvatarSource } from './avatarSources';
import { webAppearanceCatalog } from './appearanceCatalog';

export function webFittedOutfitLabels({ age, gender }: Pick<Life['character'], 'age' | 'gender'>) {
  const stage = portraitAge(age);
  const id = avatarTemplateFor(stage, gender);
  const labels = id && webAvatarTemplateSupport.includes(id) ? fittedBasicOutfitLabels(id) : undefined;
  if (stage === 'infant' && labels?.[0]) return labels.map((label) => label ?? labels[0]!);
  return labels?.every((label) => label !== undefined) ? labels : undefined;
}

export const Portrait = memo(function Portrait({ appearance, age, gender, label = '', large = false }: {
  appearance: Appearance; age: number; gender: Gender; label?: string; large?: boolean;
}) {
  const avatar = resolvePlayableAvatar(appearance, age, gender, webAvatarSource, avatarManifest, webAvatarTemplateSupport);
  const className = `portrait${large ? ' portrait--large' : ''}`;
  const src = portraitSrc(appearance, age, gender);
  if (avatar.mode === 'procedural') return <img className={className} src={src} alt={label} width={portraitSize} height={portraitSize} data-avatar-renderer="procedural" />;
  return <WebAvatarPng scene={avatar.scene} templateId={avatar.templateId} label={label} className={className}
    fallback={<img className={className} src={src} alt="" width={portraitSize} height={portraitSize} style={{ width: '100%' }} />} />;
});

export function PortraitEditor({ appearance, age, gender, hairOnly, onChange }: {
  appearance: Appearance; age: number; gender: Gender; hairOnly: boolean; onChange: (appearance: Appearance) => void;
}) {
  const fields = hairOnly ? hairFields : [...hairFields, ...faceFields, 'eyebrows', 'freckles'] as const;
  const options = { ...appearanceOptions, ...facialDetails };
  const birthPreview = !hairOnly && age === 0;
  const context = { age, gender };
  const adultFallback = birthPreview && gender !== 'nonbinary' &&
    resolvePlayableAvatar(appearance, 24, gender, webAvatarSource, avatarManifest, webAvatarTemplateSupport).mode === 'procedural';
  return <div className="portrait-editor">
    <div className="portrait-previews">
      <figure><Portrait appearance={appearance} age={age} gender={gender} label="Portrait preview" large />
        {birthPreview && <figcaption>At birth</figcaption>}</figure>
      {birthPreview && <figure><Portrait appearance={appearance} age={24} gender={gender} label="Adult portrait preview" large /><figcaption>As an adult</figcaption></figure>}
    </div>
    {adultFallback && <p className="play-empty">The adult preview uses a procedural portrait. Age-appropriate hairstyles are available through My Appearance as this character grows.</p>}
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
