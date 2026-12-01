import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

async function api(path, method = 'GET') {
  const response = await fetch(`/api${path}`, { method });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || 'Backend belum tersedia. Periksa service app dan log-nya.');
  }
  return data;
}

function App() {
  const [message, setMessage] = useState('Menghubungkan ke backend…');
  const [connected, setConnected] = useState(false);
  const [visits, setVisits] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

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
          <p>Baca atau tambah kunjungan melalui API. Service db harus sudah terhubung ke app.</p>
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
      <footer>React → ASP.NET Core → SQL Server &amp; Mailpit</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
