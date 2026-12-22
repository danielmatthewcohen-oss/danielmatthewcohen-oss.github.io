# Skyward — Tower Tycoon

An original tower-building management game. Build floors, rent offices, sell condos, run elevators and keep your tenants happy as you climb from 1★ to a 5★ landmark.

The tower is a live 3D scene drawn with WebGL 2: furnished rooms, named people, traffic, a river and a city behind it, with day and night, four seasons, rain and snow. Every model, texture and sound is made in code, so there are no image or audio files to load.

## Run it

Serve the site folder (for example `python -m http.server`) and open `skyward/`. It needs a browser with WebGL 2: Safari on iPadOS 15 or later, Chrome, Edge or Firefox. The game saves itself in the browser.

### On an iPad

Open the GitHub Pages address in Safari, then tap **Share → Add to Home Screen**. It opens full screen with its own icon, works offline after the first visit, and keeps your towers on the device. Menu → Save a copy makes a file you can open on another device.

## Controls

| | Touch | Computer |
|---|---|---|
| Move | Drag | Drag, right-drag, arrow keys or WASD |
| Zoom | Pinch, or double-tap | Scroll, or + and − |
| Inspect | Tap a room, elevator or person | Click |
| Build | Pick a room, then tap, or drag to fill a block | Same |
| Move while building | Two fingers | Right-drag |
| Undo | Undo button | Z |
| Speed | Buttons at the top | Space pauses, 1–4 set the speed |

H shows the whole tower, V colors rooms by happiness, G opens the goals, Esc cancels.

## Autopilot and people

- **Autopilot:** the computer builds and runs the tower. It works from the lowest unfinished floor up, fitting rooms around whatever you have built, and adds a floor whenever fewer than 20% of offices and homes are empty. It uses any elevator that can do the job and builds one where none can. Past floor 29 it adds an express elevator and local elevators that start at sky lobbies on floors 30 and 60. It adds cars when queues grow, builds the café, shops, cinema, parking and Sky Garden that each star needs, and reviews prices daily. It keeps $250k in reserve. You can build alongside it, or tap the robot again to take over.
- **Names:** everyone has a name, and so does every business. Tap a person to see where they live or work, what they're doing and their mood, or follow them around. Tenants keep their names across saves.

## How it works

- One tick is 10 game seconds. At normal speed a day lasts about 3 minutes, and about 12 seconds at the fastest. The slow speed takes 18 minutes a day, for watching people walk.
- Workers arrive 7:30–9am, half go to a café for lunch, and they leave 5–7pm on weekdays. Residents commute and shop on weekends. Hotel guests check in in the evening and leave the next morning. Shops, cafés, cinemas and the Sky Garden draw visitors based on population.
- People route across stairs, regular elevators (up to 30 floors) and express elevators (Ground, every 10th floor and their ends), transferring as needed.
- Room types unlock with stars. Offices: Startup and Office (1★), Exec Suite (3★), Corporate HQ (4★, floor 20+). Homes: Studio and Condo (1★), Loft (2★), Penthouse (4★, floor 30+). Hotels: Hotel Room and Family Room (2★), Hotel Suite (3★). Bigger, fancier rooms pay more but fill more slowly, and their tenants' ratings run lower.
- Every room that earns money has High, Medium and Low prices (1.3×, 1× and 0.7× the base). New rooms use your default price for that room type, which starts at High. Change it in the build tray, on the Prices page, or per room by tapping it. Higher prices bring in fewer tenants and customers and lower the rating; lower prices do the opposite. A sold condo's price is locked until it's resold.
- Every trip's waiting time feeds the room's rating. Offices and condos that stay unhappy three days in a row move out.

| Star | Needs |
|---|---|
| 2★ | Population 250 |
| 3★ | Population 1,000, a hotel room, a boutique and a café |
| 4★ | Population 2,200, a cinema and 2 parking garages |
| 5★ | Population 3,500, a Sky Garden (floor 50+) and an express elevator |

## Files

- `index.html`, `css/style.css`: page and interface
- `js/game.js`: the whole game (simulation, elevators, rendering, input, saves)
- `manifest.webmanifest`, `icons/`: home-screen install

## Code

No build step. Plain scripts in `js/`, loaded in this order and sharing one scope, so top-level names must be unique across files:

| File | Holds |
|---|---|
| `sim.js` | The rules: rooms, people, elevators, money, stars, autopilot, saves. Runs without a page. |
| `models.js` | Rooms, furniture, people, cars and trees, built from code |
| `shaders.js`, `gl.js` | Materials, light, weather, and the renderer |
| `audio.js` | Sound effects, city sounds and music |
| `ui.js`, `input.js` | Top bar, build tray, camera, touch, building, minimap |
| `panel.js`, `reports.js`, `menu.js` | Room and person details, charts and goals, menu, photo mode, first steps |
| `main.js` | Startup, the frame loop, and picture quality that adapts to the device |

- `node test/sim.js 160 2` plays 160 days on autopilot and checks the rules. Add `a`, `b`, `c` or `d` to start from a tower built by hand.
- `test/view.html` draws one view of an old saved tower. `test/touch.js` has helpers for checking the page by touch.
- To publish: raise the `?v=` number in `index.html`, keep the file list in the site's `sw.js` current, then push to `main`.
