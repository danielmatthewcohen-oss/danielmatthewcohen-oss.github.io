# Games

All of my browser games in one place, served by GitHub Pages at
https://danielmatthewcohen-oss.github.io/

| Folder | Game | Address |
|---|---|---|
| `chess/` | Chess, explained | https://danielmatthewcohen-oss.github.io/chess/ |
| `skyward/` | Skyward, a tower tycoon game | https://danielmatthewcohen-oss.github.io/skyward/ |
| `nfl-sim/` | Front Office, an NFL league simulator | https://danielmatthewcohen-oss.github.io/nfl-sim/ |
| `perfidy/` | Perfidy, a single-player game of treaties and betrayal in the tradition of Diplomacy | https://danielmatthewcohen-oss.github.io/perfidy/ |

Not a game, but served from here too:

| Folder | Site | Address |
|---|---|---|
| `altam-lab/` | ALTAM study lab, exam prep for SOA ALTAM | https://danielmatthewcohen-oss.github.io/altam-lab/ |
| `sixers-radio/` | Sixers Radio Sync, the radio call lined up with your TV | https://danielmatthewcohen-oss.github.io/sixers-radio/ |
| `local-dogs/` | Local Dogs, dogs up for adoption around South Jersey and Philly | https://danielmatthewcohen-oss.github.io/local-dogs/ |
| `momentum/` | Momentum, science and math practice with simulations, notes and tutor briefs | https://danielmatthewcohen-oss.github.io/momentum/ |

`altam-lab/` is a copy of the study site, which is also a Claude artifact. On GitHub Pages it
saves progress in the browser only, and the Claude grading and tutor buttons stay hidden.
It has its own `sw.js` (separate from the one for the games), which keeps the whole app usable offline.
Its narrated videos are in `altam-lab/videos/`. They play offline once they are saved with the button on the Watch page.

`local-dogs/` reads its list from the `local-dogs-data` branch, which the "Refresh local dogs" Action
rebuilds about every 4 hours during the day. The `dogs.json` in the folder is the starting copy.

`momentum/` is plain HTML, CSS and scripts with no build step. Problems, simulations and lessons for both
subjects are in `momentum/js/`, and the switch at the top of the page changes between science and math.
It saves progress in the browser only, keeps tutor briefs and assignments inside their links, and has
its own `sw.js`.

`perfidy/` is a copy of a game that is also a Claude artifact. Here it saves in the browser only, and the box for
writing letters in your own words stays hidden, because Claude answers those.

`index.html` at the top is the home page that links to each game.
`sw.js` lets every game work offline after it has been opened once with internet.

To add a new game: put it in its own folder, add a card for it to `index.html`,
and add the same one-line `serviceWorker` script the other games have before `</body>`.

The old `skyward` and `nfl-sim` repos are archived; their history lives there.
