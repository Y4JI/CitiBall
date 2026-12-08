using CitiBall.Api.Models;
using CitiBall.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace CitiBall.Api.Controllers;

[Route("api/bookings")]
public class BookingsController : ControllerBase
{
    private readonly BookingService _service;

    public BookingsController(BookingService service)
    {
        _service = service;
    }

    // GET /api/bookings?date=...  or  ?from=...&to=...
    [HttpGet]
    public async Task<ActionResult<List<Booking>>> Get(string? date, string? from, string? to) =>
        await _service.GetBookingsAsync(date, from, to);

    // POST /api/bookings/quote
    [HttpPost("quote")]
    public ActionResult<QuoteResponse> Quote([FromBody] QuoteRequest? request) =>
        _service.Quote(request);

    // POST /api/bookings
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateBookingRequest? request)
    {
        var booking = await _service.CreateAsync(request);
        return StatusCode(201, booking);
    }

    // POST /api/bookings/{id}/join
    [HttpPost("{id}/join")]
    public async Task<ActionResult<Booking>> Join(string id, [FromBody] PlayerRequest? request) =>
        await _service.JoinAsync(id, request);

    // POST /api/bookings/{id}/leave
    [HttpPost("{id}/leave")]
    public async Task<ActionResult<Booking>> Leave(string id, [FromBody] PlayerRequest? request) =>
        await _service.LeaveAsync(id, request);

    // DELETE /api/bookings/{id}?player=NAME
    [HttpDelete("{id}")]
    public async Task<ActionResult<CancelResult>> Cancel(string id, string? player) =>
        await _service.CancelAsync(id, player);
}
