export type RadioCallCategory =
  | 'all'
  | 'patrol'
  | 'emergency'
  | 'backup'
  | 'pursuits'
  | 'special'
  | 'duty';

export interface RadioCallEntry {
  id: string;
  code: string;
  title: string;
  category: Exclude<RadioCallCategory, 'all'>;
  formats: string[];
}

export const RADIO_CALL_CATEGORIES: Record<
  RadioCallCategory,
  { label: string; color: string }
> = {
  all: { label: 'All Formats', color: '#10b981' },
  patrol: { label: 'Patrol & Basic Codes', color: '#3b82f6' },
  emergency: { label: 'Emergency Responses', color: '#ef4444' },
  backup: { label: 'Backup & Threat Situations', color: '#f97316' },
  pursuits: { label: 'Pursuits & Felonies', color: '#eab308' },
  special: { label: 'Special Incidents', color: '#a855f7' },
  duty: { label: 'Duty Status', color: '#0ea5e9' },
};

export const RADIO_CALLS: RadioCallEntry[] = [
  // ── Patrol & Basic Codes (2 formats) ──
  {
    id: 'rc-code-1',
    code: 'Code-1',
    title: 'Routine patrol',
    category: 'patrol',
    formats: ['[CallSign] Performing a Code-1 in a [Unit Used]'],
  },
  {
    id: 'rc-10-11',
    code: '10-11',
    title: 'Traffic Stop',
    category: 'patrol',
    formats: [
      '[CallSign] Performing a 10-11 on a [Vehicle Color, Make] at [Location] with [Occupants of Vehicle] [Additional Req / No Additionals Req]',
    ],
  },

  // ── Emergency Responses (6 formats) ──
  {
    id: 'rc-10-13',
    code: '10-13',
    title: 'Officer Down',
    category: 'emergency',
    formats: ['[CallSign] Responding to the latest 10-13 with a Code 2 / Code 3'],
  },
  {
    id: 'rc-10-14',
    code: '10-14',
    title: 'Officer Requesting Backup',
    category: 'emergency',
    formats: ['[CallSign] Responding to the 10-14 with a Code 3'],
  },
  {
    id: 'rc-10-16',
    code: '10-16',
    title: 'Prisoner Transport Request',
    category: 'emergency',
    formats: [
      'Solo: [CallSign] 10-76 to the 10-16',
      'With Unit: [CallSign] 10-76 to the 10-16 with [1/2/3] [10-47 / 10-15 / 10-14]',
    ],
  },
  {
    id: 'rc-10-19',
    code: '10-19',
    title: 'Returning to Station',
    category: 'emergency',
    formats: [
      'Solo: [CallSign] 10-76 to the 10-19',
      'With Unit: [CallSign] 10-76 to the 10-19 with [1/2/3] [10-15] with a Code 2 / Code 3',
    ],
  },
  {
    id: 'rc-10-23',
    code: '10-23',
    title: 'On Scene',
    category: 'emergency',
    formats: ['[CallSign] 10-23 to the latest [Call You Responded To]'],
  },
  {
    id: 'rc-10-25',
    code: '10-25',
    title: 'Meet Another Unit',
    category: 'emergency',
    formats: ['[CallSign] to [CallSign of Other Unit], please 10-25 to the [Location]'],
  },

  // ── Backup & Threat Situations (2 formats) ──
  {
    id: 'rc-10-32',
    code: '10-32',
    title: 'Suspect with Firearm',
    category: 'backup',
    formats: ['[CallSign] There is a [1/2/3/4/5/6] 10-32 at my twenty, requesting 10-77 / 10-78'],
  },
  {
    id: 'rc-10-72',
    code: '10-72',
    title: 'Active Shooter / Armed Suspect',
    category: 'backup',
    formats: ['[CallSign] There is a 10-72 at my 10-20, requesting 10-77 / 10-78'],
  },

  // ── Pursuits & Felonies (2 formats) ──
  {
    id: 'rc-10-38',
    code: '10-38',
    title: 'Felony Stop',
    category: 'pursuits',
    formats: ['[CallSign] Responding to the latest 10-38 with a Code 2 / Code 3'],
  },
  {
    id: 'rc-10-80',
    code: '10-80',
    title: 'Vehicle Pursuit',
    category: 'pursuits',
    formats: [
      'Responding: [CallSign] Responding to the latest 10-80 in a [Unit Used]',
      'On Scene: [CallSign] Joining the 10-80 as the Secondary / Tertiary / Backup Unit',
    ],
  },

  // ── Special Incidents (3 formats) ──
  {
    id: 'rc-10-90',
    code: '10-90',
    title: 'Robbery in Progress',
    category: 'special',
    formats: ['[CallSign] Responding to the latest 10-90[A/B/C/D] with a Code 3 in a [Unit Used]'],
  },
  {
    id: 'rc-10-91',
    code: '10-91',
    title: 'Vehicle/Animal/Officer Unit',
    category: 'special',
    formats: ['[CallSign] Requesting a 10-91 at my 10-20'],
  },
  {
    id: 'rc-10-98',
    code: '10-98',
    title: 'Suspicious Vehicle / Subject',
    category: 'special',
    formats: ['[CallSign] Responding to the 10-98 with a Code 2 / Code 3'],
  },

  // ── Duty Status (2 formats) ──
  {
    id: 'rc-10-41',
    code: '10-41',
    title: 'On Duty',
    category: 'duty',
    formats: ['[CallSign] Going 10-41'],
  },
  {
    id: 'rc-10-42',
    code: '10-42',
    title: 'Off Duty',
    category: 'duty',
    formats: ['[CallSign] Going 10-42'],
  },
];
