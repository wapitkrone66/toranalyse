import { useEffect, useState } from 'react';
import type { Loaded } from '../App';
import Overview from './Overview';
import ScenesTable from './ScenesTable';
import LabelGroups from './LabelGroups';
import Videos from './Videos';
import RawTables from './RawTables';

const SECTIONS = [
  ['uebersicht', 'Übersicht'],
  ['szenen', 'Szenen'],
  ['labels', 'Labelgruppen'],
  ['videos', 'Videos'],
  ['tabellen', 'Rohe Tabellen'],
] as const;

export default function RawView({ data }: { data: Loaded }) {
  const [active, setActive] = useState<string>('uebersicht');
  useEffect(() => {
    const obs = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.id);
    }, { rootMargin: '-60px 0px -70% 0px' });
    SECTIONS.forEach(([id]) => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [data]);
  return (
    <>
      <nav className="tabs"><div className="wrap tabsin">
        {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className={active === id ? 'on' : ''}>{label}</a>)}
      </div></nav>
      <main className="wrap">
        <Overview data={data} />
        <ScenesTable data={data} />
        <LabelGroups data={data} />
        <Videos data={data} />
        <RawTables data={data} />
      </main>
    </>
  );
}
