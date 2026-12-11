using System.Drawing;

namespace Deukro26Screensaver;

internal static class Renderer
{
    static readonly Color Bg = ColorTranslator.FromHtml("#05060b");
    static readonly Color Yellow = ColorTranslator.FromHtml("#fcee09");
    static readonly Color Cyan = ColorTranslator.FromHtml("#00f0ff");
    static readonly Color Green = ColorTranslator.FromHtml("#2dffb3");
    static readonly Color GridLine = Color.FromArgb(28, 0, 240, 255);

    public static void Draw(Graphics g, int w, int h, DataSnapshot data)
    {
        g.Clear(Bg);
        DrawGrid(g, w, h);

        using var titleFont = new Font("Share Tech Mono", Math.Max(10, h / 24f), FontStyle.Bold);
        using var subFont = new Font("Share Tech Mono", Math.Max(8, h / 40f));
        using var yellowBrush = new SolidBrush(Yellow);
        using var cyanBrush = new SolidBrush(Cyan);
        using var greenBrush = new SolidBrush(Green);

        g.DrawString("DEUKRO26 · BEIPACK-ABHOLUNG", titleFont, yellowBrush, 40, 30);
        g.DrawString(DateTime.Now.ToString("dddd, dd.MM.yyyy  HH:mm:ss"), subFont, cyanBrush, 40, 30 + titleFont.Height + 6);

        if (!data.Ready)
        {
            g.DrawString("Verbinde mit DEUKRO26 ...", subFont, cyanBrush, 40, h / 2f);
            return;
        }

        float y0 = 30 + titleFont.Height + 6 + subFont.Height + 30;
        g.DrawString($"Offene KR: {data.OffenCount}", subFont, greenBrush, 40, y0);
        g.DrawString($"Heute geändert: {data.HeuteCount}", subFont, greenBrush, 40, y0 + subFont.Height + 10);
    }

    static void DrawGrid(Graphics g, int w, int h)
    {
        using var pen = new Pen(GridLine, 1);
        for (int x = 0; x < w; x += 40) g.DrawLine(pen, x, 0, x, h);
        for (int y = 0; y < h; y += 40) g.DrawLine(pen, 0, y, w, y);
    }
}
