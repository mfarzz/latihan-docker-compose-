import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

async function api(path, method = 'GET') {
  const response = await fetch(`/api${path}`, { method });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || 'Backend belum tersedia. Periksa service backend dan log-nya.');
  }
  return data;
}

function App() {
  const [message, setMessage] = useState('Menghubungkan ke backend…');
  const [connected, setConnected] = useState(false);
  const [visits, setVisits] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState({ db: null, smtp: null });

  async function checkDirect(target) {
    setChecks((previous) => ({ ...previous, [target]: { loading: true } }));
    try {
      const response = await fetch(`/network-check/${target}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Pemeriksa koneksi belum tersedia.');
      setChecks((previous) => ({ ...previous, [target]: { result } }));
    } catch {
      setChecks((previous) => ({ ...previous, [target]: {
        error: 'Pemeriksa frontend belum tersedia. Build ulang frontend dan periksa log-nya. Ini belum membuktikan target terblokir.',
      } }));
    }
  }

  useEffect(() => {
    let active = true;
    api('/').then((data) => {
      if (active) {
        setMessage(data.message);
        setConnected(true);
      }
    }).catch((error) => {
      if (active) setMessage(error.message);
    });
    return () => { active = false; };
  }, []);

  async function action(task) {
    setBusy(true);
    setNotice('');
    try {
      await task();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadVisits() {
    const data = await api('/visits');
    setVisits(data.visits);
    setNotice('Jumlah kunjungan berhasil dibaca dari database.');
  }

  return (
    <main>
      <header>
        <span className="eyebrow">LAB / DOCKER COMPOSE</span>
        <h1>Empat service.<br />Satu aplikasi.</h1>
        <p className="intro">Coba koneksi React ke ASP.NET Core, simpan kunjungan ke SQL Server, dan kirim email percobaan ke Mailpit.</p>
      </header>

      <section className="connection" aria-label="Koneksi backend">
        <span className={`dot ${connected ? 'online' : ''}`} />
        <div><strong>{connected ? 'Backend terhubung' : 'Status backend'}</strong><p>{message}</p></div>
        {!connected && <button className="secondary" disabled={busy} onClick={() => action(async () => {
          const data = await api('/');
          setMessage(data.message);
          setConnected(true);
          setNotice('Koneksi backend berhasil.');
        })}>Coba lagi</button>}
      </section>

      <div className="cards">
        <section className="card">
          <span className="number">01 / DATABASE</span>
          <h2>Kunjungan</h2>
          <p>Baca atau tambah kunjungan melalui API backend. Service db harus sudah terhubung ke backend.</p>
          <div className="count">{visits ?? '—'} <span>kunjungan tersimpan</span></div>
          <div className="buttons">
            <button disabled={busy} onClick={() => action(loadVisits)}>Lihat jumlah</button>
            <button className="secondary" disabled={busy} onClick={() => action(async () => {
              await api('/visits', 'POST');
              await loadVisits();
            })}>Tambah kunjungan</button>
          </div>
        </section>

        <section className="card">
          <span className="number">02 / SMTP</span>
          <h2>Email percobaan</h2>
          <p>Kirim email lokal melalui service smtp. Lihat hasilnya di halaman Mailpit.</p>
          <p className="hint">Email ditampung untuk latihan dan tidak dikirim ke kotak masuk sungguhan.</p>
          <button disabled={busy} onClick={() => action(async () => {
            const data = await api('/send-test-email', 'POST');
            setNotice(data.message);
          })}>Kirim email</button>
        </section>
      </div>

      <p className="notice" role="status" aria-live="polite">{busy ? 'Sedang memproses…' : notice}</p>

      <section className="network-lab" aria-labelledby="network-title">
        <span className="number">03 / PERCOBAAN NETWORK</span>
        <h2 id="network-title">Akses langsung dari frontend</h2>
        <p className="network-intro">Tombol di bawah meminta container frontend menghubungi db atau smtp secara langsung, tanpa melewati API backend. Tidak ada password database yang dikirim ke browser.</p>
        <div className="expectation">
          <strong>Bandingkan dua konfigurasi</strong>
          <p>Pemisahan web-net dan data-net: tes langsung seharusnya gagal, tetapi tombol melalui backend di atas tetap bekerja. Network default dengan semua service tergabung: tes langsung seharusnya berhasil jika db dan smtp sudah siap.</p>
        </div>
        <div className="cards">
          {['db', 'smtp'].map((target) => {
            const check = checks[target];
            const result = check?.result;
            return (
              <section className="card direct-check" key={target}>
                <span className="number">FRONTEND → {target === 'db' ? 'DB : 1433' : 'SMTP : 1025'}</span>
                <h3>{target === 'db' ? 'Koneksi database' : 'Koneksi SMTP'}</h3>
                <p>{target === 'db'
                  ? 'Membuka koneksi TCP. Tidak melakukan login, membaca data, atau menjalankan query SQL.'
                  : 'Membuka koneksi dan menunggu respons siap SMTP 220. Tidak mengirim email.'}</p>
                <button disabled={check?.loading} onClick={() => checkDirect(target)}>
                  {check?.loading ? 'Memeriksa…' : `Tes langsung ke ${target === 'db' ? 'DB' : 'SMTP'}`}
                </button>
                <div className="check-result" role="status" aria-live="polite">
                  {result && <>
                    <strong className={result.reachable ? 'result-success' : 'result-failure'}>
                      {result.reachable ? 'Dapat diakses langsung' : result.tcpConnected ? 'TCP tersambung, layanan belum siap' : 'Belum dapat diakses langsung'}
                    </strong>
                    <p>{result.message}</p>
                    <small>Dari {result.sourceHostname} ke {result.host}:{result.port} · {result.code} · {result.elapsedMs} ms</small>
                  </>}
                  {check?.error && <p className="result-failure">{check.error}</p>}
                  {!check && <p>Belum diuji. Klik tombol setelah service berjalan.</p>}
                </div>
              </section>
            );
          })}
        </div>
        <p className="network-note">Kegagalan juga bisa disebabkan service belum berjalan atau port belum siap. Cocokkan hasil dengan docker compose ps, log service, dan anggota network sebelum menarik kesimpulan.</p>
      </section>

      <footer>React → ASP.NET Core → SQL Server &amp; Mailpit</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
