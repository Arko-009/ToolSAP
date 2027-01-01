import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Search, Route, ArrowRight, ArrowLeft, BookOpen } from 'lucide-react';
import { Container } from './Container';
import { MobileNav } from './MobileNav';
import { NavDock, navItems, learningDockItems } from './NavDock';
import { AnimatedSearchBar } from '@/components/search/AnimatedSearchBar';
import { SearchModal } from '@/components/search/SearchModal';

export function Header() {
  const { pathname, search } = useLocation();
  const isLearningIndex = pathname === '/learning' || pathname === '/learning/';
  const isLearningSection =
    isLearningIndex || pathname.startsWith('/learning/') || pathname.startsWith('/roadmaps');
  const isFocusedLearningNav = isLearningSection && !isLearningIndex;
  const isInsideMcqQuiz =
    pathname.startsWith('/learning/mcq-tests') && Boolean(new URLSearchParams(search).get('topic'));
  const isToolsSection = pathname === '/tools' || pathname.startsWith('/tools/');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [patternIndex, setPatternIndex] = useState(0);
  const TOTAL_PATTERNS = 24;

  // Guaranteed dynamic cycle rotation every 4.8s across 24 distinct flight paths
  useEffect(() => {
    const timer = setInterval(() => {
      setPatternIndex((prev) => {
        const candidates = Array.from({ length: TOTAL_PATTERNS }, (_, i) => i).filter((idx) => idx !== prev);
        return candidates[Math.floor(Math.random() * candidates.length)];
      });
    }, 4800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-white/90 backdrop-blur-md border-b border-neutral-200/80 transition-all duration-200">
        <Container>
          <div className="flex items-center justify-between h-16">
            {/* Brand */}
            <Link to="/" className="flex items-center group" aria-label="ToolSAP Home">
              <span className="relative inline-flex items-center select-none py-2 px-1.5 -my-2 -mx-1.5 overflow-visible">
                {/* Base Text Layer */}
                <span className="text-xl sm:text-2xl font-extrabold text-neutral-900 tracking-tight font-sans">
                  Tool<span className="text-primary-600">SAP</span>
                </span>
                {/* Negative Mask Inverted Layer (Randomized Straight, Opposite, Zig-Zag, Snake, Speed, Figure-8) */}
                <span
                  key={patternIndex}
                  className={`jitter-path-${patternIndex} absolute inset-0 flex items-center px-1.5 pointer-events-none select-none bg-neutral-950 dark:bg-white`}
                  aria-hidden="true"
                >
                  <span className="text-xl sm:text-2xl font-extrabold tracking-tight font-sans whitespace-nowrap">
                    <span className="text-white dark:text-neutral-950">Tool</span>
                    <span className="text-sky-400 dark:text-primary-600">SAP</span>
                  </span>
                </span>
              </span>
            </Link>

            {/* Desktop Navigation - Lightswind Proximity Animated Dock */}
            <NavDock
              items={isFocusedLearningNav ? learningDockItems : navItems}
              ariaLabel={isFocusedLearningNav ? 'Learning navigation' : 'Primary navigation'}
            />

            {/* Desktop Actions */}
            <div className="hidden md:flex items-center gap-2.5">
              {!isFocusedLearningNav && (
                <AnimatedSearchBar
                  size="sm"
                  readOnly
                  accentTheme={isLearningSection ? 'emerald' : isToolsSection ? 'sky' : 'primary'}
                  placeholder={
                    isLearningSection
                      ? 'Search courses & roadmaps...'
                      : isToolsSection
                        ? 'Search XML, XPath, Groovy...'
                        : 'Search tools & docs...'
                  }
                  showShortcut={true}
                  onClick={() => setSearchOpen(true)}
                  className={isLearningSection || isToolsSection ? 'w-52 lg:w-64' : 'w-48 lg:w-56'}
                />
              )}
              {isLearningSection ? (
                <>
                  <Link
                    to={isLearningIndex ? '/learning/roadmaps' : '/learning'}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 rounded-xl hover:bg-emerald-600 transition-colors shadow-xs whitespace-nowrap"
                  >
                    {isLearningIndex ? (
                      <>
                        <Route className="h-3.5 w-3.5" />
                        <span>Career Roadmaps</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Learning Hub</span>
                      </>
                    )}
                  </Link>
                  <Link
                    to={isInsideMcqQuiz ? '/learning/mcq-tests' : '/tools'}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 rounded-xl hover:border-emerald-300 hover:text-emerald-700 transition-colors shadow-2xs whitespace-nowrap"
                  >
                    {isInsideMcqQuiz ? (
                      <>
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>All Tests</span>
                      </>
                    ) : (
                      <>
                        <span>Playgrounds</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </Link>
                </>
              ) : isToolsSection ? (
                <>
                  <Link
                    to="/learning"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 rounded-xl hover:bg-primary-600 transition-colors shadow-xs whitespace-nowrap"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Start Learning</span>
                  </Link>
                  <Link
                    to="/tools"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 rounded-xl hover:border-primary-300 hover:text-primary-700 transition-colors shadow-2xs whitespace-nowrap"
                  >
                    <span>Playgrounds</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/tools"
                    className="text-xs font-semibold text-neutral-600 hover:text-neutral-900 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
                  >
                    Free Tools
                  </Link>
                  <Link
                    to="/learning"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-primary-600 rounded-xl hover:bg-primary-700 active:bg-primary-800 transition-all duration-150 shadow-xs hover:shadow-sm"
                  >
                    <span>Start Learning</span>
                    <span className="text-primary-200">→</span>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Actions & Menu Trigger */}
            <div className="flex md:hidden items-center gap-1">
              {!isFocusedLearningNav && (
                <button
                  type="button"
                  className="p-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Open search"
                  title="Search (⌘K)"
                >
                  <Search className="h-5 w-5" />
                </button>
              )}
              <button
                className="p-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors focus-visible:outline-2 focus-visible:outline-primary-500"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </Container>
      </header>

      {/* Mobile Navigation */}
      <MobileNav
        isOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        items={isFocusedLearningNav ? learningDockItems : navItems}
        onOpenSearch={() => setSearchOpen(true)}
      />

      {/* Search Modal */}
      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        mode={isLearningSection ? 'learning' : isToolsSection ? 'tools' : 'all'}
      />
    </>
  );
}
