using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class JbsWindow {
    [DllImport("user32.dll")]
    static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();

    static void EnableDpiAwareness() {
        try {
            if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware();
        } catch {
            try { SetProcessDPIAware(); } catch { }
        }
    }

    [STAThread]
    static void Main(string[] args) {
        EnableDpiAwareness();
        if (args.Length < 1 || string.IsNullOrWhiteSpace(args[0])) return;

        string url = args[0];
        string dataDir = args.Length >= 2 && !string.IsNullOrWhiteSpace(args[1])
            ? args[1]
            : Path.Combine(Path.GetTempPath(), "JbsWorkshopWebView");
        string sizeArg = args.Length >= 3 ? args[2] : "1440,900";
        string iconPath = args.Length >= 4 ? args[3] : "";

        try {
            string ver = CoreWebView2Environment.GetAvailableBrowserVersionString();
            if (string.IsNullOrEmpty(ver)) { Environment.Exit(42); return; }
        } catch {
            Environment.Exit(42);
            return;
        }

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        int reqW = 1440, reqH = 900;
        var sp = sizeArg.Split(',');
        if (sp.Length == 2) {
            int pw, ph;
            if (int.TryParse(sp[0].Trim(), out pw) && pw >= 360) reqW = pw;
            if (int.TryParse(sp[1].Trim(), out ph) && ph >= 420) reqH = ph;
        }

        Rectangle wa = Screen.PrimaryScreen.WorkingArea;
        int w = Math.Min(reqW, Math.Max(360, wa.Width - 24));
        int h = Math.Min(reqH, Math.Max(420, wa.Height - 24));

        var form = new Form {
            Text = "剧本杀工坊",
            Width = w,
            Height = h,
            MinimumSize = new Size(360, 480),
            StartPosition = FormStartPosition.CenterScreen,
            BackColor = Color.White
        };

        try {
            if (!string.IsNullOrEmpty(iconPath) && File.Exists(iconPath)) {
                form.Icon = new Icon(iconPath);
            } else {
                form.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
        } catch { }

        var webView = new WebView2 {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.White
        };
        form.Controls.Add(webView);

        bool isFs = false;
        FormBorderStyle prevStyle = form.FormBorderStyle;
        FormWindowState prevState = form.WindowState;
        Rectangle prevBounds = form.Bounds;

        Action<bool> setFullScreen = on => {
            if (on == isFs) return;
            isFs = on;
            if (on) {
                prevStyle = form.FormBorderStyle;
                prevState = form.WindowState;
                prevBounds = form.Bounds;
                form.FormBorderStyle = FormBorderStyle.None;
                form.WindowState = FormWindowState.Maximized;
            } else {
                form.FormBorderStyle = prevStyle;
                form.WindowState = prevState;
                if (prevState == FormWindowState.Normal) form.Bounds = prevBounds;
            }
        };

        form.Load += async (s, e) => {
            try {
                Directory.CreateDirectory(dataDir);
                var opts = new CoreWebView2EnvironmentOptions {
                    AdditionalBrowserArguments =
                        "--autoplay-policy=no-user-gesture-required " +
                        "--disable-features=msEdgeMouseGestureSupported,msEdgeMouseGestureDefaultEnabled," +
                        "msNurturingMouseGesture,msEdgeCircleToCopilotInMouseGesture,msEdgeScribbleToCopilotInMouseGesture," +
                        "msEdgeSuperDragDropSupported,msEdgeSuperDragDropSupportedChina," +
                        "msEdgeSuperDragDefaultEnabled,msEdgeSuperDragDefaultEnabledChina,msEdgeComposeInlineMiniMenu"
                };
                var env = await CoreWebView2Environment.CreateAsync(null, dataDir, opts);
                await webView.EnsureCoreWebView2Async(env);

                var cv = webView.CoreWebView2;
                var st = cv.Settings;
                st.AreDefaultContextMenusEnabled = false;
                st.AreBrowserAcceleratorKeysEnabled = false;
                st.AreDevToolsEnabled = false;
                st.IsStatusBarEnabled = false;
                st.IsSwipeNavigationEnabled = false;
                st.IsZoomControlEnabled = false;
                st.IsGeneralAutofillEnabled = false;
                st.IsPasswordAutosaveEnabled = false;

                await cv.AddScriptToExecuteOnDocumentCreatedAsync(
                    "addEventListener('keydown',function(e){" +
                    "if(e.key==='F5'){e.preventDefault();location.reload();}" +
                    "else if(e.key==='F11'){e.preventDefault();document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(function(){});}" +
                    "});"
                );

                cv.DocumentTitleChanged += (s2, e2) => {
                    if (!string.IsNullOrWhiteSpace(cv.DocumentTitle)) form.Text = cv.DocumentTitle;
                };
                cv.WindowCloseRequested += (s2, e2) => form.BeginInvoke((Action)(() => form.Close()));
                cv.ContainsFullScreenElementChanged += (s2, e2) => setFullScreen(cv.ContainsFullScreenElement);
                cv.PermissionRequested += (s2, pa) => {
                    if (pa.PermissionKind == CoreWebView2PermissionKind.ClipboardRead &&
                        (pa.Uri.StartsWith("http://localhost:") || pa.Uri.StartsWith("http://127.0.0.1:"))) {
                        pa.State = CoreWebView2PermissionState.Allow;
                        pa.Handled = true;
                    }
                };
                cv.NewWindowRequested += (s2, na) => {
                    na.Handled = true;
                    string target = na.Uri ?? "";
                    if (target.StartsWith("http://localhost:") || target.StartsWith("http://127.0.0.1:")) {
                        cv.Navigate(target);
                    } else if (target.StartsWith("http://") || target.StartsWith("https://")) {
                        try { Process.Start(new ProcessStartInfo(target) { UseShellExecute = true }); } catch { }
                    }
                };

                cv.Navigate(url);
            } catch {
                Environment.Exit(42);
            }
        };

        Application.Run(form);
    }
}
