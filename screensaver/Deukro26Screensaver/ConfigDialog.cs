using System.Runtime.InteropServices;

namespace Deukro26Screensaver;

internal static class ConfigDialog
{
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int MessageBox(IntPtr hwnd, string text, string caption, uint type);

    public static void Show()
    {
        // TODO: echter Eingabedialog für den einmaligen Gerätecode (ersetzt Platzhalter).
        MessageBox(IntPtr.Zero,
            "DEUKRO26 Bildschirmschoner\n\nKonfiguration folgt (Gerätecode-Eingabe).",
            "DEUKRO26", 0);
    }
}
