export NODE_PATH="<Projekt>/node_modules"
cd "$(dirname "$0")"; PYTHONUTF8=1 python patch.py && node render.cjs $1 $2 ${3:-4} ${4:-1} ${5:-1200} ${6:-540} ${KB:-440} "&c=$7" | grep -v 'inst\|tex$\|trees\|castle\|land$'
