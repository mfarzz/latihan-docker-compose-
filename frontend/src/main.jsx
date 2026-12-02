import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

async function request(path, method = 'GET') {
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.detail || data?.message || `Layanan belum tersedia (HTTP ${response.status}). Periksa container dan log service.`);
  }
  if (!data || typeof data !== 'object') throw new Error('Respons layanan tidak dikenali. Periksa alamat tujuan dan log service.');
  return data;
}

async function directCheck(target) {
  let data;
  try {
    data = await request(`/network-check/${target}`);
    if (typeof data.reachable !== 'boolean') throw new Error('Respons pemeriksa tidak dikenali.');
  } catch (error) {
    throw new Error(`${error.message} Pemeriksa frontend belum memberi hasil; ini belum membuktikan target terblokir.`);
  }
  const connected = data.reachable;
  const partial = !connected && data.tcpConnected;
  return {
    status: connected ? 'success' : 'error',
    title: connected ? 'Koneksi langsung berhasil' : partial ? 'Port tersambung, layanan belum siap' : 'Koneksi langsung gagal',
    message: data.message,
    note: connected
      ? 'Target bisa dijangkau dari container frontend. Bandingkan dengan anggota network yang sedang digunakan.'
      : partial
        ? 'TCP sudah terhubung. Periksa kesiapan SMTP sebelum menyimpulkan ada pembatasan network.'
        : 'Pada pemisahan web-net dan data-net, hasil ini dapat sesuai tujuan isolasi. Pastikan target siap dan akses melalui backend berhasil.',
    details: [
      ['Asal koneksi', data.sourceHostname || 'container frontend'],
      ['Tujuan', `${data.host}:${data.port}`],
      ['Kode hasil', data.code || '—'],
      ['Durasi koneksi', `${data.elapsedMs ?? 0} ms`],
    ],
  };
}

const experiments = [
  {
    id: 'backend', title: 'Koneksi backend', label: 'Backend', button: 'Cek backend',
    description: 'Pastikan API dapat dihubungi dan baca pesan dari environment backend.',
    route: 'Frontend → backend', endpoint: 'GET /api/',
    idle: 'Klik Cek backend untuk melihat status koneksi dan pesan aplikasi.',
    run: async () => {
      const data = await request('/api/');
      if (typeof data.message !== 'string') throw new Error('Backend merespons, tetapi pesan aplikasi tidak ditemukan.');
      return { status: 'success', title: 'Backend berhasil dihubungi', message: data.message,
        details: data.version ? [['Versi aplikasi', data.version]] : [] };
    },
  },
  {
    id: 'database', title: 'Kunjungan database', label: 'Database',
    actions: [
      { id: 'read', label: 'Lihat jumlah', pending: 'Membaca…', secondary: true },
      { id: 'add', label: 'Tambah kunjungan', pending: 'Menyimpan…' },
    ],
    description: 'Baca jumlah kunjungan atau simpan satu kunjungan baru melalui API backend.',
    route: 'Frontend → backend → db', endpoint: 'GET / POST /api/visits',
    idle: 'Klik Lihat jumlah untuk membaca data, atau Tambah kunjungan untuk menyimpan satu data baru.',
    run: async (action) => {
      if (action === 'add') {
        const added = await request('/api/visits', 'POST');
        const result = {
          status: 'success', title: 'Kunjungan berhasil ditambahkan',
          message: 'Satu kunjungan baru sudah disimpan oleh backend.',
          details: added.id !== undefined ? [['ID kunjungan', added.id]] : [],
        };
        try {
          const latest = await request('/api/visits');
          if (typeof latest.visits !== 'number') throw new Error('Jumlah tidak tersedia.');
          result.metric = { value: latest.visits, label: 'kunjungan tersimpan' };
          result.message = 'Kunjungan baru tersimpan dan jumlah terbaru berhasil diperbarui.';
        } catch {
          result.note = 'Data berhasil disimpan, tetapi jumlah terbaru belum bisa dibaca. Klik Lihat jumlah untuk mencoba membaca lagi; tidak perlu menambah ulang.';
        }
        return result;
      }
      const data = await request('/api/visits');
      if (typeof data.visits !== 'number') throw new Error('Respons database tidak berisi jumlah kunjungan yang valid.');
      return { status: 'success', title: 'Data berhasil dibaca', message: 'Backend berhasil mengambil jumlah kunjungan dari database.',
        metric: { value: data.visits, label: 'kunjungan saat dibaca' } };
    },
  },
  {
    id: 'send-email', title: 'Kirim email percobaan', label: 'Kirim email', button: 'Kirim email',
    description: 'Kirim satu email lokal melalui backend, lalu lihat hasilnya di Mailpit.',
    route: 'Frontend → backend → smtp', endpoint: 'POST /api/send-test-email',
    idle: 'Email hanya ditampung untuk latihan dan tidak dikirim ke kotak masuk sungguhan.',
    run: async () => {
      const data = await request('/api/send-test-email', 'POST');
      return { status: 'success', title: 'Email berhasil dikirim', message: data.message || 'Email percobaan sudah diterima oleh SMTP.',
        note: 'Buka halaman Mailpit untuk melihat email yang masuk.' };
    },
  },
  {
    id: 'direct-db', title: 'Akses langsung ke DB', label: 'DB langsung', button: 'Tes langsung ke DB',
    description: 'Uji apakah container frontend dapat membuka port database tanpa melewati backend.',
    route: 'Container frontend → db:1433', endpoint: 'Tes koneksi TCP',
    idle: 'Tes ini hanya membuka TCP. Tidak melakukan login, membaca data, atau menjalankan query SQL.',
    run: () => directCheck('db'),
  },
  {
    id: 'direct-smtp', title: 'Akses langsung ke SMTP', label: 'SMTP langsung', button: 'Tes langsung ke SMTP',
    description: 'Uji koneksi dari container frontend dan tunggu respons siap SMTP 220.',
    route: 'Container frontend → smtp:1025', endpoint: 'Tes respons SMTP',
    idle: 'Tes koneksi ini tidak mengirim email. Gunakan percobaan Kirim email untuk menguji pengiriman.',
    run: () => directCheck('smtp'),
  },
];

const statuses = {
  idle: { label: 'Belum dicoba', icon: 'circle' },
  running: { label: 'Memproses', icon: 'loader' },
  success: { label: 'Berhasil', icon: 'check' },
  error: { label: 'Gagal', icon: 'cross' },
};

function Icon({ name, className = '' }) {
  const paths = {
    check: <path d="m5 12 4 4L19 6" />,
    cross: <><path d="m6 6 12 12M18 6 6 18" /></>,
    loader: <path d="M21 12a9 9 0 1 1-6.2-8.55" />,
    circle: <circle cx="12" cy="12" r="7" />,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    reset: <><path d="M3 10a9 9 0 1 1 1 7M3 4v6h6" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`icon ${name === 'loader' ? 'spin' : ''} ${className}`}>{paths[name]}</svg>;
}

function initialRuns() {
  return Object.fromEntries(experiments.map(({ id }) => [id, { status: 'idle', attempts: 0 }]));
}

function Experiment({ experiment, index, result, onRun }) {
  const { status } = result;
  const running = status === 'running';
  const info = statuses[status];
  const actions = experiment.actions || [{ id: 'run', label: experiment.button, pending: 'Memproses…' }];
  const title = status === 'idle' ? 'Siap dicoba' : running ? 'Percobaan sedang berjalan' : result.title;
  const message = status === 'idle' ? experiment.idle : running ? 'Tunggu respons layanan. Percobaan lain tetap bisa dijalankan.' : result.message;
  const finished = result.finishedAt && new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(result.finishedAt));

  return (
    <section id={experiment.id} className={`experiment state-${status}`} aria-labelledby={`${experiment.id}-title`}>
      <div className="experiment-top">
        <span className="experiment-number">PERCOBAAN {String(index + 1).padStart(2, '0')}</span>
        <span className={`status status-${status}`}><Icon name={info.icon} />{info.label}</span>
      </div>
      <div className="experiment-body">
        <div className="experiment-copy">
          <h2 id={`${experiment.id}-title`}>{experiment.title}</h2>
          <p>{experiment.description}</p>
          <div className="route"><span>{experiment.route}</span><span className="endpoint">{experiment.endpoint}</span></div>
        </div>
        <div className="action-buttons">{actions.map((action) => {
          const pending = running && result.actionId === action.id;
          return <button key={action.id} className={`run-button ${action.secondary ? 'secondary' : ''}`} data-action={action.id} disabled={running} aria-busy={pending} onClick={() => onRun(experiment.id, action.id)}>
            <Icon name={pending ? 'loader' : 'arrow'} />
            {pending ? action.pending : action.label}
          </button>;
        })}</div>
      </div>
      <div className={`feedback feedback-${status}`} role="status" aria-live="polite" aria-atomic="true">
        <Icon name={info.icon} className="feedback-icon" />
        <div className="feedback-content">
          <strong>{title}</strong>
          <p>{message}</p>
          {result.metric && <div className="metric"><span>{result.metric.value}</span><small>{result.metric.label}</small></div>}
          {result.note && <p className="result-note">{result.note}</p>}
          {result.details?.length > 0 && <details className="result-details"><summary>Detail hasil</summary><dl>{result.details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{String(value)}</dd></div>)}</dl></details>}
        </div>
      </div>
      <div className="experiment-bottom">
        <span>{finished ? `Terakhir dicoba ${finished}` : running ? 'Menunggu hasil layanan' : 'Hasil ditampilkan pada section ini'}</span>
        {finished && <span>{result.durationMs} ms · {result.attempts} kali dicoba</span>}
      </div>
    </section>
  );
}

function App() {
  const [runs, setRuns] = useState(initialRuns);
  const active = useRef(new Set());
  const mounted = useRef(false);

  const runExperiment = useCallback(async (id, actionId = 'run') => {
    if (active.current.has(id)) return;
    const experiment = experiments.find((item) => item.id === id);
    if (!experiment) return;
    active.current.add(id);
    const started = performance.now();
    setRuns((previous) => ({ ...previous, [id]: { status: 'running', actionId, attempts: previous[id].attempts + 1 } }));
    try {
      const result = await experiment.run(actionId);
      if (mounted.current) setRuns((previous) => ({ ...previous, [id]: {
        ...result, actionId, attempts: previous[id].attempts,
        finishedAt: new Date().toISOString(), durationMs: Math.round(performance.now() - started),
      } }));
    } catch (error) {
      const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
      if (mounted.current) setRuns((previous) => ({ ...previous, [id]: {
        status: 'error', actionId, title: timeout ? 'Belum mendapat respons' : 'Percobaan belum berhasil',
        message: timeout ? 'Layanan belum merespons dalam batas waktu. Periksa status dan log container.'
          : error instanceof TypeError ? 'Permintaan tidak sampai ke layanan. Periksa koneksi frontend dan log container.' : error.message,
        note: timeout && ((id === 'database' && actionId === 'add') || id === 'send-email') ? 'Periksa data atau Mailpit sebelum mengulang, karena permintaan sebelumnya mungkin sudah diproses.' : undefined,
        attempts: previous[id].attempts, finishedAt: new Date().toISOString(), durationMs: Math.round(performance.now() - started),
      } }));
    } finally {
      active.current.delete(id);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    runExperiment('backend');
    return () => { mounted.current = false; };
  }, [runExperiment]);

  const results = Object.values(runs);
  const complete = results.filter(({ status }) => status === 'success' || status === 'error').length;
  const success = results.filter(({ status }) => status === 'success').length;
  const failed = results.filter(({ status }) => status === 'error').length;
  const running = results.some(({ status }) => status === 'running');

  return (
    <main>
      <header className="page-header">
        <div className="brand"><span className="brand-mark">D</span><span>DOCKER COMPOSE<span className="brand-divider">/</span>LAB INTERAKTIF</span></div>
        <div className="hero-row"><div><p className="eyebrow">REACT · ASP.NET CORE · SQL SERVER · MAILPIT</p><h1>Uji koneksi,<br />satu per satu.</h1><p className="intro">Jalankan setiap percobaan dan amati hasilnya. Setiap section memiliki proses dan notifikasinya sendiri.</p></div><span className="hero-stamp">{String(experiments.length).padStart(2, '0')}<span>percobaan</span></span></div>
        <div className="progress-panel">
          <div className="progress-heading"><span><strong>{complete}</strong> dari {experiments.length} percobaan selesai</span><button className="reset-button" disabled={running} onClick={() => { if (!active.current.size) setRuns(initialRuns()); }}><Icon name="reset" />Reset hasil</button></div>
          <div className="progress-track" role="progressbar" aria-label="Percobaan selesai" aria-valuemin={0} aria-valuemax={experiments.length} aria-valuenow={complete}><span style={{ width: `${complete / experiments.length * 100}%` }} /></div>
          <div className="progress-legend"><span><i className="legend-dot success-dot" />{success} berhasil</span><span><i className="legend-dot error-dot" />{failed} gagal</span><span>Hasil mengikuti kondisi service dan network saat diuji.</span></div>
        </div>
      </header>

      <nav className="experiment-nav" aria-label="Pilih percobaan">{experiments.map((item, index) => <a key={item.id} href={`#${item.id}`}><span>{String(index + 1).padStart(2, '0')}</span>{item.label}<i className={`nav-dot nav-${runs[item.id].status}`} /></a>)}</nav>

      <div className="experiment-list">{experiments.map((experiment, index) => <Experiment key={experiment.id} experiment={experiment} index={index} result={runs[experiment.id]} onRun={runExperiment} />)}</div>

      <aside className="lab-note"><strong>Membandingkan network?</strong><p>Pada pemisahan web-net dan data-net, akses langsung frontend ke db dan smtp seharusnya gagal, sementara akses melalui backend tetap berhasil. Pada network default, tes langsung seharusnya berhasil jika target siap. Cocokkan hasil dengan anggota network dan log service.</p></aside>
      <footer className="page-footer"><span>Belajar dari hasil yang nyata.</span><span>Frontend → backend → db &amp; smtp</span></footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
