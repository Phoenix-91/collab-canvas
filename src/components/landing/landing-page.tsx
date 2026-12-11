'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import {
  Check,
  ChevronDown,
  Circle,
  Hand,
  LockKeyhole,
  Menu,
  MousePointer2,
  Pencil,
  Plus,
  Square,
  StickyNote,
  Type,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '@/components/shared/logo';
import { templates } from '@/lib/templates';
import styles from './landing.module.css';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

function Board({ workflow = false }: { workflow?: boolean }) {
  return (
    <div
      className={`${styles.board} ${workflow ? styles.workflowBoard : ''}`}
      role="img"
      aria-label="Example brainstorm: gather ideas on sticky notes, connect them into a plan, and collaborate with teammates."
    >
      <div className={styles.boardTop}>
        <span>
          <span className={styles.boardMark}>c.</span> The next big thing <ChevronDown size={14} />
        </span>
        <span className={styles.boardPeople}>
          <b>J</b>
          <b>M</b>
          <b>A</b>
          <span>
            Share <Plus size={12} />
          </span>
        </span>
      </div>
      <div className={styles.boardCanvas}>
        <span className={styles.boardLabel}>TEAM BRAINSTORM / EXAMPLE BOARD</span>
        <svg className={styles.connections} viewBox="0 0 700 430" fill="none" aria-hidden="true">
          <path
            data-connector
            d="M200 145 C310 120 290 215 380 195 M420 230 C460 310 305 340 280 310"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="7 6"
          />
          <path
            d="m365 183 17 13-20 7 M290 301l-13 10 18 6"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        <div data-note className={`${styles.note} ${styles.noteYellow}`}>
          <small>THE SPARK</small>
          <strong>
            What if we
            <br />
            made it simpler?
          </strong>
          <span>Start with a little curiosity.</span>
        </div>
        <div data-note className={`${styles.note} ${styles.notePink}`}>
          <small>THE POSSIBILITY</small>
          <strong>
            Less friction.
            <br />
            More flow.
          </strong>
          <span>Yes, and…</span>
        </div>
        <div data-note className={`${styles.note} ${styles.noteGreen}`}>
          <small>THE NEXT STEP</small>
          <strong>
            Let’s make
            <br />
            something real.
          </strong>
          <Check size={21} />
        </div>
        <span className={styles.handwriting}>
          a little messy.
          <br />a lot of possibility.
        </span>
        <span className={styles.ideaOrbit}>
          the big idea{' '}
          <svg viewBox="0 0 160 65" aria-hidden="true">
            <ellipse cx="80" cy="32" rx="75" ry="27" />
          </svg>
        </span>
        <span data-cursor className={`${styles.cursor} ${styles.cursorBlue}`}>
          <MousePointer2 size={24} fill="currentColor" />
          <b>Maya</b>
        </span>
        <span data-cursor className={`${styles.cursor} ${styles.cursorOrange}`}>
          <MousePointer2 size={24} fill="currentColor" />
          <b>Alex</b>
        </span>
        <div className={styles.boardDock} aria-hidden="true">
          {[MousePointer2, Hand, Pencil, StickyNote, Square, Circle, Type].map((Icon, i) => (
            <span key={i}>
              <Icon size={18} />
            </span>
          ))}
        </div>
        <span className={styles.zoom}>− &nbsp; 100% &nbsp; +</span>
      </div>
    </div>
  );
}

const steps = [
  [
    'Make a little space.',
    'Open a board or start with a template. There’s room for the rough draft and the wild idea.',
  ],
  [
    'Get it out of your head.',
    'Drop a sticky, sketch a thought, connect the dots. Turn scattered thinking into something you can see.',
  ],
  [
    'Bring another mind along.',
    'Invite your team, see their cursors, and build on each other’s ideas in real time.',
  ],
];

export function LandingPage() {
  const root = useRef<HTMLDivElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const smoother = useRef<ScrollSmoother | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const media = gsap.matchMedia();
    const context = gsap.context(() => {
      media.add('(prefers-reduced-motion: no-preference)', () => {
        smoother.current = ScrollSmoother.create({
          wrapper: wrapper.current!,
          content: content.current!,
          smooth: 0.85,
          smoothTouch: false,
        });
        gsap.from('[data-intro]', {
          y: 30,
          opacity: 0,
          duration: 0.85,
          stagger: 0.12,
          ease: 'power3.out',
        });
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
          gsap.from(element, {
            y: 35,
            opacity: 0,
            duration: 0.7,
            scrollTrigger: { trigger: element, start: 'top 92%', once: true },
          });
        });
        const board = root.current!.querySelector('[data-workflow]')!;
        const timeline = gsap.timeline({
          scrollTrigger: { trigger: board, start: 'top 85%', end: 'bottom 35%', scrub: 0.7 },
        });
        timeline
          .from(board.querySelectorAll('[data-note]'), {
            scale: 0.7,
            x: -45,
            y: 35,
            opacity: 0,
            stagger: 0.3,
            ease: 'power2.out',
          })
          .from(board.querySelectorAll('[data-connector]'), {
            strokeDashoffset: 180,
            opacity: 0,
            duration: 0.7,
          })
          .from(board.querySelectorAll('[data-cursor]'), {
            x: 70,
            y: 45,
            opacity: 0,
            stagger: 0.2,
            duration: 0.6,
          });
        return () => {
          smoother.current?.kill();
          smoother.current = null;
        };
      });
    }, root);
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    return () => {
      media.revert();
      context.revert();
    };
  }, []);

  function navigate(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    setMenuOpen(false);
    history.pushState(null, '', `#${id}`);
    target.focus({ preventScroll: true });
    if (smoother.current) smoother.current.scrollTo(target, true, 'top 90px');
    else target.scrollIntoView({ behavior: 'instant' });
  }

  return (
    <div ref={root} className={styles.landing}>
      <a className={styles.skip} href="#main" onClick={(e) => navigate(e, 'main')}>
        Skip to content
      </a>
      <header className={styles.header}>
        <Logo />
        <nav
          className={`${styles.navigation} ${menuOpen ? styles.navigationOpen : ''}`}
          aria-label="Main navigation"
          id="landing-navigation"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setMenuOpen(false);
              menuButton.current?.focus();
            }
          }}
        >
          <a href="#how-it-works" onClick={(e) => navigate(e, 'how-it-works')}>
            How it works
          </a>
          <a href="#features" onClick={(e) => navigate(e, 'features')}>
            The toolkit
          </a>
          <a href="#templates" onClick={(e) => navigate(e, 'templates')}>
            Templates
          </a>
          <Link className={styles.mobileSignIn} href="/login">
            Sign in
          </Link>
        </nav>
        <div className={styles.navActions}>
          <Link className={styles.signIn} href="/login">
            Sign in
          </Link>
          <Link className={styles.buttonDark} href="/register">
            Get started
          </Link>
          <button
            ref={menuButton}
            className={styles.menuButton}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="landing-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <div ref={wrapper}>
        <div ref={content}>
          <main id="main" tabIndex={-1}>
            <section className={styles.hero}>
              <div className={styles.heroText}>
                <p data-intro className={styles.eyebrow}>
                  <span className={styles.asterisk}>✳</span> BIG THINKING. SHARED SPACE.
                </p>
                <h1 data-intro>
                  Good ideas
                  <br />
                  don’t happen
                  <br />
                  <span>
                    in a straight line
                    <svg viewBox="0 0 700 28" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M3 18Q180-5 360 14T697 9M50 25Q330 8 620 21" />
                    </svg>
                  </span>
                  <span className={styles.period}>.</span>
                </h1>
                <div data-intro className={styles.heroBottom}>
                  <p>
                    A shared canvas for the messy, brilliant
                    <br className={styles.desktopBreak} /> way your team thinks. Make room for
                    what’s next.
                  </p>
                  <div>
                    <div className={styles.actions}>
                      <Link className={styles.buttonBlue} href="/register">
                        Start creating
                      </Link>
                      <Link className={styles.buttonOutline} href="/demo">
                        <MousePointer2 size={17} /> Try the canvas
                      </Link>
                    </div>
                    <span className={styles.microcopy}>Explore the demo. No account needed.</span>
                  </div>
                </div>
              </div>
              <div data-intro className={styles.heroStage}>
                <div className={styles.stageTop}>
                  <span>A LITTLE SPACE. ENDLESS POSSIBILITIES.</span>
                  <span>YOUR IDEAS LOOK GOOD HERE.</span>
                </div>
                <div className={styles.heroBoard}>
                  <Board />
                </div>
                <span className={styles.stageSticker}>
                  better
                  <br />
                  <i>together.</i>
                  <svg viewBox="0 0 80 80" aria-hidden="true">
                    <path d="M40 3v74M3 40h74M14 14l52 52M14 66l52-52" />
                  </svg>
                </span>
                <div className={styles.stageBottom}>
                  <span>
                    <Users size={16} /> Different minds. One canvas.
                  </span>
                  <a href="#how-it-works" onClick={(e) => navigate(e, 'how-it-works')}>
                    See how it comes together <ChevronDown size={16} />
                  </a>
                </div>
              </div>
            </section>
            <div className={styles.strip}>
              <span>LESS “LET ME EXPLAIN.”</span>
              <strong>More “I see what you mean.”</strong>
              <span className={styles.asterisk}>✳</span>
              <span>THINK IT. SKETCH IT. SHARE IT.</span>
            </div>
            <section
              className={`${styles.section} ${styles.workflow}`}
              id="how-it-works"
              tabIndex={-1}
            >
              <div data-reveal className={styles.sectionHeading}>
                <p className={styles.eyebrow}>FROM A WHAT IF TO A WHAT’S NEXT</p>
                <h2>
                  A little mess.
                  <br />
                  <em>A lot of momentum.</em>
                </h2>
                <p>
                  Your best thinking doesn’t arrive fully formed.
                  <br />
                  Give it somewhere to grow.
                </p>
              </div>
              <div className={styles.workflowLayout}>
                <div className={styles.steps}>
                  {steps.map(([title, description], i) => (
                    <article data-reveal key={title}>
                      <span className={styles.stepIcon}>
                        {i === 0 ? <Square /> : i === 1 ? <Pencil /> : <Users />}
                      </span>
                      <h3>{title}</h3>
                      <p>{description}</p>
                    </article>
                  ))}
                </div>
                <div data-workflow className={styles.workflowVisual}>
                  <div className={styles.workflowCaption}>
                    <span>THE IDEA TAKING SHAPE</span>
                    <span>Scroll to build</span>
                  </div>
                  <Board workflow />
                  <p>
                    Illustrated workflow. <Link href="/demo">Make it your own in the demo.</Link>
                  </p>
                </div>
              </div>
            </section>
            <section className={styles.toolkit} id="features" tabIndex={-1}>
              <div className={styles.section}>
                <div data-reveal className={styles.toolkitHeading}>
                  <p className={styles.eyebrow}>A TOOLKIT THAT GETS OUT OF YOUR WAY</p>
                  <h2>
                    Everything you need.
                    <br />
                    <em>Room for anything.</em>
                  </h2>
                </div>
                <div className={styles.featureGrid}>
                  {[
                    {
                      icon: Pencil,
                      title: 'Think in more than words.',
                      copy: 'Sketch, add shapes, drop sticky notes, and connect your thoughts on an infinite canvas.',
                      art: 'Aa ↗ ◯',
                      className: styles.drawArt,
                    },
                    {
                      icon: Users,
                      title: 'Find your shared wavelength.',
                      copy: 'See cursors and edits as they happen. Give teammates editor or viewer access.',
                      art: 'you + me',
                      className: styles.peopleArt,
                    },
                    {
                      icon: LockKeyhole,
                      title: 'Keep the good stuff.',
                      copy: 'Save your boards with an account. Control who gets in, and export your work as PNG or JSON.',
                      art: 'Made. Saved.',
                      className: styles.saveArt,
                    },
                  ].map(({ icon: Icon, title, copy, art, className }) => (
                    <article data-reveal key={title}>
                      <div className={`${styles.featureArt} ${className}`} aria-hidden="true">
                        <span>{art}</span>
                        <Icon size={27} />
                      </div>
                      <h3>{title}</h3>
                      <p>{copy}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
            <section className={styles.section} id="templates" tabIndex={-1}>
              <div data-reveal className={styles.templateHeading}>
                <div>
                  <p className={styles.eyebrow}>A HEAD START, NOT A RULEBOOK</p>
                  <h2>Skip the blank stare.</h2>
                </div>
                <p>
                  Pick a starting point.
                  <br />
                  Take it somewhere unexpected.
                </p>
              </div>
              <div className={styles.templateGrid}>
                {templates.map((template, i) => (
                  <Link
                    data-reveal
                    key={template.id}
                    className={styles.templateCard}
                    href={`/register?template=${template.id}`}
                  >
                    <div
                      className={`${styles.templatePreview} ${styles[`template${i}`]}`}
                      style={{ '--template-color': template.color } as React.CSSProperties}
                      aria-hidden="true"
                    >
                      {[0, 1, 2, 3].map((n) => (
                        <span key={n}>
                          {i === 2
                            ? ['To do', 'In progress', 'Done', 'Next up'][n]
                            : i === 3
                              ? ['Now', 'Next', 'Later', 'Launch'][n]
                              : i === 4
                                ? ['Strengths', 'Weaknesses', 'Opportunities', 'Threats'][n]
                                : ['What if…', 'Explore', 'Connect', 'Make it real'][n]}
                        </span>
                      ))}
                    </div>
                    <div className={styles.templateTitle}>
                      <h3>{template.name}</h3>
                      <Plus size={19} />
                    </div>
                    <p>{template.description}</p>
                  </Link>
                ))}
              </div>
            </section>
            <section className={`${styles.section} ${styles.faq}`}>
              <div data-reveal>
                <p className={styles.eyebrow}>GOOD QUESTIONS</p>
                <h2>A little clarity.</h2>
              </div>
              <div>
                {[
                  [
                    'Can I try it without signing up?',
                    'Absolutely. The demo is an editable canvas in your browser. Create an account when you’re ready to save boards and collaborate.',
                  ],
                  [
                    'How do I bring my team in?',
                    'Invite existing users by email, choose editor or viewer access, or enable link sharing. Private boards stay limited to the owner and invited collaborators.',
                  ],
                  [
                    'What happens if I lose my connection?',
                    'Editing pauses while you’re disconnected. When you reconnect, the latest saved board loads. Keep the board open while it shows unsaved changes.',
                  ],
                  [
                    'Can I export my ideas?',
                    'Yes. Export a board as a PNG image or as JSON containing the editable object data.',
                  ],
                ].map(([q, a]) => (
                  <details key={q} onToggle={() => ScrollTrigger.refresh()}>
                    <summary>
                      {q}
                      <Plus size={20} />
                    </summary>
                    <p>{a}</p>
                  </details>
                ))}
              </div>
            </section>
            <section className={styles.closing}>
              <div data-reveal>
                <p className={styles.eyebrow}>THERE’S SOMETHING IN THAT IDEA.</p>
                <h2>
                  Give it
                  <br />
                  <em>some space.</em>
                  <span aria-hidden="true">✳</span>
                </h2>
                <Link className={styles.buttonDark} href="/register">
                  Start your first canvas
                </Link>
                <p>
                  Or <Link href="/demo">take a look around first.</Link>
                </p>
              </div>
            </section>
          </main>
          <footer className={styles.footer}>
            <Logo />
            <p>A shared space for independent minds.</p>
            <a href="#main" onClick={(e) => navigate(e, 'main')}>
              Back to top
            </a>
          </footer>
        </div>
      </div>
    </div>
  );
}
