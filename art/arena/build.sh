#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python-exit-code 1 --python art/arena/guardians.py
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python-exit-code 1 --python art/arena/arsenal.py
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python-exit-code 1 --python art/arena/base.py
for model in public/assets/arena/*.glb; do
  node_modules/.bin/gltf-transform meshopt "$model" "$model" --level high
done
