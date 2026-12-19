#!/bin/bash
# Atalho antigo. O instalador do Mac agora é scripts/orbit-mac.sh.
echo "Aviso: scripts/compasso-mac.sh agora aponta para scripts/orbit-mac.sh." >&2
exec bash "$(cd "$(dirname "$0")" && pwd)/orbit-mac.sh" "$@"
