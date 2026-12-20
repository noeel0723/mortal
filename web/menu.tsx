import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { backgrounds, backgroundLabels, defaultBirthYear, firstBirthYear, genderLabels, lastBirthYear, talents, talentLabels } from '../src/data/veyra';
import { talentSpecFor } from '../src/data/talents';
import { cityCatalog, cityIdFor, countries, countryIds, countryOf, isCountryId, residenceLocation } from '../src/data/geography';
import { culturalNames } from '../src/data/npcNames';
import type { ProfileInput, Talent } from '../src/engine/types';
import { creationAppearance } from '../src/engine/appearance';
import { en } from '../src/i18n/en';
import { readSavedPortraits, useGame } from './browserStore';
import { playSfx, setAudioMuted } from './audio';
import { DetailDialog } from './detailDialog';
import { MenuRow } from './playDirectory';
import { maxPortableBytes, portableSizeError } from '../src/database/portableSave';
import { Button, Feedback, Heading, Icon, Mark, Rows } from './ui';
import { Portrait, PortraitEditor } from './portraits';
import { webAppearanceCatalog, webNewLifeGenders } from './appearanceCatalog';

export function Welcome({ onOpen, navigate }: { onOpen: (id: string) => void; navigate: (page: string) => void }) {
  const { ready, saves, busy, problem, initialize } = useGame();
  const recent = saves[0];
  return (
    <main className="welcome-grid" id="main">
      <section className="hero" aria-labelledby="mortal-title">
        <div className="orbit orbit--outer" aria-hidden="true" />
        <div className="orbit orbit--middle" aria-hidden="true" />
        <div className="orbit orbit--inner" aria-hidden="true" />
        <div className="orbit-node orbit-node--large" aria-hidden="true" />
        <div className="orbit-node orbit-node--small" aria-hidden="true" />
        <Mark className="hero-mark" />
        <h1 id="mortal-title">{en.title}</h1>
        <p>{en.tagline}</p>
      </section>
      <section className="welcome-actions" aria-labelledby="your-life">
        <div className="welcome-intro">
          <h2 id="your-life">Your life in Mortal</h2>
          <p>Start at birth, make your own choices, and see where life takes you.</p>
        </div>
        {recent && <div className="recent">
          <span>Most recent life</span>
          <strong>{recent.name}</strong>
          <small>{recent.completed ? 'Completed' : en.age(recent.age)} · {recent.city}</small>
        </div>}
        <div className="action-stack">
          <Button icon="continue" kind={recent ? 'primary' : 'plain'} disabled={!recent || busy}
            onClick={() => { if (recent) onOpen(recent.id); }}>{en.continueLife}</Button>
          <Button icon="new" kind={recent ? 'plain' : 'primary'} disabled={!ready || busy} onClick={() => navigate('new')}>{en.newLife}</Button>
        </div>
        <div className="menu-shortcuts">
          <Button icon="load" kind="quiet" onClick={() => navigate('saves')}>Saved Lives</Button>
          <Button icon="trophy" kind="quiet" onClick={() => navigate('achievements')}>Achievements</Button>
          <Button icon="settings" kind="quiet" onClick={() => navigate('settings')}>Settings</Button>
        </div>
        <Feedback error={problem} />
        {!ready && problem && <Button icon="load" disabled={busy} onClick={() => void initialize()}>Retry loading saves</Button>}
      </section>
    </main>
  );
}

export function NewLife({ start, customize }: { start: () => void; customize: () => void }) {
  const { ready, busy, problem } = useGame();
  return (
    <main className="inner" id="main">
      <Heading title="New Life" detail="Choose how your story begins." />
      <div className="mode-grid">
        <section className="surface mode">
          <Icon name="random" />
          <h2>Random Life</h2><p>Discover your name, family, and hometown when you’re born.</p>
          <Button icon="random" kind="primary" disabled={!ready || busy} onClick={start}>Start Random Life</Button>
        </section>
        <section className="surface mode">
          <Icon name="custom" />
          <h2>Custom Life</h2><p>Choose your identity, portrait, birthplace, and background.</p>
          <Button icon="custom" disabled={busy} onClick={customize}>Create a Character</Button>
        </section>
      </div>
      <Feedback error={problem} />
    </main>
  );
}

export function CustomLife({ start, cancel }: { start: (profile: ProfileInput) => void; cancel: () => void }) {
  const { ready, busy, problem, clearMessage } = useGame();
  const [profile, setProfile] = useState<ProfileInput>({
    firstName: '', lastName: '', gender: 'woman', country: countries.us.name, ...residenceLocation('New York'), background: 'middle-income',
    birthYear: defaultBirthYear, talent: null,
  });
  const [appearance, setAppearance] = useState(() => ({ ...creationAppearance, hair: 'Baby Classic Bob' as const }));
  const region = countryOf(profile.city);
  const familyFirst = culturalNames[region].nameOrder === 'family-first';
  function setCountry(id: string) {
    if (!isCountryId(id)) return;
    clearMessage();
    const city = cityCatalog[countries[id].cities[0]].name;
    setProfile((current) => ({ ...current, country: countries[id].name, ...residenceLocation(city) }));
  }
  function setCity(id: string) {
    const next = countries[region].cities.find((item) => item === id);
    if (!next) return;
    clearMessage();
    setProfile((current) => ({ ...current, ...residenceLocation(cityCatalog[next].name) }));
  }
  function set<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    clearMessage();
    setProfile((current) => ({ ...current, [key]: value }));
  }
  function setGender(gender: ProfileInput['gender']) {
    set('gender', gender);
    if (!webAppearanceCatalog.editorChoice({ age: 0, gender }, appearance, 'hair', appearance.hair)) {
      setAppearance({ ...appearance, hair: gender === 'woman' ? 'Baby Classic Bob' : 'Baby Messy Fringe' });
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    start({ ...profile, appearance });
  }
  return (
    <main className="inner" id="main">
      <Heading title="Custom Life" action={<Button icon="close" kind="quiet" onClick={cancel}>Cancel</Button>} />
      <form onSubmit={submit} className="surface profile-form">
        <div className="field-grid">
          <label>{familyFirst ? 'Given name' : 'First name'}<input required maxLength={28} value={profile.firstName} autoComplete="off" onChange={(e) => set('firstName', e.target.value)} /></label>
          <label>{region === 'id' ? 'Last name (optional)' : familyFirst ? 'Family name' : 'Last name'}<input required={region !== 'id'} maxLength={28} value={profile.lastName} autoComplete="off" onChange={(e) => set('lastName', e.target.value)} /></label>
          <label>Gender identity<select value={profile.gender} onChange={(e) => setGender(e.target.value as ProfileInput['gender'])}>
            {webNewLifeGenders.map((item) => <option key={item} value={item}>{genderLabels[item]}</option>)}
          </select></label>
          <label>Birth year<input type="number" required min={firstBirthYear} max={lastBirthYear}
            value={Number.isNaN(profile.birthYear) ? '' : profile.birthYear} onChange={(e) => set('birthYear', e.target.valueAsNumber)} /></label>
          <label>Birth country<select value={region} onChange={(e) => setCountry(e.target.value)}>
            {countryIds.map((id) => <option key={id} value={id}>{countries[id].name}</option>)}
          </select></label>
          <label>Birth city<select value={cityIdFor(profile.city)} onChange={(e) => setCity(e.target.value)}>
            {countries[region].cities.map((id) => <option key={id} value={id}>{cityCatalog[id].name}</option>)}
          </select></label>
          <label>Family background<select value={profile.background} onChange={(e) => set('background', e.target.value as ProfileInput['background'])}>
            {backgrounds.map((item) => <option key={item} value={item}>{backgroundLabels[item]}</option>)}
          </select></label>
          <label>Special talent<select value={profile.talent ?? ''} onChange={(e) => set('talent', (e.target.value as Talent) || null)}>
            <option value="">None</option>{talents.map((item) => <option key={item} value={item}>{talentLabels[item]}</option>)}
          </select>
          {profile.talent && talentSpecFor(profile.talent) && <small>{talentSpecFor(profile.talent)!.shortSummary}</small>}
          </label>
        </div>
        <fieldset className="portrait-fieldset"><legend>Appearance</legend>
          <PortraitEditor appearance={appearance} age={0} gender={profile.gender} hairOnly={false} onChange={setAppearance} />
        </fieldset>
        <Feedback error={problem} />
        <Button icon="new" kind="primary" type="submit" disabled={!ready || busy}>Begin Life</Button>
      </form>
    </main>
  );
}

export function SavedLives({ open }: { open: (id: string) => void }) {
  const { saves, busy, problem, notice, remove, importSave, exportSave } = useGame();
  const picker = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [portraits, setPortraits] = useState<Awaited<ReturnType<typeof readSavedPortraits>>>();
  useEffect(() => {
    let current = true;
    if (saves.length) void readSavedPortraits().then((result) => {
      if (current) setPortraits(result);
    }).catch(() => {
      if (current) setPortraits(undefined);
    });
    return () => { current = false; };
  }, [saves]);
  async function deleteLife(id: string) {
    if (await remove(id)) setDeleting(null);
  }
  function download(text: string, filename: string) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <main className="inner" id="main">
      <Heading title="Saved Lives" detail="Stored in this browser." />
      <Feedback error={problem} notice={notice} />
      <Button icon="upload" onClick={() => picker.current?.click()} disabled={busy}>Import Save</Button>
      <input ref={picker} type="file" hidden accept=".json,application/json" aria-label="Mortal save file" onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void importSave(async () => {
          if (file.size > maxPortableBytes) throw new Error(portableSizeError);
          return file.text();
        });
      }} />
      <section className="surface saves-list" aria-label="Saved lives">
        {!saves.length && <p>Start a new life and it will appear here.</p>}
        {saves.map((save) => <div className="save-row" key={save.id}>
          <div className="initials" aria-hidden="true">{portraits?.has(save.id) ? <Portrait {...portraits.get(save.id)!} /> :
            save.name.split(/\s+/).filter(Boolean).map((part) => Array.from(part)[0]).slice(0, 2).join('')}</div>
          <div className="save-name">
            <strong>
              {save.name}
              {(portraits?.get(save.id)?.generation ?? 1) > 1 && <span className="gen-badge">Gen {portraits?.get(save.id)?.generation}</span>}
            </strong>
            <span>{save.completed ? 'Completed' : en.age(save.age)} · {save.city} · {save.year}</span>
          </div>
          <div className="save-controls">
            <Button icon={save.completed ? 'history' : 'continue'} onClick={() => open(save.id)} disabled={busy}>Open</Button>
            <Button icon="download" kind="quiet" aria-label={`Export ${save.name}’s life`} onClick={() => void exportSave(save.id, download)} disabled={busy}>Export</Button>
            <Button icon="delete" kind="quiet" aria-label={`Delete ${save.name}’s life`} onClick={() => setDeleting(save.id)} disabled={busy}>Delete</Button>
          </div>
          {deleting === save.id && <div className="save-confirm">
            <p>Delete {save.name}’s saved life from this browser?</p>
            <Button icon="close" onClick={() => setDeleting(null)} disabled={busy}>Cancel</Button>
            <Button icon="delete" kind="danger" onClick={() => void deleteLife(save.id)} disabled={busy}>Delete permanently</Button>
          </div>}
        </div>)}
      </section>
    </main>
  );
}

export function Achievements() {
  const saves = useGame((state) => state.saves);
  const slotLife = useGame((state) => state.slot?.life);
  const [hasDynasty, setHasDynasty] = useState(false);
  const [selected, setSelected] = useState<{ title: string; detail: string; earned: boolean } | null>(null);
  useEffect(() => {
    let current = true;
    if (saves.length) void readSavedPortraits().then((result) => {
      if (current) setHasDynasty([...result.values()].some((item) => (item.generation ?? 1) > 1));
    }).catch(() => undefined);
    return () => { current = false; };
  }, [saves]);
  const hasCompany = (slotLife?.business?.companies.length ?? 0) > 0;
  const hasIpo = slotLife?.business?.companies.some((c) => c.public) ?? false;
  const isGlobalIcon = (slotLife?.fame?.fame ?? 0) >= 85;
  const hasAward = (slotLife?.fame?.awards.length ?? 0) > 0;
  const isCombatChamp = Object.keys(slotLife?.combat?.championships ?? {}).length > 0;
  const milestones = [
    { title: 'First Chapter', detail: 'Start a life.', earned: saves.length > 0 },
    { title: 'School’s Out', detail: 'Graduate from high school at age 18.', earned: saves.some((life) => life.age >= 18) },
    { title: 'Half a Century', detail: 'Reach age 50.', earned: saves.some((life) => life.age >= 50) },
    { title: 'A Life Lived', detail: 'Complete a life.', earned: saves.some((life) => life.completed) },
    { title: 'Founder & CEO', detail: 'Found your own company in Business & CEO.', earned: hasCompany },
    { title: 'Ring the Bell', detail: 'Take a company public through an IPO.', earned: hasIpo },
    { title: 'Global Icon', detail: 'Reach 85% Fame in Fame & Entertainment.', earned: isGlobalIcon },
    { title: 'Award Winner', detail: 'Win a major Music or Acting award.', earned: hasAward },
    { title: 'World Champion Fighter', detail: 'Win a pro championship belt in Combat Sports.', earned: isCombatChamp },
    { title: 'Dynasty Builder', detail: 'Continue a family legacy into Generation 2 or beyond.', earned: hasDynasty },
  ];
  return <>
    <div className="achievement-catalog">
      {milestones.map((item) => (
        <MenuRow
          key={item.title}
          icon={item.earned ? 'trophy' : 'star'}
          title={item.title}
          detail={item.detail}
          value={item.earned ? 'Earned' : 'Locked'}
          opensDialog
          onClick={() => setSelected(item)}
        />
      ))}
    </div>
    {selected && (
      <DetailDialog
        title={selected.title}
        description={selected.detail}
        eventCategory="Achievements"
        titleIcon={<Icon name={selected.earned ? 'trophy' : 'star'} />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={() => setSelected(null)}
      >
        <Rows items={[
          { label: 'Status', value: selected.earned ? 'Earned' : 'Locked' },
          { label: 'Requirement', value: selected.detail },
        ]} />
      </DetailDialog>
    )}
  </>;
}

export function Settings() {
  const { haptics, sound, mature, toggleHaptics, toggleSound, toggleMature, ready, busy, problem, notice } = useGame();
  const supportsVibration = typeof navigator.vibrate === 'function';
  async function handleSoundToggle() {
    const turningOn = !sound;
    if (await toggleSound() && turningOn) {
      setAudioMuted(false);
      playSfx('toggle', true);
    }
  }
  return <>
    <Rows items={[
      { label: 'Language', value: 'English' },
      { label: 'Sound effects', value: sound ? 'On (minimalist)' : 'Muted' },
      { label: 'Mature content (21+)', value: mature ? 'Enabled (FWB, VIP Nightlife, Adult Hub)' : 'Hidden' },
      { label: 'Save location', value: 'This browser' },
    ]} />
    <div className="settings-actions">
      <Button icon={sound ? 'soundOn' : 'soundOff'} disabled={busy || !ready} onClick={() => void handleSoundToggle()}>
        {sound ? 'Mute Sound Effects' : 'Unmute Sound Effects'}
      </Button>
      <Button icon="fire" disabled={busy || !ready} onClick={() => void toggleMature()}>
        {mature ? 'Hide 21+ Mature Content' : 'Enable 21+ Mature Content'}
      </Button>
      {supportsVibration && <Button icon="phone" disabled={busy || !ready} onClick={() => void toggleHaptics()}>
        {haptics ? 'Turn Haptics Off' : 'Turn Haptics On'}
      </Button>}
    </div>
    <Feedback error={problem} notice={notice} />
  </>;
}
