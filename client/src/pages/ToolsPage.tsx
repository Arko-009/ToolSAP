import { Link } from 'react-router-dom';
import {
  Code2,
  FileCode,
  FileCheck,
  FileOutput,
  ArrowLeftRight,
  Search,
  Wand2,
  ArrowRight,
  Terminal,
  Binary,
  Key,
  Layers,
  Globe,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { SEOHead } from '@/components/common/SEOHead';
import { Container } from '@/components/layout/Container';
import { Section } from '@/components/layout/Section';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { tools } from '@/data/tools';

const toolIconMap: Record<string, React.ElementType> = {
  FileCode,
  FileCheck,
  FileOutput,
  ArrowLeftRight,
  Search,
  Wand2,
  Terminal,
  Binary,
  Key,
  Layers,
  Globe,
  Clock,
};

export function ToolsPage() {
  return (
    <>
      <SEOHead
        title="Developer Tools — Free SAP Integration Tools"
        description="Free browser-based developer tools for SAP integration development. Format XML, validate payloads, test XPath, convert JSON/XML, and more."
        canonical="/tools"
        keywords={['SAP tools', 'XML formatter', 'XML validator', 'XPath tester', 'SAP developer tools']}
      />

      {/* Compact, Centered High-Craft Hero Header (Blue/Sky Tools Theme) */}
      <div className="relative overflow-hidden border-b border-neutral-200/80 bg-gradient-to-b from-slate-50/90 via-white to-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-52 w-[40rem] rounded-full bg-gradient-to-r from-primary-100/55 via-sky-100/45 to-indigo-100/40 blur-3xl"
        />

        <Container className="relative">
          <div className="pt-3.5 pb-5 sm:pt-4 sm:pb-5">
            {/* Top row: Breadcrumbs & Privacy pill */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <Breadcrumbs
                items={[
                  { label: 'Home', href: '/' },
                  { label: 'Tools' },
                ]}
              />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-50/90 border border-primary-200/80 text-[11px] font-semibold text-primary-700 font-['Inter',system-ui,sans-serif] shadow-2xs">
                <ShieldCheck className="h-3.5 w-3.5 text-primary-600" />
                100% In-Browser · Zero Server Uploads
              </span>
            </div>

            {/* Centered Hero Title & Subtitle */}
            <div className="max-w-2xl mx-auto text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-neutral-200/80 shadow-2xs mb-2">
                <Sparkles className="h-3 w-3 text-primary-600" />
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-700 font-['Inter',system-ui,sans-serif]">
                  ToolSAP Utilities · Privacy-First Playgrounds
                </span>
              </div>

              <h1 className="font-['Inter',system-ui,sans-serif] text-3xl sm:text-[2.5rem] font-extrabold text-neutral-950 tracking-[-0.03em] leading-[1.1]">
                SAP{' '}
                <span className="bg-gradient-to-r from-primary-600 via-blue-600 to-sky-600 bg-clip-text text-transparent">
                  Developer Tools
                </span>
              </h1>

              <p className="mt-1.5 text-sm sm:text-[15px] text-neutral-600 leading-relaxed font-['Inter',system-ui,sans-serif] max-w-xl mx-auto">
                Free browser-based utilities built for SAP Integration Suite, CPI, and XML workflows — fast, private, and zero registration.
              </p>
            </div>
          </div>
        </Container>
      </div>

      <Section padding="none" className="pt-5 pb-14">
        <Container>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 mb-1">
                <h2 className="font-['Inter',system-ui,sans-serif] text-lg sm:text-xl font-bold text-neutral-900 tracking-tight">
                  Integration Developer Tools
                </h2>
                <Badge variant="neutral" size="sm">
                  {tools.filter((t) => t.status === 'available').length} Live · {tools.filter((t) => t.status === 'coming-soon').length} Upcoming
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-neutral-600">
                Essential utilities for SAP Cloud Integration and Integration Suite development.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {tools.map((tool, index) => {
              const IconComponent = toolIconMap[tool.icon] || Code2;
              const isAvailable = tool.status === 'available';

              return (
                <Card
                  key={tool.id}
                  hover
                  padding="lg"
                  className={`group animate-fade-up animate-stagger-${Math.min(index + 1, 5)} flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-11 h-11 rounded-xl bg-primary-50 flex items-center justify-center shrink-0 group-hover:bg-primary-100 transition-colors">
                        <IconComponent className="h-5 w-5 text-primary-600" />
                      </div>
                      <div>
                        {isAvailable ? (
                          <Link to={`/tools/${tool.slug}`} className="group-hover:text-primary-600 transition-colors">
                            <h3 className="text-base font-semibold text-neutral-900">{tool.name}</h3>
                          </Link>
                        ) : (
                          <h3 className="text-base font-semibold text-neutral-900">{tool.name}</h3>
                        )}
                        {isAvailable ? (
                          <Badge variant="success" size="sm" className="mt-1" dot>
                            Available
                          </Badge>
                        ) : (
                          <Badge variant="coming-soon" size="sm" className="mt-1">
                            Coming Soon
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-neutral-600 leading-relaxed mb-4">
                      {tool.description}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {tool.features.slice(0, 3).map((feature) => (
                        <span
                          key={feature}
                          className="inline-flex items-center px-2 py-0.5 text-xs text-neutral-500 bg-neutral-100 rounded"
                        >
                          {feature}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-neutral-100 mt-2 flex items-center justify-between">
                    {isAvailable ? (
                      <Link
                        to={`/tools/${tool.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:text-primary-700 transition-colors"
                      >
                        <span>Open Tool</span>
                        <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-neutral-400 cursor-default">
                        Available soon
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Future tools hint */}
          <div className="mt-12 p-6 rounded-xl bg-neutral-50 border border-neutral-200 text-center">
            <h3 className="text-base font-semibold text-neutral-900 mb-1">More tools coming</h3>
            <p className="text-sm text-neutral-500">
              SAP Expression Builder, Router Condition Builder, Error Decoder, and more.
            </p>
          </div>
        </Container>
      </Section>
    </>
  );
}
