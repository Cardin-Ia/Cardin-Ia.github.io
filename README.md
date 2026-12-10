# cardin-ia.github.io

My portfolio: who I am, what I build, where I've been and where I'm going.

**Live:** https://cardin-ia.github.io

## What's on it

- **A crew of cursors builds the page.** Named cursors drag out frames, type the headings and fade in each section as it scrolls into view. Press `Esc` to skip, add `?nobuild` to the URL, or turn it off from the command menu. It stays off for anyone who prefers reduced motion.
- **Projects in a 3D carousel.** One screen, tipped in 3D, with the next projects stacked behind it. Switching projects tears the screenshot into pixels that scatter and turn gray while the next one condenses out of the cloud. Tall screenshots scroll by themselves, and Animator flips through its drawings. Use the tabs, the arrows, the arrow keys or a swipe; the slideshow waits while you point at it.
- **Pixel jumps.** Long jumps between sections wipe the screen with pixels instead of scrolling past everything.
- **A portrait with an orbit.** The tools I use circle the photo in 3D, passing behind and in front of it; the ring tips toward the pointer.
- **The Campanile, live.** Sather Tower against the real Berkeley sky. The sun and moon sit where they are right now (looking west toward the Golden Gate), and the sky, fog and floodlights follow the time of day. The clock keeps Pacific time, and the bells toll the hour from 8 AM to 10 PM, as the real carillon does. Drag the scene or the timeline to travel through the day, and click the tower to ring the bells. Its layers part as the pointer crosses it.
- **Command menu** (`⌘K` / `Ctrl K` or `/`): jump to a section, copy my email, open my resume or a project, ring the bells.
- Drag-to-select on the background, cards that lean toward the pointer, a live Berkeley clock, an animated timeline and a custom 404 page.
- Everything that moves holds still for anyone who prefers reduced motion.

## Stack

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies beyond Google Fonts.

```
index.html          the page
css/style.css       all styles
js/crew.js          the cursor crew that builds the page
js/site.js          navigation, command menu, selection, clock, timeline
js/campanile.js     the live Campanile scene
js/rift.js          the pixel transitions
js/showcase.js      the projects carousel
assets/             photo, project screenshots, resume, social card
404.html            not-found page
```

## Run it locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```
