#!/bin/sh
# Ajaa ajotestit neljässä rinnakkaisessa osassa
cd "$(dirname "$0")" || exit 1; d=$(mktemp -d); for o in 0 1 2 3; do (node ajotesti.mjs $(seq 1 60 | awk -v o=$o 'NR%4==o') >"$d/$o" 2>&1; echo $? >"$d/$o.k") & done; wait
cat "$d"/[0-3] | grep -v 'testit läpi\|testiä hylätty'; ! grep -qv '^0$' "$d"/*.k; k=$?; rm -r "$d"; [ $k = 0 ] && echo 'Kaikki testit läpi' || echo 'Hylättyjä testejä'; exit $k
