namespace CitiBall.Api.Services;

/// <summary>
/// Knows what time it is at the club (Asia/Manila, UTC+8).
/// Tests can pass their own "UTC now" function to freeze time.
/// </summary>
public class ClubClock
{
    private readonly Func<DateTime> _utcNow;
    private readonly TimeZoneInfo _zone;

    public ClubClock(Func<DateTime>? utcNow = null)
    {
        _utcNow = utcNow ?? (() => DateTime.UtcNow);
        _zone = FindManilaZone();
    }

    /// <summary>Current UTC time.</summary>
    public DateTime UtcNow => DateTime.SpecifyKind(_utcNow(), DateTimeKind.Utc);

    /// <summary>Current local time in Manila (Kind is Unspecified).</summary>
    public DateTime Now => TimeZoneInfo.ConvertTimeFromUtc(UtcNow, _zone);

    public DateOnly Today => DateOnly.FromDateTime(Now);

    /// <summary>The start time of a slot, as Manila local time.</summary>
    public static DateTime SlotStart(DateOnly date, int slot) =>
        date.ToDateTime(new TimeOnly(slot, 0));

    private static TimeZoneInfo FindManilaZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Asia/Manila");
        }
        catch (TimeZoneNotFoundException)
        {
            // Older Windows machines only know the Windows name (same UTC+8 offset)
            return TimeZoneInfo.FindSystemTimeZoneById("Singapore Standard Time");
        }
    }
}
