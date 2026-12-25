set -e
cd "$(dirname "$0")"
R="$(cd ../../../.. && (pwd -W 2>/dev/null || pwd))"
export AUENZWIST_REPO="$R"
node build.cjs "$R" $BEREICH && NODE_PATH="$R/node_modules" node ../shot.cjs "$@"
