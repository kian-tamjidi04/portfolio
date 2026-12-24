import { portfolioCards } from '../content';
import type { CardType, ExternalLink, PortfolioCard } from '../content';

/*
 * Lays the live site's text (src/content.ts) out as folder pages. No copy is written here, apart
 * from the two About headings, which the live page also keeps outside content.ts.
 */

function cardOf<T extends CardType>(type: T) {
  return portfolioCards.find((c) => c.type === type) as Extract<PortfolioCard, { type: T }>;
}

/** One item in a folder's index, and the page that it turns to. */
export interface Page {
  row: string;
  when?: string;
  title: string;
  place?: string;
  points: string[];
  /** A second list under its own heading. */
  more?: { title: string; points: string[] };
  foot?: string;
  links?: ExternalLink[];
}

interface Folder {
  tab: string;
  /** Colours of the front cover and the back, as in the 3D model. */
  cover: string;
  back: string;
  tabAt: 'start' | 'center' | 'end';
  /** The index, under company, school or issuer headings where it has them. */
  groups: { heading?: string; pages: Page[] }[];
}

const hero = cardOf('hero');
const about = cardOf('about');
const experience = cardOf('experience');
const education = cardOf('education');
const projects = cardOf('projects');
const certifications = cardOf('certifications');
export const skills = cardOf('skills');

export const name = hero.name;
export const links = cardOf('social').links;

/** Puts neighbouring items with the same heading together. */
function grouped<T>(items: T[], headingOf: (item: T) => string, pageOf: (item: T) => Page) {
  const groups: { heading: string; pages: Page[] }[] = [];
  for (const item of items) {
    const heading = headingOf(item);
    if (groups.at(-1)?.heading !== heading) groups.push({ heading, pages: [] });
    groups.at(-1)!.pages.push(pageOf(item));
  }
  return groups;
}

export const SECTIONS = ['about', 'experience', 'education', 'projects', 'skills', 'certifications'] as const;
export type Section = (typeof SECTIONS)[number];

export const folders: Record<Section, Folder> = {
  about: {
    tab: about.label,
    cover: '#e8b13e',
    back: '#d9a53a',
    tabAt: 'start',
    groups: [
      {
        pages: [
          { row: about.title, title: about.title, place: hero.subtitle, points: about.bio },
          { row: 'Things I believe', title: 'Things I believe', points: about.beliefs },
          { row: 'Hobbies', title: 'Hobbies', points: about.hobbies },
        ],
      },
    ],
  },
  experience: {
    tab: experience.label,
    cover: '#c24432',
    back: '#b5402f',
    tabAt: 'center',
    groups: grouped(
      experience.roles,
      (r) => r.company,
      (r) => ({
        row: r.role,
        when: r.dates,
        title: r.role,
        place: [r.company, r.division, r.groupSubtitle].filter(Boolean).join(', '),
        points: r.impact,
        foot: r.skills.map((s) => s.name).join(', '),
      }),
    ),
  },
  education: {
    tab: education.label,
    cover: '#32689a',
    back: '#2f6190',
    tabAt: 'end',
    groups: grouped(
      education.entries,
      (e) => e.institution,
      (e) => ({
        row: e.degree,
        when: e.dates,
        title: e.degree,
        place: e.institution,
        points: e.details,
        foot: `${e.modulesLabel ?? 'Key Modules'}: ${e.modules.join(', ')}`,
      }),
    ),
  },
  projects: {
    tab: projects.label,
    cover: '#ec772f',
    back: '#dd6f2c',
    tabAt: 'start',
    groups: [
      {
        pages: projects.items.map((p) => ({
          row: p.title,
          title: p.title,
          place: p.grade && `Grade Achieved: ${p.grade}`,
          points: p.summary,
          more: p.challenges && { title: 'Challenges I faced and how I overcame them', points: p.challenges },
          foot: p.stack.map((s) => s.name).join(', '),
          links: p.links,
        })),
      },
    ],
  },
  skills: { tab: skills.label, cover: '#418661', back: '#3d7d5b', tabAt: 'center', groups: [] },
  certifications: {
    tab: certifications.label,
    cover: '#99c0d2',
    back: '#8fb3c4',
    tabAt: 'end',
    groups: grouped(
      certifications.certs,
      (c) => c.issuer,
      (c) => ({
        row: c.name,
        when: c.date,
        title: c.name,
        place: c.issuer,
        points: [c.takeaway],
        links: c.href ? [{ label: 'View certificate', href: c.href }] : undefined,
      }),
    ),
  },
};
