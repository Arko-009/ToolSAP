import { Link } from 'react-router-dom';
import {
  BookOpen,
  Cloud,
  Workflow,
  Cpu,
  Layout,
  ArrowRightLeft,
  Package,
  ArrowRight,
  Sparkles,
  Layers,
  GraduationCap,
  CheckCircle2,
  Route,
  Compass,
  Map,
  CheckSquare,
  Briefcase,
} from 'lucide-react';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { SEOHead } from '@/components/common/SEOHead';
import { Container } from '@/components/layout/Container';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/Badge';
import { learningDomains } from '@/data/learningDomains';
import { learningPillars } from '@/data/learningPillars';

const iconMap: Record<string, React.ElementType> = {
  Workflow,
  Cloud,
  Cpu,
  Layout,
  ArrowRightLeft,
  Package,
  BookOpen,
  Layers,
  Route,
  Compass,
  Map,
  CheckSquare,
  Briefcase,
};

const pillarAccentStyles: Record<string, { iconBox: string; badge: string; border: string }> = {
  emerald: {
    iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    border: 'hover:border-emerald-300',
  },
  sky: {
    iconBox: 'bg-sky-50 text-sky-600 border-sky-100',
    badge: 'bg-sky-50 text-sky-700 border-sky-200/80',
    border: 'hover:border-sky-300',
  },
  indigo: {
    iconBox: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    badge: 'bg-neutral-100 text-neutral-600 border-neutral-200/80',
    border: 'hover:border-indigo-300',
  },
  amber: {
    iconBox: 'bg-amber-50 text-amber-600 border-amber-100',
    badge: 'bg-neutral-100 text-neutral-600 border-neutral-200/80',
    border: 'hover:border-amber-300',
  },
};

// Color theme accent styling for each track
const accentStyles: Record<string, { bg: string; text: string; border: string; glow: string }> = {
  emerald: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    border: 'group-hover:border-emerald-300',
    glow: 'group-hover:bg-emerald-100/60',
  },
  sky: {
    bg: 'bg-sky-50',
    text: 'text-sky-600',
    border: 'group-hover:border-sky-300',
    glow: 'group-hover:bg-sky-100/60',
  },
  indigo: {
    bg: 'bg-indigo-50',
    text: 'text-indigo-600',
    border: 'group-hover:border-indigo-300',
    glow: 'group-hover:bg-indigo-100/60',
  },
  purple: {
    bg: 'bg-purple-50',
    text: 'text-purple-600',
    border: 'group-hover:border-purple-300',
    glow: 'group-hover:bg-purple-100/60',
  },
  amber: {
    bg: 'bg-amber-50',
    text: 'text-amber-600',
    border: 'group-hover:border-amber-300',
    glow: 'group-hover:bg-amber-100/60',
  },
  teal: {
    bg: 'bg-teal-50',
    text: 'text-teal-600',
    border: 'group-hover:border-teal-300',
    glow: 'group-hover:bg-teal-100/60',
  },
};

export function LearningHubPage() {
  return (
    <>
      <SEOHead
        title="Learning Hub — SAP Tracks & Curriculum | ToolSAP"
        description="Structured, practical SAP learning designed for developers who build. Explore 6 specialized tracks covering Integration Suite, BTP, ABAP, Fiori, PI/PO Migration, and Logistics."
        canonical="/learning"
        keywords={[
          'SAP learning',
          'SAP Integration Suite',
          'SAP Cloud Integration',
          'SAP BTP',
          'SAP ABAP RAP',
          'SAP Fiori UI5',
          'PI PO Migration',
          'SAP tutorial',
        ]}
      />

      {/* Compact, Centered High-Craft Hero Header */}
      <div className="relative overflow-hidden border-b border-neutral-200/80 bg-gradient-to-b from-slate-50/90 via-white to-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-52 w-[40rem] rounded-full bg-gradient-to-r from-emerald-100/55 via-sky-100/45 to-indigo-100/45 blur-3xl"
        />

        <Container className="relative">
          <div className="pt-3.5 pb-5 sm:pt-4 sm:pb-5">
            {/* Top row: Breadcrumbs & Free pill */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <Breadcrumbs
                items={[
                  { label: 'Home', href: '/' },
                  { label: 'Learning' },
                ]}
              />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50/90 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700 font-['Inter',system-ui,sans-serif] shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                100% Free · Hands-On SAP Scenarios
              </span>
            </div>

            {/* Centered Hero Title & Subtitle */}
            <div className="max-w-2xl mx-auto text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-neutral-200/80 shadow-2xs mb-2">
                <Sparkles className="h-3 w-3 text-emerald-600" />
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-700 font-['Inter',system-ui,sans-serif]">
                  ToolSAP Academy · Architecture &amp; Playgrounds
                </span>
              </div>

              <h1 className="font-['Inter',system-ui,sans-serif] text-3xl sm:text-[2.5rem] font-extrabold text-neutral-950 tracking-[-0.03em] leading-[1.1]">
                SAP{' '}
                <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 bg-clip-text text-transparent">
                  Learning Hub
                </span>
              </h1>

              <p className="mt-1.5 text-sm sm:text-[15px] text-neutral-600 leading-relaxed font-['Inter',system-ui,sans-serif] max-w-xl mx-auto">
                Structured, visual SAP learning designed for developers who build — paired with live in-browser playgrounds.
              </p>
            </div>
          </div>
        </Container>
      </div>

      <Section padding="none" className="pt-5 pb-14">
        <Container>
          {/* Layer 1: Compact 4-Pillar Learning Modes Launchpad */}
          <div className="mb-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {learningPillars.map((pillar) => {
                const PillarIcon = iconMap[pillar.icon] || BookOpen;
                const style = pillarAccentStyles[pillar.accent] || pillarAccentStyles.emerald;
                const isAnchor = pillar.to.startsWith('#');
                const cardInner = (
                  <div
                    className={`h-full rounded-xl bg-white border border-neutral-200/85 p-3.5 shadow-2xs hover:shadow-sm transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between ${style.border}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${style.iconBox}`}>
                          <PillarIcon className="h-4 w-4" />
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${style.badge}`}>
                          {pillar.status === 'available' ? pillar.metaLabel : 'Coming Soon'}
                        </span>
                      </div>
                      <h2 className="font-['Inter',system-ui,sans-serif] text-sm font-bold text-neutral-900 tracking-tight">
                        {pillar.title}
                      </h2>
                      <p className="mt-1 text-[11px] text-neutral-600 leading-snug line-clamp-2">
                        {pillar.subtitle}
                      </p>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] font-semibold text-neutral-700 group-hover:text-emerald-700">
                      <span>{pillar.status === 'available' ? 'Open' : 'Preview'}</span>
                      <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                );

                return isAnchor ? (
                  <a key={pillar.id} href={pillar.to} className="group block focus:outline-none">
                    {cardInner}
                  </a>
                ) : (
                  <Link key={pillar.id} to={pillar.to} className="group block focus:outline-none">
                    {cardInner}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Layer 2: Curriculum Topic Tracks */}
          <div id="curriculum-tracks" className="mb-5 flex flex-wrap items-end justify-between gap-3 scroll-mt-20">
            <div>
              <div className="flex items-center gap-2.5 mb-1">
                <h2 className="font-['Inter',system-ui,sans-serif] text-lg sm:text-xl font-bold text-neutral-900 tracking-tight">
                  Curriculum Tracks
                </h2>
                <Badge variant="neutral" size="sm">
                  {learningDomains.length} Tracks
                </Badge>
              </div>
              <p className="text-neutral-600 text-xs sm:text-sm max-w-2xl">
                Focused SAP technical and functional tracks — structured with visual architectures and live playground exercises.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-xs text-neutral-500">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-emerald-600" />
                Real-World SAP Scenarios
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                In-Browser Practice
              </span>
            </div>
          </div>

          {/* 5-6 Major Learning Sections Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {learningDomains.map((domain, index) => {
              const IconComponent = iconMap[domain.icon] || BookOpen;
              const accent = accentStyles[domain.accentColor || 'emerald'] || accentStyles.emerald;

              return (
                <Link
                  key={domain.id}
                  to={`/learning/${domain.slug}`}
                  className="group flex flex-col focus:outline-none"
                  aria-label={`View ${domain.title} curriculum track`}
                >
                  <div
                    className={`flex-1 flex flex-col justify-between rounded-2xl bg-white border border-neutral-200/80 p-5 shadow-2xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 ${accent.border} animate-fade-up animate-stagger-${Math.min(index + 1, 5)}`}
                  >
                    <div>
                      {/* Top Header of Card */}
                      <div className="flex items-start justify-between gap-3 mb-3.5">
                        <div
                          className={`w-11 h-11 rounded-2xl ${accent.bg} border border-neutral-200/60 flex items-center justify-center shrink-0 ${accent.glow} shadow-2xs group-hover:scale-108 group-hover:-rotate-3 transition-transform duration-300`}
                        >
                          <IconComponent className={`h-5 w-5 ${accent.text}`} />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100/80 text-neutral-600 border border-neutral-200/60 shadow-2xs">
                            {domain.badge || 'Coming Soon'}
                          </span>
                        </div>
                      </div>

                      {/* Title & Subtitle */}
                      <h3 className="text-base font-bold text-neutral-900 group-hover:text-emerald-700 transition-colors mb-1 tracking-tight">
                        {domain.title}
                      </h3>
                      {domain.subtitle && (
                        <p className="text-xs font-medium text-neutral-500 mb-2.5">
                          {domain.subtitle}
                        </p>
                      )}

                      {/* Description */}
                      <p className="text-xs text-neutral-600 leading-relaxed mb-4 line-clamp-3">
                        {domain.description}
                      </p>

                      {/* Highlight Chips */}
                      {domain.highlights && domain.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {domain.highlights.map((item) => (
                            <span
                              key={item}
                              className="text-[11px] text-neutral-600 bg-neutral-50 px-2.5 py-0.5 rounded-lg border border-neutral-200/70"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Card Footer with Redirect Action */}
                    <div className="mt-4 pt-3.5 border-t border-neutral-100 flex items-center justify-between text-xs">
                      <span className="text-neutral-500 font-medium flex items-center gap-1.5 text-[11px]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        {domain.customFooterCount || `${domain.categories.length} Modules`}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-neutral-900 text-white group-hover:bg-emerald-600 transition-colors shadow-2xs group-hover:shadow-xs">
                        <span>{domain.customCta || 'Explore Track'}</span>
                        <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Bottom Suggestion Callout */}
          <div className="mt-14 p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-emerald-50/60 via-white to-sky-50/60 border border-neutral-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-neutral-900">
                  Customizing or Suggesting a Learning Track?
                </h3>
              </div>
              <p className="text-xs text-neutral-600 max-w-xl leading-relaxed">
                All tracks and sub-modules are ready for customized curriculum modules, real-world case studies, and interactive code sandboxes.
              </p>
            </div>
            <Link
              to="/tools"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-neutral-200 text-xs font-semibold text-neutral-700 hover:text-emerald-600 hover:border-emerald-300 shadow-2xs hover:shadow-xs transition-all shrink-0"
            >
              <span>Explore Free Developer Tools</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Container>
      </Section>
    </>
  );
}
