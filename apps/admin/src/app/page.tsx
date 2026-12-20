import { colors, t } from '@alertforest/shared';

// Dashboard admin tim AlertForest — data simulasi; diganti API tahap berikut.
const stats = [
  { label: 'Hotspot aktif (24 jam)', value: '2' },
  { label: 'Laporan menunggu verifikasi', value: '3' },
  { label: 'Safe point aktif', value: '1' },
  { label: 'Skor risiko Harjosari', value: '52 · Sedang' },
];
const queue = [
  { id: 'REP-001', kind: 'Insiden', desc: 'Asap tebal terlihat dari Jl. Harjosari', status: 'pending' },
  { id: 'REP-002', kind: 'Titik Aman', desc: 'Usulan balai warga sebagai titik aman', status: 'pending' },
];

export default function AdminDashboard() {
  return (
    <main style={{ background: colors.surface, minHeight: '100vh', padding: 32 }}>
      <h1 style={{ color: colors.forestGreen, margin: '0 0 4px' }}>{t('id', 'adminTitle')}</h1>
      <p style={{ color: colors.secondaryNeutral, marginTop: 0 }}>Harjosari, Pekanbaru · {t('id', 'appTagline')}</p>
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16, margin: '24px 0' }}>
        {stats.map((s) => (
          <div key={s.label} style={{ background: colors.white, border: `1px solid ${colors.border}`, borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 12, color: colors.secondaryNeutral }}>{s.label}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: colors.text }}>{s.value}</div>
          </div>
        ))}
      </section>
      <section style={{ background: colors.white, border: `1px solid ${colors.border}`, borderRadius: 12, padding: 16 }}>
        <h2 style={{ marginTop: 0, color: colors.forestGreen }}>{t('id', 'verificationQueue')}</h2>
        {queue.map((q) => (
          <div key={q.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: `1px solid ${colors.border}` }}>
            <span><strong>{q.id}</strong> · {q.kind} — {q.desc}</span>
            <span style={{ color: colors.alert, fontWeight: 700 }}>{q.status}</span>
          </div>
        ))}
      </section>
    </main>
  );
}
