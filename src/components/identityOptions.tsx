import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { nameChangeIssue } from '../engine/identity';
import type { IdentityAction } from '../engine/identity';
import type { Life } from '../engine/types';
import { identityMenu, identityMenuIds, identityOptions, identityValues, loveInterestLabel } from '../identityView';
import type { IdentityMenu } from '../identityView';
import { useGame } from '../stores/game';
import { colors, radius, space } from '../theme/tokens';
import { DetailModal } from './detailModal';
import { ActionButton, DataRow, shared } from './ui';

export function IdentityOptions({ life }: { life: Life }) {
  const { busy, problem, clearMessage, dispatch } = useGame();
  const [selection, select] = useState<IdentityMenu>();
  const [name, editName] = useState({ firstName: '', lastName: '' });
  const values = identityValues(life);
  const issue = nameChangeIssue(name.firstName, name.lastName);
  const save = async (action: IdentityAction) => {
    if (await dispatch(action)) select(undefined);
  };
  return <>
    {identityMenuIds.map((id) => <ActionButton key={id} label={identityMenu[id].title} icon={identityMenu[id].icon}
      detail={`${identityMenu[id].detail} · ${values[id]}`} disabled={busy || !!life.character.causeOfDeath} onPress={() => {
        clearMessage();
        editName({ firstName: life.character.firstName, lastName: life.character.lastName });
        select(id);
      }} />)}
    {selection && !life.pending && !life.notices.length &&
      <DetailModal open title={identityMenu[selection].title} onDismiss={() => { if (!busy) { clearMessage(); select(undefined); } }}>
        {selection === 'name' ? <>
          <Text style={shared.small}>First name</Text>
          <TextInput accessibilityLabel="First name" style={styles.input} value={name.firstName}
            maxLength={28} onChangeText={(firstName) => editName({ ...name, firstName })} />
          <Text style={shared.small}>Last name</Text>
          <TextInput accessibilityLabel="Last name" style={styles.input} value={name.lastName}
            maxLength={28} onChangeText={(lastName) => editName({ ...name, lastName })} />
          {issue && <Text style={shared.body}>{issue}</Text>}
          <ActionButton icon="accept" label="Save Name" variant="primary" disabled={busy || !!issue}
            onPress={() => void save({ type: 'change-name', ...name })} />
        </> : <>
          {selection === 'sexuality' && <DataRow label="Current dating interest" value={loveInterestLabel(life)} />}
          {identityOptions(life, selection).map(({ value, label, selected, action }) =>
            <ActionButton key={value} label={label} icon={identityMenu[selection].icon} selected={selected}
              disabled={busy} onPress={() => void save(action)} />)}
        </>}
        {problem && <Text accessibilityRole="alert" style={shared.body}>{problem}</Text>}
      </DetailModal>}
  </>;
}

const styles = StyleSheet.create({
  input: { minHeight: 44, paddingHorizontal: space.md, color: colors.ink, borderColor: colors.line,
    borderWidth: 1, borderRadius: radius.sm, backgroundColor: colors.paper },
});
