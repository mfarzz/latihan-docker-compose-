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
- Kirim APP_MESSAGE ke aplikasi melalui environment **App__Message**.
- Build dan jalankan app.

**Berhasil jika:** halaman utama menampilkan pesan dari `.env` dan halaman `/swagger` bisa dibuka. Dengan port contoh, alamatnya `http://localhost:8080/swagger`.

## 3. Tambahkan db dan hubungkan ke app

- Buat service bernama **db** menggunakan image `mcr.microsoft.com/mssql/server:2022-latest`.
- Atur ACCEPT_EULA menjadi `Y` dan MSSQL_PID menjadi `Developer` untuk latihan ini. Baca [ketentuan SQL Server](https://learn.microsoft.com/sql/linux/quickstart-install-connect-docker) sebelum menjalankannya.
- Ambil MSSQL_SA_PASSWORD dari `.env` sebagai password database.
- Buat named volume **db-data** dan pasang ke `/var/opt/mssql` untuk menyimpan data.
- Jalankan db dan baca log sampai SQL Server siap menerima koneksi.
- Pada app, isi **SqlServer__Server** dengan `db,1433` dan **SqlServer__Password** dengan nilai MSSQL_SA_PASSWORD dari `.env`.
- Terapkan perubahan pada app.

**Berhasil jika:** GET `/ready` di Swagger menampilkan status `ready`.

## 4. Tambahkan smtp dan hubungkan ke app

- Buat service bernama **smtp** menggunakan image `axllent/mailpit:latest`.
- Hubungkan MAILPIT_PORT dari `.env` ke port `8025` di container. Batasi akses host ke `127.0.0.1`.
- Pada app, isi **Smtp__Host** dengan `smtp` dan **Smtp__Port** dengan `1025`.
- Jalankan smtp dan terapkan perubahan pada app.

**Berhasil jika:** halaman Mailpit bisa dibuka. Dengan port contoh, alamatnya `http://localhost:8025`.

## 5. Coba aplikasi lewat Swagger

Buka `/swagger`. Pilih endpoint, klik **Try it out**, lalu **Execute**.

- Jalankan POST `/visits` untuk menambah satu kunjungan.
- Jalankan GET `/visits` untuk melihat jumlah kunjungan.
- Jalankan POST `/send-test-email`, lalu buka Mailpit untuk melihat email yang masuk.

**Berhasil jika:** jumlah kunjungan bertambah dan email percobaan terlihat di Mailpit. Email ini ditampung lokal, bukan dikirim ke email sungguhan.

## 6. Periksa data dan akhiri latihan

- Catat jumlah kunjungan.
- Hentikan dan hapus container latihan **tanpa menghapus volume**.
- Jalankan db lagi, tunggu siap, lalu jalankan app dan smtp.
- Periksa apakah jumlah kunjungan masih sama.
- Setelah selesai, hentikan semua service latihan.

**Berhasil jika:** data kunjungan tetap ada setelah container dibuat ulang.

## Checklist selesai

- [ ] Compose memakai nilai dari `.env`.
- [ ] Ketiga service berjalan: app, db, dan smtp.
- [ ] Swagger bisa dibuka dan koneksi database berhasil.
- [ ] Kunjungan bisa ditambah dan datanya tetap tersimpan.
- [ ] Email percobaan masuk ke Mailpit.

Jika ada error, periksa log service terkait dan spasi pada YAML. Gunakan materi [[DockerCompose/03. Main Commands|perintah Compose]] jika lupa perintah yang diperlukan.
