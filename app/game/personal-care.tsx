import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DetailMeter, DetailModal } from '../../src/components/detailModal';
import { Portrait } from '../../src/components/portrait';
import { ActionButton, DataRow, Heading, Page, Section, shared } from '../../src/components/ui';
import { styleItems } from '../../src/data/personalStyle';
import { adoptionCandidates, adoptionIssue, adoptionResidenceEligible, adoptionResidenceRequirement } from '../../src/engine/adoption';
import { accessoryIssue, applyAccessories, accessoryOptions, chooseGlasses, chooseLenses, hasVisionPrescription, noAccessories } from '../../src/engine/appearance';
import type { Accessories } from '../../src/engine/appearance';
import { styleQuote } from '../../src/engine/personalStyle';
import { findProcedure, procedures, surgeryIssue } from '../../src/engine/plasticSurgery';
import type { Life } from '../../src/engine/types';
import { en } from '../../src/i18n/en';
import { accessoryFields, adoptionMetrics, adoptionProfile, cosmeticDetails, cosmeticProgress, newCosmeticSelection, prescriptionDetail } from '../../src/personalCareView';
import type { AccessoryField, CosmeticSelection } from '../../src/personalCareView';
import { useGame } from '../../src/stores/game';
import { space } from '../../src/theme/tokens';

function AccessoriesEditor({ life, field, onSaved }: { life: Life; field: AccessoryField; onSaved: () => void }) {
  const { busy, dispatch } = useGame();
  const [choices, setChoices] = useState<Accessories>(life.character.appearance.accessories ?? noAccessories);
  const [expanded, setExpanded] = useState(false);
  const { appearance, age } = life.character;
  const { key, label, icon, remove } = field;
  const worn = appearance.wear?.[key];
  const unequip = { type: 'personal-style', change: 'wear', slot: key } as const;
  return <>
    <View style={styles.preview}>
      <Portrait appearance={applyAccessories(appearance, choices)} age={age} gender={life.character.gender} label="Accessory preview" size={144} />
    </View>
    <Section title={label}>
      <ActionButton icon={icon} label={label} detail={choices[key] === 'None' ? remove : choices[key]}
        onPress={() => setExpanded(!expanded)} />
      {expanded && accessoryOptions[key].map((option) =>
        <ActionButton key={option} icon={option === choices[key] ? 'accept' : icon}
          disabled={option === 'Prescription Frames' && !hasVisionPrescription(life)}
          detail={option === 'Prescription Frames' && !hasVisionPrescription(life) ? 'Requires a prescription' : undefined}
          label={option === 'None' ? remove : option} selected={option === choices[key]} onPress={() => {
            setChoices(key === 'glasses' ? chooseGlasses(life, choices, option as Accessories['glasses']) : { ...choices, hat: option as Accessories['hat'] });
            setExpanded(false);
          }} />)}
    </Section>
    {key === 'glasses' && hasVisionPrescription(life) && <>
      <Text style={shared.small}>{prescriptionDetail(life, choices)}</Text>
      {choices.glasses !== 'None' && choices.glasses !== 'Prescription Frames' &&
        <ActionButton icon="glasses" label={choices.prescription ? 'Use Cosmetic Lenses' : 'Use Prescribed Lenses'}
          disabled={busy} onPress={() => setChoices(chooseLenses(life, choices))} />}
    </>}
    {worn && <ActionButton icon={icon} label={`Unequip ${styleItems[worn].name}`} disabled={busy || !!styleQuote(life, unequip).issue}
      onPress={() => void dispatch(unequip).then((ok) => { if (ok) onSaved(); })} />}
    <ActionButton icon="cart" label="Accessory Shop" detail="Buy and equip optional accessories"
      onPress={() => { onSaved(); router.push({ pathname: '/game/style-care', params: { screen: 'accessory-shop' } }); }} />
    <ActionButton icon="accept" label="Save Accessories" variant="primary" disabled={busy || !!accessoryIssue(life, choices)}
      onPress={() => void dispatch({ type: 'change-accessories', choices }).then((ok) => { if (ok) onSaved(); })} />
  </>;
}

function AccessoriesDirectory({ life }: { life: Life }) {
  const { busy } = useGame();
  const [field, select] = useState<AccessoryField>();
  return <>
    {accessoryFields.map((item) => <ActionButton key={item.key} icon={item.icon} label={item.title} detail={item.detail}
      disabled={busy || !!life.character.causeOfDeath} onPress={() => select(item)} />)}
    <ActionButton icon="shirt" label="Outfit" detail="Change your outfit"
      onPress={() => router.push({ pathname: '/game/style-care', params: { screen: 'wardrobe', source: 'accessories' } })} />
    {field && !life.pending && !life.notices.length &&
      <DetailModal open title={field.title} onDismiss={() => { if (!busy) select(undefined); }}>
        <AccessoriesEditor key={field.key} life={life} field={field} onSaved={() => select(undefined)} />
      </DetailModal>}
  </>;
}

function AdoptionAgency({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  const [selected, setSelected] = useState<string>();
  const candidates = adoptionCandidates(life);
  const candidate = candidates.find(({ person }) => person.id === selected);
  const profile = candidate && adoptionProfile(life, candidate);
  const issue = adoptionIssue(life, true);
  if (life.social.adoption) return <Section title="Application Under Review">
    <DataRow label="Review year" value={life.social.adoption.due} />
    <Text style={shared.small}>The agency will respond when you age up.</Text>
  </Section>;
  return <>
    <Section title="Children Available">{candidates.map(({ person, behavior }) =>
      <ActionButton key={person.id} icon="adoption" label={person.name} detail={`${en.age(person.age)} · Behavior ${behavior}%`}
        leading={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} size={40} />} onPress={() => setSelected(person.id)} />
    )}</Section>
    {candidate && profile && !life.pending && !life.notices.length && <DetailModal title="Adoption Profile" open onDismiss={() => setSelected(undefined)}>
      <View style={styles.identity}>
        <Portrait appearance={candidate.person.appearance} age={candidate.person.age} gender={candidate.person.gender} size={56} label={`Portrait of ${candidate.person.name}`} />
        <Text style={shared.strong}>{candidate.person.name}</Text>
      </View>
      <Text style={shared.strong}>Family Background</Text>
      <Text style={shared.body}>{candidate.background}</Text>
      <View>{[...profile.details, ...profile.care].map((row) => <DataRow key={row.label} {...row} />)}</View>
      {adoptionMetrics(candidate).map((stat) => <DetailMeter key={stat.label} {...stat} />)}
      <Text style={shared.small}>{adoptionResidenceRequirement} {adoptionResidenceEligible(life) ? 'Met' : 'Not met'}</Text>
      {issue && issue !== adoptionResidenceRequirement && <Text style={shared.small}>{issue}</Text>}
      <ActionButton icon="adoption" label="Adopt" variant="primary" disabled={busy || !!issue} onPress={() => {
        void dispatch({ type: 'adopt-child', person: candidate.person.id, placement: 'immediate' })
          .then((ok) => { if (ok) setSelected(undefined); });
      }} />
    </DetailModal>}
  </>;
}

function SurgeryClinic({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selection, setSelection] = useState<CosmeticSelection>();
  const details = cosmeticDetails(life, selection);
  const { consultation, recovery, issue, needsDoctor, history } = cosmeticProgress(life);
  return <>
    {recovery && <Section title="Recovery">
      <DataRow label={findProcedure(recovery.procedure)!.title} value={issue ?? 'Ready for follow-up'} />
      {needsDoctor && <ActionButton icon="medical" label="Open Doctors" onPress={() => router.push('/game/doctor')} />}
      <ActionButton icon="calendar" label="Attend Follow-up" disabled={busy || !!issue}
        onPress={() => void dispatch({ type: 'cosmetic-follow-up' })} />
    </Section>}
    {consultation && <Section title="Saved Consultation">
      <ActionButton icon="calendar" label="Review Consultation" detail={consultation.title} disabled={busy}
        onPress={() => { clearMessage(); setSelection(newCosmeticSelection(life, consultation)); }} />
      <ActionButton icon="close" label="Clear Consultation" disabled={busy}
        onPress={() => void dispatch({ type: 'cancel-cosmetic-consultation' })} />
    </Section>}
    <Section title="Cosmetic Procedures">{procedures.map((item) => {
      const unavailable = surgeryIssue(life, item);
      return <ActionButton key={item.id} icon={item.icon} label={item.title} compactDetail detail={unavailable ?? item.detail}
        disabled={busy || !!unavailable} onPress={() => { clearMessage(); setSelection(newCosmeticSelection(life, item)); }} />;
    })}</Section>
    {!!history.length && <Section title="Procedure History">{history.map(({ key, ...row }) => <DataRow key={key} {...row} />)}</Section>}
    {details && selection && <DetailModal title={details.procedure.title} open onDismiss={() => { if (!busy) setSelection(undefined); }}>
      <Text style={shared.body}>{details.prediction}</Text>
      {!!details.targets.length && <>
        <View style={styles.preview}><Portrait appearance={details.portrait} age={life.character.age} gender={life.character.gender} label="Requested shape preview" size={88} /></View>
        {details.targets.map((target) => <ActionButton key={target} icon={details.procedure.icon} label={target}
          selected={selection.target === target} onPress={() => setSelection({ ...selection, target })} disabled={busy} />)}
      </>}
      {details.providers.map(({ surgeon, detail }) => <ActionButton key={surgeon.id} icon="medical" label={surgeon.name}
        detail={detail} selected={selection.surgeon === surgeon.id} disabled={busy}
        onPress={() => setSelection({ ...selection, surgeon: surgeon.id })} />)}
      <DataRow label="Elective procedure quote" value={details.fee} />
      <Text style={shared.small}>{details.forecast} Follow-up is included.</Text>
      {(details.issue || details.bookingIssue || problem) && <Text style={shared.small}>{details.issue ?? details.bookingIssue ?? problem}</Text>}
      {details.consulted ? <ActionButton icon="accept" label="Confirm Procedure" variant="primary"
        disabled={busy || !!details.bookingIssue} onPress={() => void dispatch({
          type: 'plastic-surgery', procedure: selection.procedure, surgeon: selection.surgeon,
        })
          .then((ok) => { if (ok) setSelection(undefined); })} /> :
        <ActionButton icon="calendar" label="Complete Consultation" variant="primary" disabled={busy || !!details.issue}
          onPress={() => void dispatch({ type: 'consult-cosmetic', ...selection })} />}
    </DetailModal>}
  </>;
}

export default function PersonalCare() {
  const { screen } = useLocalSearchParams<{ screen?: string }>();
  const { slot } = useGame();
  if (!slot) return null;
  const { life } = slot;
  const title = screen === 'adoption' ? 'Adoption' : screen === 'plastic-surgery' ? 'Plastic Surgery' : 'Accessories';
  return <Page inGame>
    <Heading title={title} back={() => router.canGoBack() ? router.back() : router.replace('/game/activities')} />
    {screen === 'adoption' ? <AdoptionAgency life={life} /> :
      screen === 'plastic-surgery' ? <SurgeryClinic life={life} /> : <AccessoriesDirectory life={life} />}
  </Page>;
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
