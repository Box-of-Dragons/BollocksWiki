#!/bin/bash
# Post-deploy fixups for bollocks.structuredchaos.dev.
# The SSH deploy runs as root, but CloudPanel owns the tree as the site
# user — hand ownership back so panel tools/SFTP keep working.
set -euo pipefail

SITE_DIR="/home/sc-bollocks/htdocs/bollocks.structuredchaos.dev"

if [ "$(id -u)" = "0" ] && id sc-bollocks >/dev/null 2>&1; then
    chown -R sc-bollocks:sc-bollocks "$SITE_DIR"
fi
