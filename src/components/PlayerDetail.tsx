import type { Scene } from '../lib/sportscode';
import { countGroup, isAssistGroup, isScorerGroup, labelsOf, parsePlayer, partners, pretty, techniqueDetail, type Player } from '../lib/players';
import Bars from './Bars';
import Pitch from './Pitch';
import { PlayerBadge } from './Players';

const is = (...names: string[]) => (g: string) => names.includes(g);
const playerName = (label: string) => { const p = parsePlayer(label); return p.number ? `#${p.number} ${p.name}` : p.name; };
const first = (s: Scene, ...names: string[]) => labelsOf(s, is(...names)).map(pretty).join(', ');

function Scenes({ goals, assists }: { goals: Scene[]; assists: Scene[] }) {
  const rows = [...goals.map((s) => ({ s, role: 'Tor' })), ...assists.map((s) => ({ s, role: 'Assist' }))]
    .sort((a, b) => a.s.key - b.s.key);
  return (
    <div className="card wide">
      <h3>Alle Szenen</h3>
      <div className="tbl">
        <table>
          <thead><tr><th>Spiel</th><th>Minute</th><th>Rolle</th><th>Mit</th><th>Technik / Assistart</th><th>Zone</th><th>Entstehung</th><th>Notiz</th></tr></thead>
          <tbody>
            {rows.map(({ s, role }) => (
              <tr key={`${role}-${s.key}`}>
                <td>{s.timeline || '–'}</td>
                <td className="num">{first(s, 'SPIELMINUTE') || '–'}</td>
                <td><span className={`role ${role === 'Tor' ? 't' : 'a'}`}>{role}</span></td>
                <td>{(role === 'Tor' ? labelsOf(s, isAssistGroup) : labelsOf(s, isScorerGroup)).map(playerName).join(', ') || '–'}</td>
                <td>{role === 'Tor' ? first(s, 'ABSCHLUSSTECHNIK') : first(s, 'ASSISTART')}</td>
                <td className="num">{role === 'Tor' ? first(s, 'ABSCHLUSSZONE') : first(s, 'ASSISTZONE')}</td>
                <td>{first(s, 'SCHWIERIGKEITSGRAD') || '–'}</td>
                <td className="muted">{s.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function PlayerDetail({ player: p, onBack }: { player: Player; onBack: () => void }) {
  const G = p.goals, A = p.assists;
  const g = (name: string) => countGroup(G, is(name));
  const a = (name: string) => countGroup(A, is(name));
  const zoneG = g('ABSCHLUSSZONE'), zoneA = a('ASSISTZONE');
  const tech = g('ABSCHLUSSTECHNIK');
  return (
    <section>
      <button type="button" className="back" onClick={onBack}>← Alle Spieler</button>
      <div className="phead">
        <PlayerBadge p={p} big />
        <div>
          <h2>{p.name || p.label}</h2>
          <p className="lead">Label in SportsCode: „{p.label}“</p>
        </div>
        <div className="pstats big">
          <span><b>{G.length}</b>Tore</span>
          <span><b>{A.length}</b>Assists</span>
          <span className="sp"><b>{G.length + A.length}</b>Scorer</span>
        </div>
      </div>

      {G.length > 0 && (
        <>
          <h3 className="sec">Tore <span>{G.length}</span></h3>
          <div className="grid">
            <Bars title="Fuß oder Kopf" counts={tech.counts} total={G.length} without={tech.without} />
            <Bars title="Technik im Detail" counts={techniqueDetail(G)} total={G.length} />
            <Pitch title="Abschlusszone" kind="abschluss" counts={zoneG.counts} without={zoneG.without} />
            <Bars title="Kontakte vor dem Abschluss" order="natural" {...pick(g('ABSCHLUSSKONTAKTE'))} total={G.length} />
            <Bars title="Gegnerdruck" {...pick(g('GEGNERDRUCK'))} total={G.length} />
            <Bars title="Entstehung" hint="Schwierigkeitsgrad, Mehrfachnennung möglich" {...pick(g('SCHWIERIGKEITSGRAD'))} total={G.length} />
            <Bars title="Vorbereitet von" counts={partners(G, isAssistGroup)} total={G.length} format={playerName}
              without={G.filter((s) => labelsOf(s, isAssistGroup).length === 0).length} />
          </div>
        </>
      )}

      {A.length > 0 && (
        <>
          <h3 className="sec">Assists <span>{A.length}</span></h3>
          <div className="grid">
            <Bars title="Assistart" {...pick(a('ASSISTART'))} total={A.length} />
            <Bars title="Key-Assist" hint="Aktion, die den Assist möglich gemacht hat" {...pick(a('KEYASSIST'))} total={A.length} />
            <Pitch title="Assistzone" kind="assist" counts={zoneA.counts} without={zoneA.without} />
            <Bars title="Vorlagen für" counts={partners(A, isScorerGroup)} total={A.length} format={playerName} />
          </div>
        </>
      )}

      <div className="grid"><Scenes goals={G} assists={A} /></div>
    </section>
  );
}

const pick = (c: { counts: Map<string, number>; without: number }) => ({ counts: c.counts, without: c.without });
