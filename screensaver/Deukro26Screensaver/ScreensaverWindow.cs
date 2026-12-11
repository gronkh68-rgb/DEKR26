using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

namespace Deukro26Screensaver;

internal static class ScreensaverWindow
{
    const int WM_USER_DATA_TICK = 0x0400 + 1; // vom Datenlader gepostet

    static IntPtr _hwnd;
    static bool _isPreview;
    static WndProcDelegate? _wndProcDelegate; // Delegate am Leben halten (GC!)
    static int _ignoreFirstMove = 6; // erste Move-Events nach Fensteraufbau ignorieren

    public static int Run(IntPtr previewParent)
    {
        _isPreview = previewParent != IntPtr.Zero;
        var hInstance = Native.GetModuleHandle(null);

        _wndProcDelegate = WndProc;
        var wc = new WNDCLASSEX
        {
            cbSize = (uint)Marshal.SizeOf<WNDCLASSEX>(),
            style = 0,
            lpfnWndProc = _wndProcDelegate,
            hInstance = hInstance,
            lpszClassName = "Deukro26ScreensaverWnd",
            hCursor = IntPtr.Zero,
            hbrBackground = IntPtr.Zero,
            lpszMenuName = string.Empty,
        };
        Native.RegisterClassEx(ref wc);

        int x = 0, y = 0, w, hgt;
        uint style;
        if (_isPreview)
        {
            Native.GetClientRect(previewParent, out var r);
            w = Math.Max(1, r.Right - r.Left);
            hgt = Math.Max(1, r.Bottom - r.Top);
            style = Native.WS_CHILD | Native.WS_VISIBLE;
        }
        else
        {
            w = Native.GetSystemMetrics(Native.SM_CXSCREEN);
            hgt = Native.GetSystemMetrics(Native.SM_CYSCREEN);
            style = Native.WS_POPUP | Native.WS_VISIBLE;
        }

        _hwnd = Native.CreateWindowEx(
            _isPreview ? 0 : Native.WS_EX_TOPMOST,
            "Deukro26ScreensaverWnd", "DEUKRO26",
            style, x, y, w, hgt,
            _isPreview ? previewParent : IntPtr.Zero,
            IntPtr.Zero, hInstance, IntPtr.Zero);

        Native.ShowWindow(_hwnd, Native.SW_SHOW);
        Native.UpdateWindow(_hwnd);
        Native.SetTimer(_hwnd, new IntPtr(1), 1000, IntPtr.Zero); // Repaint-Takt
        Native.SetTimer(_hwnd, new IntPtr(2), 15000, IntPtr.Zero); // Daten-Poll-Takt

        DataService.Start(_hwnd);

        while (Native.GetMessage(out var msg, IntPtr.Zero, 0, 0))
        {
            Native.TranslateMessage(ref msg);
            Native.DispatchMessage(ref msg);
        }
        return 0;
    }

    static IntPtr WndProc(IntPtr hwnd, uint msg, IntPtr wParam, IntPtr lParam)
    {
        switch (msg)
        {
            case Native.WM_PAINT:
                Paint(hwnd);
                Native.ValidateRect(hwnd, IntPtr.Zero);
                return IntPtr.Zero;

            case Native.WM_ERASEBKGND:
                return new IntPtr(1); // selbst löschen, kein Flackern

            case Native.WM_TIMER:
                if (wParam == new IntPtr(2)) DataService.PollOnce();
                Native.InvalidateRect(hwnd, IntPtr.Zero, false);
                return IntPtr.Zero;

            case WM_USER_DATA_TICK:
                Native.InvalidateRect(hwnd, IntPtr.Zero, false);
                return IntPtr.Zero;

            case Native.WM_MOUSEMOVE:
                if (!_isPreview)
                {
                    if (_ignoreFirstMove > 0) { _ignoreFirstMove--; break; }
                    Native.PostQuitMessage(0);
                }
                break;

            case Native.WM_LBUTTONDOWN:
            case Native.WM_RBUTTONDOWN:
            case Native.WM_KEYDOWN:
                if (!_isPreview) Native.PostQuitMessage(0);
                break;

            case Native.WM_DESTROY:
                Native.PostQuitMessage(0);
                return IntPtr.Zero;
        }
        return Native.DefWindowProc(hwnd, msg, wParam, lParam);
    }

    static void Paint(IntPtr hwnd)
    {
        var hdc = Native.GetDC(hwnd);
        Native.GetClientRect(hwnd, out var r);
        int w = r.Right - r.Left, h = r.Bottom - r.Top;
        if (w <= 0 || h <= 0) { Native.ReleaseDC(hwnd, hdc); return; }

        using var bmp = new Bitmap(w, h);
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
            Renderer.Draw(g, w, h, DataService.Snapshot);
        }

        using var screenG = Graphics.FromHdc(hdc);
        screenG.DrawImageUnscaled(bmp, 0, 0);
        Native.ReleaseDC(hwnd, hdc);
    }
}
