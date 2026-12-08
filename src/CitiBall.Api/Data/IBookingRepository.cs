using CitiBall.Api.Models;

namespace CitiBall.Api.Data;

/// <summary>Where bookings are stored. Two versions: in memory, and Firestore.</summary>
public interface IBookingRepository
{
    Task<List<Booking>> GetAllAsync();
    Task<Booking?> GetByIdAsync(string id);
    Task<List<Booking>> GetByDateAsync(string date);

    /// <summary>
    /// Saves the booking only if no other booking on the same date and court
    /// overlaps its hours. The check and the save happen atomically.
    /// Returns false when there is a conflict.
    /// </summary>
    Task<bool> CreateIfFreeAsync(Booking booking);

    /// <summary>
    /// Loads a booking, runs the mutation on it and saves it, all atomically.
    /// The mutation may throw (for example when the game is full) and then nothing is saved.
    /// Returns null if the booking does not exist.
    /// </summary>
    Task<Booking?> MutateAsync(string id, Action<Booking> mutation);

    Task DeleteAsync(string id);
    Task DeleteAllAsync();
}
