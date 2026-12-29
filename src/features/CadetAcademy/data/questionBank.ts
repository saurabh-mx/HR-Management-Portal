import type { AcademyCategory, AcademyQuestion, PenalCodeRow, StudyFlashcard } from '../types';

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ─── Flashcards (Grounded verbatim in SASP documentsData.tsx & StateImpoundSOPComponent.tsx) ───

export const STATIC_FLASHCARDS: StudyFlashcard[] = [
  // ── Case Law (All 16) ──
  {
    id: 'cl-fc-1',
    category: 'case_law',
    badge: 'MIRANDA RIGHTS',
    front: 'Miranda v. Arizona',
    back: 'Statements made by a defendant in custody during interrogation are admissible only if law enforcement informed them of the right to remain silent and right to an attorney before interrogation began.',
    hint: 'Must be read prior to custodial interrogation.',
  },
  {
    id: 'cl-fc-2',
    category: 'case_law',
    badge: 'TRAFFIC STOP',
    front: 'Pennsylvania v. Mimms',
    back: 'On a lawful traffic stop, police can order the driver out of the vehicle at any time and pat them down for weapons.',
    hint: 'Applies specifically to the driver.',
  },
  {
    id: 'cl-fc-3',
    category: 'case_law',
    badge: 'TRAFFIC STOP',
    front: 'Maryland v. Wilson',
    back: 'Extends Pennsylvania v. Mimms to passengers: on a lawful traffic stop, officers may order passengers out of the vehicle.',
    hint: 'Remember: Mimms = driver, Wilson = passengers.',
  },
  {
    id: 'cl-fc-4',
    category: 'case_law',
    badge: 'DETENTION',
    front: 'Brendlin v. California',
    back: 'Allows officers to keep passengers in the vehicle during a traffic stop. Passengers are considered seized and cannot leave without permission.',
  },
  {
    id: 'cl-fc-5',
    category: 'case_law',
    badge: 'USE OF FORCE',
    front: 'Tennessee v. Garner',
    back: 'An officer may use deadly force to prevent a fleeing suspect from escaping only if the officer has a good-faith belief the suspect poses a significant risk of death or serious injury to an officer or others.',
  },
  {
    id: 'cl-fc-6',
    category: 'case_law',
    badge: 'SEARCH & SEIZURE',
    front: 'Chimel v. California',
    back: 'Search incident to arrest: after an arrest, officers may perform a warrantless search of the person and the immediate area within their control (e.g., cab of car or couch).',
  },
  {
    id: 'cl-fc-7',
    category: 'case_law',
    badge: 'STOP & FRISK',
    front: 'Terry v. Ohio',
    back: 'Officers may conduct a pat-down (NOT a full search) on someone they reasonably believe committed, is committing, or is about to commit a crime and may be armed and dangerous.',
  },
  {
    id: 'cl-fc-8',
    category: 'case_law',
    badge: 'SEARCH & SEIZURE',
    front: 'Minnesota v. Dickerson',
    back: 'During a lawful weapons pat-down, if an officer feels other contraband and has sufficient reasonable suspicion, they may seize those items without a warrant (Plain Feel).',
  },
  {
    id: 'cl-fc-9',
    category: 'case_law',
    badge: 'REASONABLE SUSPICION',
    front: 'Illinois v. Wardlow',
    back: 'Unprovoked flight or evasive behavior from an identifiable police officer in a high-crime area establishes enough reasonable suspicion for a Terry stop.',
  },
  {
    id: 'cl-fc-10',
    category: 'case_law',
    badge: 'USE OF FORCE',
    front: 'Graham v. Connor',
    back: 'Objective Reasonableness: use of force must be judged from the perspective of a reasonable officer on scene based on the facts in front of them at the time.',
  },
  {
    id: 'cl-fc-11',
    category: 'case_law',
    badge: 'SEARCH & SEIZURE',
    front: 'Florida v. J.L.',
    back: 'Officers CANNOT search someone solely based on an anonymous tip without independent corroboration.',
  },
  {
    id: 'cl-fc-12',
    category: 'case_law',
    badge: 'EVIDENCE',
    front: 'Maryland v. King',
    back: 'DNA swabs, fingerprints, and booking photographs may be collected from an arrestee without a warrant.',
  },
  {
    id: 'cl-fc-13',
    category: 'case_law',
    badge: 'EVIDENCE',
    front: 'Mapp v. Ohio',
    back: 'Illegally obtained evidence (such as from an unlawful search) CANNOT be used in court — "Fruits of the Poisonous Tree".',
  },
  {
    id: 'cl-fc-14',
    category: 'case_law',
    badge: 'TRAFFIC STOP',
    front: 'Whren v. U.S.',
    back: 'Any traffic violation committed by a driver provides a legitimate legal basis for initiating a traffic stop.',
  },
  {
    id: 'cl-fc-15',
    category: 'case_law',
    badge: 'PLAIN VIEW',
    front: 'Horton v. California',
    back: 'The Fourth Amendment does not prohibit the warrantless seizure of evidence that is in plain view.',
  },
  {
    id: 'cl-fc-16',
    category: 'case_law',
    badge: 'STOP & IDENTIFY',
    front: 'Hibel v. Nevada',
    back: 'Stop-and-identify laws do NOT violate the Fifth Amendment right against self-incrimination, and Terry stops do not violate the Fourth Amendment.',
  },

  // ── Amendments (Bill of Rights 1–10) ──
  {
    id: 'am-fc-1',
    category: 'amendments',
    badge: '1ST AMENDMENT',
    front: '1st Amendment',
    back: 'No Religious Discrimination — protects freedom of religion, speech, press, peaceful assembly, and petitioning the government.',
  },
  {
    id: 'am-fc-2',
    category: 'amendments',
    badge: '2ND AMENDMENT',
    front: '2nd Amendment',
    back: 'Right to Bear Arms with Paperwork — protects the right to keep and carry weapons with proper paperwork/licensing.',
  },
  {
    id: 'am-fc-3',
    category: 'amendments',
    badge: '3RD AMENDMENT',
    front: '3rd Amendment',
    back: 'No Warrant, No Entry — restricts quartering soldiers in private homes; without a warrant, LEO cannot enter private property.',
  },
  {
    id: 'am-fc-4',
    category: 'amendments',
    badge: '4TH AMENDMENT',
    front: '4th Amendment',
    back: 'No Warrant, No Search & Seizure — prohibits unreasonable searches and seizures; forms the basis for warrants and stop-and-frisk.',
  },
  {
    id: 'am-fc-5',
    category: 'amendments',
    badge: '5TH AMENDMENT',
    front: '5th Amendment',
    back: 'No Incrimination Without Evidence — protects against self-incrimination, double jeopardy, and guarantees due process.',
  },
  {
    id: 'am-fc-6',
    category: 'amendments',
    badge: '6TH AMENDMENT',
    front: '6th Amendment',
    back: 'Right to Attorney — guarantees a public trial without unnecessary delay, right to legal counsel, and knowing the charges/accusers.',
  },
  {
    id: 'am-fc-7',
    category: 'amendments',
    badge: '7TH AMENDMENT',
    front: '7th Amendment',
    back: 'Right to Trial by a Judge / Jury — protects trial rights in certain civil cases under common law.',
  },
  {
    id: 'am-fc-8',
    category: 'amendments',
    badge: '8TH AMENDMENT',
    front: '8th Amendment',
    back: 'No Cruel or Unusual Punishments — prohibits cruel or unusual punishments and excessive fines.',
  },
  {
    id: 'am-fc-9',
    category: 'amendments',
    badge: '9TH AMENDMENT',
    front: '9th Amendment',
    back: 'Protects Unlisted Rights — confirms citizens retain rights not explicitly listed in the Constitution.',
  },
  {
    id: 'am-fc-10',
    category: 'amendments',
    badge: '10TH AMENDMENT',
    front: '10th Amendment',
    back: 'Federal Powers Limited to Constitution — powers not delegated to the federal government are reserved to the states or people.',
  },

  // ── SOP & Engagement Rules ──
  {
    id: 'sop-fc-1',
    category: 'sop',
    badge: 'ENGAGEMENT',
    front: 'Minimum Officer Count for Gang Shootout Intervention',
    back: 'Do NOT intervene in gang-related shootouts if the officer count is below 10. Officers must also warn suspects on megaphone multiple times first.',
  },
  {
    id: 'sop-fc-2',
    category: 'sop',
    badge: 'ENGAGEMENT',
    front: 'Outside City Limits (Paleto Bay / Sandy Shores / Red Zones)',
    back: 'Officers are NOT authorized to engage in shootouts outside Los Santos borders. Prioritize evidence and officer safety; let suspects take downed bodies and do NOT pursue past city limits.',
  },
  {
    id: 'sop-fc-3',
    category: 'sop',
    badge: 'CADET RESTRICTIONS',
    front: '4 Things Cadets CANNOT Do Independently',
    back: '1) Independent arrests without FTO present. 2) Engage in shootouts without supervisor authorization. 3) Negotiate with suspects without a designated negotiator. 4) Pursue outside city limits without command approval.',
  },
  {
    id: 'sop-fc-4',
    category: 'sop',
    badge: 'CADET DUTIES',
    front: 'Mandatory Cadet Requirements',
    back: 'File MDT reports for every attended incident, wear full academy uniform during training, address superior officers by rank, and always follow the chain of command.',
  },
  {
    id: 'sop-fc-5',
    category: 'sop',
    badge: 'STATE IMPOUND',
    front: 'State Impound Stolen Vehicle Exception',
    back: 'A vehicle CANNOT be state impounded if it was reported stolen at a police station by the owner BEFORE the crime happened (NOT during or after).',
  },
  {
    id: 'sop-fc-6',
    category: 'sop',
    badge: 'STATE IMPOUND',
    front: 'State Impound Authorization & Key Distinction',
    back: 'Any trained Officer/Deputy+ may execute state impounds. Cadets may only assist when supervised. On-scene police impound is NOT the same as a State Impound (must tow to lot and speak to tow yard clerk).',
  },
  {
    id: 'sop-fc-7',
    category: 'sop',
    badge: 'STATE IMPOUND TABLE',
    front: 'State Impound Escalation (1st, 2nd, 3rd, 4th, 5th, 6th+)',
    back: '1st: 18 hrs ($5,000) | 2nd: 1d 12h ($12,500) | 3rd: 3 days ($25,000) | 4th: 7 days ($37,500) | 5th: 12d 6h ($50,000) | 6th+: 14 days ($62,500).',
  },
];

// ─── Multiple Choice Question Bank (Grounded verbatim in SASP docs) ───

export const STATIC_QUESTIONS: AcademyQuestion[] = [
  // ── SOP & Engagement Rules (14 Questions) ──
  {
    id: 'sop-q-1',
    category: 'sop',
    badge: 'Engagement Rules',
    question: 'What is the MINIMUM officer count required before intervening in an authorized gang-related shootout inside city limits?',
    options: ['6 officers', '8 officers', '10 officers', '12 officers'],
    correctIndex: 2,
    explanation: 'SASP Engagement Rules explicitly state: "Do NOT intervene if the officer count is below 10."',
    source: 'Engagement Rules of Conduct',
  },
  {
    id: 'sop-q-2',
    category: 'sop',
    badge: 'Engagement Rules',
    question: 'Which areas inside Los Santos are EXCLUDED from authorized gang-related shootout engagement?',
    options: [
      'Vinewood and Rockford Hills',
      'South Side and East Side',
      'Downtown and Pillbox',
      'Vespucci and Del Perro',
    ],
    correctIndex: 1,
    explanation: 'Officers may engage in gang-related shootouts inside city limits, excluding South Side and East Side.',
    source: 'Engagement Rules of Conduct',
  },
  {
    id: 'sop-q-3',
    category: 'sop',
    badge: 'Engagement Rules',
    question: 'Before engaging suspects in an authorized shootout inside city limits, what MUST officers do?',
    options: [
      'Wait 15 minutes silently',
      'Warn suspects on megaphone multiple times to leave city premises',
      'Immediately open fire to secure the perimeter',
      'Request EMS staging before announcing presence',
    ],
    correctIndex: 1,
    explanation: 'Officers MUST warn suspects on megaphone to leave city premises multiple times before engaging.',
    source: 'Engagement Rules of Conduct',
  },
  {
    id: 'sop-q-4',
    category: 'sop',
    badge: 'Engagement Rules',
    question: 'A shootout erupts in Paleto Bay and suspects attempt to leave with a downed body. What is the correct SASP procedure?',
    options: [
      'Immediately breach and stop them from taking the body',
      'Pursue them across Blaine County until neutralized',
      'Let them take the bodies and leave; prioritize evidence and officer safety',
      'Call a hostage negotiator to block the highway',
    ],
    correctIndex: 2,
    explanation: 'Paleto Bay and Sandy Shores are outside Los Santos borders. Officers are NOT authorized to engage or follow them outside city borders.',
    source: 'Engagement Rules of Conduct',
  },
  {
    id: 'sop-q-5',
    category: 'sop',
    badge: 'Engagement Rules',
    question: 'What do red-marked lines/zones on the official SASP Engagement Map represent?',
    options: [
      'High-value robbery zones requiring SWAT',
      'Areas considered OUTSIDE City Limits',
      'Speed trap enforcement corridors',
      'Safe staging zones for cadets',
    ],
    correctIndex: 1,
    explanation: 'All areas marked with red lines on the map are considered OUTSIDE City Limits.',
    source: 'Engagement Rules of Conduct',
  },
  {
    id: 'sop-q-6',
    category: 'sop',
    badge: 'Cadet Restrictions',
    question: 'When is a Cadet authorized to make an independent arrest?',
    options: [
      'On any misdemeanor traffic stop',
      'During daytime patrol hours only',
      'Never — cadets CANNOT make independent arrests without an FTO present',
      'Whenever dispatch approves via radio',
    ],
    correctIndex: 2,
    explanation: 'Cadets CANNOT make independent arrests without an FTO present.',
    source: 'Engagement Rules & Academy Rules',
  },
  {
    id: 'sop-q-7',
    category: 'sop',
    badge: 'Cadet Restrictions',
    question: 'Which of the following IS mandatory for every SASP Cadet?',
    options: [
      'Leading bank robbery negotiations',
      'Filing MDT reports for every incident they attend',
      'Pursuing suspects outside city limits solo',
      'Authorizing state impounds without supervision',
    ],
    correctIndex: 1,
    explanation: 'Cadets MUST file MDT reports for every incident they attend, wear full academy uniform during training, address superiors by rank, and follow the chain of command.',
    source: 'Key Cadet Restrictions',
  },
  {
    id: 'sop-q-8',
    category: 'sop',
    badge: 'Cadet Restrictions',
    question: 'What happens if a suspect brings a shootout from Sandy Shores INTO city limits?',
    options: [
      'Officers must ignore it completely',
      'Warn on megaphone multiple times and give them a chance to escape; neutralize if non-compliant (10+ officers)',
      'Fire immediately without warning once they cross the border',
      'Wait for a warrant from DOJ first',
    ],
    correctIndex: 1,
    explanation: 'Give suspects a chance to leave first, warn multiple times on megaphone, only intervene with 10+ officers, and neutralize if they refuse to comply.',
    source: 'Engagement Rules of Conduct',
  },
  {
    id: 'sop-q-9',
    category: 'sop',
    badge: 'State Impound SOP',
    question: 'Who is authorized to perform a State Impound?',
    options: [
      'Only High Command',
      'Any fully trained Officer/Deputy+ (Cadets only when supervised by a trained member)',
      'Solo cadets on probation',
      'Only tow yard mechanics',
    ],
    correctIndex: 1,
    explanation: 'Any fully trained SASP member (Officer/Deputy+) can do State Impounds. Cadets require supervision.',
    source: 'State Impound SOP',
  },
  {
    id: 'sop-q-10',
    category: 'sop',
    badge: 'State Impound SOP',
    question: 'When is a vehicle EXEMPT from receiving a State Impound after being used in a crime?',
    options: [
      'When the suspect apologizes on scene',
      'When the owner reports it stolen at a police station BEFORE the crime happens',
      'When the owner reports it stolen AFTER the chase ends',
      'When the vehicle is painted a neutral color',
    ],
    correctIndex: 1,
    explanation: 'The ONLY exception is when the vehicle was reported stolen at a police station BEFORE the crime happens (not during or after).',
    source: 'State Impound SOP',
  },
  {
    id: 'sop-q-11',
    category: 'sop',
    badge: 'State Impound SOP',
    question: 'What is the time and fine for a 1st Offense State Impound?',
    options: [
      '12 hours / $2,500',
      '18 hours (1080 min) / $5,000',
      '1 day 12 hours / $12,500',
      '3 days / $25,000',
    ],
    correctIndex: 1,
    explanation: '1st Offense State Impound = 1080 Minutes (18 hours) and $5,000 fine.',
    source: 'State Impound Time/Fine Table',
  },
  {
    id: 'sop-q-12',
    category: 'sop',
    badge: 'State Impound SOP',
    question: 'What is the time and fine for a 3rd Offense State Impound?',
    options: [
      '1 day 12 hours / $12,500',
      '3 days (4320 min) / $25,000',
      '7 days / $37,500',
      '14 days / $62,500',
    ],
    correctIndex: 1,
    explanation: '3rd Offense State Impound = 4320 Minutes (3 Days) and $25,000 fine.',
    source: 'State Impound Time/Fine Table',
  },
  {
    id: 'sop-q-13',
    category: 'sop',
    badge: 'State Impound SOP',
    question: 'True or False: Clicking "Police Impound" on scene completes a State Impound.',
    options: [
      'True — it automatically transfers to the State Impound lot',
      'False — police impounding on scene is NOT the same; you must tow to the lot and speak to the clerk',
    ],
    correctIndex: 1,
    explanation: 'Police impounding on scene is NOT the same as a State Impound. Without completing it via the tow yard clerk, the owner still keeps possession.',
    source: 'State Impound SOP',
  },
  {
    id: 'sop-q-14',
    category: 'sop',
    badge: 'Academy Rules',
    question: 'What is the consequence for cadets who fail to meet SASP Academy standards?',
    options: [
      'Automatic promotion to Patrol Officer',
      'Performance Improvement Plan (PIP) or dismissal',
      'One week paid leave',
      'No action until Sergeant review',
    ],
    correctIndex: 1,
    explanation: 'Cadets who fail to meet academy standards are subject to Performance Improvement Plans (PIP) or dismissal.',
    source: 'SASP Academy Training',
  },

  // ── Case Law (All 16 DOJ Precedents) ──
  {
    id: 'cl-q-1',
    category: 'case_law',
    badge: 'Miranda Rights',
    question: 'Under Miranda v. Arizona, when must officers advise a suspect of their right to remain silent and right to an attorney?',
    options: [
      'Only after the suspect enters Bolingbrook Prison',
      'Before custodial interrogation so their statements are admissible',
      'Only during traffic infractions',
      'Only after DNA swabs are collected',
    ],
    correctIndex: 1,
    explanation: 'Miranda v. Arizona requires advisement of rights prior to custodial interrogation for statements to be admissible in court.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-2',
    category: 'case_law',
    badge: 'Traffic Stop',
    question: 'Which case allows police on a traffic stop to order the DRIVER out and pat them down for weapons?',
    options: ['Pennsylvania v. Mimms', 'Maryland v. Wilson', 'Whren v. U.S.', 'Maryland v. King'],
    correctIndex: 0,
    explanation: 'Pennsylvania v. Mimms applies to the driver. Maryland v. Wilson extends the same authority to passengers.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-3',
    category: 'case_law',
    badge: 'Traffic Stop',
    question: 'Which case extends Pennsylvania v. Mimms authority to order PASSENGERS out of a stopped vehicle?',
    options: ['Illinois v. Wardlow', 'Maryland v. Wilson', 'Chimel v. California', 'Florida v. J.L.'],
    correctIndex: 1,
    explanation: 'Maryland v. Wilson applies Pennsylvania v. Mimms rules to passengers in the vehicle.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-4',
    category: 'case_law',
    badge: 'Detention',
    question: 'During a lawful traffic stop, a passenger tries to walk away without permission. Which case lets officers keep them seized inside the car?',
    options: ['Brendlin v. California', 'Horton v. California', 'Mapp v. Ohio', 'Terry v. Ohio'],
    correctIndex: 0,
    explanation: 'Brendlin v. California holds that passengers are seized during a lawful traffic stop and cannot leave without permission.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-5',
    category: 'case_law',
    badge: 'Use of Force',
    question: 'Under Tennessee v. Garner, when may an officer use deadly force against a fleeing suspect?',
    options: [
      'Any time a suspect ignores a verbal command',
      'Whenever a suspect flees from a traffic violation',
      'Only with a good-faith belief the suspect poses a significant risk of death or injury to officers or others',
      'Only when fewer than 10 officers are on duty',
    ],
    correctIndex: 2,
    explanation: 'Tennessee v. Garner restricts deadly force against fleeing suspects to situations posing a significant threat of death or serious injury.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-6',
    category: 'case_law',
    badge: 'Search & Seizure',
    question: 'What does Chimel v. California authorize immediately after a lawful arrest?',
    options: [
      'Searching the suspect\'s entire home across town',
      'A warrantless search of the arrested person and the immediate area within their control',
      'Seizing property without probable cause',
      'Searching bystanders on the sidewalk',
    ],
    correctIndex: 1,
    explanation: 'Chimel v. California governs search incident to arrest — person plus immediate area within control (e.g., cab of car).',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-7',
    category: 'case_law',
    badge: 'Stop & Frisk',
    question: 'Under Terry v. Ohio, what kind of check is permitted when an officer has reasonable suspicion a suspect is armed and dangerous?',
    options: [
      'A full pocket-by-pocket intrusive search',
      'A pat-down (frisk) for weapons — NOT a full search',
      'Taking a DNA sample on scene',
      'Forcing entry into the suspect\'s home',
    ],
    correctIndex: 1,
    explanation: 'Terry v. Ohio authorizes a pat-down for weapons, NOT a full evidentiary search.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-8',
    category: 'case_law',
    badge: 'Search & Seizure',
    question: 'During a valid Terry pat-down for weapons, you feel contraband and have reasonable suspicion (e.g., heavy drug area). Which case allows warrantless seizure?',
    options: ['Minnesota v. Dickerson', 'Florida v. J.L.', 'Hibel v. Nevada', 'Graham v. Connor'],
    correctIndex: 0,
    explanation: 'Minnesota v. Dickerson covers seizing contraband felt during a lawful weapons pat-down with reasonable suspicion.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-9',
    category: 'case_law',
    badge: 'Reasonable Suspicion',
    question: 'Unprovoked flight from an identifiable officer in a high-crime area provides reasonable suspicion for a Terry stop under which case?',
    options: ['Whren v. U.S.', 'Illinois v. Wardlow', 'Horton v. California', 'Maryland v. King'],
    correctIndex: 1,
    explanation: 'Illinois v. Wardlow establishes that unprovoked flight in a high-crime area creates reasonable suspicion for a Terry stop.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-10',
    category: 'case_law',
    badge: 'Use of Force',
    question: 'Which case sets the "Objective Reasonableness" standard judging force from the officer\'s perspective on scene?',
    options: ['Graham v. Connor', 'Tennessee v. Garner', 'Miranda v. Arizona', 'Mapp v. Ohio'],
    correctIndex: 0,
    explanation: 'Graham v. Connor evaluates whether the force used was objectively reasonable given what was in front of the officer.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-11',
    category: 'case_law',
    badge: 'Search & Seizure',
    question: 'Dispatch receives an uncorroborated anonymous tip saying a man in red has a gun. Under Florida v. J.L., can you search him solely on that tip?',
    options: ['Yes, anonymous tips equal probable cause', 'No — you CANNOT search someone solely based on an anonymous tip', 'Yes, inside city limits only'],
    correctIndex: 1,
    explanation: 'Florida v. J.L. strictly prohibits searching someone solely on an anonymous tip without corroboration.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-12',
    category: 'case_law',
    badge: 'Evidence',
    question: 'Which case permits taking DNA swabs, fingerprints, and mugshots without a warrant during booking?',
    options: ['Maryland v. King', 'Horton v. California', 'Brendlin v. California', 'Pennsylvania v. Mimms'],
    correctIndex: 0,
    explanation: 'Maryland v. King authorizes warrantless DNA swabs, fingerprints, and photographs.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-13',
    category: 'case_law',
    badge: 'Evidence',
    question: 'Evidence obtained from an unlawful search is inadmissible in court ("Fruits of the Poisonous Tree") under which case?',
    options: ['Hibel v. Nevada', 'Mapp v. Ohio', 'Chimel v. California', 'Whren v. U.S.'],
    correctIndex: 1,
    explanation: 'Mapp v. Ohio bars illegally obtained evidence from being used in court.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-14',
    category: 'case_law',
    badge: 'Traffic Stop',
    question: 'A driver fails to stop at a stop sign. Under which case is ANY traffic violation a legitimate legal basis for a traffic stop?',
    options: ['Whren v. U.S.', 'Tennessee v. Garner', 'Illinois v. Wardlow', 'Florida v. J.L.'],
    correctIndex: 0,
    explanation: 'Whren v. U.S. establishes that any traffic violation justifies initiating a traffic stop.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-15',
    category: 'case_law',
    badge: 'Plain View',
    question: 'Which case holds that the Fourth Amendment does not prohibit warrantless seizure of evidence in plain view?',
    options: ['Horton v. California', 'Maryland v. Wilson', 'Miranda v. Arizona', 'Mapp v. Ohio'],
    correctIndex: 0,
    explanation: 'Horton v. California establishes the Plain View doctrine for warrantless seizure.',
    source: 'DOJ Case Laws',
  },
  {
    id: 'cl-q-16',
    category: 'case_law',
    badge: 'Stop & Identify',
    question: 'Which case confirms that "Stop and Identify" does NOT violate the Fifth Amendment right against self-incrimination?',
    options: ['Hibel v. Nevada', 'Graham v. Connor', 'Minnesota v. Dickerson', 'Brendlin v. California'],
    correctIndex: 0,
    explanation: 'Hibel v. Nevada affirms Stop and Identify does not violate the 5th Amendment, and Terry stops do not violate the 4th.',
    source: 'DOJ Case Laws',
  },

  // ── Constitutional Amendments (1st–10th) ──
  {
    id: 'am-q-1',
    category: 'amendments',
    badge: '1st Amendment',
    question: 'Which Amendment guarantees freedom of religion, speech, press, peaceful assembly, and petitioning the government?',
    options: ['1st Amendment', '2nd Amendment', '6th Amendment', '9th Amendment'],
    correctIndex: 0,
    explanation: 'The 1st Amendment protects expression and religion ("No Religious Discrimination").',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-2',
    category: 'amendments',
    badge: '2nd Amendment',
    question: 'What does the 2nd Amendment protect in San Andreas?',
    options: [
      'Right to an attorney',
      'Right to keep and bear arms with proper paperwork',
      'Protection from double jeopardy',
      'Protection from warrantless searches',
    ],
    correctIndex: 1,
    explanation: 'The 2nd Amendment protects the right to keep and carry weapons with proper paperwork.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-3',
    category: 'amendments',
    badge: '3rd Amendment',
    question: 'In SASP quick reference, what is the rule summarizing the 3rd Amendment?',
    options: [
      'No Warrant, No Search & Seizure',
      'No Warrant, No Entry',
      'Right to Attorney',
      'No Cruel or Unusual Punishments',
    ],
    correctIndex: 1,
    explanation: '3rd Amendment: "No Warrant, No Entry" — restricts entering private homes without a warrant.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-4',
    category: 'amendments',
    badge: '4th Amendment',
    question: 'Which Amendment prohibits unreasonable searches and seizures ("No Warrant, No Search & Seizure")?',
    options: ['3rd Amendment', '4th Amendment', '5th Amendment', '8th Amendment'],
    correctIndex: 1,
    explanation: 'The 4th Amendment governs search warrants, stop-and-frisk, and unreasonable searches/seizures.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-5',
    category: 'amendments',
    badge: '5th Amendment',
    question: 'A suspect refuses to incriminate themselves during questioning. Which Amendment protects them from self-incrimination and double jeopardy?',
    options: ['4th Amendment', '5th Amendment', '6th Amendment', '7th Amendment'],
    correctIndex: 1,
    explanation: 'The 5th Amendment protects against self-incrimination, double jeopardy, and guarantees due process.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-6',
    category: 'amendments',
    badge: '6th Amendment',
    question: 'Which Amendment guarantees a suspect in custody the right to an attorney and a public trial without unnecessary delay?',
    options: ['5th Amendment', '6th Amendment', '7th Amendment', '10th Amendment'],
    correctIndex: 1,
    explanation: 'The 6th Amendment secures the right to counsel, public trial, and knowing charges/evidence.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-7',
    category: 'amendments',
    badge: '7th Amendment',
    question: 'What does the 7th Amendment provide in the SASP Bill of Rights quick reference?',
    options: [
      'Right to bear arms',
      'Right to Trial by a Judge / Jury in civil cases',
      'No religious discrimination',
      'Protects unlisted rights',
    ],
    correctIndex: 1,
    explanation: 'The 7th Amendment protects the right to trial by a judge/jury in civil cases.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-8',
    category: 'amendments',
    badge: '8th Amendment',
    question: 'An officer proposes an outrageous, excessive fine not matching the offense. Which Amendment prohibits cruel or unusual punishment and excessive fines?',
    options: ['6th Amendment', '7th Amendment', '8th Amendment', '9th Amendment'],
    correctIndex: 2,
    explanation: 'The 8th Amendment prohibits cruel and unusual punishments and excessive fines.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-9',
    category: 'amendments',
    badge: '9th Amendment',
    question: 'Which Amendment explicitly protects rights NOT listed in the Constitution?',
    options: ['1st Amendment', '8th Amendment', '9th Amendment', '10th Amendment'],
    correctIndex: 2,
    explanation: 'The 9th Amendment protects unenumerated (unlisted) rights.',
    source: 'Bill of Constitution',
  },
  {
    id: 'am-q-10',
    category: 'amendments',
    badge: '10th Amendment',
    question: 'Which Amendment limits federal powers strictly to those delegated by the Constitution?',
    options: ['7th Amendment', '8th Amendment', '9th Amendment', '10th Amendment'],
    correctIndex: 3,
    explanation: 'The 10th Amendment reserves undelegated powers to the states or the people.',
    source: 'Bill of Constitution',
  },
];

// ─── Dynamic Penal Code Generator (Name ↔ Description ↔ Differences) ───

function cleanTitleHeader(raw?: string | null): string {
  if (!raw) return 'Penal Code';
  return raw
    .replace(/\t+/g, ' ')
    .replace(/CLASSIFICATION,,SENTENCE/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDescription(raw?: string | null): string {
  if (!raw) return '';
  return raw.replace(/\s+/g, ' ').trim();
}

function truncateClean(text: string, maxLen = 190): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice).trim()}...`;
}

function maskOffenseName(description: string, offenseName: string): string {
  const escaped = offenseName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (escaped.length < 4) return description;
  return description.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '________');
}

function shareMeaningfulWord(a: string, b: string): boolean {
  const stopWords = new Set(['of', 'the', 'and', 'with', 'without', 'in', 'to', 'on', 'or', 'for', 'a', 'an', 'by', 'at', 'from', 'offense', 'offenses']);
  const tokensA = a
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w));
  const tokensB = new Set(
    b
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w))
  );
  return tokensA.some((w) => tokensB.has(w));
}

function lowerFirst(text: string): string {
  if (!text) return text;
  if (/^[A-Z]{2,}/.test(text)) return text;
  return text[0].toLowerCase() + text.slice(1);
}

interface NormalizedPenalEntry {
  pc: string;
  offense: string;
  description: string;
  section: string;
  classification: string;
}

function pickRelatedRows(
  target: NormalizedPenalEntry,
  allRows: NormalizedPenalEntry[],
  count: number
): NormalizedPenalEntry[] {
  const others = allRows.filter(
    (r) =>
      r.offense.toLowerCase() !== target.offense.toLowerCase() &&
      r.description.toLowerCase() !== target.description.toLowerCase()
  );

  // 1. Prefer entries in the same section that share a meaningful keyword (e.g. Assault vs Aggravated Assault)
  const sameSectionSimilar = shuffleArray(
    others.filter((r) => r.section === target.section && shareMeaningfulWord(target.offense, r.offense))
  );
  // 2. Then other entries in the same section
  const sameSectionOther = shuffleArray(
    others.filter((r) => r.section === target.section && !shareMeaningfulWord(target.offense, r.offense))
  );
  // 3. Fallback to any other entry with a similar keyword or from the rest of the code
  const crossSection = shuffleArray(others.filter((r) => r.section !== target.section));

  const picked: NormalizedPenalEntry[] = [];
  const seenNames = new Set<string>([target.offense.toLowerCase()]);
  for (const candidate of [...sameSectionSimilar, ...sameSectionOther, ...crossSection]) {
    if (picked.length >= count) break;
    const key = candidate.offense.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    picked.push(candidate);
  }
  return picked;
}

export function generatePenalCodeFlashcards(rows: PenalCodeRow[]): StudyFlashcard[] {
  return rows
    .filter((r) => r.offense?.trim() && cleanDescription(r.description).length > 5)
    .map((r, idx) => {
      const section = cleanTitleHeader(r.title_header);
      const desc = cleanDescription(r.description);
      const clsLine = r.classification?.trim() ? `\n\n(${r.classification.trim()})` : '';
      return {
        id: `pc-fc-${r.pc_number || idx}-${idx}`,
        category: 'penal_code',
        badge: section.length > 30 ? `${section.slice(0, 28)}...` : section,
        front: cleanDescription(r.offense),
        back: `${desc}${clsLine}`,
        hint: section,
      };
    });
}

export function generatePenalCodeQuestions(rows: PenalCodeRow[], maxCount = 20): AcademyQuestion[] {
  const validRows: NormalizedPenalEntry[] = rows
    .map((r) => ({
      pc: (r.pc_number || '').trim(),
      offense: cleanDescription(r.offense),
      description: cleanDescription(r.description),
      section: cleanTitleHeader(r.title_header),
      classification: (r.classification || '').trim(),
    }))
    .filter((r) => r.offense.length > 0 && r.description.length > 10);

  if (validRows.length < 4) return [];

  const generated: AcademyQuestion[] = [];
  const sampled = shuffleArray(validRows).slice(0, Math.min(validRows.length, maxCount * 2));
  const usedKeys = new Set<string>();

  for (let i = 0; i < sampled.length && generated.length < maxCount; i++) {
    const row = sampled[i];
    const related = pickRelatedRows(row, validRows, 3);
    if (related.length < 3) continue;

    const mode = i % 3;
    const shortBadge = row.section.length > 26 ? `${row.section.slice(0, 24)}...` : row.section;

    // Mode 0: Description -> Name (using closely related distractors from the same section)
    if (mode === 0) {
      const key = `desc-${row.offense.toLowerCase()}`;
      if (usedKeys.has(key)) continue;
      usedKeys.add(key);

      const promptDesc = truncateClean(maskOffenseName(row.description, row.offense), 260);
      const options = shuffleArray([row.offense, ...related.map((r) => r.offense)]);
      generated.push({
        id: `pc-q-desc-${i}`,
        category: 'penal_code',
        badge: shortBadge,
        question: `Which offense or legal term matches this description?\n"${promptDesc}"`,
        options,
        correctIndex: options.indexOf(row.offense),
        explanation: `${row.offense}: ${row.description}`,
        source: row.section,
      });
      continue;
    }

    // Mode 1: Name -> Description (using closely related descriptions from the same section)
    if (mode === 1) {
      const key = `name-${row.offense.toLowerCase()}`;
      if (usedKeys.has(key)) continue;
      usedKeys.add(key);

      const correctDesc = truncateClean(maskOffenseName(row.description, row.offense), 185);
      const distractorDescs = related.map((r) =>
        truncateClean(maskOffenseName(r.description, r.offense), 185)
      );
      if (new Set([correctDesc, ...distractorDescs]).size < 4) continue;

      const options = shuffleArray([correctDesc, ...distractorDescs]);
      generated.push({
        id: `pc-q-name-${i}`,
        category: 'penal_code',
        badge: shortBadge,
        question: `Which description accurately defines "${row.offense}"?`,
        options,
        correctIndex: options.indexOf(correctDesc),
        explanation: `"${row.offense}" is defined as: ${row.description}`,
        source: row.section,
      });
      continue;
    }

    // Mode 2: Difference Between Two Related Offenses / Definitions
    const pair = related[0];
    const extraA = related[1];
    const extraB = related[2];
    const pairKey = [row.offense.toLowerCase(), pair.offense.toLowerCase()].sort().join('::');
    if (usedKeys.has(`diff-${pairKey}`)) continue;
    usedKeys.add(`diff-${pairKey}`);

    const descA = truncateClean(lowerFirst(maskOffenseName(row.description, row.offense)), 95);
    const descB = truncateClean(lowerFirst(maskOffenseName(pair.description, pair.offense)), 95);
    const descC = truncateClean(lowerFirst(maskOffenseName(extraA.description, extraA.offense)), 95);
    const descD = truncateClean(lowerFirst(maskOffenseName(extraB.description, extraB.offense)), 95);

    const correctOpt = `${row.offense}: ${descA} | ${pair.offense}: ${descB}`;
    const swappedOpt = `${row.offense}: ${descB} | ${pair.offense}: ${descA}`;
    const decoy1 = `${row.offense}: ${descC} | ${pair.offense}: ${descB}`;
    const decoy2 = `${row.offense}: ${descA} | ${pair.offense}: ${descD}`;

    if (new Set([correctOpt, swappedOpt, decoy1, decoy2]).size < 4) continue;

    const options = shuffleArray([correctOpt, swappedOpt, decoy1, decoy2]);
    generated.push({
      id: `pc-q-diff-${i}`,
      category: 'penal_code',
      badge: 'Difference Check',
      question: `What is the difference between "${row.offense}" and "${pair.offense}"?`,
      options,
      correctIndex: options.indexOf(correctOpt),
      explanation: `${row.offense}: ${row.description} — vs. — ${pair.offense}: ${pair.description}`,
      source: row.section,
    });
  }

  return generated;
}

export function buildQuizSession(
  category: AcademyCategory,
  questionCount: number,
  livePenalCodeRows: PenalCodeRow[]
): AcademyQuestion[] {
  const pcQuestions = generatePenalCodeQuestions(livePenalCodeRows, 25);
  let pool: AcademyQuestion[];

  if (category === 'all') {
    pool = [...STATIC_QUESTIONS, ...pcQuestions];
  } else if (category === 'penal_code') {
    pool = pcQuestions;
  } else {
    pool = STATIC_QUESTIONS.filter((q) => q.category === category);
  }

  const randomized = shuffleArray(pool).slice(0, Math.min(questionCount, pool.length));

  // Shuffle option order on every run while preserving the correctIndex
  return randomized.map((q) => {
    const correctOption = q.options[q.correctIndex];
    const shuffledOptions = shuffleArray(q.options);
    return {
      ...q,
      options: shuffledOptions,
      correctIndex: shuffledOptions.indexOf(correctOption),
    };
  });
}
