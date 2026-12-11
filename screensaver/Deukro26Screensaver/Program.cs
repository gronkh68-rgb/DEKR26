namespace Deukro26Screensaver;

static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        var mode = args.Length > 0 ? args[0].Trim().ToLowerInvariant() : "/s";

        if (mode.StartsWith("/c"))
        {
            ConfigDialog.Show();
            return 0;
        }

        if (mode.StartsWith("/p"))
        {
            // /p <HWND> : Vorschau-Thumbnail in den Anzeigeeinstellungen
            IntPtr previewParent = IntPtr.Zero;
            if (args.Length > 1 && long.TryParse(args[1].TrimStart('/'), out var h))
                previewParent = new IntPtr(h);
            return ScreensaverWindow.Run(previewParent);
        }

        // "/s" oder keine Argumente -> Vollbild
        return ScreensaverWindow.Run(IntPtr.Zero);
    }
}
