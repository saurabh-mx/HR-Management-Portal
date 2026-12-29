export type ShortFormCategory =
  | 'all'
  | 'departments'
  | 'divisions'
  | 'academy_hr'
  | 'field_legal';

export interface ShortFormEntry {
  abbr: string;
  fullForm: string;
  category: Exclude<ShortFormCategory, 'all'>;
  description: string;
}

export const SHORT_FORM_CATEGORIES: Record<
  ShortFormCategory,
  { label: string; color: string }
> = {
  all: { label: 'All', color: '#10b981' },
  departments: { label: 'Departments & Agencies', color: '#3b82f6' },
  divisions: { label: 'Divisions & Certs', color: '#a855f7' },
  academy_hr: { label: 'Academy & HR', color: '#0ea5e9' },
  field_legal: { label: 'Field, Legal & MDT', color: '#f59e0b' },
};

export const SHORT_FORMS: ShortFormEntry[] = [
  // ── Departments & Agencies ──
  {
    abbr: 'SASP',
    fullForm: 'San Andreas State Police',
    category: 'departments',
    description: 'Statewide law enforcement agency overseeing highways, jurisdiction, and command operations.',
  },
  {
    abbr: 'LSPD',
    fullForm: 'Los Santos Police Department',
    category: 'departments',
    description: 'Primary municipal law enforcement agency serving the city of Los Santos.',
  },
  {
    abbr: 'BCSO',
    fullForm: "Blaine County Sheriff's Office",
    category: 'departments',
    description: 'County law enforcement department covering Blaine County, Sandy Shores, and Paleto Bay.',
  },
  {
    abbr: 'SAPR',
    fullForm: 'San Andreas Park Rangers',
    category: 'departments',
    description: 'Specialized agency protecting state parks, forests, trails, and wildlife.',
  },
  {
    abbr: 'DOC',
    fullForm: 'Department of Corrections',
    category: 'departments',
    description: 'Manages correctional facilities, prisoner transport, and Bolingbrook operations.',
  },
  {
    abbr: 'DOJ',
    fullForm: 'Department of Justice',
    category: 'departments',
    description: 'Judicial branch handling courts, warrants, judges, lawyers, and case law rulings.',
  },
  {
    abbr: 'DAO',
    fullForm: "District Attorney's Office",
    category: 'departments',
    description: 'Prosecutorial office overseeing criminal charges, trials, and legal reviews.',
  },
  {
    abbr: 'DMV',
    fullForm: 'Department of Motor Vehicles',
    category: 'departments',
    description: 'Handles vehicle registrations, plates, and driver licensing records.',
  },
  {
    abbr: 'EMS',
    fullForm: 'Emergency Medical Services',
    category: 'departments',
    description: 'Medical first responders providing scene treatment and hospital transport.',
  },
  {
    abbr: 'LEO',
    fullForm: 'Law Enforcement Officer',
    category: 'departments',
    description: 'General term for any sworn police officer, deputy, ranger, or trooper.',
  },
  {
    abbr: 'MRPD',
    fullForm: 'Mission Row Police Department',
    category: 'departments',
    description: 'Main downtown Los Santos station used for booking, processing, and briefings.',
  },

  // ── Divisions & Certifications ──
  {
    abbr: 'FTD',
    fullForm: 'Field Training Division',
    category: 'divisions',
    description: 'Division responsible for training, evaluating, and certifying cadets and solo cadets.',
  },
  {
    abbr: 'FTO',
    fullForm: 'Field Training Officer',
    category: 'divisions',
    description: 'Certified trainer authorized to supervise cadets during ride-alongs and field assessments.',
  },
  {
    abbr: 'PAU',
    fullForm: 'Police Academy Unit',
    category: 'divisions',
    description: 'Training unit running initial cadet orientation, academy lessons, and classroom evaluations.',
  },
  {
    abbr: 'ASD',
    fullForm: 'Air Support Division',
    category: 'divisions',
    description: 'Aviation unit operating police helicopters for aerial tracking and tactical support.',
  },
  {
    abbr: 'HEAT',
    fullForm: 'High-Speed Pursuit / Interceptor Unit',
    category: 'divisions',
    description: 'Specialized pursuit division certified for high-speed interceptor vehicles.',
  },
  {
    abbr: 'SWAT',
    fullForm: 'Special Weapons And Tactics',
    category: 'divisions',
    description: 'Tactical response unit deployed for high-risk entries, armed standoffs, and major crises.',
  },
  {
    abbr: 'CID',
    fullForm: 'Criminal Investigation Division',
    category: 'divisions',
    description: 'Detective division conducting long-term investigations, evidence building, and case files.',
  },
  {
    abbr: 'MEU',
    fullForm: 'Marine Enforcement Unit',
    category: 'divisions',
    description: 'Watercraft unit handling coastal, lake, and maritime law enforcement operations.',
  },
  {
    abbr: 'K9',
    fullForm: 'Canine Unit',
    category: 'divisions',
    description: 'Specialized handler-and-dog unit assisting with tracking, searches, and apprehensions.',
  },
  {
    abbr: 'SBI',
    fullForm: 'State Bureau of Investigation',
    category: 'divisions',
    description: 'State-level investigative sub-department focused on complex criminal cases.',
  },

  // ── Academy, HR & Portal ──
  {
    abbr: 'SOP',
    fullForm: 'Standard Operating Procedure',
    category: 'academy_hr',
    description: 'Official step-by-step rules governing patrol, pursuits, impounds, and conduct.',
  },
  {
    abbr: 'LOA',
    fullForm: 'Leave of Absence',
    category: 'academy_hr',
    description: 'Approved temporary time away from active duty logged in the HR Portal.',
  },
  {
    abbr: 'SOI',
    fullForm: 'Statement of Interest',
    category: 'academy_hr',
    description: 'Formal application submitted to join an open specialized sub-department.',
  },
  {
    abbr: 'PIP',
    fullForm: 'Performance Improvement Plan',
    category: 'academy_hr',
    description: 'Structured corrective plan assigned when a cadet fails to meet academy standards.',
  },
  {
    abbr: 'HR',
    fullForm: 'Human Resources',
    category: 'academy_hr',
    description: 'Administrative staff managing personnel dossiers, LOAs, tickets, and records.',
  },
  {
    abbr: 'HC',
    fullForm: 'High Command',
    category: 'academy_hr',
    description: 'Senior department leadership overseeing policy, discipline, promotions, and operations.',
  },
  {
    abbr: 'CMD',
    fullForm: 'Command',
    category: 'academy_hr',
    description: 'Department command staff coordinating field operations and officer oversight.',
  },
  {
    abbr: 'SUP',
    fullForm: 'Supervisor',
    category: 'academy_hr',
    description: 'Front-line supervisory rank guiding scene command, approvals, and patrol units.',
  },
  {
    abbr: 'PO',
    fullForm: 'Patrol Officer',
    category: 'academy_hr',
    description: 'Standard sworn officer role patrolling assigned jurisdictions.',
  },
  {
    abbr: 'STU',
    fullForm: 'Student / Cadet',
    category: 'academy_hr',
    description: 'Trainee currently enrolled in the SASP Academy under FTD supervision.',
  },

  // ── Field, Legal & MDT ──
  {
    abbr: 'MDT',
    fullForm: 'Mobile Data Terminal',
    category: 'field_legal',
    description: 'In-vehicle/station computer system used for records, warrants, impounds, and reports.',
  },
  {
    abbr: 'PC',
    fullForm: 'Penal Code',
    category: 'field_legal',
    description: 'Official statute book defining offenses, classifications, fines, and sentences.',
  },
  {
    abbr: 'BOLO',
    fullForm: 'Be On the Lookout',
    category: 'field_legal',
    description: 'Alert broadcast advising units to watch for a specific suspect or vehicle.',
  },
  {
    abbr: 'GSR',
    fullForm: 'Gunshot Residue',
    category: 'field_legal',
    description: 'Forensic test checking whether a suspect recently discharged a firearm.',
  },
  {
    abbr: 'DNA',
    fullForm: 'Deoxyribonucleic Acid',
    category: 'field_legal',
    description: 'Biological sample collected under Maryland v. King / booking procedures for ID matching.',
  },
  {
    abbr: 'HUT',
    fullForm: 'Hold Until Trial',
    category: 'field_legal',
    description: 'Sentencing status requiring charges to be reviewed in court before release.',
  },
  {
    abbr: 'ETA',
    fullForm: 'Estimated Time of Arrival',
    category: 'field_legal',
    description: 'Expected time until a responding or transporting unit reaches a destination.',
  },
  {
    abbr: 'VIN',
    fullForm: 'Vehicle Identification Number',
    category: 'field_legal',
    description: 'Unique vehicle identifier checked during stops, boosts, and impound verification.',
  },
  {
    abbr: 'GTA',
    fullForm: 'Grand Theft Auto',
    category: 'field_legal',
    description: 'Unlawful theft or tampering involving a motor vehicle.',
  },
  {
    abbr: 'B&E',
    fullForm: 'Breaking and Entering',
    category: 'field_legal',
    description: 'Unlawful entry into a home or private structure, such as a house robbery.',
  },
];
