/**
 * Persistent settings store.
 *
 * Keys are stored in the Tauri store plugin (encrypted-at-rest depending on
 * platform; never sent anywhere). We deliberately do NOT keep keys in
 * localStorage so opening DevTools doesn't leak them.
 */

import { create } from 'zustand';
import { load, Store } from '@tauri-apps/plugin-store';
import type { ApexPlatform } from '../api/mozambique';

const STORE_FILE = 'apex-coach-settings.json';

export interface Settings {
  geminiApiKey: string;
  mozambiqueApiKey: string;
  playerName: string;
  platform: ApexPlatform;
  /** Seconds between coaching ticks. Lower = more responsive, more API calls. */
  tickIntervalSec: number;
  /** Whether to show the always-on-top overlay. */
  overlayEnabled: boolean;
  /** If true, overlay ignores mouse clicks (typical gameplay use). */
  overlayClickThrough: boolean;
  /** JPEG quality 40-95. */
  captureQuality: number;
  /** Max width of captured screenshot (downscale to save bandwidth). */
  captureMaxWidth: number;
  /** Which monitor to capture (index, undefined = primary). */
  monitorIndex: number | null;
}

const DEFAULTS: Settings = {
  geminiApiKey: '',
  mozambiqueApiKey: '',
  playerName: '',
  platform: 'PC',
  tickIntervalSec: 5,
  overlayEnabled: false,
  overlayClickThrough: true,
  captureQuality: 70,
  captureMaxWidth: 1280,
  monitorIndex: null,
};

let _store: Store | null = null;

async function getStore(): Promise<Store> {
  if (!_store) {
    _store = await load(STORE_FILE, {
      defaults: DEFAULTS as unknown as Record<string, unknown>,
      autoSave: true,
    });
  }
  return _store;
}

interface SettingsStore extends Settings {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  update: (patch: Partial<Settings>) => Promise<void>;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...DEFAULTS,
  hydrated: false,
  hydrate: async () => {
    try {
      const store = await getStore();
      const next: Record<string, unknown> = { ...DEFAULTS };
      for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) {
        const v = await store.get<unknown>(k);
        if (v !== undefined && v !== null) {
          next[k as string] = v;
        }
      }
      set({ ...(next as unknown as Settings), hydrated: true });
    } catch (e) {
      console.warn('settings hydrate failed', e);
      set({ hydrated: true });
    }
  },
  update: async (patch) => {
    set(patch);
    try {
      const store = await getStore();
      for (const [k, v] of Object.entries(patch)) {
        await store.set(k, v as unknown);
      }
      await store.save();
    } catch (e) {
      console.warn('settings persist failed', e);
    }
    // Keep merged state internally.
    void get();
  },
}));
