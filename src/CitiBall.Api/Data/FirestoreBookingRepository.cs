using CitiBall.Api.Models;
using Google.Cloud.Firestore;

namespace CitiBall.Api.Data;

/// <summary>Stores bookings in the Firestore collection "bookings".</summary>
public class FirestoreBookingRepository : IBookingRepository
{
    private readonly FirestoreDb _db;
    private CollectionReference Bookings => _db.Collection("bookings");

    public FirestoreBookingRepository(FirestoreDb db)
    {
        _db = db;
    }

    public async Task<List<Booking>> GetAllAsync()
    {
        var snapshot = await Bookings.GetSnapshotAsync();
        return snapshot.Documents.Select(d => d.ConvertTo<Booking>()).ToList();
    }

    public async Task<Booking?> GetByIdAsync(string id)
    {
        var snapshot = await Bookings.Document(id).GetSnapshotAsync();
        return snapshot.Exists ? snapshot.ConvertTo<Booking>() : null;
    }

    public async Task<List<Booking>> GetByDateAsync(string date)
    {
        var snapshot = await Bookings.WhereEqualTo("date", date).GetSnapshotAsync();
        return snapshot.Documents.Select(d => d.ConvertTo<Booking>()).ToList();
    }

    public async Task<bool> CreateIfFreeAsync(Booking booking)
    {
        // A transaction makes "check for overlap, then insert" one atomic step.
        // Firestore may re-run this function if another write interferes.
        return await _db.RunTransactionAsync(async transaction =>
        {
            var query = Bookings
                .WhereEqualTo("date", booking.Date)
                .WhereEqualTo("court", booking.Court);
            var snapshot = await transaction.GetSnapshotAsync(query);

            foreach (var doc in snapshot.Documents)
            {
                if (BookingOverlap.Overlaps(doc.ConvertTo<Booking>(), booking))
                    return false;
            }

            transaction.Create(Bookings.Document(booking.Id), booking);
            return true;
        });
    }

    public async Task<Booking?> MutateAsync(string id, Action<Booking> mutation)
    {
        var docRef = Bookings.Document(id);
        return await _db.RunTransactionAsync<Booking?>(async transaction =>
        {
            var snapshot = await transaction.GetSnapshotAsync(docRef);
            if (!snapshot.Exists) return null;

            var booking = snapshot.ConvertTo<Booking>();
            mutation(booking); // may throw, which cancels the transaction
            transaction.Set(docRef, booking);
            return booking;
        });
    }

    public async Task DeleteAsync(string id)
    {
        await Bookings.Document(id).DeleteAsync();
    }

    public async Task DeleteAllAsync()
    {
        var snapshot = await Bookings.GetSnapshotAsync();
        // Delete in batches (Firestore allows up to 500 writes per batch)
        foreach (var chunk in snapshot.Documents.Chunk(400))
        {
            var batch = _db.StartBatch();
            foreach (var doc in chunk) batch.Delete(doc.Reference);
            await batch.CommitAsync();
        }
    }
}
