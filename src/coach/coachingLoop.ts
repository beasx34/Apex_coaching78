/**
 * Coaching loop orchestrator.
 *
 * Lifecycle:
 *   capture_screen (Rust) → analyzeScreenshot (Gemini Vision) → diff state →
 *   getCoachingTip (Gemini Text) → emit tip → UI updates.
 *
 * We *only* call the coach LLM when the parsed state meaningfully changes
 * (phase change, HP drop > 20%, weapon swap, knock, etc.) to keep API usage
 * within the free tier.
 */

import { invoke } from '@tauri-apps/api/core';
import type { GameState, CoachingTip } from './types';
import { EMPTY_STATE } from './types';
import { analyzeScreenshot, getCoachingTip } from '../api/gemini';
import { LEGENDS } from '../data/legends';

interface CaptureResult {
  jpegB64: string;
  jpeg_b64?: string;
  width: number;
  height: number;
  monitor_index: number;
}

export type LoopListener = (event: LoopEvent) => void;
export type LoopEvent =
  | { kind: 'tick-start' }
  | { kind: 'state'; state: GameState }
  | { kind: 'tip'; tip: CoachingTip }
  | { kind: 'error'; message: string }
  | { kind: 'stopped' };

export interface LoopConfig {
  geminiApiKey: string;
  intervalSec: number;
  captureQuality: number;
  captureMaxWidth: number;
  monitorIndex: number | null;
}

const HISTORY_MAX = 8;

function buildKnowledge(legend: string): string {
  // Always include all legends; the model picks what's relevant.
  // (Could prioritize the active legend at the top of the list.)
  const sorted = legend
    ? [...LEGENDS].sort((a, b) =>
        a.name === legend ? -1 : b.name === legend ? 1 : 0,
      )
    : LEGENDS;
  return sorted.map((l) => `- ${l.name} (${l.class}): ${l.brief}`).join('\n');
}

function stateChangedMeaningfully(prev: GameState, next: GameState): boolean {
  if (prev.phase !== next.phase) return true;
  if (prev.legend !== next.legend) return true;
  if ((prev.weapons[0] ?? '') !== (next.weapons[0] ?? '')) return true;
  if ((prev.weapons[1] ?? '') !== (next.weapons[1] ?? '')) return true;
  const hpDelta = Math.abs((prev.hpPct ?? 100) - (next.hpPct ?? 100));
  if (hpDelta >= 25) return true;
  const shieldDelta = Math.abs((prev.shieldPct ?? 100) - (next.shieldPct ?? 100));
  if (shieldDelta >= 25) return true;
  if (prev.shieldTier !== next.shieldTier) return true;
  if ((prev.kills ?? 0) !== (next.kills ?? 0)) return true;
  // Teammate knock/death changes.
  const prevDown = prev.teammates.filter((t) => t.status !== 'alive').length;
  const nextDown = next.teammates.filter((t) => t.status !== 'alive').length;
  if (prevDown !== nextDown) return true;
  // Ring just started closing.
  if (prev.ringStatus !== 'closing' && next.ringStatus === 'closing') return true;
  return false;
}

export class CoachingLoop {
  private timer: number | null = null;
  private running = false;
  private inFlight = false;
  private lastState: GameState = { ...EMPTY_STATE };
  private history: Array<{ at: string; phase: string; hpPct: number | null }> = [];
  private listeners = new Set<LoopListener>();

  constructor(private cfg: LoopConfig) {}

  updateConfig(patch: Partial<LoopConfig>) {
    this.cfg = { ...this.cfg, ...patch };
    if (this.running) {
      this.stop();
      this.start();
    }
  }

  subscribe(fn: LoopListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: LoopEvent) {
    for (const l of this.listeners) {
      try { l(e); } catch (err) { console.warn('listener err', err); }
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      void this.runTick();
      this.timer = window.setTimeout(tick, Math.max(2, this.cfg.intervalSec) * 1000);
    };
    tick();
  }

  stop() {
    this.running = false;
    if (this.timer != null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.emit({ kind: 'stopped' });
  }

  private async runTick() {
    if (this.inFlight) return;
    this.inFlight = true;
    this.emit({ kind: 'tick-start' });
    try {
      const cap = await invoke<CaptureResult>('capture_screen', {
        monitorIndex: this.cfg.monitorIndex ?? undefined,
        quality: this.cfg.captureQuality,
        maxWidth: this.cfg.captureMaxWidth,
      });
      // Rust returns snake_case via serde default; tolerate either.
      const b64 = (cap as { jpeg_b64?: string; jpegB64?: string }).jpeg_b64 ?? cap.jpegB64 ?? '';
      if (!b64) throw new Error('capture returned empty payload');

      const state = await analyzeScreenshot(this.cfg.geminiApiKey, b64);
      this.emit({ kind: 'state', state });

      const shouldCoach =
        this.history.length === 0 || stateChangedMeaningfully(this.lastState, state);
      this.lastState = state;
      this.history.push({ at: new Date().toISOString(), phase: state.phase, hpPct: state.hpPct });
      if (this.history.length > HISTORY_MAX) this.history.shift();

      if (!shouldCoach) return;

      const out = await getCoachingTip(this.cfg.geminiApiKey, {
        state,
        history: this.history,
        knowledge: buildKnowledge(state.legend),
      });
      const tip: CoachingTip = {
        headline: out.headline,
        detail: out.detail,
        priority: out.priority,
        generatedAt: new Date().toISOString(),
      };
      this.emit({ kind: 'tip', tip });
    } catch (e) {
      this.emit({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    } finally {
      this.inFlight = false;
    }
  }
}
