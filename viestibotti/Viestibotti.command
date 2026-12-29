#!/bin/bash
# Käynnistys Macilla: kaksoisnapsauta. Etsii Pythonin, joka on vähintään 3.11 ja jossa on ikkunatuki.
cd "$(dirname "$0")" || exit 1
for p in /Library/Frameworks/Python.framework/Versions/3.*/bin/python3 /opt/homebrew/bin/python3 python3; do
  if "$p" -c 'import sys, tkinter; sys.exit(sys.version_info < (3, 11))' 2>/dev/null; then
    exec "$p" viestibotti.py
  fi
done
echo "Python puuttuu tai on liian vanha. Asenna uusin versio osoitteesta python.org ja yritä uudelleen."
read -r -p "Sulje painamalla Enter."
