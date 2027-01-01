import { useEffect, useState } from 'react';
import {
  Download,
  FileCode2,
  Folder,
  FolderOpen,
  GitBranch,
  Keyboard,
  Menu,
  MessageSquare,
  Monitor,
  Pause,
  Play,
  Plus,
  Settings,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import { getBackend } from '../backend';
import type { ThemeMode } from '../core/model/types';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';

const RIBBON_WORDS = ['DRAFT', 'WEAVE', 'DIAGRAM', 'CODE', 'LOCAL', 'SHIP'];

function WovenDIcon({
  size = 26,
  fill = '#ffffff',
}: {
  size?: number;
  fill?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M47 73 V32 H61 A32 32 0 0 1 61 96 H42.5"
        stroke={fill}
        strokeWidth="10"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
      <path
        d="M34 41.5 V82 H61 A18 18 0 0 0 61 46 H56.5"
        stroke={fill}
        strokeWidth="10"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export function HomePage() {
  const { setShowHome, setSection, openModal, refreshWorkspace, theme, setTheme } = useAppStore();
  const openDocument = useEditorStore((s) => s.openDocument);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 120);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const goToDashboard = (section: 'all' | 'templates' = 'all') => {
    setSection(section, null);
    setShowHome(false);
    setMobileMenuOpen(false);
  };

  const handleCreateProject = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const created = await getBackend().createDocument({
        title: 'Untitled Project',
        folderId: null,
      });
      await refreshWorkspace();
      setShowHome(false);
      await openDocument(created.meta.id);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="dl-home" id="top">
      {/* Top navigation bar (transparent over sky, floating pill logo & button on scroll) */}
      <header className="fixed top-0 left-0 right-0 z-40 h-20 flex items-center">
        <div className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 flex items-center justify-between gap-4">
          <a
            href="#top"
            className={`inline-flex items-center gap-2 font-bold text-lg tracking-tight shrink-0 transition-all duration-200 ${
              scrolled
                ? 'bg-white text-[#111214] px-4 py-2 rounded-full shadow-lg'
                : 'text-white px-1 py-1'
            }`}
          >
            <WovenDIcon size={24} fill={scrolled ? '#111214' : '#ffffff'} />
            <span>Draftloom</span>
          </a>

          {!scrolled && (
            <nav
              className="hidden lg:flex items-center gap-7 text-[15px] font-semibold text-white/95"
              aria-label="Primary"
            >
              <a href="#canvas" className="hover:underline underline-offset-4">
                Canvas
              </a>
              <a href="#arrows" className="hover:underline underline-offset-4">
                Arrows
              </a>
              <a href="#dsl" className="hover:underline underline-offset-4">
                DSL Sync
              </a>
              <a href="#docs" className="hover:underline underline-offset-4">
                Docs
              </a>
              <a href="#local-first" className="hover:underline underline-offset-4">
                Local-First
              </a>
              <button
                type="button"
                onClick={() => goToDashboard('all')}
                className="hover:underline underline-offset-4 cursor-pointer"
              >
                Projects
              </button>
              <a
                href="https://github.com/amrit978/Draftloom"
                target="_blank"
                rel="noreferrer"
                className="hover:underline underline-offset-4"
              >
                GitHub
              </a>
            </nav>
          )}

          <div className="hidden lg:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-white text-[#111214] text-sm font-semibold shadow-sm hover:bg-[#f2f3f5] transition-colors cursor-pointer"
            >
              Open App
            </button>
          </div>

          <button
            type="button"
            className={`lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full cursor-pointer ${
              scrolled ? 'bg-white text-[#111214] shadow-lg' : 'text-white hover:bg-white/15'
            }`}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            className="lg:hidden absolute top-20 left-4 right-4 rounded-3xl p-5 flex flex-col gap-2 text-base font-semibold text-white border border-white/15 shadow-2xl"
            style={{ background: '#0c2f29' }}
            aria-label="Mobile navigation"
          >
            <a href="#canvas" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2">
              Canvas
            </a>
            <a href="#arrows" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2">
              Arrows
            </a>
            <a href="#dsl" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2">
              DSL Sync
            </a>
            <a href="#docs" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2">
              Docs
            </a>
            <a href="#local-first" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2">
              Local-First
            </a>
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="py-2.5 px-2 text-left cursor-pointer"
            >
              Projects
            </button>
            <a
              href="https://github.com/amrit978/Draftloom"
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-2"
            >
              GitHub
            </a>
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="dl-home-btn-white mt-2 w-full cursor-pointer"
            >
              Open App
            </button>
          </nav>
        )}
      </header>

      <main>
        {/* HERO: exact asymmetric 2-column split + bottom centered dual CTAs */}
        <section className="relative pt-24 pb-16 sm:pt-32 sm:pb-24 px-5 sm:px-8 overflow-x-clip">
          <div className="max-w-[1300px] mx-auto grid lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            <div className="lg:col-span-5 text-left relative z-10">
              <h1 className="dl-home-display text-[42px] sm:text-[54px] lg:text-[56px] text-white">
                Docs &amp; diagrams that live in your folders
              </h1>
              <p className="mt-6 text-base sm:text-[19px] leading-[1.5] text-white/90 max-w-[460px] font-medium">
                Draftloom is built for writing specs beside live architecture diagrams, auto-bending
                arrows, and two-way DSL code. Free, open source, and offline by default.
              </p>
            </div>

            <div className="lg:col-span-7 relative">
              <img
                src="/brand/hero-scene.jpg"
                alt="Angled desktop monitor and phone showing Draftloom technical diagram canvas with glowing rounded shapes and arrow connectors"
                width={1376}
                height={768}
                fetchPriority="high"
                className="w-full h-auto object-cover lg:scale-[1.08]"
                style={{
                  filter: 'hue-rotate(-68deg) saturate(0.86)',
                  mixBlendMode: 'lighten',
                  maskImage:
                    'radial-gradient(ellipse 78% 76% at 56% 50%, black 48%, transparent 94%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 78% 76% at 56% 50%, black 48%, transparent 94%)',
                }}
              />
            </div>
          </div>

          {/* Centered dual rounded CTAs directly beneath hero columns */}
          <div className="max-w-3xl mx-auto mt-10 sm:mt-14 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => void handleCreateProject()}
              disabled={creating}
              className="dl-home-btn-white w-full sm:w-auto cursor-pointer"
            >
              <Plus size={19} aria-hidden="true" />
              {creating ? 'Creating project...' : 'Create a project'}
            </button>
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="dl-home-btn-accent w-full sm:w-auto cursor-pointer"
            >
              <FolderOpen size={19} aria-hidden="true" />
              Open Draftloom in your browser
            </button>
          </div>
        </section>

        {/* CARD 1: Media LEFT (magenta) -> Text RIGHT */}
        <section id="canvas" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 dl-home-card-media dl-media-amber">
                <div className="relative w-full max-w-[460px] flex flex-col items-center gap-5">
                  {/* Mock floating shape-picker card */}
                  <div className="w-full rounded-[28px] bg-[#161c1a]/95 border border-white/15 p-5 shadow-2xl">
                    <div className="flex items-center justify-between text-xs font-semibold text-white/75 mb-4">
                      <span>Shapes &amp; Icons</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#47c7b1]/20 text-[#86efdb]">
                        Transparent
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-3">
                      {['Rect', 'Round', 'Circle', 'Diamond', 'Hex', 'DB', 'Cloud', 'Queue'].map(
                        (name, idx) => (
                          <div
                            key={name}
                            className={`rounded-xl py-3 text-center text-xs font-semibold border ${
                              idx === 5
                                ? 'bg-[#0e6b5c] border-[#47c7b1] text-white'
                                : 'bg-white/5 border-white/12 text-white/85'
                            }`}
                          >
                            {name}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal('icons')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#0e6b5c] hover:bg-[#138270] border border-[#47c7b1]/40 text-white text-sm font-semibold shadow-xl transition-colors cursor-pointer"
                  >
                    <Upload size={16} aria-hidden="true" />
                    Browse Icon Palette
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 px-4 sm:px-6 py-2 lg:pr-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-white">
                  Make your diagrams stand out
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-white/88 font-medium">
                  Start with clean blank shapes, morph any node in place without losing connectors,
                  switch between transparent and filled styles, or drop in sanitized custom SVGs and
                  cloud icons.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 2: Text LEFT -> Media RIGHT (emerald) */}
        <section id="arrows" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 px-4 sm:px-6 py-2 lg:pl-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-white">
                  Bend arrows anywhere you draw
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-white/88 font-medium">
                  Draw straight, curved, or auto-bending orthogonal arrows freely on empty canvas
                  with no helper box required. Drag the center handle to reshape elbows or arcs, or
                  sketch freely with the pen and eraser dock.
                </p>
              </div>

              <div className="lg:col-span-7 order-1 lg:order-2 dl-home-card-media dl-media-emerald">
                <div className="w-full max-w-[490px] rounded-[28px] bg-[#111716]/92 border border-white/15 p-5 shadow-2xl">
                  <svg
                    viewBox="0 0 440 230"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Free auto-bending elbow arrow with draggable endpoint dots and center bend handle"
                  >
                    <defs>
                      <marker
                        id="cardArrow"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto"
                      >
                        <path d="M 0 1 L 9 5 L 0 9 z" fill="#47C7B1" />
                      </marker>
                    </defs>
                    <path
                      d="M 48 56 L 176 56 Q 186 56 186 66 L 186 154 Q 186 164 196 164 L 386 164"
                      fill="none"
                      stroke="#47C7B1"
                      strokeWidth="4"
                      markerEnd="url(#cardArrow)"
                    />
                    <circle cx="48" cy="56" r="8" fill="#111716" stroke="#47C7B1" strokeWidth="3" />
                    <circle cx="186" cy="110" r="8" fill="#47C7B1" stroke="#111716" strokeWidth="3" />
                    <circle cx="386" cy="164" r="8" fill="#111716" stroke="#47C7B1" strokeWidth="3" />
                    <path
                      d="M 52 192 C 98 168, 134 212, 184 188"
                      fill="none"
                      stroke="#e6faf5"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <rect
                      x="252"
                      y="32"
                      width="144"
                      height="66"
                      rx="14"
                      fill="transparent"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                  </svg>
                  <div className="mt-3 flex items-center justify-center gap-2 text-xs font-semibold">
                    <span className="px-3 py-1 rounded-full bg-[#47c7b1] text-[#0b1312]">
                      Elbow (bend)
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white/10 text-white/85">
                      Arc (curve)
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white/10 text-white/85">
                      Straight
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 3: Media LEFT (indigo) -> Text RIGHT */}
        <section id="dsl" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 dl-home-card-media dl-media-slate">
                <div className="w-full max-w-[460px] flex flex-col sm:flex-row items-stretch gap-4">
                  <div className="flex-1 rounded-2xl bg-[#101819] border border-white/12 p-4 font-mono text-xs leading-relaxed text-left shadow-2xl">
                    <div className="text-white/55 mb-2 flex items-center gap-1.5">
                      <FileCode2 size={14} aria-hidden="true" />
                      <span>architecture.dsl</span>
                    </div>
                    <div className="text-[#7fd9e8]">diagram architecture</div>
                    <div className="text-white/90 mt-2">api &quot;Gateway&quot;</div>
                    <div className="text-white/90">queue &quot;Events&quot;</div>
                    <div className="text-white/90">db &quot;Orders&quot;</div>
                    <div className="text-[#47c7b1] mt-2">api -&gt; queue</div>
                    <div className="text-[#47c7b1]">queue -&gt; db</div>
                  </div>
                  <div className="flex flex-col justify-center gap-2.5">
                    <span className="px-4 py-2.5 rounded-2xl bg-[#0e6b5c] border border-[#47c7b1]/35 text-white text-sm font-semibold shadow-lg">
                      Two-way sync
                    </span>
                    <span className="px-4 py-2.5 rounded-2xl bg-[#161e1d] text-white/90 text-xs font-medium border border-white/10 shadow-lg">
                      Invalid code keeps last valid canvas
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 px-4 sm:px-6 py-2 lg:pr-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-white">
                  Write code, watch it draw itself
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-white/88 font-medium">
                  Build flowcharts, cloud architecture, sequence diagrams, ER schemas, and BPMN
                  swimlanes with a readable DSL. Manual positions stay intact every time you re-parse.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FULL-WIDTH MARQUEE RIBBON (matches Discord PLAY / CHAT / HANG OUT band) */}
        <div className="dl-home-ribbon my-10 sm:my-14 py-5 overflow-hidden">
          <div className="flex items-center">
            <div className="flex-1 overflow-hidden">
              <div
                className="dl-home-marquee-track dl-home-display text-3xl sm:text-5xl text-white"
                data-paused={marqueePaused ? 'true' : 'false'}
              >
                {[...RIBBON_WORDS, ...RIBBON_WORDS, ...RIBBON_WORDS, ...RIBBON_WORDS].map(
                  (word, idx) => (
                    <span key={`${word}-${idx}`} className="inline-flex items-center gap-10 whitespace-nowrap">
                      <span>{word}</span>
                      <WovenDIcon size={34} fill="#ffffff" />
                    </span>
                  )
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMarqueePaused((p) => !p)}
              aria-label={marqueePaused ? 'Play scrolling banner' : 'Pause scrolling banner'}
              className="mr-5 ml-2 shrink-0 w-10 h-10 rounded-full flex items-center justify-center bg-black/25 hover:bg-black/40 text-white cursor-pointer"
            >
              {marqueePaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* CARD 4: Text LEFT -> Media RIGHT (plum) */}
        <section id="docs" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 px-4 sm:px-6 py-2 lg:pl-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-white">
                  Specs, wikilinks &amp; comments together
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-white/88 font-medium">
                  Draft Markdown documents with tables, checklists, callouts, highlighted code, and
                  live diagram embeds right beside your canvas. Pin offline comments anywhere on a
                  design.
                </p>
              </div>

              <div className="lg:col-span-7 order-1 lg:order-2 dl-home-card-media dl-media-copper">
                <div className="w-full max-w-[380px] rounded-[28px] bg-[#1a1614] border border-white/15 p-5 shadow-2xl space-y-3 text-left">
                  <div className="text-xs font-semibold text-white/60">Design Spec</div>
                  <div className="text-lg font-bold text-white">Retry &amp; Dead-Letter Policy</div>
                  <p className="text-sm text-white/80 leading-relaxed">
                    Linked from <span className="text-[#7be0cf] font-medium">[[Orders-Service]]</span>{' '}
                    and backed by a live embedded diagram.
                  </p>
                  <div className="rounded-xl bg-white/8 border border-white/10 p-3 flex items-start gap-2.5">
                    <MessageSquare size={16} className="text-[#47c7b1] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-xs text-white/90">
                      <div className="font-semibold">Pinned offline comment</div>
                      <div className="text-white/70 mt-0.5">Verify exponential backoff cap at 60s.</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 5: Media LEFT (teal) -> Text RIGHT */}
        <section id="local-first" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 dl-home-card-media dl-media-teal">
                <div className="w-full max-w-[400px] rounded-[28px] bg-[#101514] border border-white/15 p-6 shadow-2xl font-mono text-sm text-left space-y-2.5">
                  <div className="flex items-center gap-2 text-[#47c7b1] font-semibold">
                    <Folder size={16} aria-hidden="true" />
                    <span>my-project.dloom/</span>
                  </div>
                  <div className="pl-6 text-white/90">doc.md</div>
                  <div className="pl-6 text-white/90">meta.json</div>
                  <div className="pl-6 text-white/90">diagrams/architecture.dsl</div>
                  <div className="pl-6 text-white/90">diagrams/architecture.layout.json</div>
                  <div className="pl-6 text-white/70">assets/</div>
                  <div className="pt-3 mt-2 border-t border-white/10 flex items-center gap-2 text-xs text-[#86efdb] font-sans font-semibold">
                    <GitBranch size={14} aria-hidden="true" />
                    <span>Git-friendly plain files with snapshot history</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 px-4 sm:px-6 py-2 lg:pr-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-white">
                  Always keep total ownership
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-white/88 font-medium">
                  No cloud lock-in, no subscriptions, no telemetry. Every project is an ordinary
                  folder you can version with Git, inspect with any editor, and open offline forever.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 6: Text LEFT -> Media RIGHT (indigo vertical platform badges, exact Discord rhythm) */}
        <section className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 px-4 sm:px-6 py-2 lg:pl-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-white">
                  Wherever you build, draft right here
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-white/88 font-medium">
                  Run Draftloom as a local Tauri desktop app on Windows, macOS, and Linux, or open
                  it in the browser. Import Mermaid, SQL DDL, and draw.io; export SVG, PNG, PDF, and
                  Markdown.
                </p>
              </div>

              <div className="lg:col-span-7 order-1 lg:order-2 dl-home-card-media dl-media-slate">
                <div className="w-full max-w-[440px] flex flex-col gap-3.5 items-start sm:pl-6">
                  {[
                    { icon: Monitor, label: 'Windows / macOS / Linux Desktop (Tauri v2)' },
                    { icon: Terminal, label: 'Browser Cache (No Login Needed)' },
                    { icon: Download, label: 'Export SVG, PNG, PDF & Markdown' },
                    { icon: Upload, label: 'Import Mermaid, SQL DDL & draw.io' },
                    { icon: Keyboard, label: 'Full Keyboard Control & WCAG 2.2 AA' },
                  ].map(({ icon: Icon, label }) => (
                    <div
                      key={label}
                      className="flex items-center gap-3.5 rounded-full bg-white/12 border border-white/15 pr-5 pl-2 py-2 text-sm font-semibold text-white backdrop-blur-sm"
                    >
                      <span className="w-9 h-9 rounded-full bg-[#faf9f6] text-[#0a4a3f] flex items-center justify-center shrink-0">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA section + seamless bottom-edge 3D diorama */}
        <section className="relative pt-20 sm:pt-28 text-center overflow-hidden">
          <div className="relative z-10 max-w-5xl mx-auto px-5 pb-6">
            <h2 className="dl-home-display text-3xl sm:text-[52px] text-white">
              You can&apos;t scroll anymore.
              <br />
              Better go draft.
            </h2>
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                onClick={() => void handleCreateProject()}
                disabled={creating}
                className="dl-home-btn-white cursor-pointer"
              >
                <Plus size={19} aria-hidden="true" />
                {creating ? 'Creating project...' : 'Create a project'}
              </button>
            </div>
          </div>

          <div className="w-full -mt-4 sm:-mt-8">
            <img
              src="/brand/footer-scene.jpg"
              alt="Floating geometric diagram shapes, drafting stylus, and cyan-magenta connector ribbons along the horizon"
              width={1376}
              height={768}
              loading="lazy"
              className="w-full max-h-[340px] object-cover object-bottom block"
              style={{
                filter: 'hue-rotate(-68deg) saturate(0.86)',
                maskImage: 'linear-gradient(to bottom, transparent 0%, black 38%, black 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, black 38%, black 100%)',
              }}
            />
          </div>
        </section>
      </main>

      {/* Discord-matched full-bleed royal-indigo footer with giant edge-to-edge wordmark */}
      <footer className="dl-home-footer pt-16 sm:pt-20 overflow-hidden">
        <div className="max-w-[1260px] mx-auto px-5 sm:px-8 grid grid-cols-2 md:grid-cols-12 gap-10 pb-16 sm:pb-20 text-sm">
          {/* Brand + Language/Theme dropdown + icons */}
          <div className="col-span-2 md:col-span-4 space-y-6">
            <a
              href="#top"
              aria-label="Draftloom back to top"
              className="inline-flex items-center gap-2.5 text-white font-bold text-xl"
            >
              <WovenDIcon size={36} fill="#ffffff" />
            </a>

            <div className="space-y-2 max-w-[220px]">
              <label htmlFor="home-theme-select" className="block text-xs font-semibold text-white/75">
                App Theme
              </label>
              <select
                id="home-theme-select"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeMode)}
                className="w-full h-11 rounded-xl bg-white/15 border border-white/20 px-3.5 text-sm font-medium text-white cursor-pointer"
              >
                <option value="light" className="text-[#111214]">
                  Light
                </option>
                <option value="dark" className="text-[#111214]">
                  Dark
                </option>
                <option value="high-contrast" className="text-[#111214]">
                  High contrast
                </option>
                <option value="colorblind" className="text-[#111214]">
                  Color-blind safe
                </option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-white/75">Quick Links</div>
              <div className="flex items-center gap-4 text-white">
                <a
                  href="https://github.com/amrit978/Draftloom"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Draftloom GitHub repository"
                  className="hover:opacity-75 transition-opacity"
                >
                  <GitBranch size={20} aria-hidden="true" />
                </a>
                <button
                  type="button"
                  aria-label="Keyboard shortcuts"
                  onClick={() => openModal('help')}
                  className="hover:opacity-75 transition-opacity cursor-pointer"
                >
                  <Keyboard size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Import and export"
                  onClick={() => openModal('export-import')}
                  className="hover:opacity-75 transition-opacity cursor-pointer"
                >
                  <Download size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="App settings"
                  onClick={() => openModal('settings')}
                  className="hover:opacity-75 transition-opacity cursor-pointer"
                >
                  <Settings size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-white/65">Product</h3>
            <ul className="space-y-2.5 text-white font-medium">
              <li>
                <button type="button" onClick={() => goToDashboard('all')} className="hover:underline cursor-pointer">
                  Open App
                </button>
              </li>
              <li>
                <button type="button" onClick={() => void handleCreateProject()} className="hover:underline cursor-pointer">
                  Create Project
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openModal('export-import')} className="hover:underline cursor-pointer">
                  Import &amp; Export
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openModal('icons')} className="hover:underline cursor-pointer">
                  Icon Palette
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-white/65">Features</h3>
            <ul className="space-y-2.5 text-white font-medium">
              <li>
                <a href="#canvas" className="hover:underline">
                  Canvas &amp; Shapes
                </a>
              </li>
              <li>
                <a href="#arrows" className="hover:underline">
                  Auto-Bending Arrows
                </a>
              </li>
              <li>
                <a href="#dsl" className="hover:underline">
                  Two-Way DSL
                </a>
              </li>
              <li>
                <a href="#docs" className="hover:underline">
                  Markdown Specs
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-white/65">Resources</h3>
            <ul className="space-y-2.5 text-white font-medium">
              <li>
                <button type="button" onClick={() => openModal('help')} className="hover:underline cursor-pointer">
                  Shortcuts &amp; DSL
                </button>
              </li>
              <li>
                <a href="#local-first" className="hover:underline">
                  Folder Format
                </a>
              </li>
              <li>
                <button type="button" onClick={() => openModal('settings')} className="hover:underline cursor-pointer">
                  Accessibility
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openModal('ai')} className="hover:underline cursor-pointer">
                  Optional AI
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-white/65">Open Source</h3>
            <ul className="space-y-2.5 text-white font-medium">
              <li>
                <a
                  href="https://github.com/amrit978/Draftloom"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  GitHub Repo
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/amrit978/Draftloom/blob/main/LICENSE"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  MIT License
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/amrit978/Draftloom/blob/main/README.md"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  README
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/amrit978/Draftloom/issues"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  Report Issue
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Iconic tall bottom wordmark fading smoothly from the top */}
        <div className="dl-home-giant-wordmark px-2 pb-2 overflow-hidden" aria-hidden="true">
          Draftloom
        </div>
      </footer>
    </div>
  );
}
