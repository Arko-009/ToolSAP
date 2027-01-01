import { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckSquare,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ChevronDown,
  Clock,
  Eye,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  Terminal,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  Send,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { SEOHead } from '@/components/common/SEOHead';
import { Container } from '@/components/layout/Container';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  MAX_SESSION_QUESTIONS,
  MCQ_DIFFICULTY_OPTIONS,
  MCQ_QUESTION_COUNT_PRESETS,
  mcqSections,
  mcqPackManifests,
  fullIntegrationSuiteManifest,
  getMcqManifestBySlug,
  getMcqManifestsByDomain,
  fetchQuestionsForManifest,
  filterQuestionsByDifficulty,
  normalizeDifficulty,
  drawShuffledSessionQuestions,
  type McqPackManifest,
  type McqDifficultyFilter,
} from '@/data/mcqManifest';
import type { McqQuestion } from '@/types/learning';

const BEST_SCORES_STORAGE_KEY = 'toolsap_mcq_best_scores_v1';

type QuizMode = 'practice' | 'exam';

interface SavedScore {
  bestPct: number;
  attempts: number;
}

function loadSavedScores(): Record<string, SavedScore> {
  try {
    const raw = localStorage.getItem(BEST_SCORES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SavedScore>) : {};
  } catch {
    return {};
  }
}

function saveTopicScore(packId: string, pct: number): Record<string, SavedScore> {
  const current = loadSavedScores();
  const prev = current[packId];
  const next: Record<string, SavedScore> = {
    ...current,
    [packId]: {
      bestPct: prev ? Math.max(prev.bestPct, pct) : pct,
      attempts: (prev?.attempts ?? 0) + 1,
    },
  };
  try {
    localStorage.setItem(BEST_SCORES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

const sectionAccentClasses: Record<
  string,
  { card: string; expandedBorder: string; iconBox: string; chip: string; chevron: string }
> = {
  emerald: {
    card: 'bg-gradient-to-r from-emerald-100/75 via-teal-50/85 to-sky-100/75 border-emerald-200/90 hover:border-emerald-300',
    expandedBorder: 'border-emerald-300 shadow-sm',
    iconBox: 'bg-white/90 text-emerald-600 border-emerald-200/80 shadow-2xs',
    chip: 'bg-white/90 text-emerald-700 border-emerald-200/90',
    chevron: 'text-emerald-600',
  },
  sky: {
    card: 'bg-gradient-to-r from-sky-100/80 via-indigo-50/80 to-cyan-100/70 border-sky-200/90 hover:border-sky-300',
    expandedBorder: 'border-sky-300 shadow-sm',
    iconBox: 'bg-white/90 text-sky-600 border-sky-200/80 shadow-2xs',
    chip: 'bg-white/90 text-sky-700 border-sky-200/90',
    chevron: 'text-sky-600',
  },
  indigo: {
    card: 'bg-gradient-to-r from-indigo-100/75 via-purple-50/80 to-pink-100/65 border-indigo-200/85 hover:border-indigo-300',
    expandedBorder: 'border-indigo-300 shadow-sm',
    iconBox: 'bg-white/90 text-indigo-600 border-indigo-200/80 shadow-2xs',
    chip: 'bg-white/90 text-indigo-700 border-indigo-200/80',
    chevron: 'text-indigo-600',
  },
  purple: {
    card: 'bg-gradient-to-r from-rose-100/70 via-fuchsia-50/80 to-violet-100/75 border-purple-200/85 hover:border-purple-300',
    expandedBorder: 'border-purple-300 shadow-sm',
    iconBox: 'bg-white/90 text-purple-600 border-purple-200/80 shadow-2xs',
    chip: 'bg-white/90 text-purple-700 border-purple-200/80',
    chevron: 'text-purple-600',
  },
  amber: {
    card: 'bg-gradient-to-r from-amber-100/80 via-yellow-50/80 to-rose-100/70 border-amber-200/85 hover:border-amber-300',
    expandedBorder: 'border-amber-300 shadow-sm',
    iconBox: 'bg-white/90 text-amber-600 border-amber-200/80 shadow-2xs',
    chip: 'bg-white/90 text-amber-700 border-amber-200/80',
    chevron: 'text-amber-600',
  },
  teal: {
    card: 'bg-gradient-to-r from-cyan-100/75 via-emerald-50/80 to-blue-100/70 border-teal-200/85 hover:border-teal-300',
    expandedBorder: 'border-teal-300 shadow-sm',
    iconBox: 'bg-white/90 text-teal-600 border-teal-200/80 shadow-2xs',
    chip: 'bg-white/90 text-teal-700 border-teal-200/80',
    chevron: 'text-teal-600',
  },
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function McqTestsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSlug = searchParams.get('topic') || '';
  const activePack = activeSlug ? getMcqManifestBySlug(activeSlug) : undefined;

  const [topicFilter, setTopicFilter] = useState('');
  const [savedScores, setSavedScores] = useState<Record<string, SavedScore>>(() => loadSavedScores());
  const [activeSessionCount, setActiveSessionCount] = useState<number | null>(null);
  const [quizMode, setQuizMode] = useState<QuizMode>('practice');

  const totalLiveQuestions = useMemo(
    () => mcqPackManifests.reduce((sum, pack) => sum + pack.questionCount, 0),
    []
  );
  const formattedTotalQuestions = totalLiveQuestions > 999 ? '999+' : String(totalLiveQuestions);

  const openTopic = (pack: McqPackManifest) => {
    setActiveSessionCount(null);
    setQuizMode('practice');
    setSearchParams({ topic: pack.slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeTopic = () => {
    setActiveSessionCount(null);
    setQuizMode('practice');
    setSearchParams({});
  };

  return (
    <>
      <SEOHead
        title={
          activePack
            ? `${activePack.title} — SAP BTP Integration Suite MCQ Quiz | ToolSAP`
            : 'SAP BTP Integration Suite MCQ Quiz — Questions, Answers & Practice Tests | ToolSAP'
        }
        description="Free online SAP BTP Integration Suite (CPI) MCQ questions and answers. Practice SAP BTP & Integration Suite quizzes or take timed certification-style tests with instant explanations."
        canonical="/learning/mcq-tests"
        keywords={[
          'SAP BTP MCQ questions and answers',
          'SAP BTP Integration Suite quiz',
          'SAP BTP Integration Suite MCQ quiz',
          'SAP CPI practice test',
          'SAP Integration Suite mock test',
          'SAP certification MCQ',
        ]}
      />

      {/* Compact Directory Header (no bloated 2-line subtitle, no redundant back button) */}
      <div className="border-b border-neutral-200/80 bg-white">
        <Container>
          <div className="py-4 sm:py-5">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'Learning Hub', href: '/learning' },
                ...(activePack
                  ? [
                      { label: 'MCQ Tests', href: '/learning/mcq-tests' },
                      { label: activePack.title },
                    ]
                  : [{ label: 'MCQ Tests' }]),
              ]}
              className="mb-2.5"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-['Inter',system-ui,sans-serif] text-2xl sm:text-3xl font-extrabold text-neutral-950 tracking-[-0.02em]">
                  {activePack ? activePack.title : 'SAP MCQ Practice Tests'}
                </h1>
                <Badge variant="success" size="sm" dot>
                  {activePack
                    ? `${activeSessionCount ?? Math.min(activePack.questionCount, MAX_SESSION_QUESTIONS)} Questions`
                    : `${mcqPackManifests.length} Quizzes · ${formattedTotalQuestions} Questions`}
                </Badge>
              </div>

              {!activePack ? (
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
                  <input
                    type="text"
                    value={topicFilter}
                    onChange={(e) => setTopicFilter(e.target.value)}
                    placeholder="Filter topics (CPI, BTP, XPath...)"
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                  />
                </div>
              ) : (
                <div className="inline-flex items-center p-1 rounded-xl bg-neutral-100 border border-neutral-200/80 self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuizMode('practice')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      quizMode === 'practice'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Practice Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizMode('exam')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      quizMode === 'exam'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Test Mode</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </Container>
      </div>

      <Section padding="none" className="pt-6 pb-14">
        <Container>
          {activePack ? (
            <QuizRunner
              key={activePack.id}
              pack={activePack}
              mode={quizMode}
              onExit={closeTopic}
              onComplete={(pct) => setSavedScores(saveTopicScore(activePack.id, pct))}
              onSelectNext={(nextPack) => openTopic(nextPack)}
              onSessionCountChange={setActiveSessionCount}
            />
          ) : (
            <DirectoryView
              topicFilter={topicFilter}
              savedScores={savedScores}
              onSelectTopic={openTopic}
            />
          )}
        </Container>
      </Section>
    </>
  );
}

// ── Directory View (Full-Width Collapsible Stacked Cards) ────────────────────

function DirectoryView({
  topicFilter,
  savedScores,
  onSelectTopic,
}: {
  topicFilter: string;
  savedScores: Record<string, SavedScore>;
  onSelectTopic: (pack: McqPackManifest) => void;
}) {
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const q = topicFilter.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    return mcqSections
      .map((section) => {
        const packs = getMcqManifestsByDomain(section.domainSlug).filter(
          (p) =>
            !q ||
            section.title.toLowerCase().includes(q) ||
            p.title.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        );
        const upcoming = (section.upcomingTopics || []).filter(
          (t) => !q || section.title.toLowerCase().includes(q) || t.toLowerCase().includes(q)
        );
        const matchesSection = !q || section.title.toLowerCase().includes(q) || packs.length > 0 || upcoming.length > 0;
        return { section, packs, upcoming, matchesSection };
      })
      .filter((item) => item.matchesSection);
  }, [q]);

  if (filteredSections.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-2xl border border-neutral-200/80">
        <Search className="h-8 w-8 text-neutral-400 mx-auto mb-2" />
        <p className="text-sm font-semibold text-neutral-800">No matching quiz topics found</p>
        <p className="text-xs text-neutral-500 mt-1">Try searching for CPI, XPath, Groovy, BTP, or Adapters.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {filteredSections.map(({ section, packs, upcoming }, idx) => {
        const style = sectionAccentClasses[section.accent] || sectionAccentClasses.emerald;
        const isAvailable = section.status === 'available' && packs.length > 0;
        const isExpanded = q ? true : openSectionId === section.id;
        const bestSectionScore = packs.reduce<number | null>((best, p) => {
          const s = savedScores[p.id];
          if (!s) return best;
          return best === null ? s.bestPct : Math.max(best, s.bestPct);
        }, null);

        return (
          <motion.div
            key={section.id}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.2), ease: 'easeOut' }}
            className={`w-full rounded-2xl border shadow-2xs hover:shadow-sm transition-all overflow-hidden ${style.card} ${
              isExpanded ? style.expandedBorder : ''
            }`}
          >
            {/* Full-Width Collapsible Header Trigger */}
            <button
              type="button"
              onClick={() => setOpenSectionId((prev) => (prev === section.id ? null : section.id))}
              aria-expanded={isExpanded}
              className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-white/25 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBox}`}>
                  <CheckSquare className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-['Inter',system-ui,sans-serif] text-base font-bold text-neutral-900 tracking-tight truncate">
                    {section.title}
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5 truncate">
                    {isAvailable
                      ? packs.map((p) => p.title).join(' · ')
                      : (section.upcomingTopics || []).join(' · ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {bestSectionScore !== null && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800 text-[11px] font-semibold">
                    <Trophy className="h-3 w-3" />
                    Best: {bestSectionScore}%
                  </span>
                )}
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${style.chip}`}>
                  {isAvailable
                    ? section.domainSlug === 'integration-development'
                      ? `1 Full Test & ${packs.length} Subtopics`
                      : `${packs.length} ${packs.length === 1 ? 'Topic Quiz' : 'Subtopics'}`
                    : 'Coming Soon'}
                </span>
                <ChevronDown
                  className={`h-4.5 w-4.5 text-neutral-400 transition-transform duration-200 ${
                    isExpanded ? `rotate-180 ${style.chevron}` : ''
                  }`}
                />
              </div>
            </button>

            {/* Smooth Accordion Body */}
            <AnimatePresence initial={false}>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden border-t border-neutral-100 bg-neutral-50/40"
                >
                  <div className="p-4 sm:p-5">
                    {isAvailable ? (
                      <div className="space-y-4">
                        {/* Sub-Panel 1: Full Suite Mock Test (for Integration Suite & CPI) */}
                        {section.domainSlug === 'integration-development' &&
                          (!q ||
                            fullIntegrationSuiteManifest.title.toLowerCase().includes(q) ||
                            section.title.toLowerCase().includes(q)) && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2 px-1">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                                  1. Full Suite Assessment
                                </span>
                                <span className="text-[11px] text-neutral-500">All CPI components combined</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onSelectTopic(fullIntegrationSuiteManifest)}
                                className="w-full text-left p-4 rounded-xl border border-emerald-300/90 bg-gradient-to-r from-emerald-50/90 via-teal-50/60 to-white hover:border-emerald-400 hover:shadow-xs transition-all group cursor-pointer flex items-center justify-between gap-4"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wide">
                                      Full Mock
                                    </span>
                                    <span className="font-['Inter',system-ui,sans-serif] text-sm font-bold text-neutral-900 group-hover:text-emerald-700 transition-colors">
                                      {fullIntegrationSuiteManifest.title}
                                    </span>
                                    <span className="text-[11px] font-mono text-neutral-500">
                                      · {Math.min(fullIntegrationSuiteManifest.questionCount, MAX_SESSION_QUESTIONS)} Questions · ~
                                      {fullIntegrationSuiteManifest.estimatedMinutes} min
                                    </span>
                                  </div>
                                  <p className="text-xs text-neutral-600 mt-1">{fullIntegrationSuiteManifest.description}</p>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                  {savedScores[fullIntegrationSuiteManifest.id] && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                                      <Trophy className="h-3 w-3" />
                                      {savedScores[fullIntegrationSuiteManifest.id].bestPct}%
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold group-hover:bg-emerald-700 transition-colors shadow-2xs">
                                    <span>Start Full Test</span>
                                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                                  </span>
                                </div>
                              </button>
                            </div>
                          )}

                        {/* Sub-Panel 2: Component-Wise MCQ Tests */}
                        {packs.length > 0 && (
                          <div className="space-y-2">
                            {section.domainSlug === 'integration-development' && (
                              <div className="flex items-center justify-between gap-2 px-1">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                                  2. Component-Wise MCQ Tests
                                </span>
                                <span className="text-[11px] text-neutral-500">Practice one topic at a time</span>
                              </div>
                            )}
                            <div className="space-y-2.5">
                              {packs.map((pack) => {
                                const score = savedScores[pack.id];
                                return (
                                  <button
                                    key={pack.id}
                                    type="button"
                                    onClick={() => onSelectTopic(pack)}
                                    className="w-full text-left p-3.5 rounded-xl border border-neutral-200/85 bg-white hover:bg-emerald-50/45 hover:border-emerald-300 transition-all group cursor-pointer flex items-center justify-between gap-4 shadow-2xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-['Inter',system-ui,sans-serif] text-sm font-semibold text-neutral-900 group-hover:text-emerald-700 transition-colors">
                                          {pack.title}
                                        </span>
                                        <span className="text-[11px] font-mono text-neutral-500">
                                          · {pack.questionCount} Questions · ~{pack.estimatedMinutes} min
                                        </span>
                                      </div>
                                      <p className="text-xs text-neutral-500 mt-0.5">{pack.description}</p>
                                    </div>

                                    <div className="flex items-center gap-2.5 shrink-0">
                                      {score && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800 text-[11px] font-semibold">
                                          <Trophy className="h-3 w-3" />
                                          {score.bestPct}%
                                        </span>
                                      )}
                                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-400/90 text-white text-xs font-semibold group-hover:bg-neutral-900 transition-colors shadow-2xs">
                                        <span>Start Quiz</span>
                                        <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-3 gap-2.5">
                        {upcoming.map((topicName) => (
                          <div
                            key={topicName}
                            className="p-3 rounded-xl border border-dashed border-neutral-200 bg-white/80 flex items-center justify-between gap-2 text-xs text-neutral-600"
                          >
                            <span className="font-medium truncate">{topicName}</span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400 shrink-0">
                              <Lock className="h-3 w-3" />
                              Planned
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}

// ── Interactive IndiaBIX-Style Quiz Runner ───────────────────────────────────

function QuizRunner({
  pack,
  mode,
  onExit,
  onComplete,
  onSelectNext,
  onSessionCountChange,
}: {
  pack: McqPackManifest;
  mode: QuizMode;
  onExit: () => void;
  onComplete: (pct: number) => void;
  onSelectNext: (pack: McqPackManifest) => void;
  onSessionCountChange?: (count: number) => void;
}) {
  const [pool, setPool] = useState<McqQuestion[]>([]);
  const [sessionQuestions, setSessionQuestions] = useState<McqQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [difficulty, setDifficulty] = useState<McqDifficultyFilter>('all');
  const [preferredCount, setPreferredCount] = useState<number>(MAX_SESSION_QUESTIONS);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [examStarted, setExamStarted] = useState(false);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(Math.max(1, pack.estimatedMinutes) * 60);
  const [submittedExam, setSubmittedExam] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const filteredPool = useMemo(
    () => filterQuestionsByDifficulty(pool, difficulty),
    [pool, difficulty]
  );

  // Scale exam timer cleanly (~1 min per question)
  const getDurationForCount = (count: number) => Math.max(1, count) * 60;

  const difficultyCounts = useMemo(() => {
    const counts: Record<McqDifficultyFilter, number> = {
      all: pool.length,
      easy: 0,
      medium: 0,
      hardcore: 0,
      professionals: 0,
    };
    for (const q of pool) {
      counts[normalizeDifficulty(q.difficulty)] += 1;
    }
    return counts;
  }, [pool]);

  // Lazy-fetch static JSON shard(s) and draw up to preferredCount (default 20) shuffled questions
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    fetchQuestionsForManifest(pack)
      .then((loadedPool) => {
        if (cancelled) return;
        setPool(loadedPool);
        const initialFiltered = filterQuestionsByDifficulty(loadedPool, difficulty);
        const drawn = drawShuffledSessionQuestions(initialFiltered, preferredCount);
        setSessionQuestions(drawn);
        setTimeLeftSeconds(getDurationForCount(drawn.length));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load questions.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pack, reloadNonce]);

  const total = sessionQuestions.length;

  useEffect(() => {
    if (!loading) {
      onSessionCountChange?.(total);
    }
  }, [loading, total, onSessionCountChange]);
  const answeredCount = Object.keys(answers).length;
  const correctCount = useMemo(
    () => sessionQuestions.filter((q) => answers[q.id] === q.correctIndex).length,
    [sessionQuestions, answers]
  );

  // Countdown timer in Test Mode once Start is clicked; auto-submits at 00:00
  useEffect(() => {
    if (mode !== 'exam' || !examStarted || submittedExam) return;
    const interval = window.setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setSubmittedExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [mode, examStarted, submittedExam]);

  const formattedTimer = useMemo(() => {
    const mins = Math.floor(timeLeftSeconds / 60);
    const secs = timeLeftSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [timeLeftSeconds]);

  // Lock background scroll and sync Escape / native browser fullscreen in Focus Mode
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [isFullscreen]);

  const enterFullscreen = async () => {
    setIsFullscreen(true);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Distraction-free fixed overlay still works even if native fullscreen is blocked
    }
  };

  const exitFullscreen = async () => {
    setIsFullscreen(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore exit errors
    }
  };

  // Save best score automatically when all questions are answered in practice or exam submitted
  useEffect(() => {
    if (submittedExam || (mode === 'practice' && answeredCount === total && total > 0)) {
      const pct = Math.round((correctCount / total) * 100);
      onComplete(pct);
    }
  }, [submittedExam, mode, answeredCount, total, correctCount, onComplete]);

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    if (submittedExam) return;
    if (mode === 'exam' && !examStarted) return;
    if (mode === 'practice' && answers[questionId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (mode === 'practice') {
      setRevealedIds((prev) => ({ ...prev, [questionId]: true }));
    }
  };

  const handleReset = () => {
    setAnswers({});
    setRevealedIds({});
    setExamStarted(false);
    setSubmittedExam(false);
    if (filteredPool.length > 0) {
      const previousIds = sessionQuestions.map((q) => q.id);
      const nextSet = drawShuffledSessionQuestions(filteredPool, preferredCount, previousIds);
      setSessionQuestions(nextSet);
      setTimeLeftSeconds(getDurationForCount(nextSet.length));
    } else {
      setSessionQuestions([]);
      setTimeLeftSeconds(getDurationForCount(0));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDifficultyChange = (nextDifficulty: McqDifficultyFilter) => {
    if (nextDifficulty === difficulty) return;
    setDifficulty(nextDifficulty);
    setAnswers({});
    setRevealedIds({});
    setExamStarted(false);
    setSubmittedExam(false);
    const nextFiltered = filterQuestionsByDifficulty(pool, nextDifficulty);
    const nextSet = drawShuffledSessionQuestions(nextFiltered, preferredCount);
    setSessionQuestions(nextSet);
    setTimeLeftSeconds(getDurationForCount(nextSet.length));
  };

  const handleQuestionCountChange = (nextCount: number) => {
    setPreferredCount(nextCount);
    setAnswers({});
    setRevealedIds({});
    setExamStarted(false);
    setSubmittedExam(false);
    const nextSet = drawShuffledSessionQuestions(filteredPool, nextCount);
    setSessionQuestions(nextSet);
    setTimeLeftSeconds(getDurationForCount(nextSet.length));
  };

  const prevModeRef = useRef<QuizMode>(mode);
  useEffect(() => {
    if (prevModeRef.current === mode) return;
    prevModeRef.current = mode;
    if (mode === 'practice' && isFullscreen) {
      void exitFullscreen();
    }
    setAnswers({});
    setRevealedIds({});
    setExamStarted(false);
    setTimeLeftSeconds(getDurationForCount(total));
    setSubmittedExam(false);
  }, [mode, isFullscreen, total]);

  const currentIdx = mcqPackManifests.findIndex((p) => p.id === pack.id);
  const nextPack = mcqPackManifests[(currentIdx + 1) % mcqPackManifests.length];
  const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto rounded-2xl bg-white border border-neutral-200/90 p-10 text-center shadow-2xs">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600 mx-auto mb-3" />
        <p className="text-sm font-semibold text-neutral-800">Preparing shuffled question set...</p>
        <p className="text-xs text-neutral-500 mt-1">Loading {pack.title} from static question bank</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-4xl mx-auto rounded-2xl bg-white border border-red-200 p-8 text-center shadow-2xs space-y-3">
        <AlertCircle className="h-7 w-7 text-red-500 mx-auto" />
        <p className="text-sm font-semibold text-neutral-900">Could not load questions</p>
        <p className="text-xs text-neutral-600">{loadError}</p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={onExit}>
            All Tests
          </Button>
          <Button variant="primary" size="sm" onClick={() => setReloadNonce((n) => n + 1)}>
            Retry Load
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[60] bg-neutral-50 flex flex-col'
          : ''
      }
    >
      {/* Top Control Bar (pinned flex header in Fullscreen so questions never clash behind it) */}
      <div
        className={
          isFullscreen
            ? 'shrink-0 bg-white border-b border-neutral-200/90 px-4 sm:px-6 py-3 shadow-2xs'
            : 'max-w-4xl mx-auto mb-5'
        }
      >
        <div
          className={
            isFullscreen
              ? 'max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3'
              : 'rounded-2xl bg-white border border-neutral-200/90 p-3.5 sm:p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3'
          }
        >
          <div className="flex items-center gap-3 flex-wrap">
            {isFullscreen ? (
              <span className="font-['Inter',system-ui,sans-serif] text-sm font-bold text-neutral-900 px-1">
                {pack.title}
              </span>
            ) : (
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <label htmlFor="mcq-difficulty-select" className="text-xs font-semibold text-neutral-600">
                    Difficulty
                  </label>
                  <div className="relative">
                    <select
                      id="mcq-difficulty-select"
                      value={difficulty}
                      disabled={mode === 'exam' && examStarted && !submittedExam}
                      onChange={(e) => handleDifficultyChange(e.target.value as McqDifficultyFilter)}
                      className="appearance-none pl-2.5 pr-7 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200/70 border border-neutral-200/80 text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {MCQ_DIFFICULTY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {mode === 'practice'
                            ? `${opt.label} (${difficultyCounts[opt.value]})`
                            : opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500" />
                  </div>
                </div>

                {filteredPool.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="mcq-count-select" className="text-xs font-semibold text-neutral-600">
                      Questions
                    </label>
                    <div className="relative">
                      <select
                        id="mcq-count-select"
                        value={preferredCount}
                        disabled={mode === 'exam' && examStarted && !submittedExam}
                        onChange={(e) => handleQuestionCountChange(Number(e.target.value))}
                        className="appearance-none pl-2.5 pr-7 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200/70 border border-neutral-200/80 text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {MCQ_QUESTION_COUNT_PRESETS.map((cnt) => (
                          <option key={cnt} value={cnt}>
                            {cnt} Qs
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-neutral-600 bg-neutral-50 px-2.5 py-1 rounded-lg border border-neutral-200">
              Answered: <strong>{answeredCount}</strong>/{total}
            </span>
            {mode === 'exam' && (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border ${
                  timeLeftSeconds <= 60 && examStarted && !submittedExam
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : examStarted && !submittedExam
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{formattedTimer}</span>
              </span>
            )}
            {(mode === 'practice' || submittedExam) && (
              <span className="text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                Score: {correctCount}/{total}
              </span>
            )}
            {mode === 'practice' ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
                title="Reset quiz"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            ) : !submittedExam ? (
              <button
                type="button"
                onClick={() => {
                  if (!examStarted) {
                    setTimeLeftSeconds(getDurationForCount(total));
                    setExamStarted(true);
                  } else {
                    setSubmittedExam(true);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-2xs ${
                  examStarted
                    ? 'bg-neutral-900 text-white hover:bg-emerald-600'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {examStarted ? (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Submit</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Start</span>
                  </>
                )}
              </button>
            ) : null}
            {mode === 'exam' && (
              <button
                type="button"
                onClick={() => (isFullscreen ? void exitFullscreen() : void enterFullscreen())}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'bg-neutral-900 text-white hover:bg-neutral-800'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                }`}
                title={isFullscreen ? 'Minimize to normal view (Esc)' : 'Open distraction-free full screen'}
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Minimize</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Full Screen</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className={isFullscreen ? 'flex-1 overflow-y-auto px-4 sm:px-6 py-5' : ''}>
        <div className={isFullscreen ? 'max-w-7xl mx-auto space-y-4' : 'max-w-4xl mx-auto space-y-5'}>

      {/* Scorecard Banner (when Exam submitted or all Practice Qs answered) */}
      {(submittedExam || (mode === 'practice' && answeredCount === total)) && (
        <div className="rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-sky-50 border border-emerald-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Quiz Completed · {scorePct}% Score
              </p>
              <p className="text-sm font-semibold text-neutral-900 mt-0.5">
                You got {correctCount} out of {total} questions right.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={handleReset}>
              Retry Topic
            </Button>
            {nextPack && nextPack.id !== pack.id && (
              <Button variant="primary" size="sm" onClick={() => onSelectNext(nextPack)}>
                <span>Next: {nextPack.title}</span>
                <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Empty state if selected difficulty currently has 0 questions */}
      {total === 0 ? (
        <div className="rounded-2xl bg-white border border-neutral-200/90 p-8 text-center shadow-2xs space-y-3">
          <p className="font-['Inter',system-ui,sans-serif] text-sm font-bold text-neutral-900">
            No {MCQ_DIFFICULTY_OPTIONS.find((o) => o.value === difficulty)?.label} questions added to this topic yet
          </p>
          <p className="text-xs text-neutral-600">
            {mode === 'practice'
              ? `Available in this pool: Easy (${difficultyCounts.easy}) · Medium (${difficultyCounts.medium}) · Hardcore (${difficultyCounts.hardcore}) · Professionals (${difficultyCounts.professionals})`
              : 'Switch back to All difficulty levels to begin this test.'}
          </p>
          <div className="pt-1">
            <Button variant="primary" size="sm" onClick={() => handleDifficultyChange('all')}>
              {mode === 'practice' ? `Show All Levels (${difficultyCounts.all})` : 'Show All Levels'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {sessionQuestions.map((q, qIdx) => {
          const picked = answers[q.id];
          const isAnswered = picked !== undefined;
          const isRevealed = Boolean(revealedIds[q.id]) || submittedExam;
          const showFeedback = mode === 'practice' ? isRevealed : submittedExam;

          return (
            <div
              key={q.id}
              className="rounded-2xl bg-white border border-neutral-200/90 p-5 shadow-2xs space-y-3.5"
            >
              {/* Question Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-neutral-900 text-white text-xs font-bold shrink-0 mt-0.5">
                    {qIdx + 1}
                  </span>
                  <h3 className="font-['Inter',system-ui,sans-serif] text-sm sm:text-[15px] font-semibold text-neutral-900 leading-snug">
                    {q.question}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[10px] font-semibold uppercase tracking-wide text-neutral-600 shrink-0">
                  {q.topic}
                </span>
              </div>

              {/* Options */}
              <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                {q.options.map((opt, optIdx) => {
                  const isSelected = picked === optIdx;
                  const isCorrectOpt = optIdx === q.correctIndex;

                  let optionStyle =
                    'border-neutral-200 bg-neutral-50/50 hover:bg-neutral-100/70 hover:border-neutral-300 text-neutral-800';
                  if (showFeedback) {
                    if (isCorrectOpt) {
                      optionStyle = 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold';
                    } else if (isSelected && !isCorrectOpt) {
                      optionStyle = 'border-red-300 bg-red-50 text-red-900';
                    } else {
                      optionStyle = 'border-neutral-200/70 bg-white text-neutral-500';
                    }
                  } else if (isSelected) {
                    optionStyle = 'border-emerald-500 bg-emerald-50/70 text-emerald-950 font-semibold';
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(q.id, optIdx)}
                      className={`w-full text-left p-3 rounded-xl border text-xs sm:text-[13px] transition-all flex items-start gap-2.5 cursor-pointer ${optionStyle}`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 border ${
                          showFeedback && isCorrectOpt
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : showFeedback && isSelected && !isCorrectOpt
                              ? 'bg-red-500 text-white border-red-500'
                              : isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-neutral-600 border-neutral-200'
                        }`}
                      >
                        {OPTION_LETTERS[optIdx]}
                      </span>
                      <span className="flex-1 leading-relaxed">{opt}</span>
                      {showFeedback && isCorrectOpt && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      )}
                      {showFeedback && isSelected && !isCorrectOpt && (
                        <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Action Row: IndiaBIX-style "View Answer" + Playground Link (hidden during active Test Mode) */}
              {(mode === 'practice' || submittedExam) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {mode === 'practice' && !isRevealed && !isAnswered ? (
                    <button
                      type="button"
                      onClick={() => setRevealedIds((prev) => ({ ...prev, [q.id]: true }))}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View Answer &amp; Explanation</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  {q.relatedToolSlug && (
                    <Link
                      to={`/tools/${q.relatedToolSlug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:text-primary-700 hover:underline"
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      <span>Practice in Playground →</span>
                    </Link>
                  )}
                </div>
              )}

              {/* Explanation Box */}
              {showFeedback && (
                <div className="p-3.5 rounded-xl bg-emerald-50/55 border border-emerald-200/70 text-xs text-neutral-700 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800 mb-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Answer: Option {OPTION_LETTERS[q.correctIndex]} — Explanation</span>
                  </div>
                  <p>{q.explanation}</p>
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}

      {/* Submit Exam Button (for Test Mode while running) */}
      {mode === 'exam' && examStarted && !submittedExam && (
        <div className="flex items-center justify-end gap-3 pt-2 pb-4">
          <Button variant="primary" size="md" onClick={() => setSubmittedExam(true)}>
            Submit Test ({answeredCount}/{total} Answered)
          </Button>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

