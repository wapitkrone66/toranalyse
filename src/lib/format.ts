export const fmtTime = (s: number | null) => {
  if (s === null || !Number.isFinite(s)) return '–';
  const t = Math.max(0, s); const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const sec = Math.floor(t % 60);
  const mm = String(m).padStart(2, '0'); const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
export const fmtBytes = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} MB` : n >= 1e3 ? `${Math.round(n / 1e3)} KB` : `${n} B`;
export const fmtNum = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 3 });
