/**
 * A system-wide capture hotkey for the Windows desktop app.
 *
 * The app's shortcut service lives in the page, so it cannot see input while
 * the window is minimized or hidden. Registering the same combination with
 * RegisterHotKey in a small helper process keeps it working there; the helper
 * reports presses over stdout and the Host forwards them to the open page.
 */
import { spawn } from 'node:child_process'
import { encodeWindowsScript } from './windows-script.js'

/** Windows virtual-key codes for the physical codes the shortcut service emits. */
const VIRTUAL_KEYS = {
  KeyA: 0x41, KeyB: 0x42, KeyC: 0x43, KeyD: 0x44, KeyE: 0x45, KeyF: 0x46,
  KeyG: 0x47, KeyH: 0x48, KeyI: 0x49, KeyJ: 0x4a, KeyK: 0x4b, KeyL: 0x4c,
  KeyM: 0x4d, KeyN: 0x4e, KeyO: 0x4f, KeyP: 0x50, KeyQ: 0x51, KeyR: 0x52,
  KeyS: 0x53, KeyT: 0x54, KeyU: 0x55, KeyV: 0x56, KeyW: 0x57, KeyX: 0x58,
  KeyY: 0x59, KeyZ: 0x5a,
  Digit0: 0x30, Digit1: 0x31, Digit2: 0x32, Digit3: 0x33, Digit4: 0x34,
  Digit5: 0x35, Digit6: 0x36, Digit7: 0x37, Digit8: 0x38, Digit9: 0x39,
  F1: 0x70, F2: 0x71, F3: 0x72, F4: 0x73, F5: 0x74, F6: 0x75,
  F7: 0x76, F8: 0x77, F9: 0x78, F10: 0x79, F11: 0x7a, F12: 0x7b,
  F13: 0x7c, F14: 0x7d, F15: 0x7e, F16: 0x7f, F17: 0x80, F18: 0x81,
  F19: 0x82, F20: 0x83, F21: 0x84, F22: 0x85, F23: 0x86, F24: 0x87,
  Slash: 0xbf, Comma: 0xbc, Period: 0xbe, Backslash: 0xdc, Backquote: 0xc0,
  Minus: 0xbd, Equal: 0xbb, BracketLeft: 0xdb, BracketRight: 0xdd,
  Semicolon: 0xba, Quote: 0xde, Enter: 0x0d, Escape: 0x1b, Space: 0x20,
  Tab: 0x09, Backspace: 0x08, Delete: 0x2e,
  ArrowUp: 0x26, ArrowDown: 0x28, ArrowLeft: 0x25, ArrowRight: 0x27,
}

/** RegisterHotKey modifier flags. */
const MODIFIER_FLAGS = {
  alt: 0x0001,
  control: 0x0002,
  shift: 0x0004,
  meta: 0x0008,
}

/** One fixed id for the single hotkey this plugin registers per helper process. */
const HOTKEY_ID = 0x4453

/**
 * Convert a normalized shortcut binding into RegisterHotKey arguments.
 * Two-key chords are supported only by the page shortcut, not by RegisterHotKey.
 * @param binding - normalized binding from the shortcut catalog.
 * @returns RegisterHotKey arguments, or null when unsupported.
 */
export function toWindowsHotkey(binding) {
  if (binding === null || typeof binding !== 'object') return null
  if (typeof binding.code !== 'string') return null
  if (binding.secondCode !== undefined && binding.secondCode !== null) return null
  const vk = VIRTUAL_KEYS[binding.code]
  if (vk === undefined) return null
  if (!Array.isArray(binding.modifiers)) return null
  let modifiers = 0
  for (const modifier of binding.modifiers) {
    const flag = MODIFIER_FLAGS[modifier]
    if (flag === undefined) return null
    modifiers |= flag
  }
  return { modifiers, vk }
}

/**
 * @param ownerPid - Host process; the helper exits when that process is gone.
 * @param modifiers - RegisterHotKey modifier flags.
 * @param vk - virtual-key code.
 * @returns PowerShell script text.
 */
export function windowsHotkeyScript(ownerPid, modifiers, vk) {
  return [
    "$ErrorActionPreference = 'Stop'",
    "$ProgressPreference = 'SilentlyContinue'",
    "Add-Type -TypeDefinition @'",
    'using System;',
    'using System.Diagnostics;',
    'using System.Runtime.InteropServices;',
    'public static class DshShotHotkey {',
    '  [StructLayout(LayoutKind.Sequential)] public struct MSG {',
    '    public IntPtr hwnd;',
    '    public uint message;',
    '    public IntPtr wParam;',
    '    public IntPtr lParam;',
    '    public uint time;',
    '    public int x;',
    '    public int y;',
    '  }',
    '  [DllImport("user32.dll", SetLastError = true)] private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);',
    '  [DllImport("user32.dll", SetLastError = true)] private static extern bool UnregisterHotKey(IntPtr hWnd, int id);',
    '  [DllImport("user32.dll")] private static extern bool PeekMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax, uint wRemoveMsg);',
    '  [DllImport("user32.dll")] private static extern bool TranslateMessage(ref MSG lpMsg);',
    '  [DllImport("user32.dll")] private static extern IntPtr DispatchMessage(ref MSG lpMsg);',
    '  public static int Run(int ownerPid, uint modifiers, uint vk) {',
    `    if (!RegisterHotKey(IntPtr.Zero, ${HOTKEY_ID}, modifiers, vk)) {`,
    '      Console.WriteLine("error:" + Marshal.GetLastWin32Error());',
    '      Console.Out.Flush();',
    '      return 1;',
    '    }',
    '    Console.WriteLine("ready");',
    '    Console.Out.Flush();',
    '    Process owner = null;',
    '    try { owner = Process.GetProcessById(ownerPid); } catch { }',
    '    try {',
    '      while (true) {',
    '        if (owner != null) {',
    '          try { if (owner.HasExited) break; } catch { break; }',
    '        }',
    '        MSG msg;',
    '        while (PeekMessage(out msg, IntPtr.Zero, 0, 0, 1)) {',
    `          if (msg.message == 0x0312 && msg.wParam.ToInt32() == ${HOTKEY_ID}) {`,
    '            Console.WriteLine("hotkey");',
    '            Console.Out.Flush();',
    '          }',
    '          TranslateMessage(ref msg);',
    '          DispatchMessage(ref msg);',
    '        }',
    '        System.Threading.Thread.Sleep(60);',
    '      }',
    '    } finally {',
    `      UnregisterHotKey(IntPtr.Zero, ${HOTKEY_ID});`,
    '    }',
    '    return 0;',
    '  }',
    '}',
    "'@",
    `$code = [DshShotHotkey]::Run(${Math.trunc(ownerPid)}, ${modifiers}, ${vk})`,
    'exit $code',
  ].join('\n')
}

const messageOf = (error) => (error instanceof Error ? error.message : String(error))

/**
 * Own one helper process and keep its registered hotkey in sync with the
 * shortcut binding the page reports.
 * @param options - owner process, trigger callback, and status callback.
 * @returns controls for updating and disposing the hotkey.
 */
export function createWindowsHotkey({ ownerPid, onTrigger, onStatus }) {
  const supported = process.platform === 'win32'
  let child = null
  let currentKey = null
  let disposed = false
  let status = { supported, active: false, error: null }

  const publish = (patch) => {
    status = { ...status, ...patch }
    if (typeof onStatus === 'function') onStatus({ ...status })
  }

  const stop = () => {
    const running = child
    child = null
    if (running !== null) {
      try { running.kill() } catch (error) { /* already gone */ }
    }
  }

  const start = (target) => {
    const encoded = encodeWindowsScript(windowsHotkeyScript(ownerPid, target.modifiers, target.vk))
    let next
    publish({ active: false, error: null })
    try {
      next = spawn('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-EncodedCommand', encoded,
      ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      currentKey = null
      publish({ active: false, error: messageOf(error) })
      return
    }
    child = next
    let resolved = false
    let buffer = ''
    next.stdout.setEncoding('utf8')
    next.stdout.on('data', (chunk) => {
      buffer += chunk
      let index
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).trim()
        buffer = buffer.slice(index + 1)
        if (line === 'ready') {
          resolved = true
          publish({ active: true, error: null })
        } else if (line === 'hotkey') {
          if (!disposed && child === next) onTrigger()
        } else if (line.startsWith('error:')) {
          resolved = true
          currentKey = null
          publish({ active: false, error: `RegisterHotKey failed (${line.slice(6)})` })
        }
      }
    })
    next.stderr.setEncoding('utf8')
    next.stderr.on('data', (chunk) => {
      const text = chunk.trim()
      if (text !== '') console.warn('[dsh-shot] hotkey helper:', text)
    })
    next.on('error', (error) => {
      if (child !== next) return
      child = null
      currentKey = null
      publish({ active: false, error: messageOf(error) })
    })
    next.on('exit', (code) => {
      if (child !== next) return
      child = null
      currentKey = null
      if (!disposed) {
        const fallback = resolved ? 'hotkey helper exited' : `hotkey helper exited with code ${String(code)}`
        publish({ active: false, error: status.error ?? fallback })
      }
    })
  }

  const setBinding = (binding) => {
    if (disposed || !supported) return { ...status }
    const mapped = binding === null || binding === undefined ? null : toWindowsHotkey(binding)
    if (binding === null || binding === undefined) {
      stop()
      currentKey = null
      publish({ active: false, error: null })
      return { ...status }
    }
    if (mapped === null) {
      stop()
      currentKey = null
      publish({ active: false, error: 'unsupported shortcut for the global hotkey' })
      return { ...status }
    }
    const key = `${String(mapped.modifiers)}:${String(mapped.vk)}`
    if (key === currentKey && child !== null) return { ...status }
    stop()
    currentKey = key
    start(mapped)
    return { ...status }
  }

  return {
    supported,
    setBinding,
    status: () => ({ ...status }),
    dispose: () => {
      disposed = true
      stop()
      currentKey = null
    },
  }
}
