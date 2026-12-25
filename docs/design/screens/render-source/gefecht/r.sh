#!/bin/sh
cd "$(dirname "$0")"
export NODE_PATH="<Projekt>/node_modules"
exec node render.cjs "$@"
