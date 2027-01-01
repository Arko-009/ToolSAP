import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Briefcase,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Route,
  Terminal,
} from 'lucide-react';
import { SEOHead } from '@/components/common/SEOHead';
import { PageHeader } from '@/components/common/PageHeader';
import { Container } from '@/components/layout/Container';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/Badge';

interface LearningFeaturePreviewPageProps {
  mode: 'mcq-tests' | 'interviews';
}

const PREVIEW_CONFIG = {
  'mcq-tests': {
    title: 'SAP MCQ Practice Tests',
    seoTitle: 'SAP BTP & CPI MCQ Practice Tests — Certification Prep | ToolSAP',
    description:
      'Practice SAP Integration Suite (CPI) and SAP BTP certification-style multiple-choice questions with instant explanations and topic-wise scorecards.',
    canonical: '/learning/mcq-tests',
    badge: 'Coming Soon · Quiz Engine',
    icon: CheckSquare,
    accentBg: 'bg-indigo-50 border-indigo-100 text-indigo-600',
    highlights: [
      'Practice Mode with instant answer rationale ("Why it is right or wrong")',
      'Timed Certification Exam simulation for SAP CPI & BTP topics',
      'Weak-topic breakdown linking directly to hands-on lessons & playgrounds',
    ],
    sampleTitle: 'Sample Question Preview (SAP BTP Entitlements)',
    samplePrompt:
      'Applications in a BTP subaccount crash due to insufficient memory quota. Where must an administrator adjust resource allocation?',
    sampleAnswer: 'Global Account level via Entitlements — assigned and distributed down to subaccounts.',
  },
  interviews: {
    title: 'SAP Interview Prep',
    seoTitle: 'SAP CPI & BTP Interview Preparation — Scenario Q&A | ToolSAP',
    description: 'Topic-wise SAP interview questions and real production scenarios.',
    canonical: '/learning/interviews',
    badge: 'Coming Soon · Scenario Q&A',
    icon: Briefcase,
    accentBg: 'bg-amber-50 border-amber-100 text-amber-600',
    highlights: [
      'Filterable by role (CPI, BTP, ABAP, Fiori) and experience (0–2, 3–5, Architect)',
      'Concise production answers + "Why interviewers ask this" notes',
      'Direct "Try in Playground" links for XPath, XSLT, Groovy, and XML validation traps',
    ],
    sampleTitle: 'Sample Scenario Preview (SAP CPI Adapters)',
    samplePrompt: 'When should you choose ProcessDirect over the HTTP adapter inside SAP Cloud Integration?',
    sampleAnswer:
      'Use ProcessDirect for synchronous iFlow-to-iFlow communication inside the same tenant — it bypasses the external network layer for lower latency and tighter decoupling.',
  },
} as const;

export function LearningFeaturePreviewPage({ mode }: LearningFeaturePreviewPageProps) {
  const cfg = PREVIEW_CONFIG[mode];
  const Icon = cfg.icon;

  return (
    <>
      <SEOHead title={cfg.seoTitle} description={cfg.description} canonical={cfg.canonical} />

      <PageHeader
        title={cfg.title}
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Learning Hub', href: '/learning' },
          { label: cfg.title },
        ]}
        badge={
          <Badge variant="coming-soon" size="md">
            {cfg.badge}
          </Badge>
        }
      />

      <Section padding="lg">
        <Container>
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="rounded-2xl bg-white border border-neutral-200/80 p-6 shadow-2xs">
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${cfg.accentBg}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 mb-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>In Active Build</span>
                  </div>
                  <h2 className="text-lg font-bold text-neutral-900 mb-2">What We Are Building Here</h2>
                  <ul className="space-y-2">
                    {cfg.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-neutral-600">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-neutral-50 border border-neutral-200/80 p-6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                {cfg.sampleTitle}
              </p>
              <p className="text-sm font-semibold text-neutral-900 mb-2">{cfg.samplePrompt}</p>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed bg-white p-3.5 rounded-xl border border-neutral-200/70">
                <strong className="text-emerald-700">Answer: </strong>
                {cfg.sampleAnswer}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/learning/roadmaps"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-semibold hover:bg-emerald-600 transition-colors"
              >
                <Route className="h-3.5 w-3.5" />
                <span>Explore Career Roadmaps</span>
              </Link>
              <Link
                to="/tools"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-neutral-200 text-neutral-700 text-xs font-semibold hover:border-emerald-300 hover:text-emerald-700 transition-colors"
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>Practice in Live Playgrounds</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

