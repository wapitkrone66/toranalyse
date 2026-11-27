import type { ReactNode } from 'react';

/** Ein Bereich der Seite als Card, die man über den Kopf schließen und wieder öffnen kann. */
export default function Panel({ id, title, info, open, onToggle, children }: {
  id: string; title: string; info?: ReactNode; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  return (
    <section id={id} className={`panel${open ? ' open' : ''}`}>
      <button type="button" className="panelhead noprint" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle}>
        <h2>{title}</h2>
        {info && <span className="pinfo">{info}</span>}
        <span className="ptoggle">{open ? 'Schließen' : 'Öffnen'}<span className="chev" aria-hidden="true">▾</span></span>
      </button>
      {/* Inhalt bleibt erhalten, wenn die Card zu ist (z. B. das geöffnete Spielerprofil). */}
      <div className="panelbody" id={`${id}-body`} hidden={!open}>{children}</div>
    </section>
  );
}
