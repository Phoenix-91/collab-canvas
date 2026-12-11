'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Star,
  Clock,
  Users,
  Layers,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  MoreHorizontal,
  Sun,
  Moon,
  LogOut,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { Board, User } from '@/types/canvas';
import { templates, makeTemplate } from '@/lib/templates';
import { api } from '@/lib/api';
import { Logo } from '@/components/shared/logo';
import { BoardPreview } from '@/components/workspace/board-preview';
import { Modal, Toast, useNotice, applyTheme, ThemeInit } from '@/components/ui';
import { ShareDialog } from '@/components/boards/share-dialog';
import { SettingsDialog } from '@/components/settings/settings-dialog';
export function Workspace() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [section, setSection] = useState('Recent');
  const [query, setQuery] = useState('');
  const [list, setList] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [palette, setPalette] = useState(false);
  const [settings, setSettings] = useState(false);
  const [share, setShare] = useState<Board | null>(null);
  const [rename, setRename] = useState<Board | null>(null);
  const [deleting, setDeleting] = useState<Board | null>(null);
  const [creating, setCreating] = useState(false);
  const notify = useNotice((s) => s.notify);
  const load = useCallback(async () => {
    setError('');
    try {
      const me = await api<User>('/auth/me');
      setUser(me);
      applyTheme(me.theme);
      setBoards(await api<Board[]>('/boards'));
    } catch (e) {
      const msg = (e as Error).message;
      if (/sign in|session|Account not found/.test(msg)) {
        router.replace('/login');
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [router]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  async function create(template?: string) {
    if (creating) return;
    setCreating(true);
    try {
      const b = await api<Board>('/boards', {
        method: 'POST',
        body: JSON.stringify({
          title: template ? templates.find((t) => t.id === template)?.name : 'Untitled canvas',
          objects: template ? makeTemplate(template, () => crypto.randomUUID()) : [],
        }),
      });
      router.push('/board/' + b._id);
    } catch (e) {
      notify((e as Error).message);
      setCreating(false);
    }
  }
  function update(board: Board) {
    setBoards((bs) => bs.map((b) => (b._id === board._id ? board : b)));
    if (share?._id === board._id) setShare(board);
  }
  async function favorite(b: Board) {
    try {
      await api('/boards/' + b._id + '/favorite', {
        method: 'POST',
        body: JSON.stringify({ favorite: !b.favorite }),
      });
      update({ ...b, favorite: !b.favorite });
    } catch (e) {
      notify((e as Error).message);
    }
  }
  async function duplicate(b: Board) {
    try {
      const copy = await api<Board>('/boards/' + b._id + '/duplicate', { method: 'POST' });
      setBoards((bs) => [copy, ...bs]);
      notify('Board duplicated.');
    } catch (e) {
      notify((e as Error).message);
    }
  }
  const filtered = boards.filter(
    (b) =>
      (section !== 'My boards' || b.owner === user?._id) &&
      (section !== 'Shared with me' || b.owner !== user?._id) &&
      (section !== 'Starred' || b.favorite) &&
      b.title.toLowerCase().includes(query.toLowerCase()),
  );
  const templateCards = (
    <div className="workspace-templates">
      {templates.map((t) => (
        <button
          className="template-card"
          key={t.id}
          disabled={creating}
          onClick={() => void create(t.id)}
        >
          <div className="template-art dots">
            {[0, 1, 2, 3].map((n) => (
              <span key={n} style={{ background: t.color }} />
            ))}
          </div>
          <h3>{t.name}</h3>
          <p>{t.description}</p>
        </button>
      ))}
    </div>
  );
  return (
    <div className={'workspace ' + (collapsed ? 'collapsed' : '')}>
      <ThemeInit />
      <aside className="sidebar">
        <Logo />
        <button
          className="collapse icon-btn"
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>
        <button className="workspace-select" onClick={() => setSection('Recent')}>
          <span className="avatar">{user?.name.slice(0, 1) || 'C'}</span>
          <span className="nav-label">
            Your creative studio<small>Personal workspace</small>
          </span>
        </button>
        <button className="btn primary new-board" disabled={creating} onClick={() => void create()}>
          <Plus size={18} />
          <span className="nav-label">New board</span>
        </button>
        <nav>
          {[
            { name: 'Recent', icon: Clock },
            { name: 'My boards', icon: LayoutGrid },
            { name: 'Shared with me', icon: Users },
            { name: 'Starred', icon: Star },
            { name: 'Templates', icon: Layers },
          ].map((item) => (
            <button
              key={item.name}
              title={item.name}
              onClick={() => setSection(item.name)}
              className={section === item.name ? 'active' : ''}
            >
              <item.icon size={18} />
              <span className="nav-label">{item.name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            onClick={() => {
              applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
            }}
          >
            <Sun size={18} />
            <span className="nav-label">Change appearance</span>
          </button>
          <button onClick={() => setSettings(true)}>
            <Settings size={18} />
            <span className="nav-label">Settings</span>
          </button>
          <button
            onClick={async () => {
              try {
                await api('/auth/logout', { method: 'POST' });
                router.push('/');
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <LogOut size={18} />
            <span className="nav-label">Sign out</span>
          </button>
          <div className="profile">
            <span className="avatar">{user?.name.slice(0, 1)}</span>
            <span className="nav-label">
              {user?.name}
              <small>{user?.email}</small>
            </span>
          </div>
        </div>
      </aside>
      <main className="workspace-main">
        <header className="workspace-header">
          <span className="mono muted">YOUR WORKSPACE / {section}</span>
          <button className="search-trigger" onClick={() => setPalette(true)}>
            <Search size={17} /> <span>Find a board or action</span>
            <kbd>⌘ K</kbd>
          </button>
        </header>
        {loading ? (
          <div className="board-grid">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton" style={{ height: 260 }} />
            ))}
          </div>
        ) : error ? (
          <div className="center-state">
            <h1>Let’s reconnect.</h1>
            <p className="error">{error}</p>
            <button className="btn" onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="workspace-intro">
              <div>
                <div className="eyebrow mono">
                  <span /> MAKE ROOM FOR WHAT’S NEXT
                </div>
                <h1>
                  {section === 'Recent' ? `A little space, ${user?.name.split(' ')[0]}.` : section}
                </h1>
                <p className="muted">
                  {section === 'Recent'
                    ? 'Your thoughts, your people, your next big thing. All here.'
                    : 'Find a starting point. Make it your own.'}
                </p>
              </div>
              <button className="btn primary" disabled={creating} onClick={() => void create()}>
                <Plus size={17} /> Create a board
              </button>
            </div>
            {section === 'Recent' && boards[0] && !query && (
              <Link className="featured-board" href={'/board/' + boards[0]._id}>
                <div>
                  <span className="mono">PICK UP THE THREAD</span>
                  <h2>{boards[0].title}</h2>
                  <p>There’s more to this idea.</p>
                  <span className="btn">
                    Back to the canvas <ChevronRight size={16} />
                  </span>
                </div>
                <BoardPreview objects={boards[0].objects} background={boards[0].background} />
              </Link>
            )}
            {section === 'Templates' ? (
              templateCards
            ) : (
              <>
                <div className="board-section-head">
                  <h2>{section === 'Recent' ? 'Your canvases' : section}</h2>
                  <div className="board-filters">
                    <div className="search-field">
                      <Search size={17} />
                      <input
                        aria-label="Search boards"
                        placeholder="Search your boards"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                    <button
                      className={'icon-btn ' + (!list ? 'selected' : '')}
                      aria-label="Grid view"
                      onClick={() => setList(false)}
                    >
                      <LayoutGrid size={18} />
                    </button>
                    <button
                      className={'icon-btn ' + (list ? 'selected' : '')}
                      aria-label="List view"
                      onClick={() => setList(true)}
                    >
                      <List size={18} />
                    </button>
                  </div>
                </div>
                <div className={list ? 'board-list' : 'board-grid'}>
                  {!query && (
                    <button
                      className="create-tile"
                      disabled={creating}
                      onClick={() => void create()}
                    >
                      <span>
                        <Plus size={25} />
                      </span>
                      <strong>A fresh canvas</strong>
                      <p>See where an idea takes you.</p>
                    </button>
                  )}
                  {filtered.map((b) => (
                    <article className="board-card" key={b._id}>
                      <Link className="board-card-art dots" href={'/board/' + b._id}>
                        <BoardPreview objects={b.objects} background={b.background} />
                        {!b.objects.length && (
                          <span className="blank-preview">A world of possibility.</span>
                        )}
                      </Link>
                      <div className="board-card-info">
                        <div>
                          <Link href={'/board/' + b._id}>
                            <h3>{b.title}</h3>
                          </Link>
                          <p>
                            {new Date(b.updatedAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}{' '}
                            · {b.objects.length} objects
                          </p>
                        </div>
                        <button
                          className={'icon-btn ' + (b.favorite ? 'starred' : '')}
                          aria-label={b.favorite ? 'Unstar board' : 'Star board'}
                          onClick={() => void favorite(b)}
                        >
                          <Star size={17} fill={b.favorite ? 'currentColor' : 'none'} />
                        </button>
                        <details className="context-menu">
                          <summary aria-label={'Options for ' + b.title}>
                            <MoreHorizontal size={19} />
                          </summary>
                          <div>
                            <Link href={'/board/' + b._id}>Open board</Link>
                            {b.role !== 'viewer' && (
                              <button onClick={() => setRename(b)}>Rename</button>
                            )}
                            <button onClick={() => void duplicate(b)}>Duplicate</button>
                            <button onClick={() => void favorite(b)}>
                              {b.favorite ? 'Remove star' : 'Add star'}
                            </button>
                            <button onClick={() => setShare(b)}>Share</button>
                            {b.role === 'owner' && (
                              <button className="danger" onClick={() => setDeleting(b)}>
                                Delete
                              </button>
                            )}
                          </div>
                        </details>
                      </div>
                      <div className="board-card-people">
                        {b.collaborators.slice(0, 4).map((c) => (
                          <span className="avatar" title={c.user.name} key={c.user._id}>
                            {c.user.name.slice(0, 1)}
                          </span>
                        ))}
                        <span className="small muted">
                          {b.visibility === 'private' ? 'Private board' : 'Link sharing on'}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
                {filtered.length === 0 && (
                  <div className="empty-workspace">
                    <Sparkles size={28} />
                    <h3>
                      {query
                        ? 'No matching canvases.'
                        : section === 'Shared with me'
                          ? 'Good ideas are better together.'
                          : section === 'Starred'
                            ? 'Keep your favorites close.'
                            : 'Your first idea belongs here.'}
                    </h3>
                    <p className="muted">
                      {query
                        ? 'Try another search.'
                        : section === 'Shared with me'
                          ? 'Boards shared with your email address will appear here.'
                          : section === 'Starred'
                            ? 'Star a board to find it here.'
                            : 'Create a board or choose a template below.'}
                    </p>
                  </div>
                )}
                {section === 'Recent' && (
                  <section className="template-section">
                    <div className="board-section-head">
                      <h2>A little head start</h2>
                      <button className="text-link" onClick={() => setSection('Templates')}>
                        Explore templates
                      </button>
                    </div>
                    {templateCards}
                  </section>
                )}
              </>
            )}
          </>
        )}
      </main>
      {palette && (
        <Modal title="Find your next thought." onClose={() => setPalette(false)}>
          <input
            autoFocus
            aria-label="Search boards and actions"
            placeholder="Search boards…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="command-list">
            <button onClick={() => void create()}>
              <Plus size={18} /> New board
            </button>
            <button
              onClick={() => {
                setSection('Templates');
                setPalette(false);
              }}
            >
              <Layers size={18} /> Browse templates
            </button>
            <button
              onClick={() => {
                setSection('Recent');
                setPalette(false);
              }}
            >
              <LayoutGrid size={18} /> Dashboard
            </button>
            <button
              onClick={() => {
                applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
                setPalette(false);
              }}
            >
              <Moon size={18} /> Toggle theme
            </button>
            {filtered.map((b) => (
              <Link key={b._id} href={'/board/' + b._id}>
                <Layers size={18} />
                {b.title}
              </Link>
            ))}
          </div>
        </Modal>
      )}
      {settings && user && (
        <SettingsDialog user={user} onChange={setUser} onClose={() => setSettings(false)} />
      )}{' '}
      {share && <ShareDialog board={share} onChange={update} onClose={() => setShare(null)} />}{' '}
      {rename && (
        <Modal title="Give this idea a name." onClose={() => setRename(null)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const title = String(new FormData(e.currentTarget).get('title'));
              try {
                await api('/boards/' + rename._id, {
                  method: 'PATCH',
                  body: JSON.stringify({ title }),
                });
                update({ ...rename, title });
                setRename(null);
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <input
              name="title"
              aria-label="Board title"
              autoFocus
              defaultValue={rename.title}
              required
              maxLength={120}
            />
            <button className="btn primary">Save name</button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal title="Delete this canvas?" onClose={() => setDeleting(null)}>
          <p>This permanently deletes “{deleting.title}” and its comments.</p>
          <div className="dialog-actions">
            <button className="btn" onClick={() => setDeleting(null)}>
              Keep board
            </button>
            <button
              className="btn danger"
              onClick={async () => {
                try {
                  await api('/boards/' + deleting._id, { method: 'DELETE' });
                  setBoards((bs) => bs.filter((b) => b._id !== deleting._id));
                  setDeleting(null);
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            >
              Delete board
            </button>
          </div>
        </Modal>
      )}
      <Toast />
    </div>
  );
}
