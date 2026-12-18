# Games

All of my browser games in one place, served by GitHub Pages at
https://danielmatthewcohen-oss.github.io/

| Folder | Game | Address |
|---|---|---|
| `chess/` | Chess, explained | https://danielmatthewcohen-oss.github.io/chess/ |
| `skyward/` | Skyward, a tower tycoon game | https://danielmatthewcohen-oss.github.io/skyward/ |
| `nfl-sim/` | Front Office, an NFL league simulator | https://danielmatthewcohen-oss.github.io/nfl-sim/ |

`index.html` at the top is the home page that links to each game.
`sw.js` lets every game work offline after it has been opened once with internet.

To add a new game: put it in its own folder, add a card for it to `index.html`,
and add the same one-line `serviceWorker` script the other games have before `</body>`.

The old `skyward` and `nfl-sim` repos are archived; their history lives there.
