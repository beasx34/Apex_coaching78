/**
 * Always-on-top overlay HUD. Rendered into the `overlay` Tauri window when
 * the URL contains `?overlay=1`. The window is transparent + click-through;
 * styling provides its own card with subtle blur for legibility on bright
 * Apex backgrounds.
 */

import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { CoachingTip, GameState } from '../coach/types';
import './OverlayHUD.css';

interface OverlayState {
  tip: CoachingTip | null;
  state: GameState | null;
  status: 'idle' | 'thinking' | 'error';
  error?: string;
}

const initial: OverlayState = { tip: null, state: null, status: 'idle' };

export function OverlayHUD() {
  const [s, setS] = useState<OverlayState>(initial);

  useEffect(() => {
    const win = getCurrentWindow();
    const unlisten = win.listen<OverlayState>('coach://overlay', (e) => {
      setS(e.payload);
    });
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, []);

  const priorityClass =
    s.status === 'error'
      ? 'priority-error'
      : s.tip?.priority === 'high'
        ? 'priority-high'
        : s.tip?.priority === 'info'
          ? 'priority-info'
          : 'priority-normal';

  const handleHide = async () => {
    // Allow click-through users to dismiss by hotkey instead; this is for
    // when the overlay is interactive (click-through off).
    try {
      await invoke('toggle_overlay_cmd');
    } catch (e) {
      console.warn(e);
    }
  };

  return (
    <div className={`overlay-root ${priorityClass}`}>
      <div className="overlay-card">
        <div className="overlay-header">
          <span className="overlay-tag">APEX COACH</span>
          <span className="overlay-status">
            {s.status === 'thinking' ? '● thinking…' : s.status === 'error' ? '● error' : '● live'}
          </span>
          <button className="overlay-close" onClick={handleHide} title="Hide (Alt+F1)">
            ×
          </button>
        </div>
        {s.tip ? (
          <div className="overlay-tip">
            <div className="overlay-headline">{s.tip.headline}</div>
            {s.tip.detail && <div className="overlay-detail">{s.tip.detail}</div>}
          </div>
        ) : (
          <div className="overlay-tip">
            <div className="overlay-headline">Waiting for game…</div>
            <div className="overlay-detail">
              Drop into a match. Hotkey: Alt+F1 to toggle this overlay.
            </div>
          </div>
        )}
        {s.state && s.state.confidence > 0.2 && (
          <div className="overlay-state">
            {s.state.legend && <span>{s.state.legend}</span>}
            {s.state.hpPct != null && <span>HP {s.state.hpPct}%</span>}
            {s.state.shieldPct != null && <span>SH {s.state.shieldPct}%</span>}
            {s.state.ringSeconds != null && <span>Ring {s.state.ringSeconds}s</span>}
            {s.state.squadsAlive != null && <span>{s.state.squadsAlive} sq</span>}
          </div>
        )}
        {s.error && <div className="overlay-error">{s.error}</div>}
      </div>
    </div>
  );
}
