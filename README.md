# Punchcard

A KDE Plasma widget that shows your [T3 Code](https://github.com/pingdotgg/t3code) activity on the desktop and in the taskbar: your main model, how many agents work at once, your busiest hour, your prompts and your active days.

**Unofficial.** Punchcard is not affiliated with, endorsed by or maintained by T3 Tools, Inc.

![The card with the main model, the shares per week, agents at once, the busiest hour, prompts, the longest thread and active days](docs/card.png)

![The small version in the taskbar](docs/taskbar.png)

The numbers in these pictures are made up.

## Install

You need KDE Plasma 6 and [Node.js](https://nodejs.org) 22.16 or newer.

1. Download `punchcard.plasmoid` from the [latest release](https://github.com/schpeterzon/punchcard/releases/latest).
2. Install it:

   ```sh
   kpackagetool6 --type Plasma/Applet --install punchcard.plasmoid
   ```

   Or without a terminal: right-click the desktop, **Add or Manage Widgets…**, **Get New Widgets**, **Install Widget From Local File…**
3. In the same list of widgets, drag **Punchcard** to the desktop or into the taskbar.

On the desktop you get the whole card. Make it taller than it is wide and it turns into an upright version. In the taskbar you get a row of small tiles, and a click on them opens the card.

**Update:** download the new file and run the command again with `--upgrade` instead of `--install`. Then log out and in, or run `systemctl --user restart plasma-plasmashell`. Your settings stay.

**Remove:** first remove every Punchcard from your desktop and taskbar, then

```sh
kpackagetool6 --type Plasma/Applet --remove io.github.schpeterzon.punchcard
rm -r ~/.cache/punchcard
```

If you have set `XDG_CACHE_HOME`, the `punchcard` folder is in there instead.

## Settings

Right-click the widget and choose **Configure Punchcard…** for the title, the number of minutes between two counts and a narrower taskbar version without words. **Count again now** is in the same menu.

### More than one computer

T3 Code keeps a separate history on every computer. To add them up, write the names of the other computers into **Also count**, with a space between them.

It has to be a computer that `ssh NAME` opens from your terminal without a question. It needs Node.js as well, but not Punchcard. Linux is tested. macOS should work too, but nobody has tried it yet. T3 Code doesn't have to be on the computer with the widget.

While a computer is off, its last known prompts stay in the totals and the card says when it last answered.

## What it reads

Punchcard opens T3 Code's history (`~/.t3/userdata/statev2.sqlite`) without changing it. It takes:

- the time of each prompt and the maker of the model, with the model's name if T3 Code's own list has it
- when agents started and stopped working in the last 30 days
- a scrambled code for each thread and each run of an agent, so that nothing counts twice

Your prompts, titles and projects are never copied. To leave out commands like `/compact`, the database checks whether a prompt starts with `/`.

Nothing goes to the internet. The only connections are the SSH ones to computers you named yourself. The last answer of each computer is kept in `~/.cache/punchcard`, readable only by you. Delete that folder to start fresh.

T3 Code can change its history file at any time, because it isn't meant for other programs. If an update of T3 Code breaks the card, please [open an issue](https://github.com/schpeterzon/punchcard/issues).

## How it counts

The rules follow T3 Code's own Wrapped card:

- A prompt is something you typed. Commands and scheduled tasks don't count, and neither do prompts written by agents.
- Two prompts in one thread within two seconds are one that was sent twice.
- A day starts at 6 AM, so a late night belongs to the evening before.
- A week with fewer than eight prompts gets no bar. In your first two weeks there is one bar per day instead, and a day needs three prompts.
- Your main model is the one you used most on the most days.
- A model that isn't in T3 Code's own list has no name on the card, because such a name can be private. Its prompts still count. Grok Build, Kiro and Muse Code have no public list, so their models go by the name of the tool.

Three things differ, because Punchcard shows how things are now and Wrapped looks back at a whole year:

- The bars are the last twelve weeks, where Wrapped changes to months after a while.
- "Agents at once" is the highest number in the last 30 days, and "this week" means the last seven days.
- Punchcard shows what it has from your first prompt on. Wrapped waits for 20 prompts, for five days and two models before it names a main model, and for three bars before it draws any (two once they are months).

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

The layout and the counting rules come from the Wrapped card in T3 Code, © 2026 T3 Tools Inc., [MIT License](package/contents/licenses/T3-Code.txt). The typeface is [Inter](https://github.com/rsms/inter), [SIL Open Font License](package/contents/licenses/Inter.txt).

Punchcard itself is under the [MIT License](LICENSE).
