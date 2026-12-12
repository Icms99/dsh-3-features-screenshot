# 3 features screenshot — 三大功能截图

[![npm version](https://img.shields.io/npm/v/dsh-3-features-screenshot)](https://www.npmjs.com/package/dsh-3-features-screenshot)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A5%200.2.2--rc.5-4B32C3)](https://github.com/deepseek-ai/deepseek-harness)

![Overview: the screenshot button in the composer, the picker over every monitor, the attached picture, and the Read text / Translate / Describe card](docs/overview.png)

## 中文说明

在输入框左边点「截图」（或按 `Ctrl+Shift+S`），在屏幕上拖出一块区域，松手后这张图会作为附件出现在输入框里，等你发送。输入框正上方浮出的卡片可以一键填入「识别文字 / 翻译 / 描述内容」的提示词——只填提示词，不会自动发送。

- 覆盖所有显示器，选区之外屏幕只是变暗，不会冻结画面；`Esc` 或右键取消，90 秒不操作会自动关闭。
- 快捷键和其他 DSH 命令一样，在 **设置 → 快捷键** 里改。
- 截图时如果助手还在回复，会先显示「正在插入截图…」，回复结束自动放进输入框；两分钟内放不进去会提示并放弃，不会重复插入。
- 图片只用本机的临时文件转交，不会上传到任何第三方。
- 安装：`dsh plugin --profile web add dsh-3-features-screenshot`（profile 不是 `web` 就换成你自己的），然后完整退出并重开一次应用。

需要 DeepSeek Harness `0.2.2-rc.5` 或更新版本（见 `package.json` 里的 `engines.dsh`），更旧的宿主会在安装时被拒绝，而不是装上一半坏掉。

## English

**One screenshot, three answers — a screenshot plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH).**

Drag any rectangle on any monitor and it lands in the composer as an image attachment, ready to send. Then ask the model to **read its text**, **translate it**, or **describe the picture** — the three things you usually want from a screenshot, one click each.

### Why this one

- **Any size, any monitor.** One borderless layer covers the whole virtual screen; the rectangle you drag is the only thing captured. The desktop keeps running behind a light veil — nothing is frozen, and nothing is grabbed behind your back when you click.
- **Lands in the composer.** The PNG is inserted as a normal image attachment and waits for you to send it. Nothing is submitted automatically.
- **Three actions, zero auto-send.** A small card offers **Read text**, **Translate**, and **Describe**; each one only fills in the prompt. Edit it, or ignore the card and type your own question.
- **Never duplicates, never drops.** If the composer refuses files while a reply is still streaming, the shot is held and retried until the composer accepts it (up to two minutes), then reported instead of pasted twice or silently lost.
- **No extra runtime.** The Host half draws the selection in one PowerShell process on Windows and calls the platform's own snipper on macOS and Linux. No native module, no bundled binary, no screenshot service.
- **Your own shortcut.** `Ctrl+Shift+S` (`⌘⇧S`) by default, rebound like any other DSH command in **Settings → Shortcuts**.

### Install

Requires DeepSeek Harness `0.2.2-rc.5` or newer (`engines.dsh` in `package.json`). The 1.2.x line was built and verified against that release; anything older is refused at install time rather than loaded half-working.

**From npm (recommended)** — no build step, no folder to keep around, and updates come from the version number:

```sh
dsh plugin --profile web add dsh-3-features-screenshot
```

Replace `web` with your host's own profile name if it is not `web`. Then quit and reopen DeepSeek Harness once: the Host half is loaded when the app starts, so the very first install needs a full restart; after that, edits to `client.js` reload live.

**From this repository** — pick this up when you want to change the code:

1. Clone this repository somewhere stable:

   ```sh
   git clone https://github.com/reiaaaaa/dsh-3-features-screenshot.git
   ```

2. In DeepSeek Harness open **Plugins → Add plugin** and pick the cloned directory.
3. Restart the app once, as above.

### Quick start

| Step | What happens |
| --- | --- |
| Click the screenshot button in the composer tool row (labeled **截图** in Chinese), or press `Ctrl+Shift+S` | A borderless selection layer covers every monitor |
| Drag a rectangle and release | Only that rectangle is captured |
| `Esc` or a right-click | Cancels; nothing is attached |
| After 90 seconds without a pick | The overlay closes by itself |
| The image appears in the composer | Plus a card with **Read text / Translate / Describe** |

The three card actions only write a prompt; edit it and send when you like. If the composer already has a draft, the prompt is inserted at the cursor instead of replacing it.

### Features

#### Capture

- One selection layer across the whole virtual screen, so the rectangle can reach any window on any display.
- The screen dims slightly but keeps updating while you drag; the selected area stays fully visible.
- The clipboard is never touched on Windows.
- The image only travels as a local temporary file and, if you send it, as part of your message — never to a third-party service.

#### Ask the model about it

| Action | What it writes into the composer |
| --- | --- |
| **Read text** | Asks for the text in the screenshot, in reading order, original line breaks, no translation |
| **Translate** | Asks for a two-column markdown table (original \\| translation), one row per original line |
| **Describe** | Asks for a description of what the screenshot shows |

None of them sends. The three words are also ordinary questions — you can ignore the card and type "翻译一下这张图" yourself.

#### Change the shortcut

The plugin registers one command instead of hard-coding a key, so the binding lives in Harness's own shortcut settings:

1. Open **Settings → Shortcuts** (中文界面：**设置 → 快捷键**).
2. Find **Take a screenshot** — the row this plugin ships (中文界面显示为 **截取屏幕区域**).
3. Click the keycaps on the right, press the new combination, and confirm. `Esc` cancels; clearing the binding falls back to the default.
4. It applies immediately: hover the composer button and the tooltip shows the keys now in effect.

The default is `Ctrl+Shift+S` (`⌘⇧S` on macOS), checked against every other command for conflicts. Desktop and web keep separate bindings — desktop writes them to `keybindings.json` in the app's user data, web to the `dsh.keybindings.v1` browser key.

### Platforms

| Platform | How the rectangle is picked |
| --- | --- |
| Windows | One PowerShell process draws a topmost form across the virtual screen, cuts the drag rectangle out of the veil, and copies that rectangle into a PNG. Clipboard untouched. |
| macOS | `screencapture -i -x -t png` — grant Screen Recording permission the first time |
| Linux | `maim -s`, `scrot -s`, `gnome-screenshot -a`, `spectacle -r`, or `import`, whichever is installed first |

### How it works

Two halves, no native code:

- **Host** (`index.js` + `windows-script.js`) registers exactly one authenticated route, `GET /api/dsh-shot.snip`, on the DSH connection fetch registry. A call runs the selection once, reads the PNG, and answers with the bytes.
- **Browser** (`client.js`) registers a trigger in `conversation.input.left` and the result card in `shell.overlay`, then hands the PNG to the composer by dispatching the same file-intake path a real paste uses. The shortcut is a `ctx.shortcuts` command, which is why rebinding comes for free.

The image never leaves the machine except as part of a message you send.

### FAQ

**The market says the plugin is incompatible.** Your DSH is older than `engines.dsh` (`>=0.2.2-rc.5`). Upgrade DeepSeek Harness and install again.

**DSH was updated and the plugin is now refused.** Uninstall and reinstall it once. If it is still refused, allow `dsh-3-features-screenshot@1.2.4` with the DSH plugin manager's version exemption.

**Nothing happens when I press the shortcut.** Check **Settings → Shortcuts** for a conflict, and make sure the app was restarted after the first install — the Host half only loads at startup.

**macOS asks for Screen Recording.** Grant it to DeepSeek Harness on first use; the permission is remembered.

**Linux capture does nothing.** At least one helper must be installed: `maim`, `scrot`, `gnome-screenshot`, `spectacle`, or ImageMagick's `import`.

**The Web edition ignores my key combination.** Browsers only expose some key combinations to pages; keep at least two modifiers including the primary one.

### Changelog

The full history, with a Chinese entry per release, lives in [CHANGELOG.md](CHANGELOG.md). Recent releases:

#### 1.2.4

- README puts the Chinese description first; the English text follows below.
- `package.json` description now names DeepSeek Harness (DSH) explicitly, and the keywords cover screen capture and the three desktop platforms, so npm search can find it.

#### 1.2.3

- The Translate action writes one short line instead of a paragraph: `翻译这张图里的文字（原文 | 译文，两列并排）。` The bracket is deliberate — the layout can only be asked for through the prompt, so dropping it turns the answer back into two stacked blocks.
- The English dictionary carries the same shape: `Translate the text in this screenshot (original | translation, two columns side by side).`

#### 1.2.2

- Translate now asks for a two-column markdown table (original | translation), one row per original line, instead of stacking the original above the translation.

#### 1.2.1

- `engines.dsh` is now `>=0.2.2-rc.5` instead of `>=0.2.0`, the release this line is built and verified against. No code change.

#### 1.2.0

- First npm release; `package.json` fixed to drop the npm scope and the private flag.

### Development

- `client.js` is a `window.__ModuleLoader__` module; `index.js` is a plain ESM Cordis plugin. No build step, no dependencies.
- `docs/DETAIL.md` is the page shown in the plugin's detail view; `locale/en.json` and `locale/zh.json` hold the metadata.
- Editing `client.js` hot-reloads the running app within a few seconds. Editing `index.js` or `windows-script.js` needs an app restart.
- The Windows script is generated: `windowsScript()` returns the PowerShell text, so the script can be parsed and checked without opening a capture.

## License

MIT — see [LICENSE](LICENSE).

---

Built with [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness): I described the behaviour, DSH wrote the code, and I tested every feature above myself.
