# Desktop Buddy

A small desktop buddy for macOS and Windows. Your hero sits just above your Dock
or taskbar. Pick one from the tray menu:

- **Comet**, a masked flyer
- **Fern**, a gardener with a leaf hood
- **Pixel**, a robot with a screen face
- **Tide**, a diver with a round helmet
- **Ember**, a fox with a scarf

Each waves when it arrives and has its own idle habit. Choose **Follow cursor** in the tray menu to have it
tag along instead. Clicks pass straight through it, and it never takes keyboard
focus.

Early version, drawn in 3D with Three.js. More is planned. Animation logic is in `src/renderer/pose.mjs`; each hero is a file in
`src/renderer/heroes/`.

## Run from source

Needs Node.js 22.12 or newer.

    npm ci
    npm start

Your choice is not yet saved between launches.

Use the comet icon in the menu bar (macOS) or system tray (Windows) to hide or
quit.

## Test and build

    npm test
    npm run dist:mac   # .dmg for Apple silicon and Intel, in dist/
    npm run dist:win   # Windows installer, in dist/

Pushing a `v*` tag builds both on GitHub Actions and attaches them to a release.

## Opening an unsigned build

The app is not signed with a paid developer certificate.

- **macOS:** open the `.dmg`, drag Desktop Buddy to Applications and try to open it.
  Then go to System Settings > Privacy & Security and click **Open Anyway**.
- **Windows:** in the SmartScreen dialog, click **More info**, then **Run anyway**.
