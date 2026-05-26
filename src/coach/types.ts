/**
 * Domain types for the Apex Coach.
 *
 * `GameState` is the structured snapshot we extract from each frame via the
 * vision model. It's intentionally small — the coach prompt does not need a
 * pixel-perfect read of the HUD, just enough situational context to give
 * useful tactical advice.
 */

export type ApexPhase =
  | 'menu'
  | 'lobby'
  | 'dropship'
  | 'early'
  | 'mid'
  | 'late'
  | 'final-ring'
  | 'firing-range'
  | 'unknown';

export type ShieldTier = 'none' | 'white' | 'blue' | 'purple' | 'gold' | 'red';
export type HelmetTier = ShieldTier;

export interface TeammateState {
  /** "Bangalore", "Bloodhound", etc.; empty if unknown. */
  legend: string;
  /** "alive" | "down" | "dead" | "unknown" */
  status: 'alive' | 'down' | 'dead' | 'unknown';
  /** Approximate HP percentage if visible, else null. */
  hpPct: number | null;
}

export interface GameState {
  phase: ApexPhase;
  /** Player's currently selected legend, or empty string if not detected. */
  legend: string;
  hpPct: number | null;
  shieldPct: number | null;
  shieldTier: ShieldTier;
  helmetTier: HelmetTier;
  /** Active weapons in the player's hands, e.g. ["R-301", "Wingman"]. */
  weapons: string[];
  /** Approx ring countdown in seconds, if a timer is visible. */
  ringSeconds: number | null;
  /** "closing" if the ring is shrinking, "waiting" if pre-close, etc. */
  ringStatus: 'closing' | 'waiting' | 'unknown';
  /** Players left in the match, if visible. */
  playersAlive: number | null;
  /** Squads left in the match, if visible. */
  squadsAlive: number | null;
  /** Player's kill count this match, if visible. */
  kills: number | null;
  teammates: TeammateState[];
  /** Free-form description of what's happening on screen (1-2 short sentences). */
  scene: string;
  /** Confidence 0..1 — vision model's self-rating of how clear the HUD was. */
  confidence: number;
}

export const EMPTY_STATE: GameState = {
  phase: 'unknown',
  legend: '',
  hpPct: null,
  shieldPct: null,
  shieldTier: 'none',
  helmetTier: 'none',
  weapons: [],
  ringSeconds: null,
  ringStatus: 'unknown',
  playersAlive: null,
  squadsAlive: null,
  kills: null,
  teammates: [],
  scene: '',
  confidence: 0,
};

export interface CoachingTip {
  /** Short headline (≤ 60 chars), shown big in the overlay. */
  headline: string;
  /** 1-2 sentence rationale, shown smaller. */
  detail: string;
  /** "high" tips flash red; "info" tips are subtle. */
  priority: 'info' | 'normal' | 'high';
  /** ISO timestamp the tip was produced. */
  generatedAt: string;
}
