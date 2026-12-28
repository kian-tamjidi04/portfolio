import portrait from '../briefcase/portrait.webp';
import { aboutMe, folders, name, skills, subtitle } from '../briefcase/pages';
import type { Page, Section } from '../briefcase/pages';
import { portfolioCards } from '../content';

/*
 * What each card holds on a phone, one item to a screen. The text all comes from src/content.ts. Only
 * the phone's own choices are here: which projects, what the dock calls them, and what stands out.
 */

export interface Item {
  /** What the dock and the menu call it. */
  name: string;
  /** The dock's second line. */
  detail?: string;
  title: string;
  /** The muted line under the title. */
  under?: string;
  picture?: { src: string; alt: string };
  points: string[];
  /** Labelled facts, after the text. */
  facts?: { label: string; value: string }[];
  more?: { title: string; points: string[] };
  foot?: string;
  links?: { label: string; href: string }[];
}

const about = portfolioCards.find((card) => card.type === 'about')!;
const projects = portfolioCards.find((card) => card.type === 'projects')!;

const itemOf = (page: Page, name: string, detail?: string): Item => ({
  name,
  detail,
  title: page.title,
  under: page.place,
  points: page.points,
  more: page.more,
  foot: page.foot,
  links: page.links,
});

/** Every page of a folder, called by its company, school or issuer, and dated. */
const dated = (section: Section) =>
  folders[section].groups.flatMap(({ heading, pages }) =>
    pages.map((page) => itemOf(page, heading ?? page.title, page.when)),
  );

/** The projects shown on a phone, in order, by their id in content.ts. */
const CHOSEN = [
  ['project-06', 'XR Game'],
  ['project-02', '2nd Year Project'],
  ['project-04', 'Ticketing Website'],
];

export const ITEMS: Record<Section, Item[]> = {
  about: [
    {
      name,
      detail: subtitle,
      title: name,
      under: subtitle,
      picture: { src: portrait, alt: `Portrait of ${name}` },
      points: [],
      facts: about.facts,
    },
    { name: aboutMe.title, title: aboutMe.title, points: aboutMe.bio },
    { name: 'Hobbies', title: 'Hobbies', points: about.hobbies, facts: aboutMe.favourites },
  ],
  experience: dated('experience'),
  education: dated('education'),
  projects: CHOSEN.map(([id, called]) => {
    // The folder's pages are in the same order as the projects
    const page = folders.projects.groups[0].pages[projects.items.findIndex((item) => item.id === id)];
    return itemOf(page, called, page.place);
  }),
  // These share a single page, so only their names and words are used
  skills: skills.categories.map(({ label, items }) => ({ name: label, title: label, points: items })),
  certifications: dated('certifications'),
};

interface Look {
  /** The section's colour on paper, for its name, key phrases and links. */
  accent: string;
  /** The dock's metal, as a gradient. */
  sheen: string;
  /** Dark metals have a lighter grip and a fainter highlight. */
  dark?: boolean;
  /** Set in bold wherever they come up in the section's text, word for word. */
  phrases: string[];
}

const sheen = (light: string, base: string, mid: string) =>
  `linear-gradient(118deg, ${light}, ${base} 34%, ${mid} 60%, ${base})`;

export const LOOKS: Record<Section, Look> = {
  about: {
    accent: '#6b4e16',
    sheen: sheen('#e2cca5', '#d4b379', '#dec497'),
    phrases: [
      'people actually want to use',
      'how software feels',
      'jazz on my sax',
      'new food spots',
      'coffee in the sun',
    ],
  },
  experience: {
    accent: '#3c5158',
    sheen: sheen('#d1d9db', '#bac7ca', '#cad4d6'),
    phrases: [
      'in 24 hours',
      '8 hours weekly',
      'cutting data entry time by 95%',
      'Interviewed charity coordinators',
      'production-ready components',
      'improving stakeholder engagement',
      'reducing design QA bottlenecks',
      '140,000 UBS employees',
      'cutting ticket volume by 12%',
      'Redesigned the mobile app',
      "increase an app's paid subscriber count by 20%",
      'top 1% of 2,500+ attendees',
    ],
  },
  education: {
    accent: '#37383d',
    sheen: sheen('#595a5e', '#3b3c41', '#4f5054'),
    dark: true,
    phrases: ['First Class (1:1)', 'over 73%', 'multiple gigs', 'Head Boy', 'Lead saxophonist'],
  },
  projects: {
    accent: '#22344f',
    sheen: sheen('#48576d', '#263853', '#3d4c64'),
    dark: true,
    phrases: [
      '2.5k employees',
      'interest from multiple divisions',
      'brief from Dorset Software',
      'overall first',
      'significant quantity of heuristic design towards usability',
    ],
  },
  skills: {
    accent: '#7a3d28',
    sheen: sheen('#c9a393', '#af765f', '#c19583'),
    phrases: [],
  },
  certifications: {
    accent: '#4b4f55',
    sheen: sheen('#e9eaeb', '#dfe0e1', '#e6e7e7'),
    phrases: [
      'entire UX flow',
      'a mobile app whilst at UBS',
      'streaming, prompt caching and MCP clients/servers',
      'leverage skills',
      'strong understanding of core AI concepts',
    ],
  },
};
