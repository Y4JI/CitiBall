namespace CitiBall.Api.Models;

/// <summary>Result of cancelling a booking.</summary>
public record CancelResult(bool Cancelled, bool Refund, int Amount, string Message);
