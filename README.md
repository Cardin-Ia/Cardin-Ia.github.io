# cardin-ia.github.io

My portfolio: who I am, what I build, where I've been and where I'm going.

**Live:** https://cardin-ia.github.io

## What's on it

- **A crew of cursors builds the page.** Named cursors drag out frames, type the headings and fade in each section as it scrolls into view. Press `Esc` to skip, add `?nobuild` to the URL, or turn it off from the command menu. It stays off for anyone who prefers reduced motion.
- **The Campanile, live.** Sather Tower against the real Berkeley sky. The sun and moon sit where they are right now (looking west toward the Golden Gate), and the sky, fog and floodlights follow the time of day. The clock keeps Pacific time, and the bells toll the hour from 8 AM to 10 PM, as the real carillon does. Drag the scene or the timeline to travel through the day, and click the tower to ring the bells.
- **Command menu** (`⌘K` / `Ctrl K` or `/`): jump to a section, copy my email, open my resume or a project, ring the bells.
- Drag-to-select on the background, a live Berkeley clock, an animated timeline and a custom 404 page.

## Stack

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies beyond Google Fonts.

```
index.html          the page
css/style.css       all styles
js/crew.js          the cursor crew that builds the page
js/site.js          navigation, command menu, selection, clock, timeline
js/campanile.js     the live Campanile scene
assets/             photo, project screenshots, resume, social card
404.html            not-found page
```

## Run it locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```
