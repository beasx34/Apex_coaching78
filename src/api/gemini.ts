/**
 * Gemini API client.
 *
 * Uses the free-tier Generative Language API directly with the user's own key.
 * Network calls go through Tauri's `@tauri-apps/plugin-http` so the requests
 * respect the allowlist in `capabilities/default.json` (no surprise hosts).
 *
 * We use a single model for both vision (HUD parsing) and text (coaching):
 *   - `gemini-2.0-flash` — multimodal, generous free quota, fast.
 *
 * Both calls use the v1beta `generateContent` endpoint. If Google rotates
 * model ids, update `GeminiModel` below.
 */

import { fetch } from '@tauri-apps/plugin-http';
import type { GameState } from '../coach/types';
import { EMPTY_STATE } from '../coach/types';

export const GEMINI_MODEL = 'gemini-2.0-flash';

const ENDPOINT = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}
interface GeminiCandidate {
  content?: { parts?: GeminiPart[] };
  finishReason?: string;
}
interface GeminiResponse {
  candidates?: GeminiCandidate[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string; status?: string };
}

function extractText(resp: GeminiResponse): string {
  if (resp.error?.message) throw new Error(`Gemini: ${resp.error.message}`);
  if (resp.promptFeedback?.blockReason)
    throw new Error(`Gemini blocked: ${resp.promptFeedback.blockReason}`);
  const parts = resp.candidates?.[0]?.content?.parts ?? [];
  return parts.map((p) => p.text ?? '').join('').trim();
}

/**
 * Strip a fenced ```json ... ``` block (or leading prose) from a model
 * response and return the inner JSON string.
 */
function unfenceJson(raw: string): string {
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) return fence[1].trim();
  // Otherwise, find the first `{` and the matching `}`.
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start !== -1 && end > start) return raw.slice(start, end + 1);
  return raw;
}

async function call(
  apiKey: string,
  model: string,
  parts: GeminiPart[],
  systemInstruction?: string,
  responseMimeType?: 'application/json' | 'text/plain',
): Promise<string> {
  if (!apiKey) throw new Error('Gemini API key not set. Open Settings and paste your key.');
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.4,
      topP: 0.9,
      maxOutputTokens: 512,
      ...(responseMimeType ? { responseMimeType } : {}),
    },
  };
  if (systemInstruction) {
    body.systemInstruction = { role: 'system', parts: [{ text: systemInstruction }] };
  }

  const res = await fetch(`${ENDPOINT(model)}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as GeminiResponse;
  if (!res.ok) {
    throw new Error(json.error?.message ?? `Gemini HTTP ${res.status}`);
  }
  return extractText(json);
}

const VISION_SYSTEM_PROMPT = `You are a HUD-reading vision module for Apex Legends.
You receive a single screenshot of the player's monitor. The screenshot may
show: the main menu, a lobby, the dropship, in-game with HUD, the death
screen, the firing range, or unrelated desktop content.

Return ONLY a JSON object matching this schema (no prose, no markdown):
{
  "phase": "menu" | "lobby" | "dropship" | "early" | "mid" | "late" | "final-ring" | "firing-range" | "unknown",
  "legend": string,
  "hpPct": number | null,
  "shieldPct": number | null,
  "shieldTier": "none"|"white"|"blue"|"purple"|"gold"|"red",
  "helmetTier": "none"|"white"|"blue"|"purple"|"gold"|"red",
  "weapons": string[],
  "ringSeconds": number | null,
  "ringStatus": "closing" | "waiting" | "unknown",
  "playersAlive": number | null,
  "squadsAlive": number | null,
  "kills": number | null,
  "teammates": [
    { "legend": string, "status": "alive"|"down"|"dead"|"unknown", "hpPct": number|null }
  ],
  "scene": string,
  "confidence": number
}

Rules:
- Use null when a value is not visible. Never guess.
- "scene" is 1-2 short sentences describing what is happening on screen.
- "confidence" is your self-rated 0..1 score of HUD legibility.
- If the screenshot is not Apex (desktop, browser, etc.), return phase="unknown" and confidence=0.`;

export async function analyzeScreenshot(
  apiKey: string,
  jpegB64: string,
): Promise<GameState> {
  const raw = await call(
    apiKey,
    GEMINI_MODEL,
    [
      { text: 'Parse the Apex HUD from this screenshot.' },
      { inlineData: { mimeType: 'image/jpeg', data: jpegB64 } },
    ],
    VISION_SYSTEM_PROMPT,
    'application/json',
  );
  try {
    const parsed = JSON.parse(unfenceJson(raw)) as Partial<GameState>;
    return { ...EMPTY_STATE, ...parsed, teammates: parsed.teammates ?? [] };
  } catch (e) {
    console.warn('vision parse failed', e, raw);
    return { ...EMPTY_STATE, scene: 'Vision parse failed: ' + raw.slice(0, 120) };
  }
}

const COACH_SYSTEM_PROMPT = (knowledge: string) => `You are an Apex Legends
in-game coach. You receive structured game state JSON and recent state history.

Your job: produce ONE tactical tip relevant to the *current moment*. The
player is alive and in a fight or rotating. Speak directly ("push left",
"heal first", "ring closes — rotate now"). Be concise, useful, and grounded.

Rules:
- ONE tip only. Headline ≤ 60 chars. Detail ≤ 160 chars.
- Don't repeat the player's stats back at them — give an action.
- If the state is "menu", "lobby", "firing-range", or "unknown" → priority
  "info" and headline like "Waiting for match…" / "In lobby".
- If HP < 30 or shield broken → priority "high" and prioritize survival.
- If ring closes in < 30s and player is outside cover → priority "high",
  headline about rotation.
- Use knowledge below to ground legend-specific advice. Do not invent
  abilities or items.

Return ONLY JSON:
{ "headline": string, "detail": string, "priority": "info"|"normal"|"high" }

--- LEGEND KNOWLEDGE ---
${knowledge}
--- META FACTS ---
- Evo shield regenerates passively out of combat.
- Public BR has 60 players, 20 squads.
- Ranked has demotion shields after split resets.
`;

export interface CoachInput {
  state: GameState;
  history: Array<{ at: string; phase: string; hpPct: number | null }>;
  knowledge: string;
}

export interface CoachOutput {
  headline: string;
  detail: string;
  priority: 'info' | 'normal' | 'high';
}

export async function getCoachingTip(
  apiKey: string,
  input: CoachInput,
): Promise<CoachOutput> {
  const userPrompt =
    `CURRENT STATE:\n${JSON.stringify(input.state)}\n\n` +
    `RECENT HISTORY (oldest first):\n${JSON.stringify(input.history)}\n\n` +
    `Produce one tip now.`;
  const raw = await call(
    apiKey,
    GEMINI_MODEL,
    [{ text: userPrompt }],
    COACH_SYSTEM_PROMPT(input.knowledge),
    'application/json',
  );
  try {
    const parsed = JSON.parse(unfenceJson(raw)) as Partial<CoachOutput>;
    return {
      headline: (parsed.headline ?? 'Stay alert').slice(0, 80),
      detail: (parsed.detail ?? '').slice(0, 200),
      priority: parsed.priority === 'high' || parsed.priority === 'info' ? parsed.priority : 'normal',
    };
  } catch (e) {
    console.warn('coach parse failed', e, raw);
    return { headline: 'Stay alert', detail: raw.slice(0, 160), priority: 'info' };
  }
}
