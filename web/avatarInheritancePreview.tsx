import { useState } from 'react';
import { founderGenetics, geneticTraitKeys, geneticTraitOptions, inheritPhysicalTraits } from '../src/engine/geneticInheritance';
import type { GeneticParent, GeneticTraits } from '../src/engine/geneticInheritance';
import { generateNpcAppearanceV2 } from '../src/engine/npcAppearance';
import type { Gender } from '../src/engine/types';
import { genderLabels } from '../src/data/veyra';
import { inspectAvatarAppearance } from '../src/portraits/avatarCatalogQueries';
import { femaleAvatarDefaults, fittedBasicOutfitLabels, maleAvatarDefaults } from '../src/portraits/avatarManifest';
import { portraitSrc } from '../src/portraits/portrait';
import { basicOutfitLabels } from '../src/engine/personalStyle';
import { WebAvatarPng } from './avatarPng';

const traitLabels: Record<keyof GeneticTraits, string> = {
  skin: 'Skin tone', naturalHairColor: 'Natural hair color', eyeColor: 'Iris color', eyes: 'Eye shape',
  eyebrows: 'Eyebrows', nose: 'Nose', mouth: 'Mouth', freckles: 'Freckles',
};
type PartialTraits = Partial<GeneticTraits>;

function ParentTraits({ label, traits, reset, onChange }: { label: string; traits: PartialTraits; reset: PartialTraits;
  onChange: (traits: PartialTraits) => void }) {
  return <fieldset className="inheritance-parent">
    <legend>{label}</legend>
    <div className="layer-form">
      {geneticTraitKeys.map((key) => <label key={key}>{traitLabels[key]}
        <select aria-label={`${label} ${traitLabels[key]}`} value={traits[key] ?? ''} onChange={(event) => {
          const value = event.target.value;
          onChange({ ...traits, [key]: geneticTraitOptions[key].find((choice) => String(choice) === value) });
        }}><option value="">Unknown</option>{geneticTraitOptions[key].map((value) => <option key={value} value={value}>{value}</option>)}</select>
      </label>)}
    </div>
    <button type="button" onClick={() => onChange({})}>Clear {label.toLowerCase()} traits</button>{' '}
    <button type="button" onClick={() => onChange(reset)}>Restore {label.toLowerCase()} example</button>
  </fieldset>;
}

const exampleA = founderGenetics({ ...maleAvatarDefaults, eyes: 'Sharp', hairColor: 'Ink', skin: 4 }).traits;
const exampleB = founderGenetics({ ...femaleAvatarDefaults, eyes: 'Soft', hairColor: 'Honey', skin: 1, freckles: 'Freckles' }).traits;
const sourceLabel = ({ parent, slot }: { parent: string | null; slot: number }) => parent ?? `Independent contribution ${slot + 1}`;

export function AvatarInheritancePreview({ sourceFor }: { sourceFor: (path: string) => string | undefined }) {
  const [seed, setSeed] = useState(731);
  const [childId, setChildId] = useState('child');
  const [gender, setGender] = useState<Gender>('woman');
  const [first, setFirst] = useState<PartialTraits>(exampleA);
  const [second, setSecond] = useState<PartialTraits>(exampleB);
  const parents: GeneticParent[] = [first, second].map((traits, index) => ({ id: index === 0 ? 'Parent A' : 'Parent B',
    ...(Object.values(traits).some((value) => value !== undefined) && { genetics: { version: 1, origin: 'founder', traits } }),
  }));

  return <section className="panel cross-age-panel" data-testid="avatar-inheritance">
    <header className="panel-header"><div><h2>Inheritance diagnostics</h2><p>Compare sibling traits and portrait compatibility using the same seed and parent profiles.</p></div></header>
    <div className="layer-form inheritance-controls">
      <label>Family seed<input type="number" min={0} max={0xffffffff} value={seed} onChange={(event) => {
        const value = event.target.valueAsNumber;
        if (Number.isInteger(value) && value >= 0 && value <= 0xffffffff) setSeed(value);
      }} /></label>
      <label>Child ID prefix<input maxLength={40} value={childId} onChange={(event) => setChildId(event.target.value)} /></label>
      <label>Child anatomy<select value={gender} onChange={(event) => setGender(event.target.value as Gender)}>
        {Object.entries(genderLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </div>
    <div className="inheritance-parents">
      <ParentTraits label="Parent A" traits={first} reset={exampleA} onChange={setFirst} />
      <ParentTraits label="Parent B" traits={second} reset={exampleB} onChange={setSecond} />
    </div>
    <div className="cross-age-grid">{[1, 2, 3].map((index) => {
      const id = `${childId.trim() || 'child'}-${index}`;
      const child = inheritPhysicalTraits(seed, id, parents, gender);
      return <article className="cross-age-card" key={index} data-testid={`inheritance-sibling-${index}`}>
        <h3>{id}</h3>
        <div className="inheritance-portraits">{[0, 18].map((age) => {
          const label = age === 0 ? 'Infant' : 'Adult';
          const appearance = generateNpcAppearanceV2(seed, id, { age, gender }, child.physical);
          const { resolution, fallbackReasons } = inspectAvatarAppearance(appearance, age, gender, sourceFor);
          const fallback = <img className="procedural-portrait" src={portraitSrc(appearance, age, gender)} alt="" />;
          const outfits = fittedBasicOutfitLabels(resolution.templateId) ?? basicOutfitLabels({ age, gender });
          return <figure key={age} data-testid={`inheritance-age-${age}`}>
            {resolution.mode === 'png' ? <WebAvatarPng key={JSON.stringify(resolution.scene.layers)} scene={resolution.scene}
              className="cross-age-portrait" templateId={resolution.templateId} label={`${label} portrait`} fallback={fallback} /> :
              <span className="cross-age-portrait" data-avatar-renderer="procedural" role="img" aria-label={`${label} portrait`}>{fallback}</span>}
            <figcaption><strong>{label}</strong><br />{appearance.hair} · {outfits[appearance.outfit] ?? `Basic outfit ${appearance.outfit}`}<br />
              {resolution.mode === 'png' ? 'PNG compatible' : 'Procedural fallback'}</figcaption>
            {fallbackReasons.length > 0 && <ul>{fallbackReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
          </figure>;
        })}</div>
        <details><summary>Physical traits and sources</summary><dl>
          {geneticTraitKeys.map((key) => <div key={key}><dt>{traitLabels[key]}</dt><dd>{child.genetics.traits[key]} · {key === 'skin' ?
            child.skinSources.map((source) => `${source.value} (${sourceLabel(source)})`).join(' + ') : sourceLabel(child.sources[key])}</dd></div>)}
        </dl></details>
      </article>;
    })}</div>
  </section>;
}
