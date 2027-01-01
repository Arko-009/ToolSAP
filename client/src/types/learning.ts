// Type definitions for learning content
export interface LearningCategory {
  id: string;
  title: string;
  slug: string;
  description: string;
  icon: string;
  lessonCount: number;
  status: 'available' | 'coming-soon';
  order: number;
}

export interface LearningDomain {
  id: string;
  title: string;
  slug: string;
  description: string;
  subtitle?: string;
  icon: string;
  categories: LearningCategory[];
  status: 'available' | 'coming-soon';
  badge?: string;
  level?: string;
  highlights?: string[];
  accentColor?: string;
  order?: number;
  customFooterCount?: string;
  customCta?: string;
  href?: string;
}

export interface Lesson {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  domainSlug: string;
  description: string;
  duration: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  order: number;
  status: 'available' | 'coming-soon';
  objectives: string[];
  relatedTools: string[];
  relatedLessons: string[];
  seo: SEOMetadata;
}

export interface SEOMetadata {
  title: string;
  description: string;
  keywords?: string[];
  canonical?: string;
  ogImage?: string;
}

export interface LearningPath {
  id: string;
  title: string;
  description: string;
  steps: LearningPathStep[];
}

export interface LearningPathStep {
  id: string;
  title: string;
  description: string;
  icon: string;
  status: 'completed' | 'current' | 'upcoming';
}

// ── 4-Pillar Learning Hub Architecture ───────────────────────────────────────

export type LearningPillarId = 'roadmaps' | 'courses' | 'mcq-tests' | 'interviews';

export interface LearningPillar {
  id: LearningPillarId;
  title: string;
  subtitle: string;
  metaLabel: string;
  icon: string;
  to: string;
  status: 'available' | 'coming-soon';
  accent: 'emerald' | 'sky' | 'indigo' | 'amber';
}

// ── Data-Driven Interactive Lesson Schema ────────────────────────────────────

export type InteractivePlaygroundTool =
  | 'xpath-tester'
  | 'xml-validator'
  | 'xml-to-xsd'
  | 'xslt-generator'
  | 'groovy-tester';

export interface InteractiveFlowNode {
  id: string;
  label: string;
  role: string;
  headersDelta?: Record<string, string>;
  propertiesDelta?: Record<string, string>;
  bodySnippet?: string;
  note: string;
}

export type InteractiveLessonBlock =
  | {
      type: 'concept';
      heading: string;
      body: string;
      callout?: {
        variant: 'sap-why' | 'common-mistake' | 'tip';
        title: string;
        text: string;
      };
    }
  | {
      type: 'interactive-flow';
      title: string;
      description?: string;
      nodes: InteractiveFlowNode[];
    }
  | {
      type: 'comparison-table';
      title: string;
      headers: string[];
      rows: string[][];
    }
  | {
      type: 'live-lab';
      title: string;
      instructions: string;
      tool: InteractivePlaygroundTool;
      starterInput: string;
      starterExpression?: string;
      expectedHint?: string;
    }
  | {
      type: 'quick-check';
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    };

export interface InteractiveLesson extends Lesson {
  blocks: InteractiveLessonBlock[];
}

// ── MCQ Practice & Interview Prep Contracts ──────────────────────────────────

export type McqDifficultyLevel = 'easy' | 'medium' | 'hardcore' | 'professionals';

export interface McqQuestion {
  id: string;
  domainSlug: string;
  topic: string;
  difficulty: McqDifficultyLevel | 'beginner' | 'intermediate' | 'advanced';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  relatedToolSlug?: InteractivePlaygroundTool;
}

export interface McqTestPack {
  id: string;
  slug: string;
  title: string;
  description: string;
  domainSlug: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMinutes: number;
  status: 'available' | 'coming-soon';
  questions: McqQuestion[];
}

export interface InterviewQuestion {
  id: string;
  domainSlug: string;
  topic: string;
  level: 'junior' | 'mid' | 'senior';
  question: string;
  conciseAnswer: string;
  interviewerNote: string;
  relatedToolSlug?: InteractivePlaygroundTool;
}
