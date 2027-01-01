import type { McqQuestion, McqDifficultyLevel } from '@/types/learning';

export const MAX_SESSION_QUESTIONS = 20;

export const MCQ_QUESTION_COUNT_PRESETS = [20, 50, 70] as const;

/**
 * Returns clean question-count choices (20, 50, 70) when the pool has questions.
 */
export function getAvailableQuestionCounts(poolLength: number): number[] {
  if (poolLength <= 0) return [];
  return [...MCQ_QUESTION_COUNT_PRESETS];
}

export type McqDifficultyFilter = 'all' | McqDifficultyLevel;

export const MCQ_DIFFICULTY_OPTIONS: { value: McqDifficultyFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hardcore', label: 'Hardcore' },
  { value: 'professionals', label: 'Professionals' },
];

export function normalizeDifficulty(raw: McqQuestion['difficulty']): McqDifficultyLevel {
  switch (raw) {
    case 'easy':
    case 'beginner':
      return 'easy';
    case 'medium':
    case 'intermediate':
      return 'medium';
    case 'hardcore':
    case 'advanced':
      return 'hardcore';
    case 'professionals':
      return 'professionals';
    default:
      return 'medium';
  }
}

export function filterQuestionsByDifficulty(
  pool: readonly McqQuestion[],
  difficulty: McqDifficultyFilter
): McqQuestion[] {
  if (difficulty === 'all') return [...pool];
  return pool.filter((q) => normalizeDifficulty(q.difficulty) === difficulty);
}

export interface McqSection {
  id: string;
  title: string;
  domainSlug: string;
  accent: 'emerald' | 'sky' | 'indigo' | 'purple' | 'amber' | 'teal';
  status: 'available' | 'coming-soon';
  upcomingTopics?: string[];
}

export interface McqPackManifest {
  id: string;
  slug: string;
  title: string;
  description: string;
  domainSlug: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMinutes: number;
  status: 'available' | 'coming-soon';
  /** Total questions currently stored in the corresponding JSON shard(s) */
  questionCount: number;
  /** Static JSON file paths under client/public/data/mcq/*.json */
  jsonPaths: string[];
}

export const mcqSections: McqSection[] = [
  {
    id: 'sec-cpi',
    title: 'SAP Integration Suite & CPI',
    domainSlug: 'integration-development',
    accent: 'emerald',
    status: 'available',
  },
  {
    id: 'sec-btp',
    title: 'SAP BTP & Cloud Architecture',
    domainSlug: 'btp-architecture',
    accent: 'sky',
    status: 'available',
  },
  {
    id: 'sec-abap',
    title: 'ABAP & Modern Backend',
    domainSlug: 'abap-development',
    accent: 'indigo',
    status: 'coming-soon',
    upcomingTopics: ['Clean ABAP & Data Dictionary', 'CDS Views & Annotations', 'ABAP RAP Behavior'],
  },
  {
    id: 'sec-fiori',
    title: 'SAP Fiori & UI5 Frontend',
    domainSlug: 'fiori-ui5',
    accent: 'purple',
    status: 'coming-soon',
    upcomingTopics: ['UI5 MVC & Manifest', 'Fiori Elements', 'OData V4 Binding'],
  },
  {
    id: 'sec-pipo',
    title: 'SAP PI/PO to CPI Migration',
    domainSlug: 'pipo-migration',
    accent: 'amber',
    status: 'coming-soon',
    upcomingTopics: ['ESR to CPI Object Mapping', 'Adapter Conversion', 'Java UDF to Groovy'],
  },
  {
    id: 'sec-mm',
    title: 'SAP MM & Enterprise Logistics',
    domainSlug: 'sap-logistics-mm',
    accent: 'teal',
    status: 'coming-soon',
    upcomingTopics: ['Procure-to-Pay (P2P)', 'Goods Movement (MIGO)', 'B2B EDI & IDocs'],
  },
];

export const mcqPackManifests: McqPackManifest[] = [
  {
    id: 'cpi-iflow-adapters',
    slug: 'cpi-iflow-architecture-adapters',
    title: 'iFlow Architecture & Adapters',
    description: 'ProcessDirect, HTTP, Cloud Connector, Content Modifier, Splitter/Gather & error handling.',
    domainSlug: 'integration-development',
    difficulty: 'intermediate',
    estimatedMinutes: 6,
    status: 'available',
    questionCount: 80,
    jsonPaths: ['/data/mcq/cpi-iflow-adapters.json'],
  },
  {
    id: 'cpi-xpath-xml',
    slug: 'cpi-xpath-xml-transformation',
    title: 'XPath, XML & Message Transformation',
    description: 'XPath 1.0 CPI router expressions, XML namespaces, XSD leading zeros & XSLT.',
    domainSlug: 'integration-development',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    status: 'available',
    questionCount: 80,
    jsonPaths: ['/data/mcq/cpi-xpath-xml.json'],
  },
  {
    id: 'cpi-groovy-security',
    slug: 'cpi-groovy-scripting-security',
    title: 'Groovy Scripting & CPI Security',
    description: 'Message object API, XmlSlurper vs XmlParser, OAuth2 & Secure Parameter Store.',
    domainSlug: 'integration-development',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    status: 'available',
    questionCount: 80,
    jsonPaths: ['/data/mcq/cpi-groovy-security.json'],
  },
  {
    id: 'btp-core-architecture',
    slug: 'btp-accounts-entitlements-connectivity',
    title: 'BTP Accounts, Entitlements & Connectivity',
    description: 'Global accounts, subaccounts, Cloud Connector trust, Destinations & XSUAA.',
    domainSlug: 'btp-architecture',
    difficulty: 'beginner',
    estimatedMinutes: 5,
    status: 'available',
    questionCount: 80,
    jsonPaths: ['/data/mcq/btp-core-architecture.json'],
  },
];

const cpiManifests = mcqPackManifests.filter((m) => m.domainSlug === 'integration-development');

export const fullIntegrationSuiteManifest: McqPackManifest = {
  id: 'cpi-full-integration-suite',
  slug: 'full-integration-suite-mcq-test',
  title: 'Full Integration Suite MCQ Test',
  description:
    'Combined randomized mock test across all SAP Integration Suite (CPI) components: iFlows, Adapters, XPath, XML/XSLT, Groovy & Security.',
  domainSlug: 'integration-development',
  difficulty: 'intermediate',
  estimatedMinutes: 20,
  status: 'available',
  questionCount: cpiManifests.reduce((sum, m) => sum + m.questionCount, 0),
  jsonPaths: cpiManifests.flatMap((m) => m.jsonPaths),
};

export function getMcqManifestBySlug(slug: string): McqPackManifest | undefined {
  if (slug === fullIntegrationSuiteManifest.slug || slug === fullIntegrationSuiteManifest.id) {
    return fullIntegrationSuiteManifest;
  }
  return mcqPackManifests.find((m) => m.slug === slug || m.id === slug);
}

export function getMcqManifestsByDomain(domainSlug: string): McqPackManifest[] {
  return mcqPackManifests.filter((m) => m.domainSlug === domainSlug);
}

// ── In-Memory Shard Cache & Unbiased Fisher-Yates Shuffling ──────────────────

const shardCache = new Map<string, McqQuestion[]>();

async function fetchShard(jsonPath: string): Promise<McqQuestion[]> {
  const cached = shardCache.get(jsonPath);
  if (cached) return cached;

  const res = await fetch(jsonPath, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Failed to load MCQ data (${res.status}) from ${jsonPath}`);
  }
  const data = (await res.json()) as McqQuestion[];
  if (!Array.isArray(data)) {
    throw new Error(`Invalid MCQ JSON format in ${jsonPath}`);
  }
  shardCache.set(jsonPath, data);
  return data;
}

export async function fetchQuestionsForManifest(manifest: McqPackManifest): Promise<McqQuestion[]> {
  const shardArrays = await Promise.all(manifest.jsonPaths.map((p) => fetchShard(p)));
  return shardArrays.flat();
}

/** In-place O(n) Fisher-Yates shuffle on a shallow copy */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Draws up to `limit` (default 20) questions using unbiased Fisher-Yates shuffling.
 * When the question bank has more than `limit` items, unseen questions (not in `previousIds`)
 * are prioritized so Reset / Retry gives a genuinely fresh question set.
 */
export function drawShuffledSessionQuestions(
  pool: readonly McqQuestion[],
  limit: number = MAX_SESSION_QUESTIONS,
  previousIds: readonly string[] = []
): McqQuestion[] {
  if (pool.length <= 1) return [...pool];

  if (pool.length <= limit) {
    const shuffled = shuffleArray(pool);
    // Avoid returning the exact same sequence when resetting small packs
    if (previousIds.length === shuffled.length && shuffled.every((q, i) => q.id === previousIds[i])) {
      shuffled.push(shuffled.shift()!);
    }
    return shuffled;
  }

  const prevSet = new Set(previousIds);
  const unseen = shuffleArray(pool.filter((q) => !prevSet.has(q.id)));
  if (unseen.length >= limit) {
    return unseen.slice(0, limit);
  }

  const remainder = shuffleArray(pool.filter((q) => prevSet.has(q.id)));
  return shuffleArray([...unseen, ...remainder.slice(0, limit - unseen.length)]);
}

