using CitiBall.Api.Models;

namespace CitiBall.Api.Data;

/// <summary>Keeps bookings in memory (lost when the app stops). Used when Firebase is not set up.</summary>
public class InMemoryBookingRepository : IBookingRepository
{
    private readonly Dictionary<string, Booking> _bookings = new();
    private readonly object _lock = new(); // requests run on many threads

    public Task<List<Booking>> GetAllAsync()
    {
        lock (_lock) return Task.FromResult(_bookings.Values.Select(Clone).ToList());
    }

    public Task<Booking?> GetByIdAsync(string id)
    {
        lock (_lock)
            return Task.FromResult(_bookings.TryGetValue(id, out var b) ? Clone(b) : null);
    }

    public Task<List<Booking>> GetByDateAsync(string date)
    {
        lock (_lock)
            return Task.FromResult(_bookings.Values.Where(b => b.Date == date).Select(Clone).ToList());
    }

    public Task<bool> CreateIfFreeAsync(Booking booking)
    {
        lock (_lock)
        {
            if (_bookings.Values.Any(existing => BookingOverlap.Overlaps(existing, booking)))
                return Task.FromResult(false);
            _bookings[booking.Id] = Clone(booking);
            return Task.FromResult(true);
        }
    }

    public Task<Booking?> MutateAsync(string id, Action<Booking> mutation)
    {
        lock (_lock)
        {
            if (!_bookings.TryGetValue(id, out var stored)) return Task.FromResult<Booking?>(null);
            var copy = Clone(stored);
            mutation(copy); // if this throws, the stored booking is untouched
            _bookings[id] = copy;
            return Task.FromResult<Booking?>(Clone(copy));
        }
    }

    public Task DeleteAsync(string id)
    {
        lock (_lock) _bookings.Remove(id);
        return Task.CompletedTask;
    }

    public Task DeleteAllAsync()
    {
        lock (_lock) _bookings.Clear();
        return Task.CompletedTask;
    }

    // Copies so callers cannot change stored data by accident
    private static Booking Clone(Booking b) => new()
    {
        Id = b.Id, Date = b.Date, Court = b.Court, Slot = b.Slot, Hours = b.Hours,
        Owner = b.Owner, IsOpenGame = b.IsOpenGame, Level = b.Level,
        Players = new List<string>(b.Players), Method = b.Method, Total = b.Total,
        Paid = b.Paid, Receipt = b.Receipt, CardLast4 = b.CardLast4, CreatedAt = b.CreatedAt
    };
}
