namespace CitiBall.Api.Models;

/// <summary>Body of POST /api/bookings/quote.</summary>
public class QuoteRequest
{
    public int Slot { get; set; }
    public int Hours { get; set; }
}
