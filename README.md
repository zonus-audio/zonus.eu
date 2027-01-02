# zonus.eu

The website of [Zonus](https://github.com/zonus-audio/zonus), a DAW for audio and MIDI on macOS, Linux and Windows. In English, German and Slovak.

A bug in Zonus or an idea for it belongs in the [issues of Zonus](https://github.com/zonus-audio/zonus/issues/new/choose). The issues here are for the website: a wrong text, a bad translation, a page that does not work.

## Building

A static site with no dependencies. Needs Node 21.2 or newer.

```bash
node build.mjs   # writes dist/
node check.mjs   # links, anchors, files, ids and missing values in dist/
node tools/indexnow.mjs changed   # optional: the addresses whose page differs from the published one
node tools/releases.mjs   # optional: the published versions into src/content/releases.json (do not commit it)
```

| Path | What it holds |
| --- | --- |
| `src/content/features.mjs` | The one feature inventory. The catalogue and the roadmap both read it. |
| `src/content/devices.mjs` | The 50 devices and the Z-FX package. |
| `src/content/docs.mjs` | The long pages: the Drum Kit and how to prepare kits. Its first lines explain the blocks. |
| `src/content/issues.mjs` | Approved known issues. Empty until the first ones are approved. |
| `src/content/ui.mjs` | All other copy in the three languages. The build fails when their keys differ. |
| `src/content/config.mjs` | Addresses outside the site: the repository, its issue forms and private security reports. Also the public IndexNow key. |
| `src/content/releases.json` | The versions, written by `tools/releases.mjs`. Empty in Git; the publishing workflow fills it. |
| `src/content/song.json` | What the drawings play: the loudness of three bands and the notes, written by `tools/shots/score.py` from the audio example. |
| `src/site.css`, `src/site.js` | Styles, and the menu, languages, picture viewer and catalogue filters. |
| `src/motion.js` | The loop behind every moving drawing, the waves, and the switch that stops them. On every page. |
| `src/home.js` | The home page: the wave that becomes the icon, the road of notes, the player, the mixer's looks. |
| `src/library/packages.list` | The signed list of packages that Zonus's Library reads, served as it is at `/library/packages.list`. Made and signed in the repository of Zonus, never edited here. Not there until the first packages are published. |
| `demo/` | The demo projects, to open in Zonus. Not part of the published site. |
| `tools/shots/` | What made the demo session, the pictures and the audio. |

## Publishing

`.github/workflows/pages.yml` publishes the site on GitHub Pages after a push to `main`, by hand, and once a day, so a new release appears within a day; start the workflow by hand to show it at once. GitHub stops the daily run after 60 days without a commit. Links start at `/`, so the site must be served from the root of its domain.

A file of a release is offered when its name says the system: `macos` or `.dmg`, `windows` or `.exe`, `linux` or `.AppImage`; `source` is the source archive, and checksums are left out. The download buttons take the newest stable version, or the newest beta while there is none.

A version with 100 downloads or more shows their number, in total and by system, and so does the sum of all versions (`downloadsFrom` in `build.mjs`). GitHub counts them for each file of a release; the source archive is left out. A release or a file deleted on GitHub takes its downloads out of the sum. The numbers are as old as the last publishing.

## The Library

Zonus asks for `/library/packages.list` when someone opens *Available* in its Library. The packages themselves are in the releases of `zonus-audio/library`.

- The list is signed. `check.mjs` refuses one that no key in `libraryKeys` (`config.mjs`) has signed, so the published one stays as it was. Only public keys belong there.
- `.gitattributes` keeps Git from changing its line endings, which would make the signature wrong.
- Publish the packages first and the list after them: everything it names has to be there.

## Search engines

- `robots.txt` allows everything and names `sitemap.xml`, which lists every page in the three languages.
- `seo` in `ui.mjs` is a page's whole title in the browser and in search results; `title` is its short name. `check.mjs` refuses two pages with the same title.
- The home pages describe Zonus as a schema.org `SoftwareApplication`, with the version the download buttons offer. No ratings: there are none.
- After publishing, the workflow sends the changed pages to [IndexNow](https://www.indexnow.org/), which passes them to Bing, Seznam, Yandex and others. New versions of scripts and styles and new download numbers alone do not count as a change. The key is public by design; the site serves it at `/<key>.txt`.
- Google does not take part in IndexNow. It reads the sitemap, which is submitted by hand in Search Console.

## Design

- The ground is sand, `#efe7da`, close to that of Zonus's icon. Orange is only an accent: the arc, the heart of the waves, the play button.
- One piece of music drives the drawings. The wave is the real loudness of the audio example in three bands; the road shows its real notes and follows the player. Before it is played, a silent clock runs them.
- On the home page the wave bends into the knob of the icon as the page scrolls, and the knob opens onto the Zonus window. The four workflows are cards in muted colours. The other pages get only a thin wave in the header, so that reading stays calm.
- Behind the headline of the home page the Zonus window flies in from far away and stays there, tilted and faint, so that the text keeps its contrast. Phones get the small `session-far` picture, the whole window at 900 px.
- The waves grow under the pointer or a finger.
- **Pause the animation** stops everything that moves by itself, on every page; the choice is kept in local storage. With reduced motion set in the system nothing moves by itself and the home page is laid out without pinned parts. Screens lower than 600 px get the same layout.
- The site loads nothing from other hosts and sets no cookies. The chosen language and the animation switch are kept in local storage.
- A visitor whose browser prefers another language gets a suggestion, never a redirect.
- Without scripts all content is there, without the drawings.

## Demo projects

- The music is Grieg, *Anitra's Dance* (op. 46 no. 3), from [Mutopia no. 281](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=281), typeset by Deborah Lowrey, public domain. The arrangement is by `gen_grieg.py`; every part plays FM Six.
- *Night Signal* is synthesised for this site by `song.py`. No recordings or projects of other people are used.
- Pictures are rendered by the Zonus interface itself through a test harness. The before and after audio comes from Zonus's own offline renderer, matched in loudness.

Files:

- `demo/Anitras Dance.zproj`: the Grieg session of the main pictures. Bars 1 to 23 are the audio example; bypass the effects, keeping FM Six, to get its other half.
- `demo/Night Signal.zproj`: the recordings behind the pictures of takes and warp, about 37 MB with its audio.
- `demo/anitrasdance.mid`: the Mutopia notes. `demo/levels.json`: the measured balance.

Both projects are written by the scripts below, so running those again does not keep edits made in Zonus.

## Remaking the pictures

`SITE_SHOTS` is a work folder with a clone of the DAW in `zsrc/`. `ZONUS_SRC` names a checkout of the DAW built with `rs/scripts/build.sh`. Apply `zonus-harness.patch` to the clone and `zonus-ui-snapshot.patch` to its `zonus-ui` checkout, then (Python with numpy, scipy and Pillow):

1. `song.py` and `gen.py` make Night Signal: `EXPAND=1` for `demox.zproj`, `WARP=1` for `demow.zproj`.
2. Copy `anitrasdance.mid` and `levels.json` from `demo/` into `$SITE_SHOTS/grieg/`. With `ORACLE` naming Zonus's `oracle` tool, `levels.py` measures the parts again if they changed, then `gen_grieg.py` makes `grieg.zproj`. `EXCERPT=1`, with and without `DRY=1`, makes the two projects of the audio example; `audio.py` matches their loudness and writes the waveforms.
3. `shoot.py` renders the shots listed in `shots.py`, `pictures.py` crops them into `src/img`, and `site_img.py` does the device editors.

4. `features.py` takes the small pictures of the features page: `features.txt` says how each is reached and cropped, `features_driver.rs` is the test that follows it inside Zonus. Its head says how to set it up; it needs only Python and a browser. `src/img/f-<feature id>-<width>.webp` shows up at that feature without further changes.

The scripts were written for one session: read them first, they expect the layout they were made in.

The two patches and `features_driver.rs` change Zonus and its interface library, and carry the licences of those projects. The typeface Inter is under the SIL Open Font License (`src/fonts/Inter-LICENSE.txt`).
