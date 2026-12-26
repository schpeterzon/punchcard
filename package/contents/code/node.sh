# node.sh ARGUMENTS... : starts Node.js, also where a version manager shows it to terminals only.
# (KDE starts widgets, and SSH starts commands, without a terminal's settings.)
# count.mjs sends this to other computers as one line in single quotes, which every login shell
# understands. So commands end with a semicolon and there is no single quote below.
for node in node /opt/homebrew/bin/node /usr/local/bin/node \
  "$HOME"/.volta/bin/node "$HOME"/.nix-profile/bin/node \
  "$HOME"/.local/share/mise/installs/node/*/bin/node \
  "$HOME"/.local/share/fnm/node-versions/*/installation/bin/node \
  "$HOME"/.nvm/versions/node/*/bin/node "$HOME"/.asdf/installs/nodejs/*/bin/node; do
  # older versions cannot open a database
  "$node" --no-warnings -r node:sqlite -e 0 </dev/null >/dev/null 2>&1 && exec "$node" --no-warnings "$@";
done;
echo "Node.js 22.16 or newer is needed and was not found" >&2;
exit 1
