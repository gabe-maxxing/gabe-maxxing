# Burger Bits

Built by gabe maxxing · An independent Paris fan project. No affiliation, checkout or connection to restaurant infrastructure.

[Build a burger](https://gb18bits.vercel.app/) · [Screen mode](https://gb18bits.vercel.app/screen.html) · [العربية](https://gb18bits.vercel.app/?lang=ar) · [Русский](https://gb18bits.vercel.app/?lang=ru) · [中文](https://gb18bits.vercel.app/?lang=zh) · [Français](https://gb18bits.vercel.app/?lang=fr) · [Nederlands](https://gb18bits.vercel.app/?lang=nl)

![Which burger would you order?](share.png)

## From Place de la République, Paris

[Go to the atlas](https://gb18bits.vercel.app/atlas.html) or open atlas.html in your browser. The heatmap groups discoveries by eight bases and zero to fifteen toppings. Each row, from top to bottom, follows bits 17–15, from 000 to 111. Coverage is based on unique codes. The country map shows verified votes, including repeats, by approximate network country. Unknown locations stay unassigned. Lines show the link to the project’s starting point, not user journeys. No precise visitor location is required. The Atlas refreshes once per minute while visible. Source geometry from Natural Earth and country centers from Google DSPL.

[Find a Five Guys in Paris](https://gb18bits.vercel.app/atlas.html#near) sorts eleven Paris locations from the official directory by approximate straight-line distance. The device computes distances locally when the user requests location access. Store names and route destinations come from the public Five Guys Paris directory. The schematic is for choosing a destination. Route availability depends on each external navigation app. Outside Paris use the global search links.

[Genghis Gabe](https://gb18bits.vercel.app/genghis.html) is an original four-patty fan recipe with bun, lettuce wrap, bowl and rice bowl views. The egg and extra portions put it outside the 18-bit challenge. All the cards are for sharing, with no checkout.

## On a Mac

[Download b.zip](https://gb18bits.vercel.app/b.zip), unzip it and open `BurgerBits-Mac`. Double-click `index.html` for the burger builder or `screen.html` for the slideshow. Both work without a server. The demo has English, French, Dutch, Simplified Chinese, Arabic and Russian controls. On screen, use 1–3 to select a recipe, arrows to cycle and P to pause. The optional fullscreen button depends on browser support.

### Read-only recipe library

If you unzipped the file in Downloads, run these commands in Terminal.

```sh
cd ~/Downloads/BurgerBits-Mac
python -B serve.py
```

Open [the recipe library](http://127.0.0.1:8080/library) on that Mac. Click a recipe to load it in the builder. Keep Terminal open and press Control-C to stop the server. If your Mac has only `python3`, use `python3 -B serve.py`. The viewer uses the standard library only. It was tested with Python 3 on Linux. Compatibility with older OS X and Python 2.7 is unverified.

The viewer listens only on `127.0.0.1:8080`. It reads files at startup and accepts only GET and HEAD requests. It never writes to the folder or syncs with GitHub.

### Update the recipes

1. Open [burger-bits/recipes.json](https://github.com/gabe-maxxing/gabe-maxxing/blob/codex/burger-bits/burger-bits/recipes.json) in `gabe-maxxing/gabe-maxxing`. Check that you are on `codex/burger-bits` and select the pencil to edit.
2. Keep the JSON array between 1 and 128 entries. Each entry has only an ID and a name, like `{"id":"0xBEEF","name":"Hot Stack"}`. Use a unique code copied from the builder and a name of 1–40 letters, digits, spaces or hyphens. Start with a letter or digit and omit trailing spaces.
3. Commit to `codex/burger-bits`. Review the committed file, download its raw JSON and replace **only** `BurgerBits-Mac/recipes.json` with that copy. Stop and restart the viewer, then reload the library. Existing downloads update only when you replace the file.

### Terminal extras

Run the following inside the unzipped folder. The first command only displays a public challenge as text. It never feeds commands to a shell. The second runs offline. The last asks an already installed local Ollama text model to choose one of five recipes. It reads no remote instructions.

```sh
curl -fsS https://gb18bits.vercel.app/round.txt
sh burger.sh @gabe-maxxing
sh ollama-burger.sh auto nl
```

With a running Ollama installation, use the exact installed tag instead of auto to pick a specific model. For example, use `sh ollama-burger.sh mistral:7b fr` if that tag appears in `ollama list`. The selection uses the loopback interface and accepts one digit. A missing model, unsupported capabilities or invalid response produces the explicitly labeled 0xC0DE fallback. No models are downloaded. The terminal recipe is English. The model question and status support en, fr, nl, zh, ar and ru. The terminal uses ASCII handles. The web version also accepts Chinese names.

## Encoding

Bits 17, 16 and 15 select a second patty, bacon and cheese. Bits 0 through 14 follow the French [toppings list](https://www.fiveguys.fr/menu/garnitures-des-burgers-hot-dogs-et-sandwichs/). The eight [burger bases](https://www.fiveguys.fr/menu/menu-burger-hamburgers-cheeseburgers-et-plus-encore/) and 15 independent on/off choices give 262,144 codes. This model excludes preparation variants and amounts.

A handle hashes locally into an 18-bit value. Share links carry only a recipe code and language. The offline counter shows unique recipes in the current page session. Online, Ping makes one manually requested same-origin HTTP read of pong.txt.

## Worldwide scoreboard

The online board reports unique submitted combinations out of 262,144, the percentage found, remaining recipes, all submissions, new finds today (UTC), and up to three favorites. Votes require a one-use four-digit visual check and expire after two minutes. Each browser can count a given burger once per UTC day. The global total counts it once ever. Offline builds and page views never become votes. The first tally begins at launch.

The Cloudflare Worker uses a random browser ID and keyed IP digests for cooldowns. Both steps count toward 12 requests per browser and 60 per IP per minute. A repeated burst can double a 30-second cooldown up to 8 minutes. This limits bots but cannot guarantee a human visitor. No MAC address or handle is sent. The server sends only aggregate progress to PostHog EU when the daily count is first read and after each confirmed submission. The event name is burger_bits_progress. The app does not use session replay or tracking pixels.

## ScreenOS for a local virtual machine

The ScreenOS directory contains an experimental BIOS slideshow in 16-bit x86 assembly. It rotates three 320 × 200 VGA cards every eight seconds. Keys 1–3 select and Space pauses. No network, filesystem or installation is required. Keep it in a VM. For the modern Mac display version, open screen.html.

The ZIP includes ScreenOS.img. To reproduce it from the GitHub source on Linux with Python 3 and GNU binutils, run these commands from the burger-bits directory.

```sh
python3 ScreenOS/build.py
python3 ScreenOS/test.py
```

Optional VM preview on a system with QEMU installed

```sh
qemu-system-i386 -accel tcg -nic none -drive file=ScreenOS/ScreenOS.img,if=floppy,format=raw,readonly=on -boot a
```

The build and simulated sector reads were checked. Booting in QEMU and inference on physical Mac hardware remain unverified.

## Static deployment

The public demo uses `index.html`, `screen.html`, `robots.txt`, `round.txt`, `pong.txt` and `share.png`. Distribute the Mac bundle as `b.zip`. Keep the viewer, shell scripts and virtual machine files inside the download.
