using System.Text.RegularExpressions;
using CitiBall.Api.Data;
using CitiBall.Api.Models;

namespace CitiBall.Api.Services;

/// <summary>All the booking rules: validation, joining, leaving, cancelling.</summary>
public class BookingService
{
    public const int MaxPlayers = 4;
    public static readonly string[] Levels = { "Beginner", "Intermediate", "Advanced", "All levels" };
    public static readonly string[] Methods = { "card", "gcash", "maya", "desk" };

    private static readonly Random Rng = new();
    private const string ReceiptChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

    private readonly IBookingRepository _repo;
    private readonly PricingService _pricing;
    private readonly ClubClock _clock;

    public BookingService(IBookingRepository repo, PricingService pricing, ClubClock clock)
    {
        _repo = repo;
        _pricing = pricing;
        _clock = clock;
    }

    // ---------- Reading ----------

    /// <summary>Bookings, optionally filtered by one date or a from/to range.</summary>
    public async Task<List<Booking>> GetBookingsAsync(string? date, string? from, string? to)
    {
        var all = await _repo.GetAllAsync();
        IEnumerable<Booking> result = all;

        // Dates are "YYYY-MM-DD" so plain string comparison sorts correctly
        if (!string.IsNullOrWhiteSpace(date))
        {
            ParseDate(date);
            result = result.Where(b => b.Date == date);
        }
        if (!string.IsNullOrWhiteSpace(from))
        {
            ParseDate(from);
            result = result.Where(b => string.CompareOrdinal(b.Date, from) >= 0);
        }
        if (!string.IsNullOrWhiteSpace(to))
        {
            ParseDate(to);
            result = result.Where(b => string.CompareOrdinal(b.Date, to) <= 0);
        }
        return Sort(result);
    }

    /// <summary>Upcoming open games. "All levels" games match every level.</summary>
    public async Task<List<Booking>> GetOpenGamesAsync(string? level)
    {
        var now = _clock.Now;
        var all = await _repo.GetAllAsync();
        var games = all.Where(b => b.IsOpenGame && StartOf(b) > now);

        bool filter = !string.IsNullOrWhiteSpace(level) && level != "All levels";
        if (filter)
            games = games.Where(b => b.Level == level || b.Level == "All levels");

        return Sort(games);
    }

    /// <summary>Bookings the player owns or joined.</summary>
    public async Task<List<Booking>> GetPlayerGamesAsync(string name)
    {
        var all = await _repo.GetAllAsync();
        return Sort(all.Where(b => b.Players.Any(p => SameName(p, name)) || SameName(b.Owner, name)));
    }

    public QuoteResponse Quote(QuoteRequest? request)
    {
        if (request == null) throw BookingException.BadRequest("Request body is required.");
        ValidateSlotAndHours(request.Slot, request.Hours);
        return _pricing.Quote(request.Slot, request.Hours);
    }

    // ---------- Creating ----------

    public async Task<Booking> CreateAsync(CreateBookingRequest? req)
    {
        if (req == null) throw BookingException.BadRequest("Request body is required.");

        var date = ParseDate(req.Date);
        if (req.Court < 1 || req.Court > 4)
            throw BookingException.BadRequest("Court must be between 1 and 4.");
        ValidateSlotAndHours(req.Slot, req.Hours);

        var owner = (req.Owner ?? "").Trim();
        if (owner.Length == 0) throw BookingException.BadRequest("Owner name is required.");
        if (owner.Length > 40) throw BookingException.BadRequest("Owner name is too long.");

        var method = (req.Method ?? "").Trim().ToLowerInvariant();
        if (!Methods.Contains(method))
            throw BookingException.BadRequest("Payment method must be card, gcash, maya or desk.");

        string? cardLast4 = null;
        if (method == "card")
        {
            cardLast4 = (req.CardLast4 ?? "").Trim();
            if (!Regex.IsMatch(cardLast4, @"^\d{4}$"))
                throw BookingException.BadRequest("Card last 4 digits must be exactly 4 numbers.");
        }

        // Private bookings are always "All levels"; open games need a real level
        string level = "All levels";
        if (req.IsOpenGame)
        {
            level = Levels.FirstOrDefault(l => l == req.Level)
                ?? throw BookingException.BadRequest("Level must be Beginner, Intermediate, Advanced or All levels.");
        }

        if (ClubClock.SlotStart(date, req.Slot) <= _clock.Now)
            throw BookingException.BadRequest("That time slot is in the past.");

        var booking = new Booking
        {
            Id = "b_" + RandomText(8).ToLowerInvariant(),
            Date = date.ToString("yyyy-MM-dd"),
            Court = req.Court,
            Slot = req.Slot,
            Hours = req.Hours,
            Owner = owner,
            IsOpenGame = req.IsOpenGame,
            Level = level,
            Players = new List<string> { owner },
            Method = method,
            Total = _pricing.Quote(req.Slot, req.Hours).Total,
            Paid = method != "desk",
            Receipt = "CB-" + RandomText(6),
            CardLast4 = cardLast4,
            CreatedAt = _clock.UtcNow
        };

        // The repository checks for overlaps and saves in one atomic step
        bool saved = await _repo.CreateIfFreeAsync(booking);
        if (!saved)
            throw BookingException.Conflict("That court is already booked for part of this time.");
        return booking;
    }

    // ---------- Join / leave / cancel ----------

    public async Task<Booking> JoinAsync(string id, PlayerRequest? req)
    {
        var player = RequirePlayer(req);

        // The repository runs this inside a transaction, so two people
        // joining at once cannot push the game over 4 players.
        return await _repo.MutateAsync(id, booking =>
        {
            if (!booking.IsOpenGame)
                throw BookingException.BadRequest("This is a private booking, not an open game.");
            if (StartOf(booking) <= _clock.Now)
                throw BookingException.BadRequest("This game has already started.");
            if (booking.Players.Any(p => SameName(p, player)))
                throw BookingException.Conflict("You already joined this game.");
            if (booking.Players.Count >= MaxPlayers)
                throw BookingException.Conflict("This game is full.");
            booking.Players.Add(player);
        }) ?? throw BookingException.NotFound("Booking not found.");
    }

    public async Task<Booking> LeaveAsync(string id, PlayerRequest? req)
    {
        var player = RequirePlayer(req);

        return await _repo.MutateAsync(id, booking =>
        {
            if (SameName(booking.Owner, player))
                throw BookingException.BadRequest("The owner cannot leave. Cancel the booking instead.");
            int index = booking.Players.FindIndex(p => SameName(p, player));
            if (index < 0)
                throw BookingException.BadRequest("You are not in this game.");
            booking.Players.RemoveAt(index);
        }) ?? throw BookingException.NotFound("Booking not found.");
    }

    public async Task<CancelResult> CancelAsync(string id, string? player)
    {
        var booking = await _repo.GetByIdAsync(id)
            ?? throw BookingException.NotFound("Booking not found.");

        if (string.IsNullOrWhiteSpace(player) || !SameName(booking.Owner, player))
            throw BookingException.Forbidden("Only the owner can cancel this booking.");

        var hoursUntilStart = (StartOf(booking) - _clock.Now).TotalHours;
        CancelResult result;

        if (!booking.Paid)
            result = new CancelResult(true, false, 0, "Booking cancelled. Nothing was paid, so there is nothing to refund.");
        else if (hoursUntilStart >= 24)
            result = new CancelResult(true, true, booking.Total, $"Booking cancelled. You get a full refund of ₱{booking.Total}.");
        else
            result = new CancelResult(true, false, 0, "Booking cancelled. It starts in less than 24 hours, so it is not refundable.");

        await _repo.DeleteAsync(id);
        return result;
    }

    public Task DeleteAllAsync() => _repo.DeleteAllAsync();

    // ---------- Helpers ----------

    private DateTime StartOf(Booking b) => ClubClock.SlotStart(ParseDate(b.Date), b.Slot);

    private static List<Booking> Sort(IEnumerable<Booking> bookings) =>
        bookings.OrderBy(b => b.Date, StringComparer.Ordinal).ThenBy(b => b.Slot).ThenBy(b => b.Court).ToList();

    private static bool SameName(string a, string b) =>
        string.Equals(a.Trim(), b.Trim(), StringComparison.OrdinalIgnoreCase);

    private static string RequirePlayer(PlayerRequest? req)
    {
        var player = (req?.Player ?? "").Trim();
        if (player.Length == 0) throw BookingException.BadRequest("Player name is required.");
        if (player.Length > 40) throw BookingException.BadRequest("Player name is too long.");
        return player;
    }

    private static DateOnly ParseDate(string? text)
    {
        if (!DateOnly.TryParseExact(text, "yyyy-MM-dd", out var date))
            throw BookingException.BadRequest("Date must look like YYYY-MM-DD.");
        return date;
    }

    private static void ValidateSlotAndHours(int slot, int hours)
    {
        if (slot < 7 || slot > 20)
            throw BookingException.BadRequest("Slot must be between 7 and 20.");
        if (hours < 1 || hours > 3)
            throw BookingException.BadRequest("Hours must be between 1 and 3.");
        if (slot + hours > 21)
            throw BookingException.BadRequest("The booking must end by 21:00.");
    }

    private static string RandomText(int length)
    {
        var chars = new char[length];
        lock (Rng)
        {
            for (int i = 0; i < length; i++) chars[i] = ReceiptChars[Rng.Next(ReceiptChars.Length)];
        }
        return new string(chars);
    }
}
