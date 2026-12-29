export type PriorityTier = 'all' | 'critical' | 'high' | 'medium' | 'low';

export interface PriorityCallEntry {
  rank: number;
  code: string;
  description: string;
  tier: Exclude<PriorityTier, 'all'>;
}

export const PRIORITY_TIER_META: Record<
  PriorityTier,
  { label: string; color: string; bgClass: string; borderClass: string }
> = {
  all: {
    label: 'All Calls',
    color: '#10b981',
    bgClass: 'bg-emerald-500/15',
    borderClass: 'border-emerald-500/40',
  },
  critical: {
    label: 'Critical',
    color: '#ef4444',
    bgClass: 'bg-red-600/20',
    borderClass: 'border-red-500/45',
  },
  high: {
    label: 'High',
    color: '#eab308',
    bgClass: 'bg-amber-500/20',
    borderClass: 'border-amber-500/40',
  },
  medium: {
    label: 'Medium',
    color: '#22c55e',
    bgClass: 'bg-green-600/20',
    borderClass: 'border-green-500/40',
  },
  low: {
    label: 'Standard',
    color: '#3b82f6',
    bgClass: 'bg-blue-600/20',
    borderClass: 'border-blue-500/40',
  },
};

export const PRIORITY_SEQUENCE: PriorityCallEntry[] = [
  // ── Critical (Red) — Highest Priority ──
  { rank: 1, code: 'CODE 100', description: 'All Units Respond (H.C. Call)', tier: 'critical' },
  { rank: 2, code: 'CODE 99', description: 'All Units Respond (Supervisor +)', tier: 'critical' },
  { rank: 3, code: '10-14A', description: 'Medic down Emergency', tier: 'critical' },
  { rank: 4, code: '10-13A', description: 'Officer down Emergency', tier: 'critical' },

  // ── High (Gold / Amber) ──
  { rank: 5, code: '10-72 Officer / EMS', description: 'Kidnapping of Officer / EMS (On Duty)', tier: 'high' },
  { rank: 6, code: '10-78', description: 'Need Additional Unit - Urgent', tier: 'high' },
  { rank: 7, code: '10-13B', description: 'Officer down Non-Emergency', tier: 'high' },
  { rank: 8, code: '10-90 P', description: 'Paleto Bank Robbery', tier: 'high' },
  { rank: 9, code: '10-81 (X)', description: 'Vehicle Theft Class - X', tier: 'high' },
  { rank: 10, code: '10-90 T', description: 'Bank Truck', tier: 'high' },
  { rank: 11, code: '10-90 V', description: 'Vangelico Shop Robbery', tier: 'high' },
  { rank: 12, code: '10-90 B', description: 'Fleeca Bank Robbery', tier: 'high' },
  { rank: 13, code: '10-81 (S)', description: 'Vehicle Theft Class - S', tier: 'high' },
  { rank: 14, code: '10-90 A', description: 'Art Gallery', tier: 'high' },
  { rank: 15, code: '10-81 (A)', description: 'Vehicle Theft Class - A', tier: 'high' },
  { rank: 16, code: '10-82', description: 'Loud Blast (Safe House)', tier: 'high' },
  { rank: 17, code: '10-90', description: '24/7 Store Robbery', tier: 'high' },
  { rank: 18, code: '10-72', description: 'Hostage Situation', tier: 'high' },

  // ── Medium (Green) ──
  { rank: 19, code: '10-90 C', description: 'Container Robbery', tier: 'medium' },
  { rank: 20, code: '10-32', description: 'ATM Robbery', tier: 'medium' },
  { rank: 21, code: '10-81 (B)', description: 'Vehicle Theft Class - B', tier: 'medium' },
  { rank: 22, code: '10-49C', description: 'Suspicious Network activity', tier: 'medium' },
  { rank: 23, code: '10-81 (C)', description: 'Vehicle Theft Class - C', tier: 'medium' },
  { rank: 24, code: '10-80', description: 'Street Race', tier: 'medium' },

  // ── Standard (Blue) — Lowest Priority ──
  { rank: 25, code: '10-33', description: 'Breaking and Entering', tier: 'low' },
  { rank: 26, code: '10-77', description: 'Need Additional Unit - Not Urgent', tier: 'low' },
  { rank: 27, code: '10-60', description: 'Shots Fired', tier: 'low' },
  { rank: 28, code: '10-25', description: 'Report to / Meet in Person', tier: 'low' },
  { rank: 29, code: '10-81 (D)', description: 'Vehicle Theft Class - D', tier: 'low' },
  { rank: 30, code: '10-15', description: 'Disturbance / Suspicious Activity', tier: 'low' },
  { rank: 31, code: '10-44', description: 'Brandishing', tier: 'low' },
];
