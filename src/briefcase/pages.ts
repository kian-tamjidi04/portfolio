import { portfolioCards } from '../content';
import type { CardType, ExternalLink, PortfolioCard } from '../content';

/*
 * Lays the live site's text (src/content.ts) out as folder pages. No copy is written here, apart
 * from the heading over the favourites.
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
  /** A mark out of a hundred, written on the page in red pen. */
  grade?: string;
  points: string[];
  /** A second list under its own heading. */
  more?: { title: string; points: string[] };
  foot?: string;
  links?: ExternalLink[];
  /** A picture clipped to the page, and where it leads. */
  print?: { src: string; href: string };
}

export interface Folder {
  tab: string;
  /** The front cover's colour, as in the 3D model. */
  cover: string;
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

export const subtitle = hero.subtitle;
/** What goes under the name on the first screen. */
export const role = hero.role;

/** What the luggage tag says. */
export const tag = about.tag;

/** What the phone's About card says. The bio's last line is left out, as it points to a card on the live page. */
export const aboutMe = { title: about.title, bio: about.bio.slice(0, -1), favourites: about.favourites };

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
    groups: [
      {
        pages: [
          { row: about.title, title: about.title, place: hero.subtitle, points: aboutMe.bio },
          {
            row: 'Favourites',
            title: 'Favourites',
            points: about.favourites.map(({ label, value }) => `${label}: ${value}`),
          },
        ],
      },
    ],
  },
  experience: {
    tab: experience.label,
    cover: '#c24432',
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
    groups: [
      {
        pages: projects.items.map((p) => ({
          row: p.title,
          title: p.title,
          grade: p.grade,
          points: p.summary,
          more: p.challenges && { title: 'Challenges I faced and how I overcame them', points: p.challenges },
          foot: p.stack.map((s) => s.name).join(', '),
          links: p.links,
        })),
      },
    ],
  },
  skills: { tab: skills.label, cover: '#418661', groups: [] },
  certifications: {
    tab: certifications.label,
    cover: '#99c0d2',
    groups: grouped(
      certifications.certs,
      (c) => c.issuer,
      (c) => ({
        row: c.name,
        when: c.date,
        title: c.name,
        place: c.issuer,
        points: [c.takeaway],
        print: c.image && c.href ? { src: c.image, href: c.href } : undefined,
      }),
    ),
  },
};
