// Windows per-user URL handler. Any site can invoke the scheme, so validate
// the destination here independently of the web app. Never use a shell.
using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;

internal static class MapLauncher
{
    const string Prefix = "soyo-naver://open/?url=";

    internal static string Destination(string link)
    {
        if (link.Length > 16000 || !link.StartsWith(Prefix, StringComparison.Ordinal)) return null;
        string target = Uri.UnescapeDataString(link.Substring(Prefix.Length));
        Uri uri;
        if (!Regex.IsMatch(target, @"\Ahttps://(?:(?:[a-z0-9-]+\.)*(?:map|place)\.naver\.com|naver\.me)/") ||
            Regex.IsMatch(target, "[\\s\\p{Cc}\"\\\\]") ||
            !Uri.TryCreate(target, UriKind.Absolute, out uri)) return null;
        return uri.AbsoluteUri;
    }

    static int Main(string[] args)
    {
        if (args.Length != 1) return 1;
        string url = Destination(args[0]);
        if (url == null) return 1;
        string browser = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                                      @"Citro Labs\ego lite\Application\ego.exe");
        if (!File.Exists(browser)) return 2;
        try {
            Process.Start(new ProcessStartInfo(browser, "\"" + url + "\"") { UseShellExecute = false });
            return 0;
        } catch (System.ComponentModel.Win32Exception) { return 3; }
    }
}
