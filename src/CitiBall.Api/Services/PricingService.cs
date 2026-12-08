using CitiBall.Api.Models;

namespace CitiBall.Api.Services;

/// <summary>Works out prices: off-peak before 17:00, peak from 17:00, per hour.</summary>
public class PricingService
{
    public const int OffPeakRate = 300;
    public const int PeakRate = 400;
    public const int PeakStartsAt = 17;

    public QuoteResponse Quote(int slot, int hours)
    {
        // Count how many of the booked hours fall in each price band
        int offPeak = 0, peak = 0;
        for (int hour = slot; hour < slot + hours; hour++)
        {
            if (hour < PeakStartsAt) offPeak++;
            else peak++;
        }

        var parts = new List<string>();
        if (offPeak > 0) parts.Add($"{offPeak} × ₱{OffPeakRate} off-peak");
        if (peak > 0) parts.Add($"{peak} × ₱{PeakRate} peak");

        int total = offPeak * OffPeakRate + peak * PeakRate;
        return new QuoteResponse(total, string.Join(" + ", parts));
    }
}
