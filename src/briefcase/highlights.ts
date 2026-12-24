/*
 * What the highlighter pens go over. Each phrase must appear word for word in src/content.ts:
 * one that no longer does is simply not highlighted.
 */

/** Yellow: results. */
const RESULTS = [
  'people actually want to use',
  'how software feels',
  'always fail forward',
  'great design makes things clear',
  'Creativity is making the complicated simple',
  'Stay hungry, stay foolish',
  'jazz on my sax',
  'new food spots',
  'coffee in the sun',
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
  'First Class (1:1)',
  'over 73%',
  'multiple gigs',
  'Head Boy',
  'Lead saxophonist',
  'entire UX flow',
  'a mobile app whilst at UBS',
  'streaming, prompt caching and MCP clients/servers',
  'leverage skills',
  'strong understanding of core AI concepts',
  'brief from Dorset Software',
  'overall first',
  'zero memory leaks',
  '2.5k employees',
  'interest from multiple divisions',
  'Optimised my code',
  'improved practice habits',
  'exemplar project',
  'significant quantity of heuristic design towards usability',
  'robust error-reporting system',
];

/** Blue: skills. */
const SKILLS = [
  'engineering and design',
  'frontend design and development',
  'LLM pipeline',
  'presenting the final solution',
  'design systems in Figma',
  'interactive prototypes',
  'custom agentic skills',
  'chatbot and gamified dashboards',
  'collaborating with developers, business analysts and users',
  'strategic presentation',
  'data science and software engineering',
  'University Small Band',
  'organising a team of 10+ prefects',
  'speech to 200+ attendees',
  'Jazz Quartet',
  'user research and paper prototyping',
  'RAG, workflows and agentic system design patterns',
  'Anthropic Python SDK',
  'agentic tools',
  'MCP servers, hooks and subagents',
  'Generative AI, Natural Language Processing, Computer Vision',
  'Led a group of 6 students',
  'using paper prototyping',
  'kanban methodology',
  'multithreaded packet sniffing system in C',
  'mutex locks',
  'hi-fi prototypes in Figma',
  'Apple Vision Pro',
  'minimax adversarial search algorithm',
  'alpha-beta pruning',
  'Evaluated algorithm performance',
  'market research and user interviews',
  'secure user registration and role-based authentication',
  'lexer, parser and interpreter',
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ANY = new RegExp(`(${[...RESULTS, ...SKILLS].map(escape).join('|')})`);

export interface Bit {
  text: string;
  pen?: 'result' | 'skill';
}

export function highlight(text: string): Bit[] {
  return text.split(ANY).map((bit) => ({
    text: bit,
    pen: RESULTS.includes(bit) ? 'result' : SKILLS.includes(bit) ? 'skill' : undefined,
  }));
}
