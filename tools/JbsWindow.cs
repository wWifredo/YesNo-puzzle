using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class JbsWindow {
    [DllImport("user32.dll")]
    static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")]
    static extern bool ReleaseCapture();
    [DllImport("user32.dll")]
    static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);
    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

    const int WM_SYSCOMMAND = 0x0112;
    const int SC_DRAGMOVE = 0xF012;
    const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
    const int DWMWCP_DONOTROUND = 1;
    const int DWMWCP_ROUND = 2;

    sealed class HostForm : Form {
        public bool IsSoftMax { get; set; }
        public Rectangle NormalBounds { get; set; }

        protected override CreateParams CreateParams {
            get {
                var cp = base.CreateParams;
                cp.Style |= 0x00020000 | 0x00080000; // WS_MINIMIZEBOX | WS_SYSMENU
                cp.ClassStyle |= 0x00020000; // CS_DROPSHADOW
                return cp;
            }
        }

        protected override void OnHandleCreated(EventArgs e) {
            base.OnHandleCreated(e);
            ApplyCorners(!IsSoftMax);
        }

        public void ApplyCorners(bool round) {
            try {
                int pref = round ? DWMWCP_ROUND : DWMWCP_DONOTROUND;
                DwmSetWindowAttribute(Handle, DWMWA_WINDOW_CORNER_PREFERENCE, ref pref, sizeof(int));
            } catch { }
        }

        public void ToggleSoftMax() {
            if (IsSoftMax) {
                IsSoftMax = false;
                Bounds = NormalBounds;
                ApplyCorners(true);
            } else {
                NormalBounds = Bounds;
                IsSoftMax = true;
                Bounds = Screen.FromHandle(Handle).WorkingArea;
                ApplyCorners(false);
            }
        }
    }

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

        var form = new HostForm {
            Text = "剧本杀工坊",
            FormBorderStyle = FormBorderStyle.None,
            Width = w,
            Height = h,
            MinimumSize = new Size(420, 480),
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
        bool wasSoftMax = false;
        Rectangle prevBounds = Rectangle.Empty;

        Action<bool> setFullScreen = on => {
            if (on == isFs) return;
            isFs = on;
            if (on) {
                wasSoftMax = form.IsSoftMax;
                prevBounds = form.Bounds;
                form.ApplyCorners(false);
                form.Bounds = Screen.FromHandle(form.Handle).Bounds;
            } else {
                form.Bounds = prevBounds;
                form.IsSoftMax = wasSoftMax;
                form.ApplyCorners(!wasSoftMax);
            }
        };

        const string HOST_BRIDGE_JS = @"
(() => {
  const send = m => { try { window.chrome && window.chrome.webview && window.chrome.webview.postMessage(m); } catch (_) {} };
  addEventListener('keydown', e => {
    if (e.key === 'F5') { e.preventDefault(); location.reload(); }
    else if (e.key === 'F11') { e.preventDefault(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
  });
  const HIT_SKIP = 'button, a, input, select, textarea, label, summary, [role=""button""], [contenteditable=""true""], .vtabs, .bdock, .qrw, .cmenu, .card, .panel, .jcard, .side, .pane';
  const edgeDir = e => {
    if (document.fullscreenElement) return 0;
    const b = 6, w = innerWidth, h = innerHeight, x = e.clientX, y = e.clientY;
    const L = x < b, R = x >= w - b, T = y < b, B = y >= h - b;
    if (T && L) return 4; if (T && R) return 5; if (B && L) return 7; if (B && R) return 8;
    if (L) return 1; if (R) return 2; if (T) return 3; if (B) return 6;
    return 0;
  };
  const CURS = { 1: 'ew-resize', 2: 'ew-resize', 3: 'ns-resize', 6: 'ns-resize', 4: 'nwse-resize', 8: 'nwse-resize', 5: 'nesw-resize', 7: 'nesw-resize' };
  let curSet = false, dragArm = null;
  addEventListener('mousemove', e => {
    if (dragArm && (e.buttons & 1)) {
      if (Math.hypot(e.clientX - dragArm.x, e.clientY - dragArm.y) > 4) { dragArm = null; send('drag'); return; }
    } else if (dragArm) { dragArm = null; }
    const d = edgeDir(e);
    if (d) { document.documentElement.style.cursor = CURS[d]; curSet = true; }
    else if (curSet) { document.documentElement.style.cursor = ''; curSet = false; }
  }, true);
  addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    const d = edgeDir(e);
    if (d) { e.preventDefault(); e.stopPropagation(); send('sz:' + d); return; }
    if (e.clientY <= 76 && !e.target.closest(HIT_SKIP)) {
      dragArm = { x: e.clientX, y: e.clientY };
    } else { dragArm = null; }
  }, true);
  addEventListener('mouseup', () => { dragArm = null; }, true);
  addEventListener('dblclick', e => {
    if (e.button === 0 && e.clientY <= 76 && !edgeDir(e) && !e.target.closest(HIT_SKIP)) {
      e.preventDefault(); send('max');
    }
  }, true);
})();";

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
                st.IsWebMessageEnabled = true;

                await cv.AddScriptToExecuteOnDocumentCreatedAsync(HOST_BRIDGE_JS);

                cv.WebMessageReceived += (s2, ma) => {
                    string msg = "";
                    try { msg = ma.TryGetWebMessageAsString(); } catch { return; }
                    if (msg == "drag") {
                        form.BeginInvoke((Action)(() => {
                            if (isFs) return;
                            if (form.IsSoftMax) {
                                double ratio = Math.Max(0.15, Math.Min(0.85, (double)(Cursor.Position.X - form.Left) / Math.Max(1, form.Width)));
                                form.IsSoftMax = false;
                                int nw = form.NormalBounds.Width > 0 ? form.NormalBounds.Width : w;
                                int nh = form.NormalBounds.Height > 0 ? form.NormalBounds.Height : h;
                                form.Bounds = new Rectangle(Cursor.Position.X - (int)(nw * ratio), Math.Max(0, Cursor.Position.Y - 24), nw, nh);
                                form.ApplyCorners(true);
                            }
                            ReleaseCapture();
                            SendMessage(form.Handle, WM_SYSCOMMAND, (IntPtr)SC_DRAGMOVE, IntPtr.Zero);
                        }));
                    } else if (msg == "max") {
                        form.BeginInvoke((Action)(() => { if (!isFs) form.ToggleSoftMax(); }));
                    } else if (msg != null && msg.StartsWith("sz:")) {
                        int dir;
                        if (int.TryParse(msg.Substring(3), out dir) && dir >= 1 && dir <= 8) {
                            form.BeginInvoke((Action)(() => {
                                if (isFs || form.IsSoftMax) return;
                                ReleaseCapture();
                                SendMessage(form.Handle, WM_SYSCOMMAND, (IntPtr)(0xF000 + dir), IntPtr.Zero);
                            }));
                        }
                    } else if (msg == "quit") {
                        form.BeginInvoke((Action)(() => form.Close()));
                    }
                };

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
