namespace CitiBall.Api.Services;

/// <summary>
/// An expected error (bad input, not found, conflict...).
/// The middleware in Program.cs turns it into { "error": message } with the StatusCode.
/// </summary>
public class BookingException : Exception
{
    public int StatusCode { get; }

    public BookingException(int statusCode, string message) : base(message)
    {
        StatusCode = statusCode;
    }

    public static BookingException BadRequest(string message) => new(400, message);
    public static BookingException Forbidden(string message) => new(403, message);
    public static BookingException NotFound(string message) => new(404, message);
    public static BookingException Conflict(string message) => new(409, message);
}
