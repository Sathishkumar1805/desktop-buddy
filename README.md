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

## Run from source

Needs Node.js 22.12 or newer.

    npm ci
    npm start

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
