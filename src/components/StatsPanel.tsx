/**
 * Stats panel — uses Mozambique API to show profile, rank, map rotation, and
 * the current predator RP cutoff. All fields are optional; if no Mozambique
 * key is configured we show a help card.
 */

import { useEffect, useState } from 'react';
import { useSettings } from '../store/settings';
import {
  fetchMapRotation,
  fetchPlayer,
  fetchPredatorCutoff,
  type MapRotation,
  type PlayerProfile,
  type PredatorCutoff,
} from '../api/mozambique';

function secsToHm(s: number): string {
  if (s <= 0) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function StatsPanel() {
  const s = useSettings();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [rotation, setRotation] = useState<MapRotation | null>(null);
  const [pred, setPred] = useState<PredatorCutoff | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const canQuery = !!s.mozambiqueApiKey;

  const refresh = async () => {
    if (!canQuery) return;
    setLoading(true);
    setErr(null);
    try {
      const [rot, p] = await Promise.all([
        fetchMapRotation(s.mozambiqueApiKey),
        fetchPredatorCutoff(s.mozambiqueApiKey),
      ]);
      setRotation(rot);
      setPred(p);
      if (s.playerName) {
        const prof = await fetchPlayer(s.mozambiqueApiKey, s.playerName, s.platform);
        setProfile(prof);
      } else {
        setProfile(null);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.mozambiqueApiKey, s.playerName, s.platform]);

  if (!canQuery) {
    return (
      <section className="panel">
        <h2>Stats</h2>
        <div className="card empty">
          <p>Add a free Mozambique API key in Settings to see profile, rank, and map rotation.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>
        Stats
        <button className="btn-link" onClick={() => void refresh()} disabled={loading}>
          {loading ? 'refreshing…' : 'refresh'}
        </button>
      </h2>

      {err && <div className="card error">{err}</div>}

      {profile && (
        <div className="card">
          <h3>{profile.name}</h3>
          <div className="row">
            <span>Level {profile.level}</span>
            <span>•</span>
            <span>{profile.platform}</span>
            <span>•</span>
            <span>{profile.isOnline ? (profile.isInGame ? 'in match' : 'online') : 'offline'}</span>
          </div>
          <div className="row">
            <strong>{profile.br.rankName} {profile.br.rankDiv || ''}</strong>
            <span>{profile.br.rankScore.toLocaleString()} RP</span>
            {profile.br.ladderPos > 0 && <span>#{profile.br.ladderPos}</span>}
          </div>
          {profile.selectedLegend && (
            <div className="row dim">Selected legend: {profile.selectedLegend}</div>
          )}
        </div>
      )}

      {rotation && (
        <div className="card">
          <h3>Map rotation</h3>
          <div className="row">
            <strong>BR (Public):</strong>
            <span>{rotation.battle_royale.current.map}</span>
            <span className="dim">({secsToHm(rotation.battle_royale.current.remainingSecs)} left)</span>
          </div>
          <div className="row">
            <span className="dim">Next:</span>
            <span>{rotation.battle_royale.next.map}</span>
          </div>
          {rotation.ranked && (
            <div className="row">
              <strong>Ranked:</strong>
              <span>{rotation.ranked.current.map}</span>
              <span className="dim">({secsToHm(rotation.ranked.current.remainingSecs)} left)</span>
            </div>
          )}
          {rotation.mixtape && (
            <div className="row">
              <strong>Mixtape:</strong>
              <span>{rotation.mixtape.current.map}</span>
            </div>
          )}
        </div>
      )}

      {pred && (
        <div className="card">
          <h3>Predator cutoff</h3>
          <div className="row">
            <span>PC:</span>
            <strong>{pred.RP.PC.val.toLocaleString()} RP</strong>
          </div>
          <div className="row">
            <span>PS4:</span>
            <strong>{pred.RP.PS4.val.toLocaleString()} RP</strong>
          </div>
          <div className="row">
            <span>Xbox:</span>
            <strong>{pred.RP.X1.val.toLocaleString()} RP</strong>
          </div>
        </div>
      )}
    </section>
  );
}
