# Skyward — Tower Tycoon

An original tower-building management game. Build floors, rent offices, sell condos, fill the nights with clubs and theaters, dig fifteen levels down, and keep everyone happy as you climb from 1★ to a 5★ landmark and beyond. There is always something to aim for: titles after the fifth star, short goals, awards, and eight scenarios with medals.

**New here?** Open the menu in the game and tap **What everything is**. It explains every room, rating, star, surprise and strategy, with pictures, prices and a search box. The same guide is here to read as [GUIDE.md](GUIDE.md).

The tower is a live 3D scene drawn with WebGL 2: furnished rooms, named people, traffic, a river and a city behind it, with day and night, four seasons, rain and snow. Every model, texture and sound is made in code, so there are no image or audio files to load.

## Run it

Serve the site folder (for example `python -m http.server`) and open `skyward/`. It needs a browser with WebGL 2: Safari on iPadOS 15 or later, Chrome, Edge or Firefox. The game saves itself in the browser.

### On an iPad

Open the GitHub Pages address in Safari, then tap **Share → Add to Home Screen**. It opens full screen with its own icon, works offline after the first visit (Menu → Play offline shows whether everything is saved), and keeps your towers on the device. Menu → Save a copy makes a file you can open on another device.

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

H shows the whole tower, T sits back and lets the camera tour it, F finds a person or a place, G opens the goals, P the prices, B the build menu, V colors rooms by happiness, Esc cancels.

## Finding your way

- **The desk:** goals, people, business, the city and autopilot are five pages in a column beside the tower (a sheet in portrait, a full page on a phone). The tower keeps running behind them.
- **Guide:** Menu → What everything is. It reads its numbers from the rules, so it is always up to date.
- **Ratings:** happiness, fame, elevator waits, cleanliness, safety and visitors are always on the left. Tap one to see what it means, what helps or hurts it, and what to build. Menu → Ratings card hides them.
- **Needs attention:** problems with the same cause are one line, with the reason ("People wait about 6 minutes. Slowest part: elevator 60F to 87F, 2 cars"), a button that fixes it, and whether autopilot is already on it.
- **Find:** people, businesses, kinds of rooms, floors and elevators, by name or number.
- **Building:** every place a room fits glows while you hold it, and Find a spot flies to the best one.
- **Sit back:** the camera goes round by itself and says who and what you are looking at. Any touch hands it back, and a tap on the caption opens the person or the room.
- **Alerts:** only news you can act on, or that changes money, visitors or the rules, pops up. The rest is in the News on the Today page. Menu → Alerts brings everything back.
- **Welcome back:** a card sums up what changed and what is worth doing next. If autopilot was on, it also earned a little while the game was closed.

## Autopilot and people

- **Autopilot:** tap the robot and the computer builds and runs the tower. It works from the lowest unfinished floor up, fitting rooms around whatever you have built, and puts in elevators, cafés, shops and the rest as each star needs them. You can build alongside it, or tap the robot again to take over. A small drone flies to whatever it is building, and a card says what it is thinking.
- **Strategies:** autopilot knows nine (Balanced, Homes first, Twin towers, Wide and low, Straight up, Grand hotel, Showtime, Deep roots, Full house). Showtime lives off a night out, and Deep roots digs all fifteen levels early on and fills them with places to go out before it goes high. Pick one under Goals → Autopilot, or let it decide.
- **A full tower:** once there is no room for more floors, autopilot keeps improving what is there. It digs all fifteen basement levels, fills the strip behind the elevators, opens sky lobbies on 30 and 60, makes over the weakest wings, adds a second elevator where queues are longest, pays for repairs, and gets ready for the next VIP. It lowers rents when there is money to spare, and swaps the quietest venues for kinds that sell better in that tower. It never replaces a room you placed yourself. From three stars on it also saves up for permits and the lots next door, so it nearly always has a next floor in mind. Its card says what comes next and what it is saving for.
- **Saving up:** big things come out of a savings jar that fills with a share of each day's income, and smaller things are bought in the order the card names them, so what it says it is saving for is what it buys.
- **Learning:** while autopilot is on, it also builds practice towers out of sight. It makes small changes to a strategy, plays 60 days, and a change that looks good has to prove itself on three more towers before it is kept. Results choose which strategy it uses next. The Autopilot page shows the scores, what it has learned and the latest towers. What it learns stays on the device, and practice can be turned off there.
- **Your prices stay yours:** pick a price and autopilot leaves that kind of room alone, until you hand it back on the Prices page.
- **Names:** everyone has a name, and so does every business. Tap a person to see where they live or work, what they're doing and their mood, or follow them around. Tenants keep their names across saves.

## How it works

- One tick is 10 game seconds. At normal speed a day lasts about 3 minutes, and about 12 seconds at the fastest. The slow speed takes 18 minutes a day, for watching people walk.
- Workers arrive 7:30–9am, half go to a café for lunch, and they leave 5–7pm on weekdays. Residents commute and shop on weekends. Hotel guests check in in the evening and leave the next morning. Shops, cafés, cinemas and the Sky Garden draw visitors based on population.
- People route across stairs, escalators, regular elevators (up to 30 floors) and express elevators (Ground, every 10th floor and their ends), transferring as needed. Only staff use the staff elevator. Any elevator can skip floors, and can wait at the top or bottom when idle. Lobbies can also go on every 10th floor, where waiting feels shorter. Rooms can be built behind an elevator, and an elevator can run in front of rooms: the room holds the floor, and the elevator passes in front. Not in lobbies, and not over stairs or another elevator.
- Room types unlock with stars. Offices: Startup and Office (1★), Exec Suite (3★), Corporate HQ (4★, floor 20+). Homes: Studio and Condo (1★), Loft (2★), Penthouse (4★, floor 30+). Hotels: Hotel Room and Family Room (2★), Hotel Suite (3★). Bigger, fancier rooms pay more but fill more slowly, and their tenants' ratings run lower.
- Every room that earns money has High, Medium and Low prices (1.3×, 1× and 0.7× the base). New rooms use your default price for that room type, which starts at High. Change it in the build tray, on the Prices page, or per room by tapping it. Higher prices bring in fewer tenants and customers and lower the rating; lower prices do the opposite. A sold condo's price is locked until it's resold.
- **Loyal tenants:** an office with happiness at 80 or more on a Monday pays 4% more from then on, up to 20%. Below 60 it slips back. Home owners pay a service charge of 2% of the normal price every Monday.
- **VIPs:** the fourth and fifth star hang on one night with a VIP. They give up to 20 points each for how they arrive, their room, the elevators, what they came to see, and how clean and safe the tower is. The fourth star takes 75 points, the fifth 90. If it isn't enough, another one comes a few days later. The VIPs page says what they look for.
- **Helipad:** one on the roof from 3★, at floor 10 or higher. VIPs arrive by air, and charter flights bring rich visitors and a fee.
- **Earthquakes and repairs:** rooms crack and close, elevators can jam, and strong ones start fires. Repairs cost money and crews need hours for each one. Tenants wait four days, then leave. Quake dampers more than halve the damage.
- **Going out:** arcades, bowling, cinemas, theaters, clubs, ballrooms, the pool, the aquarium, the Sky Garden and the observatory bring visitors from the city. Variety makes the tower famous. Films, plays, DJs and bands get old, so change them. Loud places bother homes and hotel rooms next to them.
- **Fame:** how well known the tower is, from 0 to 100. Every place to go is worth some points, one of each kind counts for more than many of the same, and every night fame moves towards the total. It brings visitors, up to more than twice as many, and each level adds a bonus: 12, rooms fill faster; 28, hotel nights +10%; 48, places to go +10%; 70, homes sell for 10% more; 88, sponsors pay every Monday.
- **Big rooms:** cinemas, theaters, ballrooms, the pool, the aquarium, the rink, the Civic Forum, the Sky Garden, recycling, the power plant and the subway are two floors tall. The arena, the observatory and the cavern are three. They need that many free floors above each other, the elevator stops at the lowest one, and they hold more people. Rooms from older saves stay one floor tall.
- **Research:** scientists in Research Labs invent upgrades, three steps for each of ten kinds of room, elevators included. You choose what comes next and set the budget on the Research page. New rooms come with every upgrade, older ones have to be fitted. The city has scientists for one lab at two stars and one more with each star. When everything is invented, the labs sell patents.
- **Staff:** Housekeeping cleans hotel rooms, Security catches thieves and puts out fires, the Clinic looks after the sick, and Recycling keeps the trash down. A room left dirty for days gets pests.
- **Basement:** fifteen levels in three layers: the Concourse (B1 to B4) for going out, food and parking, the Works (B5 to B9) for recycling, power, docks, farms and the subway, and the Deep (B10 to B15) for labs, capsule hotels, the cavern and the vault. A room in its own layer does a quarter better. The Underground Farm adds 20% to what ten cafés, restaurants and food halls earn, Loading Docks up to 25% to sales, a Geothermal Plant (B6 or lower) cuts running costs, and the Vault (B10 or lower) earns from every headquarters, executive suite, penthouse and hotel suite upstairs.
- **Buried finds:** six old things lie in the rock around every tower, in different places each time. Digging one out makes it an exhibit, and each helps for as long as it is open: more visitors, better restaurants, happier families or hotel guests, busier pools and rinks, or faster labs.
- **Light show:** from four stars, lamps on every floor turn the front of the tower into one picture from 8 to 11 PM. Nine pictures, eight colors and your own words, on the City page. Up to 20% more visitors come out for it. It celebrates stars, titles, cups, VIPs and Lantern Night by itself.
- **Families:** homes fill with families, couples, flatmates and pets. Children go to the School (3★), grow up, and may buy a studio of their own. A year lasts 28 days, and a household that outgrows its home moves to a bigger one. The Family Home (3★) has room for five.
- **The city:** the home team plays a season every 28 days, with home games in your Sports Arena (5★). Elections come every eight weeks, with debates in your Civic Forum (5★), and every mayor changes the rules a little. Teams, people and policies are made up.
- **Goals and titles:** a card on screen always shows the big goal and a short one that pays when it is met. After five stars come titles, from Skyline Icon to Living Legend and on from there, and judges hand out awards every two weeks.
- **Room to grow:** from three stars the city sells permits for up to 250 floors and the lots on both sides, up to 424 tiles wide in all. Elevators can be modernized so they keep up.
- **Scenarios:** eight lots with a story, a goal and gold, silver and bronze medals for speed. A medal won without autopilot says so. They use a save slot of their own.
- **Surprises:** banquets, film crews, street festivals, conventions, places that go viral and windfalls; and earthquakes, storms, power cuts, burst pipes, fires and thieves. Menu → Surprises sets how often (Off, Rare, Sometimes, Often), and disasters and crime can be turned off on their own. VIP visits and Lantern Night (every 28 days, 40% more visitors) always happen.
- **How full is it?** Every place to go holds a set number of guests, and turns the rest away. A place that is full can charge more, a half-empty one should charge less, and its panel says so.
- **Money:** a new office pays its first week when it signs. The city buys only so many homes a week at the full price. The bank lends once per star when the money runs out.
- Every trip's waiting time feeds the room's rating. Offices and condos that stay unhappy for three open days in a row move out, sooner when the rent is High.

| Star | Needs |
|---|---|
| 2★ | 300 people |
| 3★ | 1,500 people, a hotel room, a boutique, a café and a Security Office |
| 4★ | 5,000 people, a Hotel Suite, a cinema, 2 parking garages, a Clinic, a Recycling Center and a VIP who gives 75 points |
| 5★ | 10,000 people, a Sky Garden (floor 50+), an express elevator, a Subway Station, a helipad and a VIP who gives 90 points |
| Skyline Icon, the first title | 12,500 people, an Observatory (floor 65+) and a rave review from a VIP |

"People" counts everyone who lives, works or stays in the tower, plus the visitors on a normal day.

## Code

No build step. Plain scripts in `js/`, loaded in this order and sharing one scope, so top-level names must be unique across files:

| File | Holds |
|---|---|
| `sim.js` | The rules: rooms, people, elevators, money, stars, autopilot, saves. Runs without a page. |
| `life.js` | More rules: places to go, fame, visitors, staff, fires, thieves, VIPs, the basement. Runs without a page. |
| `pilot.js`, `start.js` | How autopilot learns: strategies, scoring, practice, and what it knows when first played. Runs without a page. |
| `models.js`, `rooms.js` | Rooms, furniture, people, cars and trees, built from code |
| `shaders.js`, `gl.js` | Materials, light, weather, and the renderer |
| `music.js` | The kinds of music, made note by note while you play |
| `audio.js` | Sound effects and city sounds, and it plays the music |
| `ui.js`, `input.js` | Top bar, build tray, camera, touch, building, minimap |
| `panel.js`, `reports.js`, `menu.js` | Room and person details, charts and goals, menu, photo mode, first steps |
| `brain.js` | Autopilot's memory on this device, background practice, its card and its report |
| `practice.js` | The background worker that plays practice towers (not loaded by the page itself) |
| `events.js` | Surprises: which ones, how often, and what they do. Runs without a page. Practice towers skip it, and the four files below, so training stays comparable. |
| `family.js` | Who lives together, their pets, school, birthdays and moves. Runs without a page. |
| `city.js` | The home team, elections, council votes and the events around them. Runs without a page. |
| `goals.js` | Titles, short goals, awards, permits and land. Runs without a page. |
| `scenarios.js` | The eight scenarios: setup, goal, medals. Runs without a page. |
| `insight.js` | Why a room is unhappy, what fixes it, what needs you first, and where a room fits. Runs without a page. |
| `moments.js`, `tour.js` | The first tenant, new stars and the welcome-back card; and the camera tour |
| `aims.js` | The goal card, the Goals, Trophies and City pages, and the scenario screens |
| `rates.js` | The ratings card on the left and the Ratings page |
| `vips.js` | The VIPs page and the verdict card |
| `buried.js` | What lies in the rock: how the finds and the exhibits look, and digging them out |
| `lights.js` | The light show: the pictures, what is on tonight, and its page |
| `guide.js` | What everything is: the guide in the menu |
| `alerts.js` | The card at the top for offers, damage and news, and the Alerts and Surprises settings |
| `offline.js` | Checks that the whole game is saved on the device, fetches what is missing, and offers to install it |
| `main.js` | Startup, the frame loop, and picture quality that adapts to the device |

- `node test/sim.js 160 2` plays 160 days on autopilot and checks the rules. Add `a`, `b`, `c` or `d` to start from a tower built by hand.
- `node test/rules.js` checks single rules in a few seconds, including opening an old save. `node test/goals.js` does the same for families, the city, goals, land and scenarios, and `node test/insight.js` for reasons, fixes and free spots.
- `node test/names.js` catches what a page of plain scripts trips over: the same top-level name in two files, and files missing from the offline list in the site's `sw.js`. Run it before every release.
- The big surface shader is split into kits (`KITS` in `gl.js`), because Windows took half a minute to compile it in one piece. Plain stand-ins draw the first seconds.
- To train autopilot, serve the site, open `test/train.html`, run `train(6)` in the console and leave it going. `JSON.stringify(book)` then goes into `js/start.js`. `node test/train.js` does the same without a browser.
- Each kind of room has one color, set in `KIND` in `gl.js` and used in the tower, the build menu and the floor map. They were checked for color blindness, so test any change.
- `GUIDE.md` is written by the game itself: run `guideText()` in the console of a new tower and save what it returns.
- `test/view.html` draws one view of an old saved tower. `test/touch.js` has helpers for checking the page by touch.
- To publish: raise the `?v=` number in `index.html`, keep the file list in the site's `sw.js` current, then push to `main`.
