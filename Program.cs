using Microsoft.Data.SqlClient;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new() { Title = "Latihan Docker Compose API", Version = "v1" });
});

var app = builder.Build();

// Swagger selalu aktif agar mudah dicoba pada aplikasi latihan lokal.
app.UseSwagger();
app.UseSwaggerUI();

var password = app.Configuration["SqlServer_Password"];
var connection = new SqlConnectionStringBuilder
{
    DataSource = app.Configuration["SqlServer_Server"] ?? "sqlserver,1433",
    InitialCatalog = "DockerLab",
    UserID = "sa",
    Password = password ?? "",
    Encrypt = true,
    TrustServerCertificate = true, // Hanya untuk sertifikat lokal pada latihan.
    ConnectTimeout = 5
};

// Penyederhanaan untuk lab: aplikasi menyiapkan schema memakai akun sa.
// Produksi perlu migrasi terpisah dan akun aplikasi dengan izin terbatas.
if (!string.IsNullOrWhiteSpace(password))
{
    for (var attempt = 1; ; attempt++)
    {
        try
        {
            var masterConnection = new SqlConnectionStringBuilder(connection.ConnectionString)
            {
                InitialCatalog = "master"
            };
            await using (var master = new SqlConnection(masterConnection.ConnectionString))
            {
                await master.OpenAsync();
                await using var createDb = master.CreateCommand();
                createDb.CommandText = "IF DB_ID(N'DockerLab') IS NULL CREATE DATABASE [DockerLab];";
                await createDb.ExecuteNonQueryAsync();
            }

            await using var db = new SqlConnection(connection.ConnectionString);
            await db.OpenAsync();
            await using var createTable = db.CreateCommand();
            createTable.CommandText = """
                IF OBJECT_ID(N'dbo.Visits', N'U') IS NULL
                CREATE TABLE dbo.Visits (
                    Id int IDENTITY(1,1) PRIMARY KEY,
                    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
                );
                """;
            await createTable.ExecuteNonQueryAsync();
            break;
        }
        catch (SqlException) when (attempt < 12)
        {
            app.Logger.LogWarning("SQL Server belum siap; percobaan {Attempt}/12", attempt);
            await Task.Delay(TimeSpan.FromSeconds(5));
        }
    }
}

app.MapGet("/", () => Results.Ok(new
{
    message = app.Configuration["App_Message"] ?? "Halo dari ASP.NET Core!",
    version = app.Configuration["APP_VERSION"] ?? "dev"
}));

// Liveness: proses HTTP hidup, tanpa menguji database.
app.MapGet("/health", () => Results.Ok(new { status = "alive" }));

// Helper tidak membagikan detail koneksi/exception ke respons HTTP.
async Task<IResult> WithDatabase(Func<SqlConnection, Task<IResult>> action)
{
    if (string.IsNullOrWhiteSpace(password))
        return Results.Problem("Konfigurasi SQL Server belum diisi.", statusCode: 503);

    try
    {
        await using var db = new SqlConnection(connection.ConnectionString);
        await db.OpenAsync();
        return await action(db);
    }
    catch (SqlException)
    {
        app.Logger.LogWarning("Operasi SQL Server gagal; periksa service database.");
        return Results.Problem("Database belum tersedia.", statusCode: 503);
    }
}

app.MapGet("/ready", () => WithDatabase(async db =>
{
    await using var command = db.CreateCommand();
    command.CommandText = "SELECT 1;";
    await command.ExecuteScalarAsync();
    return Results.Ok(new { status = "ready" });
}));

app.MapGet("/visits", () => WithDatabase(async db =>
{
    await using var command = db.CreateCommand();
    command.CommandText = "SELECT COUNT(*) FROM dbo.Visits;";
    var count = (int)(await command.ExecuteScalarAsync())!;
    return Results.Ok(new { visits = count });
}));

app.MapPost("/visits", () => WithDatabase(async db =>
{
    await using var command = db.CreateCommand();
    command.CommandText = "INSERT INTO dbo.Visits OUTPUT INSERTED.Id DEFAULT VALUES;";
    var id = (int)(await command.ExecuteScalarAsync())!;
    return Results.Ok(new { id });
}));

// Mailpit menampung email percobaan agar bisa dibaca melalui browser.
app.MapPost("/send-test-email", async () =>
{
    var host = app.Configuration["Smtp_Host"];
    if (string.IsNullOrWhiteSpace(host))
        return Results.Problem("Service SMTP belum dihubungkan.", statusCode: 503);

    using var client = new System.Net.Mail.SmtpClient(host,
        app.Configuration.GetValue<int>("Smtp_Port", 1025));
    using var email = new System.Net.Mail.MailMessage(
        "belajar@example.test", "murid@example.test",
        "Tes email Docker Compose", "Halo! App berhasil terhubung ke SMTP.");
    try
    {
        await client.SendMailAsync(email);
        return Results.Ok(new { message = "Email percobaan sudah masuk ke Mailpit." });
    }
    catch (System.Net.Mail.SmtpException)
    {
        return Results.Problem("SMTP belum tersedia. Periksa service smtp.", statusCode: 503);
    }
});

app.Run();
