import { useMemo, useState } from 'react';
import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { buildPlayers, type Player } from '../lib/players';
import PlayerDetail from './PlayerDetail';

/** Zum Anfang des Spieler-Bereichs springen (unter der Navigation). */
const scrollToTop = () => document.getElementById('spieler')?.scrollIntoView({ block: 'start' });

type Sort = 'scorer' | 'tore' | 'assists' | 'nummer';

export const PlayerBadge = ({ p, big = false }: { p: Player; big?: boolean }) => (
  <span className={`badge${big ? ' big' : ''}`} aria-hidden="true">{p.number ?? '–'}</span>
);

export default function Players({ scenes, clips }: { scenes: Scene[]; clips: Map<string, VFile[]> }) {
  const stats = useMemo(() => buildPlayers(scenes), [scenes]);
  const [sort, setSort] = useState<Sort>('scorer');
  const [selected, setSelected] = useState<string | null>(null);

  const list = useMemo(() => {
    const ps = [...stats.players];
    if (sort === 'tore') ps.sort((a, b) => b.goals.length - a.goals.length || b.assists.length - a.assists.length);
    if (sort === 'assists') ps.sort((a, b) => b.assists.length - a.assists.length || b.goals.length - a.goals.length);
    if (sort === 'nummer') ps.sort((a, b) => Number(a.number ?? 999) - Number(b.number ?? 999) || a.name.localeCompare(b.name, 'de'));
    return ps;
  }, [stats, sort]);

  const player = stats.players.find((p) => p.label === selected);
  if (player) {
    return <PlayerDetail player={player} clips={clips} onBack={() => { setSelected(null); scrollToTop(); }} />;
  }

  const open = (p: Player) => { setSelected(p.label); scrollToTop(); };

  return (
    <div>
      <div className="pagehead">
        <div>
          <p className="lead">
            {stats.ownGoals.length} eigene Tore, {stats.players.length} beteiligte Spieler.
            {stats.goalsWithoutScorer.length > 0 && ` ${stats.goalsWithoutScorer.length} Tore ohne Torschützen-Label.`}
            {stats.ownGoalLabels.length > 0 && ` ${stats.ownGoalLabels.length} Eigentor${stats.ownGoalLabels.length > 1 ? 'e' : ''} des Gegners.`}
            {' '}Klick auf einen Spieler zeigt die Details.
          </p>
        </div>
        <label className="sort">Sortieren
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="scorer">nach Scorerpunkten</option>
            <option value="tore">nach Toren</option>
            <option value="assists">nach Assists</option>
            <option value="nummer">nach Rückennummer</option>
          </select>
        </label>
      </div>
      {list.length === 0 ? (
        <p className="empty">In diesem Paket sind keine Torschützen oder Assistgeber codiert (Labelgruppen „TORSCHÜTZE“ und „ASSIST“).</p>
      ) : (
        <ul className="players">
          {list.map((p) => (
            <li key={p.label}>
              <button type="button" className="pcard" onClick={() => open(p)}>
                <PlayerBadge p={p} />
                <span className="pname">{p.name || p.label}</span>
                <span className="pstats">
                  <span><b>{p.goals.length}</b>Tore</span>
                  <span><b>{p.assists.length}</b>Assists</span>
                  <span className="sp"><b>{p.goals.length + p.assists.length}</b>Scorer</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
