using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows.Automation;

// Isolated GitHub-hosted runner only. Bind to a single process by executable path,
// then require its standard Open dialog and named, enabled controls.
internal static class Picker
{
    static readonly TreeScope Children = TreeScope.Children;
    static readonly TreeScope Descendants = TreeScope.Descendants;

    static AutomationElement FindDialog(Process app, string title)
    {
        var match = new AndCondition(
            new PropertyCondition(AutomationElement.ProcessIdProperty, app.Id),
            new PropertyCondition(AutomationElement.ClassNameProperty, "#32770"),
            new PropertyCondition(AutomationElement.NameProperty, title));
        var main = AutomationElement.FromHandle(app.MainWindowHandle);
        return main.FindFirst(Descendants, match) ??
               AutomationElement.RootElement.FindFirst(Children, match);
    }

    [MTAThread]
    static int Main(string[] args)
    {
        try
        {
            if (Environment.GetEnvironmentVariable("GITHUB_ACTIONS") != "true" ||
                Environment.GetEnvironmentVariable("PILOT_HOST_TYPE") != "github-hosted")
                throw new InvalidOperationException("Hosted CI only.");
            string path = Path.GetFullPath(args[0]);
            string fixture = Path.GetFullPath(args[1]);
            string mode = args.Length == 3 ? args[2] : "open";
            bool saving = mode == "save-package";
            bool package = saving || mode == "open-package" || mode == "hold-package";
            if (package) {
                string required = Path.Combine(Environment.GetEnvironmentVariable("RUNNER_TEMP"), "case360-disposable-save-case", "case360-save.sbls");
                if (!string.Equals(fixture, required, StringComparison.OrdinalIgnoreCase) || File.Exists(fixture) == saving)
                    throw new IOException("Unexpected package path or existence.");
            } else if (!File.Exists(fixture) || (Path.GetFileName(fixture) != "case-large-legacy.json" && Path.GetFileName(fixture) != "disc-large-legacy.json")) {
                throw new IOException("Unexpected fixture.");
            }
            if(mode == "hold-package") {
                using(var hold = new FileStream(fixture, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                    Console.WriteLine("READY"); Console.Out.Flush(); Console.ReadLine();
                }
                return 0;
            }
            string title = saving ? "Save As" : "Open";
            string action = saving ? "Save" : "Open";
            var app = Process.GetProcessesByName(Path.GetFileNameWithoutExtension(path))
                .Single(p => string.Equals(p.MainModule.FileName, path, StringComparison.OrdinalIgnoreCase));
            if (app.MainWindowHandle == IntPtr.Zero) throw new InvalidOperationException("App has no native window.");
            if (args.Length == 3 && args[2] == "identify")
            {
                Console.WriteLine("Verified standalone process {0}, HWND {1}", app.Id, app.MainWindowHandle);
                return 0;
            }
            AutomationElement dialog = null;
            var deadline = Stopwatch.StartNew();
            while (deadline.Elapsed < TimeSpan.FromSeconds(18) && dialog == null)
            {
                dialog = FindDialog(app, title);
                if (dialog == null) Thread.Sleep(200);
            }
            if (dialog == null) throw new InvalidOperationException("Expected Open dialog missing for the exact app.");
            var edits = dialog.FindAll(Descendants, new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit))
                              .Cast<AutomationElement>().ToList();
            var fileNames = edits.Where(e => e.Current.IsEnabled && !e.Current.IsOffscreen &&
                e.Current.Name.TrimEnd(':').Equals("File name", StringComparison.OrdinalIgnoreCase)).ToList();
            var open = dialog.FindFirst(Descendants, new AndCondition(
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button),
                new PropertyCondition(AutomationElement.NameProperty, action),
                new PropertyCondition(AutomationElement.AutomationIdProperty, "1")));
            Console.WriteLine("Open dialog under PID {0}. Edit controls: {1}. Named file fields: {2}. Default Open: {3}.",
                app.Id, string.Join(", ", edits.Select(e => e.Current.Name + "/" + e.Current.AutomationId)),
                fileNames.Count, open != null);
            if (fileNames.Count != 1 || open == null || !open.Current.IsEnabled || open.Current.IsOffscreen)
                throw new InvalidOperationException("Visible controls did not uniquely match the expected file picker.");
            var field = (ValuePattern)fileNames.Single().GetCurrentPattern(ValuePattern.Pattern);
            var submit = (InvokePattern)open.GetCurrentPattern(InvokePattern.Pattern);
            if (field.Current.IsReadOnly) throw new InvalidOperationException("File field is read-only.");
            field.SetValue(fixture);
            if (field.Current.Value != fixture) throw new InvalidOperationException("File name readback did not match.");
            Console.WriteLine("Verified disposable path. Invoking the observed dialog button once.");
            submit.Invoke();
            return 0;
        }
        catch (Exception error) { Console.Error.WriteLine(error.Message); return 1; }
    }
}
