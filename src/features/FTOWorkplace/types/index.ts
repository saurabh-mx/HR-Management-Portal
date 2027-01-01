import type { FTORank } from '@/auth/roles/roleMatrix';

export const FTO_STATUSES = ['Active', 'Inactive', 'LOA', 'Removed'] as const;
export type FTOStatus = (typeof FTO_STATUSES)[number];

export const FTO_DEPARTMENTS = ['ALL', 'LSPD', 'BCSO', 'SAPR'] as const;
export type FTODepartment = (typeof FTO_DEPARTMENTS)[number];

export interface FTORankRecord {
  employee_id: string;
  fto_rank: FTORank;
  status: FTOStatus;
  fto_department?: FTODepartment | null;
  is_overwatcher?: boolean | null;
  specialty: string | null;
  mentor_employee_id: string | null;
  notes: string | null;
  updated_by_id: string | null;
  updated_by_name: string | null;
  updated_at: string;
}

export const APPLICATION_TYPES = [
  'Experienced Officer Test',
  'Cadet Interview',
] as const;
export type ApplicationType = (typeof APPLICATION_TYPES)[number];

export const INTERVIEW_OUTCOMES = [
  'Pending',
  'Scheduled',
  'Passed',
  'Failed',
  'No-Show',
  'Deferred',
  'Blacklisted',
] as const;
export type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number];

export const SCORECARD_CRITERIA = [
  { key: 'sop', label: 'SOP' },
  { key: 'ten_codes', label: '10-Codes' },
  { key: 'situation_handling', label: 'Situation Handling' },
  { key: 'penal_codes', label: 'Penal Codes' },
  { key: 'case_laws', label: 'Case Laws' },
  { key: 'amendments', label: 'Amendments' },
  { key: 'basic_knowledge', label: 'Basic Knowledge' },
] as const;

export const CADET_SCORECARD_CRITERIA = [
  { key: 'confidence', label: 'CONFIDENCE' },
  { key: 'basic_knowledge', label: 'Basic Knowledge' },
  { key: 'situation_awareness', label: 'Situation Awareness' },
  { key: 'introduction', label: 'INTRODUCTION' },
] as const;

export type ScorecardCriterionKey =
  | (typeof SCORECARD_CRITERIA)[number]['key']
  | (typeof CADET_SCORECARD_CRITERIA)[number]['key'];

export interface FTOEvaluationEntry {
  id: string;
  officer_id?: string | null;
  officer_name: string;
  fto_rank?: string | null;
  ratings: Partial<Record<ScorecardCriterionKey, number | null>>;
  remarks?: string | null;
  submitted_at?: string;
}

export interface InterviewScorecard {
  cv?: string | null;
  // Experienced Officer Test (out of 5 each -> /35)
  sop?: number | null;
  ten_codes?: number | null;
  situation_handling?: number | null;
  penal_codes?: number | null;
  case_laws?: number | null;
  amendments?: number | null;
  // Shared
  basic_knowledge?: number | null;
  // Cadet Interview (out of 5 each -> /20)
  confidence?: number | null;
  situation_awareness?: number | null;
  introduction?: number | null;
  // Multi-FTO individual evaluations (top-level ratings store averaged scores)
  evaluations?: FTOEvaluationEntry[] | null;
  // Evidence
  pov?: string | null;
  timestamp?: string | null;
}

export interface FTOInterviewRecord {
  id: string;
  candidate_name: string;
  citizen_id: string | null;
  discord_tag: string | null;
  phone_number: string | null;
  application_type: ApplicationType;
  interview_date: string;
  location: string;
  interviewer_id: string | null;
  interviewer_name: string;
  interviewer_fto_rank: string | null;
  co_interviewers: string | null;
  outcome: InterviewOutcome;
  score: number | null;
  strengths: string | null;
  weaknesses: string | null;
  notes: string | null;
  scorecard?: InterviewScorecard | null;
  reapply_eligible_date: string | null;
  reviewed_by_id: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export const JOIN_TYPES = [
  'New Cadet',
  'Solo Cadet',
  'Lateral Transfer',
  'Re-hire',
] as const;
export type TraineeJoinType = (typeof JOIN_TYPES)[number];

export const TRAINEE_STATUSES = [
  'In Training',
  'Ready for Eval',
  'Cleared for Solo',
  'Failed',
  'Needs Remediation',
  'On Hold',
  'Dropped',
] as const;
export type TraineeStatus = (typeof TRAINEE_STATUSES)[number];

export interface TrainingSessionEntry {
  id: string;
  date: string;
  location: string;
  phase: number;
  trainer_name: string;
  trainer_rank: string;
  questions_asked: string;
  feedback: string;
  rating: number;
  result: 'Needs More Work' | 'Satisfactory' | 'Ready for Next Phase' | 'Final Eval Pass' | 'Final Eval Fail';
}

export interface FTOTraineeRecord {
  id: string;
  trainee_name: string;
  employee_id: string | null;
  badge_number: string | null;
  citizen_id: string | null;
  discord_tag: string | null;
  join_type: TraineeJoinType;
  assigned_fto_id: string | null;
  assigned_fto_name: string | null;
  current_phase: number;
  status: TraineeStatus;
  checklist_progress: Record<string, { checked: boolean; by?: string; at?: string }>;
  sessions: TrainingSessionEntry[];
  notes: string | null;
  cleared_by_name: string | null;
  cleared_at: string | null;
  created_by_id: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export type FTOGuideKind = 'interview_question' | 'training_tip';

export interface FTOGuideRecord {
  id: string;
  kind: FTOGuideKind;
  category: string;
  title: string;
  guidance: string;
  red_flags: string | null;
  min_rank: FTORank;
  sort_order: number;
  is_active: boolean;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface FTOShadowNoteRecord {
  id: string;
  target_type: 'interview' | 'trainee';
  target_id: string;
  author_id: string | null;
  author_name: string;
  author_fto_rank: string | null;
  note: string;
  created_at: string;
}

export interface RosterEmployeeRow {
  id: string;
  name: string;
  badge_number?: string | null;
  role: string;
  rank?: string | null;
  department?: string | null;
  sub_department?: string | null;
  led_sub_departments?: string[] | null;
  titles?: string | null;
  cert_fto?: boolean | null;
  is_admin?: boolean | null;
  status?: string | null;
  discord_tag?: string | null;
  citizen_id?: string | null;
}

export interface FTOAuditLogRecord {
  id: string;
  table_name: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  record_id: string | null;
  target_label: string | null;
  actor_id: string | null;
  actor_name: string;
  actor_rank: string | null;
  summary: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export type WorkplaceTab = 'interviews' | 'guide' | 'training' | 'ranks' | 'logs';
