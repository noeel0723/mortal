import type { IllnessLevel } from '../engine/healthTypes.ts';

export const specialties = {
  respiratory: ['Respiratory Medicine', 77, 1350],
  cardiac: ['Cardiology', 85, 2400],
  metabolic: ['Metabolic Medicine', 80, 1650],
  neurological: ['Neurology', 83, 2000],
  orthopedic: ['Orthopedics', 82, 1850],
  renal: ['Renal Medicine', 81, 2200],
  oncology: ['Oncology', 84, 2750],
  therapy: ['Psychotherapy', 82, 1150],
  psychiatry: ['Psychiatry', 84, 1700],
  rehabilitation: ['Physiotherapy', 83, 1000],
  skin: ['Dermatology', 79, 1250],
  dental: ['Dentistry', 80, 1050],
  eye: ['Eye Care', 83, 900],
  prenatal: ['Prenatal Care', 83, 950],
} as const;

export type Specialty = keyof typeof specialties;
type ClinicalClass = 'chronic' | 'recurrent' | 'injury' | 'mental' | 'sensory' | 'acute';
type Function = 'mobility' | 'exertion' | 'concentration' | 'vision' | 'hearing' | 'comfort';
type Risk = 'respiratory' | 'metabolic' | 'age' | 'stress' | 'strain' | 'general';
export type ClinicalDefinition = {
  name: string; symptoms: string; kind: ClinicalClass; specialty: Specialty; function: Function;
  onset: IllnessLevel; max: IllnessLevel; recovery: number;
  age: number; incidence: number; risk: Risk; complication: number; improvement: number;
  screen?: 'cardiometabolic' | 'dental-exam' | 'eye-exam'; referral?: true; hospital?: true;
};
const persistent = { onset: 'moderate', max: 'severe', recovery: 0 } as const;
const dental = { specialty: 'dental', function: 'comfort', screen: 'dental-exam', risk: 'general' } as const;
const injury = { ...persistent, kind: 'injury', specialty: 'orthopedic', age: 5, incidence: 0, risk: 'strain' } as const;
const mental = { ...persistent, kind: 'mental', specialty: 'therapy', function: 'concentration', risk: 'stress' } as const;

export const clinicalCatalog = {
  asthma: { ...persistent, name: 'Asthma', symptoms: 'Episodes of wheezing and breathlessness', kind: 'chronic', specialty: 'respiratory',
    function: 'exertion', age: 5, incidence: .0034, risk: 'respiratory', complication: .14, improvement: .46 },
  hypertension: { ...persistent, onset: 'mild', name: 'Hypertension', symptoms: 'Repeated elevated readings', kind: 'chronic', specialty: 'cardiac',
    function: 'exertion', age: 28, incidence: .007, risk: 'metabolic', complication: .11, improvement: .51, screen: 'cardiometabolic' },
  'type-2-diabetes': { ...persistent, name: 'Type 2 diabetes', symptoms: 'Persistent fatigue and changes in thirst', kind: 'chronic', specialty: 'metabolic',
    function: 'exertion', age: 25, incidence: .004, risk: 'metabolic', complication: .13, improvement: .49, screen: 'cardiometabolic' },
  'chronic-migraine': { ...persistent, max: 'moderate', name: 'Recurrent migraine', symptoms: 'Repeated episodes of headache and light sensitivity',
    kind: 'recurrent', specialty: 'neurological', function: 'concentration', age: 12, incidence: .0031, risk: 'stress', complication: .24, improvement: .63 },
  arthritis: { ...persistent, name: 'Arthritis', symptoms: 'Recurring joint stiffness and discomfort', kind: 'chronic', specialty: 'orthopedic',
    function: 'mobility', age: 40, incidence: .008, risk: 'age', complication: .15, improvement: .47 },
  'kidney-disease': { ...persistent, onset: 'mild', name: 'Chronic kidney disease', symptoms: 'Changes found in kidney function checks', kind: 'chronic',
    specialty: 'renal', function: 'exertion', age: 35, incidence: .0021, risk: 'metabolic', complication: .18, improvement: .38, referral: true, screen: 'cardiometabolic' },
  'heart-disease': { ...persistent, name: 'Heart disease', symptoms: 'Reduced stamina and recurring chest discomfort', kind: 'chronic', specialty: 'cardiac',
    function: 'exertion', age: 40, incidence: .0044, risk: 'metabolic', complication: .19, improvement: .45, hospital: true, screen: 'cardiometabolic' },
  cancer: { ...persistent, name: 'Cancer', symptoms: 'Persistent symptoms that need further investigation', kind: 'chronic', specialty: 'oncology',
    function: 'exertion', age: 28, incidence: .0022, risk: 'age', complication: .23, improvement: .56, referral: true, hospital: true },
  'muscle-strain': { ...injury, onset: 'mild', max: 'moderate', recovery: .92, name: 'Muscle strain', symptoms: 'Soreness when using the affected muscle',
    function: 'exertion', complication: .04, improvement: .77 },
  'ankle-sprain': { ...injury, recovery: .82, name: 'Ankle sprain', symptoms: 'A swollen ankle and difficulty walking',
    function: 'mobility', complication: .06, improvement: .64 },
  fracture: { ...injury, onset: 'severe', recovery: .22, name: 'Fracture', symptoms: 'Pain and difficulty using an injured limb',
    function: 'mobility', complication: .12, improvement: .48, hospital: true },
  'ligament-injury': { ...injury, recovery: .24, name: 'Ligament injury', symptoms: 'An unstable joint after an injury',
    function: 'mobility', complication: .11, improvement: .46 },
  'back-injury': { ...injury, recovery: .52, name: 'Back injury', symptoms: 'Back pain that limits lifting and bending',
    function: 'exertion', complication: .10, improvement: .54 },
  'major-trauma': { ...injury, onset: 'severe', recovery: .06, name: 'Major trauma', symptoms: 'Serious injuries after an accident',
    function: 'mobility', complication: .22, improvement: .38, hospital: true },
  'cosmetic-complication': { ...injury, specialty: 'skin', function: 'comfort', age: 18, recovery: .66,
    name: 'Post-procedure complication', symptoms: 'Complications during recovery from an elective procedure',
    complication: .10, improvement: .68, hospital: true },
  depression: { ...mental, name: 'Depressive disorder', symptoms: 'Persistent loss of interest and difficulty keeping up with routines',
    age: 14, incidence: .0037, complication: .15, improvement: .58 },
  anxiety: { ...mental, name: 'Anxiety disorder', symptoms: 'Recurring worry that interferes with everyday life',
    age: 12, incidence: .0042, complication: .13, improvement: .62 },
  'trauma-response': { ...mental, name: 'Trauma-related disorder', symptoms: 'Persistent distress and disrupted routines after a difficult experience',
    age: 14, incidence: .0019, complication: .15, improvement: .56 },
  cavity: { ...persistent, ...dental, onset: 'mild', name: 'Dental decay', symptoms: 'Tooth sensitivity when eating', kind: 'acute',
    age: 6, incidence: .008, complication: .17, improvement: .90 },
  'gum-condition': { ...persistent, ...dental, name: 'Gum condition', symptoms: 'Persistent gum irritation', kind: 'chronic',
    age: 25, incidence: .003, complication: .12, improvement: .65 },
  dermatitis: { ...persistent, max: 'moderate', name: 'Recurrent dermatitis', symptoms: 'Recurring irritated skin', kind: 'recurrent',
    specialty: 'skin', function: 'comfort', age: 5, incidence: .0036, risk: 'respiratory', complication: .17, improvement: .66 },
  cataract: { ...persistent, max: 'moderate', name: 'Cataract', symptoms: 'Gradual clouding and glare', kind: 'sensory', specialty: 'eye',
    function: 'vision', age: 54, incidence: .0052, risk: 'age', complication: .19, improvement: .74, screen: 'eye-exam' },
  'hearing-loss': { ...persistent, max: 'moderate', name: 'Persistent hearing loss', symptoms: 'Increasing difficulty following conversations', kind: 'sensory',
    specialty: 'neurological', function: 'hearing', age: 48, incidence: .0044, risk: 'age', complication: .12, improvement: .46 },
} as const satisfies Record<string, ClinicalDefinition>;

export type ClinicalId = keyof typeof clinicalCatalog;
export const clinicalIds = Object.keys(clinicalCatalog) as ClinicalId[];
export function clinicalDefinition(id: string): ClinicalDefinition | undefined {
  return Object.hasOwn(clinicalCatalog, id) ? clinicalCatalog[id as ClinicalId] : undefined;
}
