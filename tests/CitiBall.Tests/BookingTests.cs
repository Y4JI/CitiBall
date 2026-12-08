using CitiBall.Api.Data;
using CitiBall.Api.Models;
using CitiBall.Api.Services;
using Xunit;

namespace CitiBall.Tests;

public class BookingTests
{
    // "Now" is frozen at 2026-12-08 10:00 Manila time (= 02:00 UTC)
    private static readonly DateTime FrozenUtc = new(2026, 12, 8, 2, 0, 0, DateTimeKind.Utc);

    private static (BookingService service, InMemoryBookingRepository repo) Setup()
    {
        var repo = new InMemoryBookingRepository();
        var clock = new ClubClock(() => FrozenUtc);
        return (new BookingService(repo, new PricingService(), clock), repo);
    }

    private static CreateBookingRequest Request(string date = "2026-12-12", int court = 1, int slot = 10,
        int hours = 1, string owner = "Maya", bool open = true, string method = "gcash") => new()
    {
        Date = date, Court = court, Slot = slot, Hours = hours, Owner = owner,
        IsOpenGame = open, Level = "Beginner", Method = method
    };

    // ----- Pricing -----

    [Fact]
    public void Pricing_OffPeak()
    {
        var q = new PricingService().Quote(9, 2);
        Assert.Equal(600, q.Total);
        Assert.Equal("2 × ₱300 off-peak", q.Breakdown);
    }

    [Fact]
    public void Pricing_Peak()
    {
        var q = new PricingService().Quote(17, 2);
        Assert.Equal(800, q.Total);
        Assert.Equal("2 × ₱400 peak", q.Breakdown);
    }

    [Fact]
    public void Pricing_Mixed()
    {
        var q = new PricingService().Quote(16, 2);
        Assert.Equal(700, q.Total);
        Assert.Equal("1 × ₱300 off-peak + 1 × ₱400 peak", q.Breakdown);
    }

    // ----- Overlap -----

    [Fact]
    public async Task Overlapping_booking_on_same_court_is_rejected()
    {
        var (service, _) = Setup();
        await service.CreateAsync(Request(slot: 10, hours: 2)); // 10-12

        var ex = await Assert.ThrowsAsync<BookingException>(() => service.CreateAsync(Request(slot: 11, hours: 1)));
        Assert.Equal(409, ex.StatusCode);
    }

    [Fact]
    public async Task Back_to_back_and_other_court_bookings_are_allowed()
    {
        var (service, _) = Setup();
        await service.CreateAsync(Request(slot: 10, hours: 2));
        await service.CreateAsync(Request(slot: 12, hours: 1));             // starts when the first ends
        await service.CreateAsync(Request(slot: 10, hours: 2, court: 2));   // different court
    }

    [Fact]
    public async Task Past_slot_is_rejected()
    {
        var (service, _) = Setup();
        var ex = await Assert.ThrowsAsync<BookingException>(() => service.CreateAsync(Request(date: "2026-12-08", slot: 9)));
        Assert.Equal(400, ex.StatusCode);
    }

    // ----- Join / leave -----

    [Fact]
    public async Task Join_is_capped_at_four_players()
    {
        var (service, _) = Setup();
        var b = await service.CreateAsync(Request());
        foreach (var name in new[] { "Jon", "Priya", "Leo" })
            await service.JoinAsync(b.Id, new PlayerRequest { Player = name });

        var ex = await Assert.ThrowsAsync<BookingException>(() => service.JoinAsync(b.Id, new PlayerRequest { Player = "Sam" }));
        Assert.Equal(409, ex.StatusCode);
    }

    [Fact]
    public async Task Joining_twice_is_rejected()
    {
        var (service, _) = Setup();
        var b = await service.CreateAsync(Request());
        var ex = await Assert.ThrowsAsync<BookingException>(() => service.JoinAsync(b.Id, new PlayerRequest { Player = "maya" }));
        Assert.Equal(409, ex.StatusCode);
    }

    [Fact]
    public async Task Owner_cannot_leave()
    {
        var (service, _) = Setup();
        var b = await service.CreateAsync(Request());
        var ex = await Assert.ThrowsAsync<BookingException>(() => service.LeaveAsync(b.Id, new PlayerRequest { Player = "Maya" }));
        Assert.Equal(400, ex.StatusCode);
    }

    [Fact]
    public async Task Player_can_leave()
    {
        var (service, _) = Setup();
        var b = await service.CreateAsync(Request());
        await service.JoinAsync(b.Id, new PlayerRequest { Player = "Jon" });
        var updated = await service.LeaveAsync(b.Id, new PlayerRequest { Player = "Jon" });
        Assert.Equal(new[] { "Maya" }, updated.Players);
    }

    // ----- Cancel -----

    [Fact]
    public async Task Cancel_more_than_24h_before_is_refunded()
    {
        var (service, repo) = Setup();
        var b = await service.CreateAsync(Request(date: "2026-12-10", slot: 10)); // ~48h away
        var result = await service.CancelAsync(b.Id, "Maya");
        Assert.True(result.Refund);
        Assert.Equal(300, result.Amount);
        Assert.Null(await repo.GetByIdAsync(b.Id));
    }

    [Fact]
    public async Task Cancel_less_than_24h_before_is_not_refunded()
    {
        var (service, _) = Setup();
        var b = await service.CreateAsync(Request(date: "2026-12-08", slot: 15)); // 5h away
        var result = await service.CancelAsync(b.Id, "Maya");
        Assert.True(result.Cancelled);
        Assert.False(result.Refund);
        Assert.Equal(0, result.Amount);
    }

    [Fact]
    public async Task Desk_booking_can_be_cancelled_anytime_with_nothing_to_refund()
    {
        var (service, _) = Setup();
        var b = await service.CreateAsync(Request(date: "2026-12-08", slot: 15, method: "desk"));
        var result = await service.CancelAsync(b.Id, "Maya");
        Assert.True(result.Cancelled);
        Assert.False(result.Refund);
    }

    [Fact]
    public async Task Only_owner_can_cancel()
    {
        var (service, _) = Setup();
        var b = await service.CreateAsync(Request());
        var ex = await Assert.ThrowsAsync<BookingException>(() => service.CancelAsync(b.Id, "Jon"));
        Assert.Equal(403, ex.StatusCode);
    }
}
