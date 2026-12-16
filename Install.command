#!/bin/sh
cd "$(dirname "$0")" || exit 1
printf 'Browser (brave, chrome, edge, chromium) [brave] '
read -r browser
python3 install.py "${browser:-brave}"
printf 'Press Enter to close. '
read -r unused
