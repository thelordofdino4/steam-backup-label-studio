using System;
using System.Diagnostics;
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
            if(args[1] == "menu-hit") {
                GetWindowThreadProcessId(GetForegroundWindow(), out pid);
                Require(pid==app.Id && IsWindowEnabled(hwnd), "The original native menu owner must be active");
                var hit=AutomationElement.FromPoint(new System.Windows.Point(int.Parse(args[3]),int.Parse(args[4])));
                while(hit!=null && hit.Current.ControlType!=ControlType.MenuItem) hit=TreeWalker.ControlViewWalker.GetParent(hit);
                if(hit==null) { Console.WriteLine("{\"name\":\"\",\"pid\":0,\"runtime\":\"\"}"); return 0; }
                Console.WriteLine(new JavaScriptSerializer().Serialize(new {name=hit.Current.Name,pid=hit.Current.ProcessId,
                    runtime=string.Join(".",hit.GetRuntimeId())}));
                return 0;
            }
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
            if (mode == "window-close")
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
