/**
 * Verified support resources for "Know Your Support Options".
 *
 * FACTS ONLY. Every entry carries the contact details exactly as published by
 * an official source (government, the organization itself, or its official
 * page) plus that source's URL and the date we last checked it — see
 * `verifiedOn`. Nothing here may be invented: if a phone number, address,
 * hours or cost could not be confirmed against an official source, it is left
 * out rather than approximated.
 *
 * Human-facing descriptions are localized in the i18n dictionaries, keyed by
 * resource id (`t.results.gentleReminder.support.directory.resources.<id>`),
 * so this file stays a single source of truth for the facts themselves.
 *
 * Categories:
 * - `care`      — healthcare professionals (MindPulse doctors, government hospital)
 * - `school`    — school guidance/counseling
 * - `community` — community/local health centers
 * - `ph`        — Philippine mental health helplines
 * - `emergency` — clearly separated, urgent situations only
 */

export type SupportResourceCategory = 'care' | 'school' | 'community' | 'ph' | 'emergency';

/** A phone number that can be dialled. */
export type SupportCall = { kind: 'call'; value: string };

/** A number that can be messaged (SMS). */
export type SupportText = { kind: 'text'; value: string };

/** An official page with more information. */
export type SupportLink = { kind: 'website'; value: string };

/** An in-app destination (MindPulse's own booking flow). */
export type SupportAppAction = { kind: 'app' };

export type SupportContact = SupportCall | SupportText | SupportLink | SupportAppAction;

export interface SupportResource {
  /** Stable id — also the i18n key suffix for the localized description. */
  id: string;
  category: SupportResourceCategory;
  /** Official name, kept in English (proper nouns are not translated). */
  name: string;
  /** Dialable / messageable / linkable details, as published by the source. */
  contacts: SupportContact[];
  /**
   * Where these facts come from — a real, official URL. Omitted only for the
   * app's own in-app entry, where the source *is* the product.
   */
  sourceUrl?: string;
  /** ISO date (YYYY-MM-DD) the source was last checked. */
  verifiedOn: string;
}

/**
 * Last verification pass: 2026-12-01.
 *
 * Checked against:
 * - ehotlines.e.gov.ph (Official Gazette e-Hotlines portal)
 * - ncmh.gov.ph official contact information
 * - ngf-mindstrong.com (HOPE LINE program page)
 * - Tawag Paglaum–Centro Bisaya official Facebook advisory
 * - mentalhealth.ph directory (cross-reference for In Touch Community)
 * - vsmmc.doh.gov.ph official Contact Us page (archived 2026-05-14 capture)
 * - osa.upcebu.edu.ph (UP Cebu Office of Student Affairs)
 *
 * Deliberately omitted (could not be confirmed from an official source in
 * this pass): direct VSMMC psychiatry unit numbers, RHU/barangay specific
 * contacts, UP Cebu counselor names/emails, and any cost/hours claims.
 * Those are shown as general categories with no fabricated details.
 */
export const SUPPORT_RESOURCES: SupportResource[] = [
  // ── Healthcare professionals ───────────────────────────────────────────────
  {
    id: 'mindpulse',
    category: 'care',
    name: 'MindPulse doctors',
    contacts: [{ kind: 'app' }],
    verifiedOn: '2026-12-01',
  },
  {
    id: 'vsmmc',
    category: 'care',
    name: 'VSMMC Center for Behavioral Sciences (Cebu City)',
    contacts: [
      { kind: 'call', value: '0920-970-7617' },
      { kind: 'call', value: '(032) 253-9891 to 98' },
      { kind: 'website', value: 'https://vsmmc.doh.gov.ph' },
    ],
    sourceUrl: 'https://vsmmc.doh.gov.ph/contact-us/',
    verifiedOn: '2026-12-01',
  },

  // ── School guidance ────────────────────────────────────────────────────────
  {
    id: 'upCebu',
    category: 'school',
    name: 'UP Cebu Guidance and Counseling',
    contacts: [
      {
        kind: 'website',
        value: 'https://osa.upcebu.edu.ph/index.php/guidance-and-counseling/',
      },
    ],
    sourceUrl: 'https://osa.upcebu.edu.ph/index.php/guidance-and-counseling/',
    verifiedOn: '2026-12-01',
  },

  // ── Community health centers ───────────────────────────────────────────────
  {
    id: 'rhu',
    category: 'community',
    name: 'Barangay health stations & rural health units',
    contacts: [],
    sourceUrl: 'https://www.doh.gov.ph',
    verifiedOn: '2026-12-01',
  },

  // ── Philippine mental health support ───────────────────────────────────────
  {
    id: 'ncmh',
    category: 'ph',
    name: 'National Center for Mental Health (NCMH) Crisis Hotline',
    contacts: [
      { kind: 'call', value: '1553' },
      { kind: 'call', value: '1800-1888-1553' },
      { kind: 'text', value: '0919-057-1553' },
      { kind: 'text', value: '0917-899-8727' },
      { kind: 'website', value: 'https://ncmh.gov.ph' },
    ],
    sourceUrl: 'https://ncmh.gov.ph',
    verifiedOn: '2026-12-01',
  },
  {
    id: 'intouch',
    category: 'ph',
    name: 'In Touch Community Crisis Line',
    contacts: [
      { kind: 'call', value: '(02) 8893-7603' },
      { kind: 'text', value: '0919-056-0709' },
      { kind: 'text', value: '0917-800-1123' },
      { kind: 'website', value: 'https://in-touch.org' },
    ],
    sourceUrl: 'https://www.mentalhealth.ph',
    verifiedOn: '2026-12-01',
  },
  {
    id: 'hopeline',
    category: 'ph',
    name: 'HOPE LINE (NGF Mindstrong)',
    contacts: [
      { kind: 'call', value: '(02) 8804-4673' },
      { kind: 'call', value: '0917-558-4673' },
      { kind: 'call', value: '0918-873-4673' },
      { kind: 'website', value: 'https://ngf-mindstrong.com' },
    ],
    sourceUrl: 'https://ngf-mindstrong.com/programs',
    verifiedOn: '2026-12-01',
  },
  {
    id: 'tawagPaglaum',
    category: 'ph',
    name: 'Tawag Paglaum–Centro Bisaya (Cebu)',
    contacts: [
      { kind: 'text', value: '0966-467-9626' },
      { kind: 'text', value: '0939-936-5433' },
      { kind: 'text', value: '0939-937-5433' },
      { kind: 'website', value: 'https://www.facebook.com/TawagPaglaumCB' },
    ],
    sourceUrl: 'https://www.facebook.com/TawagPaglaumCB',
    verifiedOn: '2026-12-01',
  },
  {
    id: 'wisupport',
    category: 'ph',
    name: 'DSWD WiSupport Text Hotline',
    contacts: [{ kind: 'text', value: '0918-912-2813' }],
    sourceUrl: 'https://ehotlines.e.gov.ph',
    verifiedOn: '2026-12-01',
  },

  // ── Emergency (kept visually separate in the UI) ──────────────────────────
  {
    id: 'emergency911',
    category: 'emergency',
    name: 'National Emergency Hotline',
    contacts: [{ kind: 'call', value: '911' }],
    sourceUrl: 'https://ehotlines.e.gov.ph',
    verifiedOn: '2026-12-01',
  },
];

/** Category display order inside the directory (emergency always last). */
export const SUPPORT_CATEGORY_ORDER: SupportResourceCategory[] = [
  'care',
  'school',
  'community',
  'ph',
  'emergency',
];

/** Groups resources by category, preserving `SUPPORT_CATEGORY_ORDER`. */
export function groupSupportResources(): {
  category: SupportResourceCategory;
  resources: SupportResource[];
}[] {
  return SUPPORT_CATEGORY_ORDER.map((category) => ({
    category,
    resources: SUPPORT_RESOURCES.filter((resource) => resource.category === category),
  })).filter((group) => group.resources.length > 0);
}
