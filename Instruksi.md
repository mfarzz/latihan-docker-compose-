# Studi Kasus Praktik: Menjalankan Aplikasi dengan Docker Compose

## 1. Tujuan Praktik

Dalam latihan ini, kamu menyiapkan satu aplikasi yang membutuhkan empat container. Kamu akan membuktikan bahwa Docker Compose memudahkan pengaturan dan pengelolaan semua service dalam satu file.

Setelah selesai, kamu diharapkan bisa menjalankan service, memakai konfigurasi `.env`, menghubungkan container melalui network, menyimpan data dengan volume, dan memeriksa kondisi container.

## 2. Skenario Kasus

Kamu diminta menyiapkan lingkungan development untuk aplikasi pencatatan kunjungan. Aplikasi juga harus bisa mengirim email percobaan.

Service yang dibutuhkan:

- **frontend:** React untuk menampilkan halaman dan tombol percobaan. Dibangun dari folder `frontend`, memakai port container **80**.
- **backend:** ASP.NET Core untuk menyediakan API dan Swagger. Dibangun dari folder `backend`, memakai port container **8080**.
- **db:** SQL Server untuk menyimpan kunjungan, memakai port internal **1433**.
- **smtp:** Mailpit untuk menampung email percobaan, memakai port SMTP **1025** dan halaman web **8025**.

Frontend menghubungi backend. Backend menghubungi db dan smtp. Frontend tidak perlu mengakses database atau SMTP secara langsung.

Gunakan dua network dengan driver **bridge**:

- **web-net:** hanya untuk frontend dan backend.
- **data-net:** untuk backend, db, dan smtp.

Backend tergabung dalam kedua network. Network ini mengatur siapa yang dapat saling terhubung; nama data-net saja tidak otomatis memblokir akses internet.

## 3. Persiapan

Siapkan Docker Desktop dalam mode Linux containers dan terminal PowerShell. SQL Server membutuhkan komputer x86-64 dan setidaknya 2 GB RAM untuk database, ditambah memori untuk service lainnya.

Periksa Docker:

```powershell
docker version
docker compose version
```

Buka terminal dari folder materi, lalu:

```powershell
cd latihan
```

Source dan Dockerfile sudah tersedia pada folder backend dan frontend. Kamu cukup melengkapi `compose.yaml` di folder latihan. Nama project adalah **latihan-1**.

Kerjakan bertahap. Setelah service pertama ditulis, gunakan `docker compose config --quiet` untuk memeriksa perubahan Compose sebelum menjalankannya.

## 4. Langkah 1 — Siapkan Environment

Salin `.env.example` menjadi `.env`. Jika sudah ada, lengkapi nilai yang belum tersedia dan pertahankan password database yang sudah digunakan.

Pastikan ada lima pengaturan berikut:

- **APP_PORT:** port backend yang dibuka dari komputer.
- **FRONTEND_PORT:** port halaman React yang dibuka dari komputer.
- **APP_MESSAGE:** pesan yang ditampilkan backend.
- **MAILPIT_PORT:** port halaman Mailpit yang dibuka dari komputer.
- **MSSQL_SA_PASSWORD:** password SQL Server untuk latihan lokal.

Nilai contoh memakai port backend 8080, React 3000, dan Mailpit 8025. Jika nilai `.env` berbeda, sesuaikan alamat browser. File `.env` harus sejajar dengan compose.yaml dan sudah diabaikan oleh `.gitignore`.

**Target:** pengaturan latihan tersimpan di `.env`, sehingga password tidak perlu ditulis langsung dalam Compose.

## 5. Langkah 2 — Buat Service Backend

Lengkapi compose.yaml dengan service bernama **backend**:

1. Gunakan folder backend sebagai build context.
2. Petakan APP_PORT dari `.env` ke port container 8080. Batasi alamat host ke 127.0.0.1.
3. Kirim APP_MESSAGE melalui environment **App_Message**.
4. Build dan jalankan service tersebut.

**Target:** halaman utama menampilkan pesan dari `.env` dan Swagger bisa dibuka. Dengan port contoh, alamat Swagger adalah `http://localhost:8080/swagger`.

Pada tahap ini, endpoint database dan email belum harus berhasil.

## 6. Langkah 3 — Tambahkan Frontend

Tambahkan service bernama **frontend**:

1. Gunakan folder frontend sebagai build context.
2. Petakan FRONTEND_PORT dari `.env` ke port container 80, melalui alamat host 127.0.0.1.
3. Gunakan hostname **latihan-frontend**.
4. Atur depends_on agar frontend menunggu service backend mulai berjalan.
5. Build dan jalankan frontend.

**Target:** halaman React terbuka pada `http://localhost:3000` dengan port contoh dan menampilkan pesan backend. Jika backend masih mulai, tunggu lalu klik **Coba lagi**.

Konfigurasi Nginx sudah disediakan untuk meneruskan permintaan `/api` ke `backend:8080`. Kode React berjalan di browser, sedangkan server frontend berada di container. Jangan memasukkan password database ke frontend.

## 7. Langkah 4 — Tambahkan Database

Tambahkan service bernama **db**:

1. Gunakan image `mcr.microsoft.com/mssql/server:2022-latest`.
2. Atur ACCEPT_EULA menjadi Y dan MSSQL_PID menjadi Developer. Baca [ketentuan Microsoft](https://learn.microsoft.com/sql/linux/quickstart-install-connect-docker) sebelum menjalankannya.
3. Ambil MSSQL_SA_PASSWORD dari `.env`.
4. Pasang named volume **db-data** pada `/var/opt/mssql` dan deklarasikan volume tersebut di Compose.
5. Jalankan db dan baca log sampai SQL Server siap menerima koneksi.
6. Pada backend, tambahkan **SqlServer_Server** dengan nilai `db,1433` dan **SqlServer_Password** dari MSSQL_SA_PASSWORD.
7. Terapkan perubahan backend.

**Target:** GET `/ready` di Swagger mengembalikan status ready. Backend menyiapkan database latihan setelah berhasil terhubung.

Port db tidak perlu dipublikasikan ke komputer host.

## 8. Langkah 5 — Tambahkan SMTP

Tambahkan service bernama **smtp**:

1. Gunakan image `axllent/mailpit:latest`.
2. Petakan MAILPIT_PORT dari `.env` ke port container 8025, melalui alamat host 127.0.0.1.
3. Pada backend, tambahkan **Smtp_Host** dengan nilai smtp dan **Smtp_Port** dengan nilai 1025.
4. Jalankan smtp dan terapkan perubahan backend.

**Target:** Mailpit bisa dibuka di `http://localhost:8025` dengan port contoh. Port 1025 dipakai backend untuk mengirim email, sedangkan 8025 dipakai untuk melihatnya di browser.

## 9. Langkah 6 — Uji Aplikasi

Buka Swagger, pilih endpoint, klik **Try it out**, lalu **Execute**:

1. Jalankan POST `/visits` untuk menambah kunjungan.
2. Jalankan GET `/visits` untuk membaca jumlah kunjungan.
3. Jalankan POST `/send-test-email`, lalu lihat email yang masuk di Mailpit.

Coba juga tombol **Lihat jumlah**, **Tambah kunjungan**, dan **Kirim email** pada React.

**Target:** kunjungan bertambah dan email percobaan terlihat di Mailpit. Email ditampung lokal, tidak dikirim ke kotak masuk sungguhan.

## 10. Langkah 7 — Pisahkan Network dan Atur Hostname

Deklarasikan web-net dan data-net pada Compose, lalu atur anggotanya:

- Frontend hanya tergabung dalam **web-net**.
- Backend tergabung dalam **web-net dan data-net**.
- Db dan smtp hanya tergabung dalam **data-net**.

Atur hostname menjadi **latihan-backend**, **latihan-frontend**, **latihan-db**, dan **latihan-smtp** pada service masing-masing. Gunakan nama service backend, db, dan smtp untuk koneksi, bukan alamat IP container.

Terapkan perubahan, lalu periksa:

```powershell
docker compose up -d
docker network ls
docker network inspect latihan-1_web-net
docker network inspect latihan-1_data-net
docker compose exec backend cat /etc/hostname
docker compose exec backend getent hosts db smtp
```

**Target:** web-net berisi frontend dan backend; data-net berisi backend, db, dan smtp. Frontend tidak tercantum pada data-net, tetapi tombol React tetap berfungsi karena memakai API backend.

Compose menambahkan nama project di depan nama network. Karena itu, network Docker bernama latihan-1_web-net dan latihan-1_data-net.

### Bandingkan Akses Langsung dan Akses Melalui Backend

Frontend menyediakan tombol **Tes langsung ke DB** dan **Tes langsung ke SMTP** pada section **Akses langsung ke DB** dan **Akses langsung ke SMTP**. Pemeriksa koneksi sudah disediakan di dalam container frontend. Build ulang frontend setelah pembaruan source:

```powershell
docker compose up -d --build frontend
```

Lakukan percobaan berikut:

1. Pastikan db sudah sehat atau siap menerima koneksi dan smtp sudah berjalan.
2. Dengan web-net dan data-net seperti tugas, coba kedua tombol tes langsung. Catat hasilnya.
3. Coba tombol kunjungan dan kirim email **melalui backend**. Keduanya tetap harus bekerja.
4. Catat konfigurasi network yang dipakai. Lalu hapus **semua bagian networks pada keempat service dan deklarasi networks di tingkat paling luar** dari compose.yaml. Pertahankan nama project, port, environment, volume, dan pengaturan lainnya.
5. Jalankan `docker compose up -d`. Tunggu service siap, lalu periksa `docker network inspect latihan-1_default`.
6. Muat ulang halaman React dan ulangi kedua tes langsung. Catat perbedaannya.
7. Kembalikan konfigurasi web-net dan data-net, jalankan up lagi, lalu ulangi tes untuk memastikan hasil kembali seperti semula.

**Target:** pada network terpisah, koneksi langsung frontend ke db dan smtp gagal, sedangkan koneksi melalui backend berhasil. Pada network default dengan keempat service tergabung, tes langsung berhasil jika target sudah siap.

Tes DB hanya membuka port TCP 1433; tes ini tidak login atau menjalankan query. Tes SMTP memeriksa respons awal 220 dan tidak mengirim email. Koneksi benar-benar berasal dari container frontend, bukan browser dan bukan backend.

Jika hasil gagal, baca keterangan dan kode error. Service yang belum berjalan, port belum siap, dan pemisahan network bisa sama-sama menyebabkan kegagalan. Pastikan anggota network dan kondisi service sesuai sebelum menyimpulkan hasil. Jika pemeriksa frontend sendiri belum tersedia, build ulang dan baca log frontend.

Jangan memakai down -v pada percobaan ini. Kamu hanya mengganti network; data database tetap memakai volume yang sama.

## 11. Langkah 8 — Atur Kesiapan dan Urutan Startup

Tambahkan healthcheck pada **db**:

- Coba query SELECT 1 memakai `/opt/mssql-tools18/bin/sqlcmd`.
- Gunakan user sa, password dari environment db, opsi -C untuk sertifikat lokal, dan -b agar query error menghasilkan status gagal.
- Gunakan interval 10 detik, timeout 5 detik, retries 12, dan start_period 30 detik.

Pada **backend**, atur depends_on untuk menunggu db berstatus **service_healthy** dan smtp berstatus **service_started**. Frontend tetap menunggu backend mulai berjalan.

Uji dari startup baru tanpa menghapus volume:

```powershell
docker compose config --quiet
docker compose down
docker compose up -d --build
docker compose ps
```

**Target:** db menjadi healthy, kemudian backend dimulai, lalu frontend. Tunggu backend selesai startup sebelum mencoba `/ready`.

Healthcheck hanya dipasang pada db. Service_started berarti container mulai berjalan, belum menjamin layanan siap menerima permintaan. Status unhealthy tidak otomatis melakukan restart pada konfigurasi latihan ini.

## 12. Langkah 9 — Periksa Container

Periksa status, log, dan port:

```powershell
docker compose ps
docker ps -a --filter label=com.docker.compose.project=latihan-1
docker compose logs --tail 20 backend frontend db smtp
docker compose port backend 8080
docker compose port frontend 80
docker compose port smtp 8025
```

Cari ID container db pada hasil docker ps. Ganti **ID_CONTAINER_DB** pada perintah berikut dengan ID tersebut:

```powershell
docker inspect --format '{{.Config.Hostname}}' ID_CONTAINER_DB
docker inspect --format '{{.State.Health.Status}}' ID_CONTAINER_DB
docker inspect --format '{{json .NetworkSettings.Networks}}' ID_CONTAINER_DB
```

**Target:** empat container terlihat, hostname db adalah latihan-db, statusnya healthy, dan db hanya tergabung dalam data-net. Port host mengikuti `.env`; koneksi antarcontainer memakai port internal.

## 13. Langkah 10 — Buktikan Data Tetap Ada

1. Catat jumlah kunjungan.
2. Hentikan dan hapus container dengan `docker compose down`.
3. Jalankan lagi dengan `docker compose up -d`.
4. Tunggu layanan siap, lalu periksa jumlah kunjungan.

**Target:** jumlah kunjungan tetap sama karena disimpan pada volume db-data. Jangan memakai opsi -v pada pengujian ini karena akan menghapus volume data project.

## 14. Coba Kelola Seluruh Service

- Hentikan seluruh service menggunakan `docker compose stop`.
- Jalankan kembali menggunakan `docker compose start`, lalu tunggu backend siap.
- Ikuti log melalui `docker compose logs -f` dan keluar dengan Ctrl+C. Berhenti membaca log tidak menghentikan container.

Perhatikan bahwa semua service dapat dikelola dari satu folder tanpa mengulang parameter setiap container.

## 15. Mengapa Menggunakan Compose?

Tanpa Compose, kamu perlu membuat dua network dan volume secara manual, menjalankan empat container dengan pengaturan masing-masing, serta memeriksa kesiapan database sendiri.

Dengan Compose, pengaturan tersebut disimpan dalam satu file. Bandingkan pekerjaan yang perlu dilakukan menggunakan docker run dengan langkah yang baru kamu kerjakan. Tuliskan penjelasan singkat dengan kata-katamu sendiri.

## 16. Tantangan Mandiri

1. Ubah port frontend melalui `.env`, terapkan, lalu buka melalui alamat baru.
2. Ubah pesan backend tanpa build ulang. Apa yang harus dijalankan agar perubahan terlihat?
3. Hentikan db sementara. Bandingkan GET `/health` dan GET `/ready`, lalu pulihkan db.
4. Buktikan frontend tidak tergabung dalam data-net, tetapi masih bisa menambah kunjungan melalui backend.
5. Jelaskan perbedaan hostname, nama service, dan nama container.

## 17. Kriteria Keberhasilan

- [ ] Konfigurasi lolos pemeriksaan tanpa error.
- [ ] Backend, frontend, db, dan smtp berjalan.
- [ ] Swagger dan halaman React bisa dibuka.
- [ ] Kunjungan bisa ditambah dan email masuk ke Mailpit.
- [ ] Network memiliki anggota sesuai pembagian web-net dan data-net.
- [ ] Tes langsung dari container frontend sudah dibandingkan pada network terpisah dan network default, lalu konfigurasi network terpisah dikembalikan.
- [ ] Hostname sesuai tugas dan db berstatus healthy.
- [ ] Depends_on menunggu database siap sebelum backend dimulai.
- [ ] Data tetap ada setelah container dibuat ulang.
- [ ] Kamu dapat menjelaskan manfaat Compose dan fungsi setiap pengaturan yang dipakai.

## Jika Ada Kendala

- **Port sudah dipakai:** ubah port host pada `.env`, terapkan dengan up, dan sesuaikan URL browser.
- **Database belum siap:** periksa log db dan pastikan password sesuai dengan instance yang tersimpan pada volume.
- **Frontend tidak menemukan backend:** periksa nama service backend, tujuan proxy backend:8080, dan keanggotaan web-net.
- **Backend gagal mengakses db atau smtp:** periksa nama service, port internal, dan keanggotaan data-net.
- **Variabel kosong:** periksa lokasi dan nama `.env`; file harus sejajar dengan compose.yaml.

Kerjakan sendiri terlebih dahulu. Jika diperlukan, gunakan [[DockerCompose/03. Main Commands|materi perintah Compose]] atau [[DockerCompose/04. Networking|materi networking]] sebagai pengingat konsep.
