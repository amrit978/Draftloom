import { useState } from 'react';
import { FolderOpen, Menu, Pause, Play, Plus, X } from 'lucide-react';
import { getBackend } from '../backend';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';

const RIBBON_ITEMS = [
  'LOCAL-FIRST FOLDERS',
  'TWO-WAY DSL SYNC',
  'AUTO-BENDING ARROWS',
  'WCAG 2.2 AA',
  'ZERO TELEMETRY',
  'MIT LICENSED',
];

function DraftloomMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="4" width="120" height="120" rx="28" fill="#47C7B1" />
      <path
        d="M47 73 V32 H61 A32 32 0 0 1 61 96 H42.5"
        stroke="#0A1412"
        strokeWidth="9"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
      <path
        d="M34 41.5 V82 H61 A18 18 0 0 0 61 46 H56.5"
        stroke="#0A1412"
        strokeWidth="9"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/** Real vector preview of Draftloom's split canvas and auto-bending arrows. */
function HeroProductPreview() {
  return (
    <div
      className="w-full max-w-5xl mx-auto rounded-3xl overflow-hidden border shadow-2xl"
      style={{
        background: '#111817',
        borderColor: 'rgba(244, 242, 236, 0.16)',
        boxShadow: '0 32px 80px rgba(0, 0, 0, 0.55)',
      }}
    >
      {/* Window bar */}
      <div
        className="flex items-center justify-between px-5 py-3 border-b text-xs"
        style={{
          background: '#161f1d',
          borderColor: 'rgba(244, 242, 236, 0.1)',
          color: '#b6c2bd',
        }}
      >
        <div className="flex items-center gap-2.5">
          <DraftloomMark size={18} />
          <span className="font-semibold text-[#f4f2ec]">payments-service.dloom</span>
        </div>
        <div className="hidden sm:flex items-center gap-1 rounded-full p-0.5 bg-[#0c1211]">
          <span className="px-3 py-1 rounded-full text-[#9eb0aa]">Document</span>
          <span className="px-3 py-1 rounded-full bg-[#47c7b1] text-[#091311] font-semibold">
            Both
          </span>
          <span className="px-3 py-1 rounded-full text-[#9eb0aa]">Canvas</span>
        </div>
        <span className="text-[#9eb0aa]">Saved locally</span>
      </div>

      {/* Split doc + canvas preview */}
      <div className="grid md:grid-cols-12 min-h-[300px]">
        <div
          className="md:col-span-5 p-6 text-left border-b md:border-b-0 md:border-r space-y-3"
          style={{ borderColor: 'rgba(244, 242, 236, 0.1)', background: '#141d1b' }}
        >
          <div className="text-lg font-bold text-[#f4f2ec]">Checkout Architecture</div>
          <p className="text-sm leading-relaxed text-[#bac7c2]">
            Every request enters the API gateway, writes an event to the queue, and updates the
            order database. Linked notes stay in sync with the diagram beside this paragraph.
          </p>
          <div
            className="rounded-xl px-4 py-3 text-xs leading-relaxed font-mono"
            style={{
              background: '#0c1312',
              color: '#9ee8da',
              border: '1px solid rgba(71, 199, 177, 0.24)',
            }}
          >
            <div>gateway -&gt; queue : &quot;Publish&quot;</div>
            <div>queue -&gt; worker : &quot;Consume&quot;</div>
            <div>worker -&gt; db : &quot;Upsert&quot;</div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-[#1e2c29] text-[#cfe0da]">
              doc.md
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[#1e2c29] text-[#cfe0da]">
              flow.dsl
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[#1e2c29] text-[#cfe0da]">
              flow.layout.json
            </span>
          </div>
        </div>

        <div className="md:col-span-7 p-4 sm:p-6 flex items-center justify-center bg-[#0f1615]">
          <svg
            viewBox="0 0 560 250"
            className="w-full h-auto max-w-[540px]"
            role="img"
            aria-label="Preview diagram showing Gateway, Queue, Worker, and Database connected with rounded orthogonal arrows"
          >
            <defs>
              <marker
                id="heroArrow"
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
            {/* Orthogonal rounded connectors */}
            <path
              d="M 150 68 L 195 68 Q 203 68 203 76 L 203 108 Q 203 116 211 116 L 236 116"
              fill="none"
              stroke="#47C7B1"
              strokeWidth="2.4"
              markerEnd="url(#heroArrow)"
            />
            <path
              d="M 350 116 L 382 116 Q 390 116 390 108 L 390 76 Q 390 68 398 68 L 418 68"
              fill="none"
              stroke="#47C7B1"
              strokeWidth="2.4"
              markerEnd="url(#heroArrow)"
            />
            <path
              d="M 350 132 L 382 132 Q 390 132 390 140 L 390 174 Q 390 182 398 182 L 418 182"
              fill="none"
              stroke="#6c807b"
              strokeWidth="2"
              strokeDasharray="6 4"
              markerEnd="url(#heroArrow)"
            />
            {/* Bend handle indicator */}
            <circle cx="203" cy="92" r="5" fill="#47C7B1" stroke="#0f1615" strokeWidth="2" />

            {/* Nodes */}
            <rect
              x="24"
              y="38"
              width="126"
              height="60"
              rx="14"
              fill="#172422"
              stroke="#47C7B1"
              strokeWidth="1.8"
            />
            <text
              x="87"
              y="73"
              textAnchor="middle"
              fill="#f4f2ec"
              fontSize="14"
              fontWeight="600"
            >
              API Gateway
            </text>

            <rect
              x="238"
              y="92"
              width="112"
              height="62"
              rx="14"
              fill="transparent"
              stroke="#9ee8da"
              strokeWidth="1.8"
            />
            <text
              x="294"
              y="128"
              textAnchor="middle"
              fill="#f4f2ec"
              fontSize="14"
              fontWeight="600"
            >
              Event Queue
            </text>

            <rect
              x="420"
              y="38"
              width="116"
              height="60"
              rx="14"
              fill="#172422"
              stroke="#6c807b"
              strokeWidth="1.6"
            />
            <text
              x="478"
              y="73"
              textAnchor="middle"
              fill="#f4f2ec"
              fontSize="14"
              fontWeight="600"
            >
              Worker
            </text>

            <path
              d="M 424 164 C 424 152 532 152 532 164 L 532 204 C 532 216 424 216 424 204 Z"
              fill="#172422"
              stroke="#6c807b"
              strokeWidth="1.6"
            />
            <ellipse
              cx="478"
              cy="164"
              rx="54"
              ry="10"
              fill="#1f312e"
              stroke="#6c807b"
              strokeWidth="1.6"
            />
            <text
              x="478"
              y="196"
              textAnchor="middle"
              fill="#f4f2ec"
              fontSize="14"
              fontWeight="600"
            >
              Orders DB
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { setShowHome, setSection, openModal, refreshWorkspace } = useAppStore();
  const openDocument = useEditorStore((s) => s.openDocument);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [creating, setCreating] = useState(false);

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
    <div className="dl-home">
      {/* Sticky top navigation */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{
          background: 'rgba(11, 20, 19, 0.88)',
          backdropFilter: 'blur(12px)',
          borderColor: 'rgba(244, 242, 236, 0.08)',
        }}
      >
        <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-[#f4f2ec] font-bold text-lg tracking-tight shrink-0"
          >
            <DraftloomMark size={28} />
            <span>Draftloom</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#d6e0dc]" aria-label="Primary">
            <a href="#canvas" className="hover:text-white transition-colors">
              Canvas
            </a>
            <a href="#dsl" className="hover:text-white transition-colors">
              Diagrams as Code
            </a>
            <a href="#local-first" className="hover:text-white transition-colors">
              Local-First
            </a>
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Projects
            </button>
            <a
              href="https://github.com/amrit978/Draftloom"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="inline-flex items-center justify-center min-h-[38px] px-5 rounded-full bg-[#f4f2ec] text-[#091311] text-sm font-semibold hover:bg-white transition-colors cursor-pointer"
            >
              Open Draftloom
            </button>
          </div>

          <button
            type="button"
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full text-[#f4f2ec] hover:bg-white/10 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            className="md:hidden px-5 pb-5 pt-2 flex flex-col gap-3 border-t text-base font-medium text-[#e6edea]"
            style={{ background: '#0d1716', borderColor: 'rgba(244,242,236,0.1)' }}
            aria-label="Mobile navigation"
          >
            <a href="#canvas" onClick={() => setMobileMenuOpen(false)} className="py-2">
              Canvas
            </a>
            <a href="#dsl" onClick={() => setMobileMenuOpen(false)} className="py-2">
              Diagrams as Code
            </a>
            <a href="#local-first" onClick={() => setMobileMenuOpen(false)} className="py-2">
              Local-First
            </a>
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="py-2 text-left cursor-pointer"
            >
              Projects
            </button>
            <a
              href="https://github.com/amrit978/Draftloom"
              target="_blank"
              rel="noreferrer"
              className="py-2"
            >
              GitHub
            </a>
            <button
              type="button"
              onClick={() => goToDashboard('all')}
              className="dl-home-pill-primary mt-2 w-full cursor-pointer"
            >
              Open Draftloom
            </button>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero section */}
        <section className="dl-home-hero px-5 pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div className="max-w-5xl mx-auto text-center">
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.02] text-[#f4f2ec] uppercase">
              Design docs &amp; diagrams that live in your folders
            </h1>
            <p className="mt-6 max-w-2xl mx-auto text-base sm:text-xl leading-relaxed text-[#c6d3ce]">
              Write technical specs beside interactive architecture diagrams and two-way DSL code.
              Free, open source, offline by default, with zero accounts or paywalls.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => void handleCreateProject()}
                disabled={creating}
                className="dl-home-pill-primary w-full sm:w-auto cursor-pointer"
              >
                <Plus size={18} aria-hidden="true" />
                {creating ? 'Creating project...' : 'Create a project'}
              </button>
              <button
                type="button"
                onClick={() => goToDashboard('all')}
                className="dl-home-pill-secondary w-full sm:w-auto cursor-pointer"
              >
                <FolderOpen size={18} aria-hidden="true" />
                Open projects dashboard
              </button>
            </div>
          </div>

          <div className="mt-14 sm:mt-16">
            <HeroProductPreview />
          </div>
        </section>

        {/* Feature band 1: Canvas & auto-bending arrows */}
        <section id="canvas" className="px-5 py-10 sm:py-16">
          <div className="max-w-6xl mx-auto dl-home-showcase-card-teal p-6 sm:p-10 lg:p-14 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 rounded-2xl p-6 bg-[#0a1312] border border-[#47c7b1]/20">
              <svg
                viewBox="0 0 480 260"
                className="w-full h-auto"
                role="img"
                aria-label="Freeform canvas diagram showing blank transparent shapes and an auto-bending orthogonal arrow"
              >
                <defs>
                  <marker
                    id="featArrow"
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
                {/* Standalone free bending arrow */}
                <path
                  d="M 54 64 L 152 64 Q 160 64 160 72 L 160 176 Q 160 184 168 184 L 246 184"
                  fill="none"
                  stroke="#47C7B1"
                  strokeWidth="2.8"
                  markerEnd="url(#featArrow)"
                />
                <circle cx="54" cy="64" r="6" fill="#0a1312" stroke="#47C7B1" strokeWidth="2.5" />
                <circle cx="160" cy="124" r="6" fill="#47C7B1" stroke="#0a1312" strokeWidth="2" />
                {/* Freehand stroke */}
                <path
                  d="M 46 212 C 92 192, 130 232, 178 214"
                  fill="none"
                  stroke="#9ee8da"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                {/* Morphable shapes */}
                <rect
                  x="262"
                  y="36"
                  width="172"
                  height="74"
                  rx="12"
                  fill="transparent"
                  stroke="#f4f2ec"
                  strokeWidth="2"
                />
                <ellipse
                  cx="348"
                  cy="184"
                  rx="82"
                  ry="42"
                  fill="rgba(71,199,177,0.12)"
                  stroke="#47C7B1"
                  strokeWidth="2"
                />
                <path
                  d="M 348 110 L 348 140"
                  fill="none"
                  stroke="#f4f2ec"
                  strokeWidth="2"
                  markerEnd="url(#featArrow)"
                />
              </svg>
            </div>
            <div className="lg:col-span-5 text-left space-y-4">
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight uppercase leading-[1.06] text-[#f4f2ec]">
                Draw freely with arrows that bend
              </h2>
              <p className="text-base sm:text-lg leading-relaxed text-[#c6d3ce]">
                Drop blank shapes with crisp outlines, sketch with the pen and eraser dock, or drag
                arrows anywhere on empty canvas. Slide the center bend handle to reshape elbows or
                curves in real time.
              </p>
              <button
                type="button"
                onClick={() => void handleCreateProject()}
                className="dl-home-pill-secondary mt-2 cursor-pointer"
              >
                Start a blank canvas
              </button>
            </div>
          </div>
        </section>

        {/* Feature band 2: Two-way DSL & Markdown */}
        <section id="dsl" className="px-5 py-10 sm:py-16">
          <div className="max-w-6xl mx-auto dl-home-showcase-card p-6 sm:p-10 lg:p-14 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 order-2 lg:order-1 text-left space-y-4">
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight uppercase leading-[1.06] text-[#f4f2ec]">
                Code updates the canvas. Canvas updates code.
              </h2>
              <p className="text-base sm:text-lg leading-relaxed text-[#c6d3ce]">
                Write flowcharts, cloud architecture, sequence diagrams, ER schemas, and BPMN
                swimlanes in a readable DSL. Invalid syntax keeps the last valid diagram intact
                until you finish typing.
              </p>
              <button
                type="button"
                onClick={() => openModal('help')}
                className="dl-home-pill-secondary mt-2 cursor-pointer"
              >
                View shortcuts &amp; DSL guide
              </button>
            </div>
            <div className="lg:col-span-7 order-1 lg:order-2 rounded-2xl p-6 bg-[#0b1211] border border-white/12 font-mono text-sm leading-relaxed text-left overflow-x-auto">
              <div className="text-[#8ba19a]">// architecture.dsl</div>
              <div className="mt-2 text-[#47c7b1]">diagram architecture &quot;Order Pipeline&quot;</div>
              <div className="text-[#d6e0dc]">direction right</div>
              <div className="mt-3 text-[#f4f2ec]">edge &quot;CDN&quot; [icon: aws/cloudfront]</div>
              <div className="text-[#f4f2ec]">api &quot;Gateway&quot; [icon: aws/api-gateway]</div>
              <div className="text-[#f4f2ec]">db &quot;Orders&quot; [shape: cylinder]</div>
              <div className="mt-3 text-[#9ee8da]">edge -&gt; api : &quot;HTTPS&quot;</div>
              <div className="text-[#9ee8da]">api -&gt; db : &quot;Write&quot;</div>
            </div>
          </div>
        </section>

        {/* Feature band 3: Local-first plain folders */}
        <section id="local-first" className="px-5 py-10 sm:py-16">
          <div className="max-w-6xl mx-auto dl-home-showcase-card-warm p-6 sm:p-10 lg:p-14 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 rounded-2xl p-6 bg-[#0a1010] border border-white/10 font-mono text-sm text-[#d6e0dc] space-y-2 text-left">
              <div className="font-semibold text-[#47c7b1]">my-system.dloom/</div>
              <div className="pl-5">doc.md</div>
              <div className="pl-5">meta.json</div>
              <div className="pl-5">diagrams/</div>
              <div className="pl-10 text-[#9ee8da]">architecture.dsl</div>
              <div className="pl-10 text-[#9ee8da]">architecture.layout.json</div>
              <div className="pl-5">assets/</div>
            </div>
            <div className="lg:col-span-6 text-left space-y-4">
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight uppercase leading-[1.06] text-[#f4f2ec]">
                Your files stay yours forever
              </h2>
              <p className="text-base sm:text-lg leading-relaxed text-[#c6d3ce]">
                Every project is a plain folder on disk with Markdown, DSL structure, layout JSON,
                and assets. Diff it in Git, back it up anywhere, and open it years from now without
                a cloud account.
              </p>
            </div>
          </div>
        </section>

        {/* Pausable ribbon marquee */}
        <div
          className="border-y py-5 my-12 overflow-hidden relative"
          style={{
            background: '#47c7b1',
            color: '#091311',
            borderColor: 'rgba(255,255,255,0.1)',
          }}
        >
          <div className="flex items-center">
            <div className="flex-1 overflow-hidden">
              <div
                className="dl-home-marquee-track font-black text-lg sm:text-2xl tracking-tight"
                data-paused={marqueePaused ? 'true' : 'false'}
              >
                {[...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS].map(
                  (item, idx) => (
                    <span key={`${item}-${idx}`} className="flex items-center gap-9 whitespace-nowrap">
                      <span>{item}</span>
                      <span aria-hidden="true">/</span>
                    </span>
                  )
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMarqueePaused((p) => !p)}
              aria-label={marqueePaused ? 'Play scrolling banner' : 'Pause scrolling banner'}
              className="mr-4 ml-2 shrink-0 w-9 h-9 rounded-full flex items-center justify-center bg-[#091311]/15 hover:bg-[#091311]/25 cursor-pointer"
            >
              {marqueePaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Final bold CTA */}
        <section className="px-5 py-20 sm:py-28 text-center">
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="text-4xl sm:text-6xl font-black tracking-tight uppercase leading-[1.03] text-[#f4f2ec]">
              Start your next project locally
            </h2>
            <p className="text-base sm:text-lg text-[#c6d3ce]">
              A clean workspace with zero preloaded clutter. Create a project and sketch right away.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => void handleCreateProject()}
                disabled={creating}
                className="dl-home-pill-primary w-full sm:w-auto cursor-pointer"
              >
                <Plus size={18} aria-hidden="true" />
                {creating ? 'Creating project...' : 'Create project'}
              </button>
              <button
                type="button"
                onClick={() => goToDashboard('all')}
                className="dl-home-pill-secondary w-full sm:w-auto cursor-pointer"
              >
                Go to dashboard
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className="border-t px-5 py-14"
        style={{
          background: '#0d1716',
          borderColor: 'rgba(244, 242, 236, 0.1)',
        }}
      >
        <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-10 text-sm">
          <div className="col-span-2 sm:col-span-1 space-y-3">
            <div className="flex items-center gap-2.5 text-[#f4f2ec] font-bold text-lg">
              <DraftloomMark size={26} />
              <span>Draftloom</span>
            </div>
            <p className="text-[#9eb0aa] leading-relaxed">
              Free, open-source, local-first docs and diagrams. MIT licensed.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="font-semibold text-[#f4f2ec]">Workspace</div>
            <ul className="space-y-2 text-[#b6c2bd]">
              <li>
                <button type="button" onClick={() => goToDashboard('all')} className="hover:text-white cursor-pointer">
                  Projects dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => void handleCreateProject()} className="hover:text-white cursor-pointer">
                  Create project
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openModal('export-import')} className="hover:text-white cursor-pointer">
                  Import &amp; Export
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="font-semibold text-[#f4f2ec]">Explore</div>
            <ul className="space-y-2 text-[#b6c2bd]">
              <li>
                <a href="#canvas" className="hover:text-white">
                  Canvas &amp; arrows
                </a>
              </li>
              <li>
                <a href="#dsl" className="hover:text-white">
                  Two-way DSL
                </a>
              </li>
              <li>
                <a href="#local-first" className="hover:text-white">
                  Local-first storage
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="font-semibold text-[#f4f2ec]">Project</div>
            <ul className="space-y-2 text-[#b6c2bd]">
              <li>
                <a
                  href="https://github.com/amrit978/Draftloom"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  GitHub repository
                </a>
              </li>
              <li>
                <button type="button" onClick={() => openModal('help')} className="hover:text-white cursor-pointer">
                  Keyboard shortcuts
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openModal('settings')} className="hover:text-white cursor-pointer">
                  Settings &amp; themes
                </button>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
