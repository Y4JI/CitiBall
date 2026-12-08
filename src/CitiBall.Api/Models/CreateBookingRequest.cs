namespace CitiBall.Api.Models;

/// <summary>Body of POST /api/bookings.</summary>
public class CreateBookingRequest
{
    public string? Date { get; set; }
    public int Court { get; set; }
    public int Slot { get; set; }
    public int Hours { get; set; }
    public string? Owner { get; set; }
    public bool IsOpenGame { get; set; }
    public string? Level { get; set; }
    public string? Method { get; set; }
    public string? CardLast4 { get; set; }
}
