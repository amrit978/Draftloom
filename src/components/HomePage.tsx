import { useEffect, useState, type ReactNode } from 'react';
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
  RotateCcw,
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

const SHAPE_OPTIONS = [
  { id: 'rect', label: 'Rect' },
  { id: 'rounded', label: 'Round' },
  { id: 'circle', label: 'Circle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'hex', label: 'Hex' },
  { id: 'cylinder', label: 'DB' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'queue', label: 'Queue' },
] as const;

type DemoShapeId = (typeof SHAPE_OPTIONS)[number]['id'];
type DemoRoute = 'orthogonal' | 'smooth' | 'straight';
type DemoDslTab = 'arch' | 'flow' | 'seq';
type DemoDocTab = 'spec' | 'links' | 'comment';
type DemoFileId = 'doc' | 'meta' | 'dsl' | 'layout' | 'assets';

const DSL_DEMOS: Record<
  DemoDslTab,
  { label: string; filename: string; lines: string[]; nodes: string[] }
> = {
  arch: {
    label: 'Architecture',
    filename: 'architecture.dsl',
    lines: [
      'diagram architecture',
      'api "Gateway"',
      'queue "Events"',
      'db "Orders"',
      'api -> queue',
      'queue -> db',
    ],
    nodes: ['Gateway', 'Events', 'Orders'],
  },
  flow: {
    label: 'Flowchart',
    filename: 'approval.dsl',
    lines: [
      'diagram flowchart',
      'start "Submit"',
      'check "Valid?"',
      'done "Merged"',
      'start -> check',
      'check -> done : "Yes"',
    ],
    nodes: ['Submit', 'Valid?', 'Merged'],
  },
  seq: {
    label: 'Sequence',
    filename: 'checkout.dsl',
    lines: [
      'diagram sequence',
      'user "Client"',
      'api "API"',
      'db "Database"',
      'user -> api : "Pay"',
      'api -> db : "Commit"',
    ],
    nodes: ['Client', 'API', 'Database'],
  },
};

const FILE_PREVIEWS: Record<DemoFileId, { path: string; body: string }> = {
  doc: {
    path: 'my-project.dloom/doc.md',
    body: '# Orders Service\n\nLinked notes: [[Checkout-Flow]]\n\n- [x] Idempotent writes\n- [ ] Retry backoff spec',
  },
  meta: {
    path: 'my-project.dloom/meta.json',
    body: '{\n  "schemaVersion": 1,\n  "title": "Orders Service",\n  "tags": ["backend", "local"]\n}',
  },
  dsl: {
    path: 'my-project.dloom/diagrams/architecture.dsl',
    body: 'diagram architecture "Orders"\napi "Gateway"\ndb "Postgres"\napi -> db : "SQL"',
  },
  layout: {
    path: 'my-project.dloom/diagrams/architecture.layout.json',
    body: '{\n  "nodes": {\n    "api": { "x": 120, "y": 80 },\n    "db": { "x": 380, "y": 80 }\n  }\n}',
  },
  assets: {
    path: 'my-project.dloom/assets/',
    body: 'Sanitized custom SVGs and images\nstored right beside your project.\nZero cloud upload required.',
  },
};

function WovenDIcon({ size = 26, fill = '#ffffff' }: { size?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" fill="none" aria-hidden="true" className="shrink-0">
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

/** Interactive mouse-reactive 3D tilt wrapper for showcase media wells. */
function TiltWell({ children, className }: { children: ReactNode; className: string }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  return (
    <div
      className={`${className} dl-interactive-tile`}
      onPointerMove={(e) => {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        setTilt({ rx: -py * 7, ry: px * 7 });
      }}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
    >
      <div
        className="dl-interactive-tile-inner w-full flex flex-col items-center justify-center"
        style={{ transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }}
      >
        {children}
      </div>
    </div>
  );
}

function GlassCube() {
  return (
    <div className="dl-3d-cube" aria-hidden="true">
      <span className="f-front" />
      <span className="f-back" />
      <span className="f-right" />
      <span className="f-left" />
      <span className="f-top" />
      <span className="f-bottom" />
    </div>
  );
}

function ShapePreviewSvg({ shape, filled }: { shape: DemoShapeId; filled: boolean }) {
  const fill = filled ? 'rgba(71, 199, 177, 0.28)' : 'transparent';
  const stroke = filled ? '#86efdb' : '#faf9f6';
  return (
    <svg viewBox="0 0 120 74" className="w-28 h-[68px]" aria-hidden="true">
      {shape === 'rect' && (
        <rect x="16" y="12" width="88" height="50" rx="3" fill={fill} stroke={stroke} strokeWidth="2.6" />
      )}
      {shape === 'rounded' && (
        <rect x="16" y="12" width="88" height="50" rx="14" fill={fill} stroke={stroke} strokeWidth="2.6" />
      )}
      {shape === 'circle' && (
        <ellipse cx="60" cy="37" rx="36" ry="26" fill={fill} stroke={stroke} strokeWidth="2.6" />
      )}
      {shape === 'diamond' && (
        <polygon points="60,8 106,37 60,66 14,37" fill={fill} stroke={stroke} strokeWidth="2.6" />
      )}
      {shape === 'hex' && (
        <polygon points="34,11 86,11 106,37 86,63 34,63 14,37" fill={fill} stroke={stroke} strokeWidth="2.6" />
      )}
      {shape === 'cylinder' && (
        <>
          <path
            d="M24 22 C24 12 96 12 96 22 L96 52 C96 62 24 62 24 52 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.6"
          />
          <ellipse cx="60" cy="22" rx="36" ry="9" fill={fill} stroke={stroke} strokeWidth="2.6" />
        </>
      )}
      {shape === 'cloud' && (
        <path
          d="M32 56 H86 A16 16 0 0 0 86 26 A20 20 0 0 0 48 18 A16 16 0 0 0 32 56 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.6"
        />
      )}
      {shape === 'queue' && (
        <>
          <rect x="16" y="16" width="88" height="42" rx="10" fill={fill} stroke={stroke} strokeWidth="2.6" />
          <line x1="42" y1="16" x2="42" y2="58" stroke={stroke} strokeWidth="2.4" />
          <line x1="78" y1="16" x2="78" y2="58" stroke={stroke} strokeWidth="2.4" />
        </>
      )}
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

  // Interactive showcase states
  const [demoShape, setDemoShape] = useState<DemoShapeId>('cylinder');
  const [demoFilled, setDemoFilled] = useState(false);
  const [demoRoute, setDemoRoute] = useState<DemoRoute>('orthogonal');
  const [demoFlip, setDemoFlip] = useState(false);
  const [demoDslTab, setDemoDslTab] = useState<DemoDslTab>('arch');
  const [demoDocTab, setDemoDocTab] = useState<DemoDocTab>('spec');
  const [demoNote, setDemoNote] = useState('Verify exponential backoff cap at 60s.');
  const [demoFile, setDemoFile] = useState<DemoFileId>('doc');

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

  const handleCreateProject = async (initialDsl?: { name: string; dsl: string; title: string }) => {
    if (creating) return;
    setCreating(true);
    try {
      const created = await getBackend().createDocument({
        title: initialDsl?.title ?? 'Untitled Project',
        folderId: null,
        initialDiagram: initialDsl ? { name: initialDsl.name, dsl: initialDsl.dsl } : undefined,
      });
      await refreshWorkspace();
      // Always push #/projects before #/project/<id> so Back returns to Dashboard, then Home
      setShowHome(false);
      await openDocument(created.meta.id);
    } finally {
      setCreating(false);
    }
  };

  const activeDsl = DSL_DEMOS[demoDslTab];
  const bendX = demoFlip ? 286 : 186;
  const arrowPath =
    demoRoute === 'orthogonal'
      ? `M 48 56 L ${bendX - 10} 56 Q ${bendX} 56 ${bendX} 66 L ${bendX} 154 Q ${bendX} 164 ${bendX + 10} 164 L 386 164`
      : demoRoute === 'smooth'
        ? `M 48 56 Q ${demoFlip ? 300 : 120} ${demoFlip ? 30 : 210} 386 164`
        : 'M 48 56 L 386 164';
  const handlePt: [number, number] =
    demoRoute === 'orthogonal'
      ? [bendX, 110]
      : demoRoute === 'smooth'
        ? [demoFlip ? 259 : 169, demoFlip ? 70 : 160]
        : [217, 110];

  return (
    <div className="dl-home" id="top">
      {/* Shared SVG chalk-sketch roughness filter for Home Page boxes & accents */}
      <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
        <defs>
          <filter id="dl-home-chalk" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.045 0.06"
              numOctaves="3"
              seed="9"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="2.8"
              xChannelSelector="R"
              yChannelSelector="G"
              result="rough"
            />
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              seed="5"
              result="grain"
            />
            <feColorMatrix
              in="grain"
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.2 0.84"
              result="grainAlpha"
            />
            <feComposite in="rough" in2="grainAlpha" operator="in" />
          </filter>
        </defs>
      </svg>

      {/* Top navigation bar */}
      <header className="fixed top-0 left-0 right-0 z-40 h-20 flex items-center">
        <div className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 flex items-center justify-between gap-4">
          <a
            href="#top"
            className={`inline-flex items-center gap-2 font-bold text-lg tracking-tight shrink-0 transition-all duration-200 ${
              scrolled
                ? 'bg-[#faf9f6] text-[#0c211d] px-4 py-2 rounded-full shadow-lg'
                : 'text-[#faf9f6] px-1 py-1'
            }`}
          >
            <WovenDIcon size={24} fill={scrolled ? '#0c211d' : '#faf9f6'} />
            <span>Draftloom</span>
          </a>

          {!scrolled && (
            <nav
              className="hidden lg:flex items-center gap-7 text-[15px] font-semibold text-[#faf9f6]/95"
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
              className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-[#faf9f6] text-[#0c211d] text-sm font-semibold shadow-sm hover:bg-white transition-colors cursor-pointer"
            >
              Open App
            </button>
          </div>

          <button
            type="button"
            className={`lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full cursor-pointer ${
              scrolled ? 'bg-[#faf9f6] text-[#0c211d] shadow-lg' : 'text-[#faf9f6] hover:bg-white/15'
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
            className="lg:hidden absolute top-20 left-4 right-4 rounded-3xl p-5 flex flex-col gap-2 text-base font-semibold text-[#faf9f6] border border-white/15 shadow-2xl"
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
        {/* HERO */}
        <section className="relative pt-24 pb-16 sm:pt-32 sm:pb-24 px-5 sm:px-8 overflow-x-clip">
          <div className="max-w-[1300px] mx-auto grid lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            <div className="lg:col-span-5 text-left relative z-10">
              <h1 className="dl-home-display text-[42px] sm:text-[54px] lg:text-[56px] text-[#faf9f6]">
                Docs &amp; diagrams that live in your folders
              </h1>
              <p className="mt-6 text-base sm:text-[19px] leading-[1.5] text-[#e3ece9] max-w-[460px] font-medium">
                Draftloom is built for writing specs beside live architecture diagrams, auto-bending
                arrows, and two-way DSL code. Free, open source, saved right in your browser cache.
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
                  filter: 'grayscale(0.32) hue-rotate(-68deg) brightness(0.95)',
                  mixBlendMode: 'lighten',
                  maskImage:
                    'radial-gradient(ellipse 78% 76% at 56% 50%, black 48%, transparent 94%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 78% 76% at 56% 50%, black 48%, transparent 94%)',
                }}
              />
            </div>
          </div>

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

        {/* CARD 1: Interactive 3D Shape & Fill Playground */}
        <section id="canvas" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="hidden sm:block absolute -top-7 right-12 z-20">
              <GlassCube />
            </div>
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <TiltWell className="lg:col-span-7 dl-home-card-media dl-media-amber">
                <div className="w-full max-w-[460px] flex flex-col items-center gap-4">
                  <div className="w-full rounded-[28px] bg-[#161c1a]/95 border border-white/15 p-5 shadow-2xl space-y-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-white/80">
                      <span>Try a shape</span>
                      <button
                        type="button"
                        onClick={() => setDemoFilled((v) => !v)}
                        className="px-3 py-1 rounded-full bg-[#47c7b1]/20 hover:bg-[#47c7b1]/35 text-[#86efdb] transition-colors cursor-pointer"
                      >
                        {demoFilled ? 'Filled' : 'Transparent'}
                      </button>
                    </div>
                    <div className="rounded-2xl bg-[#0d1413] border border-white/10 py-3 flex items-center justify-center">
                      <ShapePreviewSvg shape={demoShape} filled={demoFilled} />
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {SHAPE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDemoShape(opt.id)}
                          className={`rounded-xl py-2.5 text-center text-xs font-semibold border transition-all cursor-pointer ${
                            demoShape === opt.id
                              ? 'bg-[#0e6b5c] border-[#47c7b1] text-white scale-[1.03]'
                              : 'bg-white/5 hover:bg-white/12 border-white/12 text-white/85'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal('icons')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#0e6b5c] hover:bg-[#138270] border border-[#47c7b1]/45 text-white text-sm font-semibold shadow-xl transition-colors cursor-pointer"
                  >
                    <Upload size={16} aria-hidden="true" />
                    Browse Icon Palette
                  </button>
                </div>
              </TiltWell>

              <div className="lg:col-span-5 px-4 sm:px-6 py-2 lg:pr-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-[#faf9f6]">
                  Make your diagrams stand out
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-[#e3ece9] font-medium">
                  Start with clean blank shapes, morph any node in place without losing connectors,
                  switch between transparent and filled styles, or drop in sanitized custom SVGs and
                  cloud icons.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCreateProject()}
                  className="dl-home-btn-accent cursor-pointer"
                >
                  <Plus size={16} aria-hidden="true" />
                  Try on a blank canvas
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 2: Interactive Auto-Bending Arrow Showcase */}
        <section id="arrows" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="hidden sm:block absolute -top-6 left-10 z-20 dl-3d-cylinder" aria-hidden="true" />
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 px-4 sm:px-6 py-2 lg:pl-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-[#faf9f6]">
                  Bend arrows anywhere you draw
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-[#e3ece9] font-medium">
                  Draw straight, curved, or auto-bending orthogonal arrows freely on empty canvas
                  with no helper box required. Switch route styles live or flip the bend right here.
                </p>
                <button
                  type="button"
                  onClick={() => setDemoFlip((f) => !f)}
                  className="dl-home-btn-white cursor-pointer"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Flip arrow bend
                </button>
              </div>

              <TiltWell className="lg:col-span-7 order-1 lg:order-2 dl-home-card-media dl-media-emerald">
                <div className="w-full max-w-[490px] rounded-[28px] bg-[#111716]/95 border border-white/15 p-5 shadow-2xl">
                  <svg
                    viewBox="0 0 440 220"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Interactive arrow preview showing selectable elbow, arc, or straight routing"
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
                      d={arrowPath}
                      fill="none"
                      stroke="#47C7B1"
                      strokeWidth="4"
                      markerEnd="url(#cardArrow)"
                      style={{ transition: 'd 220ms ease' }}
                    />
                    <circle cx="48" cy="56" r="8" fill="#111716" stroke="#47C7B1" strokeWidth="3" />
                    <circle
                      cx={handlePt[0]}
                      cy={handlePt[1]}
                      r="8.5"
                      fill="#47C7B1"
                      stroke="#111716"
                      strokeWidth="3"
                    />
                    <circle cx="386" cy="164" r="8" fill="#111716" stroke="#47C7B1" strokeWidth="3" />
                    <path
                      d="M 52 192 C 98 168, 134 212, 184 188"
                      fill="none"
                      stroke="#e6faf5"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
                    {([
                      ['orthogonal', 'Elbow (bend)'],
                      ['smooth', 'Arc (curve)'],
                      ['straight', 'Straight'],
                    ] as const).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDemoRoute(mode)}
                        className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                          demoRoute === mode
                            ? 'bg-[#47c7b1] text-[#091412]'
                            : 'bg-white/10 hover:bg-white/20 text-white/90'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </TiltWell>
            </div>
          </div>
        </section>

        {/* CARD 3: Interactive Live DSL Preview */}
        <section id="dsl" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="hidden sm:block absolute -top-5 right-14 z-20 dl-3d-prism" aria-hidden="true" />
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <TiltWell className="lg:col-span-7 dl-home-card-media dl-media-slate">
                <div className="w-full max-w-[490px] space-y-3">
                  <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                    {(['arch', 'flow', 'seq'] as const).map((tabId) => (
                      <button
                        key={tabId}
                        type="button"
                        onClick={() => setDemoDslTab(tabId)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          demoDslTab === tabId
                            ? 'bg-[#faf9f6] text-[#0b262a]'
                            : 'bg-white/12 hover:bg-white/22 text-white'
                        }`}
                      >
                        {DSL_DEMOS[tabId].label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch gap-3.5">
                    <div className="flex-1 rounded-2xl bg-[#0e1718] border border-white/12 p-4 font-mono text-xs leading-relaxed text-left shadow-2xl">
                      <div className="text-white/60 mb-2 flex items-center gap-1.5">
                        <FileCode2 size={14} aria-hidden="true" />
                        <span>{activeDsl.filename}</span>
                      </div>
                      {activeDsl.lines.map((line, i) => (
                        <div
                          key={i}
                          className={
                            i === 0
                              ? 'text-[#7fd9e8] mb-1.5'
                              : line.includes('->')
                                ? 'text-[#47c7b1]'
                                : 'text-white/90'
                          }
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                    <div className="sm:w-40 flex flex-col justify-center gap-2 rounded-2xl bg-[#0e1718]/85 border border-white/12 p-3">
                      {activeDsl.nodes.map((node, i) => (
                        <div key={node} className="flex flex-col items-center gap-1.5">
                          <div className="w-full py-2 px-2.5 rounded-xl bg-[#0e6b5c]/45 border border-[#47c7b1]/50 text-white text-xs font-semibold text-center">
                            {node}
                          </div>
                          {i < activeDsl.nodes.length - 1 && (
                            <div className="w-0.5 h-2.5 bg-[#47c7b1]" aria-hidden="true" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </TiltWell>

              <div className="lg:col-span-5 px-4 sm:px-6 py-2 lg:pr-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-[#faf9f6]">
                  Write code, watch it draw itself
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-[#e3ece9] font-medium">
                  Switch between Architecture, Flowchart, and Sequence DSL presets. Manual node
                  positions stay intact every time you re-parse.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void handleCreateProject({
                      title: `${activeDsl.label} Draft`,
                      name: activeDsl.label,
                      dsl: activeDsl.lines.join('\n') + '\n',
                    })
                  }
                  className="dl-home-btn-accent cursor-pointer"
                >
                  Open this preset in editor
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FULL-WIDTH MARQUEE RIBBON */}
        <div className="dl-home-ribbon my-10 sm:my-14 py-5 overflow-hidden">
          <div className="flex items-center">
            <div className="flex-1 overflow-hidden">
              <div
                className="dl-home-marquee-track dl-home-display text-3xl sm:text-5xl text-[#faf9f6]"
                data-paused={marqueePaused ? 'true' : 'false'}
              >
                {[...RIBBON_WORDS, ...RIBBON_WORDS, ...RIBBON_WORDS, ...RIBBON_WORDS].map(
                  (word, idx) => (
                    <span key={`${word}-${idx}`} className="inline-flex items-center gap-10 whitespace-nowrap">
                      <span>{word}</span>
                      <WovenDIcon size={34} fill="#faf9f6" />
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

        {/* CARD 4: Interactive Docs, Backlinks & Offline Comments */}
        <section id="docs" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="hidden sm:block absolute -top-4 left-12 z-20 dl-3d-pill-shape" aria-hidden="true" />
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 px-4 sm:px-6 py-2 lg:pl-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-[#faf9f6]">
                  Specs, wikilinks &amp; comments together
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-[#e3ece9] font-medium">
                  Draft Markdown documents with tables, checklists, callouts, highlighted code, and
                  live diagram embeds right beside your canvas. Pin offline comments anywhere on a
                  design.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCreateProject()}
                  className="dl-home-btn-white cursor-pointer"
                >
                  Start writing a spec
                </button>
              </div>

              <TiltWell className="lg:col-span-7 order-1 lg:order-2 dl-home-card-media dl-media-copper">
                <div className="w-full max-w-[420px] rounded-[28px] bg-[#191513] border border-white/15 p-5 shadow-2xl space-y-4 text-left">
                  <div className="flex gap-1.5" role="tablist" aria-label="Document preview tabs">
                    {([
                      ['spec', 'Spec'],
                      ['links', 'Backlinks'],
                      ['comment', 'Comment'],
                    ] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={demoDocTab === id}
                        onClick={() => setDemoDocTab(id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          demoDocTab === id
                            ? 'bg-[#faf9f6] text-[#191513]'
                            : 'bg-white/10 hover:bg-white/20 text-white/85'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {demoDocTab === 'spec' && (
                    <div className="space-y-2.5">
                      <div className="text-lg font-bold text-white">Retry &amp; Dead-Letter Policy</div>
                      <p className="text-sm text-white/82 leading-relaxed">
                        Linked from <span className="text-[#7be0cf] font-medium">[[Orders-Service]]</span>{' '}
                        and backed by a live embedded diagram.
                      </p>
                      <div className="rounded-xl bg-white/8 border border-white/10 p-3 text-xs text-white/80">
                        Tip: Use slash commands inside any doc to insert tables, checklists, or callouts.
                      </div>
                    </div>
                  )}

                  {demoDocTab === 'links' && (
                    <div className="space-y-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-white/8 border border-white/10 text-white/90">
                        Referenced by <span className="text-[#7be0cf] font-mono">[[Orders-Service]]</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/8 border border-white/10 text-white/90">
                        Embeds <span className="text-[#7be0cf] font-mono">[[diagram:retry-flow]]</span>
                      </div>
                    </div>
                  )}

                  {demoDocTab === 'comment' && (
                    <div className="space-y-2.5">
                      <label htmlFor="demo-comment-input" className="sr-only">
                        Edit sample pinned comment
                      </label>
                      <input
                        id="demo-comment-input"
                        value={demoNote}
                        onChange={(e) => setDemoNote(e.target.value)}
                        className="w-full rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-xs text-white placeholder-white/50"
                        placeholder="Write a pinned note..."
                      />
                      <div className="rounded-xl bg-white/8 border border-white/10 p-3 flex items-start gap-2.5">
                        <MessageSquare size={15} className="text-[#47c7b1] shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="text-xs text-white/90">{demoNote || 'Empty note'}</div>
                      </div>
                    </div>
                  )}
                </div>
              </TiltWell>
            </div>
          </div>
        </section>

        {/* CARD 5: Interactive Local Folder Explorer */}
        <section id="local-first" className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="hidden sm:block absolute -top-6 right-16 z-20">
              <GlassCube />
            </div>
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <TiltWell className="lg:col-span-7 dl-home-card-media dl-media-teal">
                <div className="w-full max-w-[460px] rounded-[28px] bg-[#0e1615] border border-white/15 p-5 shadow-2xl text-left space-y-3">
                  <div className="flex items-center gap-2 text-[#47c7b1] font-mono text-sm font-semibold">
                    <Folder size={16} aria-hidden="true" />
                    <span>my-project.dloom/</span>
                  </div>
                  <div className="grid sm:grid-cols-5 gap-3">
                    <div className="sm:col-span-2 flex flex-col gap-1 font-mono text-xs">
                      {([
                        ['doc', 'doc.md'],
                        ['meta', 'meta.json'],
                        ['dsl', 'arch.dsl'],
                        ['layout', 'layout.json'],
                        ['assets', 'assets/'],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setDemoFile(id)}
                          className={`text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            demoFile === id
                              ? 'bg-[#0e6b5c] text-white font-semibold'
                              : 'text-white/75 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <pre className="sm:col-span-3 m-0 rounded-xl bg-black/35 border border-white/10 p-3 font-mono text-[11px] leading-relaxed text-[#d9f3ed] overflow-x-auto whitespace-pre-wrap">
                      {FILE_PREVIEWS[demoFile].body}
                    </pre>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-xs text-[#86efdb] font-semibold">
                    <GitBranch size={14} aria-hidden="true" />
                    <span>Saved in browser cache on web, plain folders on desktop</span>
                  </div>
                </div>
              </TiltWell>

              <div className="lg:col-span-5 px-4 sm:px-6 py-2 lg:pr-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-[#faf9f6]">
                  Always keep total ownership
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-[#e3ece9] font-medium">
                  No accounts, no login screen, no telemetry. Click any file in the preview to see
                  how Draftloom stores your projects cleanly.
                </p>
                <button
                  type="button"
                  onClick={() => goToDashboard('all')}
                  className="dl-home-btn-accent cursor-pointer"
                >
                  Open projects dashboard
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* CARD 6: Every pill is a real working button/link */}
        <section className="px-5 sm:px-8 py-10 sm:py-16">
          <div className="max-w-[1220px] mx-auto dl-home-card-outer">
            <div className="hidden sm:block absolute -top-5 left-12 z-20 dl-3d-prism" aria-hidden="true" />
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5 order-2 lg:order-1 px-4 sm:px-6 py-2 lg:pl-10 text-left space-y-5">
                <h2 className="dl-home-display text-3xl sm:text-[42px] text-[#faf9f6]">
                  Wherever you build, draft right here
                </h2>
                <p className="text-base sm:text-[18px] leading-[1.55] text-[#e3ece9] font-medium">
                  Run Draftloom on Windows, macOS, Linux, or directly in your browser cache. Every
                  capability pill on the right opens directly.
                </p>
              </div>

              <TiltWell className="lg:col-span-7 order-1 lg:order-2 dl-home-card-media dl-media-slate">
                <div className="w-full max-w-[440px] flex flex-col gap-3 items-stretch sm:pl-4">
                  <a
                    href="https://github.com/amrit978/Draftloom"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 pr-5 pl-2 py-2 text-sm font-semibold text-white transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#faf9f6] text-[#0a4a3f] flex items-center justify-center shrink-0">
                      <Monitor size={17} aria-hidden="true" />
                    </span>
                    <span>Windows / macOS / Linux Desktop (Tauri v2)</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => goToDashboard('all')}
                    className="flex items-center gap-3.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 pr-5 pl-2 py-2 text-sm font-semibold text-white text-left transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#faf9f6] text-[#0a4a3f] flex items-center justify-center shrink-0">
                      <Terminal size={17} aria-hidden="true" />
                    </span>
                    <span>Browser Cache (No Login Needed)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('export-import')}
                    className="flex items-center gap-3.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 pr-5 pl-2 py-2 text-sm font-semibold text-white text-left transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#faf9f6] text-[#0a4a3f] flex items-center justify-center shrink-0">
                      <Download size={17} aria-hidden="true" />
                    </span>
                    <span>Export SVG, PNG, PDF &amp; Markdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('export-import')}
                    className="flex items-center gap-3.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 pr-5 pl-2 py-2 text-sm font-semibold text-white text-left transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#faf9f6] text-[#0a4a3f] flex items-center justify-center shrink-0">
                      <Upload size={17} aria-hidden="true" />
                    </span>
                    <span>Import Mermaid, SQL DDL &amp; draw.io</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('help')}
                    className="flex items-center gap-3.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 pr-5 pl-2 py-2 text-sm font-semibold text-white text-left transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#faf9f6] text-[#0a4a3f] flex items-center justify-center shrink-0">
                      <Keyboard size={17} aria-hidden="true" />
                    </span>
                    <span>Full Keyboard Control &amp; WCAG 2.2 AA</span>
                  </button>
                </div>
              </TiltWell>
            </div>
          </div>
        </section>

        {/* Bottom CTA section + horizon diorama */}
        <section className="relative pt-20 sm:pt-28 text-center overflow-hidden">
          <div className="relative z-10 max-w-5xl mx-auto px-5 pb-6">
            <h2 className="dl-home-display text-3xl sm:text-[52px] text-[#faf9f6]">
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
              alt="Floating geometric diagram shapes, drafting stylus, and teal connector ribbons along the horizon"
              width={1376}
              height={768}
              loading="lazy"
              className="w-full max-h-[340px] object-cover object-bottom block"
              style={{
                filter: 'grayscale(0.32) hue-rotate(-68deg) brightness(0.95)',
                mixBlendMode: 'lighten',
                maskImage: 'linear-gradient(to bottom, transparent 0%, black 38%, black 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, black 38%, black 100%)',
              }}
            />
          </div>
        </section>
      </main>

      {/* Balanced forest-teal footer with taller top-faded Draftloom wordmark */}
      <footer className="dl-home-footer pt-14 sm:pt-16 overflow-hidden">
        <div className="max-w-[1260px] mx-auto px-5 sm:px-8 grid grid-cols-2 md:grid-cols-12 gap-8 pb-6 text-sm">
          <div className="col-span-2 md:col-span-4 space-y-5">
            <a
              href="#top"
              aria-label="Draftloom back to top"
              className="inline-flex items-center gap-2.5 text-[#faf9f6] font-bold text-xl"
            >
              <WovenDIcon size={34} fill="#faf9f6" />
              <span>Draftloom</span>
            </a>

            <div className="space-y-1.5 max-w-[220px]">
              <label htmlFor="home-theme-select" className="block text-xs font-semibold text-white/75">
                App Theme
              </label>
              <select
                id="home-theme-select"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeMode)}
                className="w-full h-10 rounded-xl bg-white/15 border border-white/25 px-3 text-sm font-medium text-white cursor-pointer"
              >
                <option value="light" className="text-[#111816]">
                  Light
                </option>
                <option value="dark" className="text-[#111816]">
                  Dark
                </option>
                <option value="high-contrast" className="text-[#111816]">
                  High contrast
                </option>
                <option value="colorblind" className="text-[#111816]">
                  Color-blind safe
                </option>
              </select>
            </div>

            <div className="flex items-center gap-4 text-white">
              <a
                href="https://github.com/amrit978/Draftloom"
                target="_blank"
                rel="noreferrer"
                aria-label="Draftloom GitHub repository"
                className="hover:opacity-75 transition-opacity"
              >
                <GitBranch size={19} aria-hidden="true" />
              </a>
              <button
                type="button"
                aria-label="Keyboard shortcuts"
                onClick={() => openModal('help')}
                className="hover:opacity-75 transition-opacity cursor-pointer"
              >
                <Keyboard size={19} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Import and export"
                onClick={() => openModal('export-import')}
                className="hover:opacity-75 transition-opacity cursor-pointer"
              >
                <Download size={19} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="App settings"
                onClick={() => openModal('settings')}
                className="hover:opacity-75 transition-opacity cursor-pointer"
              >
                <Settings size={19} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold text-white/65">Product</h3>
            <ul className="space-y-2 text-white font-medium">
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

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold text-white/65">Features</h3>
            <ul className="space-y-2 text-white font-medium">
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

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold text-white/65">Resources</h3>
            <ul className="space-y-2 text-white font-medium">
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

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-semibold text-white/65">Open Source</h3>
            <ul className="space-y-2 text-white font-medium">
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

        {/* Full-width balanced Draftloom wordmark fading smoothly from top */}
        <div className="w-full px-3 sm:px-6 overflow-hidden">
          <div className="dl-home-giant-wordmark" aria-hidden="true">
            Draftloom
          </div>
        </div>

        <div
          className="max-w-[1260px] mx-auto px-5 sm:px-8 py-4 border-t flex flex-wrap items-center justify-between gap-2 text-xs text-white/75"
          style={{ borderColor: 'rgba(250, 249, 246, 0.14)' }}
        >
          <span>Draftloom. Free, open-source, local-first docs &amp; diagrams.</span>
          <span>MIT License · No accounts · Saved in your browser cache</span>
        </div>
      </footer>
    </div>
  );
}
