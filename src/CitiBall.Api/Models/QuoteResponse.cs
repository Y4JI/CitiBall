namespace CitiBall.Api.Models;

/// <summary>Price and a readable breakdown, e.g. "2 × ₱400 peak".</summary>
public record QuoteResponse(int Total, string Breakdown);
