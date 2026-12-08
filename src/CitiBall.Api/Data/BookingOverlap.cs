using CitiBall.Api.Models;

namespace CitiBall.Api.Data;

/// <summary>Overlap check shared by both repositories.</summary>
public static class BookingOverlap
{
    /// <summary>
    /// True if both bookings are on the same date and court and share at least one hour.
    /// A booking covers the hours [Slot, Slot + Hours).
    /// </summary>
    public static bool Overlaps(Booking a, Booking b) =>
        a.Date == b.Date
        && a.Court == b.Court
        && a.Slot < b.Slot + b.Hours
        && b.Slot < a.Slot + a.Hours;
}
