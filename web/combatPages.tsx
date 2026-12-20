import { useState } from 'react';
import {
  combatMaxCampsPerYear,
  combatMaxFightsPerYear,
  combatMinimumAge,
  combatMinimumHealth,
  disciplineSpecs,
  fightGameplanSpecs,
  fightStanceSpecs,
  nicknameSuggestions,
  promotionSpecs,
  weightClassSpecs,
} from '../src/data/combat';
import {
  activeCombatCareer,
  activeCombatInjury,
  availableCombatBouts,
  combatActionIssue,
  combatDebutIssues,
  combatInjuryBlock,
  combatOverall,
  combatRecordText,
  combatRequiredSkill,
  combatWeeklyHours,
} from '../src/engine/combat';
import {
  combatDisciplines,
  fightGameplans,
  fightStances,
  promotionTiers,
  weightClasses,
} from '../src/engine/combatTypes';
import type {
  BoutSlot,
  CombatDiscipline,
  CombatTrainingFocus,
  FightGameplan,
  FightStance,
  PromotionTier,
  WeightClass,
} from '../src/engine/combatTypes';
import { characterName } from '../src/engine/personNames';
import { skillAt } from '../src/engine/skills';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

export const combatPageTitles = {
  'combat-career': 'Combat Sports',
} as const;

export function CombatCareerPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const state = life.combat;

  const [debutDiscipline, setDebutDiscipline] = useState<CombatDiscipline | null>(null);
  const [debutWeight, setDebutWeight] = useState<WeightClass>('welterweight');
  const [nickname, setNickname] = useState<string>(nicknameSuggestions[0]);

  const [dialog, setDialog] = useState<'camp' | 'fight' | 'promotions' | 'weight' | 'history' | 'retire' | null>(null);
  const [boutSlot, setBoutSlot] = useState<BoutSlot>('contender');
  const [stance, setStance] = useState<FightStance>('respectful');
  const [gameplan, setGameplan] = useState<FightGameplan>('points');

  const openDialog = (next: typeof dialog) => {
    clearMessage();
    setDialog(next);
  };

  if (!state) {
    const skill = skillAt(life, 'martial-arts').proficiency;
    const requiredSkill = combatRequiredSkill(life);
    const issues = combatDebutIssues(life);
    const ready = issues.length === 0;
    const debutAction = debutDiscipline
      ? { type: 'combat-debut' as const, discipline: debutDiscipline, weightClass: debutWeight, nickname }
      : undefined;
    const debutErr = debutAction ? combatActionIssue(life, debutAction) : null;

    return <>
      <CatalogProfile
        life={life}
        label="Combat Sports overview"
        title="Combat Sports"
        icon="martialArts"
        detail={ready ? 'Eligible for pro debut · MMA & Boxing' : issues[0]}
        value={`OVR ${combatOverall(life)}`}
        category="Professional Sports"
        description="Turn pro in MMA or Boxing, climb rankings, and win world titles."
        details={<Rows items={[
          { label: 'Status', value: ready ? 'Ready to turn pro' : issues[0] },
          { label: 'Age requirement', value: `${life.character.age} / ${combatMinimumAge}+` },
          { label: 'Martial Arts skill', value: `${skill}% (need ${requiredSkill}%)` },
          { label: 'Health', value: `${life.character.attributes.health}% (need ${combatMinimumHealth}%)` },
          { label: 'Estimated Fight Rating', value: combatOverall(life) },
        ]} />}
      >
        <PageMeter label="Martial Arts" value={skill} tone="metric" />
        <PageMeter label="Health" value={life.character.attributes.health} tone="metric" />
      </CatalogProfile>

      <PageGroup title="Choose Discipline">
        {combatDisciplines.map((id) => {
          const spec = disciplineSpecs[id];
          return (
            <MenuRow
              key={id}
              icon={spec.icon}
              title={spec.name}
              detail={id === 'mma' ? 'Striking, grappling & 5-round titles.' : 'Power, footwork & 12-round titles.'}
              opensDialog
              disabled={busy}
              onClick={() => {
                clearMessage();
                setDebutDiscipline(id);
              }}
            />
          );
        })}
        <MenuRow
          icon="study"
          title="Train Martial Arts"
          detail={`Current skill ${skill}% · Need ${requiredSkill}% to debut.`}
          chevron
          onClick={() => go('skill', 'martial-arts~combat-career')}
        />
      </PageGroup>

      {debutDiscipline && debutAction && (
        <DetailDialog
          title={`Debut in ${disciplineSpecs[debutDiscipline].shortName}`}
          description={disciplineSpecs[debutDiscipline].description}
          eventCategory="Combat Sports"
          titleIcon={<Icon name={disciplineSpecs[debutDiscipline].icon} />}
          mode="selection"
          variant="activity"
          dismissDisabled={busy}
          onDismiss={() => setDebutDiscipline(null)}
          actions={
            <div className="event-options">
              <Button
                icon="martialArts"
                kind="primary"
                disabled={busy || !!debutErr}
                onClick={() => void dispatch(debutAction).then((ok) => { if (ok) setDebutDiscipline(null); })}
              >
                Turn Pro
              </Button>
              <Button icon="close" kind="quiet" disabled={busy} onClick={() => setDebutDiscipline(null)}>Cancel</Button>
            </div>
          }
        >
          <div className="biz-dialog-meters">
            <PageMeter label="Martial Arts" value={skill} tone="metric" />
            <PageMeter label="Health" value={life.character.attributes.health} tone="metric" />
            <PageMeter label="Fight Rating" value={combatOverall(life)} tone="metric" />
          </div>
          <div className="biz-form">
            <label htmlFor="combat-weight">Weight Class</label>
            <select
              id="combat-weight"
              value={debutWeight}
              onChange={(e) => setDebutWeight(e.target.value as WeightClass)}
            >
              {weightClasses.map((wc) => (
                <option key={wc} value={wc}>
                  {weightClassSpecs[wc].label} ({weightClassSpecs[wc].limit})
                </option>
              ))}
            </select>
            <label htmlFor="combat-nickname">Fight Nickname (optional)</label>
            <input
              id="combat-nickname"
              type="text"
              maxLength={28}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. The Viper"
            />
          </div>
          {debutErr && <p className="healthcare-hint">{debutErr}</p>}
          <Feedback error={problem} />
        </DetailDialog>
      )}
    </>;
  }

  const active = activeCombatCareer(life);
  const disc = disciplineSpecs[state.discipline];
  const promo = promotionSpecs[state.promotion];
  const wc = weightClassSpecs[state.weightClass];
  const ovr = combatOverall(life);
  const recordText = combatRecordText(state);
  const annual = state.annual?.year === life.year ? state.annual : { year: life.year, camps: 0, fights: 0 };
  const injury = activeCombatInjury(life);
  const injuryBlock = combatInjuryBlock(life);
  const bouts = active ? availableCombatBouts(life) : [];
  const selectedBout = bouts.find((b) => b.slot === boutSlot) ?? bouts[0];
  const campIssue = active ? combatActionIssue(life, { type: 'combat-camp', focus: 'striking' }) : null;
  const fightIssue = active && selectedBout
    ? combatActionIssue(life, { type: 'combat-fight', slot: selectedBout.slot, stance, gameplan })
    : null;
  const beltCount = Object.keys(state.championships).length;
  const totalDefenses = Object.values(state.championships).reduce((sum, n) => sum + (n ?? 0), 0);
  const fighterTitle = state.nickname ? `${characterName(life.character)} “${state.nickname}”` : characterName(life.character);
  const rankLabel = state.beltHeld
    ? `${weightClassSpecs[state.beltHeld].label} Champion`
    : state.ranking
      ? `Ranked #${state.ranking}`
      : 'Unranked';
  const nextPromotions = promotionTiers.filter((t) => promotionTiers.indexOf(t) > promotionTiers.indexOf(state.promotion));

  const campOptions: { focus: CombatTrainingFocus; label: string; value: number; detail: string }[] = [
    { focus: 'striking', label: 'Striking', value: state.attributes.striking, detail: 'Sharpen punches, power & timing.' },
    { focus: 'secondary', label: disc.secondaryLabel, value: state.attributes.secondary, detail: state.discipline === 'mma' ? 'Takedowns, ground control & subs.' : 'Angles, defense & ring control.' },
    { focus: 'cardio', label: 'Cardio', value: state.attributes.cardio, detail: 'Boost endurance for late rounds.' },
    { focus: 'iq', label: 'Fight IQ', value: state.attributes.iq, detail: 'Improve reads, counters & composure.' },
  ];

  return <>
    <CatalogProfile
      life={life}
      label="Combat Sports fighter profile"
      title={fighterTitle}
      icon={state.beltHeld ? 'crown' : disc.icon}
      detail={`${disc.shortName} · ${wc.label} · ${promo.name} · ${recordText}`}
      value={state.retiredYear !== undefined ? (state.hallOfFame ? 'Hall of Fame' : 'Retired') : `OVR ${ovr}`}
      category="Combat Sports"
      description={`${rankLabel} in ${promo.name}.`}
      details={<Rows items={[
        { label: 'Discipline', value: disc.name },
        { label: 'Promotion', value: promo.name },
        { label: 'Weight class', value: `${wc.label} (${wc.limit})` },
        { label: 'Standing', value: state.retiredYear !== undefined ? `Retired (${state.retiredYear})` : rankLabel },
        { label: 'Pro record', value: recordText },
        ...(state.subWins > 0 ? [{ label: 'Submission wins', value: state.subWins }] : []),
        { label: 'Titles / Defenses', value: beltCount > 0 ? `${beltCount} division${beltCount > 1 ? 's' : ''} · ${totalDefenses} defense${totalDefenses === 1 ? '' : 's'}` : 'None yet' },
        { label: 'Weekly training', value: active ? `${combatWeeklyHours(life)} hr/wk` : 'Retired' },
        { label: 'Career purses', value: money(state.careerEarnings) },
        ...(state.hallOfFame ? [{ label: 'Legacy', value: 'Hall of Fame Inductee' }] : []),
      ]} />}
    >
      <PageMeter label="Fight Rating" value={ovr} tone="metric" />
      <PageMeter label="Camp Sharpness" value={state.sharpness} tone="metric" />
      <PageMeter label="Fight Hype" value={state.hype} tone="metric" />
      <PageMeter label="Wear & Tear" value={state.wear} tone="inverse" />
    </CatalogProfile>

    {injury && (
      <PageGroup title="Medical Alert">
        <MenuRow
          icon="medical"
          title={injury.definition.name}
          detail={injuryBlock ? 'Visit Doctor to recover before fighting.' : 'Healing well · Cleared for light camp.'}
          value={`${injury.condition.clinical?.progress ?? 0}%`}
          chevron
          onClick={() => go('doctor', 'combat-career')}
        />
      </PageGroup>
    )}

    {active && (
      <PageGroup title="Fight Camp & Bout">
        <MenuRow
          icon="fitness"
          title="Fight Camp"
          detail={campIssue ?? `${annual.camps}/${combatMaxCampsPerYear} camps used · Boost stats & sharpness.`}
          opensDialog
          disabled={busy || !!campIssue}
          onClick={() => openDialog('camp')}
        />
        <MenuRow
          icon="fire"
          title="Book a Fight"
          detail={injuryBlock ?? (annual.fights >= combatMaxFightsPerYear
            ? `${combatMaxFightsPerYear}/${combatMaxFightsPerYear} bouts fought this year.`
            : `${annual.fights}/${combatMaxFightsPerYear} bouts · ${bouts.some((b) => b.titleBout) ? 'Title shot ready!' : 'Choose opponent & gameplan.'}`)}
          opensDialog
          disabled={busy || annual.fights >= combatMaxFightsPerYear || !!injuryBlock}
          onClick={() => {
            if (bouts.length && !bouts.some((b) => b.slot === boutSlot)) setBoutSlot(bouts[0]!.slot);
            openDialog('fight');
          }}
        />
      </PageGroup>
    )}

    {active && (
      <PageGroup title="Career & Promotion">
        <MenuRow
          icon="trophy"
          title="Promotions"
          detail={nextPromotions.length ? `Current: ${promo.name} · Move up tiers.` : `Top tier · ${promo.name}.`}
          opensDialog
          disabled={busy}
          onClick={() => openDialog('promotions')}
        />
        <MenuRow
          icon="martialArts"
          title="Weight Class"
          detail={`${wc.label} (${wc.limit}) · Chase another belt.`}
          opensDialog
          disabled={busy}
          onClick={() => openDialog('weight')}
        />
        <MenuRow
          icon="retire"
          title="Retire from Fighting"
          detail="Hang up your gloves with your record."
          opensDialog
          disabled={busy}
          onClick={() => openDialog('retire')}
        />
      </PageGroup>
    )}

    <PageGroup title="Records">
      <MenuRow
        icon="history"
        title="Fight History"
        detail={state.history.length ? `${state.history.length} pro bouts · ${money(state.careerEarnings)} earned.` : 'No bouts fought yet.'}
        opensDialog
        onClick={() => openDialog('history')}
      />
      <MenuRow
        icon="study"
        title="Train Martial Arts"
        detail={`Martial Arts ${skillAt(life, 'martial-arts').proficiency}% · Sharpen base craft.`}
        chevron
        onClick={() => go('skill', 'martial-arts~combat-career')}
      />
    </PageGroup>

    {dialog === 'camp' && active && (
      <DetailDialog
        title="Fight Camp"
        description="Choose one focus to sharpen before your next bout."
        eventCategory="Combat Sports"
        titleIcon={<Icon name="fitness" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="achievement-catalog">
          {campOptions.map((item) => (
            <MenuRow
              key={item.focus}
              icon="fitness"
              title={item.label}
              detail={item.detail}
              value={`${item.value}`}
              disabled={busy || !!campIssue}
              onClick={() => void dispatch({ type: 'combat-camp', focus: item.focus }).then((ok) => { if (ok) setDialog(null); })}
            >
              <PageMeter label={item.label} value={item.value} tone="metric" />
            </MenuRow>
          ))}
        </div>
        {campIssue && <p className="healthcare-hint">{campIssue}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'fight' && active && selectedBout && (
      <DetailDialog
        title={selectedBout.titleBout ? (selectedBout.isDefense ? 'Title Defense' : 'Championship Bout') : 'Book a Fight'}
        description="Pick your matchup, weigh-in stance, and fight gameplan."
        eventCategory="Combat Sports"
        titleIcon={<Icon name={selectedBout.titleBout ? 'crown' : 'fire'} />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <div className="event-options">
            <Button
              icon="fire"
              kind="primary"
              disabled={busy || !!fightIssue}
              onClick={() => void dispatch({ type: 'combat-fight', slot: selectedBout.slot, stance, gameplan }).then((ok) => { if (ok) setDialog(null); })}
            >
              {selectedBout.titleBout ? 'Fight for the Belt' : 'Step in & Fight'}
            </Button>
            <Button icon="close" kind="quiet" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
          </div>
        }
      >
        <div className="achievement-catalog">
          {bouts.map((offer) => {
            const activeChoice = offer.slot === selectedBout.slot;
            const slotLabel = offer.titleBout ? (offer.isDefense ? 'Title Defense' : 'Title Shot') : offer.slot === 'contender' ? 'Contender' : 'Tune-Up';
            return (
              <MenuRow
                key={offer.slot}
                icon={offer.titleBout ? 'crown' : activeChoice ? 'accept' : 'martialArts'}
                title={`${offer.opponent} (${offer.opponentRecord})`}
                detail={`${slotLabel} · Est. ${money(offer.estimatedPurse)}${offer.estimatedPpv > 0 ? ` + ${money(offer.estimatedPpv)} PPV` : ''}`}
                value={`OVR ${offer.opponentOvr}`}
                onClick={() => setBoutSlot(offer.slot)}
              />
            );
          })}
        </div>
        <div className="biz-form">
          <label htmlFor="combat-stance">Pre-Fight Stance</label>
          <select id="combat-stance" value={stance} onChange={(e) => setStance(e.target.value as FightStance)}>
            {fightStances.map((id) => (
              <option key={id} value={id}>{fightStanceSpecs[id].label} — {fightStanceSpecs[id].detail}</option>
            ))}
          </select>
          <label htmlFor="combat-gameplan">Fight Gameplan</label>
          <select id="combat-gameplan" value={gameplan} onChange={(e) => setGameplan(e.target.value as FightGameplan)}>
            {fightGameplans.map((id) => (
              <option key={id} value={id}>
                {id === 'grapple' ? disc.grappleLabel : fightGameplanSpecs[id].label} — {fightGameplanSpecs[id].detail}
              </option>
            ))}
          </select>
        </div>
        {fightIssue && <p className="healthcare-hint">{fightIssue}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'promotions' && active && (
      <DetailDialog
        title="Promotions"
        description="Sign with bigger promotions for larger purses and world titles."
        eventCategory="Combat Sports"
        titleIcon={<Icon name="trophy" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="achievement-catalog">
          {promotionTiers.map((tier: PromotionTier) => {
            const spec = promotionSpecs[tier];
            const isCurrent = tier === state.promotion;
            const err = combatActionIssue(life, { type: 'combat-promote', tier });
            const canSign = !isCurrent && !err;
            return (
              <MenuRow
                key={tier}
                icon={isCurrent ? 'accept' : 'trophy'}
                title={spec.name}
                detail={isCurrent ? 'Current promotion.' : err ?? `${spec.detail}`}
                value={isCurrent ? 'Signed' : `${money(spec.purseMin)}–${money(spec.purseMax)}`}
                disabled={busy || !canSign}
                onClick={() => void dispatch({ type: 'combat-promote', tier }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'weight' && active && (
      <DetailDialog
        title="Weight Class"
        description={state.beltHeld ? 'Moving divisions vacates your current active belt.' : 'Switch divisions anytime to chase a new belt.'}
        eventCategory="Combat Sports"
        titleIcon={<Icon name="martialArts" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="achievement-catalog">
          {weightClasses.map((id) => {
            const spec = weightClassSpecs[id];
            const isCurrent = id === state.weightClass;
            const wonHere = state.championships[id] !== undefined;
            return (
              <MenuRow
                key={id}
                icon={wonHere ? 'crown' : isCurrent ? 'accept' : 'martialArts'}
                title={spec.label}
                detail={`${spec.limit}${wonHere ? ` · ${state.championships[id]} defense${state.championships[id] === 1 ? '' : 's'}` : ''}`}
                value={isCurrent ? 'Current' : 'Move'}
                disabled={busy || isCurrent}
                onClick={() => void dispatch({ type: 'combat-weight-class', weightClass: id }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'history' && (
      <DetailDialog
        title="Fight History"
        description={`Pro record ${recordText} across ${state.history.length} bouts.`}
        eventCategory="Combat Sports"
        titleIcon={<Icon name="history" />}
        mode="details"
        variant="activity"
        onDismiss={() => setDialog(null)}
      >
        {state.history.length ? (
          <Rows items={[...state.history].reverse().slice(0, 14).map((bout) => ({
            label: `${bout.year} · ${bout.result.toUpperCase()} vs ${bout.opponent}${bout.titleBout ? ' (Title)' : ''}`,
            value: `${bout.method} R${bout.round} · ${money(bout.purse)}`,
          }))} />
        ) : (
          <p className="healthcare-hint">Book your first bout to build a pro record.</p>
        )}
      </DetailDialog>
    )}

    {dialog === 'retire' && active && (
      <DetailDialog
        title="Retire from Fighting"
        description="Retire permanently from Combat Sports with your full fight record."
        eventCategory="Combat Sports"
        titleIcon={<Icon name="retire" />}
        mode="confirmation"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <div className="event-options">
            <Button
              icon="retire"
              kind="danger"
              disabled={busy}
              onClick={() => void dispatch({ type: 'combat-retire' }).then((ok) => { if (ok) setDialog(null); })}
            >
              Retire
            </Button>
            <Button icon="close" kind="quiet" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
          </div>
        }
      >
        <Rows items={[
          { label: 'Record', value: recordText },
          { label: 'Titles won', value: beltCount },
          { label: 'Career purses', value: money(state.careerEarnings) },
        ]} />
        <Feedback error={problem} />
      </DetailDialog>
    )}
  </>;
}
