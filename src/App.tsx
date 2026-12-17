/** @license SPDX-License-Identifier: Apache-2.0 */
import { useEffect, useRef, useState } from 'react';
import { Bell, BookOpen, Bot, Cable, ChevronRight, Clock3, Feather, Folder, Inbox, Menu, MessageSquare, PanelsTopLeft, Settings, Star, Store, UserRound, X } from 'lucide-react';
import { ConsoleShell } from './components/ConsoleShell';

const sections = [
  ['Chats', MessageSquare], ['Agents', Bot], ['Connections', Cable], ['Hermes Market', Store],
  ['Library', BookOpen], ['Routines', Clock3], ['Inbox', Inbox], ['VIBED', Star],
  ['Notifications', Bell], ['Sign in', UserRound], ['Settings', Settings],
] as const;
type Section = typeof sections[number][0];

export default function App() {
  const [section, setSection] = useState<Section>('VIBED');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const playing = section === 'VIBED';
  const panel = useRef<HTMLDivElement>(null);
  const returning = useRef(false);
  useEffect(() => {
    if (playing && returning.current) panel.current?.querySelector('canvas')?.focus({ preventScroll: true });
    returning.current = false;
  }, [playing]);
  function select(next: Section) {
    returning.current = !playing && next === 'VIBED';
    setSection(next);
    if (menuOpen) menuButton.current?.focus();
    setMenuOpen(false);
  }
  return <div className="workspace">
    <aside className="workspace-rail" onKeyDown={e => {
      if (menuOpen && e.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus(); }
    }}>
      <div className="workspace-brand"><Feather aria-hidden="true" /><span>Hermes Agent</span>
        <button ref={menuButton} className="workspace-menu" aria-label="Workspace menu" aria-expanded={menuOpen} aria-controls="workspace-nav" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
      </div>
      <nav id="workspace-nav" aria-label="Project navigation" data-open={menuOpen}>
        {sections.map(([name, Icon]) => <button type="button" key={name} className={'rail-item' + (name === 'VIBED' ? ' rail-game' : '') + (name === 'Notifications' ? ' rail-utility' : '')} aria-current={name === section ? 'page' : undefined} onClick={() => select(name)}>
          <Icon aria-hidden="true"/><span>{name}</span></button>)}
      </nav>
    </aside>
    <main className="workspace-pane">
      <header className="project-bar"><Folder aria-hidden="true"/><strong>hermes-pm</strong><ChevronRight aria-hidden="true"/><span>{playing ? 'Vibed' : section}</span></header>
      <div ref={panel} hidden={!playing} inert={!playing} className="game-panel"><ConsoleShell active={playing} /></div>
      {!playing && <section className="workspace-empty"><PanelsTopLeft aria-hidden="true"/><p>PROJECT WORKSPACE</p><h1>{section}</h1><div>This section is a placeholder. Your game is paused.</div><button onClick={() => select('VIBED')}>Return to Vibed <ChevronRight aria-hidden="true"/></button></section>}
    </main>
  </div>;
}
