<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/title-dark.svg">
  <img src="docs/title-light.svg" width="100%" alt="PUNCHCARD, written in the holes of a punch card. An unofficial KDE Plasma widget for T3 Code.">
</picture>

### Your coding agents punch in here.

Punchcard is a widget for KDE Plasma. It reads the history that [T3 Code](https://github.com/pingdotgg/t3code) keeps on your computer and turns it into a card for your desktop or your taskbar: your main model, how many agents work at once, your busiest hour, your prompts and your active days.

**Unofficial.** Punchcard is not affiliated with, endorsed by or maintained by T3 Tools, Inc.

**[Install](#install)** · [The card](#what-the-card-says) · [Desktop](#on-the-desktop) · [Taskbar](#in-the-taskbar) · [More computers](#more-than-one-computer) · [Privacy](#what-it-reads)

<!-- "scheme:dark" without a space: GitHub's theme switch rewrites "scheme: dark" and would show the still picture to everyone -->
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme:dark)" srcset="docs/still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/film-dark.webp">
  <img src="docs/film-light.webp" width="100%" alt="A click on the small tiles in the taskbar opens the whole card, and another click closes it">
</picture>

<sub>Recorded on Plasma 6.8. The numbers in all these pictures are made up.</sub>

## Install

You need KDE Plasma 6 and [Node.js](https://nodejs.org) 22.16 or newer.

```sh
curl -LO https://github.com/schpeterzon/punchcard/releases/latest/download/punchcard.plasmoid
kpackagetool6 --type Plasma/Applet --install punchcard.plasmoid
```

Then right-click the desktop, choose **Add or Manage Widgets…** and drag **Punchcard** to the desktop or into the taskbar.

Without a terminal: download `punchcard.plasmoid` from the [latest release](https://github.com/schpeterzon/punchcard/releases/latest). In the list of widgets, choose **Get New Widgets**, then **Install Widget From Local File…**

## What the card says

<img src="docs/tile-model.svg" align="left" width="400" alt="My main model: Opus 5.5 for 54 days, this week Sonnet 5.6. Below it, one bar for each of twelve weeks in the colours of Claude, Codex, Gemini and OpenCode">

**Your main model** is the one you used most on the most days, here on 54 of them. If another one leads this week, it stands in brackets.

Each bar is one of the last twelve weeks, and each colour is a maker's share of it. A week with fewer than eight prompts gets no bar.

In your first two weeks there is one bar per day instead, and a day needs three prompts.

<br clear="all">

<img src="docs/tile-agents.svg" align="left" width="400" alt="7 agents at once, with one bar per day for the last 30 days, and 3 now">

**Agents at once** is the most that worked at the same moment in the last 30 days, with one bar for each day. On the right you see how many are working now.

<br clear="all">

<img src="docs/tile-hour.svg" align="left" width="400" alt="9 PM, my busiest hour, with one bar for each hour of the day">

**Your busiest hour** is the one in which you typed the most prompts, counted from your very first day. One bar for each hour, and the best one is violet.

<br clear="all">

<img src="docs/tile-prompts.svg" align="left" width="400" alt="1,169 prompts, 146 of them this week, and 42 prompts in one thread">

**A prompt** is something you typed. Commands, scheduled tasks and prompts written by agents don't count. Beside the total: your longest thread.

<br clear="all">

<img src="docs/tile-days.svg" align="left" width="400" alt="102 active days, with one square per day, darker for busier days">

**A day** starts at 6 AM, so a late night belongs to the evening before. The squares are your last 18 weeks, and a darker one is a busier day.<br clear="all">

## On the desktop

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/desktop-dark.webp">
  <img src="docs/desktop-light.webp" width="100%" alt="A Plasma desktop with a wide card, an upright card and the tiles in the taskbar">
</picture></p>

Press and hold the card to change its size. Make it taller than it is wide and it turns into the upright version.

On a bright wallpaper the title can be hard to read. Press and hold the card and choose **Show Background** in the bar beside it.

## In the taskbar

The same widget is a row of four tiles there. A click on them opens the whole card.

<table>
  <tr><td width="140"><img src="docs/bar-model.svg" height="30" align="absmiddle" alt="Sonnet 5.6"></td><td>the model you used most in the last seven days</td></tr>
  <tr><td><img src="docs/bar-working.svg" height="30" align="absmiddle" alt="3 working"></td><td>agents at work right now</td></tr>
  <tr><td><img src="docs/bar-fortnight.svg" height="30" align="absmiddle" alt="14 small bars"></td><td>your prompts in the last 14 days, with today in violet</td></tr>
  <tr><td><img src="docs/bar-today.svg" height="30" align="absmiddle" alt="18 today"></td><td>your prompts today</td></tr>
</table>

Little room? With **Numbers without words** in the settings, only <img src="docs/bar-small.svg" height="30" align="absmiddle" alt="3 and 18"> stay. In a taskbar at the side of the screen, the tiles stand on top of each other.

## Settings

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/settings-dark.webp">
  <img src="docs/settings-light.webp" width="680" alt="The settings: title, taskbar numbers without words, count again every 5 minutes, also count other computers">
</picture></p>

Right-click the widget and choose **Configure Punchcard…** for all of this. **Count again now** is in the same menu. If you add Punchcard more than once, each one has its own settings.

## More than one computer

<img src="docs/computers.svg" width="100%" alt="The cards of a laptop, a desktop and a server add up to one card with the holes of all three">

T3 Code keeps a separate history on every computer. To add them up, write the names of the other computers into **Also count**, with a space between them.

It has to be a computer that `ssh NAME` opens from your terminal without a question. It needs Node.js as well, but not Punchcard. Linux is tested. macOS should work too, but nobody has tried it yet. T3 Code doesn't have to be on the computer with the widget.

While a computer is off, its last known prompts stay in the totals and the card says when it last answered.

## What it reads

Punchcard opens T3 Code's history (`~/.t3/userdata/statev2.sqlite`) without changing it. This is all it copies of a prompt:

<img src="docs/copied.svg" width="100%" alt="Five lines with the time, the maker of the model, its name and a scrambled code for the thread. The words of the prompts are blacked out.">

**The black bars are your words, and they stay where they are.** Prompts, titles and projects are never copied. To leave out commands like `/compact`, the database checks whether a prompt starts with `/`.

**Of your agents** it copies when they started and stopped working in the last 30 days, with a scrambled code for each run. The codes are there so that nothing counts twice.

**Nothing goes to the internet.** The only connections are the SSH ones to computers you named yourself. The last answer of each computer is kept in `~/.cache/punchcard`, readable only by you. Delete that folder to start fresh.

**Some models have no name.** A model that isn't in T3 Code's own list has none on the card, because such a name can be private. Its prompts still count. Grok Build, Kiro and Muse Code have no public list, so their models go by the name of the tool.

T3 Code can change its history file at any time, because it isn't meant for other programs. If an update of T3 Code breaks the card, please [open an issue](https://github.com/schpeterzon/punchcard/issues).

## Punchcard and Wrapped

T3 Code has a card of its own called Wrapped, and the rules here follow it. Both count two prompts in one thread within two seconds as one that was sent twice, for example. Three things differ, because Punchcard shows how things are now and Wrapped looks back at a whole year:

- The bars are the last twelve weeks, where Wrapped changes to months after a while.
- "Agents at once" is the highest number in the last 30 days, and "this week" means the last seven days.
- Punchcard shows what it has from your first prompt on. Wrapped waits for 20 prompts, for five days and two models before it names a main model, and for three bars before it draws any (two once they are months).

## Update or remove

**Update** to the latest release:

```sh
curl -LO https://github.com/schpeterzon/punchcard/releases/latest/download/punchcard.plasmoid
kpackagetool6 --type Plasma/Applet --upgrade punchcard.plasmoid
systemctl --user restart plasma-plasmashell
```

The last line restarts the desktop, and logging out and in does the same. Your settings stay.

**Remove** every Punchcard from your desktop and taskbar first, then the rest:

```sh
kpackagetool6 --type Plasma/Applet --remove io.github.schpeterzon.punchcard
rm -r ~/.cache/punchcard
```

If you have set `XDG_CACHE_HOME`, the `punchcard` folder is in there instead.

## Your own logos

Punchcard comes without logos, because they belong to other people. If you are allowed to use one, you can add it on your own computer in `~/.config/punchcard/logos.json`:

```json
{ "claude": { "x": 0, "y": 0, "w": 24, "h": 24, "d": "M12 0 24 24H0Z" } }
```

`d` is the path from an SVG file, and `x`, `y`, `w` and `h` are the box around it. Add `"even": true` if its holes are filled in. The other names are `codex`, `gemini`, `cursor`, `opencode`, `kiro`, `muse`, `pi`, `fx`, and `title` for one in front of the title.

## Working on it

```sh
node --test                                                         # counting and layout
git archive --format=zip --output punchcard.plasmoid HEAD:package   # the file for a release
```

Tested with Plasma 6.7 and 6.8.

## Credits

The layout and the counting rules come from the Wrapped card in T3 Code, © 2026 T3 Tools Inc., [MIT License](package/contents/licenses/T3-Code.txt). The typeface is [Inter](https://github.com/rsms/inter), [SIL Open Font License](package/contents/licenses/Inter.txt). Punchcard itself is under the [MIT License](LICENSE).

<br>

<img src="docs/bye.svg" width="420" alt="A blue punch card with a message in real card code">

<details>
<summary>What does it say?</summary>

`THE AGENTS CAN WAIT. GO OUTSIDE.`

</details>
