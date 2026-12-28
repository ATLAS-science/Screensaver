# ATLAS science screensaver

**Start the journey: https://atlas-science.github.io/Screensaver/**

A journey over the people and the conferences of science. Every star is a person, every galaxy is a conference,
every line is a joint work. The data comes from the [joint atlas](https://zebozebo702.github.io/Atlas_Science/).

Open the page, choose the settings and press **Start**. It works in any modern browser, on a computer, a phone or a
big screen in a coffee break. Nothing has to be installed.

## What it shows

| Scene | What happens |
|---|---|
| A walk over the co-authors | We fly from co-author to co-author; at every star a card tells about the person |
| The way to a goal | The shortest chain of joint works between two people |
| The wave of handshakes | Co-authors, then their co-authors, and so on: how many people are within reach |
| The time machine | The years run by, and a star flashes when the person has a work in that year |
| From conference to conference | How many people two conferences share (only for the whole atlas) |
| You two should meet | Two active authors with one topic and common co-authors, but no joint work |
| Hall of fame | The five people with the most works (only for one conference) |

A random start is always a person with co-authors, if the conference has any. If you choose an author without co-authors,
the walk goes to other people of the same conference, first of all of the same topic, along a dashed line.

Choose one conference or workshop, and the journey never leaves it. A workshop held inside a conference has its own
committee, so it is chosen separately.

**Keys:** Space: pause, →: next scene, M: sound, Esc: exit. On a phone: tap twice to stop.

**Sound:** a soft passing spaceship during a flight and a hanging chord at a star. The conference gives the key, the
topic the kind of chord, and the years of a person's works the melody. The same person always sounds the same.

## How it loads

The page does not load the whole atlas in one piece. First comes a small index, then one file for every conference
that the journey needs. One conference is usually far below 1 MB. If the whole atlas is larger than 12 MB (compressed), only a
region is loaded: the conferences of the start author and those that share the most people with them. The texts then
say how many conferences are around. Files that were loaded once stay in the browser and also work without internet.

The site is built again every morning from the newest joint atlas, so new conferences appear by themselves.

## Files

- `page/`: the page. `store.js` brings the data, `app.js` shows the scenes, `sound.js` makes the sound.
- `web/`: only for the cloud version: work without internet.
- `tools/get_atlas.py`: copies the joint atlas from its site; `tools/build_data.py`: makes the data from the joint atlas; `tools/build_site.sh`: puts the site together.
- `.github/workflows/site.yml`: builds and publishes the site.
