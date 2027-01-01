#!/bin/bash
# Post-deploy fixups for bollocks.structuredchaos.dev.
# The SSH deploy runs as root, but CloudPanel owns the tree as the site
# user — hand ownership back so panel tools/SFTP keep working.
set -euo pipefail

SITE_DIR="/home/sc-bollocks/htdocs/bollocks.structuredchaos.dev"

# Cache-bust local assets — the vhost sends `expires max` on css/js, so the
# asset URLs carry the deploy SHA and index.html always fetches fresh code.
SHA=$(git -C "$SITE_DIR" rev-parse --short HEAD)
sed -i -E "s|(/js/site\.js\|/css/site\.css)\?v=[A-Za-z0-9]+|\1?v=$SHA|g" "$SITE_DIR/index.html"

if [ "$(id -u)" = "0" ] && id sc-bollocks >/dev/null 2>&1; then
    chown -R sc-bollocks:sc-bollocks "$SITE_DIR"
fi
