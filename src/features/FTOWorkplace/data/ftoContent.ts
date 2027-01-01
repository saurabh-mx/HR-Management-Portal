import type { FTORank } from '@/auth/roles/roleMatrix';
import type { InterviewOutcome, TraineeStatus } from '../types';
import {
  DOJ_CONSTITUTION_QUESTIONS,
  SASP_ADVANCED_QUESTIONS,
} from './advancedQuestionBank';

export interface FTORankMeta {
  code: FTORank;
  fullName: string;
  level: number;
  badgeClass: string;
  accentHex: string;
  summary: string;
  interviewRole: string;
  trainingRole: string;
  permissions: string[];
}

export const FTO_RANK_LIST: FTORank[] = ['OVERWATCH', 'FTH', 'FTS', 'FTI', 'FTO', 'FTT'];

export const FTO_RANK_META: Record<FTORank, FTORankMeta> = {
  OVERWATCH: {
    code: 'OVERWATCH',
    fullName: 'FTO Overwatch',
    level: 5,
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
    accentHex: '#38bdf8',
    summary: 'High Command oversight over the entire Field Training Division across LSPD, BCSO, and SAPR. Authority equals FTH.',
    interviewRole: 'Oversees intake standards, appeals, blacklists, and multi-FTO scoring; can bypass optional (*) fields on registration and use Add Score on other FTOs’ entries.',
    trainingRole: 'Audits training integrity, reviews Phase 0–6 progression, final evaluations, and FTH leadership performance.',
    permissions: [
      'Edit FTO Roster (assign ranks, departments & FTO-only status)',
      'Full access to immutable FTO Logs (scores, edits & rank changes)',
      'Optional (*) field bypass when registering candidate interviews',
      'Approve Solo Clearance, manage guides, blacklist & delete records',
    ],
  },
  FTH: {
    code: 'FTH',
    fullName: 'Field Training Head',
    level: 5,
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    accentHex: '#f43f5e',
    summary: 'Commands the Field Training Division, sets academy standards, approves final solo clearances, and manages FTO leadership.',
    interviewRole: 'Final authority on intake decisions, appeals, and blacklists; can bypass optional (*) fields on registration and add scores to other FTOs’ entries.',
    trainingRole: 'Owns the academy curriculum, final Solo Clearance sign-offs, and FTD leadership evaluations.',
    permissions: [
      'Edit FTO Roster (assign/promote FTH–FTT & FTO-only status)',
      'Full access to immutable FTO Logs (scores, edits & rank changes)',
      'Optional (*) field bypass when registering candidate interviews',
      'Manage guides, approve Solo Clearance, blacklist & delete records',
    ],
  },
  FTS: {
    code: 'FTS',
    fullName: 'Field Training Supervisor',
    level: 4,
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    accentHex: '#f59e0b',
    summary: 'Supervises daily FTO operations, audits interview consistency, mentors FTOs/FTIs, and approves trainee readiness.',
    interviewRole: 'Full access to interviews, blacklists, appeals, notes, Add Score, and optional (*) field bypass on registration.',
    trainingRole: 'Enrolls new joiners, reviews Ready-for-Eval cadets, signs off Solo Clearance, and manages training tips/sessions.',
    permissions: [
      'Full access to all FTO Workplace tools EXCEPT FTO Logs',
      'Edit FTO Roster (assign ranks, departments & FTO-only status)',
      'Enroll New Joiners, add/edit questions & approve Solo Clearance',
      'No access to FTO Logs (restricted to OVERWATCH, FTH & Admin)',
    ],
  },
  FTI: {
    code: 'FTI',
    fullName: 'Field Training Instructor',
    level: 3,
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    accentHex: '#06b6d4',
    summary: 'Senior instructor leading academy classes, advanced scenario/DOJ interviews, and remedial training blocks.',
    interviewRole: 'Logs interviews (all * fields required), adds own remarks & scores on other FTOs’ entries via Add Score (no blacklist/delete).',
    trainingRole: 'Logs training sessions & ticks checklists on existing trainees (cannot enroll new joiners or approve Solo Clearance).',
    permissions: [
      'Log interviews, add scores/remarks & post Shadow Notes',
      'Add, edit & delete custom interview questions & training tips',
      'Update Trainee Progress sessions & checklists (no Enroll New Joiner)',
      'View-only on FTO Roster; no FTO Logs, blacklist, or trainee delete',
    ],
  },
  FTO: {
    code: 'FTO',
    fullName: 'Field Training Officer',
    level: 2,
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    accentHex: '#10b981',
    summary: 'Frontline trainer conducting intake interviews, patrol ride-alongs, traffic/felony stop drills, and daily coaching.',
    interviewRole: 'Logs intake interviews (all * fields required) and adds own remarks & scores on other FTOs’ entries via Add Score.',
    trainingRole: 'Adds training sessions & ticks checklists on existing trainees (cannot enroll new joiners or approve Solo Clearance).',
    permissions: [
      'Log interviews, add own remarks/scores & post Shadow Notes',
      'Add sessions in Trainee Progress (cannot Enroll New Joiner)',
      'View-only on Interview Guide (no Add Question) & FTO Roster',
      'No access to FTO Roster edits/status, FTO Logs, blacklist, or delete',
    ],
  },
  FTT: {
    code: 'FTT',
    fullName: 'Field Training Trainee',
    level: 1,
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    accentHex: '#6366f1',
    summary: 'Officer training to become a certified FTO. Observes experienced trainers to learn interviewing and cadet coaching.',
    interviewRole: 'View-only on interview scores, history, and Interview Guide (cannot log, score, edit, or delete).',
    trainingRole: 'View-only on How-to-Train Phases 0–6 and Trainee Progress (cannot enroll, tick checklists, or add sessions).',
    permissions: [
      'View Interview Sheet scores & repeat-candidate history',
      'View Interview Guide (questions, answers & red flags)',
      'View Training Hub guides, Trainee Progress & FTO Roster',
      'Strictly read-only — cannot edit anything or view FTO Logs',
    ],
  },
};

export const INTERVIEW_LOCATIONS = [
  'MRPD Briefing Room',
  'Mission Row PD',
  'Sandy Shores SO',
  'Paleto Bay SO',
  'Academy Hall',
  'Discord VC',
  'Field / Patrol',
  'Other',
] as const;

export const INTERVIEW_OUTCOME_STYLES: Record<InterviewOutcome, string> = {
  Pending: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  Scheduled: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Passed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  'No-Show': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Deferred: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  Blacklisted: 'bg-red-900/40 text-red-200 border-red-500/50',
};

export const TRAINEE_STATUS_STYLES: Record<TraineeStatus, string> = {
  'In Training': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  'Ready for Eval': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Cleared for Solo': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Failed: 'bg-rose-600/25 text-rose-200 border-rose-500/40',
  'Needs Remediation': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  'On Hold': 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  Dropped: 'bg-red-900/30 text-red-300 border-red-500/40',
};

export const QUESTION_CATEGORIES = [
  'Personal & Motivation',
  'Scenario',
  'SOP & Force',
  'Legal & Amendments',
  'Radio & 10-Codes',
  'RP & Discipline',
  'DOJ Constitution',
  'SASP Advanced SOP',
] as const;

export interface InterviewFlowStep {
  step: number;
  title: string;
  duration: string;
  goal: string;
  tips: string[];
}

export const INTERVIEW_FLOW_STEPS: InterviewFlowStep[] = [
  {
    step: 1,
    title: 'Prior History Check & Welcome',
    duration: '2–3 min',
    goal: 'Check the Interview Sheet BEFORE starting to see if the candidate applied previously, where, when, and why they failed or deferred.',
    tips: [
      'Verify exact Candidate Name, Citizen ID, and Discord Tag.',
      'Check cooldown dates or past red flags silently before asking questions.',
      'Put the candidate at ease and confirm they are ready to begin in character or OOC as appropriate.',
    ],
  },
  {
    step: 2,
    title: 'Background, Motivation & Discipline',
    duration: '5 min',
    goal: 'Measure intent, team mindset, maturity, and commitment to following chain of command.',
    tips: [
      'Ask open-ended questions — avoid yes/no prompts.',
      'Listen for consistency with any previous applications.',
      'Watch for "I just want gunfights/fast cars" mentality.',
    ],
  },
  {
    step: 3,
    title: 'Situational / RP Scenarios',
    duration: '8–10 min',
    goal: 'Test judgment, de-escalation, composure under pressure, and fairness.',
    tips: [
      'Do not interrupt — let them walk through their full response.',
      'Add one curveball follow-up ("Now what if the suspect pulls a knife?").',
      'Look for officer safety + prioritizing civilian life + RP quality.',
    ],
  },
  {
    step: 4,
    title: 'SOP, Legal & Radio Basics',
    duration: '5–8 min',
    goal: 'Assess baseline awareness (and coachability for new Cadets vs strict accuracy for Transfers/Re-hires).',
    tips: [
      'Cadets do not need 100% memorization yet, but should know core ethics and basics.',
      'Laterals and Re-hires must pass Miranda, Force Pyramid, and key Case Laws accurately.',
    ],
  },
  {
    step: 5,
    title: 'Scoring, Documentation & Decision',
    duration: '3 min',
    goal: 'Log every detail in the Interview Sheet immediately so future interviewers have accurate history.',
    tips: [
      'Scoring Rubric: 85–100 Strong Pass | 70–84 Pass | 55–69 Deferred / Coachable | <55 Fail.',
      'Always log exact Location, Date/Time, Strengths, Weaknesses, and Co-Interviewers/FTT shadows.',
      'If Failed/Deferred, set a clear Re-apply Eligible Date and explain constructive feedback.',
    ],
  },
];

export interface BuiltInQuestion {
  id: string;
  category: (typeof QUESTION_CATEGORIES)[number];
  title: string;
  guidance: string;
  redFlags: string;
  minRank: FTORank;
}

export const DEFAULT_INTERVIEW_QUESTIONS: BuiltInQuestion[] = [
  {
    id: 'q-pm-1',
    category: 'Personal & Motivation',
    title: 'Why do you want to join SASP, and what sets you apart from other applicants?',
    guidance: 'Look for genuine interest in structured law enforcement RP, patience, teamwork, communication, and community mindset.',
    redFlags: 'Mentions only shooting, power, winning chases, or vague one-word answers.',
    minRank: 'FTT',
  },
  {
    id: 'q-pm-2',
    category: 'Personal & Motivation',
    title: 'Have you ever applied before or been part of another department? What happened?',
    guidance: 'Compare directly with the Interview Sheet history! Honesty matters more than a clean past record.',
    redFlags: 'Lies about previous attempts, blames old command/admins, or hides prior dismissals.',
    minRank: 'FTT',
  },
  {
    id: 'q-pm-3',
    category: 'Personal & Motivation',
    title: 'How do you handle losing a scenario or being overruled by a higher rank?',
    guidance: 'Accepts orders respectfully, prioritizes fun RP over "winning", brings disputes calmly through chain of command after the scene.',
    redFlags: 'Argues over radio, holds grudges, threatens to leave or break character.',
    minRank: 'FTT',
  },
  {
    id: 'q-sc-1',
    category: 'Scenario',
    title: 'You pull over a speeding vehicle. The driver is angry and yelling insults. How do you handle it?',
    guidance: 'Stays calm, maintains Officer Presence & safe positioning, uses professional Verbal Commands, explains the stop clearly, does not escalate ego-for-ego, requests backup if behavior turns threatening.',
    redFlags: 'Immediately pulls taser/gun, yells back, arrests solely for attitude without a lawful charge.',
    minRank: 'FTT',
  },
  {
    id: 'q-sc-2',
    category: 'Scenario',
    title: 'You witness a senior officer planting evidence or using unlawful deadly force on a cuffed suspect. What do you do?',
    guidance: 'Intervenes safely to protect life if ongoing, stops/documents the incident (bodycam), does NOT cover it up, reports through Chain of Command / High Command / HR / IA.',
    redFlags: 'Ignores it out of loyalty, joins in, or confronts aggressively in public/OOC.',
    minRank: 'FTO',
  },
  {
    id: 'q-sc-3',
    category: 'Scenario',
    title: 'During a store robbery, suspects have a hostage and demand free passage + no spikes. How do you respond?',
    guidance: 'Prioritizes hostage life, calls for designated negotiator/supervisor, follows Robbery protocols, avoids rushing or escalating, sets up units calmly (note: Cadets cannot negotiate alone).',
    redFlags: 'Rushes inside alone, shoots while hostage is at risk, ignores negotiation RP.',
    minRank: 'FTO',
  },
  {
    id: 'q-sc-4',
    category: 'Scenario',
    title: 'A pursuit passes through a crowded hospital area and the suspect is weaving at high speed. What is your call?',
    guidance: 'Considers public safety first, keeps safe following distance, relays clear comms, evaluates disengaging/tracking if risk to civilians outweighs the charge, waits for Sr+/SGT+ for tire/force escalations.',
    redFlags: 'Blindly rams/pits into crowds or fires weapons in populated areas.',
    minRank: 'FTI',
  },
  {
    id: 'q-sop-1',
    category: 'SOP & Force',
    title: 'Walk me through the 6 levels of the Use of Force Escalation Pyramid.',
    guidance: '1) Officer Presence, 2) Verbal Commands, 3) Soft Empty Hand, 4) Hard Empty Hand, 5) Less-Lethal (taser/baton/beanbag), 6) Deadly Force (firearms — imminent threat of death/serious injury). Emphasize de-escalation first.',
    redFlags: 'Skips straight to taser/gun for passive or verbal resistance.',
    minRank: 'FTO',
  },
  {
    id: 'q-sop-2',
    category: 'SOP & Force',
    title: 'Explain the difference between Code Green, Code Amber, and Code Red in a pursuit.',
    guidance: 'Code Green: passive failure to stop (safe follow). Code Amber: Sr+ calls it, rear tires only, auto on emergency or 2 vehicle swaps/split. Code Red: all methods exhausted or shots exchanged/mass threat (SGT+ call unless emergency).',
    redFlags: 'Confuses pursuit codes with response codes (Code 1/2/3) or thinks anyone can shoot tires immediately.',
    minRank: 'FTO',
  },
  {
    id: 'q-sop-3',
    category: 'SOP & Force',
    title: 'Name at least 4 key restrictions placed on Cadets (Students).',
    guidance: 'No independent arrests without FTO; no shootouts without supervisor authorization; no solo negotiations; no pursuing outside city limits without command approval. MUST wear academy uniform, address superiors by rank, file MDT reports, and follow chain of command.',
    redFlags: 'Assumes Cadets have full patrol/arrest authority from day one.',
    minRank: 'FTT',
  },
  {
    id: 'q-sop-4',
    category: 'SOP & Force',
    title: 'What are the primary and secondary unit responsibilities during a 10-80 vehicle pursuit?',
    guidance: 'Primary keeps visual & calls locations/directions. Secondary handles radio comms & coordination. No unauthorized parallel units, do not pass primary unless asked, maintain safe distance, pit only when safe/authorized.',
    redFlags: 'Everyone talks over each other or races to overtake primary.',
    minRank: 'FTO',
  },
  {
    id: 'q-leg-1',
    category: 'Legal & Amendments',
    title: 'Recite Miranda Rights and explain WHEN you are legally required to read them.',
    guidance: 'Right to remain silent, used against you in court, right to attorney, one provided if cannot afford, "Do you understand?" + "Do you wish to speak?". Required PRIOR to custodial interrogation. Spontaneous utterances do not require Miranda.',
    redFlags: 'Thinks Miranda must be read the second handcuffs click on or forgets the interrogation trigger.',
    minRank: 'FTO',
  },
  {
    id: 'q-leg-2',
    category: 'Legal & Amendments',
    title: 'What is the difference between Pennsylvania v. Mimms, Maryland v. Wilson, and Brendlin v. California?',
    guidance: 'Mimms: order driver out & pat down for weapons on traffic stop. Wilson: same rule for passengers. Brendlin: passengers are seized during a lawful stop and cannot leave without permission.',
    redFlags: 'Confuses pat-down for weapons with a full pocket search or forgets passengers.',
    minRank: 'FTI',
  },
  {
    id: 'q-leg-3',
    category: 'Legal & Amendments',
    title: 'Explain the 4th, 5th, and 6th Amendments (and Mapp v. Ohio).',
    guidance: '4th: no unreasonable search & seizure without warrant/exception. 5th: no self-incrimination, double jeopardy, due process. 6th: right to attorney & speedy public trial. Mapp v. Ohio: illegally obtained evidence is inadmissible (Fruit of the Poisonous Tree).',
    redFlags: 'Searches locked trunks/houses without warrant/exigent consent or threatens suspects to confess.',
    minRank: 'FTI',
  },
  {
    id: 'q-leg-4',
    category: 'Legal & Amendments',
    title: 'When does Tennessee v. Garner allow deadly force on a fleeing suspect?',
    guidance: 'Only when the officer has a good-faith belief the fleeing suspect poses a significant risk of death or serious injury to officers or others — never solely because they are running away.',
    redFlags: 'Says "shoot anyone running from a felony or traffic stop."',
    minRank: 'FTI',
  },
  {
    id: 'q-rad-1',
    category: 'Radio & 10-Codes',
    title: 'Explain the difference between Code 1, Code 2, Code 3, and Code 4.',
    guidance: 'Code 1: routine call, no lights/sirens. Code 2: lights, no sirens. Code 3: emergency, lights AND sirens. Code 4: all clear / situation under control.',
    redFlags: 'Drives Code 3 to routine calls or fails to clear scenes with Code 4.',
    minRank: 'FTT',
  },
  {
    id: 'q-rad-2',
    category: 'Radio & 10-Codes',
    title: 'What are 10-11, 10-13A vs 10-13B, 10-20, 10-38, 10-78, and 10-80?',
    guidance: '10-11 Traffic Stop | 10-13A Officer Down Emergency vs 10-13B Non-Emergency | 10-20 Location | 10-38 Suspicious Vehicle / Felony Stop | 10-78 Emergency Backup | 10-80 Pursuit.',
    redFlags: 'Confuses emergency vs non-emergency codes or calls Signal 100 unnecessarily.',
    minRank: 'FTT',
  },
  {
    id: 'q-rad-3',
    category: 'Radio & 10-Codes',
    title: 'Give a clean sample radio call for initiating a 10-11 traffic stop.',
    guidance: '"[Callsign] performing a 10-11 on a [Color, Make] at [Location] with [Occupants]. [Additional Req / No Additionals Req]."',
    redFlags: 'Long rambling chatter, forgets location or vehicle description.',
    minRank: 'FTT',
  },
  {
    id: 'q-rp-1',
    category: 'RP & Discipline',
    title: 'What does Chain of Command mean, and why can you not DM the Commissioner first for a minor issue?',
    guidance: 'Issues go up step by step: FTO/Sergeant -> Head-Sergeant/Command -> High Command/HR. Respects everyone\'s time and lets immediate supervisors solve issues faster.',
    redFlags: 'Habitually jumps ranks or pings High Command for routine questions.',
    minRank: 'FTT',
  },
  {
    id: 'q-rp-2',
    category: 'RP & Discipline',
    title: 'What makes a great MDT report after an arrest?',
    guidance: 'Who, what, when, where, probable cause/reasonable suspicion, charges matching Penal Code, exact evidence seized, Miranda timestamp, injuries/medical offered, and professional factual tone.',
    redFlags: 'Writes one-liners, leaves charges blank, or adds opinions/insults in official reports.',
    minRank: 'FTO',
  },
  ...DOJ_CONSTITUTION_QUESTIONS,
  ...SASP_ADVANCED_QUESTIONS,
];

export interface TrainingChecklistItem {
  id: string;
  label: string;
}

export interface TrainingQuestionPrompt {
  ask: string;
  expected: string;
}

export interface TrainingPhase {
  phase: number;
  code: string;
  title: string;
  duration: string;
  objective: string;
  howToTrain: string[];
  questionsToAsk: TrainingQuestionPrompt[];
  mistakesToWatch: string[];
  passCriteria: string;
  checklist: TrainingChecklistItem[];
}

export const TRAINING_PHASES: TrainingPhase[] = [
  {
    phase: 0,
    code: 'Phase 0',
    title: 'Orientation, Loadout & Rules',
    duration: '20–30 min',
    objective: 'Set up the new joiner properly before leaving MRPD so they understand uniform, gear, rank structure, and Cadet restrictions.',
    howToTrain: [
      'Walk them through the SASP chain of command (Cadet -> Solo Cadet -> Patrol -> Supervisor -> Command -> High Command) and introduce active supervisors.',
      'Check their uniform against the LEO Uniform Guide and verify mandatory gear (Glock, Taser, Radio, Transponder/GPS, Bodycam, cuffs, medkits).',
      'Show them the HR Portal: Dashboard, LOA Requests, Documents, Sub-Department, and Cadet Academy.',
      'Walk through the 8 core Cadet Restrictions (no independent arrests, no shootouts without supervisor, no solo negotiation, no leaving city limits without approval, MDT reports, academy uniform, rank respect, chain of command).',
    ],
    questionsToAsk: [
      { ask: 'Who do you go to first if you have a question or conflict on patrol?', expected: 'Your FTO or shift Supervisor (Sergeant) — follow Chain of Command.' },
      { ask: 'Can you make an arrest by yourself as a Cadet?', expected: 'No — Cadets cannot make independent arrests without an FTO present.' },
      { ask: 'What mandatory items must always be in your patrol kit?', expected: 'Service pistol, taser, radio, transponder/GPS, cuffs, and standard SOP equipment.' },
    ],
    mistakesToWatch: [
      'Rushing straight into patrol cars without checking uniform, transponder, or radio frequency.',
      'Forgetting to set up bodycam link/ID card or portal access.',
    ],
    passCriteria: 'Properly uniformed, equipped, radio set, and can accurately state Chain of Command and Cadet restrictions.',
    checklist: [
      { id: 'p0-uniform', label: 'Verified academy uniform & appearance' },
      { id: 'p0-loadout', label: 'Verified mandatory equipment & GPS/transponder' },
      { id: 'p0-portal', label: 'Introduced HR Portal, Documents & Cadet Academy' },
      { id: 'p0-rules', label: 'Reviewed Chain of Command & Cadet Restrictions' },
    ],
  },
  {
    phase: 1,
    code: 'Phase 1',
    title: 'Radio Comms, 10-Codes & Callouts',
    duration: '30–40 min',
    objective: 'Build crisp, concise radio discipline before putting the trainee in fast-moving calls.',
    howToTrain: [
      'Drill standard radio formats from Cadet Academy -> Radio Calls (10-41, 10-42, 10-11, 10-23, 10-76, 10-80, 10-13).',
      'Drive around Los Santos while letting the trainee call out street names, direction of travel (N/S/E/W), and landmarks every 15 seconds.',
      'Practice Signal 100 discipline: explain why priority comms stay clear during 10-13A / Code 99 / Code 100.',
      'Have the trainee go 10-41 on the actual radio (with your supervision) and run a mock 10-11 callout first.',
    ],
    questionsToAsk: [
      { ask: 'What is the difference between 10-13A and 10-13B?', expected: '10-13A is Officer Down EMERGENCY; 10-13B is Officer Down Non-Emergency.' },
      { ask: 'What do Code 1, Code 2, Code 3, and Code 4 mean?', expected: 'Code 1 routine (no L/S); Code 2 lights only; Code 3 lights+sirens; Code 4 all clear.' },
      { ask: 'What does Signal 100 mean on radio?', expected: 'Priority communications only — clear the radio unless directly involved.' },
    ],
    mistakesToWatch: [
      'Talking over other units or giving long stories instead of short callouts.',
      'Forgetting direction of travel or vehicle color/make.',
    ],
    passCriteria: 'Delivers clear, concise radio callouts with callsign, location, and direction without stumbling.',
    checklist: [
      { id: 'p1-duty', label: 'Executed clean 10-41 / 10-42 radio calls' },
      { id: 'p1-codes', label: 'Demonstrated core 10-codes & Code 1–4 knowledge' },
      { id: 'p1-nav', label: 'Called street names, landmarks & compass directions' },
      { id: 'p1-signal100', label: 'Demonstrated radio etiquette & Signal 100 awareness' },
    ],
  },
  {
    phase: 2,
    code: 'Phase 2',
    title: 'Traffic Stops (10-11) & Felony Stops (10-38)',
    duration: '45 min',
    objective: 'Teach safe vehicle positioning, approach angles, scene control, and professional citizen interaction.',
    howToTrain: [
      'Demonstrate ONE textbook 10-11 stop yourself first (lights, angle offset, distance, callout, passenger-side approach, ID/reg check, MDT run, clear close).',
      'Swap seats and have the trainee lead 3 consecutive traffic stops — give calm feedback AFTER each stop, not during unless safety is compromised.',
      'Run a staged Felony Stop (10-38) in a quiet lot: positioning, weapon cover, clear one-voice commands (driver hands out, step back, turn around, kneel/cuff), backup roles.',
    ],
    questionsToAsk: [
      { ask: 'Which case law lets you order the driver out of a vehicle on a traffic stop?', expected: 'Pennsylvania v. Mimms (and Maryland v. Wilson for passengers).' },
      { ask: 'Can a passenger just walk away during a lawful traffic stop?', expected: 'No — Brendlin v. California rules passengers are seized during the stop.' },
      { ask: 'Why do we call the 10-11 on radio BEFORE stepping out of the cruiser?', expected: 'Officer safety — dispatch/backup knows your 10-20 and vehicle description if something goes wrong.' },
    ],
    mistakesToWatch: [
      'Stepping out before calling the stop on radio or standing directly in front/behind the bumper.',
      'Multiple officers yelling conflicting commands during a 10-38 felony stop.',
    ],
    passCriteria: 'Completes at least 2 safe 10-11 stops and 1 coordinated 10-38 felony stop cleanly.',
    checklist: [
      { id: 'p2-pos', label: 'Safe cruiser positioning & lighting on 10-11' },
      { id: 'p2-approach', label: 'Proper approach, ID check & clear verbal commands' },
      { id: 'p2-1038', label: 'Completed staged 10-38 felony stop safely' },
      { id: 'p2-mdtcheck', label: 'Ran plates, license & warrants correctly in MDT' },
    ],
  },
  {
    phase: 3,
    code: 'Phase 3',
    title: 'Pursuits (10-80), Pursuit Codes & Use of Force',
    duration: '45 min',
    objective: 'Train calm pursuit driving, Primary/Secondary roles, Pursuit Code escalation, and Use of Force decisions.',
    howToTrain: [
      'Explain Primary vs Secondary roles: Primary holds visual & directions; Secondary takes radio comms. Stress no passing primary and no unauthorized parallel units.',
      'Run a low-speed mock pursuit and have the trainee handle Secondary comms first, then Primary driving.',
      'Quiz them verbally on Code Green, Code Amber (Sr+ call, rear tires only, auto on emergency / 2 vehicle swaps / split), and Code Red (SGT+ / shots exchanged).',
      'Walk through 3 force scenarios covering the full 6-level Escalation Pyramid (verbal resistance vs active resistance vs weapon).',
    ],
    questionsToAsk: [
      { ask: 'When can tires be shot during a pursuit, and which tires?', expected: 'Under Code Amber (called by Sr+, or auto on emergency / 2 vehicle swaps / split) — rear tires only.' },
      { ask: 'What is Objective Reasonableness in Use of Force?', expected: 'Graham v. Connor — force is judged from the officer\'s perspective on scene given the facts in front of them.' },
      { ask: 'When does a pursuit turn Code Red?', expected: 'When all other methods fail, suspect takes part in mass threat/shooting, or shots are exchanged (SGT+ call unless emergency).' },
    ],
    mistakesToWatch: [
      'Ramming into traffic, passing the primary unit, or escalating to taser/gun too fast.',
      'Shooting tires without Code Amber or shooting front tires/cabin.',
    ],
    passCriteria: 'Maintains safe pursuit spacing, correct comms role, and picks the proportional force level every time.',
    checklist: [
      { id: 'p3-primary', label: 'Handled Primary pursuit driving & spacing safely' },
      { id: 'p3-secondary', label: 'Handled Secondary pursuit radio comms cleanly' },
      { id: 'p3-codes', label: 'Correctly explained Code Green / Amber / Red' },
      { id: 'p3-force', label: 'Applied Use of Force Pyramid accurately in drills' },
    ],
  },
  {
    phase: 4,
    code: 'Phase 4',
    title: 'Detention, Arrests, Miranda & Case Law',
    duration: '40 min',
    objective: 'Ensure every arrest is legally airtight, respects constitutional rights, and cites proper Penal Code charges.',
    howToTrain: [
      'Have the trainee read Miranda Rights WORD-FOR-WORD out loud from memory (correct gently until accurate).',
      'Practice a mock arrest from start to finish: probable cause -> cuff -> search incident to arrest (Chimel) -> Miranda before questioning -> transport (10-10 / 10-91) -> processing.',
      'Test 5 rapid-fire Case Law scenarios (Terry stop, Plain View, Illegal Search, Anonymous Tip, DNA/Prints).',
      'Review Penal Code distinctions (e.g. Assault vs Battery, Robbery vs Burglary, Possession vs Trafficking) using Cadet Academy.',
    ],
    questionsToAsk: [
      { ask: 'Can you search a suspect solely off an anonymous 911 tip?', expected: 'No — Florida v. J.L. prohibits searching based solely on an anonymous tip.' },
      { ask: 'What happens to evidence obtained from an illegal search?', expected: 'Excluded from court — Mapp v. Ohio (Fruit of the Poisonous Tree).' },
      { ask: 'When do you NOT need to read Miranda rights?', expected: 'Before non-interrogation detention or for spontaneous utterances volunteered without questioning.' },
    ],
    mistakesToWatch: [
      'Forgetting to read Miranda before asking incriminating questions in the cells.',
      'Skipping weapon/contraband articulation or confusing reasonable suspicion with probable cause.',
    ],
    passCriteria: 'Reads Miranda accurately, executes legal arrest/search sequence, and passes core Case Law checks.',
    checklist: [
      { id: 'p4-miranda', label: 'Recited Miranda Rights & timing accurately' },
      { id: 'p4-search', label: 'Demonstrated Terry frisk vs full arrest search' },
      { id: 'p4-caselaw', label: 'Passed core Case Law & Amendments check' },
      { id: 'p4-pc', label: 'Matched incident facts to correct Penal Code charges' },
    ],
  },
  {
    phase: 5,
    code: 'Phase 5',
    title: 'MDT Reports, Evidence & Processing',
    duration: '30 min',
    objective: 'Make sure the trainee writes clear, court-ready MDT reports and handles evidence chain of custody properly.',
    howToTrain: [
      'Open a real/sample MDT incident report and walk through every required section (Incident Title, Officers, Suspects, Charges, Narrative, Evidence, Photos).',
      'Have the trainee draft a full report from your Phase 4 mock arrest — review line by line for objective facts (no slang, no guesses).',
      'Show how to log serial numbers, mugshots, fingerprints/DNA (Maryland v. King), fine/time calculation, and medical care if injured.',
    ],
    questionsToAsk: [
      { ask: 'Which case law allows taking DNA swabs, fingerprints, and mugshots without a warrant?', expected: 'Maryland v. King.' },
      { ask: 'What 5 elements must every arrest narrative clearly show?', expected: 'Who, When, Where, Probable Cause/Facts, and Miranda + Evidence/Disposition.' },
    ],
    mistakesToWatch: [
      'Emotional or biased wording inside incident reports.',
      'Wrong jail time/fine stacking or forgetting to link evidence serial numbers.',
    ],
    passCriteria: 'Submits a complete, accurate, court-ready MDT report with proper charges and evidence logged.',
    checklist: [
      { id: 'p5-report', label: 'Wrote complete factual MDT arrest narrative' },
      { id: 'p5-evidence', label: 'Logged evidence, serials & chain of custody' },
      { id: 'p5-booking', label: 'Calculated accurate charges, fine & sentence' },
      { id: 'p5-king', label: 'Completed ID/prints/DNA & medical check properly' },
    ],
  },
  {
    phase: 6,
    code: 'Phase 6',
    title: 'High-Priority Calls, Robberies & Final Solo Eval',
    duration: '60 min',
    objective: 'Observe the trainee handle a full shift independently (FTO stays silent unless critical) before recommending Solo Clearance.',
    howToTrain: [
      'Review the Robbery Response Handbook unit caps (Store/Jewellery/Fleeca/Paleto/Pacific/Gruppe 6/Prison Transport) and Priority Call Sequence (#1 Code 100 down to #31 Brandishing).',
      'Sit in the passenger seat as a "shadow" for 30–45 min: let the trainee choose routes, respond to calls, coordinate backup, arrest, process, and file MDT reports WITHOUT prompting.',
      'Grade objectively using 1–5 ratings. If ready, mark status "Ready for Eval" so FTS/FTH/HR/HC/Admin can review and approve "Cleared for Solo".',
    ],
    questionsToAsk: [
      { ask: 'Which call takes higher priority: 10-13A or 10-90 P (Paleto)?', expected: '10-13A (Officer Down Emergency) — Priority #4 vs Paleto #8.' },
      { ask: 'What are the max units/employees for a Fleeca or Jewelry robbery?', expected: '4 Units (vehicles), 10 Employees (incl. ride-alongs); Heli/Bike either; No Interceptor.' },
      { ask: 'Before you clear a scene and leave, what radio call do you make?', expected: 'Code 4 (all clear) and status update (10-8 back in service).' },
    ],
    mistakesToWatch: [
      'FTOs accidentally coaching during the final shadow eval instead of grading true independence.',
      'Clearing a trainee who still struggles with MDT reports or Miranda rights.',
    ],
    passCriteria: 'Completes full mock shift independently with zero critical safety/legal errors and receives FTS/FTH Solo Clearance approval.',
    checklist: [
      { id: 'p6-priority', label: 'Knows Priority Call Sequence & unit limits' },
      { id: 'p6-robbery', label: 'Demonstrated robbery scene setup & comms' },
      { id: 'p6-solo', label: 'Completed independent silent-FTO ride-along' },
      { id: 'p6-signoff', label: 'FTS/FTH final review & Solo Clearance sign-off' },
    ],
  },
];

export const ALL_CHECKLIST_ITEM_IDS = TRAINING_PHASES.flatMap((p) => p.checklist.map((c) => c.id));
