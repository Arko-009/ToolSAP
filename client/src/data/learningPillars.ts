import type { LearningPillar } from '@/types/learning';
import { mcqPackManifests } from './mcqManifest.ts';

const totalMcqQuizzes = mcqPackManifests.length;
const totalMcqQuestions = mcqPackManifests.reduce((sum, pack) => sum + pack.questionCount, 0);
const formattedMcqQuestions = totalMcqQuestions > 999 ? '999+ Qs' : `${totalMcqQuestions} Qs`;

export const learningPillars: LearningPillar[] = [
  {
    id: 'roadmaps',
    title: 'Career Roadmaps',
    subtitle: 'Visual step-by-step SAP career paths & skill milestones.',
    metaLabel: '7 Roadmaps Live',
    icon: 'Route',
    to: '/learning/roadmaps',
    status: 'available',
    accent: 'emerald',
  },
  {
    id: 'courses',
    title: 'Interactive Courses',
    subtitle: 'Visual architectures, CPI iFlows & live in-browser labs.',
    metaLabel: '6 Tracks · 44 Modules',
    icon: 'BookOpen',
    to: '#curriculum-tracks',
    status: 'available',
    accent: 'sky',
  },
  {
    id: 'mcq-tests',
    title: 'MCQ Practice Tests',
    subtitle: 'Topic-wise SAP quizzes with instant answers & rationale.',
    metaLabel: `${totalMcqQuizzes} Quizzes · ${formattedMcqQuestions}`,
    icon: 'CheckSquare',
    to: '/learning/mcq-tests',
    status: 'available',
    accent: 'indigo',
  },
  {
    id: 'interviews',
    title: 'Interview Prep',
    subtitle: 'Real production scenarios for junior to architect roles.',
    metaLabel: 'Scenario Q&A Planned',
    icon: 'Briefcase',
    to: '/learning/interviews',
    status: 'coming-soon',
    accent: 'amber',
  },
];

