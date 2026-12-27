#!/bin/sh
set -eu
scratch=$(mktemp -d)
node cli.mjs
node cli.mjs --json results/input.json > "$scratch/report.json"
cmp results/report.json "$scratch/report.json"
node cli.mjs --verify "$scratch/report.json"
if node cli.mjs --verify results/damaged.json 2>"$scratch/error";then exit 1;fi
grep 'Report differs from replay' "$scratch/error"
node tests/edge.mjs
node tests/oracle.mjs > "$scratch/oracle.txt"
cmp results/oracle.txt "$scratch/oracle.txt"
cat "$scratch/oracle.txt"
node tests/study.mjs > "$scratch/study.json"
cmp results/study.json "$scratch/study.json"
node tests/frontier.mjs
if [ -n "${AQS:-}" ];then
 "${PYTHON:-python3}" tests/extract.py "$AQS" > "$scratch/windows.json"
 cmp results/windows.json "$scratch/windows.json"
 echo 'Archive matches all retained hours'
fi
if [ "${BENCH:-0}" = 1 ];then node tests/bench.mjs;fi
if [ "${BROWSER:-0}" = 1 ];then
 sh build.sh "$scratch/hazeledger"
 export CAPTURE=${CAPTURE:-$scratch/screens}
 STATIC_ROOT="$scratch/hazeledger" node tests/browser.mjs
 for f in "$CAPTURE"/*.json;do node cli.mjs --verify "$f";done
fi
echo 'Checks passed'
