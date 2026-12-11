namespace Deukro26Screensaver;

internal sealed class DataSnapshot
{
    public bool Ready;
    public int OffenCount;
    public int HeuteCount;
}

internal static class DataService
{
    public static DataSnapshot Snapshot { get; private set; } = new();

    public static void Start(IntPtr hwnd)
    {
        // TODO: AuthService.EnsureClaimed() + erster PollOnce() asynchron anstoßen.
    }

    public static void PollOnce()
    {
        // TODO: REST-Abfrage der Firebase RTDB (tasks/...) und Snapshot aktualisieren.
    }
}
