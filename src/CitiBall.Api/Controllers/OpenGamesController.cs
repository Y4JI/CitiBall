using CitiBall.Api.Models;
using CitiBall.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace CitiBall.Api.Controllers;

[Route("api/open-games")]
public class OpenGamesController : ControllerBase
{
    private readonly BookingService _service;

    public OpenGamesController(BookingService service)
    {
        _service = service;
    }

    // GET /api/open-games?level=Beginner
    [HttpGet]
    public async Task<ActionResult<List<Booking>>> Get(string? level) =>
        await _service.GetOpenGamesAsync(level);
}
