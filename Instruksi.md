# Instruksi Latihan 1 — App, Database, dan SMTP

Buat tiga service dalam **satu file `compose.yaml`**: app, db, dan smtp. Tambahkan satu per satu dan pastikan setiap service berjalan sebelum lanjut.

Source aplikasi dan Dockerfile sudah tersedia. Tugasmu adalah melengkapi Compose, bukan menulis ulang aplikasi.

## 1. Siapkan folder dan .env

- Jalankan Docker Desktop dalam mode Linux containers.
- Buka terminal dari folder materi, lalu masuk ke folder latihan dengan `cd latihan`.
- Salin `.env.example` menjadi `.env`. Jika sudah ada, lengkapi nilai yang belum tersedia.
- Pastikan `.env` memiliki APP_PORT, APP_MESSAGE, MAILPIT_PORT, dan MSSQL_SA_PASSWORD.
- Buka `compose.yaml`. File awal hanya berisi nama project `latihan-1`.

Gunakan password contoh hanya untuk latihan lokal. Jangan membagikan file `.env`.

## 2. Tambahkan app

- Buat service bernama **app**.
- Gunakan Dockerfile di folder latihan untuk membangun aplikasi.
- Hubungkan port APP_PORT dari `.env` ke port `8080` di container. Batasi akses host ke `127.0.0.1`.
- Kirim APP_MESSAGE ke aplikasi melalui environment **App_Message**.
- Build dan jalankan app.

**Berhasil jika:** halaman utama menampilkan pesan dari `.env` dan halaman `/swagger` bisa dibuka. Dengan port contoh, alamatnya `http://localhost:8080/swagger`.

## 3. Tambahkan db dan hubungkan ke app

- Buat service bernama **db** menggunakan image `mcr.microsoft.com/mssql/server:2022-latest`.
- Atur ACCEPT_EULA menjadi `Y` dan MSSQL_PID menjadi `Developer` untuk latihan ini. Baca [ketentuan SQL Server](https://learn.microsoft.com/sql/linux/quickstart-install-connect-docker) sebelum menjalankannya.
- Ambil MSSQL_SA_PASSWORD dari `.env` sebagai password database.
- Buat named volume **db-data** dan pasang ke `/var/opt/mssql` untuk menyimpan data.
- Jalankan db dan baca log sampai SQL Server siap menerima koneksi.
- Pada app, isi **SqlServer_Server** dengan `db,1433` dan **SqlServer_Password** dengan nilai MSSQL_SA_PASSWORD dari `.env`.
- Terapkan perubahan pada app.

**Berhasil jika:** GET `/ready` di Swagger menampilkan status `ready`.

## 4. Tambahkan smtp dan hubungkan ke app

- Buat service bernama **smtp** menggunakan image `axllent/mailpit:latest`.
- Hubungkan MAILPIT_PORT dari `.env` ke port `8025` di container. Batasi akses host ke `127.0.0.1`.
- Pada app, isi **Smtp_Host** dengan `smtp` dan **Smtp_Port** dengan `1025`.
- Jalankan smtp dan terapkan perubahan pada app.

**Berhasil jika:** halaman Mailpit bisa dibuka. Dengan port contoh, alamatnya `http://localhost:8025`.

## 5. Coba aplikasi lewat Swagger

Buka `/swagger`. Pilih endpoint, klik **Try it out**, lalu **Execute**.

- Jalankan POST `/visits` untuk menambah satu kunjungan.
- Jalankan GET `/visits` untuk melihat jumlah kunjungan.
- Jalankan POST `/send-test-email`, lalu buka Mailpit untuk melihat email yang masuk.

**Berhasil jika:** jumlah kunjungan bertambah dan email percobaan terlihat di Mailpit. Email ini ditampung lokal, bukan dikirim ke email sungguhan.

## 6. Tambahkan network dan hostname

- Buat network bernama **lab-net** dengan driver **bridge** pada Compose.
- Hubungkan app, db, dan smtp ke network tersebut.
- Atur `hostname` app menjadi **latihan-app**, db menjadi **latihan-db**, dan smtp menjadi **latihan-smtp**.
- Terapkan perubahan, lalu periksa network dan hostname.

```powershell
docker compose up -d
docker network ls
docker network inspect latihan-1_lab-net
docker compose exec app cat /etc/hostname
docker compose exec app getent hosts db smtp
```

**Berhasil jika:** ketiga container berada di network yang sama, hostname app adalah `latihan-app`, dan app dapat menemukan alamat db serta smtp.

Hostname adalah nama mesin di dalam container. Untuk koneksi aplikasi, tetap gunakan nama service `db` dan `smtp`. Nama network Docker menjadi `latihan-1_lab-net` karena Compose menambahkan nama project di depannya.

## 7. Tambahkan healthcheck dan depends_on

- Tambahkan **healthcheck pada db** untuk mencoba query `SELECT 1` menggunakan `/opt/mssql-tools18/bin/sqlcmd`.
- Gunakan user `sa`, password dari environment db, opsi `-C` untuk sertifikat lokal, dan `-b` agar query yang gagal menghasilkan status gagal.
- Jalankan pemeriksaan setiap **10 detik**, beri batas waktu **5 detik**, dan atur percobaan gagal sebanyak **12 kali**. Gunakan `start_period` **30 detik** sebagai toleransi saat startup.
- Pada app, tambahkan **depends_on**: tunggu db berstatus **service_healthy** dan smtp berstatus **service_started**.
- Validasi file, buat ulang stack tanpa menghapus volume, lalu amati proses startup.

```powershell
docker compose config --quiet
docker compose down
docker compose up -d --build
docker compose ps
```

**Berhasil jika:** db menjadi `healthy`, app berjalan setelah db sehat, dan GET `/ready` di Swagger berhasil setelah app selesai mulai.

Healthcheck ini hanya dipasang pada db; app dan smtp cukup berstatus berjalan. `service_started` berarti smtp sudah mulai berjalan, belum menjamin siap menerima email. Healthcheck dan depends_on tidak otomatis memperbaiki semua gangguan setelah startup.

## 8. Periksa container dengan perintah Docker

Jalankan perintah berikut dan perhatikan status, log, serta port yang digunakan:

```powershell
docker compose ps
docker ps -a --filter label=com.docker.compose.project=latihan-1
docker compose logs --tail 20 app db smtp
docker compose port app 8080
docker compose port smtp 8025
```

Cari ID container db dari hasil `docker ps`. Ganti **ID_CONTAINER_DB** pada perintah berikut dengan ID tersebut:

```powershell
docker inspect --format '{{.Config.Hostname}}' ID_CONTAINER_DB
docker inspect --format '{{.State.Health.Status}}' ID_CONTAINER_DB
docker inspect --format '{{json .NetworkSettings.Networks}}' ID_CONTAINER_DB
```

**Berhasil jika:** kamu bisa menunjukkan tiga container latihan, log tiap service, port host app dan Mailpit, hostname db `latihan-db`, status db `healthy`, serta network yang dipakai db.

Catat perbedaannya: port host mengikuti `.env`, sedangkan app menghubungi db pada port internal `1433` dan smtp pada port internal `1025`.

## 9. Periksa data dan akhiri latihan

- Catat jumlah kunjungan.
- Hentikan dan hapus container latihan **tanpa menghapus volume**.
- Jalankan stack lagi dengan `docker compose up -d`. Pastikan depends_on menunggu db sehat sebelum app dimulai.
- Periksa apakah jumlah kunjungan masih sama.
- Setelah selesai, hentikan semua service latihan.

**Berhasil jika:** data kunjungan tetap ada setelah container dibuat ulang.

## Checklist selesai

- [ ] Compose memakai nilai dari `.env`.
- [ ] Ketiga service berjalan: app, db, dan smtp.
- [ ] Swagger bisa dibuka dan koneksi database berhasil.
- [ ] Kunjungan bisa ditambah dan datanya tetap tersimpan.
- [ ] Email percobaan masuk ke Mailpit.
- [ ] Ketiga service berada di network lab-net dan hostname sudah diatur.
- [ ] Healthcheck db berhasil dan depends_on mengatur startup app.
- [ ] Saya bisa memeriksa container, log, port, dan network dengan perintah Docker.

Jika ada error, periksa log service terkait dan spasi pada YAML. Gunakan materi [[DockerCompose/03. Main Commands|perintah Compose]] jika lupa perintah yang diperlukan.
