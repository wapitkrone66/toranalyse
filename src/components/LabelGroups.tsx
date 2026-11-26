import type { Loaded } from '../App';

export default function LabelGroups({ data }: { data: Loaded }) {
  const { sc } = data;
  if (!sc) return null;
  return (
    <section id="labels">
      <h2>Labelgruppen</h2>
      <p className="lead">Alle Labelgruppen und Labels in der Reihenfolge der Datenbank. Die gelbe Zahl gibt an, in wie vielen Szenen ein Label gesetzt ist. Graue Labels sind angelegt, werden aber nicht verwendet.</p>
      <div className="groups">
        {sc.groups.map((g) => {
          const total = [...g.used.values()].reduce((a, b) => a + b, 0);
          return (
            <div className="group" key={g.group}>
              <div className="gh"><h3>{g.group || '(ohne Name)'}</h3><span>{g.labels.length} Labels · {total}× gesetzt</span></div>
              {g.labels.length ? (
                <ul>{g.labels.map((l) => {
                  const n = g.used.get(l) ?? 0;
                  return <li key={l} className={n ? '' : 'unused'}>{l}<b>{n}</b></li>;
                })}</ul>
              ) : <span className="note">keine Labels</span>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
