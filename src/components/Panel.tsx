import type { ReactNode } from 'react';

/** Ein Bereich der Seite als Card, die man über den Kopf schließen und wieder öffnen kann. */
export default function Panel({ id, title, info, open, onToggle, disabled, children }: {
  id: string; title: string; info?: ReactNode; open: boolean; onToggle: () => void;
  /** Grund, warum der Bereich gerade deaktiviert ist (dann bleibt er zu). */
  disabled?: string; children: ReactNode;
}) {
  const shown = open && !disabled;
  return (
    <section id={id} className={`panel${shown ? ' open' : ''}${disabled ? ' off noprint' : ''}`} aria-disabled={disabled ? true : undefined}>
      {disabled ? (
        <div className="panelhead">
          <h2>{title}</h2>
          <span className="pinfo">{disabled}</span>
        </div>
      ) : (
        <button type="button" className="panelhead noprint" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle}>
          <h2>{title}</h2>
          {info && <span className="pinfo">{info}</span>}
          <span className="ptoggle">{open ? 'Schließen' : 'Öffnen'}<span className="chev" aria-hidden="true">▾</span></span>
        </button>
      )}
      {/* Inhalt bleibt erhalten, wenn die Card zu oder deaktiviert ist (z. B. das geöffnete Spielerprofil). */}
      <div className="panelbody" id={`${id}-body`} hidden={!shown}>{children}</div>
    </section>
  );
}
