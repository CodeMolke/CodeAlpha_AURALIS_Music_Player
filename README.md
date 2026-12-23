# AURALIS — Sound in Motion

**CodeAlpha Frontend Development Internship | Task 4: Music Player using JavaScript**

An original, responsive music player with cinematic startup animation, album-inspired procedural artwork, five original instrumental tracks, playback controls, and an offline-ready collection.

**Project by Shubham Molke.**

## Quick start
1. Extract the ZIP file.
2. Open `index.html` in a recent browser and press Play.
3. For the live spectrum visualizer and reliable browser storage, use a static web server:
   ```sh
   python -m http.server 8080
   ```
   Open http://localhost:8080.

No npm installation, backend, API keys, third-party scripts, or streaming subscription needed.

## Features
- Cinematic record-themed startup animation, with Skip and reduced motion support.
- Five bundled, original stereo MP3 instrumentals, with titles, artist, duration, genre, BPM and key.
- Play/pause, previous/next, seeking, mute, volume, playback speed.
- Queue with shuffle, repeat all, repeat one, and automatic advancement after the current track ends.
- Track waveform based on measured audio amplitude. Live spectrum uses Web Audio on HTTP/HTTPS hosts when supported. Local file playback uses the measured waveform rather than routing the file through Web Audio.
- Favorites, search, collection filters and local music import (files remain in the browser; imported tracks last for the current page session).
- Volume, autoplay and bundled-track favorites saved on the device when localStorage is available.
- Desktop and mobile layouts, keyboard shortcuts, no external visual assets.
- Original procedural cover artwork using CSS.

## Track collection
All five instrumental demos were composed and synthesized specifically for this project. They are short approximately one-minute demos, not commercial recordings.

| Track | Style | BPM |
|---|---|---:|
| Afterglow | Chill electronic | 88 |
| Lunar Bloom | Ambient | 72 |
| Night Drive | Synthwave | 112 |
| Coastline | Lo-fi | 82 |
| Into Orbit | Deep electronic | 104 |

The generation source is included in `tools/generate_music.py`. The resulting MP3s are already included, so there is no need to regenerate them. Regeneration requires Python, NumPy and FFmpeg.

## Controls
| Key | Action |
|---|---|
| Space | Play / pause |
| Left / right arrows | Seek 5 seconds |
| Up / down arrows | Volume ±5% |
| N | Next |
| P | Previous |
| M | Mute |
| F | Favorite current track |
| Escape | Skip intro or close dialog |

Browser media policies require the first playback to be initiated by the user; autoplay refers to advancing the queue, not starting music without a user gesture. Browsers vary in supported imported audio formats. Local imported files are not uploaded.

## Files
```
AURALIS/
  index.html
  css/style.css
  js/tracks.js            Metadata and bundled waveform data
  js/core.js              Queue and playback-independent helpers
  js/app.js               Audio and UI controller
  assets/tracks/          Five original stereo MP3 files
  tools/generate_music.py Original synthesis source
  tests/core.test.cjs     Queue and helper tests
  tests/controller.test.cjs  Mock DOM controller smoke tests
  README.md
```

## Testing
From the AURALIS project directory:
```sh
node tests/core.test.cjs
node tests/controller.test.cjs
```
The tests require Node.js only for development. They test controller state and queue semantics using a mock audio element, not real browser rendering or audio output. All included MP3 files were checked with FFmpeg decoding.

## Deploy
Recommended GitHub repository name: **CodeAlpha_AURALIS_Music_Player**.

Upload the contents of AURALIS to the repository root. Deploy on Vercel, Netlify, or GitHub Pages as static files. Set the publishing directory to the project root, do not configure a backend or build command.

## Notes
This is a private, local-first music player, not a licensed streaming service. Import and play only music you have permission to use. Some browsers block persistent local storage on file URLs; a static server is recommended.
