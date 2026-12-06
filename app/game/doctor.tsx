import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DetailMeter, DetailModal } from '../../src/components/detailModal';
import { ActionButton, DataRow, Feedback, Heading, Page, Section, shared } from '../../src/components/ui';
import { Portrait } from '../../src/components/portrait';
import type { HealthService } from '../../src/engine/healthTypes';
import { careSelection, careServices } from '../../src/healthView';
import { clinicDetails, doctorsSections, isMedicalMenu, medicalMenus } from '../../src/medicalView';
import type { MedicalMenu } from '../../src/medicalView';
import { useGame } from '../../src/stores/game';
import { colors, emoji, radius, space } from '../../src/theme/tokens';

export default function Doctor() {
  const { service } = useLocalSearchParams<{ service?: string }>();
  const { slot, busy, problem, dispatch, clearMessage } = useGame();
  const [selection, setSelection] = useState<{ service: HealthService; caseId?: string } | undefined>(
    service === 'psychiatrist' ? { service } : undefined);
  const [clinic, setClinic] = useState<{ service: MedicalMenu; caseId?: string }>();
  if (!slot) return null;
  const { life } = slot;
  const care = careSelection(life, selection);

  function appointment() {
    if (!care || life.pending || life.notices.length) return null;
    const { service, info, patients, patient, options, empty, prompt, sharedIssue } = care;
    return <DetailModal open title={info.title} onDismiss={() => { if (!busy) setSelection(undefined); }}>
      <Text style={styles.category}>{emoji[info.icon]} Healthcare</Text>
      <Text style={shared.body}>{prompt}</Text>
      {patient && <View style={styles.patient}>
        {patients.length > 1 ? <Section title="Medical Case">
          {patients.map(({ caseId, name, condition }) => <ActionButton key={caseId} label={name} detail={condition}
            icon="person" selected={patient.caseId === caseId} disabled={busy} onPress={() => setSelection({ service, caseId })} />)}
        </Section> : <>
          <Text style={shared.strong}>{patient.name}</Text>
          <Text style={shared.small}>{patient.condition}</Text>
        </>}
      </View>}
      {!empty && sharedIssue && <Text style={shared.small}>{sharedIssue}</Text>}
      {options.map((option) => <View key={option.label} style={styles.option}>
        <ActionButton label={option.label} icon={info.icon} detail={option.fee} disabled={busy || !!option.issue}
          onPress={() => void dispatch({ type: 'healthcare', visit: option.visit }).then((ok) => { if (ok) setSelection(undefined); })} />
        {option.reputation !== undefined && <DetailMeter label="Reputation" value={option.reputation} />}
        {option.covered && <Text style={shared.small}>Public care covers {option.covered}.</Text>}
        {!empty && !sharedIssue && option.issue && <Text style={shared.small}>{option.issue}</Text>}
      </View>)}
      <Feedback error={problem} />
    </DetailModal>;
  }

  return <Page inGame>
    <Heading title="Doctors" back={() => service === 'psychiatrist' && router.canGoBack() ? router.back() : router.dismissTo('/game/activities')} />
    {doctorsSections.map(({ title, services }) => <Section key={title} title={title}>
      {services.map((id) => {
        const item = isMedicalMenu(id) ? medicalMenus[id] : careServices[id];
        return <ActionButton key={id} label={item.title} icon={item.icon} compactDetail detail={item.detail}
          onPress={() => { clearMessage(); if (isMedicalMenu(id)) setClinic({ service: id }); else setSelection({ service: id }); }} />;
      })}
    </Section>)}
    {appointment()}
    {clinic && !life.pending && !life.notices.length && (() => {
      const { service } = clinic;
      const { current, cases, rows, options } = clinicDetails(life, service, clinic.caseId);
      const item = medicalMenus[service];
      const portrait = current?.npc ?? (current ? life.character : undefined);
      return <DetailModal open title={item.title} onDismiss={() => { if (!busy) setClinic(undefined); }}>
        {portrait && <Portrait appearance={portrait.appearance} age={portrait.age} gender={portrait.gender} label="Patient portrait" size={52} />}
        {cases.length > 1 && <Section title="Choose a Medical Case">
          {cases.map((entry) => <ActionButton key={entry.id} label={entry.label} icon="person" selected={entry.id === current?.id}
            disabled={busy} onPress={() => setClinic({ service, caseId: entry.id })} />)}
        </Section>}
        {rows.map((row, index) => <DataRow key={`${row.label}-${index}`} {...row} />)}
        {options.map((option) => <View key={option.label} style={styles.option}>
          <ActionButton label={option.label} icon={item.icon} detail={option.price} disabled={busy || !!option.issue}
            onPress={() => void dispatch({ type: 'medical', visit: option.visit }).then((ok) => { if (ok) setClinic(undefined); })} />
          {!!option.coverage && <Text style={shared.small}>{option.coverage}</Text>}
          {!!option.issue && <Text style={shared.small}>{option.issue}</Text>}
        </View>)}
        <Feedback error={problem} />
      </DetailModal>;
    })()}
  </Page>;
}

const styles = StyleSheet.create({
  category: { ...shared.strong, color: colors.action },
  patient: { gap: space.xs, padding: space.sm, backgroundColor: colors.softBlue, borderRadius: radius.sm },
  option: { gap: space.xs, padding: space.sm, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md },
});
