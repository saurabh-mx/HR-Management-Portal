export type DocTopic =
  | 'sop'
  | 'pursuit_codes'
  | 'response_codes'
  | 'case_law'
  | 'amendments'
  | 'robbery_handbook'
  | 'engagement_rules'
  | 'state_impound'
  | 'ten_codes'
  | 'priority_sequence'
  | 'radio_calls'
  | 'short_forms';

export interface KnowledgeDoc {
  id: string;
  topic: DocTopic;
  title: string;
  keywords: string;
  content: string;
  link: string;
}

export const DEPARTMENT_DOCS: KnowledgeDoc[] = [
  // ── SOP & Protocols ──
  {
    id: 'sop-miranda',
    topic: 'sop',
    title: 'Miranda Rights (When to Read)',
    keywords: 'miranda rights silent attorney court leo interrogation custodial spontaneous',
    link: '/documents',
    content: [
      'Exact Warning:',
      '"You have the right to remain silent, anything you do or say will be used against you in the court of law. You have the right to an attorney. If you cannot afford one, one will be provided to you. Do you understand these rights? With these rights in mind, do you wish to speak to me or any other LEO?"',
      'When to Read: Must be read prior to any custodial interrogation. Spontaneous utterances do not require a Miranda warning.',
    ].join('\n'),
  },
  {
    id: 'sop-vehicle-chase',
    topic: 'sop',
    title: 'Vehicle Chase Protocol',
    keywords: 'pursuit chase primary secondary parallel pass pit pitting safe distance',
    link: '/documents',
    content: [
      '1. Primary unit maintains visual and calls out locations/directions.',
      '2. Secondary unit focuses on radio comms and coordination.',
      '3. No parallel units unless authorized by supervisor.',
      '4. Do not pass the primary unit unless requested.',
      '5. Maintain safe following distance to avoid collisions if suspect brakes suddenly.',
      '6. Pitting authorized only when safe and within SOP guidelines.',
    ].join('\n'),
  },
  {
    id: 'sop-use-of-force',
    topic: 'sop',
    title: 'Use of Force: Escalation Pyramid',
    keywords: 'use of force escalation pyramid de-escalation officer presence verbal soft hard empty hand taser baton beanbag less lethal deadly firearms',
    link: '/documents',
    content: [
      'De-escalation Priority: Officers must attempt to de-escalate situations whenever feasible before resorting to higher levels of force.',
      '1. Officer Presence — No force used. Considered the best way to resolve a situation.',
      '2. Verbal Commands — Clear and direct orders. Used to persuade or instruct subjects.',
      '3. Soft Empty Hand Control — Escorts, holds, pressure points. Used for passive resistance.',
      '4. Hard Empty Hand Control — Strikes, takedowns. Used for active resistance.',
      '5. Less-Lethal Weapons — Taser, baton, beanbag. Used for assaultive behavior.',
      '6. Deadly Force — Firearms. Used only when there is an imminent threat of death or serious injury.',
    ].join('\n'),
  },
  {
    id: 'sop-criminal-response-table',
    topic: 'sop',
    title: 'Criminal Activity Response Table',
    keywords: 'units employees helicopter bike interceptor pacific paleto gruppe 6 jewelry fleeca drug run prison transport shootout 10-13a',
    link: '/documents',
    content: [
      '10-13A (Clean-up): Units Unlimited | Employees Unlimited | Helicopter N/A | Bike N/A | Interceptor N/A',
      'Pacific Std / Paleto: Units 5 | Employees 10 | Helicopter Yes | Bike Yes | Interceptor Yes',
      'Gruppe 6: Units 4 | Employees 10 | Helicopter Yes | Bike Yes | Interceptor Yes',
      'Jewelry / Fleeca: Units 4 | Employees 10 | Helicopter Yes (Either) | Bike Yes (Either) | Interceptor No',
      'Drug Run: Units 4 | Employees 10 | Helicopter Yes | Bike Yes | Interceptor No',
      'Prison Transport: Units 7 | Employees 15 | Helicopter Yes | Bike No | Interceptor Yes',
      'Shootout vs Officers: Units 10 max | Employees 10 | Helicopter Yes | Bike N/A | Interceptor N/A',
      'Note: Employees = total personnel including ride-alongs. Units are counted as vehicles, not individual officers.',
    ].join('\n'),
  },
  {
    id: 'sop-general-equipment',
    topic: 'sop',
    title: 'General Guidelines & Mandatory Equipment',
    keywords: 'general rules legal representation medical drug testing double up units glock taser radio transponder mandatory equipment',
    link: '/documents',
    content: [
      'General Rules:',
      '- Always ask suspects if they require legal representation and medical treatment.',
      '- Officers are subject to random drug testing; no being under the influence on duty.',
      '- Units are counted as a vehicle, not individual officers.',
      '- Double ups are highly recommended but NOT mandatory.',
      '- Follow the Escalation of Force Pyramid at all times.',
      'Mandatory Equipment: Glock, Taser, Radio, Transponder.',
    ].join('\n'),
  },
  {
    id: 'sop-boosting',
    topic: 'sop',
    title: 'Boosting SOP (Vehicle Theft Response)',
    keywords: 'boost boosting vehicle swap class x s a b c d tracker active 20 30 45 code amber air-1 stx vigero schlagen revolter kamoda stainer hakuchou',
    link: '/documents',
    content: [
      'Vehicle Swap Rules:',
      '- Vehicle swaps only allowed on C & D class boosts if original car is already in police custody.',
      '- B-Class and above: NO swaps allowed. Code Amber (1 rear tire pop) initiated immediately.',
      'Chase Timing (Active Tracker):',
      '- Tracker active 20 min: Reduce fair pursuit time by 15 min.',
      '- Tracker active 30 min: Reduce fair pursuit time by 20 min.',
      '- Tracker active 45 min: Chase ends.',
      'Deployment by Vehicle Class:',
      '- X-Class: Vigero, Schlagen GT, Revolter/STX, Hakuchou, AIR-1, 1x STX Standby',
      '- S-Class: 2x Revolter, 1x STX, AIR-1, 1x STX Standby',
      '- A-Class: STX, Kamoda, Stainer, AIR-1, 1x STX Standby',
    ].join('\n'),
  },
  {
    id: 'sop-racing-code-amber',
    topic: 'sop',
    title: 'Racing SOP & Code Amber (Tire Pop Rules)',
    keywords: 'racing race code amber tire pop rear tire foot swap 30 40 minutes ride along',
    link: '/documents',
    content: [
      'Racing Response Rules:',
      '- Maximum 10 units responding. Target ONLY one vehicle at a time.',
      '- Unit Composition: 1x AIR-1, 1x STX, 1x Kamoda, 1x Stainer, 1x STX Standby.',
      '- Maintain fair chase for 30 minutes before pitting.',
      '- Vehicle swaps: allowed once within 30 minutes.',
      '- Tire pop permitted after 40 minutes AND a vehicle swap has occurred.',
      'Code Amber — Tire Pop Rules:',
      '- Only allowed to pop ONE rear tire, regardless of the situation.',
      '- Must be done on foot — step out of vehicle before popping.',
      '- Exception: In-vehicle pop allowed if suspect is repeatedly ramming or causing head-on collisions.',
      'Ride-Along Update: Avoid chasing solo; have at least one Ride-Along when pursuing a vehicle with more than 2 occupants.',
    ].join('\n'),
  },

  // ── State Impound SOP ──
  {
    id: 'sop-state-impound',
    topic: 'state_impound',
    title: 'State Impound SOP & Time/Fine Table',
    keywords: 'state impound seize crime stolen exception tow yard clerk mdt 1st 2nd 3rd 4th 5th 6th offense fine 1080 5000 12500 25000 37500 50000 62500',
    link: '/documents',
    content: [
      'What: A State Impound means a registered vehicle is seized by the state for being involved in one or more crimes.',
      'Who can perform: Any fully trained Officer/Deputy+. Cadets are authorized ONLY when supervised by a trained member.',
      'When: For vehicles continuously used in crimes if provable. ONLY exception: the vehicle was reported stolen at a police station BEFORE the crime happened (NOT during or after) by the owner.',
      'Procedure: (1) Search vehicle on MDT for priors. (2) Create report with report tag. (3) Add full detail and attach car. (4) Click State Impound. (5) Tow vehicle to impound lot and speak to the clerk.',
      'Critical Note: Police impounding on scene is NOT the same as a State Impound! You must complete it through the tow yard clerk or the owner keeps possession. Also add/update MDT photo and include a note with badge, date, duration, fine, reason, and report number.',
      'Escalation Table:',
      '- 1st Offense: 1080 Minutes (18 hours) | $5,000',
      '- 2nd Offense: 2160 Minutes (1 Day 12 Hours) | $12,500',
      '- 3rd Offense: 4320 Minutes (3 Days) | $25,000',
      '- 4th Offense: 10080 Minutes (7 Days) | $37,500',
      '- 5th Offense: 17640 Minutes (12 Days 6 Hours) | $50,000',
      '- 6th or more: 20160 Minutes (14 Days) | $62,500',
    ].join('\n'),
  },

  // ── Cadet Engagement Rules & Academy ──
  {
    id: 'sop-engagement-rules',
    topic: 'engagement_rules',
    title: 'Engagement Rules of Conduct & Cadet Restrictions',
    keywords: 'engagement rules city limits south side east side paleto bay sandy shores red zone megaphone 10 officers downed bodies cadet restrictions fto arrest shootout negotiate pursue mdt academy pip',
    link: '/documents',
    content: [
      'Authorized (Inside City Limits, excluding South Side & East Side):',
      '- Authorized to engage in gang-related shootouts inside Los Santos city limits (excluding South Side and East Side).',
      '- MUST warn suspects on megaphone multiple times to leave city premises before engaging.',
      '- Do NOT allow suspects to take downed bodies inside city limits.',
      '- Do NOT intervene if officer count is below 10.',
      'Not Authorized (Outside City Limits — Paleto Bay, Sandy Shores, Red-Marked Zones):',
      '- NOT authorized to engage in shootouts outside Los Santos borders.',
      '- Primary objective: collect evidence and protect officer safety. Let suspects take bodies and leave; do NOT pursue outside city borders.',
      'Conditional (Suspects Bringing Shootout Into City Limits):',
      '- Give suspects a chance to escape first, warn multiple times on megaphone, only intervene with 10+ officers, neutralize if they refuse to comply.',
      'Key Cadet Restrictions (CANNOT):',
      '- CANNOT make independent arrests without FTO present.',
      '- CANNOT engage in shootouts without supervisor authorization.',
      '- CANNOT negotiate with suspects without designated negotiator.',
      '- CANNOT pursue outside city limits without command approval.',
      'Mandatory Cadet Requirements (MUST):',
      '- MUST file MDT reports for every incident they attend.',
      '- MUST wear full academy uniform during all training sessions.',
      '- MUST address all superior officers by their rank.',
      '- MUST always follow the chain of command.',
      'Academy Standard: Failure to meet academy standards results in a Performance Improvement Plan (PIP) or dismissal.',
    ].join('\n'),
  },

  // ── Robbery Handbook ──
  {
    id: 'robbery-tiers',
    topic: 'robbery_handbook',
    title: 'SASP Robbery Response Handbook (Tiers 1–5)',
    keywords: 'robbery handbook tier 1 2 3 4 5 house breaking entering catalytic graveyard 24/7 ltd store atm humane labs fleeca vangelico jewelry blaine county savings paleto gruppe 6 pacific standard srt negotiator helicopter charges',
    link: '/documents',
    content: [
      'TIER 1:',
      '- House Robbery (B&E): Min 2 units | Max 4 civs | Negotiator No | Heli No | Charges: Burglary, Grand Theft, PC 2012, Reckless Evading.',
      '- Cutting Catalytic Converters: Min 1 unit | Max 2 civs | Negotiator No | Heli No | Charges: Vehicle Tampering, Reckless Evading.',
      '- Robbing Graveyards: Min 1 unit | Max 2 civs | Negotiator No | Heli No | Charges: Vandalism of burial site (4004B), Reckless Evading.',
      'TIER 2:',
      '- 24/7 / LTD Store / ATM Robberies: Min 2 units | Max 4 civs | Negotiator Optional | Heli No | Charges: 3rd Degree (Agg.) Robbery, Kidnapping, CPW, Reckless Evading.',
      '- Humane Labs: Min 4 units | Max 6 civs | Negotiator Required | Heli Optional | Scene command required.',
      'TIER 3:',
      '- Fleeca Bank: Min 3 units | Max 4 civs | Negotiator Required | Heli Yes | Charges: 2nd Degree (Agg.) Robbery, CPW, Kidnapping, Reckless Evading.',
      '- Vangelico Jewelry Store: Min 3 units | Max 6 civs | Negotiator Required | Heli Yes | No entering without scene command authorization.',
      'TIER 4:',
      '- Blaine County Savings Bank: Min 5 units | Max 6 civs | Negotiator Required | Heli Yes | Roadblocks authorized once fleeing | 1st Degree (Agg.) Robbery.',
      '- Gruppe 6 (Armored Truck): Min 4 units | Max 4 civs | Negotiator Required if stationary | Heli Yes | Armored truck driver treated as hostage.',
      'TIER 5:',
      '- Gruppe 6 Office: Min 5 units | Max 6 civs | Negotiator Required | Heli Yes | High Command notification required.',
      '- Pacific Standard: Min 5 units | Max 6 civs | Negotiator Required | Heli Yes | SRT deployment authorized.',
    ].join('\n'),
  },
  {
    id: 'robbery-universal-protocols',
    topic: 'robbery_handbook',
    title: 'Universal Robbery Protocols',
    keywords: 'universal robbery protocols scene command negotiator deals evidence medical mdt 30 minutes spike strips helicopter ram hostage mask 5002 2012',
    link: '/documents',
    content: [
      '1. Always establish a Scene Command officer before approaching any robbery.',
      '2. Negotiator must be designated before any suspect communication — no freelancing.',
      '3. Perimeter must be secured before entry — maintain positions at all times.',
      '4. Officers are NOT authorized to make deals (e.g., free vehicles, no charges) without supervisor approval.',
      '5. Evidence collector must document all items taken or left by suspects.',
      '6. Medical must be requested at conclusion of every robbery response.',
      '7. Full MDT arrest report must be filed within 30 minutes of incident conclusion.',
      '8. Spike strips must NOT be placed inside active parking lots or near civilian vehicles.',
      '9. Helicopter may only ram/intervene if suspects are on foot — never while suspect is driving.',
      '10. Hostage safety is the FIRST priority — never take a shot that risks a hostage.',
      '11. If suspects wear a mask, Unauthorized Face Covering (5002) is applicable.',
      '12. If items used in commission of a crime are found, PC 2012 applies to all.',
    ].join('\n'),
  },

  // ── DOJ Case Laws (All 16) ──
  {
    id: 'case-laws-all',
    topic: 'case_law',
    title: 'DOJ Case Laws (All 16 Precedents)',
    keywords: 'case law doj miranda arizona pennsylvania mimms maryland wilson brendlin california tennessee garner chimel terry ohio minnesota dickerson illinois wardlow graham connor florida jl maryland king mapp whren horton hibel nevada plain view stop frisk identify deadly force',
    link: '/documents',
    content: [
      '- Miranda v. Arizona (MIRANDA RIGHTS): Statements made by a defendant in custody during interrogation are admissible only if informed of right to remain silent and right to an attorney before interrogation started.',
      '- Pennsylvania v. Mimms (TRAFFIC STOP): On a traffic stop, police can order a driver out at any time and pat them down for weapons.',
      '- Maryland v. Wilson (TRAFFIC STOP): Same as Pennsylvania v. Mimms, but applies to passengers in the vehicle.',
      '- Brendlin v. California (DETENTION): Allows officers to keep passengers in the car; passengers are considered seized and cannot leave without permission once a car is lawfully stopped.',
      '- Tennessee v. Garner (USE OF FORCE): Deadly force may be used to prevent escape of a fleeing suspect only if the officer has a good-faith belief the suspect poses a significant risk of death or injury to officers or others.',
      '- Chimel v. California (SEARCH & SEIZURE): Search incident to arrest — warrantless search of arrested person and immediate area in their control (e.g. cab of car, couch).',
      '- Terry v. Ohio (STOP & FRISK): Pat-down (NOT a full search) on a person reasonably believed to have committed, be committing, or be about to commit a crime and who may be armed and dangerous.',
      '- Minnesota v. Dickerson (SEARCH & SEIZURE): During a weapons pat-down, if other contraband is felt with sufficient reasonable suspicion (e.g. heavy drug area), warrantless seizure is permitted.',
      '- Illinois v. Wardlow (REASONABLE SUSPICION): Unprovoked flight or evasive behavior from an identifiable police officer in a high-crime area establishes reasonable suspicion for a Terry stop.',
      '- Graham v. Connor (USE OF FORCE): Objective Reasonableness — judge force from the officer\'s perspective on scene given what was in front of them.',
      '- Florida v. J.L. (SEARCH & SEIZURE): CANNOT search someone solely based on an anonymous tip.',
      '- Maryland v. King (EVIDENCE): DNA swabs, fingerprints, and photographs can be taken without a warrant.',
      '- Mapp v. Ohio (EVIDENCE): Illegally obtained evidence (e.g. unlawful search) CANNOT be used in court (Fruits of the Poisonous Tree).',
      '- Whren v. U.S. (TRAFFIC STOP): Any traffic violation committed by a driver is a legitimate legal basis for a traffic stop.',
      '- Horton v. California (PLAIN VIEW): Fourth Amendment does not prohibit warrantless seizure of evidence in plain view.',
      '- Hibel v. Nevada (STOP & IDENTIFY): Stop and identify does NOT violate the 5th Amendment; Terry stops do NOT violate the 4th Amendment.',
    ].join('\n'),
  },

  // ── Constitutional Amendments (Bill of Rights 1–10) ──
  {
    id: 'amendments-all',
    topic: 'amendments',
    title: 'Constitutional Amendments (Bill of Rights 1st–10th)',
    keywords: 'amendments constitution bill of rights 1st 2nd 3rd 4th 5th 6th 7th 8th 9th 10th religion speech arms warrant search seizure self incrimination due process attorney trial punishment cruel unusual',
    link: '/documents',
    content: [
      'The Bill of Rights comprises the first ten amendments to the State of Los Santos Constitution:',
      '- 1st Amendment (No Religious Discrimination): Protects freedom of religion, speech, press, peaceful assembly, and petitioning the government.',
      '- 2nd Amendment (Right to Bear Arms with Paperwork): Protects the right to keep and carry weapons with proper paperwork.',
      '- 3rd Amendment (No Warrant, No Entry): Restricts quartering soldiers; without a warrant, LEO cannot enter private property.',
      '- 4th Amendment (No Warrant, No Search & Seizure): Prohibits unreasonable searches and seizures; basis for warrants, stop-and-frisk, inspections, and surveillance.',
      '- 5th Amendment (No Incrimination Without Evidence): Protects against self-incrimination, double jeopardy, and guarantees due process.',
      '- 6th Amendment (Right to Attorney): Guarantees public trial without unnecessary delay, right to legal counsel, and right to know charges and accusers.',
      '- 7th Amendment (Right to Trial by a Judge): Provides right to trial by jury/judge in certain civil cases.',
      '- 8th Amendment (No Cruel or Unusual Punishments): Prohibits cruel/unusual punishments and excessive fines.',
      '- 9th Amendment (Protects Unlisted Rights): Protects unenumerated rights not explicitly listed in the Constitution.',
      '- 10th Amendment (Federal Powers Limited to Constitution): Federal government holds only powers delegated by the Constitution.',
    ].join('\n'),
  },

  // ── 10-Codes, Response Codes & Signals ──
  {
    id: 'ten-codes-reference',
    topic: 'ten_codes',
    title: 'Official 10-Codes, Response Codes & Signals',
    keywords: '10-codes ten codes code 0 1 2 3 4 5 6 7 8 10 99 100 signal 100 arson grey blue red adam purple 10-13a 10-14a 10-20 10-32 10-33 10-38 10-41 10-42 10-72 10-78 10-80 10-81 10-90 10-94 10-98 10-99',
    link: '/cadet-academy/10-codes',
    content: [
      'Most Common 10-Codes:',
      '10-3 Stop Radio Chatter | 10-4 Affirmative | 10-6 Busy, Unless Urgent | 10-7 Out of Service | 10-8 Back in Service | 10-9 Repeat | 10-10 Fight in Progress | 10-11 Routine Traffic Stop | 10-12 Ride Along | 10-13A Officer Down EMERGENCY | 10-14A Medic Down EMERGENCY | 10-20 Location | 10-23 Arrived at the Scene | 10-25 Report in Person | 10-31A Unregulated Fishing | 10-31B Unregulated Hunting | 10-32 ATM Robbery | 10-33 Breaking and Entering | 10-38 Stopping Suspicious Vehicle | 10-41 On Duty | 10-42 Off Duty | 10-44 Brandishing | 10-50 Vehicle Accident | 10-52 EMS Needed / FireTruck | 10-60 Gunshots | 10-72 Hostage Situation | 10-76 Enroute | 10-77 Need Backup (non emergency) | 10-78 Need Backup (EMERGENCY) | 10-80 Pursuit in Progress | 10-90 Robbery in Progress | 10-91 Transport | 10-94 Reckless Driver | 10-95 Suspect in Custody | 10-98 Jail Break | 10-99 Suspicious Handoff',
      'Codes & Signals:',
      'Code 0 Game Crash / Disconnected | Code 1 Routine Call - No Lights or Sirens | Code 2 Use Lights, No Sirens | Code 3 EMERGENCY - Both Lights and Sirens On | Code 4 All Clear | Code 5 Felony Traffic Stop | Code 6 Investigating the Area | Code 7 Standard Traffic Stop (Terry Stop) | Code 8 AFK | Code 10 Transporting Subject(s) | Code 99 Emergency Backup (Exceed Unit Limit) | Code 100 All Units Respond (High Command Call) / Emergency assistance required | Signal 100 Priority Comms Only | Code Arson Deliberate criminal fire/arson | Code Grey Uncooperative/combative subject (hospital/detention/mental health emergency) | Code Blue Medical emergency (unconscious/not breathing, cardiac/respiratory arrest) | Code Red Fire or major emergency / tactical full alert/lockdown | Code Adam Missing or abducted child | Code Purple Hostage or violent armed person (hospital/school, or bomb/VIP threat per protocol).',
      'Other 10-Codes:',
      "10-1 Frequency Change | 10-2 Loud and Clear | 10-5 Relay | 10-13B Officer Down Non-Emergency | 10-14B Medic Down Non-Emergency | 10-15 Disturbance / Suspicious Activity | 10-16 Domestic Problem | 10-19 Return to ___ | 10-22 Disregard | 10-27 Driver's License Info | 10-28 Vehicle Registration Info | 10-29 Warrant Check | 10-30 Wanted Person | 10-34 Riot | 10-37 Investigate suspect vehicle | 10-43 Hospital Lockdown | 10-45 Trespassing | 10-46 Assist motorist | 10-47 Emergency Road Repair | 10-48A Fishing in Unauthorized Area | 10-48B Hunting in Unauthorized Area | 10-49A Suspicious Fishing | 10-49B Suspicious Hunting | 10-49C Suspicious Network Activity | 10-51 Request for Tow | 10-53 Road blocked | 10-54 Livestock on highway | 10-55 Suspected DUI | 10-56 Intoxicated driver | 10-57 Hit & Run (F, PI, PD) | 10-58 Direct traffic | 10-59 Convoy or Escort | 10-61 Fist/Melee Fight | 10-62 Hunting/Fishing with suspicious vehicle | 10-75 In contact with ___ | 10-79 Notify coroner | 10-81 Vehicle Theft | 10-82 Explosion | 10-86 High Risk Prison Transport | 10-89 Bomb threat | 10-93 Blockade | 10-94 Drag Racing | 10-97 Check (test) signal.",
    ].join('\n'),
  },

  // ── Priority Call Sequence ──
  {
    id: 'priority-call-sequence',
    topic: 'priority_sequence',
    title: 'SASP Priority Call Sequence (Highest #1 to Lowest #31)',
    keywords: 'priority call sequence highest lowest order rank code 100 code 99 paleto bank truck vangelico fleeca art gallery safe house 24/7 container atm street race',
    link: '/cadet-academy/priority-sequence',
    content: [
      'CRITICAL (Red): #1 CODE 100 (All Units Respond - H.C. Call) > #2 CODE 99 (All Units Respond - Supervisor+) > #3 10-14A (Medic down Emergency) > #4 10-13A (Officer down Emergency)',
      'HIGH (Gold): #5 10-72 Officer/EMS (Kidnapping on duty) > #6 10-78 (Need Additional Unit - Urgent) > #7 10-13B (Officer down Non-Emergency) > #8 10-90 P (Paleto Bank) > #9 10-81 (X) (Class-X Theft) > #10 10-90 T (Bank Truck) > #11 10-90 V (Vangelico) > #12 10-90 B (Fleeca Bank) > #13 10-81 (S) (Class-S Theft) > #14 10-90 A (Art Gallery) > #15 10-81 (A) (Class-A Theft) > #16 10-82 (Loud Blast / Safe House) > #17 10-90 (24/7 Store) > #18 10-72 (Hostage Situation)',
      'MEDIUM (Green): #19 10-90 C (Container Robbery) > #20 10-32 (ATM Robbery) > #21 10-81 (B) (Class-B Theft) > #22 10-49C (Suspicious Network activity) > #23 10-81 (C) (Class-C Theft) > #24 10-80 (Street Race)',
      'STANDARD (Blue): #25 10-33 (Breaking & Entering) > #26 10-77 (Need Additional Unit - Not Urgent) > #27 10-60 (Shots Fired) > #28 10-25 (Report to / Meet in Person) > #29 10-81 (D) (Class-D Theft) > #30 10-15 (Disturbance / Suspicious Activity) > #31 10-44 (Brandishing)',
    ].join('\n'),
  },

  // ── Radio Call Formats ──
  {
    id: 'radio-call-formats',
    topic: 'radio_calls',
    title: 'Standard SASP Radio Call Formats',
    keywords: 'radio call format callout template callsign code-1 10-11 10-13 10-14 10-16 10-19 10-23 10-25 10-32 10-72 10-38 10-80 10-90 10-91 10-98 10-41 10-42',
    link: '/cadet-academy/radio-calls',
    content: [
      'Patrol & Basic: Code-1 "[CallSign] Performing a Code-1 in a [Unit Used]" | 10-11 "[CallSign] Performing a 10-11 on a [Vehicle Color, Make] at [Location] with [Occupants of Vehicle] [Additional Req / No Additionals Req]"',
      'Emergency Responses: 10-13 "[CallSign] Responding to the latest 10-13 with a Code 2 / Code 3" | 10-14 "[CallSign] Responding to the 10-14 with a Code 3" | 10-16 Solo "[CallSign] 10-76 to the 10-16", With Unit "[CallSign] 10-76 to the 10-16 with [1/2/3] [10-47 / 10-15 / 10-14]" | 10-19 Solo "[CallSign] 10-76 to the 10-19", With Unit "[CallSign] 10-76 to the 10-19 with [1/2/3] [10-15] with a Code 2 / Code 3" | 10-23 "[CallSign] 10-23 to the latest [Call You Responded To]" | 10-25 "[CallSign] to [CallSign of Other Unit], please 10-25 to the [Location]"',
      'Backup & Threat: 10-32 "[CallSign] There is a [1/2/3/4/5/6] 10-32 at my twenty, requesting 10-77 / 10-78" | 10-72 "[CallSign] There is a 10-72 at my 10-20, requesting 10-77 / 10-78"',
      'Pursuits & Felonies: 10-38 "[CallSign] Responding to the latest 10-38 with a Code 2 / Code 3" | 10-80 Responding "[CallSign] Responding to the latest 10-80 in a [Unit Used]", On Scene "[CallSign] Joining the 10-80 as the Secondary / Tertiary / Backup Unit"',
      'Special Incidents: 10-90 "[CallSign] Responding to the latest 10-90[A/B/C/D] with a Code 3 in a [Unit Used]" | 10-91 "[CallSign] Requesting a 10-91 at my 10-20" | 10-98 "[CallSign] Responding to the 10-98 with a Code 2 / Code 3"',
      'Duty Status: 10-41 "[CallSign] Going 10-41" | 10-42 "[CallSign] Going 10-42"',
    ].join('\n'),
  },

  // ── Short Forms & Abbreviations ──
  {
    id: 'short-forms-reference',
    topic: 'short_forms',
    title: 'Official SASP Short Forms & Abbreviations',
    keywords: 'short form abbreviation full form sasp lspd bcso sapr doc doj dao dmv ems leo mrpd ftd fto pau asd heat swat cid meu k9 sbi sop loa soi pip hr hc cmd sup po stu mdt pc bolo gsr dna hut eta vin gta b&e',
    link: '/cadet-academy/short-forms',
    content: [
      "Departments: SASP (San Andreas State Police), LSPD (Los Santos Police Department), BCSO (Blaine County Sheriff's Office), SAPR (San Andreas Park Rangers), DOC (Department of Corrections), DOJ (Department of Justice), DAO (District Attorney's Office), DMV (Department of Motor Vehicles), EMS (Emergency Medical Services), LEO (Law Enforcement Officer), MRPD (Mission Row Police Department).",
      'Divisions & Certs: FTD (Field Training Division), FTO (Field Training Officer), PAU (Police Academy Unit), ASD (Air Support Division), HEAT (High-Speed Pursuit / Interceptor Unit), SWAT (Special Weapons And Tactics), CID (Criminal Investigation Division), MEU (Marine Enforcement Unit), K9 (Canine Unit), SBI (State Bureau of Investigation).',
      'Academy & HR: SOP (Standard Operating Procedure), LOA (Leave of Absence), SOI (Statement of Interest), PIP (Performance Improvement Plan), HR (Human Resources), HC (High Command), CMD (Command), SUP (Supervisor), PO (Patrol Officer), STU (Student / Cadet).',
      'Field, Legal & MDT: MDT (Mobile Data Terminal), PC (Penal Code), BOLO (Be On the Lookout), GSR (Gunshot Residue), DNA (Deoxyribonucleic Acid), HUT (Hold Until Trial), ETA (Estimated Time of Arrival), VIN (Vehicle Identification Number), GTA (Grand Theft Auto), B&E (Breaking and Entering).',
    ].join('\n'),
  },
];

export function searchDepartmentKnowledge(
  topic: DocTopic | 'all',
  query?: string
): KnowledgeDoc[] {
  const pool =
    topic === 'all' ? DEPARTMENT_DOCS : DEPARTMENT_DOCS.filter((doc) => doc.topic === topic);

  const rawQuery = (query || '').trim().toLowerCase();
  if (!rawQuery) {
    return pool;
  }

  const tokens = rawQuery
    .split(/[^a-z0-9-]+/)
    .filter((token) => token.length >= 2);

  if (tokens.length === 0) {
    return pool;
  }

  const scored = pool
    .map((doc) => {
      const hayTitle = doc.title.toLowerCase();
      const hayKeywords = doc.keywords.toLowerCase();
      const hayContent = doc.content.toLowerCase();
      let score = 0;

      if (hayTitle.includes(rawQuery)) score += 12;
      if (hayContent.includes(rawQuery)) score += 6;

      for (const token of tokens) {
        if (hayTitle.includes(token)) score += 5;
        if (hayKeywords.includes(token)) score += 3;
        if (hayContent.includes(token)) score += 1;
      }

      return { doc, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return [];
  }

  // Keep results strictly focused so the assistant does not mix unrelated sections
  const topScore = scored[0].score;
  const focused = scored.filter((entry) => entry.score >= topScore * 0.65).slice(0, 2);
  return focused.map((entry) => entry.doc);
}
