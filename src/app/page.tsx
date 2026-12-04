import Link from 'next/link';
import { PencilRuler, Users, Layers, Lock, MousePointer2, Check } from 'lucide-react';
import { Logo } from '@/components/shared/logo';
import { CanvasComposition } from '@/components/shared/canvas-composition';
import { templates } from '@/lib/templates';
export default function Home() {
  return (
    <>
      <header className="site-nav">
        <Logo />
        <nav>
          <a href="#features">Features</a>
          <a href="#templates">Templates</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="nav-actions">
          <Link href="/login">Sign in</Link>
          <Link className="btn primary" href="/register">
            Get started
          </Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div>
            <div className="eyebrow mono">
              <span /> A SPACE FOR YOUR NEXT BIG THING
            </div>
            <h1>
              Great ideas
              <br />
              need more
              <br />
              <em>space.</em>
            </h1>
            <p className="hero-copy">
              An infinite canvas for thinking, creating and collaborating together.
            </p>
            <div className="hero-actions">
              <Link href="/register" className="btn primary">
                Start creating
              </Link>
              <Link href="/demo" className="btn">
                <MousePointer2 size={16} /> Explore demo
              </Link>
            </div>
            <p className="hero-caption">A blank canvas. A fresh perspective. Your next idea.</p>
          </div>
          <CanvasComposition />
        </section>
        <div className="studio-strip">
          <span>FOR THE WAY YOUR MIND WORKS</span>
          <span>Think out loud.</span>
          <span>Connect the unexpected.</span>
          <span>Make something together.</span>
        </div>
        <section className="section" id="features">
          <div className="section-heading">
            <h2>
              A little less structure.
              <br />A lot more possibility.
            </h2>
            <p>
              Make room for the scribbles, sideways thoughts and happy accidents that move an idea
              forward.
            </p>
          </div>
          <div className="showcase">
            <div>
              <span className="mono">YOUR IDEAS, UNCONFINED</span>
              <h3 style={{ marginTop: 22 }}>
                From the first scribble
                <br />
                to the bigger picture.
              </h3>
              <p>
                Draw a thought. Drop a sticky. Connect two things that didn’t belong together—until
                now.
              </p>
              <Link className="btn" style={{ marginTop: 24 }} href="/demo">
                Try the interactive canvas
              </Link>
            </div>
            <CanvasComposition />
          </div>
          <div className="feature-grid">
            {[
              {
                icon: PencilRuler,
                title: 'Room to make a mess.',
                text: 'Pens, shapes, text and sticky notes. Simple tools that stay out of the way of your thinking.',
              },
              {
                icon: Users,
                title: 'The same space. Wherever you are.',
                text: 'Invite someone into your board. See their cursor and edits as they happen, with clear editor and viewer roles.',
              },
              {
                icon: Layers,
                title: 'Pick up where you left off.',
                text: 'Your signed-in boards save to MongoDB. The canvas confirms when your changes have reached the server.',
              },
              {
                icon: Lock,
                title: 'Your ideas. Your invitation.',
                text: 'Keep a board private, invite a teammate, or share a link. You decide who can view and who can create.',
              },
            ].map((f) => (
              <article className="feature" key={f.title}>
                <f.icon size={24} strokeWidth={1.5} />
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="section" id="templates">
          <div className="section-heading">
            <h2>Skip the blank-page feeling.</h2>
            <p>A starting point for a brainstorm, a plan, or the thing you haven’t named yet.</p>
          </div>
          <div className="template-grid">
            {templates.map((t) => (
              <Link href={'/register?template=' + t.id} className="template-card" key={t.id}>
                <div className="template-art dots">
                  {[0, 1, 2, 3].map((n) => (
                    <span key={n} style={{ background: n % 2 ? t.color : 'var(--bg)' }}>
                      {['A thought', 'A possibility', 'A question', 'What’s next?'][n]}
                    </span>
                  ))}
                </div>
                <h3>{t.name}</h3>
                <p>{t.description}</p>
              </Link>
            ))}
          </div>
        </section>
        <section className="section how" id="how-it-works">
          <div>
            <span className="mono">LESS SETUP. MORE MOMENTUM.</span>
            <h2 style={{ marginTop: 20 }}>An idea doesn’t need a manual.</h2>
          </div>
          <div className="steps">
            <div>
              <h3>Open up a little space.</h3>
              <p>Start with an empty canvas or find your rhythm with a template.</p>
            </div>
            <div>
              <h3>Put your thoughts out there.</h3>
              <p>Write, draw, arrange. Follow the idea wherever it takes you.</p>
            </div>
            <div>
              <h3>Bring another mind along.</h3>
              <p>Share a board and build on each other’s thinking in real time.</p>
            </div>
          </div>
        </section>
        <section className="section faq">
          <h2>A few things you might be wondering.</h2>
          {[
            [
              'Can I try it without an account?',
              'Yes. Explore demo opens an editable canvas in this browser. Create an account to save boards and collaborate.',
            ],
            [
              'How does sharing work?',
              'Board owners can invite existing users by email, choose editor or viewer access, and enable link sharing. Private boards remain limited to their owner and invited collaborators.',
            ],
            [
              'What happens if I lose my connection?',
              'The canvas shows its disconnected state and pauses editing. Once reconnected, it fetches the latest saved board. Never close a board while it reports unsaved changes.',
            ],
            [
              'Can I take my work with me?',
              'Export a board as PNG for a visual snapshot or JSON for the editable object data.',
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
        <section className="final-cta">
          <div className="mono" style={{ marginBottom: 24 }}>
            <Check size={18} style={{ display: 'inline', marginRight: 10 }} /> MAKE ROOM FOR BETTER
            IDEAS.
          </div>
          <h2>
            Your next great idea
            <br />
            starts with a little space.
          </h2>
          <Link href="/register" className="btn primary">
            Start creating
          </Link>
        </section>
      </main>
      <footer className="site-footer">
        <Logo />
        <span className="muted">A shared space for independent minds.</span>
        <a href="#how-it-works">How it works</a>
      </footer>
    </>
  );
}
