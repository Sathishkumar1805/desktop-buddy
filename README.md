# Desktop Buddy

A small 3D hero that lives on your desktop, for **macOS** and **Windows**. It stands
just above your Dock or taskbar, waves when you click it, reminds you to stretch and
drink water, and can follow your cursor. Everything runs on your computer: there are
no accounts, no cloud services and no tracking.

Pick your hero from the menu:

- **Comet**, a masked flyer
- **Fern**, a gardener with a leaf hood
- **Pixel**, a robot with a screen face
- **Tide**, a diver with a round helmet
- **Ember**, a fox with a scarf
- **Bolt**, a tinkerer with a backpack thruster
- **Nova**, a sky guardian with star-shaped hair
- **Bramble**, a gentle knight with a wooden door for a shield
- **Zip**, a gecko courier

Each one waves when it arrives and has its own idle habit.

## Install

### 1. Download

Open the [latest release](../../releases/latest) and download the file for your
computer:

| Your computer | File |
|---|---|
| Mac with Apple silicon (M1 or newer) | `Desktop-Buddy-<version>-mac-arm64.dmg` |
| Mac with an Intel chip | `Desktop-Buddy-<version>-mac-x64.dmg` |
| Windows 10 or 11 (64-bit) | `Desktop-Buddy-<version>-windows-setup.exe` |

Not sure which Mac you have? Choose Apple menu > About This Mac. "Chip: Apple M..."
means Apple silicon; "Processor: Intel" means Intel.

### 2. Install

**On a Mac**

1. Double-click the `.dmg` file.
2. Drag **Desktop Buddy** onto the **Applications** folder in the window that opens.
3. Open **Applications** and double-click **Desktop Buddy**.
4. The first time, macOS says it cannot check the app for malicious software. This
   is expected, because the app is not signed with a paid Apple certificate. Follow
   the short steps in [Opening an unsigned app](#opening-an-unsigned-app). You do
   this once.

**On Windows**

1. Double-click `Desktop-Buddy-<version>-windows-setup.exe`.
2. If a blue "Windows protected your PC" box appears, click **More info**, then
   **Run anyway**. This is expected, because the app is not signed with a paid
   certificate. See [Opening an unsigned app](#opening-an-unsigned-app).
3. The installer runs by itself. It installs for your user only and needs no
   administrator rights, then starts Desktop Buddy.

Windows has been built and packaged, but it has not yet been tested on a real
Windows PC. If something does not work, please
[open an issue](../../issues).

### 3. Check that it works

Within a few seconds your hero appears at the **bottom right** of your main screen,
just above the Dock or taskbar, and waves. There is no window and no Dock or
taskbar icon. Everything is controlled from a small **comet icon**:

- **Mac:** at the top right of the screen, in the menu bar.
- **Windows:** at the bottom right, near the clock. If you cannot see it, click the
  small **^** arrow to show hidden icons. You can drag the comet out to keep it
  visible.

Click the comet icon to open the menu.

Optional: for a quick check that a download is intact, compare it with
`SHA256SUMS.txt` on the release (`shasum -a 256 <file>` on a Mac,
`certutil -hashfile <file> SHA256` on Windows).

## Use it

**With your mouse**

- **Click** your hero: it waves.
- **Drag** it anywhere on any screen. It stays where you drop it.
- **Double-click** it to chat, if you have turned on [Chat](#chat-optional-off-by-default).
- Only the character itself catches clicks. The space around it passes your clicks
  through to the app underneath, and your hero never takes keyboard focus.

**From the menu (the comet icon)**

| Menu item | What it does |
|---|---|
| Hero names | Switch hero. It waves hello. |
| **Stay put** / **Follow cursor** | Stay put: your hero stays where you drop it. Follow cursor: it flies along beside the mouse, then lands when the mouse rests. You cannot grab it while it is following, so switch back to Stay put first. |
| **Dance!** | Your hero dances for 12 seconds. Click it, or choose **Stop dancing**, to stop. It also dances while it speaks a reply aloud. |
| **Pause** | Freezes your hero, stops reminders, and lets all clicks through. |
| **Size** | Small, medium or large. |
| **Speed** | How fast it flies and lands. |
| **Reminders** | Turn on or off, and choose every 15, 30, 45, 60 or 90 minutes. |
| **Chat** and **Voice** | Optional. Off until you turn them on. See below. |
| **Start at login** | Opens Desktop Buddy when you log in. |
| **Hide** / **Show** (with your hero's name) | Hides your hero without quitting. |
| **Quit Desktop Buddy** | Closes the app. |

Your hero, mode, size, speed, reminder choices and the spot where you dropped your
hero are remembered the next time you open the app.

**What your hero does by itself**

- **Idle:** stands, breathes, blinks and now and then does its own little habit.
- **Follow:** flies beside the cursor (only with **Follow cursor** on).
- **Land:** after the cursor rests for 4 seconds, it comes down onto the Dock or
  taskbar.
- **Sleep:** after 5 minutes without mouse movement it dozes off, with closed eyes
  and drifting z's. Move the mouse to wake it. It waves.

**Reminders:** your hero waves and shows a speech bubble, taking turns between
"time to stretch" and "have some water". Click your hero to dismiss the bubble.
Five minutes without any keyboard or mouse use counts as a break and restarts the
timer. **Reminders > Remind me now** shows one straight away.

## Uninstall

**Mac:** choose **Quit Desktop Buddy** from the menu, then drag **Desktop Buddy**
from Applications to the Trash. If you turned on Start at login, also remove it in
System Settings > General > Login Items.

**Windows:** open Settings > Apps > Installed apps, find **Desktop Buddy** and choose
Uninstall.

Your saved settings stay behind (they are tiny). To remove them too, delete the
`Desktop Buddy` folder in `~/Library/Application Support` on a Mac, or in
`%APPDATA%` on Windows. If you set up voice, the speech model is inside that folder.

## Troubleshooting

- **I cannot see my hero.** Open the comet menu. If it says **Show**, choose it. Make
  sure **Pause** is not ticked. If you plug in or unplug a monitor, your hero is moved
  back onto a screen you can see.
- **I cannot see the comet icon.** On a Mac with a crowded menu bar or a notch, the
  icon can be hidden behind the notch: quit a few menu bar apps or hold Cmd and drag
  icons to make room. On Windows, look under the **^** arrow.
- **My clicks do not reach the hero.** Check whether **Follow cursor** is on. Switch
  to **Stay put**.
- **No reminders.** Open **Reminders** and check that **Reminders on** is ticked.
  Remember that time away from the keyboard restarts the timer, and **Pause** stops
  reminders.
- **macOS says the app is "damaged" or cannot be opened.** See
  [Opening an unsigned app](#opening-an-unsigned-app).
- **Chat or Voice asks for setup.** That is normal the first time. A box lists the
  exact steps. **Setup help...** in the Chat or Voice menu shows it again.
- **Windows SmartScreen blocks the installer.** Click **More info**, then
  **Run anyway**.

## Chat (optional, off by default)

Desktop Buddy works fully without this. If you turn it on, you can talk to your
hero: double-click it, type, press Enter, and a short reply streams into the
speech bubble. Everything stays on your computer. The app talks only to
[Ollama](https://ollama.com) at `http://localhost:11434`, and conversations are
kept in memory only (never saved to disk).

**Setup**

1. Install Ollama (free) from ollama.com.
2. Open the Ollama app, or run `ollama serve` in a terminal.
3. Download a model once. The default is `gemma4:12b`, a large download
   (several GB): `ollama pull gemma4:12b`
4. In the tray menu choose **Chat (local, uses Ollama)**, then **Chat on**.
5. Double-click your hero.

Using a different model: open the chat box and type its name into the **Model**
box (installed models are suggested), or edit `chatModel` in `settings.json`.
Any chat model Ollama can run will work. A smaller one replies faster.

If something is missing, turning chat on (or double-clicking) shows a box with
the exact steps. **Setup help...** in the chat menu shows them any time. While
the app is open, `Esc` or clicking elsewhere closes the chat box. Clicking your
hero stops a reply in progress. While you type, the chat box takes keyboard focus
on purpose; it hands it back when you send.

Settings are saved in `settings.json` in the app's data folder
(`~/Library/Application Support/Desktop Buddy` on macOS, `%APPDATA%\Desktop Buddy`
on Windows).

## Voice (optional, off by default)

Talk to your hero instead of typing. Double-click your hero, say something, click
it once, and your hero answers out loud. Everything happens on your computer:

1. **Listen:** the microphone is open only between your double-click and your next
   click (at most 20 seconds), never in the background. The recording is saved to a private
   temporary folder, turned into text by [whisper.cpp](https://github.com/ggml-org/whisper.cpp),
   and deleted straight away.
2. **Think:** the text goes to Ollama (same setup as Chat above), and the reply
   streams into the speech bubble.
3. **Speak:** the reply is read aloud, and your hero dances while it talks. The
   default is a robot voice (`say -v Zarvox` on macOS; the built-in speech on
   Windows). Pick another under **Voice > Speaking voice**: it plays a sample as you
   choose.

There is no keyboard shortcut to set up, and nothing listens in the background.
Silent or very short recordings are skipped, because Whisper makes up words for
silence. Clicking your hero while it thinks cancels the reply, and clicking it
while it speaks stops it. When Voice is on, double-click talks; turn Voice off
to double-click for the typing box instead.

**Setup on macOS**

1. Install whisper.cpp: `brew install whisper-cpp`
2. Download a speech model once (about 150 MB). The setup box prints this exact
   command with the right folder:
   `mkdir -p "$HOME/Library/Application Support/Desktop Buddy/models"` and then
   `curl -L -o "$HOME/Library/Application Support/Desktop Buddy/models/ggml-base.en.bin" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin`
3. Set up Ollama as described under Chat.
4. In the tray menu choose **Voice (local, click to talk)**, then **Voice on**.
5. The first time you record, macOS asks to allow the microphone. Say yes. If you
   said no, turn it on under System Settings > Privacy & Security > Microphone.
6. Double-click your hero, talk, then click your hero once.

**Setup on Windows**

1. Download `whisper-bin-x64.zip` from the
   [whisper.cpp releases](https://github.com/ggml-org/whisper.cpp/releases) and
   unzip it so that `whisper-cli.exe` is in `%APPDATA%\Desktop Buddy\whisper\`.
2. Save the same speech model as `%APPDATA%\Desktop Buddy\models\ggml-base.en.bin`.
3. Set up Ollama, turn on **Voice on**, double-click your hero, talk, then click it once.

Voice for Windows is written but has not been tried on a real Windows computer.

**Options:** to use your own
whisper.cpp program or model file (for example a larger or multilingual model),
set `whisperPath` and `whisperModel` to full paths in `settings.json`. If the
setup box says something is missing, **Voice > Setup help...** shows it again.

## Run from source

Needs Node.js 22.12 or newer.

    npm ci
    npm start

Use the comet icon in the menu bar (macOS) or system tray (Windows) to hide or
quit.

## Test and build

    npm test
    npm run dist:mac   # two .dmg files (Apple silicon and Intel), in dist/
    npm run dist:win   # Windows setup .exe, in dist/ (build it on Windows)

`dist:mac` also works for the Intel build on an Apple-silicon Mac. `dist:win`
needs Windows, or a Mac with Rosetta installed, because the installer maker is an
Intel program.

## Opening an unsigned app

These builds are not signed with a paid developer certificate (that costs money
every year), so macOS and Windows show a warning the first time. The app is the
same either way; you are just telling your system you trust it. You can compare the
download with `SHA256SUMS.txt` first.

**macOS** ("Desktop Buddy can't be opened because Apple cannot check it for
malicious software", or "... is damaged")

1. Drag Desktop Buddy from the `.dmg` to Applications, then open it. macOS refuses.
   Click **Done** (not "Move to Trash").
2. Open **System Settings > Privacy & Security** and scroll down to the Security
   section. You will see "Desktop Buddy was blocked". Click **Open Anyway**, enter
   your password, then click **Open Anyway** once more.
3. After that it opens normally. You only do this once per version.

Prefer the terminal? This removes the download flag and does the same job:

    xattr -dr com.apple.quarantine "/Applications/Desktop Buddy.app"

On older macOS versions (before 15) you can also right-click the app, choose
**Open**, then **Open** again.

**Windows** ("Windows protected your PC")

1. Run the setup file. The blue SmartScreen box appears.
2. Click **More info**, then **Run anyway**.

If your browser says the file is "not commonly downloaded", choose **Keep** in the
browser's download list first.

## Making a release

Releases are built by GitHub Actions (`.github/workflows/release.yml`). Nothing
is built or published until you push a tag.

1. Change `version` in `package.json` (for example to `0.2.0`) and commit.
2. Tag and push: `git tag v0.2.0 && git push origin main v0.2.0`
3. The workflow runs the tests, builds the macOS and Windows installers, and
   creates a release with both `.dmg` files, the Windows setup, and
   `SHA256SUMS.txt`. The tag must match `package.json`, or the build stops.

## License

MIT. See [LICENSE](LICENSE). Desktop Buddy bundles Electron and Three.js, which are
also MIT-licensed.
