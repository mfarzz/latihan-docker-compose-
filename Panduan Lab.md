# Lab ASP.NET Core + SQL Server

Panduan lengkap: [[DockerCompose/08. Compose]]. Materi utama: [[README]].

## Isi folder latihan

Semua file berikut berada langsung di folder ini:

- `DockerLab.csproj` dan `Program.cs`: source aplikasi ASP.NET Core.
- `Dockerfile` dan `.dockerignore`: konfigurasi build dengan context `.`.
- `.env.example` dan `.gitignore`: template konfigurasi dan pengecualian file lokal.
- `compose.yaml`: contoh lengkap ASP.NET Core + SQL Server, sekaligus solusi latihan.
- `compose.latihan.yaml`: file awal yang kamu lengkapi pada [[DockerCompose/Latihan Docker Compose|lembar latihan]].
- `compose.debug.yaml`: tambahan port SQL Server untuk bonus.

Perintah `docker compose` tanpa `-f` memakai contoh lengkap. Untuk tugas bertahap, gunakan `docker compose -f compose.latihan.yaml ...`. Keduanya memakai project `docker-lab`, port awal `8080`, dan volume yang sama; jalankan satu konfigurasi pada satu waktu.

## Jalankan contoh lengkap

Jalankan dari folder ini dengan PowerShell dan Docker Desktop mode Linux containers. SQL Server memerlukan x86-64 dan sedikitnya 2 GB RAM tersendiri; sediakan memori tambahan untuk stack. SQL Server Developer dipakai untuk pengembangan/belajar, bukan produksi. File Compose menyatakan `ACCEPT_EULA=Y`; baca [panduan dan ketentuan image Microsoft](https://learn.microsoft.com/sql/linux/quickstart-install-connect-docker) sebelum menjalankan.

```powershell
Copy-Item .env.example .env         # Hanya jika .env belum ada
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
docker compose logs --tail 50 app
```

Tunggu log aplikasi menunjukkan HTTP siap. Lalu:

```powershell
Invoke-RestMethod http://localhost:8080/
Invoke-RestMethod http://localhost:8080/health
Invoke-RestMethod http://localhost:8080/ready
Invoke-RestMethod -Method Post http://localhost:8080/visits
Invoke-RestMethod http://localhost:8080/visits
```

GET `/visits` membaca jumlah baris; POST menambahkan baris. Database `DockerLab` dan tabel `dbo.Visits` dibuat kode aplikasi saat startup. `/health` memeriksa liveness HTTP, `/ready` menguji query database. Jika dijalankan tanpa password SQL, halaman utama dan health tetap bisa dipakai, endpoint database mengembalikan `503`.

Untuk cek SQL langsung:

```powershell
docker compose exec sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -d DockerLab -Q "SELECT COUNT(*) AS Visits FROM dbo.Visits;"
```

Masukkan password `.env` saat diminta. Port database tidak dipublikasikan ke host. Jika membutuhkan SSMS, lihat bab [[DockerCompose/04. Networking]].

```powershell
docker compose down                # Data volume tetap ada
docker compose up -d               # Pakai data kembali
# docker compose down -v           # Hanya jika ingin MENGHAPUS seluruh data lab
```

Password template khusus lokal. Akun `sa`, inisialisasi schema dari aplikasi, dan kepercayaan sertifikat lokal menyederhanakan lab. Produksi membutuhkan akun terbatas, migrasi, secret management, sertifikat tervalidasi, dan backup.
