// Skull Clock - echter Windows-Bildschirmschoner (.scr), klein.
// Startet die Seite index.html im Vollbild-Kiosk (Edge/Chrome) und beendet sich bei Eingabe.
// Windows-Argumente: /s = starten, /c = Einstellungen, /p = Vorschau.
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace SkullClock
{
    internal static class Program
    {
        [StructLayout(LayoutKind.Sequential)]
        private struct LASTINPUTINFO
        {
            public uint cbSize;
            public uint dwTime;
        }

        [DllImport("user32.dll")]
        private static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

        private static uint IdleMs()
        {
            LASTINPUTINFO info = new LASTINPUTINFO();
            info.cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO));
            GetLastInputInfo(ref info);
            return unchecked((uint)Environment.TickCount - info.dwTime);
        }

        private static string FindBrowser()
        {
            string pf86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)");
            string pf = Environment.GetEnvironmentVariable("ProgramFiles");
            string local = Environment.GetEnvironmentVariable("LocalAppData");
            string[] candidates =
            {
                Path.Combine(pf86 ?? "", @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf ?? "", @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf ?? "", @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86 ?? "", @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(local ?? "", @"Google\Chrome\Application\chrome.exe")
            };
            foreach (string c in candidates)
            {
                if (File.Exists(c))
                {
                    return c;
                }
            }
            return null;
        }

        private static void KillTree(int pid)
        {
            ProcessStartInfo k = new ProcessStartInfo("taskkill.exe", "/PID " + pid + " /T /F");
            k.CreateNoWindow = true;
            k.UseShellExecute = false;
            using (Process t = Process.Start(k))
            {
                t.WaitForExit();
            }
        }

        private static int RunSaver()
        {
            string page = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), @"SkullClock\index.html");
            string browser = FindBrowser();
            if (browser == null || !File.Exists(page))
            {
                return 1;
            }

            string url = new Uri(page).AbsoluteUri + "?saver=1";
            string profile = Path.Combine(Path.GetTempPath(), "skullclock-" + Guid.NewGuid().ToString("N"));

            ProcessStartInfo psi = new ProcessStartInfo(browser);
            psi.UseShellExecute = false;
            psi.Arguments = "--kiosk \"" + url + "\" --user-data-dir=\"" + profile + "\""
                + " --edge-kiosk-type=fullscreen --no-first-run --no-default-browser-check";

            using (Process p = Process.Start(psi))
            {
                // Schonfrist: Eingabe, die den Start ausgeloest hat, nicht mitzaehlen
                Thread.Sleep(2500);
                uint last = IdleMs();
                while (!p.HasExited)
                {
                    Thread.Sleep(100);
                    uint now = IdleMs();
                    if (now < last)
                    {
                        break; // Leerlaufzaehler zurueckgesetzt = Eingabe
                    }
                    last = now;
                }
                if (!p.HasExited)
                {
                    KillTree(p.Id);
                }
            }

            Thread.Sleep(500);
            try
            {
                Directory.Delete(profile, true);
            }
            catch (Exception)
            {
                // Profilordner ggf. noch gesperrt - unkritisch
            }
            return 0;
        }

        private static int Main(string[] args)
        {
            string mode = args.Length > 0 ? args[0].Trim().ToLowerInvariant() : "/s";
            if (mode.StartsWith("/p") || mode.StartsWith("-p"))
            {
                return 0; // Mini-Vorschau im Windows-Dialog: nichts anzeigen
            }
            if (mode.StartsWith("/c") || mode.StartsWith("-c"))
            {
                MessageBox.Show("Skull Clock hat keine Einstellungen.", "Skull Clock");
                return 0;
            }
            return RunSaver();
        }
    }
}
