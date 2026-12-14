import type { ReactNode } from 'react';
import logo from '../assets/logo.png';
import type { Scene } from '../lib/sportscode';
import { buildPlayers, type GoalType } from '../lib/players';
import { scenesOf } from '../lib/stats';

/** Ein Bereich, wie er im Staff-PDF erscheint. */
export interface StaffSection { id: string; title: string; onlyTore?: boolean; render: (side: GoalType) => ReactNode }

/**
 * PDF für den Staff: Deckblatt, dann Teil „Tore“ und Teil „Gegentore“ mit allen geöffneten Bereichen.
 * Wird auf dem Bildschirm nie gezeigt, nur beim Drucken mit body.print-staff.
 */
export default function StaffPdf({ scenes, name, cmpName, sections }: {
  scenes: Scene[]; name: string; cmpName: string | null; sections: StaffSection[];
}) {
  const nT = scenesOf(scenes, 'tor').length, nG = scenesOf(scenes, 'gegentor').length;
  const date = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return (
    <div className="staffpdf" aria-hidden="true">
      <div className="scover">
        <img src={logo} alt="BVB" width={150} height={150} />
        <div className="sctitle">Tor- und Gegentoranalyse</div>
        <div className="scname">{name}</div>
        {cmpName && <div className="sccmp">im Vergleich mit {cmpName}</div>}
        <div className="scfacts">
          <div><b>{nT}</b>Tore</div>
          <div><b>{nG}</b>Gegentore</div>
        </div>
        <div className="scdate">Stand {date}</div>
      </div>
      {(['tor', 'gegentor'] as const).map((side) => (
        <div key={side} className="spart">
          <div className="spartt">{side === 'tor' ? 'Tore' : 'Gegentore'}<span>{name}</span></div>
          {sections.filter((s) => !s.onlyTore || side === 'tor').map((s) => (
            <section key={s.id} className="ssec">
              <h2 className="ssech">{s.title} <span>{side === 'tor' ? 'Tore' : 'Gegentore'}</span></h2>
              {s.render(side)}
            </section>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Kompakte Spielertabelle (Tore, Assists, Scorerpunkte) statt der Einzelprofile. */
export function PlayerTable({ scenes }: { scenes: Scene[] }) {
  const st = buildPlayers(scenes);
  if (!st.players.length) return <p className="empty">Keine Torschützen oder Assistgeber codiert.</p>;
  const notes = [
    st.goalsWithoutScorer.length > 0 && `${st.goalsWithoutScorer.length} Tore ohne Torschützen-Label`,
    st.ownGoalLabels.length > 0 && `${st.ownGoalLabels.length} Eigentor${st.ownGoalLabels.length > 1 ? 'e' : ''} des Gegners`,
  ].filter(Boolean);
  return (
    <div>
      <p className="lead">{st.ownGoals.length} eigene Tore, {st.players.length} beteiligte Spieler.{notes.length ? ` ${notes.join(', ')}.` : ''}</p>
      <table className="ptable">
        <thead><tr><th className="num">Nr.</th><th>Spieler</th><th className="num">Tore</th><th className="num">Assists</th><th className="num">Scorer</th></tr></thead>
        <tbody>
          {st.players.map((p) => (
            <tr key={p.label}>
              <td className="num">{p.number ?? '–'}</td>
              <td>{p.name || p.label}</td>
              <td className="num">{p.goals.length}</td>
              <td className="num">{p.assists.length}</td>
              <td className="num"><b>{p.goals.length + p.assists.length}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Druckt nur das Staff-PDF; der Dateiname kommt aus dem Seitentitel. */
export function printStaff(name: string) {
  const old = document.title;
  document.title = `Toranalyse ${name.replace(/[/:]/g, '-')}`;
  document.body.classList.add('print-staff');
  const restore = () => { document.title = old; document.body.classList.remove('print-staff'); window.removeEventListener('afterprint', restore); };
  window.addEventListener('afterprint', restore);
  window.print();
  setTimeout(restore, 1000);
}
