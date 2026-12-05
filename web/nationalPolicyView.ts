import { policyForCity } from '../src/data/nationalPolicies';
import { money } from '../src/i18n/en';
import type { City } from '../src/data/geography';
import type { MedicalService } from '../src/data/nationalPolicies';
import type { Emoji } from '../src/theme/tokens';

export const nationalPolicyPages = {
  'policy-tax': 'Economy & Taxation',
  'policy-education': 'Education',
  'policy-healthcare': 'Healthcare',
  'policy-employment': 'Employment',
  'policy-pension': 'Retirement & Pension',
  'policy-family': 'Family & Marriage',
  'policy-legal': 'Legal & Age Restrictions',
} as const;
export type NationalPolicyPage = keyof typeof nationalPolicyPages;

export const policyIcons: Record<NationalPolicyPage, Emoji> = {
  'policy-tax': 'bank', 'policy-education': 'school', 'policy-healthcare': 'medical', 'policy-employment': 'career',
  'policy-pension': 'bank', 'policy-family': 'family', 'policy-legal': 'history',
};

const medicalLabels: Record<MedicalService, string> = {
  consultation: 'General consultation', emergency: 'Emergency treatment', hospital: 'Hospital admission',
  surgery: 'Medically indicated surgery', mental: 'Mental healthcare', medication: 'Prescription medication',
  preventive: 'Preventive care', dental: 'Dental care', optometry: 'Optometry', fertility: 'IVF',
  cosmetic: 'Cosmetic and elective care',
};
const percent = (amount: number) => `${amount}%`;
const age = (amount: number) => `Age ${amount}`;
const years = (amount: number) => `${amount} ${amount === 1 ? 'year' : 'years'}`;
const hours = (amount: number) => `${amount} hours per week`;
const row = (label: string, value: string) => ({ label, value });
const availability = (available: boolean) => available ? 'Available' : 'Unavailable for new applications';

export function nationalPolicyRows(city: City, page: NationalPolicyPage) {
  const { tax, education, health, employment, pension, family, legal, immigration } = policyForCity(city);
  switch (page) {
    case 'policy-tax':
      return [row('Tax-free annual income', money(tax.threshold)),
        ...tax.brackets.map(([from, rate], index) => row(
          tax.brackets[index + 1] ? `Income from ${money(from)} to ${money(tax.brackets[index + 1]![0])}` : `Income above ${money(from)}`, percent(rate))),
        row('Taxable income', tax.taxable.map((kind) => ({ earnings: 'Employment', rent: 'Rent', investment: 'Investment', pension: 'Pension' })[kind]).join(', ')),
        row('Overseas income', 'Foreign rent and wages may have tax withheld at source. A credit reduces the resident bill on the same income. Eligible pensions and investment income are assessed by the country of residence.'),
        row('Employee social contribution', percent(tax.employee)), row('Employee pension contribution', percent(pension.employee))];
    case 'policy-education':
      return [row('School entry', age(education.entry)), row('Primary school', years(education.years[0])),
        row('Lower secondary school', years(education.years[1])), row('Upper secondary school', years(education.years[2])),
        row('Compulsory school leaving age', age(education.leaving)), row('School graduation minimum',
          `${percent(education.graduationGrade)} grades and ${percent(education.graduationAttendance)} attendance`),
        row('Higher education applications', `${age(education.higherAge)} and a relevant qualification`),
        row('Undergraduate', years(education.durations[0])), row('Master’s', years(education.durations[1])),
        row('Doctorate', years(education.durations[2])), row('Vocational', years(education.durations[3])),
        ...(education.direct.length ? [row('Direct-entry professional programs', education.direct.map((id) =>
          id.split('-').map((word) => word[0]!.toUpperCase() + word.slice(1)).join(' ')).join(', '))] : []),
        row('Public school tuition', 'Free'), row('Private school base fee', money(education.privateSchoolFee)),
        row('Public university tuition subsidy', percent(education.publicSubsidy)), row('Public vocational subsidy', percent(education.vocationalSubsidy)),
        row('Scholarships', availability(education.scholarships)), row('National student loans', availability(education.loans))];
    case 'policy-healthcare':
      return [row('Coverage model', health.model), ...Object.entries(medicalLabels).map(([key, label]) =>
        row(label, percent(health.coverage[key as MedicalService]))),
      row('Basic care for minors', health.freeMinorPrimaryCare ? 'Eligible visits covered in full' : 'Standard rates'),
      row('Emergency bills', health.protectEmergency ? 'Public protection for an unaffordable balance' : 'Standard coverage applies'),
      row('Private insurance', 'Eligible costs are assessed after public coverage')];
    case 'policy-employment':
      return [row('Part-time minimum', age(employment.partTimeAge)), row('Full-time minimum', age(employment.fullTimeAge)),
        row('Working hours for minors', hours(employment.minorHours)), row('Part-time work while enrolled', hours(employment.schoolHours)),
        row('Standard full-time week', hours(employment.standardHours)), row('Overtime limit', hours(employment.overtime)),
        row('Employment protection', employment.protection === 'extended' ? 'Extended protection in downturns' : 'Standard protection')];
    case 'policy-pension':
      return [row('Normal retirement age', age(pension.normalAge)), row('Earliest voluntary retirement', age(pension.voluntaryAge)),
        row('Pension eligibility age', age(pension.eligibilityAge)), row('Minimum contribution period', years(pension.minimumYears)),
        row('Employee contribution', percent(pension.employee)), row('Employer contribution', percent(pension.employer)),
        row('Benefit accrual per year worked', percent(pension.accrual)), row('Maximum salary replacement', percent(pension.replacementLimit)),
        row('Base annual benefit cap', money(pension.cap))];
    case 'policy-family':
      return [row('Civil marriage age', age(family.marriageAge)), row('Civil registration', `A ${legal.civilRegistration} ceremony with an eligible partner`),
        row('Marriage registration fee', money(family.marriageFee)), row('Divorce filing fee', money(family.divorceFee)),
        row('Childcare support', percent(family.childcareSupport)), row('Surname after marriage', 'Each partner can keep their surname'),
        row('Adoption age', age(family.adoptionAge)), row('Adoption placement fee', money(family.adoptionFee)),
        row('Adoption savings after fees', money(family.adoptionSavings)),
        row('Adoption housing', family.adoptionHousing === 'home' ? 'Rent or own your home' : 'Employment or a rented or owned home'),
        row('Child household capacity for adoption', String(family.adoptionCapacity)),
        row('Applicants', family.singleAdoption ? 'Single or joint' : 'Joint with a consenting spouse')];
    case 'policy-legal':
      return [row('Legal adulthood', age(legal.adulthood)), row('Marriage', age(family.marriageAge)),
        row('Part-time work', age(employment.partTimeAge)), row('Full-time work', age(employment.fullTimeAge)),
        row('Bar entry', age(legal.bar)), row('Nightclub entry', age(legal.club)), row('Alcohol consumption', age(legal.alcohol)),
        row('Elective medical procedures', age(legal.electiveCare)), row('Driving eligibility', age(legal.driving)),
        row('Motorcycle eligibility', age(legal.motorcycle)), row('Gambling eligibility', age(legal.gambling)),
        row('Age of criminal responsibility', age(legal.responsibility)),
        row('Passport validity', `${legal.passport.years} years`), row('Passport application or renewal', money(legal.passport.fee)),
        row('Minimum independent immigration age', age(immigration.age)), row('Standard immigration fee', money(immigration.fee)),
        row('Temporary permit', `${immigration.permitYears} years`), row('Permanent residency', `After ${immigration.permanentYears} years if eligible`),
        row('Naturalization', `After ${immigration.citizenshipYears} years if eligible`),
        row('Dual citizenship', immigration.dual ? 'Permitted when both countries agree' : 'Requires release of other citizenships')];
  }
}
