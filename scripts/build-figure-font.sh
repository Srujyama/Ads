#!/usr/bin/env bash
#
# build-figure-font.sh — build app/fonts/newsreader-figures.woff2
#
# The serif on this site has exactly one job: the display numeral at >=40px, weight 300,
# tabular (docs/DESIGN-SYSTEM.md §3.1). That constraint is enforced by the font file rather than
# by review — this script emits a Newsreader subset that contains digits, sign glyphs and
# interval punctuation and NO LETTERS AT ALL, so a serif-italic clause in a headline is not
# expressible even if someone writes one.
#
# Run once, commit app/fonts/newsreader-figures.woff2, and the build no longer needs a font
# dependency at all. Re-run only when the upstream release pin below moves.
#
# Usage:
#   scripts/build-figure-font.sh              build (or rebuild) the subset, then verify it
#   scripts/build-figure-font.sh --check      verify the committed subset without rebuilding
#   scripts/build-figure-font.sh --keep-work  leave the intermediate .ttf files in place
#   scripts/build-figure-font.sh --help
#
# Requires: python3 with fontTools and brotli.
#   pip3 install --user fonttools brotli
#
set -euo pipefail

# fontTools stamps `head.modified` with the wall clock, which would make every rebuild of a
# committed binary a different file. Pinning SOURCE_DATE_EPOCH (fontTools honours it) means the
# same source plus the same flags produce the same bytes, so a diff on this .woff2 always means
# a real change.
export SOURCE_DATE_EPOCH="${SOURCE_DATE_EPOCH:-1735689600}"   # 2025-01-01T00:00:00Z

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"

OUT="$REPO_ROOT/app/fonts/newsreader-figures.woff2"

# Upstream source. `newsreader-latin-standard-normal` is used rather than the
# `-wght-` file the repo shipped before, because only the `standard` cut carries the
# `opsz` axis; the `wght` cut is weight-only, which is why `font-optical-sizing: auto`
# used to resolve to nothing. At 56-72px an opsz-correct serif numeral is the entire
# reason the serif survives.
FONTSOURCE_VERSION="5.2.5"
SRC_BASENAME="newsreader-latin-standard-normal.woff2"
SRC_URL="https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@${FONTSOURCE_VERSION}/files/${SRC_BASENAME}"
SRC_SHA256="624ffe55085a55baffa1408e9b7f656dbaa341ba26961965d570825aa0a7c3fb"

# Digits, the sign glyphs, the interval punctuation, and the two spaces a tabular
# column needs. Deliberately no U+0020: a word space has no business in a figure.
UNICODES="U+0030-0039,U+002B,U+002C,U+002D,U+002E,U+0025,U+00B1,U+00D7,U+2013,U+2212,U+2007,U+2009"
LAYOUT_FEATURES="tnum,lnum,kern"
WGHT_RANGE="200:400"
SIZE_CEILING=20480   # 20 KB. Expect ~7 KB; above the ceiling, pin wght to 300 and retry.

KEEP_WORK=0
CHECK_ONLY=0
for arg in "$@"; do
  case "$arg" in
    -h|--help)      awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' \
                      "${BASH_SOURCE[0]}"; exit 0 ;;
    --check)        CHECK_ONLY=1 ;;
    --keep-work)    KEEP_WORK=1 ;;
    *) echo "unknown argument: $arg (try --help)" >&2; exit 2 ;;
  esac
done

die() { echo "build-figure-font: $*" >&2; exit 1; }

sha256_of() {
  if command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1" | cut -d' ' -f1
  elif command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else python3 -c 'import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$1"
  fi
}

require_fonttools() {
  python3 - <<'PY' || die "fontTools and brotli are required: pip3 install --user fonttools brotli"
import sys
try:
    import fontTools, brotli  # noqa: F401
except Exception as exc:
    print(f"missing dependency: {exc}", file=sys.stderr)
    sys.exit(1)
print(f"fontTools {fontTools.version}, brotli present")
PY
}

# ---------------------------------------------------------------- verification --
verify() {
  OUT="$1" UNICODES="$UNICODES" SIZE_CEILING="$SIZE_CEILING" REPO_ROOT="$REPO_ROOT" python3 - <<'PY'
import os, sys
from fontTools.ttLib import TTFont

out = os.environ["OUT"]
ceiling = int(os.environ["SIZE_CEILING"])
if not os.path.exists(out):
    sys.exit(f"FAIL {out} does not exist")

size = os.path.getsize(out)
font = TTFont(out)
cmap = font.getBestCmap()
axes = {a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in font["fvar"].axes}

want = set()
for token in os.environ["UNICODES"].split(","):
    token = token.strip().removeprefix("U+")
    if "-" in token:
        lo, hi = token.split("-")
        want |= set(range(int(lo, 16), int(hi, 16) + 1))
    else:
        want.add(int(token, 16))

failures = []

# The whole point: a font that physically cannot set a letter.
letters = sorted(chr(c) for c in cmap if chr(c).isalpha())
if letters:
    failures.append(f"font can set letters: {letters}")

extra = sorted(c for c in cmap if c not in want)
if extra:
    failures.append("codepoints outside the figure set: " + ", ".join(f"U+{c:04X}" for c in extra))

missing = sorted(c for c in want if c not in cmap)
if missing:
    failures.append("missing codepoints: " + ", ".join(f"U+{c:04X}" for c in missing))

if "opsz" not in axes:
    failures.append("no opsz axis — `font-optical-sizing: auto` would resolve to nothing")
lo, _, hi = axes.get("wght", (None, None, None))
if (lo, hi) != (200.0, 400.0):
    failures.append(f"wght axis is {lo}..{hi}, expected 200..400")
if size > ceiling:
    failures.append(f"{size} bytes exceeds the {ceiling}-byte ceiling")

# Every digit must share one advance, and the figure space must match it: that is
# what makes a column of readings line up on the ones place.
adv = {chr(c): font["hmtx"][cmap[c]][0] for c in range(0x30, 0x3A)}
if len(set(adv.values())) != 1:
    failures.append(f"digits are not tabular by default: {adv}")
digit_adv = next(iter(adv.values()))
fig_adv = font["hmtx"][cmap[0x2007]][0]
if fig_adv != digit_adv:
    failures.append(f"figure space advance {fig_adv} != digit advance {digit_adv}")

print(f"  file        {os.path.relpath(out, os.environ['REPO_ROOT'])}")
print(f"  size        {size} bytes ({size / 1024:.1f} KB, ceiling {ceiling // 1024} KB)")
print(f"  axes        " + ", ".join(f"{t} {v[0]:g}..{v[2]:g} (default {v[1]:g})" for t, v in axes.items()))
print(f"  glyphs      {font['maxp'].numGlyphs}")
print(f"  codepoints  {len(cmap)}: " + " ".join(chr(c) if c > 0x20 and not chr(c).isspace() else f"U+{c:04X}" for c in sorted(cmap)))
print(f"  letters     none")
print(f"  digit adv   {digit_adv} (figure space U+2007 matches; thin space U+2009 {font['hmtx'][cmap[0x2009]][0]})")

if failures:
    print("\nFAIL")
    for f in failures:
        print(f"  - {f}")
    sys.exit(1)
print("\nOK  the serif can set figures and nothing else")
PY
}

if [ "$CHECK_ONLY" = 1 ]; then
  require_fonttools
  echo "checking committed subset"
  verify "$OUT"
  exit 0
fi

require_fonttools

# ------------------------------------------------------------------- the source --
# Prefer the installed package; fall back to a cached download of the pinned
# release. The @fontsource-variable/* packages are no longer dependencies of this
# repo, so the download path is the normal one.
VENDORED="$REPO_ROOT/node_modules/@fontsource-variable/newsreader/files/$SRC_BASENAME"
CACHE_DIR="${TMPDIR:-/tmp}/chosen-ai-font-src"
CACHED="$CACHE_DIR/newsreader-latin-standard-normal-$FONTSOURCE_VERSION.woff2"

if [ -f "$VENDORED" ]; then
  SRC="$VENDORED"
  echo "source      node_modules (@fontsource-variable/newsreader)"
else
  mkdir -p "$CACHE_DIR"
  if [ ! -f "$CACHED" ]; then
    echo "source      downloading @fontsource-variable/newsreader@$FONTSOURCE_VERSION"
    curl -fsSL --retry 2 -o "$CACHED.part" "$SRC_URL" \
      || die "could not download $SRC_URL — install @fontsource-variable/newsreader and re-run"
    mv "$CACHED.part" "$CACHED"
  else
    echo "source      cache ($CACHED)"
  fi
  SRC="$CACHED"
fi

GOT_SHA="$(sha256_of "$SRC")"
if [ "$GOT_SHA" != "$SRC_SHA256" ]; then
  die "source checksum mismatch for $SRC
  expected $SRC_SHA256
  got      $GOT_SHA
  The pinned upstream file changed. Verify the new file, then update SRC_SHA256."
fi
echo "checksum    ok ($SRC_SHA256)"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/figure-font.XXXXXX")"
cleanup() { [ "$KEEP_WORK" = 1 ] || rm -rf "$WORK"; }
trap cleanup EXIT
if [ "$KEEP_WORK" = 1 ]; then echo "work dir    $WORK"; fi

# 1. woff2 -> ttf. The variable machinery below needs an uncompressed font.
SRC="$SRC" WORK="$WORK" python3 - <<'PY'
import os
from fontTools.ttLib import TTFont
font = TTFont(os.environ["SRC"])
font.flavor = None
font.save(os.path.join(os.environ["WORK"], "src.ttf"))
PY

# 2. Clamp the weight axis to the range the CSS actually instantiates, keeping opsz
#    whole. pyftsubset has no --variations option (that belongs to varLib.instancer),
#    so this is a separate pass rather than a flag on the subsetter.
python3 -m fontTools.varLib.instancer \
  -o "$WORK/limited.ttf" "$WORK/src.ttf" "wght=$WGHT_RANGE" >/dev/null
echo "instanced   wght $WGHT_RANGE, opsz untouched"

# 3. Newsreader has no figure space or thin space, and a display numeral needs both:
#    U+2007 to pad a column to the ones place, U+2009 as the group separator in a
#    count (7 766). Without them those characters fall out of the subset and swap to
#    a fallback face mid-number. Both are drawn as blank glyphs — the figure space
#    pinned to the digit advance (sharing the digits' HVAR delta set, so it tracks
#    them across wght and opsz), the thin space fixed at a fifth of an em.
WORK="$WORK" python3 - <<'PY'
import os
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph

work = os.environ["WORK"]
font = TTFont(os.path.join(work, "limited.ttf"))
upem = font["head"].unitsPerEm
metrics = font["hmtx"].metrics
adv_map = font["HVAR"].table.AdvWidthMap.mapping
store = font["HVAR"].table.VarStore
gvar = font["gvar"]


def deltas(index):
    return store.VarData[index >> 16].Item[index & 0xFFFF]


# An advance-invariant delta set, so the thin space does not breathe with the digits.
flat = next(i for _, i in adv_map.items() if all(d == 0 for d in deltas(i)))

added = {
    "figurespace": (0x2007, metrics["zero"][0], adv_map["zero"]),
    "thinspace": (0x2009, round(upem / 5), flat),
}

order = font.getGlyphOrder()
for name, (_, advance, var_index) in added.items():
    blank = Glyph()
    blank.numberOfContours = 0
    font["glyf"].glyphs[name] = blank
    metrics[name] = (advance, 0)
    adv_map[name] = var_index
    gvar.variations[name] = []
    order.append(name)

font.setGlyphOrder(order)
font["glyf"].setGlyphOrder(order)
for subtable in font["cmap"].tables:
    if subtable.isUnicode():
        for name, (codepoint, *_) in added.items():
            subtable.cmap[codepoint] = name

font.save(os.path.join(work, "spaced.ttf"))
print("spaces      U+2007 figure space at %d units, U+2009 thin space at %d units"
      % (added["figurespace"][1], added["thinspace"][1]))
PY

# 4. The subset itself. This is the step that removes every letter.
python3 -m fontTools.subset "$WORK/spaced.ttf" \
  --output-file="$OUT" \
  --flavor=woff2 \
  --unicodes="$UNICODES" \
  --layout-features="$LAYOUT_FEATURES" \
  --desubroutinize
echo "subset      written"
echo

verify "$OUT"
