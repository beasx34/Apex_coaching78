/**
 * Settings panel. Lets the user enter their free API keys, pick the monitor,
 * choose tick rate, toggle the overlay, and view a privacy note.
 */

import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useSettings } from '../store/settings';
import type { ApexPlatform } from '../api/mozambique';

interface MonitorInfo {
  index: number;
  name: string;
  width: number;
  height: number;
  is_primary: boolean;
}

export function Settings() {
  const s = useSettings();
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [revealKey, setRevealKey] = useState<{ gemini: boolean; moz: boolean }>({
    gemini: false,
    moz: false,
  });

  useEffect(() => {
    void invoke<MonitorInfo[]>('list_monitors').then(setMonitors).catch(() => setMonitors([]));
  }, []);

  return (
    <section className="panel">
      <h2>Settings</h2>

      <fieldset className="card">
        <legend>API keys</legend>
        <p className="hint">
          Keys are stored locally (Tauri store). They are sent only to the official Google /
          Mozambique endpoints listed in this app's HTTP allowlist.
        </p>

        <label>
          Gemini API key
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-link"
          >
            (get one free)
          </a>
          <div className="key-row">
            <input
              type={revealKey.gemini ? 'text' : 'password'}
              value={s.geminiApiKey}
              onChange={(e) => void s.update({ geminiApiKey: e.target.value })}
              placeholder="AIza…"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={() => setRevealKey((r) => ({ ...r, gemini: !r.gemini }))}
            >
              {revealKey.gemini ? 'hide' : 'show'}
            </button>
          </div>
        </label>

        <label>
          Mozambique API key (optional, for stats)
          <a
            href="https://portal.apexlegendsapi.com/"
            target="_blank"
            rel="noreferrer"
            className="inline-link"
          >
            (get one free)
          </a>
          <div className="key-row">
            <input
              type={revealKey.moz ? 'text' : 'password'}
              value={s.mozambiqueApiKey}
              onChange={(e) => void s.update({ mozambiqueApiKey: e.target.value })}
              placeholder="paste key…"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={() => setRevealKey((r) => ({ ...r, moz: !r.moz }))}
            >
              {revealKey.moz ? 'hide' : 'show'}
            </button>
          </div>
        </label>
      </fieldset>

      <fieldset className="card">
        <legend>Player</legend>
        <label>
          Apex in-game name
          <input
            type="text"
            value={s.playerName}
            onChange={(e) => void s.update({ playerName: e.target.value })}
            placeholder="ImperialHal"
          />
        </label>
        <label>
          Platform
          <select
            value={s.platform}
            onChange={(e) => void s.update({ platform: e.target.value as ApexPlatform })}
          >
            <option value="PC">PC (Steam/EA)</option>
            <option value="PS4">PlayStation</option>
            <option value="X1">Xbox</option>
            <option value="SWITCH">Switch</option>
          </select>
        </label>
      </fieldset>

      <fieldset className="card">
        <legend>Coaching loop</legend>
        <label>
          Tick interval: {s.tickIntervalSec}s
          <input
            type="range"
            min={3}
            max={20}
            step={1}
            value={s.tickIntervalSec}
            onChange={(e) => void s.update({ tickIntervalSec: Number(e.target.value) })}
          />
        </label>
        <label>
          Capture quality: {s.captureQuality}
          <input
            type="range"
            min={40}
            max={95}
            step={5}
            value={s.captureQuality}
            onChange={(e) => void s.update({ captureQuality: Number(e.target.value) })}
          />
        </label>
        <label>
          Capture max width: {s.captureMaxWidth}px
          <input
            type="range"
            min={640}
            max={1920}
            step={64}
            value={s.captureMaxWidth}
            onChange={(e) => void s.update({ captureMaxWidth: Number(e.target.value) })}
          />
        </label>
        <label>
          Monitor
          <select
            value={s.monitorIndex ?? ''}
            onChange={(e) =>
              void s.update({
                monitorIndex: e.target.value === '' ? null : Number(e.target.value),
              })
            }
          >
            <option value="">Primary (auto)</option>
            {monitors.map((m) => (
              <option key={m.index} value={m.index}>
                #{m.index} {m.name || 'monitor'} {m.width}×{m.height}
                {m.is_primary ? ' (primary)' : ''}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      <fieldset className="card">
        <legend>Overlay</legend>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={s.overlayClickThrough}
            onChange={(e) => {
              void s.update({ overlayClickThrough: e.target.checked });
              void invoke('set_overlay_clickthrough', { ignore: e.target.checked });
            }}
          />
          Click-through (recommended while playing)
        </label>
        <button
          type="button"
          onClick={() => void invoke('toggle_overlay_cmd').then(() => undefined)}
        >
          Toggle overlay (Alt+F1)
        </button>
      </fieldset>

      <fieldset className="card">
        <legend>Anti-cheat & privacy</legend>
        <ul className="hint">
          <li>This app does NOT read Apex memory, hook the game, or inject DLLs.</li>
          <li>Screenshots are of your own monitor — same mechanism as OBS.</li>
          <li>Frames are sent only to Google's Gemini endpoint over HTTPS.</li>
          <li>You can revoke the API key any time in Google AI Studio.</li>
        </ul>
      </fieldset>
    </section>
  );
}
