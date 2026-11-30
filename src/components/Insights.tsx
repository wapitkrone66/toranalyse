import { MIN_SCENES, type Insight } from '../lib/insights';
import type { Picker, PickOpts } from './SceneList';

const ICON: Record<Insight['kind'], string> = { dominanz: '▲', kombination: '＋', vergleich: '⇄', luecke: '?', veraenderung: 'Δ' };

/**
 * Kasten „Auffälligkeiten“: automatisch erzeugte Sätze, stärkste zuerst.
 * Ein Klick auf einen Satz setzt genau die Filter, die dahinter stehen.
 */
export default function Insights({ items, n, picker, opts }: {
  items: Insight[]; n: number; picker: Picker; opts: Record<string, PickOpts>;
}) {
  const apply = (it: Insight) => {
    for (const { card, key } of it.picks) {
      if (picker.filters.some((f) => f.card === card && f.key === key)) continue;
      picker.pk(card, opts[card] ?? {}).onPick(key);
    }
  };
  return (
    <div className="insights">
      <h3>Auffälligkeiten</h3>
      {n < MIN_SCENES ? (
        <p className="muted">Zu wenige Szenen ({n}) für belastbare Aussagen. Ab {MIN_SCENES} Szenen erscheinen hier Auffälligkeiten.</p>
      ) : !items.length ? (
        <p className="muted">Keine klaren Auffälligkeiten: Die Werte sind recht gleichmäßig verteilt.</p>
      ) : (
        <ul>
          {items.map((it) => (
            <li key={it.text}>
              <button type="button" className={`ins ${it.kind}`} onClick={() => apply(it)} title="Diese Szenen filtern">
                <span className="ii" aria-hidden="true">{ICON[it.kind]}</span>{it.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
