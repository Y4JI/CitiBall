using System.Text.Json;
using CitiBall.Api.Data;
using CitiBall.Api.Services;
using Google.Cloud.Firestore;

var builder = WebApplication.CreateBuilder(args);

// Render (and other hosts) tell us the port with the PORT environment variable.
// Locally we fall back to launchSettings.json (http://localhost:5080).
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrEmpty(port))
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Controllers with camelCase JSON (the default, written out to be clear)
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase);

// Services
builder.Services.AddSingleton(new ClubClock());
builder.Services.AddSingleton<PricingService>();
builder.Services.AddSingleton<BookingService>();
builder.Services.AddSingleton<DemoSeeder>();

// Pick where bookings are stored: Firestore if a key is configured, otherwise memory
builder.Services.AddSingleton<IBookingRepository>(sp => CreateRepository(builder));

var app = builder.Build();

// Turn errors into { "error": "message" } JSON
app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (BookingException ex)
    {
        context.Response.StatusCode = ex.StatusCode;
        await context.Response.WriteAsJsonAsync(new { error = ex.Message });
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Unhandled error");
        context.Response.StatusCode = 500;
        await context.Response.WriteAsJsonAsync(new { error = "Something went wrong on the server." });
    }
});

// Serve the frontend from wwwroot (index.html by default)
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapControllers();

app.Run();

// ---------------------------------------------------------------------------

static IBookingRepository CreateRepository(WebApplicationBuilder builder)
{
    var logger = LoggerFactory.Create(l => l.AddConsole()).CreateLogger("Startup");
    var keyPath = FindKeyPath(builder);

    if (keyPath != null)
    {
        // Project id from config, otherwise read "project_id" from the key file
        var projectId = builder.Configuration["Firebase:ProjectId"];
        if (string.IsNullOrWhiteSpace(projectId))
        {
            using var json = JsonDocument.Parse(File.ReadAllText(keyPath));
            projectId = json.RootElement.TryGetProperty("project_id", out var p) ? p.GetString() : null;
        }

        if (!string.IsNullOrWhiteSpace(projectId))
        {
            var db = new FirestoreDbBuilder { ProjectId = projectId, CredentialsPath = keyPath }.Build();
            logger.LogInformation("Using Firestore storage (project {ProjectId}).", projectId);
            return new FirestoreBookingRepository(db);
        }
    }

    logger.LogWarning("Firebase key not found, using in-memory storage. Data will be lost when the app stops.");
    return new InMemoryBookingRepository();
}

/// <summary>Returns the path of the Firebase key file if one exists, otherwise null.</summary>
static string? FindKeyPath(WebApplicationBuilder builder)
{
    var configured = builder.Configuration["Firebase:KeyPath"] ?? "../../secrets/firebase-key.json";
    // Relative paths are relative to the project folder (content root)
    var fullPath = Path.GetFullPath(configured, builder.Environment.ContentRootPath);
    if (File.Exists(fullPath)) return fullPath;

    var fromEnv = Environment.GetEnvironmentVariable("GOOGLE_APPLICATION_CREDENTIALS");
    if (!string.IsNullOrEmpty(fromEnv) && File.Exists(fromEnv)) return fromEnv;

    return null;
}
