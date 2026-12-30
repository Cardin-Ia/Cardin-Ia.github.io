# cardin-ia.github.io

My portfolio: who I am, what I build, where I've been and where I'm going.

**Live:** https://cardin-ia.github.io

## What's on it

- **A crew of cursors builds the page.** Named cursors drag out the first screen and type each section's title. Press `Esc` to skip, add `?nobuild` to the URL, or turn it off from the command menu. It stays off for anyone who prefers reduced motion.
- **The Toolbox loads 32 interactive examples into one editor.** Run the original `cardin.py` or pick a key and use View demo. The registry in `js/toolbox.js` uses local sample data and fixed interactions. Reset restores the Python intro.
- **Every section has its own entrance.** Labels decode from random glyphs, paragraphs rise word by word, cards flip up, fan out like a dealt hand or swing in on a hinge, awards zoom in, and the timeline draws itself.
- **A project carousel where every project makes its own entrance.** The projects turn on a 3D coverflow you can drag, swipe, scroll sideways, step through with the arrow keys or let play. Each one arrives in a way that fits it:
  - **Cardly:** a cloud of particles forms the word "Cardly", then morphs into the site.
  - **Pharos:** a lighthouse beam introduces Wick, Gus, Pinch and Bob. The animation uses the [original Three.js models](https://github.com/Cardin-Ia/pharos/tree/1583376/src/buddies) rendered offline, followed by a browser recording with Pharos demo data. Open [the Pharos slide](https://cardin-ia.github.io/?project=pharos#work).
  - **Airshed:** wisps of smoke rise from a valley, curl at different depths and lift away to reveal the live air quality map.
  - **Calyx:** characters rain down, settle into an ASCII flower and resolve into the garden.
  - **Nullverse:** lyrics type themselves out as code to a waveform, then glitch into the studio.
  - **Cold Mail:** envelopes fly in, land in a grid and open into the screenshot.
  - **Animator:** its real Gleam drawing code types itself out, runs, and a pen traces the drawing before the colour floods in.
  - **MonkeyNotes:** its HTML is typed live while the page builds itself block by block.
  - **Future Investors Club:** a stock chart rallies across the window and lifts the screenshot with it.
  - **Eco Clean:** a cleaning cursor wipes murky water off the screen, and the water ripples under your pointer afterwards.
  Once a project lands, its window plays a recording of the real site in use: Cardly's study cards flipping and its AI tutor answering, Cold Mail's inbox being filtered and searched, Animator's drawings moving, MonkeyNotes being typed, and Eco Clean's service tabs and before/after sliders. The slideshow moves on when a recording ends, and hovering a project link previews the site or repo.
- **Pixel jumps.** Long jumps between sections wipe the screen with pixels instead of scrolling past everything.
- **A portrait with an orbit.** The tools I use circle the photo in 3D, passing behind and in front of it; the ring tips toward the pointer.
- **The Campanile, live.** Sather Tower against the real Berkeley sky. The sun and moon sit where they are right now (looking west toward the Golden Gate), and the sky, fog and floodlights follow the time of day. The clock keeps Pacific time, and the bells toll the hour from 8 AM to 10 PM, as the real carillon does. Drag the scene or the timeline to travel through the day, and click the tower to ring the bells. Its layers part as the pointer crosses it.
- **Command menu** (`⌘K` / `Ctrl K` or `/`): jump to a section, copy my email, open my resume or a project, ring the bells.
- **Scroll and pointer touches.** The first screen tips away in 3D as you scroll, each section's title hands off to the next, a chapter counter rolls to the section you're in, the About text lights up word by word as you read, titles lean toward the pointer, buttons fill from where the pointer enters, and grids skew slightly with scroll speed.
- Drag-to-select on the background, cards that lean toward the pointer, a live Berkeley clock, an animated timeline and a custom 404 page.
- Reduced motion skips the build and camera transitions and starts the drawing paused.

## Interactive studio

Open **Explore the studio** or use the command menu. Direct links include `?studio=desk`, `?studio=tower`, `?studio=animator` and `?studio=music&bell=Love+Sosa#campanile`. Sound starts with a visitor action.

- The desk and Sather Tower are procedural Three.js models. The bell display groups 61 pitches in five tiers for visibility. The tower, clock and illustrated panorama share the Berkeley time control. The weather layer uses [Open-Meteo](https://open-meteo.com/) with fixed Berkeley coordinates. If the request fails the sky still follows the local solar cycle.
- A shared Web Audio clock drives the songbook and bell highlights. Keyboard recordings store note events for the current page visit. Collected badges stay in local storage.
- The 32 keys in the toolbox use [Devicon](https://github.com/devicons/devicon) artwork (MIT license in `assets/skills/devicon-LICENSE.txt`), [Simple Icons](https://simpleicons.org/) and custom SVGs. The California map is drawn from the U.S. Census Bureau’s 2023 cartographic boundary files for [states](https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_state_500k.zip) and [counties](https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip).
- The Campanile loads in Education and uses a 16-frame turntable on devices without WebGL 2. Open `?studio=desk&detail=belt` for the karate uniform.
- **Under the hood** follows the selected carousel slide. Open `?studio=cardly`, `?studio=mail` or `?studio=animator` to jump to a specific demo. Switching slides keeps the current code and settings in memory.
- The Animator playground runs the interpreter from [my Animator project](https://github.com/Cardin-Ia/animator/tree/dcfa0a3) in a worker with a four-second execution limit. The Cardly and Cold Mail diagrams run local simulations with sample data.
- Three.js r180 and Skulpt 1.2.0 (including its sys module) load on demand. Their notices are in `js/vendor/`. Rendered stills and object buttons keep the scenes accessible without WebGL 2.

## Stack

Static HTML, CSS and JavaScript. GitHub Pages can serve the checked-in files directly.

```
index.html          the page
css/style.css       portfolio styles
css/studio.css      studio and scene controls
js/studio.js        dialog navigation and command menu entries
js/details.js       map, badges, inspector and Easter eggs
js/models.js        3D models, camera and lighting
js/music.js         songbook, visualizer and keyboard
js/playground.js    code editor and architecture simulations
js/ink.js           Animator canvas drawing functions
js/crew.js          the cursor crew that builds the page
js/site.js          navigation, command menu, selection, clock, timeline
js/campanile.js     the live Campanile scene
js/rift.js          the pixel transitions
js/entrances.js     the ten project entrances (canvas)
js/carousel.js      the project carousel, link previews
js/motion.js        scroll and pointer motion: hero exit, handoffs, chapter counter, highlight, magnetic titles, button fill, skew
js/fx.js            the section entrance transitions
assets/             photo, project recordings and posters, resume, social card
404.html            not-found page
```

## Run it locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```
