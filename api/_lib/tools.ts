import type { SupabaseClient } from '@supabase/supabase-js';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import {
  EMPLOYEE_SAFE_COLUMNS,
  escapeLikePattern,
  listCertifications,
  matchesOfficerRecord,
  quotePostgrestValue,
  type EmployeeRecord,
  type ResolvedCaller,
} from './rbac.js';
import { searchDepartmentKnowledge } from './knowledgeBase.js';

interface StrikeRow {
  id: string;
  name: string;
  reason: string;
  issued_by: string;
  created_at: string;
  action_type?: string | null;
  strike_level?: string | null;
  severity?: string | null;
  status?: string | null;
  revoked_by?: string | null;
  revoked_at?: string | null;
}

interface SubDeptStrikeRow {
  id: string;
  sub_department: string;
  author: string;
  title: string;
  message: string;
  category: string;
  created_at: string;
}

function summarizeStrikes(rows: StrikeRow[]) {
  let activeStrikePoints = 0;
  let warnings = 0;
  let verbalWarnings = 0;
  let revoked = 0;
  let pending = 0;

  for (const row of rows) {
    const status = (row.status || '').toLowerCase();
    if (status === 'revoked') {
      revoked += 1;
      continue;
    }
    if (status === 'pending') {
      pending += 1;
    }
    if (row.action_type === 'Strike') {
      const parsedLevel = parseInt((row.strike_level || '1').split('/')[0] || '1', 10);
      activeStrikePoints += Number.isFinite(parsedLevel) ? parsedLevel : 1;
    } else if (row.action_type === 'Warning') {
      warnings += 1;
    } else if (row.action_type === 'Verbal Warning') {
      verbalWarnings += 1;
    }
  }

  return {
    active_strike_points: `${activeStrikePoints}/5`,
    warnings,
    verbal_warnings: verbalWarnings,
    revoked_actions: revoked,
    pending_approval_actions: pending,
  };
}

function formatEmployeeDossier(
  emp: EmployeeRecord,
  siteUrl: string,
  stream?: { stream_url?: string | null; youtube_url?: string | null; updated_at?: string | null } | null,
  includePrivateNotes: boolean = false
) {
  const badge = emp.badge_number || '';
  const profileBase = {
    id: emp.id,
    name: emp.name,
    badge_number: emp.badge_number || null,
    callsign: emp.callsign || null,
    rank: emp.rank || null,
    role: emp.role,
    is_admin: Boolean(emp.is_admin),
    department: emp.department || null,
    sub_department: emp.sub_department || null,
    led_sub_departments: emp.led_sub_departments || [],
    status: emp.status || null,
    titles: emp.titles || null,
    department_join_date: emp.department_join_date || null,
    duration_in_department: emp.duration_in_department || null,
    last_promotion_date: emp.last_promotion_date || null,
    days_since_last_promoted: emp.days_since_last_promoted ?? null,
    certifications: listCertifications(emp),
    citizen_id: emp.citizen_id || null,
    phone_number: emp.phone_number || null,
    discord_tag: emp.discord_tag || null,
    avatar_url: emp.avatar_url || null,
    links: {
      profile_page: '/profile',
      identity_card_path: badge ? `/identity/${badge}` : null,
      identity_card_url: badge ? `${siteUrl}/identity/${badge}` : null,
      bodycam_overlay_path: badge ? `/bodycam/${badge}` : null,
      bodycam_overlay_url: badge ? `${siteUrl}/bodycam/${badge}` : null,
      live_stream_url: stream?.stream_url || null,
      youtube_url: stream?.youtube_url || null,
      stream_updated_at: stream?.updated_at || null,
    },
  };

  if (includePrivateNotes) {
    return {
      ...profileBase,
      command_notes: emp.notes || null,
    };
  }

  return profileBase;
}

function buildOfficerTools(caller: ResolvedCaller, supabaseAdmin: SupabaseClient): ToolSet {
  const { employee, siteUrl, authEmail } = caller;

  return {
    getMyProfileAndLinks: tool({
      description:
        "Get the currently signed-in officer's own dossier, career dates, rank, certifications, promotion history, digital ID card URL, OBS bodycam overlay URL, and saved Kick/Twitch/YouTube bodycam stream links.",
      inputSchema: z.object({}),
      execute: async () => {
        const namePattern = `%${escapeLikePattern(employee.name)}%`;
        const badgePattern = employee.badge_number ? `%(${escapeLikePattern(employee.badge_number)})%` : null;

        const [{ data: stream }, byNamePromo, byBadgePromo] = await Promise.all([
          supabaseAdmin
            .from('bodycam_streams')
            .select('stream_url, youtube_url, updated_at')
            .eq('officer_id', employee.id)
            .maybeSingle(),
          supabaseAdmin
            .from('promotions')
            .select('id, officer_name, new_rank, status, created_at')
            .ilike('officer_name', namePattern)
            .order('created_at', { ascending: false })
            .limit(40),
          badgePattern
            ? supabaseAdmin
                .from('promotions')
                .select('id, officer_name, new_rank, status, created_at')
                .ilike('officer_name', badgePattern)
                .order('created_at', { ascending: false })
                .limit(40)
            : Promise.resolve({ data: [] }),
        ]);

        const promoMap = new Map<string, { id: string; officer_name: string; new_rank: string; status: string; created_at: string }>();
        for (const p of [...(byNamePromo.data || []), ...(byBadgePromo.data || [])]) {
          promoMap.set(p.id, p);
        }

        const ownPromotions = Array.from(promoMap.values())
          .filter((p) => matchesOfficerRecord(p.officer_name, employee))
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        return {
          dossier: formatEmployeeDossier(employee, siteUrl, stream, false),
          promotions: ownPromotions,
          portal_links: {
            profile: '/profile',
            loa_requests: '/loa',
            disciplinary: '/strikes',
            hr_requests: '/hr-requests',
            soi_applications: '/soi-applications',
            documents: '/documents',
            meetings: '/meetings',
            announcements: '/communications',
          },
        };
      },
    }),

    getMyLOARequests: tool({
      description:
        "Get the currently signed-in officer's own Leave of Absence (LOA) requests and statuses.",
      inputSchema: z.object({
        status: z
          .string()
          .optional()
          .describe('Optional filter such as Approved, Pending Review, Denied, or Ended.'),
      }),
      execute: async ({ status }) => {
        const namePattern = `%${escapeLikePattern(employee.name)}%`;
        const badgePattern = employee.badge_number ? `%(${escapeLikePattern(employee.badge_number)})%` : null;

        const buildLoaQuery = (pattern: string) => {
          let req = supabaseAdmin
            .from('loa_requests')
            .select('id, officer_name, start_date, end_date, reason, status, ended_by, ended_at')
            .ilike('officer_name', pattern)
            .order('start_date', { ascending: false })
            .limit(100);
          if (status?.trim()) {
            req = req.ilike('status', escapeLikePattern(status.trim()));
          }
          return req;
        };

        const [byName, byBadge] = await Promise.all([
          buildLoaQuery(namePattern),
          badgePattern ? buildLoaQuery(badgePattern) : Promise.resolve({ data: [], error: null }),
        ]);

        if (byName.error && byBadge.error) {
          console.error('[ai-tools] getMyLOARequests failed:', byName.error.message);
          return { error: 'Unable to load your LOA requests right now.' };
        }

        const merged = new Map<string, { id: string; officer_name: string; start_date: string; end_date: string; reason: string; status: string; ended_by?: string | null; ended_at?: string | null }>();
        for (const row of [...(byName.data || []), ...(byBadge.data || [])]) {
          merged.set(row.id, row);
        }

        const ownLoas = Array.from(merged.values())
          .filter((row) => matchesOfficerRecord(row.officer_name, employee))
          .sort((a, b) => new Date(b.start_date).getTime() - new Date(a.start_date).getTime());

        return {
          total: ownLoas.length,
          requests: ownLoas,
          page_link: '/loa',
        };
      },
    }),

    getMyDisciplinaryRecords: tool({
      description:
        "Get the currently signed-in officer's own strikes, warnings, verbal warnings, revoked actions, active strike total (X/5), and sub-department strikes.",
      inputSchema: z.object({}),
      execute: async () => {
        const namePattern = `%${escapeLikePattern(employee.name)}%`;
        const badgePattern = employee.badge_number ? `%(${escapeLikePattern(employee.badge_number)})%` : null;

        const [byNameStrikes, byBadgeStrikes, byNameSub, byBadgeSub] = await Promise.all([
          supabaseAdmin
            .from('strikes')
            .select('id, name, reason, issued_by, created_at, action_type, strike_level, severity, status, revoked_by, revoked_at')
            .ilike('name', namePattern)
            .order('created_at', { ascending: false })
            .limit(100),
          badgePattern
            ? supabaseAdmin
                .from('strikes')
                .select('id, name, reason, issued_by, created_at, action_type, strike_level, severity, status, revoked_by, revoked_at')
                .ilike('name', badgePattern)
                .order('created_at', { ascending: false })
                .limit(100)
            : Promise.resolve({ data: [], error: null }),
          supabaseAdmin
            .from('sub_department_posts')
            .select('id, sub_department, author, title, message, category, created_at')
            .eq('category', 'Departmental Strike')
            .ilike('title', namePattern)
            .order('created_at', { ascending: false })
            .limit(50),
          badgePattern
            ? supabaseAdmin
                .from('sub_department_posts')
                .select('id, sub_department, author, title, message, category, created_at')
                .eq('category', 'Departmental Strike')
                .ilike('title', badgePattern)
                .order('created_at', { ascending: false })
                .limit(50)
            : Promise.resolve({ data: [], error: null }),
        ]);

        if (byNameStrikes.error) {
          console.error('[ai-tools] getMyDisciplinaryRecords strikes error:', byNameStrikes.error.message);
        }
        if (byNameSub.error) {
          console.error('[ai-tools] getMyDisciplinaryRecords sub-strikes error:', byNameSub.error.message);
        }

        const strikesMap = new Map<string, StrikeRow>();
        for (const row of [...((byNameStrikes.data || []) as StrikeRow[]), ...((byBadgeStrikes.data || []) as StrikeRow[])]) {
          strikesMap.set(row.id, row);
        }
        const subMap = new Map<string, SubDeptStrikeRow>();
        for (const row of [...((byNameSub.data || []) as SubDeptStrikeRow[]), ...((byBadgeSub.data || []) as SubDeptStrikeRow[])]) {
          subMap.set(row.id, row);
        }

        const ownStrikes = Array.from(strikesMap.values())
          .filter((row) => matchesOfficerRecord(row.name, employee))
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        const ownSubStrikes = Array.from(subMap.values())
          .filter((row) => matchesOfficerRecord(row.title, employee))
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        return {
          summary: summarizeStrikes(ownStrikes),
          records: ownStrikes,
          sub_department_strikes: ownSubStrikes,
          page_link: '/strikes',
        };
      },
    }),

    getMyHRRequests: tool({
      description:
        "Get the currently signed-in officer's own HR support tickets and comment threads.",
      inputSchema: z.object({
        status: z
          .string()
          .optional()
          .describe('Optional filter such as Pending Review or Resolved.'),
      }),
      execute: async ({ status }) => {
        const buildBase = () => {
          let req = supabaseAdmin
            .from('hr_requests')
            .select('id, officer_name, officer_email, subject, description, status, created_at')
            .order('created_at', { ascending: false })
            .limit(100);
          if (status?.trim()) {
            req = req.ilike('status', escapeLikePattern(status.trim()));
          }
          return req;
        };

        const [byNameRes, byEmailRes] = await Promise.all([
          buildBase().ilike('officer_name', `%${escapeLikePattern(employee.name)}%`),
          authEmail ? buildBase().eq('officer_email', authEmail) : Promise.resolve({ data: [], error: null }),
        ]);

        if (byNameRes.error && byEmailRes.error) {
          console.error('[ai-tools] getMyHRRequests failed:', byNameRes.error.message);
          return { error: 'Unable to load your HR tickets right now.' };
        }

        const mergedMap = new Map<string, {
          id: string;
          officer_name: string;
          officer_email: string;
          subject: string;
          description: string;
          status: string;
          created_at: string;
        }>();
        for (const ticket of [...(byEmailRes.data || []), ...(byNameRes.data || [])]) {
          mergedMap.set(ticket.id, ticket);
        }

        const ownTickets = Array.from(mergedMap.values())
          .filter((ticket) => {
            const emailMatch =
              Boolean(authEmail) &&
              (ticket.officer_email || '').trim().toLowerCase() === authEmail.toLowerCase();
            return emailMatch || matchesOfficerRecord(ticket.officer_name, employee);
          })
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        const ticketIds = ownTickets.map((t) => t.id).slice(0, 20);
        const commentsByTicket = new Map<string, Array<{ author_name: string; message: string; created_at: string }>>();

        if (ticketIds.length > 0) {
          const { data: comments } = await supabaseAdmin
            .from('hr_comments')
            .select('request_id, author_name, message, created_at')
            .in('request_id', ticketIds)
            .order('created_at', { ascending: true });

          for (const comment of comments || []) {
            const list = commentsByTicket.get(comment.request_id) || [];
            list.push({
              author_name: comment.author_name,
              message: comment.message,
              created_at: comment.created_at,
            });
            commentsByTicket.set(comment.request_id, list);
          }
        }

        return {
          total: ownTickets.length,
          tickets: ownTickets.map((ticket) => ({
            ...ticket,
            comments: commentsByTicket.get(ticket.id) || [],
          })),
          page_link: '/hr-requests',
        };
      },
    }),

    getMySOIApplications: tool({
      description:
        "Get the currently signed-in officer's own sub-department Statement of Interest (SOI) applications and which sub-departments are currently open.",
      inputSchema: z.object({}),
      execute: async () => {
        const [{ data: apps, error }, { data: settings }] = await Promise.all([
          supabaseAdmin
            .from('soi_applications')
            .select('id, officer_name, department, current_rank, target_sub_department, summary, status, review, reviewed_by, created_at')
            .ilike('officer_name', `%${escapeLikePattern(employee.name)}%`)
            .order('created_at', { ascending: false })
            .limit(50),
          supabaseAdmin.from('soi_settings').select('department, is_open'),
        ]);

        if (error) {
          console.error('[ai-tools] getMySOIApplications failed:', error.message);
          return { error: 'Unable to load your SOI applications right now.' };
        }

        const ownApps = (apps || []).filter((row) =>
          matchesOfficerRecord(row.officer_name, employee)
        );

        return {
          total: ownApps.length,
          applications: ownApps,
          open_sub_departments: (settings || []).filter((s) => s.is_open).map((s) => s.department),
          page_link: '/soi-applications',
        };
      },
    }),

    searchPortalResources: tool({
      description:
        'Search shared department resources available to all officers: announcements, meetings/briefings, penal code charges, or uniform guide.',
      inputSchema: z.object({
        resource: z.enum(['announcements', 'meetings', 'penal_code', 'uniform_guide']),
        query: z.string().optional().describe('Optional search keyword (e.g. offense name or PC code).'),
        limit: z.number().int().min(1).max(40).optional(),
      }),
      execute: async ({ resource, query, limit = 10 }) => {
        const search = query?.trim();

        if (resource === 'announcements') {
          let req = supabaseAdmin
            .from('Announcements')
            .select('id, title, message, category, author, created_at')
            .order('created_at', { ascending: false })
            .limit(limit);
          if (search) {
            const pattern = quotePostgrestValue(`%${escapeLikePattern(search)}%`);
            req = req.or(`title.ilike.${pattern},message.ilike.${pattern},category.ilike.${pattern}`);
          }
          const { data, error } = await req;
          if (error) {
            console.error('[ai-tools] announcements error:', error.message);
            return { error: 'Unable to load announcements.' };
          }
          return { resource, items: data || [], page_link: '/communications' };
        }

        if (resource === 'meetings') {
          let req = supabaseAdmin
            .from('meetings')
            .select('id, title, meeting_date, meeting_time, type, description, created_by')
            .order('meeting_date', { ascending: false })
            .limit(limit);
          if (search) {
            const pattern = quotePostgrestValue(`%${escapeLikePattern(search)}%`);
            req = req.or(`title.ilike.${pattern},description.ilike.${pattern},type.ilike.${pattern}`);
          }
          const { data, error } = await req;
          if (error) {
            console.error('[ai-tools] meetings error:', error.message);
            return { error: 'Unable to load meetings.' };
          }
          return { resource, items: data || [], page_link: '/meetings' };
        }

        if (resource === 'penal_code') {
          let req = supabaseAdmin
            .from('penal_code')
            .select('pc_number, offense, classification, sentence, fine, points, title_header, description')
            .order('pc_number', { ascending: true })
            .limit(limit);
          if (search) {
            const pattern = quotePostgrestValue(`%${escapeLikePattern(search)}%`);
            req = req.or(
              `pc_number.ilike.${pattern},offense.ilike.${pattern},description.ilike.${pattern},classification.ilike.${pattern}`
            );
          }
          const { data, error } = await req;
          if (error) {
            console.error('[ai-tools] penal_code error:', error.message);
            return { error: 'Unable to search penal code.' };
          }
          return { resource, items: data || [], page_link: '/documents' };
        }

        let req = supabaseAdmin
          .from('uniform_guide')
          .select('id, title, male_uniform, female_uniform, updated_at')
          .limit(limit);
        if (search) {
          req = req.ilike('title', `%${escapeLikePattern(search)}%`);
        }
        const { data, error } = await req;
        if (error) {
          console.error('[ai-tools] uniform_guide error:', error.message);
          return { error: 'Unable to load uniform guide.' };
        }
        return { resource, items: data || [], page_link: '/documents' };
      },
    }),

    searchDepartmentDocs: tool({
      description:
        'Search official SASP department documentation available to all officers. ALWAYS pick the narrowest matching `topic` so answers stay exact and never mix unrelated sections. Live editable documents: "pursuit_codes" (CODE GREEN/AMBER/RED from portal_content) and "response_codes" (from portal_content). Static documents: "sop", "case_law" (16 DOJ Case Laws), "amendments" (Bill of Rights 1–10), "robbery_handbook" (Tiers 1–5 & Universal Protocols), "engagement_rules" (City Limits & Cadet Restrictions), "state_impound", "ten_codes", "priority_sequence", "radio_calls", "short_forms".',
      inputSchema: z.object({
        topic: z
          .enum([
            'all',
            'pursuit_codes',
            'response_codes',
            'sop',
            'case_law',
            'amendments',
            'robbery_handbook',
            'engagement_rules',
            'state_impound',
            'ten_codes',
            'priority_sequence',
            'radio_calls',
            'short_forms',
          ])
          .optional()
          .describe('Choose the exact topic asked by the user. Use "all" only if the topic is unclear.'),
        query: z
          .string()
          .optional()
          .describe('Specific keywords such as "pursuit codes", "CODE AMBER", "Terry v. Ohio", "4th amendment", "state impound", "Fleeca".'),
      }),
      execute: async ({ topic = 'all', query }) => {
        const qLower = (query || '').trim().toLowerCase();
        const wantsPursuit =
          topic === 'pursuit_codes' ||
          qLower.includes('pursuit code') ||
          qLower.includes('code green') ||
          qLower.includes('code amber') ||
          qLower.includes('code red');
        const wantsResponse =
          topic === 'response_codes' || qLower.includes('response code');

        const liveKeys: string[] = [];
        if (topic === 'pursuit_codes' || (topic === 'all' && wantsPursuit)) {
          liveKeys.push('sop_pursuit_codes');
        }
        if (topic === 'response_codes' || (topic === 'all' && wantsResponse)) {
          liveKeys.push('sop_response_codes');
        }

        const liveDocs: Array<{
          topic: string;
          title: string;
          content: string;
          link: string;
          live_document: true;
        }> = [];

        if (liveKeys.length > 0) {
          const { data: rows, error } = await supabaseAdmin
            .from('portal_content')
            .select('key, data')
            .in('key', liveKeys);

          if (error) {
            console.error('[ai-tools] portal_content lookup failed:', error.message);
          }

          for (const row of rows || []) {
            const items = Array.isArray(row.data) ? row.data : [];
            if (row.key === 'sop_pursuit_codes' && items.length > 0) {
              const formatted = items
                .map((item: { cond?: string; desc?: string }) => `- ${item.cond || 'Code'}: ${item.desc || ''}`)
                .join('\n');
              liveDocs.push({
                topic: 'pursuit_codes',
                title: 'SASP SOP — Pursuit Codes (Live Official Document)',
                content: formatted,
                link: '/documents',
                live_document: true,
              });
            }
            if (row.key === 'sop_response_codes' && items.length > 0) {
              const formatted = items
                .map((item: { code?: string; desc?: string }) => `- ${item.code || 'Code'}: ${item.desc || ''}`)
                .join('\n');
              liveDocs.push({
                topic: 'response_codes',
                title: 'SASP SOP — Response Codes & Meanings (Live Official Document)',
                content: formatted,
                link: '/documents',
                live_document: true,
              });
            }
          }
        }

        // Strict precision: when user asked explicitly for Pursuit Codes or Response Codes
        // and we have the live document, return ONLY that exact document.
        if (topic === 'pursuit_codes' || topic === 'response_codes') {
          return {
            total_docs_returned: liveDocs.length,
            documents: liveDocs,
            note:
              liveDocs.length === 0
                ? 'No live entries were found in portal_content for this section.'
                : 'Return ONLY the exact entries above without mixing in unrelated 10-codes or other SOP sections.',
          };
        }

        const isExactPursuitQuery =
          qLower === 'pursuit codes' ||
          qLower === 'pursuit code' ||
          qLower === 'code green' ||
          qLower === 'code red';
        const isExactResponseQuery =
          qLower === 'response codes' || qLower === 'response code';

        if ((isExactPursuitQuery || isExactResponseQuery) && liveDocs.length > 0) {
          return {
            total_docs_returned: liveDocs.length,
            documents: liveDocs,
            note: 'Return ONLY the exact entries above without mixing in unrelated 10-codes or other SOP sections.',
          };
        }

        const staticDocs = searchDepartmentKnowledge(topic, query).map((doc) => ({
          topic: doc.topic,
          title: doc.title,
          content: doc.content,
          link: doc.link,
          live_document: false as const,
        }));

        const combined = [...liveDocs, ...staticDocs];
        const distinctTopics = Array.from(new Set(combined.map((doc) => doc.topic)));

        const knownOverlaps: Array<{
          match: boolean;
          term: string;
          options: string[];
        }> = [
          {
            match: qLower.includes('code amber'),
            term: 'Code Amber',
            options: [
              'Pursuit Codes — CODE AMBER (live SOP)',
              'Racing SOP — Code Amber (Tire Pop Rules)',
              'Boosting SOP — Code Amber (B-Class & above)',
            ],
          },
          {
            match: qLower.includes('code red'),
            term: 'Code Red',
            options: [
              'Pursuit Codes — CODE RED (live SOP)',
              'Codes & Signals — Code Red (Emergency / Lockdown)',
            ],
          },
          {
            match: qLower.includes('10-94'),
            term: '10-94',
            options: [
              'Most Common 10-Codes — 10-94 (Reckless Driver)',
              'Other 10-Codes — 10-94 (Drag Racing)',
            ],
          },
          {
            match:
              qLower.includes('robbery') ||
              qLower.includes('fleeca') ||
              qLower.includes('paleto') ||
              qLower.includes('pacific') ||
              qLower.includes('vangelico') ||
              qLower.includes('gruppe'),
            term: 'Robbery Response',
            options: [
              'Robbery Handbook (units, negotiator, charges)',
              'Criminal Activity Response Table (SOP limits)',
              'Priority Call Sequence (dispatch priority rank)',
              'Penal Code (offense definitions & penalties)',
            ],
          },
        ];

        const matchedOverlap =
          topic === 'all' ? knownOverlaps.find((entry) => entry.match) : undefined;

        const ambiguous =
          Boolean(matchedOverlap) || (topic === 'all' && distinctTopics.length >= 2);

        return {
          total_docs_returned: combined.length,
          ambiguous_topics: ambiguous,
          clarification_hint: matchedOverlap
            ? `The term "${matchedOverlap.term}" appears in multiple SASP documents with different rules. If the user did not specify which one, DO NOT mix them — ask which one they mean using clickable [[Option]] buttons: ${matchedOverlap.options.join(' | ')}`
            : ambiguous
            ? 'Multiple distinct document topics matched this query. If the user did not specify which one, DO NOT mix them — ask which topic they mean using clickable [[Option]] buttons.'
            : undefined,
          documents: combined,
        };
      },
    }),
  };
}

function buildHrAndCommandTools(caller: ResolvedCaller, supabaseAdmin: SupabaseClient): ToolSet {
  const { siteUrl } = caller;

  return {
    searchOfficers: tool({
      description:
        'Search all officers in the personnel roster (HR / High Command / Admin only). Returns dossiers, contact info, certifications, notes, digital ID links, and bodycam overlay links. Exact role values: "Command", "High Command", "HR", "Supervisor", "Patrol Officer", "Student".',
      inputSchema: z.object({
        query: z.string().optional().describe('Name, badge number, callsign, or discord tag.'),
        department: z.string().optional().describe('Department filter (e.g. SASP, LSPD, BCSO, SAPR).'),
        role: z
          .string()
          .optional()
          .describe('Exact role name (case-insensitive): "Command", "High Command", "HR", "Supervisor", "Patrol Officer", or "Student".'),
        isAdmin: z.boolean().optional().describe('Optional filter for accounts with is_admin flag.'),
        status: z.string().optional().describe('Status filter (e.g. Active, LOA, Inactive).'),
        limit: z.number().int().min(1).max(250).optional().describe('Max officers to return (default 50, max 250).'),
      }),
      execute: async ({ query, department, role, isAdmin, status, limit = 50 }) => {
        let req = supabaseAdmin
          .from('employees')
          .select(EMPLOYEE_SAFE_COLUMNS, { count: 'exact' })
          .order('name', { ascending: true })
          .limit(limit);

        if (query?.trim()) {
          const pattern = quotePostgrestValue(`%${escapeLikePattern(query.trim())}%`);
          req = req.or(
            `name.ilike.${pattern},badge_number.ilike.${pattern},callsign.ilike.${pattern},discord_tag.ilike.${pattern}`
          );
        }
        if (department?.trim()) {
          req = req.ilike('department', `%${escapeLikePattern(department.trim())}%`);
        }
        if (role?.trim()) {
          // Exact case-insensitive match so "Command" does not mix in "High Command"
          req = req.ilike('role', escapeLikePattern(role.trim()));
        }
        if (typeof isAdmin === 'boolean') {
          req = req.eq('is_admin', isAdmin);
        }
        if (status?.trim()) {
          req = req.ilike('status', `%${escapeLikePattern(status.trim())}%`);
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] searchOfficers failed:', error.message);
          return { error: 'Unable to search personnel roster.' };
        }

        const officers = (data || []) as unknown as EmployeeRecord[];
        const totalMatching = count ?? officers.length;
        const officerIds = officers.map((o) => o.id);
        const streamsByOfficer = new Map<
          string,
          { stream_url?: string | null; youtube_url?: string | null; updated_at?: string | null }
        >();

        if (officerIds.length > 0) {
          const { data: streams } = await supabaseAdmin
            .from('bodycam_streams')
            .select('officer_id, stream_url, youtube_url, updated_at')
            .in('officer_id', officerIds);

          for (const stream of streams || []) {
            streamsByOfficer.set(stream.officer_id, stream);
          }
        }

        return {
          total_matching_count: totalMatching,
          returned_count: officers.length,
          truncated: totalMatching > officers.length,
          officers: officers.map((emp) =>
            formatEmployeeDossier(emp, siteUrl, streamsByOfficer.get(emp.id), true)
          ),
          page_link: '/directory',
        };
      },
    }),

    getOfficerDossier: tool({
      description:
        'Retrieve the full personnel dossier for a specific officer including profile, links, bodycam stream, LOA history, strikes/warnings, sub-department strikes, HR tickets, SOI applications, and promotions (HR / High Command / Admin only).',
      inputSchema: z.object({
        officerId: z.string().optional().describe('Exact UUID of the employee if known.'),
        badgeNumber: z.string().optional().describe('Officer badge number.'),
        name: z.string().optional().describe('Officer name.'),
      }),
      execute: async ({ officerId, badgeNumber, name }) => {
        if (!officerId && !badgeNumber && !name) {
          return { error: 'Provide at least one of officerId, badgeNumber, or name.' };
        }

        let req = supabaseAdmin.from('employees').select(EMPLOYEE_SAFE_COLUMNS).limit(5);
        if (officerId?.trim()) {
          req = req.eq('id', officerId.trim());
        } else if (badgeNumber?.trim()) {
          req = req.ilike('badge_number', escapeLikePattern(badgeNumber.trim()));
        } else if (name?.trim()) {
          req = req.ilike('name', `%${escapeLikePattern(name.trim())}%`);
        }

        const { data: matches, error } = await req;
        if (error) {
          console.error('[ai-tools] getOfficerDossier lookup failed:', error.message);
          return { error: 'Unable to look up officer dossier.' };
        }

        const found = (matches || []) as unknown as EmployeeRecord[];
        if (found.length === 0) {
          return { error: 'No matching officer found in the roster.' };
        }
        if (found.length > 1) {
          return {
            ambiguous: true,
            message: 'Multiple officers matched. Ask the user to clarify by badge number or full name.',
            candidates: found.map((o) => ({
              id: o.id,
              name: o.name,
              badge_number: o.badge_number,
              department: o.department,
              rank: o.rank,
            })),
          };
        }

        const target = found[0];
        const escName = escapeLikePattern(target.name);

        const [
          { data: stream },
          { data: loaRows },
          { data: strikeRows },
          { data: subStrikeRows },
          { data: hrRows },
          { data: soiRows },
          { data: promoRows },
        ] = await Promise.all([
          supabaseAdmin
            .from('bodycam_streams')
            .select('stream_url, youtube_url, updated_at')
            .eq('officer_id', target.id)
            .maybeSingle(),
          supabaseAdmin
            .from('loa_requests')
            .select('id, officer_name, start_date, end_date, reason, status, ended_by, ended_at')
            .ilike('officer_name', `%${escName}%`)
            .order('start_date', { ascending: false })
            .limit(50),
          supabaseAdmin
            .from('strikes')
            .select('id, name, reason, issued_by, created_at, action_type, strike_level, severity, status, revoked_by, revoked_at')
            .ilike('name', `%${escName}%`)
            .order('created_at', { ascending: false })
            .limit(50),
          supabaseAdmin
            .from('sub_department_posts')
            .select('id, sub_department, author, title, message, category, created_at')
            .eq('category', 'Departmental Strike')
            .ilike('title', `%${escName}%`)
            .order('created_at', { ascending: false })
            .limit(30),
          supabaseAdmin
            .from('hr_requests')
            .select('id, officer_name, officer_email, subject, description, status, created_at')
            .ilike('officer_name', `%${escName}%`)
            .order('created_at', { ascending: false })
            .limit(30),
          supabaseAdmin
            .from('soi_applications')
            .select('id, officer_name, target_sub_department, summary, status, review, reviewed_by, created_at')
            .ilike('officer_name', `%${escName}%`)
            .order('created_at', { ascending: false })
            .limit(30),
          supabaseAdmin
            .from('promotions')
            .select('id, officer_name, new_rank, status, created_at')
            .ilike('officer_name', `%${escName}%`)
            .order('created_at', { ascending: false })
            .limit(30),
        ]);

        const loas = (loaRows || []).filter((r) => matchesOfficerRecord(r.officer_name, target));
        const strikes = ((strikeRows || []) as StrikeRow[]).filter((r) =>
          matchesOfficerRecord(r.name, target)
        );
        const subStrikes = ((subStrikeRows || []) as SubDeptStrikeRow[]).filter((r) =>
          matchesOfficerRecord(r.title, target)
        );
        const hrTickets = (hrRows || []).filter((r) => matchesOfficerRecord(r.officer_name, target));
        const soiApps = (soiRows || []).filter((r) => matchesOfficerRecord(r.officer_name, target));
        const promotions = (promoRows || []).filter((r) => matchesOfficerRecord(r.officer_name, target));

        return {
          dossier: formatEmployeeDossier(target, siteUrl, stream, true),
          disciplinary_summary: summarizeStrikes(strikes),
          strikes,
          sub_department_strikes: subStrikes,
          loa_requests: loas,
          hr_requests: hrTickets,
          soi_applications: soiApps,
          promotions,
        };
      },
    }),

    queryLOARequests: tool({
      description:
        'List or filter Leave of Absence (LOA) requests across all officers (HR / High Command / Admin only).',
      inputSchema: z.object({
        officerQuery: z.string().optional().describe('Officer name or badge substring.'),
        status: z.string().optional().describe('Filter by status (Approved, Pending Review, Denied, Ended).'),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ officerQuery, status, limit = 25 }) => {
        let req = supabaseAdmin
          .from('loa_requests')
          .select('id, officer_name, start_date, end_date, reason, status, ended_by, ended_at', { count: 'exact' })
          .order('start_date', { ascending: false })
          .limit(limit);

        if (officerQuery?.trim()) {
          req = req.ilike('officer_name', `%${escapeLikePattern(officerQuery.trim())}%`);
        }
        if (status?.trim()) {
          req = req.ilike('status', escapeLikePattern(status.trim()));
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] queryLOARequests failed:', error.message);
          return { error: 'Unable to load LOA requests.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          requests: rows,
          page_link: '/loa',
        };
      },
    }),

    queryDisciplinaryRecords: tool({
      description:
        'List or filter strikes and warnings across all officers (HR / High Command / Admin only).',
      inputSchema: z.object({
        officerQuery: z.string().optional().describe('Officer name or badge substring.'),
        actionType: z.string().optional().describe('Strike, Warning, or Verbal Warning.'),
        status: z.string().optional().describe('approved, pending, or revoked.'),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ officerQuery, actionType, status, limit = 25 }) => {
        let req = supabaseAdmin
          .from('strikes')
          .select('id, name, reason, issued_by, created_at, action_type, strike_level, severity, status, revoked_by, revoked_at', { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(limit);

        if (officerQuery?.trim()) {
          req = req.ilike('name', `%${escapeLikePattern(officerQuery.trim())}%`);
        }
        if (actionType?.trim()) {
          req = req.ilike('action_type', escapeLikePattern(actionType.trim()));
        }
        if (status?.trim()) {
          req = req.ilike('status', escapeLikePattern(status.trim()));
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] queryDisciplinaryRecords failed:', error.message);
          return { error: 'Unable to load disciplinary records.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          records: rows,
          page_link: '/strikes',
        };
      },
    }),

    queryHRRequests: tool({
      description:
        'List or filter HR requests across all officers, optionally including comments for a specific ticket ID (HR / High Command / Admin only).',
      inputSchema: z.object({
        officerQuery: z.string().optional(),
        status: z.string().optional().describe('Pending Review or Resolved.'),
        requestId: z.string().optional().describe('Optional ticket UUID to fetch its comment thread.'),
        limit: z.number().int().min(1).max(40).optional(),
      }),
      execute: async ({ officerQuery, status, requestId, limit = 20 }) => {
        if (requestId?.trim()) {
          const [{ data: ticket, error: ticketError }, { data: comments }] = await Promise.all([
            supabaseAdmin
              .from('hr_requests')
              .select('id, officer_name, officer_email, subject, description, status, created_at')
              .eq('id', requestId.trim())
              .maybeSingle(),
            supabaseAdmin
              .from('hr_comments')
              .select('id, request_id, author_name, message, created_at')
              .eq('request_id', requestId.trim())
              .order('created_at', { ascending: true }),
          ]);
          if (ticketError || !ticket) {
            return { error: 'HR request not found.' };
          }
          return { ticket, comments: comments || [], page_link: '/hr-requests' };
        }

        let req = supabaseAdmin
          .from('hr_requests')
          .select('id, officer_name, officer_email, subject, description, status, created_at', { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(limit);

        if (officerQuery?.trim()) {
          req = req.ilike('officer_name', `%${escapeLikePattern(officerQuery.trim())}%`);
        }
        if (status?.trim()) {
          req = req.ilike('status', escapeLikePattern(status.trim()));
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] queryHRRequests failed:', error.message);
          return { error: 'Unable to load HR requests.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          requests: rows,
          page_link: '/hr-requests',
        };
      },
    }),

    querySOIApplications: tool({
      description:
        'List or filter sub-department Statement of Interest (SOI) applications across all officers (HR / High Command / Admin only).',
      inputSchema: z.object({
        officerQuery: z.string().optional(),
        subDepartment: z.string().optional().describe('HEAT, FTD, ASD, K9, MEDIA TEAM, DOC, SBI, MEU, or DAO.'),
        status: z.string().optional().describe('Pending Review, Approved, or Denied.'),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ officerQuery, subDepartment, status, limit = 25 }) => {
        let req = supabaseAdmin
          .from('soi_applications')
          .select('id, officer_name, department, current_rank, target_sub_department, summary, status, review, reviewed_by, created_at', { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(limit);

        if (officerQuery?.trim()) {
          req = req.ilike('officer_name', `%${escapeLikePattern(officerQuery.trim())}%`);
        }
        if (subDepartment?.trim()) {
          req = req.ilike('target_sub_department', `%${escapeLikePattern(subDepartment.trim())}%`);
        }
        if (status?.trim()) {
          req = req.ilike('status', escapeLikePattern(status.trim()));
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] querySOIApplications failed:', error.message);
          return { error: 'Unable to load SOI applications.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          applications: rows,
          page_link: '/soi-applications',
        };
      },
    }),

    queryPromotions: tool({
      description:
        'List or filter rank promotion records across the department (HR / High Command / Admin only).',
      inputSchema: z.object({
        officerQuery: z.string().optional(),
        status: z.string().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ officerQuery, status, limit = 25 }) => {
        let req = supabaseAdmin
          .from('promotions')
          .select('id, officer_name, new_rank, status, created_at', { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(limit);

        if (officerQuery?.trim()) {
          req = req.ilike('officer_name', `%${escapeLikePattern(officerQuery.trim())}%`);
        }
        if (status?.trim()) {
          req = req.ilike('status', escapeLikePattern(status.trim()));
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] queryPromotions failed:', error.message);
          return { error: 'Unable to load promotions.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          promotions: rows,
          page_link: '/admin',
        };
      },
    }),
  };
}

function buildAdminOnlyTools(supabaseAdmin: SupabaseClient): ToolSet {
  return {
    getSystemOverview: tool({
      description:
        'Get high-level portal counts across personnel, roles, departments, pending LOAs, strikes, open HR requests, pending SOI applications, and pending auth approvals (Admin only).',
      inputSchema: z.object({}),
      execute: async () => {
        const [
          { data: employees },
          { data: allLoas },
          { data: allStrikes },
          { data: allHrTickets },
          { data: allSois },
          { data: allPromos },
          { count: pendingApprovals },
        ] = await Promise.all([
          supabaseAdmin.from('employees').select('role, department, status, is_admin'),
          supabaseAdmin.from('loa_requests').select('status'),
          supabaseAdmin.from('strikes').select('action_type, status, strike_level'),
          supabaseAdmin.from('hr_requests').select('status'),
          supabaseAdmin.from('soi_applications').select('status'),
          supabaseAdmin.from('promotions').select('status'),
          supabaseAdmin.from('approval_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        ]);

        const byDepartment: Record<string, number> = {};
        const byRole: Record<string, number> = {};
        const adminFlaggedByRole: Record<string, number> = {};
        const byStatus: Record<string, number> = {};
        let adminFlaggedCount = 0;

        for (const emp of employees || []) {
          const dept = emp.department || 'Unassigned';
          const role = emp.role || 'Unknown';
          const status = emp.status || 'Unknown';
          byDepartment[dept] = (byDepartment[dept] || 0) + 1;
          // Always preserve the true employees.role value (do not hide High Command / HR / Student under "admin")
          byRole[role] = (byRole[role] || 0) + 1;
          byStatus[status] = (byStatus[status] || 0) + 1;
          if (emp.is_admin) {
            adminFlaggedCount += 1;
            adminFlaggedByRole[role] = (adminFlaggedByRole[role] || 0) + 1;
          }
        }

        const loaByStatus: Record<string, number> = {};
        for (const row of allLoas || []) {
          const st = row.status || 'Unknown';
          loaByStatus[st] = (loaByStatus[st] || 0) + 1;
        }

        let strikePointsActive = 0;
        let activeStrikeEntries = 0;
        let activeWarningEntries = 0;
        let activeVerbalEntries = 0;
        let revokedStrikeEntries = 0;
        let pendingStrikeEntries = 0;
        for (const row of allStrikes || []) {
          const st = (row.status || '').toLowerCase();
          if (st === 'revoked') {
            revokedStrikeEntries += 1;
            continue;
          }
          if (st === 'pending') pendingStrikeEntries += 1;
          if (row.action_type === 'Strike') {
            activeStrikeEntries += 1;
            const parsedLevel = parseInt((row.strike_level || '1').split('/')[0] || '1', 10);
            strikePointsActive += Number.isFinite(parsedLevel) ? parsedLevel : 1;
          } else if (row.action_type === 'Warning') {
            activeWarningEntries += 1;
          } else if (row.action_type === 'Verbal Warning') {
            activeVerbalEntries += 1;
          }
        }

        const hrOpen = (allHrTickets || []).filter((r) => r.status !== 'Resolved').length;
        const hrResolved = (allHrTickets || []).filter((r) => r.status === 'Resolved').length;
        const soiPending = (allSois || []).filter((r) => r.status === 'Pending Review').length;
        const promoPending = (allPromos || []).filter(
          (r) => r.status === 'Pending Review' || r.status === 'Pending'
        ).length;

        return {
          total_personnel: (employees || []).length,
          by_department: byDepartment,
          by_role: byRole,
          admin_flagged_count: adminFlaggedCount,
          admin_flagged_by_role: adminFlaggedByRole,
          by_status: byStatus,
          loa_summary: {
            total_records: (allLoas || []).length,
            active_approved: loaByStatus['Approved'] || 0,
            pending_review: loaByStatus['Pending Review'] || 0,
            by_status: loaByStatus,
          },
          disciplinary_summary: {
            dashboard_total_records: (allStrikes || []).length,
            active_strike_entries: activeStrikeEntries,
            active_strike_points_total: strikePointsActive,
            active_warnings: activeWarningEntries,
            active_verbal_warnings: activeVerbalEntries,
            pending_approval: pendingStrikeEntries,
            revoked_entries: revokedStrikeEntries,
          },
          hr_requests_summary: {
            total: (allHrTickets || []).length,
            open: hrOpen,
            resolved: hrResolved,
          },
          soi_summary: {
            total: (allSois || []).length,
            pending_review: soiPending,
          },
          promotions_summary: {
            total: (allPromos || []).length,
            pending: promoPending,
          },
          pending_auth_approvals: pendingApprovals ?? 0,
          admin_links: {
            command_center: '/admin',
            audit_logs: '/audit-logs',
          },
        };
      },
    }),

    queryAuditLogs: tool({
      description: 'Search system audit logs (Admin only).',
      inputSchema: z.object({
        actionType: z.string().optional(),
        targetEmployee: z.string().optional(),
        actor: z.string().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ actionType, targetEmployee, actor, limit = 25 }) => {
        let req = supabaseAdmin
          .from('audit_logs')
          .select('id, created_at, admin_email, action_type, target_employee, details', { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(limit);

        if (actionType?.trim()) {
          req = req.ilike('action_type', `%${escapeLikePattern(actionType.trim())}%`);
        }
        if (targetEmployee?.trim()) {
          req = req.ilike('target_employee', `%${escapeLikePattern(targetEmployee.trim())}%`);
        }
        if (actor?.trim()) {
          req = req.ilike('admin_email', `%${escapeLikePattern(actor.trim())}%`);
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] queryAuditLogs failed:', error.message);
          return { error: 'Unable to load system audit logs.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          logs: rows,
          page_link: '/audit-logs',
        };
      },
    }),

    queryAuthAuditLogs: tool({
      description: 'Search authentication security audit logs (Admin only).',
      inputSchema: z.object({
        action: z.string().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ action, limit = 25 }) => {
        let req = supabaseAdmin
          .from('auth_audit_logs')
          .select('id, timestamp, actor_id, action, target_id, target_type, details, ip_address, user_agent', { count: 'exact' })
          .order('timestamp', { ascending: false })
          .limit(limit);

        if (action?.trim()) {
          req = req.ilike('action', `%${escapeLikePattern(action.trim())}%`);
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] queryAuthAuditLogs failed:', error.message);
          return { error: 'Unable to load auth audit logs.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          logs: rows,
          page_link: '/audit-logs',
        };
      },
    }),

    queryApprovalRequests: tool({
      description: 'View officer account approval requests (Admin only).',
      inputSchema: z.object({
        status: z.string().optional().describe('pending, approved, or rejected.'),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ status, limit = 25 }) => {
        let req = supabaseAdmin
          .from('approval_requests')
          .select(
            'id, officer_id, request_type, status, submitted_at, officer:employees!approval_requests_officer_id_fkey (name, badge_number, department, discord_tag)',
            { count: 'exact' }
          )
          .order('submitted_at', { ascending: false })
          .limit(limit);

        if (status?.trim()) {
          req = req.ilike('status', escapeLikePattern(status.trim()));
        }

        const { data, count, error } = await req;
        if (error) {
          console.error('[ai-tools] queryApprovalRequests failed:', error.message);
          return { error: 'Unable to load approval requests.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          requests: rows,
          page_link: '/admin',
        };
      },
    }),

    queryFailedLoginAttempts: tool({
      description: 'Inspect recent failed login attempts for security review (Admin only).',
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ limit = 25 }) => {
        const { data, count, error } = await supabaseAdmin
          .from('failed_login_attempts')
          .select('officer_id, attempted_username, failure_reason', { count: 'exact' })
          .limit(limit);

        if (error) {
          console.error('[ai-tools] queryFailedLoginAttempts failed:', error.message);
          return { error: 'Unable to load failed login attempts.' };
        }
        const rows = data || [];
        const totalMatching = count ?? rows.length;
        return {
          total_matching_count: totalMatching,
          returned_count: rows.length,
          truncated: totalMatching > rows.length,
          attempts: rows,
          page_link: '/audit-logs',
        };
      },
    }),
  };
}

/**
 * Physically registers ONLY the tools allowed for the caller's verified DB tier.
 * Unauthorized tools do not exist in the model's tool schema at all.
 */
export function buildRbacTools(caller: ResolvedCaller, supabaseAdmin: SupabaseClient): ToolSet {
  const officerTools = buildOfficerTools(caller, supabaseAdmin);

  if (caller.tier === 'officer') {
    return officerTools;
  }

  const hrTools = buildHrAndCommandTools(caller, supabaseAdmin);
  if (caller.tier === 'hr_high_command') {
    return {
      ...officerTools,
      ...hrTools,
    };
  }

  return {
    ...officerTools,
    ...hrTools,
    ...buildAdminOnlyTools(supabaseAdmin),
  };
}
