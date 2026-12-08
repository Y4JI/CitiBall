using CitiBall.Api.Models;
using CitiBall.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace CitiBall.Api.Controllers;

[Route("api/players")]
public class PlayersController : ControllerBase
{
    private readonly BookingService _service;

    public PlayersController(BookingService service)
    {
        _service = service;
    }

    // GET /api/players/{name}/games
    [HttpGet("{name}/games")]
    public async Task<ActionResult<List<Booking>>> Games(string name) =>
        await _service.GetPlayerGamesAsync(name);
}
