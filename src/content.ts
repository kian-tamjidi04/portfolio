export type CardType =
  | 'hero'
  | 'certifications'
  | 'social'
  | 'about'
  | 'experience'
  | 'projects'
  | 'education'
  | 'vision'
  | 'skills';

export interface CardBase {
  id: string;
  type: CardType;
  label: string;
  title: string;
  summary: string;
  nonClickable?: boolean;
}

export interface SocialLink {
  platform: string;
  handle: string;
  href: string;
  icon?: string;
}

export interface ExperienceRole {
  role: string;
  company: string;
  dates: string;
  impact: string[];
  skills: TagItem[];
  isRecent: boolean;
  logo?: string;
  badge?: string;
  groupTitle?: string;
  groupSubtitle?: string;
  groupDates?: string;
  division?: string;
}

export interface TagItem {
  name: string;
  primary?: boolean;
}

export interface ExternalLink {
  label: string;
  href: string;
}

export interface ProjectPreviewItem {
  id: string;
  title: string;
  summary: string[];
  stack: TagItem[];
  links?: ExternalLink[];
  challenges?: string[];
  grade?: string;
  /** Renders a non-interactive "Figma coming soon" action alongside any links. */
  figmaComingSoon?: boolean;
}

export interface CertItem {
  name: string;
  issuer: string;
  date: string;
  icon: string;
  takeaway: string;
  href?: string;
  /** A picture of the certificate, 4:3. */
  image?: string;
}

export interface EducationEntry {
  degree: string;
  institution: string;
  dates: string;
  details: string[];
  modules: string[];
  /** Heading above the module tags. Defaults to "Key Modules". */
  modulesLabel?: string;
  isRecent?: boolean;
}

export interface SkillCategory {
  label: string;
  items: string[];
}

export interface HeroCard extends CardBase {
  type: 'hero';
  name: string;
  subtitle: string;
  /** Shown under the name on the briefcase's first screen. */
  role: string;
}

export interface CertificationsCard extends CardBase {
  type: 'certifications';
  certs: CertItem[];
}

export interface SocialCard extends CardBase {
  type: 'social';
  links: SocialLink[];
}

export interface AboutCard extends CardBase {
  type: 'about';
  bio: string[];
  beliefs: string[];
  hobbies: string[];
  /** Shown under the portrait on a phone. */
  facts: { label: string; value: string }[];
  /** Shown with the hobbies on a phone. */
  favourites: { label: string; value: string }[];
  /** Shown on the briefcase's luggage tag. */
  tag: {
    title: string;
    text: string;
    stamps: { picture: 'coffee' | 'record'; label: string; value: string }[];
  };
}

export interface ExperienceCard extends CardBase {
  type: 'experience';
  roles: ExperienceRole[];
}

export interface ProjectsCard extends CardBase {
  type: 'projects';
  items: ProjectPreviewItem[];
}

export interface EducationCard extends CardBase {
  type: 'education';
  entries: EducationEntry[];
}

export interface VisionCard extends CardBase {
  type: 'vision';
  body: string[];
  goals: string[];
}

export interface SkillsCard extends CardBase {
  type: 'skills';
  intro: string;
  categories: SkillCategory[];
}

export type PortfolioCard =
  | HeroCard
  | CertificationsCard
  | SocialCard
  | AboutCard
  | ExperienceCard
  | ProjectsCard
  | EducationCard
  | VisionCard
  | SkillsCard;

export const portfolioCards: PortfolioCard[] = [
  {
    id: 'hero',
    type: 'hero',
    label: 'Intro',
    title: 'Kian Tamjidi',
    summary: 'Computer Science Student · Software Engineer · Aspiring Product Designer',
    nonClickable: true,
    name: 'Kian Tamjidi',
    subtitle: 'Design Engineer',
    role: 'Design Engineer',
  },
  {
    id: 'about',
    type: 'about',
    label: 'About',
    title: 'Who am I?',
    summary: 'Product-minded engineer focused on useful, durable interfaces.',
    bio: [
      'Hi! I\'m Kian, a Computer Science student excited about building things people actually want to use.',
      'I work at the intersection of engineering and design - I care as much about how software feels as how it works.',
      'Take a look around to learn a little more about me; feel free to reach out via the social card below!',
    ],
    beliefs: [
      '"Fail early, fail often, but always fail forward" - John C. Maxwell',
      '"While great art makes you wonder, great design makes things clear" - John Maeda',
      '"Anyone can make the simple complicated. Creativity is making the complicated simple" - Charles Mingus',
      '"Stay hungry, stay foolish" - Steve Jobs'
    ],
    hobbies: [
      'Listening to and/or playing jazz on my sax',
      'Exploring new food spots',
      'Enjoying (at least one) coffee in the sun',
    ],
    facts: [
      { label: 'Occupation', value: 'Computer Science Finalist' },
      { label: 'Graduation', value: 'Summer ’27' },
      { label: 'Area of Interest', value: 'Frontend Engineering and UX Design' },
    ],
    favourites: [
      { label: 'Favourite Quote', value: 'Stay hungry, stay foolish' },
      { label: 'Favourite Coffee', value: 'Saffron latte' },
      { label: 'Deep Work album', value: 'Nitrous by Don Toliver' },
      { label: 'Go-to food spot', value: 'Berenjak' },
    ],
    tag: {
      title: 'Hi! I\'m Kian',
      text: 'A Computer Science finalist, working at the intersection of engineering and design. Look around to learn more about me!',
      stamps: [
        { picture: 'coffee', label: 'Favourite Coffee', value: 'Saffron Latte' },
        { picture: 'record', label: 'Deep Work album', value: 'Nitrous, Don Toliver' },
      ],
    },
  },
  {
    id: 'social',
    type: 'social',
    label: 'Social',
    title: 'How to get in touch',
    summary: 'Find me across the platforms where I build and share.',
    links: [
      {
        platform: 'GitHub',
        handle: '@kian-tamjidi04',
        href: 'https://github.com/kian-tamjidi04',
        icon: './github.svg',
      },
      {
        platform: 'LinkedIn',
        handle: '/in/kian-tamjidi',
        href: 'https://www.linkedin.com/in/kian-tamjidi',
        icon: './linkedin.svg',
      },
      {
        platform: 'Email',
        handle: 'kian.tamjidi2004@gmail.com',
        href: 'mailto:kian.tamjidi2004@gmail.com',
      },
    ],
  },
  {
    id: 'experience',
    type: 'experience',
    label: 'Experience',
    title: "Where I've worked",
    summary: 'Teams where I shipped measurable improvements across product and UX.',
    roles: [
      {
        role: 'Code for Good Hackathon',
        company: 'JPMorganChase',
        dates: 'Oct 2026',
        impact: [
          "Led frontend design and development with React, Claude Code and Figma MCP in a team of 3, building a full-stack platform in 24 hours to save coordinators at the Glasgow Children's Hospital Charity an estimated 8 hours weekly.",
          'Developed an LLM pipeline that converts unstructured NHS data into journey records, cutting data entry time by 95%.',
          'Interviewed charity coordinators to uncover pain points and shape user-centered design decisions, presenting the final solution to both technical and non-technical panels.',
        ],
        skills: [
          { name: 'React', primary: true },
          { name: 'Figma', primary: true },
          { name: 'Claude Code', primary: true },
          { name: 'TypeScript', primary: true },
          { name: 'Supabase', primary: true },
          { name: 'Communication' },
          { name: 'Time Management' },
          { name: 'Resilience' },
          { name: 'Presentation' },
          { name: 'User Interviews' },
        ],
        isRecent: false,
        logo: './JPMC.svg',
      },
      {
        role: 'UX Designer and Creative Technologist',
        company: 'UBS',
        dates: 'Jun 2026 - Aug 2026',
        impact: [
          'Designed production-ready components within the ampliFi and NEMO design systems in Figma.',
          'Developed high-fidelity, data-driven interactive prototypes using AI-assisted workflows to bridge the gap between Figma designs and frontend implementations, improving stakeholder engagement and feedback during usability testing.',
          'Created custom agentic skills to validate UI component compliance, reducing design QA bottlenecks and accelerating the design-to-development handoff.',
        ],
        skills: [
          { name: 'Figma', primary: true },
          { name: 'Design Systems', primary: true },
          { name: 'React', primary: true },
          { name: 'Astro', primary: true },
          { name: 'HTML', primary: true },
          { name: 'CSS', primary: true },
          { name: 'UX Design', primary: true },
          { name: 'Agent Skills', primary: true },
          { name: 'Critical Thinking' },
          { name: 'Creativity' },
        ],
        isRecent: false,
        logo: './UBS.svg',
        groupSubtitle: 'GOTO Technology Placement Programme',
        groupDates: 'Jun 2025 - Aug 2026',
        division: 'Group Finance Technology',
      },
      {
        role: 'Frontend Engineer and Designer',
        company: 'UBS',
        dates: 'Jun 2025 - Jun 2026',
        impact: [
          'Maintained a self-support website for 140,000 UBS employees, seeing 347M+ site visits in Q1 2026.',
          'Prototyped and deployed an upgraded internal chatbot and gamified dashboards, cutting ticket volume by 12%.',
          'Redesigned the mobile app from the ground up, collaborating with developers, business analysts and users to understand pain points.',
        ],
        skills: [
          { name: 'React', primary: true },
          { name: 'TypeScript', primary: true },
          { name: 'Angular', primary: true },
          { name: 'Figma', primary: true },
          { name: 'HTML', primary: true },
          { name: 'CSS', primary: true },
          { name: 'UX Design', primary: true },
          { name: 'Communication' },
          { name: 'Adaptability' },
          { name: 'Innovation' }
        ],
        isRecent: false,
        logo: './UBS.svg',
        division: 'End User Services',
      },
      {
        role: 'IEUK Tech Stream',
        company: 'Bright Network',
        dates: 'Jun 2024',
        impact: [
          "Delivered a strategic presentation, emulating the role of a product manager, aiming to increase an app's paid subscriber count by 20%.",
          'Selected in the top 1% of 2,500+ attendees at IEUK for an exclusive BT Group event in recognition of outstanding contribution across workshops spanning data science and software engineering.',
        ],
        skills: [{ name: 'MS PowerPoint', primary: true }, { name: 'Collaboration' }, { name: 'Communication' }, { name: 'Research' }],
        isRecent: false,
        logo: './bright_network.svg',
      },
    ],
  },
  {
    id: 'education',
    type: 'education',
    label: 'Education',
    title: "Where I've studied",
    summary: 'Formal foundations in computing, design, and systems thinking.',
    entries: [
      {
        degree: 'BSc Computer Science with Intercalated Year',
        institution: 'University of Warwick',
        dates: '2023 - 2027',
        details: [
          'Achieved First Class (1:1) in my first two years, averaging over 73%.',
          'Member of the University Small Band, playing multiple gigs throughout the year for paying clients.',
        ],
        modules: ['Data Structures & Algorithms', 'Artificial Intelligence', 'Formal Languages', 'Software Engineering', 'Database Systems', 'Operating Systems and Computer Networks', 'Data Analytics'],
        isRecent: true,
      },
      {
        degree: 'A Levels',
        institution: 'Hill House School',
        dates: '2021 - 2023',
        details: [
          'Selected as Head Boy, organising a team of 10+ prefects and delivering a speech to 200+ attendees.',
          'Lead saxophonist in Jazz Orchestra and member of student-led Jazz Quartet.',
        ],
        modules: ['Further Mathematics (A*)', 'Mathematics (A*)', 'Computer Science (A*)', 'Music (A)'],
        modulesLabel: 'Subjects',
      },
    ],
  },
  {
    id: 'certifications',
    type: 'certifications',
    label: 'Certifications',
    title: "What I've earnt",
    summary: 'Verified skills across cloud, AI, and engineering.',
    certs: [
      {
        name: 'UX Design Professional Certificate',
        issuer: 'Google',
        date: 'July 2026',
        takeaway: 'Developed a strong understanding of the entire UX flow, from conducting user research and paper prototyping for quick feedback, to lo-fi and hi-fi digital prototypes using Figma. Applied those skills to create interactive prototypes for a mobile app whilst at UBS and case studies within the course.',
        icon: './google.svg',
        href: 'https://www.credly.com/badges/33fa41fe-1484-4f57-8d33-5deb050fe535/print',
        image: './certificates/ux-design.webp',
      },
      {
        name: 'Claude with the Anthropic API',
        issuer: 'Anthropic',
        date: 'May 2026',
        takeaway: 'Developed skills in RAG, workflows and agentic system design patterns, coding directly with the Anthropic Python SDK to apply streaming, prompt caching and MCP clients/servers.',
        icon: './anthopic.svg',
        href: 'https://verify.skilljar.com/c/7va2hyn27pbc',
        image: './certificates/claude-api.webp',
      },
      {
        name: 'Introduction to Agent Skills',
        issuer: 'Anthropic',
        date: 'March 2026',
        takeaway: 'Understood how to leverage skills when coding with agentic tools, alongside fundamentals of tools such as MCP servers, hooks and subagents.',
        icon: './anthopic.svg',
        href: 'https://verify.skilljar.com/c/vfivdrrbzr6k',
        image: './certificates/agent-skills.webp',
      },
      {
        name: 'AI-900 Azure AI Fundamentals',
        issuer: 'Microsoft',
        date: 'September 2025',
        takeaway: 'Gained a strong understanding of core AI concepts and how they relate to Microsoft Azure, including Generative AI, Natural Language Processing, Computer Vision and Responsible AI.',
        icon: './microsoft.svg',
        href: 'https://learn.microsoft.com/en-gb/users/kiantamjidi-3551/credentials/483a5f4134a7964f?ref=https%3A%2F%2Fwww.linkedin.com%2F',
        image: './certificates/azure-ai-fundamentals.webp',
      },
    ],
  },
  {
    id: 'skills',
    type: 'skills',
    label: 'Skills',
    title: 'What I use',
    summary: 'Languages, tools, and the practices that connect them.',
    intro:
      "I'm a tool-agnostic engineer - I cultivate an adaptable mindset to pick up new tools quickly. Here are the skills I'm actively developing:",
    categories: [
      {
        label: 'Languages and Frameworks',
        items: ['TypeScript', 'Python', 'JavaScript', 'SQL', 'HTML / CSS', 'React', 'Angular', 'Java', 'Swift / SwiftUI'],
      },
      {
        label: 'Soft Skills',
        items: ['Quick Learner', 'Time Management', 'Critical Thinking', 'Attention to Detail', 'Adaptability'],
      },
      {
        label: 'Design',
        items: ['Figma', 'Prototyping', 'Design Systems', 'Wireframing', 'User-centred design', 'User Experience'],
      },
      {
        label: 'AI Tools',
        items: ['Claude Code', 'Figma MCP', 'GitHub Copilot', 'Figma Make', 'OpenAI/Anthropic API'],
      },
    ],
  },
  {
    id: 'projects',
    type: 'projects',
    label: 'Projects',
    title: 'What I build',
    summary: 'Selected experiments, products, and systems in progress.',
    items: [
      {
        id: 'project-02',
        title: 'Traffic Junction Simulator',
        summary: [
          'Led a group of 6 students as project manager to execute a full-stack junction modelling application, based on a brief from Dorset Software.',
          'Designed the UI using paper prototyping and iteratively improved the UI with the frontend subteam.',
          'Oversaw project management using a kanban methodology, achieving an overall first for the project.',
        ],
        stack: [{ name: 'React', primary: true }, { name: 'Java', primary: true }, { name: 'Spring Boot', primary: true }, { name: 'Version Control', primary: true }, { name: 'Test-Driven Development', primary: true }, { name: 'Project Management' }, { name: 'Leadership' }, { name: 'Kanban' }, { name: 'Gantt Charts' },],
        challenges: [
          'The main challenge was non-technical - keeping six people aligned when priorities and working styles clashed.',
          'I had to learn quickly how to have direct conversations about progress without killing team morale and momentum.',
        ],
        links: [{ label: 'GitHub', href: 'https://github.com/ascomlexicon/junction-model' }],
        grade: '70%'
      },
      {
        id: 'project-03',
        title: 'Intrusion Detection System',
        summary: [
          'Engineered a multithreaded packet sniffing system in C to analyse network traffic.',
          'Ensured strict memory safety by utilising Valgrind to verify zero memory leaks upon execution.',
          'Added mutex locks to prevent race conditions and deadlocks.',
        ],
        stack: [{ name: 'C', primary: true }, { name: 'Multithreading', primary: true }, { name: 'pthreads', primary: true }, { name: 'Resilience' }, { name: 'Efficiency' }],
        challenges: [
          'Translating a working single-threaded design into a concurrent, race-condition-safe system required a complete rethink of state management.',
          'While the lectures had laid the fundamentals, this only took me so far, and so this project required strong perseverance.',
        ],
        grade: '89%'
      },
      {
        id: 'project-07',
        title: 'Daily UI Challenge',
        summary: [
          'Working through daily UI prompts to sharpen my design eye.',
          'Researching best practices on Dribbble and Mobbin, then building hi-fi prototypes in Figma to put them into practice.',
          'Using AI tools to ideate mock content, keeping my focus on design structure and visual decisions.',
        ],
        stack: [{ name: 'Figma Design', primary: true }, { name: 'Prototyping', primary: true }, { name: 'Prompt Engineering', primary: true }, { name: 'Claude', primary: true }, { name: 'UX Design' }],
        challenges: [
          'Early on I kept designing what I thought looked good rather than what made sense for the user.',
          'Studying references on Dribbble and Mobbin helped me understand the gap - I now start with the flow before touching aesthetics.',
        ],
        figmaComingSoon: true
      },
      {
        id: 'project-06',
        title: 'Binary Options XR Trading Simulator Game',
        summary: [
          'Developed a game for the Apple Vision Pro that allowed users to buy/sell tech stocks based on historical data.',
          'Presented the application at UBS Digital Day in London to 2.5k employees from across the bank.',
          'Received interest from multiple divisions across the bank about deploying the technology within their own teams.',
        ],
        stack: [{ name: 'MR / XR', primary: true }, { name: 'Swift', primary: true }, { name: 'visionOS', primary: true }, { name: 'AI-assisted development', primary: true }, { name: 'Blender', primary: true }, { name: 'Reality Composer Pro', primary: true }],
        challenges: [
          'I had three weeks to learn visionOS and RealityKit from scratch, build a working MVP, and present it at a bank-wide event in London.',
          'Strong time management and optimising my learning with AI tools got me there.',
        ]
      },
      {
        id: 'project-01',
        title: 'AI Connect 4',
        summary: [
          'Implemented the minimax adversarial search algorithm in Python 3, applying concepts from lectures to development.',
          'Optimised my code through the use of alpha-beta pruning.',
          'Evaluated algorithm performance by tracking expanded nodes and pruning frequency across varying board sizes and win conditions.',
        ],
        stack: [{ name: 'Python', primary: true }, { name: 'Minimax', primary: true }, { name: 'Adversarial Search', primary: true }],
        challenges: [
          'During testing, what I thought were successful implementations were very inefficient at first, often running for too long before seeing erroneous results.',
          'This project taught me the value of stepping back from the code entirely, reasoning through an algorithm abstractly, then returning to my computer.',
          'That shift alone cut my debugging time significantly, improving my productivity and results.',
        ],
        grade: '74%'
      },
      {
        id: 'project-08',
        title: 'Music Practice App',
        summary: [
          'Built a gamified mobile app for musicians to log practice sessions, encouraging improved practice habits.',
          'Conducted market research and user interviews prior to design and development.',
          'Fully documented as part of the A Level Computer Science qualification and used as an exemplar project for future year groups.',
        ],
        stack: [{ name: 'Swift / SwiftUI', primary: true }, { name: 'iOS', primary: true }, { name: 'Mobile Development', primary: true }, { name: 'Project Management' }, { name: 'UX Research' }],
        links: [{ label: 'GitHub', href: 'https://github.com/kian-tamjidi04/MusicApp' }],
        challenges: [
          'Beyond building a working app, I had to conduct and document market research, usability testing, and system design to a professional standard.',
          'It taught me that shipping software is the smallest part of building a product, something reiterated on my Industrial Placement at UBS.',
        ],
        grade: '100%'
      },
      {
        id: 'project-04',
        title: 'Full-Stack Ticketing Web Application',
        summary: [
          'Designed and implemented a web app for users to purchase tickets for various events.',
          'Implemented secure user registration and role-based authentication for superusers and general attendees.',
          'Highlighted for a "significant quantity of heuristic design towards usability".',
        ],
        stack: [{ name: 'Python', primary: true }, { name: 'Flask', primary: true }, { name: 'SQLAlchemy', primary: true }, { name: 'Web Design', primary: true }, { name: 'Jinja', primary: true }, { name: 'JavaScript', primary: true }, { name: 'HTML / CSS', primary: true }, { name: 'UX / UI', primary: true }, { name: 'Bootstrap 5', primary: true }],
        challenges: [
          'I had prior experience with HTML, however learning industry standard Bootstrap and Jinja were new to me.',
          'Thankfully, the lecture content was comprehensive and the lab tutors helped with my questions.',
          'Ensuring my codebase was elegant as well as functionally sound was key to not getting overwhelmed by the project scope.',
        ],
        grade: '84%'
      },
      {
        id: 'project-05',
        title: 'Custom Java Interpreter',
        summary: [
          'Developed a custom lexer, parser and interpreter using JavaCC.',
          'Engineered the system to validate positive linear arithmetic, evaluate conditional step instructions and detect invalid programs.',
          'Decoded JavaCC exceptions to build a robust error-reporting system that accurately flags syntax violations.',
        ],
        stack: [{ name: 'JavaCC', primary: true }, { name: 'Parser', primary: true }, { name: 'Semantic Analysis', primary: true }, { name: 'Exception Handling', primary: true }, { name: 'Time Management' }],
        challenges: [
          'This coursework was placed at the end of Year 2 Term 2, when I also had 2 other difficult module courseworks to complete.',
          'In order to excel, I had to effectively manage my time and optimise my learning, seeking advice from older students which was invaluable.',
        ],
        grade: '83%'
      },
    ],
  },
  {
    id: 'vision',
    type: 'vision',
    label: 'Vision',
    title: "Where I'm going",
    summary: 'What I want to build, and the kind of work that drives me forward.',
    body: [
      "My favourite version of a project is one where I go from the rough idea to a shipped product. I care about the gap between 'technically works' and 'actually good to use' - and I want to keep closing it."
    ],
    goals: [
      'Expand my skills in UX and product design, connecting with professionals from various backgrounds.',
      'Build fluency in AI-first products - understanding not just how to use the tools, but how to design experiences around them that genuinely change how people work.',
      'Ship products that measurably improve how people work, interact and live.',
    ],
  },
];
