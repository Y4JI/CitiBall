using Google.Cloud.Firestore;

namespace CitiBall.Api.Models;

/// <summary>
/// One court booking. This class is both the JSON shape sent to the frontend
/// and the document shape stored in Firestore (the attributes below).
/// </summary>
[FirestoreData]
public class Booking
{
    /// <summary>Document id in Firestore, e.g. "b_abc123".</summary>
    [FirestoreDocumentId]
    public string Id { get; set; } = "";

    /// <summary>Date as text "YYYY-MM-DD" (easy to query in Firestore).</summary>
    [FirestoreProperty("date")]
    public string Date { get; set; } = "";

    [FirestoreProperty("court")]
    public int Court { get; set; }

    /// <summary>Start hour, 7 to 20.</summary>
    [FirestoreProperty("slot")]
    public int Slot { get; set; }

    [FirestoreProperty("hours")]
    public int Hours { get; set; }

    [FirestoreProperty("owner")]
    public string Owner { get; set; } = "";

    [FirestoreProperty("isOpenGame")]
    public bool IsOpenGame { get; set; }

    [FirestoreProperty("level")]
    public string Level { get; set; } = "All levels";

    /// <summary>Everybody in the game. The owner is always first.</summary>
    [FirestoreProperty("players")]
    public List<string> Players { get; set; } = new();

    [FirestoreProperty("method")]
    public string Method { get; set; } = "";

    [FirestoreProperty("total")]
    public int Total { get; set; }

    [FirestoreProperty("paid")]
    public bool Paid { get; set; }

    [FirestoreProperty("receipt")]
    public string Receipt { get; set; } = "";

    [FirestoreProperty("cardLast4")]
    public string? CardLast4 { get; set; }

    /// <summary>UTC time the booking was made (Firestore needs UTC).</summary>
    [FirestoreProperty("createdAt")]
    public DateTime CreatedAt { get; set; }
}
