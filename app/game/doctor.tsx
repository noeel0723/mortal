import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DetailModal } from '../../src/components/detailModal';
import { ActionButton, DataRow, Feedback, Heading, Page, Section, shared } from '../../src/components/ui';
import { Portrait } from '../../src/components/portrait';
import { doctorAppointments, doctorServiceIds, doctorServices } from '../../src/doctorView';
import type { DoctorSelection } from '../../src/doctorView';
import { caseId, playerPatient } from '../../src/engine/healthTypes';
import type { HealthService } from '../../src/engine/healthTypes';
import { careSelection, careServices, illnessName, illnessSeverity, illnessStatus } from '../../src/healthView';
import { clinicDetails, medicalMenus } from '../../src/medicalView';
import type { MedicalMenu } from '../../src/medicalView';
import { useGame } from '../../src/stores/game';
import { colors, emoji, radius, space } from '../../src/theme/tokens';

const optionalClinic = ['history', 'coverage', 'screening', 'vaccinations', 'prenatal'] as const;
const optionalServices = ['sti-screening', 'sti-treatment', 'sti-prevention', 'birth-control', 'donate-blood', 'donate-plasma'] as const;

export default function Doctor() {
  const { service } = useLocalSearchParams<{ service?: string }>();
  const { slot, busy, problem, dispatch, clearMessage } = useGame();
  const [doctor, setDoctor] = useState<{ service: DoctorSelection; caseId?: string } | undefined>(
    service === 'psychiatrist' ? { service } : undefined);
  const [selection, setSelection] = useState<{ service: HealthService }>();
  const [clinic, setClinic] = useState<{ service: MedicalMenu; caseId?: string }>();
  const [other, setOther] = useState(false);
  if (!slot) return null;
  const { life } = slot;
  const care = careSelection(life, selection);

  function appointment() {
    if (!care || life.pending || life.notices.length) return null;
    const { info, options, empty, prompt, sharedIssue } = care;
    return <DetailModal open title={info.title} onDismiss={() => { if (!busy) setSelection(undefined); }}>
      <Text style={styles.category}>{emoji[info.icon]} Healthcare</Text>
      <Text style={shared.body}>{prompt}</Text>
      {!empty && sharedIssue && <Text style={shared.small}>{sharedIssue}</Text>}
      {options.map((option) => <View key={option.label} style={styles.option}>
        <ActionButton label={option.label} icon={info.icon} detail={option.fee} disabled={busy || !!option.issue}
          onPress={() => void dispatch({ type: 'healthcare', visit: option.visit }).then((ok) => { if (ok) setSelection(undefined); })} />
        {option.covered && <Text style={shared.small}>Public care covers {option.covered}.</Text>}
        {!empty && !sharedIssue && option.issue && <Text style={shared.small}>{option.issue}</Text>}
      </View>)}
      <Feedback error={problem} />
    </DetailModal>;
  }

  const view = doctor && doctorAppointments(life, doctor.service, playerPatient, doctor.caseId);
  return <Page inGame>
    <Heading title="Doctor" back={() => service === 'psychiatrist' && router.canGoBack() ? router.back() : router.dismissTo('/game/activities')} />
    {doctorServiceIds.map((id) => <ActionButton key={id} label={doctorServices[id].title} icon={doctorServices[id].icon}
      detail={doctorServices[id].detail} onPress={() => { clearMessage(); setDoctor({ service: id }); }} />)}
    <ActionButton icon="files" label={other ? 'Hide Other Healthcare' : 'Other Healthcare'} onPress={() => setOther(!other)} />
    {other && <>
      {optionalClinic.map((id) => <ActionButton key={id} label={medicalMenus[id].title} icon={medicalMenus[id].icon}
        onPress={() => { clearMessage(); setClinic({ service: id }); }} />)}
      {optionalServices.map((id) => <ActionButton key={id} label={careServices[id].title} icon={careServices[id].icon}
        onPress={() => { clearMessage(); setSelection({ service: id }); }} />)}
    </>}
    {doctor && view && !life.pending && !life.notices.length && <DetailModal open title={doctorServices[doctor.service].title}
      onDismiss={() => { if (!busy) setDoctor(undefined); }}>
      {view.caseLabels.length > 1 && <Section title="Condition">{view.caseLabels.map(({ id, label }) =>
        <ActionButton key={id} icon="medical" label={label} selected={view.current && caseId(view.current) === id} disabled={busy}
          onPress={() => setDoctor({ service: doctor.service, caseId: id })} />)}
      </Section>}
      {view.current && <View style={styles.patient}>
        <DataRow label={view.current.diagnosis === 'diagnosed' ? 'Diagnosis' : 'Symptoms'} value={illnessName(view.current)} />
        <DataRow label="Severity" value={illnessSeverity(view.current)} />
        <DataRow label="Current status" value={illnessStatus(view.current)} />
      </View>}
      {view.summary && <Text style={shared.body}>{view.summary}</Text>}
      {view.appointments.map((option) => <View key={option.label} style={styles.option}>
        <ActionButton label={option.label} icon={doctorServices[doctor.service].icon} detail={option.fee} disabled={busy || !!option.issue}
          onPress={() => void dispatch(option.action).then((ok) => { if (ok) setDoctor(undefined); })} />
        {option.annualFee && <DataRow label="Estimated cost per Age Up" value={option.annualFee} />}
        {option.asksParent && <Text style={shared.small}>This visit asks a parent to cover the fee.</Text>}
        {option.issue && <Text style={shared.small}>{option.issue}</Text>}
      </View>)}
      {view.prescription && <Text style={shared.small}>{view.prescription}</Text>}
      <Feedback error={problem} />
    </DetailModal>}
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
