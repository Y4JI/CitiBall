namespace CitiBall.Api.Models;

/// <summary>Body of join / leave: { "player": "Name" }.</summary>
public class PlayerRequest
{
    public string? Player { get; set; }
}
