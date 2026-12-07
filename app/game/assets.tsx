import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { financeEntries, financeOverview, financeYears } from '../../src/careerView';
import { DetailModal } from '../../src/components/detailModal';
import { ActionButton, DataRow, Heading, Page, Section, shared } from '../../src/components/ui';
import { activePrison } from '../../src/engine/prisonState';
import { ownedAssets } from '../../src/engine/property';
import { estate } from '../../src/engine/wealth';
import { money } from '../../src/i18n/en';
import { residenceLabel } from '../../src/propertyView';
import { useGame } from '../../src/stores/game';
import { space } from '../../src/theme/tokens';
import { estateHistory, estateRows, financeProjectionRows, financeSummaryRows, investmentHoldingsRows, unpaidObligations } from '../../src/wealthView';

export default function Assets() {
  const { screen } = useLocalSearchParams<{ screen?: string }>();
  const life = useGame((state) => state.slot?.life);
  const [financesOpen, setFinancesOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number | 'all' | null>(null);
  if (!life) return null;
  if (screen !== 'finances' && screen !== 'history') {
    const wealth = estate(life);
    const custody = !!activePrison(life);
    const ownedCount = ownedAssets(life).length;
    const obligations = unpaidObligations(life);
    return <Page inGame>
      <Heading title="Assets" back={() => router.dismissTo('/game')} />
      <Section title="Finances">
        <ActionButton icon="bank" label="Finances" detail={`${money(wealth.total)} net worth`}
          onPress={() => setFinancesOpen(true)} />
        <ActionButton icon="savings" label="Savings Account" detail={money(life.wealth.savings)}
          onPress={() => router.push({ pathname: '/game/wealth', params: { screen: 'banking' } })} />
        <ActionButton icon="work" label="Loans & Debts" detail={wealth.loans > 0 ? money(wealth.loans) : 'Apply or manage loans'}
          onPress={() => router.push({ pathname: '/game/wealth', params: { screen: 'loans' } })} />
        <ActionButton icon="history" label="Transaction History" detail="Review recorded income and expenses"
          onPress={() => router.push({ pathname: '/game/assets', params: { screen: 'history' } })} />
      </Section>
      <Section title="Assets & Long-Term Wealth">
        <ActionButton icon="home" label="Properties" detail={ownedCount ? `${ownedCount} owned · ${residenceLabel(life)}` : residenceLabel(life)}
          onPress={() => router.push({ pathname: '/game/property', params: { mode: 'hub' } })} />
        <ActionButton icon="harder" label="Investments" detail={wealth.portfolio > 0 ? money(wealth.portfolio) : 'Buy and sell funds'}
          onPress={() => router.push({ pathname: '/game/wealth', params: { screen: 'investments' } })} />
        <ActionButton icon="retire" label="Retirement" detail="Pension credits and benefits"
          onPress={() => router.push({ pathname: '/game/wealth', params: { screen: 'retirement' } })} />
        {!custody && <ActionButton icon="cart" label="Go Shopping" detail="Browse houses, cars, and motorcycles."
          onPress={() => router.push({ pathname: '/game/property', params: { mode: 'shopping' } })} />}
      </Section>
      <DetailModal title="Finances" open={financesOpen} onDismiss={() => setFinancesOpen(false)}>
        {financeSummaryRows(life).map((row) => <DataRow key={row.label} {...row} />)}
        {obligations.rows.length > 0 && <Section title="Unpaid obligations">
          {obligations.rows.map((row) => <DataRow key={row.label} {...row} />)}
        </Section>}
        <ActionButton icon="files" label="Financial Details" detail="Estimated next year, taxes, investments, and yearly actuals"
          onPress={() => {
            setFinancesOpen(false);
            router.push({ pathname: '/game/assets', params: { screen: 'finances' } });
          }} />
      </DetailModal>
    </Page>;
  }

  const defaultYear = screen === 'history' ? life.year : (life.finance.lastSettledYear ?? life.year);
  const year = selectedYear === 'all' ? null : selectedYear ?? defaultYear;
  const actualYear = year ?? defaultYear;
  const entries = financeEntries(life, year);
  const projection = screen === 'finances' ? financeProjectionRows(life) : undefined;
  const holdings = screen === 'finances' ? investmentHoldingsRows(life) : [];
  return (
    <Page inGame>
      <Heading title={screen === 'history' ? 'Transaction History' : 'Financial Details'} back={() => router.dismissTo('/game/assets')} />
      {screen === 'finances' && <>
        <Section title="Current Net Worth">{estateRows(life).map((row) => <DataRow key={row.label} {...row} />)}</Section>
        {holdings.length > 0 && <Section title="Investment Portfolio">{holdings.map((row) => <DataRow key={row.label} {...row} />)}</Section>}
        {projection && <>
          <Section title="Next Year Estimate · Income">{projection.income.map((row) => <DataRow key={row.label} {...row} />)}</Section>
          <Section title="Next Year Estimate · Expenses">{projection.expenses.map((row) => <DataRow key={row.label} {...row} />)}</Section>
          {projection.obligations.length > 0 && <Section title="Unpaid Obligations">{projection.obligations.map((row) => <DataRow key={row.label} {...row} />)}</Section>}
        </>}
      </>}
      <Section title={screen === 'history' ? 'Filter' : `Actual Yearly Summary · ${actualYear}`}>
        <Text style={shared.small}>Transaction year</Text>
        <ScrollView horizontal contentContainerStyle={styles.years}>
          <ActionButton icon="calendar" label="All years" selected={selectedYear === 'all'} onPress={() => setSelectedYear('all')} />
          {financeYears(life).map((option) => <ActionButton icon="calendar" key={option} label={String(option)} selected={year === option}
            onPress={() => setSelectedYear(option)} />)}
        </ScrollView>
        {screen === 'finances' && financeOverview(life, actualYear).map((row) => <DataRow key={row.label} {...row} />)}
      </Section>
      <Section title="Transaction History">
        {entries.length === 0 && <Text style={shared.body}>No transactions yet.</Text>}
        {entries.map((item, index) => (
          <DataRow key={index} label={`${item.year} · ${item.group} · ${item.label}`} value={money(item.displayAmount)} />
        ))}
      </Section>
      {screen === 'finances' && estateHistory(life).length > 0 && <Section title="Annual Valuations">
        {estateHistory(life).map((row) => <DataRow key={row.label} {...row} />)}
      </Section>}
      {screen === 'finances' && <Section title="Debt & Credit">
        <ActionButton icon="work" label="Loans & Debts" detail="Review loans, balances, and repayments."
          onPress={() => router.push({ pathname: '/game/wealth', params: { screen: 'loans' } })} />
      </Section>}
      {screen === 'history' && <Section title="Financial Records">
        <ActionButton icon="bank" label="Financial Details" detail="Estimated next year, taxes, investments, and yearly actuals."
          onPress={() => router.push({ pathname: '/game/assets', params: { screen: 'finances' } })} />
      </Section>}
    </Page>
  );
}

const styles = StyleSheet.create({ years: { gap: space.sm } });
