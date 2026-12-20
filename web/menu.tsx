import { useEffect, useRef, useState } from 'react';
import { backgrounds, backgroundLabels, defaultBirthYear, firstBirthYear, lastBirthYear, talents, talentLabels } from '../src/data/veyra';
import { talentSpecFor } from '../src/data/talents';
import { birthRoyalOptions } from '../src/data/royalty';
import { cityCatalog, countries, countryIds, countryOf, isCountryId, residenceLocation } from '../src/data/geography';
import type { CountryId } from '../src/data/geography';
import { culturalNames } from '../src/data/npcNames';
import type { ProfileInput, Talent } from '../src/engine/types';
import { creationAppearance } from '../src/engine/appearance';
import { en } from '../src/i18n/en';
import { readCemeteryRecords, readSavedPortraits, useGame } from './browserStore';
import { RibbonsCollectionSection } from './cemeteryPages';
import type { RibbonId } from '../src/data/ribbons';
import { playSfx, setAudioMuted } from './audio';
import { CountryFlag } from './countryFlag';
import { DetailDialog } from './detailDialog';
import { MenuRow } from './playDirectory';
import { maxPortableBytes, portableSizeError } from '../src/database/portableSave';
import { Button, Feedback, Heading, Icon, Mark, Rows } from './ui';
import { Portrait, PortraitEditor } from './portraits';
import { webAppearanceCatalog } from './appearanceCatalog';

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
          <Button icon="headstone" kind="quiet" onClick={() => navigate('cemetery')}>Cemetery</Button>
          <Button icon="trophy" kind="quiet" onClick={() => navigate('achievements')}>Achievements</Button>
          <Button icon="settings" kind="quiet" onClick={() => navigate('settings')}>Settings</Button>
        </div>
        <Feedback error={problem} />
        {!ready && problem && <Button icon="load" disabled={busy} onClick={() => void initialize()}>Retry loading saves</Button>}
      </section>
    </main>
  );
}

const rainbowPalette = ['green', 'yellow', 'orange', 'red', 'purple', 'blue'] as const;

function pickOne<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

function buildRandomDraft(): { profile: ProfileInput; appearance: typeof creationAppearance } {
  const realIds = countryIds.filter((id) => id !== 'veyra');
  const countryId: CountryId = pickOne(realIds.length ? realIds : countryIds);
  const cityId = pickOne(countries[countryId].cities);
  const cityName = cityCatalog[cityId].name;
  const gender: ProfileInput['gender'] = Math.random() < 0.5 ? 'man' : 'woman';
  const names = culturalNames[countryId];
  const firstName = pickOne(names[gender]);
  const lastName = pickOne(names.surnames);
  return {
    profile: {
      firstName,
      lastName,
      gender,
      country: countries[countryId].name,
      ...residenceLocation(cityName),
      background: 'middle-income',
      birthYear: defaultBirthYear,
      talent: null,
    },
    appearance: {
      ...creationAppearance,
      hair: gender === 'woman' ? 'Baby Classic Bob' : 'Baby Messy Fringe',
    },
  };
}

type CreatorStep = 'main' | 'name' | 'gender' | 'country' | 'city' | 'talent' | 'royalty' | 'appearance' | 'background';

export function NewLife({ start, cancel }: { start: (profile?: ProfileInput) => void; cancel: () => void }) {
  const { ready, busy, problem, clearMessage } = useGame();
  const [initial] = useState(() => buildRandomDraft());
  const [profile, setProfile] = useState<ProfileInput>(initial.profile);
  const [appearance, setAppearance] = useState(initial.appearance);
  const [step, setStep] = useState<CreatorStep>('main');
  const [draftFirst, setDraftFirst] = useState(initial.profile.firstName);
  const [draftLast, setDraftLast] = useState(initial.profile.lastName);

  const region = countryOf(profile.city);
  const familyFirst = culturalNames[region].nameOrder === 'family-first';
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'New Character';
  const startLabelName = profile.firstName.trim() || 'New';

  function randomizeAll() {
    clearMessage();
    const next = buildRandomDraft();
    setProfile(next.profile);
    setAppearance(next.appearance);
    setDraftFirst(next.profile.firstName);
    setDraftLast(next.profile.lastName);
    playSfx('tap');
  }

  function pickGender(gender: ProfileInput['gender']) {
    clearMessage();
    const names = culturalNames[region];
    const nextFirst = pickOne(names[gender]);
    setProfile((current) => ({ ...current, gender, firstName: nextFirst }));
    setDraftFirst(nextFirst);
    if (!webAppearanceCatalog.editorChoice({ age: 0, gender }, appearance, 'hair', appearance.hair)) {
      setAppearance((current) => ({ ...current, hair: gender === 'woman' ? 'Baby Classic Bob' : 'Baby Messy Fringe' }));
    }
    setStep('main');
  }

  function pickCountry(id: CountryId) {
    if (!isCountryId(id)) return;
    clearMessage();
    const cityName = cityCatalog[countries[id].cities[0]].name;
    const names = culturalNames[id];
    const nextFirst = pickOne(names[profile.gender]);
    const nextLast = pickOne(names.surnames);
    setProfile((current) => ({
      ...current,
      country: countries[id].name,
      ...residenceLocation(cityName),
      firstName: nextFirst,
      lastName: nextLast,
    }));
    setDraftFirst(nextFirst);
    setDraftLast(nextLast);
    setStep('main');
  }

  function pickCity(cityId: (typeof countries)[CountryId]['cities'][number]) {
    clearMessage();
    setProfile((current) => ({ ...current, ...residenceLocation(cityCatalog[cityId].name) }));
    setStep('main');
  }

  function openNameStep() {
    setDraftFirst(profile.firstName);
    setDraftLast(profile.lastName);
    setStep('name');
  }

  function saveName() {
    clearMessage();
    setProfile((current) => ({
      ...current,
      firstName: draftFirst.trim() || current.firstName,
      lastName: region === 'id' ? draftLast.trim() : (draftLast.trim() || current.lastName),
    }));
    setStep('main');
  }

  const talentSpec = talentSpecFor(profile.talent);

  return (
    <main className="bitlife-creator" id="main">
      <div className="bl-creator-top">
        <button
          type="button"
          className="bl-circle-btn"
          aria-label={step === 'main' ? 'Back to Main Menu' : 'Back'}
          onClick={() => (step === 'main' ? cancel() : setStep('main'))}
        >
          {step === 'main' ? '✕' : '‹'}
        </button>
        <div className="bl-creator-title">
          {step === 'main' ? (
            <>
              <span aria-hidden="true">🌱</span>
              <h1>New Life</h1>
            </>
          ) : (
            <>
              <span aria-hidden="true">⚡</span>
              <h1>
                {step === 'name' ? 'Name'
                  : step === 'gender' ? 'Gender'
                    : step === 'country' ? 'Country'
                      : step === 'city' ? 'City'
                        : step === 'talent' ? 'Special Talent'
                          : step === 'royalty' ? 'Royal Status'
                            : step === 'appearance' ? 'Appearance'
                              : 'Background'}
              </h1>
            </>
          )}
        </div>
        <button
          type="button"
          className="bl-circle-btn"
          aria-label="Randomize character"
          title="Randomize character"
          onClick={randomizeAll}
        >
          ↻
        </button>
      </div>

      {step === 'main' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Start a new life!</p>
          <button
            type="button"
            className="bl-pill bl-pill--green bl-pill--cta"
            disabled={!ready || busy}
            onClick={() => start({ ...profile, appearance })}
          >
            <strong>Start {startLabelName}&apos;s life!</strong>
          </button>

          <hr className="bl-divider" />

          <div className="bl-pill-stack">
            <button type="button" className="bl-pill bl-pill--blue" onClick={openNameStep}>
              <strong>{fullName}</strong>
              <span>Name</span>
            </button>

            <button type="button" className="bl-pill bl-pill--blue" onClick={() => setStep('gender')}>
              <strong>{profile.gender === 'man' ? '♂ Male' : '♀ Female'}</strong>
              <span>Gender</span>
            </button>

            <button type="button" className="bl-pill bl-pill--blue" onClick={() => setStep('country')}>
              <strong className="bl-pill-flag-row">
                <CountryFlag countryId={region} label={profile.country} />
                {profile.country}
              </strong>
              <span>Country</span>
            </button>

            <button type="button" className="bl-pill bl-pill--blue" onClick={() => setStep('city')}>
              <strong className="bl-pill-flag-row">
                <CountryFlag countryId={region} label={profile.city} />
                {profile.city}
              </strong>
              <span>City</span>
            </button>

            <button type="button" className="bl-pill bl-pill--orange" onClick={() => setStep('talent')}>
              <strong>
                {talentSpec ? `${talentSpec.emoji} ${talentLabels[profile.talent!]}` : '✨ Select your special talent'}
              </strong>
              {talentSpec && <span>Special Talent</span>}
            </button>

            <button type="button" className="bl-pill bl-pill--purple" onClick={() => setStep('royalty')}>
              <strong>
                👑 {birthRoyalOptions.find((o) => o.id === (profile.royalty ?? null))?.label ?? 'Commoner'}
              </strong>
              <span>Royal Status</span>
            </button>

            <button type="button" className="bl-pill bl-pill--gold" onClick={() => setStep('appearance')}>
              <strong>🎨 Select your appearance</strong>
              <span>Portrait &amp; Style</span>
            </button>

            <button type="button" className="bl-pill bl-pill--gold" onClick={() => setStep('background')}>
              <strong>🏡 {backgroundLabels[profile.background]} · {profile.birthYear}</strong>
              <span>Background &amp; Birth Year</span>
            </button>
          </div>

          <Feedback error={problem} />
        </div>
      )}

      {step === 'name' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Select your name!</p>
          <div className="bl-name-card">
            <label className="bl-field">
              <span>{familyFirst ? 'Given Name' : 'First Name'}</span>
              <input
                maxLength={28}
                value={draftFirst}
                autoComplete="off"
                onChange={(e) => setDraftFirst(e.target.value)}
              />
            </label>
            <label className="bl-field">
              <span>{region === 'id' ? 'Last Name (optional)' : familyFirst ? 'Family Name' : 'Last Name'}</span>
              <input
                maxLength={28}
                value={draftLast}
                autoComplete="off"
                onChange={(e) => setDraftLast(e.target.value)}
              />
            </label>
          </div>
          <button type="button" className="bl-pill bl-pill--green bl-pill--cta" onClick={saveName}>
            <strong>Save</strong>
          </button>
        </div>
      )}

      {step === 'gender' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Pick your gender!</p>
          <div className="bl-pill-stack">
            <button type="button" className="bl-pill bl-pill--blue" onClick={() => pickGender('man')}>
              <strong>♂ Male</strong>
            </button>
            <button type="button" className="bl-pill bl-pill--pink" onClick={() => pickGender('woman')}>
              <strong>♀ Female</strong>
            </button>
          </div>
        </div>
      )}

      {step === 'country' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Pick your country!</p>
          <div className="bl-pill-stack">
            {countryIds.map((id, idx) => (
              <button
                key={id}
                type="button"
                className={`bl-pill bl-pill--${rainbowPalette[idx % rainbowPalette.length]}`}
                onClick={() => pickCountry(id)}
              >
                <strong className="bl-pill-flag-row">
                  <CountryFlag countryId={id} label={countries[id].name} />
                  {countries[id].name}
                </strong>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'city' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Pick your place or city!</p>
          <div className="bl-pill-stack">
            {countries[region].cities.map((cityId, idx) => (
              <button
                key={cityId}
                type="button"
                className={`bl-pill bl-pill--${rainbowPalette[idx % rainbowPalette.length]}`}
                onClick={() => pickCity(cityId)}
              >
                <strong className="bl-pill-flag-row">
                  <CountryFlag countryId={region} label={cityCatalog[cityId].name} />
                  {cityCatalog[cityId].name}
                </strong>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'talent' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Pick your special talent!</p>
          <div className="bl-pill-stack">
            <button
              type="button"
              className="bl-pill bl-pill--blue"
              onClick={() => { setProfile((c) => ({ ...c, talent: null })); setStep('main'); }}
            >
              <strong>None (Balanced Life)</strong>
            </button>
            {talents.map((item, idx) => {
              const spec = talentSpecFor(item);
              return (
                <button
                  key={item}
                  type="button"
                  className={`bl-pill bl-pill--${rainbowPalette[idx % rainbowPalette.length]}`}
                  onClick={() => { setProfile((c) => ({ ...c, talent: item as Talent })); setStep('main'); }}
                >
                  <strong>{spec ? `${spec.emoji} ` : ''}{talentLabels[item]}</strong>
                  {spec && <span>{spec.shortSummary}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 'royalty' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Choose your royal birthright!</p>
          <div className="bl-pill-stack">
            {birthRoyalOptions.map((item, idx) => (
              <button
                key={item.label}
                type="button"
                className={`bl-pill bl-pill--${item.id === null ? 'blue' : rainbowPalette[(idx + 3) % rainbowPalette.length]}`}
                onClick={() => { setProfile((c) => ({ ...c, royalty: item.id })); setStep('main'); }}
              >
                <strong>{item.id ? `👑 ${item.label}` : item.label}</strong>
                <span>{item.detail}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'appearance' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Customize your appearance!</p>
          <div className="bl-appearance-card">
            <PortraitEditor appearance={appearance} age={0} gender={profile.gender} hairOnly={false} onChange={setAppearance} />
          </div>
          <button type="button" className="bl-pill bl-pill--green bl-pill--cta" onClick={() => setStep('main')}>
            <strong>Save</strong>
          </button>
        </div>
      )}

      {step === 'background' && (
        <div className="bl-creator-body">
          <p className="bl-creator-subtitle">Pick family background &amp; birth year!</p>
          <div className="bl-pill-stack">
            {backgrounds.map((bg, idx) => (
              <button
                key={bg}
                type="button"
                className={`bl-pill bl-pill--${rainbowPalette[idx % rainbowPalette.length]}`}
                onClick={() => setProfile((c) => ({ ...c, background: bg }))}
              >
                <strong>{backgroundLabels[bg]}{profile.background === bg ? ' ✓' : ''}</strong>
              </button>
            ))}
          </div>
          <div className="bl-name-card">
            <label className="bl-field">
              <span>Birth Year ({firstBirthYear}–{lastBirthYear})</span>
              <input
                type="number"
                min={firstBirthYear}
                max={lastBirthYear}
                value={Number.isNaN(profile.birthYear) ? '' : profile.birthYear}
                onChange={(e) => setProfile((c) => ({ ...c, birthYear: e.target.valueAsNumber || defaultBirthYear }))}
              />
            </label>
          </div>
          <button type="button" className="bl-pill bl-pill--green bl-pill--cta" onClick={() => setStep('main')}>
            <strong>Save</strong>
          </button>
        </div>
      )}
    </main>
  );
}

export function CustomLife({ start, cancel }: { start: (profile?: ProfileInput) => void; cancel: () => void }) {
  return <NewLife start={start} cancel={cancel} />;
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
  const [earnedRibbons, setEarnedRibbons] = useState<Set<RibbonId>>(() => new Set());
  const [selected, setSelected] = useState<{ title: string; detail: string; earned: boolean } | null>(null);
  useEffect(() => {
    let current = true;
    if (saves.length) {
      void readSavedPortraits().then((result) => {
        if (current) setHasDynasty([...result.values()].some((item) => (item.generation ?? 1) > 1));
      }).catch(() => undefined);
      void readCemeteryRecords().then((records) => {
        if (current) setEarnedRibbons(new Set(records.map((entry) => entry.ribbon.id)));
      }).catch(() => undefined);
    }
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
    <RibbonsCollectionSection earnedIds={earnedRibbons} />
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
