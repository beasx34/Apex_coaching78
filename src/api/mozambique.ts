/**
 * Mozambique API client (apexlegendsapi.com).
 *
 * Free tier: ~30 req/min. Endpoints we use:
 *   - /bridge?auth=KEY&player=NAME&platform=PC|PS4|X1  → profile & stats
 *   - /maprotation?auth=KEY                            → BR + Mixtape maps
 *   - /predator?auth=KEY                               → predator RP cutoff
 *
 * All requests go through the Tauri http plugin so they respect the
 * capability allowlist.
 */

import { fetch } from '@tauri-apps/plugin-http';

export type ApexPlatform = 'PC' | 'PS4' | 'X1' | 'SWITCH';

export interface PlayerProfile {
  name: string;
  uid: string;
  platform: string;
  level: number;
  toNextLevelPct: number;
  br: { rankName: string; rankDiv: number; rankScore: number; ladderPos: number };
  arena?: { rankName: string; rankScore: number };
  selectedLegend: string;
  isOnline: boolean;
  isInGame: boolean;
  partyFull: boolean;
}

export interface MapRotationEntry {
  map: string;
  start: number;
  end: number;
  remainingSecs: number;
  durationInMinutes: number;
  asset?: string;
}

export interface MapRotation {
  battle_royale: { current: MapRotationEntry; next: MapRotationEntry };
  ranked: { current: MapRotationEntry; next: MapRotationEntry };
  ltm?: { current: MapRotationEntry; next: MapRotationEntry };
  mixtape?: { current: MapRotationEntry; next: MapRotationEntry };
}

export interface PredatorCutoff {
  RP: {
    PC: { foundRank: number; val: number; totalMastersAndPreds: number };
    PS4: { foundRank: number; val: number; totalMastersAndPreds: number };
    X1: { foundRank: number; val: number; totalMastersAndPreds: number };
    SWITCH: { foundRank: number; val: number; totalMastersAndPreds: number };
  };
}

const BASE = 'https://api.mozambiquehe.re';

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Mozambique HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

interface BridgeRaw {
  global?: {
    name: string;
    uid: string;
    platform: string;
    level: number;
    toNextLevelPercent: number;
    rank?: { rankName: string; rankDiv: number; rankScore: number; ladderPosPlatform: number };
    arena?: { rankName: string; rankScore: number };
  };
  realtime?: {
    isOnline: number;
    isInGame: number;
    partyFull: number;
    selectedLegend?: string;
  };
  Error?: string;
}

export async function fetchPlayer(
  apiKey: string,
  player: string,
  platform: ApexPlatform,
): Promise<PlayerProfile> {
  if (!apiKey) throw new Error('Mozambique API key not set.');
  const url =
    `${BASE}/bridge?auth=${encodeURIComponent(apiKey)}` +
    `&player=${encodeURIComponent(player)}&platform=${platform}`;
  const raw = await get<BridgeRaw>(url);
  if (raw.Error) throw new Error(raw.Error);
  const g = raw.global;
  const rt = raw.realtime;
  if (!g) throw new Error('Mozambique: player not found');
  return {
    name: g.name,
    uid: g.uid,
    platform: g.platform,
    level: g.level,
    toNextLevelPct: g.toNextLevelPercent,
    br: {
      rankName: g.rank?.rankName ?? 'Rookie',
      rankDiv: g.rank?.rankDiv ?? 0,
      rankScore: g.rank?.rankScore ?? 0,
      ladderPos: g.rank?.ladderPosPlatform ?? -1,
    },
    arena: g.arena
      ? { rankName: g.arena.rankName, rankScore: g.arena.rankScore }
      : undefined,
    selectedLegend: rt?.selectedLegend ?? '',
    isOnline: !!rt?.isOnline,
    isInGame: !!rt?.isInGame,
    partyFull: !!rt?.partyFull,
  };
}

export async function fetchMapRotation(apiKey: string): Promise<MapRotation> {
  if (!apiKey) throw new Error('Mozambique API key not set.');
  return get<MapRotation>(
    `${BASE}/maprotation?auth=${encodeURIComponent(apiKey)}&version=2`,
  );
}

export async function fetchPredatorCutoff(apiKey: string): Promise<PredatorCutoff> {
  if (!apiKey) throw new Error('Mozambique API key not set.');
  return get<PredatorCutoff>(`${BASE}/predator?auth=${encodeURIComponent(apiKey)}`);
}
