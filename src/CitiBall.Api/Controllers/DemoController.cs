using CitiBall.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace CitiBall.Api.Controllers;

[Route("api/demo")]
public class DemoController : ControllerBase
{
    private readonly DemoSeeder _seeder;
    private readonly BookingService _service;

    public DemoController(DemoSeeder seeder, BookingService service)
    {
        _seeder = seeder;
        _service = service;
    }

    // POST /api/demo/seed
    [HttpPost("seed")]
    public async Task<IActionResult> Seed()
    {
        int added = await _seeder.SeedAsync();
        return Ok(new { added });
    }

    // DELETE /api/demo  (removes every booking)
    [HttpDelete]
    public async Task<IActionResult> Reset()
    {
        await _service.DeleteAllAsync();
        return NoContent();
    }
}
