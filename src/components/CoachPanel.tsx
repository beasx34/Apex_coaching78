/**
 * Coaching control panel — start/stop the loop, see recent tips, last parsed
 * game state, and any errors. Also responsible for forwarding state to the
 * overlay window via Tauri events.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { emitTo } from '@tauri-apps/api/event';
import { useSettings } from '../store/settings';
import { CoachingLoop } from '../coach/coachingLoop';
import type { CoachingTip, GameState } from '../coach/types';

interface OverlayPayload {
  tip: CoachingTip | null;
  state: GameState | null;
  status: 'idle' | 'thinking' | 'error';
  error?: string;
}

export function CoachPanel() {
  const s = useSettings();
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<'idle' | 'thinking' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [tips, setTips] = useState<CoachingTip[]>([]);
  const loopRef = useRef<CoachingLoop | null>(null);

  const canStart = !!s.geminiApiKey;

  useEffect(() => {
    return () => {
      loopRef.current?.stop();
    };
  }, []);

  const forward = (payload: OverlayPayload) => {
    void emitTo('overlay', 'coach://overlay', payload).catch(() => undefined);
  };

  const handleStart = async () => {
    if (!canStart) return;
    if (!loopRef.current) {
      loopRef.current = new CoachingLoop({
        geminiApiKey: s.geminiApiKey,
        intervalSec: s.tickIntervalSec,
        captureQuality: s.captureQuality,
        captureMaxWidth: s.captureMaxWidth,
        monitorIndex: s.monitorIndex,
      });
      loopRef.current.subscribe((ev) => {
        if (ev.kind === 'tick-start') {
          setStatus('thinking');
          forward({ tip: tips[0] ?? null, state, status: 'thinking' });
        } else if (ev.kind === 'state') {
          setState(ev.state);
          setStatus('idle');
          setError(null);
          forward({ tip: tips[0] ?? null, state: ev.state, status: 'idle' });
        } else if (ev.kind === 'tip') {
          setTips((prev) => [ev.tip, ...prev].slice(0, 8));
          forward({ tip: ev.tip, state, status: 'idle' });
        } else if (ev.kind === 'error') {
          setStatus('error');
          setError(ev.message);
          forward({ tip: tips[0] ?? null, state, status: 'error', error: ev.message });
        } else if (ev.kind === 'stopped') {
          setStatus('idle');
        }
      });
    } else {
      loopRef.current.updateConfig({
        geminiApiKey: s.geminiApiKey,
        intervalSec: s.tickIntervalSec,
        captureQuality: s.captureQuality,
        captureMaxWidth: s.captureMaxWidth,
        monitorIndex: s.monitorIndex,
      });
    }
    // Ensure overlay is visible.
    if (!s.overlayEnabled) {
      await s.update({ overlayEnabled: true });
    }
    try {
      await invoke('toggle_overlay_cmd');
    } catch (e) {
      console.warn('toggle overlay failed', e);
    }
    loopRef.current.start();
    setRunning(true);
  };

  const handleStop = () => {
    loopRef.current?.stop();
    setRunning(false);
  };

  const summary = useMemo(() => {
    if (!state) return null;
    return [
      state.phase,
      state.legend || null,
      state.hpPct != null ? `HP ${state.hpPct}%` : null,
      state.shieldPct != null ? `SH ${state.shieldPct}%` : null,
      state.ringSeconds != null ? `Ring ${state.ringSeconds}s` : null,
    ]
      .filter(Boolean)
      .join(' • ');
  }, [state]);

  return (
    <section className="panel">
      <h2>Coach</h2>

      {!canStart && (
        <div className="card warning">
          Add a Gemini API key in Settings to enable real-time coaching.
        </div>
      )}

      <div className="card">
        <div className="row">
          {!running ? (
            <button onClick={() => void handleStart()} disabled={!canStart} className="primary">
              Start coaching
            </button>
          ) : (
            <button onClick={handleStop} className="danger">
              Stop
            </button>
          )}
          <span className="dim">Hotkey: Alt+F1 toggles overlay</span>
        </div>
        <div className="row dim">
          Status:{' '}
          {status === 'thinking' ? 'analyzing screenshot…' : status === 'error' ? 'error' : 'idle'}
        </div>
        {error && <div className="error">{error}</div>}
        {summary && <div className="row">Last state: {summary}</div>}
      </div>

      <div className="card">
        <h3>Recent tips</h3>
        {tips.length === 0 ? (
          <p className="dim">No tips yet. Start coaching and drop into a match.</p>
        ) : (
          <ul className="tips">
            {tips.map((t) => (
              <li key={t.generatedAt} className={`tip priority-${t.priority}`}>
                <div className="tip-head">
                  <strong>{t.headline}</strong>
                  <span className="dim">{new Date(t.generatedAt).toLocaleTimeString()}</span>
                </div>
                {t.detail && <div className="tip-detail">{t.detail}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
