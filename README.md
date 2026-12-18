# Desktop Buddy

A small desktop buddy for macOS and Windows. Your hero sits just above your Dock
or taskbar. Pick one from the tray menu:

- **Comet**, a masked flyer
- **Fern**, a gardener with a leaf hood
- **Pixel**, a robot with a screen face
- **Tide**, a diver with a round helmet
- **Ember**, a fox with a scarf
- **Bolt**, a tinkerer with a backpack thruster
- **Nova**, a sky guardian with star-shaped hair
- **Bramble**, a gentle knight with a wooden door for a shield
- **Zip**, a gecko courier

Each waves when it arrives and has its own idle habit.

## Install

Download the installer for your computer from the
[Releases page](../../releases/latest) of this repository:

| Your computer | File |
|---|---|
| Mac with Apple silicon (M1 or newer) | `Desktop-Buddy-<version>-mac-arm64.dmg` |
| Mac with an Intel chip | `Desktop-Buddy-<version>-mac-x64.dmg` |
| Windows 10 or 11 (64-bit) | `Desktop-Buddy-<version>-windows-setup.exe` |

Not sure which Mac you have? Choose Apple menu > About This Mac: "Chip: Apple M..."
means Apple silicon, "Processor: Intel" means Intel. `SHA256SUMS.txt` on the
release lets you check that a download is intact (`shasum -a 256 <file>` on macOS,
`certutil -hashfile <file> SHA256` on Windows).

**macOS:** open the `.dmg` and drag Desktop Buddy to Applications. **Windows:** run
the setup file; it installs for your user only and needs no administrator rights.
Both are unsigned, so your system will warn you the first time. See
[Opening an unsigned app](#opening-an-unsigned-app) below. Desktop Buddy has no
auto-update and makes no network calls of its own; to update, install a newer
release over the old one.

**Settings** are in the tray menu and are remembered after you quit:

- **Pause:** freezes your buddy and stops reminders. Clicks pass through it.
- **Size:** small, medium or large.
- **Speed:** how fast it flies and lands.
- **Reminders on**, and how often.
- **Start at login:** available in the installed app, not when run from source.

Your hero, follow mode and the spot you dropped it are saved too.

**Drag** your hero to move it, or **click** it to get a wave. Only the character
itself catches clicks; the space around it passes them to the app underneath. In
**Stay put** mode it stays where you drop it.
In **Follow cursor** mode it flies ahead of the mouse, so switch to Stay put to
grab it.

**Reminders:** your buddy waves and shows a speech bubble, taking turns between
stretching and drinking water. Set the interval (or turn them off) under
**Reminders** in the tray menu; the default is every 30 minutes. Five minutes
without keyboard or mouse input counts as a break and restarts the count.

What your buddy does:

- **Idle:** stands, breathes, blinks and now and then plays its habit.
- **Follow:** flies beside the cursor (with **Follow cursor** on).
- **Land:** after 4 seconds of a resting cursor, drops onto the Dock or taskbar.
- **Wave:** when it appears, when you pick a hero and when it wakes.
- **Sleep:** after 5 minutes without cursor movement. Move the cursor to wake it. Choose **Follow cursor** in the tray menu to have it
tag along instead. It never takes keyboard focus.

Early version, drawn in 3D with Three.js. More is planned. Animation logic is in `src/renderer/pose.mjs`; each hero is a file in
`src/renderer/heroes/`.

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

Talk to your hero instead of typing. Press a hotkey, say something, press it
again, and your hero answers out loud. Everything happens on your computer:

1. **Listen:** the microphone is open only between your two key presses (at most
   20 seconds), never in the background. The recording is saved to a private
   temporary folder, turned into text by [whisper.cpp](https://github.com/ggml-org/whisper.cpp),
   and deleted straight away.
2. **Think:** the text goes to Ollama (same setup as Chat above), and the reply
   streams into the speech bubble.
3. **Speak:** the reply is read with your system voice (`say` on macOS, the
   built-in speech on Windows).

The hotkey is a press-to-start, press-to-stop key, not "hold to talk". The
framework Electron cannot see when a key is released, and a "hold" key would need
a native keyboard-listening add-on and extra system permissions. Silent or
very short recordings are skipped, because Whisper makes up words for silence.
Pressing the hotkey while your hero thinks cancels the reply, and pressing it while it speaks
starts a new question.

**Setup on macOS**

1. Install whisper.cpp: `brew install whisper-cpp`
2. Download a speech model once (about 150 MB). The setup box prints this exact
   command with the right folder:
   `mkdir -p "$HOME/Library/Application Support/Desktop Buddy/models"` and then
   `curl -L -o "$HOME/Library/Application Support/Desktop Buddy/models/ggml-base.en.bin" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin`
3. Set up Ollama as described under Chat.
4. In the tray menu choose **Voice (local push-to-talk)**, then **Voice on**.
5. The first time you record, macOS asks to allow the microphone. Say yes. If you
   said no, turn it on under System Settings > Privacy & Security > Microphone.
6. Press `Cmd+Alt+B`, talk, press `Cmd+Alt+B` again.

**Setup on Windows**

1. Download `whisper-bin-x64.zip` from the
   [whisper.cpp releases](https://github.com/ggml-org/whisper.cpp/releases) and
   unzip it so that `whisper-cli.exe` is in `%APPDATA%\Desktop Buddy\whisper\`.
2. Save the same speech model as `%APPDATA%\Desktop Buddy\models\ggml-base.en.bin`.
3. Set up Ollama, turn on **Voice on** and press `Ctrl+Alt+B`.

Voice for Windows is written but has not been tried on a real Windows computer.

**Options:** pick another hotkey under **Voice > Hotkey**. To use your own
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
