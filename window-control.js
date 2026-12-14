/**
 * Windows window control for the screenshot helper.
 *
 * The Host process is a child of the Electron main process. Before a capture
 * the main window can be minimized so it does not cover what the user wants to
 * capture; after the selection it is restored so the confirmation card is
 * visible. The window is found by enumerating top-level windows of the parent
 * process, which also works when the app is minimized or hidden to the tray.
 */
import { encodeWindowsScript } from './windows-script.js'

const WINDOW_CLASS = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class DshShotWindow {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
  private static int Score(IntPtr hWnd) {
    int length = GetWindowTextLength(hWnd);
    string title = "";
    if (length > 0) {
      StringBuilder builder = new StringBuilder(length + 1);
      GetWindowText(hWnd, builder, builder.Capacity);
      title = builder.ToString();
    }
    if (title.Length == 0 && !IsWindowVisible(hWnd)) return -1;
    int score = title.Length > 0 ? 1 : 0;
    if (title.IndexOf("DeepSeek Harness", StringComparison.OrdinalIgnoreCase) >= 0) score += 8;
    if (IsWindowVisible(hWnd)) score += 2;
    if (IsIconic(hWnd)) score += 1;
    return score;
  }
  public static IntPtr FindMainWindow(int processId) {
    IntPtr best = IntPtr.Zero;
    int bestScore = -1;
    EnumWindows((hWnd, lParam) => {
      uint owner;
      GetWindowThreadProcessId(hWnd, out owner);
      if ((int)owner != processId) return true;
      int score = Score(hWnd);
      if (score > bestScore) { bestScore = score; best = hWnd; }
      return true;
    }, IntPtr.Zero);
    return bestScore >= 0 ? best : IntPtr.Zero;
  }
  public static string State(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero) return "none";
    if (!IsWindowVisible(hWnd)) return "hidden";
    if (IsIconic(hWnd)) return "minimized";
    return "normal";
  }
}
'@
`

/**
 * Build the script that finds the main window and, when asked, minimizes it.
 * Prints `NONE` or `handle|state|minimizedByUs`.
 * @param parentPid - Electron main process that owns the main window.
 * @param hide - whether a normal window should be minimized for the capture.
 * @returns PowerShell script text.
 */
export function prepareWindowScript(parentPid, hide) {
  return [
    "$ErrorActionPreference = 'Stop'",
    "$ProgressPreference = 'SilentlyContinue'",
    WINDOW_CLASS,
    `$window = [DshShotWindow]::FindMainWindow(${Math.trunc(parentPid)})`,
    '$windowValue = $window.ToInt64()',
    "if ($windowValue -eq 0) { [Console]::Out.WriteLine('NONE'); exit 0 }",
    '$state = [DshShotWindow]::State($window)',
    '$hid = $false',
    `if (${hide ? '$true' : '$false'} -and $state -eq 'normal') {`,
    '  [DshShotWindow]::ShowWindow($window, 6) | Out-Null',
    '  $hid = $true',
    '  Start-Sleep -Milliseconds 300',
    '}',
    "[Console]::Out.WriteLine(('{0}|{1}|{2}' -f $windowValue, $state, $hid))",
  ].join('\n')
}

/**
 * Build the script that restores and focuses the main window after capture.
 * @param handle - window handle printed by the prepare script.
 * @returns PowerShell script text.
 */
export function restoreWindowScript(handle) {
  return [
    "$ErrorActionPreference = 'Stop'",
    "$ProgressPreference = 'SilentlyContinue'",
    WINDOW_CLASS,
    `$window = [IntPtr]${Math.trunc(handle)}`,
    '[DshShotWindow]::ShowWindow($window, 9) | Out-Null',
    '[DshShotWindow]::ShowWindow($window, 5) | Out-Null',
    '[DshShotWindow]::BringWindowToTop($window) | Out-Null',
    '[DshShotWindow]::SetForegroundWindow($window) | Out-Null',
  ].join('\n')
}

/**
 * @param script - PowerShell script.
 * @returns the EncodedCommand argument understood by powershell.exe.
 */
export function encodeWindowScript(script) {
  return encodeWindowsScript(script)
}
