#!/bin/sh
# Ajaa kaikkien pelien testit rinnakkain. Laskenta-ajan mittaus (ruukki 8) ajetaan lopuksi yksin, jotta muut testit eivät hidasta sitä.
cd "$(dirname "$0")" || exit 1; d=$(mktemp -d)
aja() { n=$1; shift; node "$@" >"$d/$n" 2>&1; echo $? >"$d/$n.k"; }
for o in 0 1 2 3; do aja "a$o" ajotesti.mjs $(seq 1 60 | awk -v o=$o 'NR%4==o') & done
aja r1 ruukkitesti.mjs 1 2 4 5 6 9 11 & aja r2 ruukkitesti.mjs 3 12 13 14 15 & aja r3 ruukkitesti.mjs 7 & aja r5 ruukkitesti.mjs 10 & aja k1 kauppiastesti.mjs 1 2 3 4 5 6 7 8 9 10 11 & aja k2 kauppiastesti.mjs 12 13 14 & aja s1 sudokutesti.mjs & aja p1 pasianssitesti.mjs & aja m1 makitesti.mjs & wait; aja r4 ruukkitesti.mjs 8
for f in "$d"/a? "$d"/r? "$d"/k? "$d"/s1 "$d"/p1 "$d"/m1; do grep -v 'testit läpi\|testiä hylätty' "$f"; done; ! grep -qv '^0$' "$d"/*.k; k=$?; rm -r "$d"; [ $k = 0 ] && echo 'Kaikki testit läpi' || echo 'Hylättyjä testejä'; exit $k
