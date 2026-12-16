# Burger Bits

Built by gabe maxxing · An independent Paris fan project. No affiliation, checkout or connection to restaurant infrastructure.

[Build a burger](https://corvus-burger-bits.vercel.app/) · [Screen mode](https://corvus-burger-bits.vercel.app/screen.html) · [中文](https://corvus-burger-bits.vercel.app/?lang=zh) · [Français](https://corvus-burger-bits.vercel.app/?lang=fr) · [Nederlands](https://corvus-burger-bits.vercel.app/?lang=nl)

![Which burger would you order?](share.png)

## On a Mac

Unzip the bundle and open index.html or screen.html in a browser. No setup is required. The demo has English, French, Dutch and Simplified Chinese controls. On screen, use 1–3 to select a recipe, arrows to cycle and P to pause. The optional fullscreen button depends on browser support.

Run the following inside the unzipped folder. The first command only displays a public challenge as text. It never feeds commands to a shell. The second runs offline. The last asks an already installed local Ollama text model to choose one of five recipes. It reads no remote instructions.

```sh
curl -fsS https://corvus-burger-bits.vercel.app/round.txt
sh burger.sh @gabe-maxxing
sh ollama-burger.sh auto nl
```

With a running Ollama installation, use the exact installed tag instead of auto to pick a specific model. For example, use `sh ollama-burger.sh mistral:7b fr` if that tag appears in `ollama list`. The selection uses the loopback interface and accepts one digit. A missing model, unsupported capabilities or invalid response produces the explicitly labeled 0xC0DE fallback. No models are downloaded. The terminal recipe is English. The model question and status support en, fr, nl and zh. The terminal uses ASCII handles. The web version also accepts Chinese names.

## Encoding

Bits 17, 16 and 15 select a second patty, bacon and cheese. Bits 0 through 14 follow the French [toppings list](https://www.fiveguys.fr/menu/garnitures-des-burgers-hot-dogs-et-sandwichs/). The eight [burger bases](https://www.fiveguys.fr/menu/menu-burger-hamburgers-cheeseburgers-et-plus-encore/) and 15 independent on/off choices give 262,144 codes. This model excludes preparation variants and amounts.

A handle hashes locally into an 18-bit value. Share links carry only a recipe code and language. The counter measures unique recipes in the current page session. Ping makes one manually requested same-origin HTTP read of pong.txt. No ad tracking, checkouts, user accounts or global leaderboard.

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

Serve only the six site files index.html, screen.html, robots.txt, round.txt, pong.txt and share.png. The two shell scripts and virtual machine files are local companions.
