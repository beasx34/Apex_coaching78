/**
 * The same React bundle is loaded in both the main settings window and the
 * transparent overlay window. We branch on `getCurrentWindow().label`
 * (set by the Tauri config / overlay creation) to decide which UI to render.
 */

import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { CoachPanel } from './components/CoachPanel';
import { Settings } from './components/Settings';
import { StatsPanel } from './components/StatsPanel';
import { OverlayHUD } from './components/OverlayHUD';
import { useSettings } from './store/settings';
import './App.css';

type Tab = 'coach' | 'stats' | 'settings';

function MainApp() {
  const hydrate = useSettings((s) => s.hydrate);
  const hydrated = useSettings((s) => s.hydrated);
  const [tab, setTab] = useState<Tab>('coach');

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!hydrated) {
    return <div className="loading">Loading…</div>;
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          Apex Coach
        </div>
        <nav>
          <button onClick={() => setTab('coach')} className={tab === 'coach' ? 'active' : ''}>Coach</button>
          <button onClick={() => setTab('stats')} className={tab === 'stats' ? 'active' : ''}>Stats</button>
          <button onClick={() => setTab('settings')} className={tab === 'settings' ? 'active' : ''}>Settings</button>
        </nav>
      </header>
      <main>
        {tab === 'coach' && <CoachPanel />}
        {tab === 'stats' && <StatsPanel />}
        {tab === 'settings' && <Settings />}
      </main>
      <footer className="footer">
        <span>Anti-cheat-safe • screenshots only • your keys, your data</span>
      </footer>
    </div>
  );
}

function detectOverlay(): boolean {
  if (typeof window === 'undefined') return false;
  // Primary signal: Tauri window label.
  try {
    const label = getCurrentWindow().label;
    if (label === 'overlay') return true;
  } catch {
    // Not inside a Tauri context (e.g. plain browser preview).
  }
  // Fallback: query string for pure web preview during dev.
  return window.location.search.includes('overlay=1');
}

export default function App() {
  return detectOverlay() ? <OverlayHUD /> : <MainApp />;
}
