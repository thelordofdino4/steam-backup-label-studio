using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

internal static class WindowProbe
{
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint command);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr hwnd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    static void Require(bool test, string why) { if (!test) throw new InvalidOperationException(why); }

    static AutomationElement MenuItem(AutomationElement main, int pid, string name) {
        var cond = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.MenuItem);
        var roots = new List<AutomationElement> {main};
        var popupCondition = new AndCondition(new PropertyCondition(AutomationElement.ProcessIdProperty, pid),
            new PropertyCondition(AutomationElement.ClassNameProperty, "#32768"));
        roots.AddRange(AutomationElement.RootElement.FindAll(TreeScope.Children, popupCondition).Cast<AutomationElement>());
        var offered = roots.SelectMany(r => r.FindAll(TreeScope.Descendants, cond).Cast<AutomationElement>())
            .Where(e => e.Current.IsEnabled && !e.Current.IsOffscreen).ToList();
        var found = offered.Where(e => e.Current.Name.Replace("&", "").Split('\t')[0].Trim() == name)
            .GroupBy(e => string.Join(".",e.GetRuntimeId())).Select(g => g.First()).ToArray();
        Require(found.Length==1, "Expected one enabled "+name+". Visible menu items: "+string.Join(", ",offered.Select(e=>e.Current.Name)));
        return found[0];
    }

    [MTAThread] static int Main(string[] args)
    {
        try
        {
            Require(Environment.GetEnvironmentVariable("GITHUB_ACTIONS") == "true" &&
                Environment.GetEnvironmentVariable("PILOT_HOST_TYPE") == "github-hosted", "Hosted runner required");
            var path = Path.GetFullPath(args[0]);
            var app = Process.GetProcessesByName(Path.GetFileNameWithoutExtension(path))
                .Single(p => string.Equals(p.MainModule.FileName, path, StringComparison.OrdinalIgnoreCase));
            IntPtr hwnd = args[1] == "identify" ? app.MainWindowHandle : new IntPtr(long.Parse(args[2]));
            uint pid;
            GetWindowThreadProcessId(hwnd, out pid);
            Require(hwnd != IntPtr.Zero && pid == app.Id, "The original app window is required");
            var main = AutomationElement.FromHandle(hwnd);
            var foreground = GetForegroundWindow();
            GetWindowThreadProcessId(foreground, out pid);
            var focused = AutomationElement.FromHandle(foreground);
            var mode = args[1];
            int count = 0;
            if (mode != "identify")
            {
                var sameDialog = new AndCondition(new PropertyCondition(AutomationElement.ProcessIdProperty, app.Id),
                    new PropertyCondition(AutomationElement.ClassNameProperty, "#32770"));
                count = AutomationElement.RootElement.FindAll(TreeScope.Children, sameDialog)
                    .Cast<AutomationElement>().Concat(main.FindAll(TreeScope.Children, sameDialog).Cast<AutomationElement>())
                    .Where(e => !e.Current.IsOffscreen).Select(e => e.Current.NativeWindowHandle).Distinct().Count();
            }
            var owner = GetWindow(foreground, 4);
            var modal = foreground != hwnd && pid == app.Id && focused.Current.ClassName == "#32770";
            var state = ((WindowPattern)main.GetCurrentPattern(WindowPattern.Pattern)).Current.WindowInteractionState;
            var title = modal ? focused.Current.Name : null;
            string fileName = null;
            if (modal && title == "Save As") {
                var fields = focused.FindAll(TreeScope.Descendants, new PropertyCondition(
                    AutomationElement.ControlTypeProperty, ControlType.Edit)).Cast<AutomationElement>()
                    .Where(e => e.Current.IsEnabled && !e.Current.IsOffscreen && e.Current.Name.TrimEnd(':') == "File name").ToArray();
                if (fields.Length == 1) fileName = ((ValuePattern)fields[0].GetCurrentPattern(ValuePattern.Pattern)).Current.Value;
            }
            var focus = AutomationElement.FocusedElement;
            bool focusWithinDialog = false;
            if (modal && focus != null && focus.Current.ProcessId == app.Id) {
                var node = focus;
                for (var level = 0; level < 35 && node != null; level++) {
                    if (node.Current.NativeWindowHandle == foreground.ToInt32()) { focusWithinDialog = true; break; }
                    node = TreeWalker.RawViewWalker.GetParent(node);
                }
            }
            var focusName = focusWithinDialog ? focus.Current.Name : null;
            bool mainEnabled = IsWindowEnabled(hwnd);
            if (mode == "file-menu") {
                Require(foreground == hwnd && count == 0 && mainEnabled && main.Current.IsEnabled, "Native File menu unavailable");
                var item = MenuItem(main,app.Id,"File"); object pattern;
                if(item.TryGetCurrentPattern(ExpandCollapsePattern.Pattern,out pattern))
                    ((ExpandCollapsePattern)pattern).Expand();
                else ((InvokePattern)item.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
            } else if(mode == "file-close" || mode == "file-quit") {
                Require(pid == app.Id && mainEnabled && count == 0, "Expected active app menu");
                var item = MenuItem(main,app.Id,mode == "file-close" ? "Close Window" : "Quit Steam Backup Label Studio");
                ((InvokePattern)item.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
            } else if (mode == "window-close")
            {
                Require(foreground == hwnd && count == 0 && IsWindowEnabled(hwnd) && main.Current.IsEnabled &&
                        state != WindowInteractionState.BlockedByModalWindow, "Native window is unavailable for Close");
                ((WindowPattern)main.GetCurrentPattern(WindowPattern.Pattern)).Close();
            }
            else if (mode == "cancel-dialog")
            {
                Require(modal && focused.Current.Name == args[3] && focused.Current.IsEnabled,
                        "The expected owned foreground dialog is required");
                var buttons = focused.FindAll(TreeScope.Descendants, new AndCondition(
                    new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button),
                    new PropertyCondition(AutomationElement.NameProperty, "Cancel"))).Cast<AutomationElement>()
                    .Where(e => e.Current.IsEnabled && !e.Current.IsOffscreen).ToArray();
                Require(buttons.Length == 1, "Unique visible Cancel required");
                ((InvokePattern)buttons[0].GetCurrentPattern(InvokePattern.Pattern)).Invoke();
            }
            else Require(mode == "identify" || mode == "observe", "Unknown operation");
            Console.WriteLine(new JavaScriptSerializer().Serialize(new {
                pid = app.Id, main = hwnd.ToInt64().ToString(), mainEnabled = mainEnabled,
                windowState = state.ToString(), foregroundIsMain = foreground == hwnd, modal,
                dialog = title, fileName = fileName, dialogHex = modal ? foreground.ToInt64().ToString("x") : null,
                ownerIsMain = owner == hwnd, focusWithinDialog = focusWithinDialog, focusName = focusName, visibleDialogCount = count, operation = mode
            }));
            return 0;
        }
        catch (Exception e) { Console.Error.WriteLine(e.Message); return 1; }
    }
}
