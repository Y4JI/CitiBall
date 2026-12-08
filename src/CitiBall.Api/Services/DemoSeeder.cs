using CitiBall.Api.Models;

namespace CitiBall.Api.Services;

/// <summary>Adds sample bookings so the app looks alive during a demo.</summary>
public class DemoSeeder
{
    // dayBase: "week" = offset from this week's Monday, "today" = offset from today
    private record Sample(string DayBase, int Offset, int Court, int Slot, int Hours,
        string Owner, bool Open, string Level, string Method, string[] Joined);

    private static readonly Sample[] Samples =
    {
        new("week", 0, 1, 8,  1, "Maya",  true,  "Beginner",     "gcash", new[] { "Jon" }),
        new("week", 1, 2, 17, 2, "Jon",   true,  "Intermediate", "card",  new[] { "Priya", "Leo" }),
        new("week", 2, 3, 9,  2, "Priya", false, "All levels",   "maya",  Array.Empty<string>()),
        new("week", 3, 1, 18, 1, "Leo",   true,  "Advanced",     "desk",  new[] { "Sam", "Maya", "Jon" }),
        new("week", 4, 4, 16, 3, "Sam",   true,  "All levels",   "gcash", new[] { "Leo" }),
        new("week", 5, 2, 10, 2, "Maya",  true,  "Intermediate", "card",  new[] { "Priya" }),
        new("today", 1, 3, 19, 2, "Jon",  true,  "Beginner",     "maya",  new[] { "Sam" }),
        new("today", 2, 1, 7,  1, "Priya", false, "All levels",  "desk",  Array.Empty<string>()),
        new("today", 3, 4, 17, 2, "Leo",  true,  "Advanced",     "card",  new[] { "Jon", "Sam" }),
        new("today", 4, 2, 14, 3, "Sam",  true,  "All levels",   "gcash", Array.Empty<string>()),
    };

    private readonly BookingService _bookings;
    private readonly ClubClock _clock;

    public DemoSeeder(BookingService bookings, ClubClock clock)
    {
        _bookings = bookings;
        _clock = clock;
    }

    /// <summary>Returns how many bookings were added (past slots and overlaps are skipped).</summary>
    public async Task<int> SeedAsync()
    {
        var today = _clock.Today;
        // DayOfWeek: Sunday = 0, so shift to make Monday the start of the week
        var monday = today.AddDays(-(((int)today.DayOfWeek + 6) % 7));
        int added = 0;

        foreach (var s in Samples)
        {
            var date = (s.DayBase == "week" ? monday : today).AddDays(s.Offset);
            try
            {
                var booking = await _bookings.CreateAsync(new CreateBookingRequest
                {
                    Date = date.ToString("yyyy-MM-dd"),
                    Court = s.Court,
                    Slot = s.Slot,
                    Hours = s.Hours,
                    Owner = s.Owner,
                    IsOpenGame = s.Open,
                    Level = s.Level,
                    Method = s.Method,
                    CardLast4 = s.Method == "card" ? "4242" : null
                });
                foreach (var name in s.Joined)
                    await _bookings.JoinAsync(booking.Id, new PlayerRequest { Player = name });
                added++;
            }
            catch (BookingException)
            {
                // Past slot or already booked: just skip this sample
            }
        }
        return added;
    }
}
