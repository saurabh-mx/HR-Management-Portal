export type AcademyCategory =
  | 'all'
  | 'sop'
  | 'case_law'
  | 'amendments'
  | 'penal_code';

export interface AcademyQuestion {
  id: string;
  category: Exclude<AcademyCategory, 'all'>;
  badge: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: string;
}

export interface StudyFlashcard {
  id: string;
  category: Exclude<AcademyCategory, 'all'>;
  badge: string;
  front: string;
  back: string;
  hint?: string;
}

export interface PenalCodeRow {
  pc_number?: string | null;
  offense?: string | null;
  classification?: string | null;
  sentence?: string | null;
  fine?: string | null;
  points?: string | null;
  title_header?: string | null;
  description?: string | null;
}

export interface QuizAttempt {
  id: string;
  officerName: string;
  badgeNumber: string;
  category: AcademyCategory;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  durationSeconds: number;
  completedAt: string;
  source?: 'local' | 'audit_log';
}

export const PASS_THRESHOLD_PERCENT = 80;

export const CATEGORY_META: Record<
  AcademyCategory,
  { label: string; shortLabel: string; description: string; color: string }
> = {
  all: {
    label: 'Full Academy Exam',
    shortLabel: 'Mixed Exam',
    description: 'Comprehensive assessment covering SOP, Case Law, Amendments, and Penal Code.',
    color: '#10b981',
  },
  sop: {
    label: 'SOP & Engagement Rules',
    shortLabel: 'SOP',
    description: 'City limits engagement, cadet restrictions, academy rules, and State Impound SOP.',
    color: '#3b82f6',
  },
  case_law: {
    label: 'DOJ Case Law',
    shortLabel: 'Case Law',
    description: 'All 16 landmark legal precedents on stops, searches, force, Miranda, and evidence.',
    color: '#a855f7',
  },
  amendments: {
    label: 'Constitutional Amendments',
    shortLabel: 'Amendments',
    description: 'The Bill of Rights (1st through 10th Amendments) governing citizen protections.',
    color: '#0ea5e9',
  },
  penal_code: {
    label: 'Penal Code (Name & Differences)',
    shortLabel: 'Penal Code',
    description: 'Match offense names to their definitions and tell closely related charges apart.',
    color: '#f59e0b',
  },
};
