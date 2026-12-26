# Prial: three card brag for phones

2 to 8 players, any mix of people and bots. Play chips only.

## For people you know: a private web link

Run Prial at its own web address and send the link round. Friends tap it, type a name and sit down.
Nobody needs an account. On Android, Prial offers an **Install** button and then behaves like any other app;
on an iPhone it is Share, then Add to Home Screen.

**On Render (free, no card):** put this folder in a GitHub repository, then open

    https://render.com/deploy?repo=https://github.com/EveryDeskStudios/playprial

`render.yaml` holds all the settings. The free plan sleeps after 15 idle minutes, so the first person in
waits up to a minute; the game says so while it waits. Any host that runs Node or Docker also works.

**On your own computer, for people on the same Wi-Fi:** install Node 22 or newer (nodejs.org), then in this folder

    npm install
    npm start

and open the "Phones on Wi-Fi" address it prints on each phone. (Installing as an app needs a proper `https://` address.)

Good to know:
* Anyone with the address can open a table of their own, but needs your link or code to sit at yours.
* The server deals, so no player's phone can see anyone else's cards.
* If a phone loses its connection, the seat is kept for about a minute.
* Tables live in memory: restarting the server closes them.
* Rude and hateful names are refused, disguised ones too. The word list is in `www/js/names.js`, in rot13.
* Search engines are asked not to list the address. Set `PUBLIC=1` to allow it.
* Other settings: `PORT`, `TURN_MS` (turn clock, default 20000), `MAX_ROOMS` (default 500).

## For the app stores

The `android` and `ios` folders are app projects around the same game. They have not been built yet.

1. Put your web address in `www/js/config.js`: `export const SERVER = 'wss://your-address';`
2. Change `com.example.prial` to your own permanent app ID: in `capacitor.config.json`, in `android/app/build.gradle`
   (`namespace` and `applicationId`) plus the Java package folder, and in Xcode under Signing & Capabilities.
3. Install Node 24 or newer and run `npm install`, then `npm run sync`.
4. **Android:** install Android Studio, `npm run android`, press Run. For the Play Store: Build, Generate Signed App Bundle.
   **iPhone:** on a Mac with Xcode, `npm run ios`, choose your team, press Run.

Both stores treat this as simulated gambling: expect an adult age rating.

## The animals

Twelve characters, modelled in code and rendered with Blender's Cycles. Each has two pictures in `www/img`: the portrait,
and a patch with the eyes shut for blinking and sleeping. To change one, edit its function in `art/cast.py`, then (Python 3.13):

    pip install bpy==5.2.6 numpy scipy scikit-image opencv-python-headless pillow
    cd art
    OUT=renders RES=672 SPP=48 python cast.py fox fox:shut
    OUT=renders python medal.py fox

A portrait takes one to five minutes on an ordinary computer. No two players at a table get the same animal.

## House rules used

* Prial of threes is top, then aces down to twos. Then running flush, run, flush, pair, high card. A-2-3 is the best run.
* Blind bets cost half. You may look only on your turn. A raise is limited to the size of the pot and to 50 antes.
* Seeing needs two players left and costs double. Equal hands: whoever paid to see loses. You can't see a blind man.
* Everyone folds to a blind player: the pot stays, and the hand is retained alongside a new one.
  If both hands are still unseen at a showdown, the better one plays (this table's ruling).
* Can't afford the bet: cover the pot. Several players can cover; each cover seals its own pot.
* Knockout: one stack each, the ante goes up by its starting amount every hand, last player left wins.
* 20 seconds to stay in or fold, or you fold. Against the bots the clock stops while the rules or menu are open.
* Latecomers take over a bot's chips until the first knockout, then watch until the next game.
* If everyone folds to a blind player who couldn't pay the next ante, they take the pot instead of it carrying over.
* No shuffling until a prial is shown, or shuffle every hand if you prefer.

## What is where

    www/js/engine.js   rules and bots        www/js/scene.js   the 3D table
    www/js/host.js     runs a live table     www/js/art.js     cards, chips, baize, carpet
    www/js/net.js      online connections    www/js/main.js    screens and buttons
    www/js/faces.js    who's who of animals  www/js/names.js   keeps rude names out
    art/               the animals' models
    server/server.js   the game server       test/             npm test, npm run test:phones

Libraries: three.js (MIT), Capacitor (MIT), ws (MIT). Animals made with Blender for this game. Fonts: Alfa Slab One and Figtree (SIL Open Font Licence).
