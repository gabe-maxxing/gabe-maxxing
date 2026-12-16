#!/bin/sh
# Burger Bits · independent offline recipe generator for POSIX sh and awk.
set -eu
usage() {
    printf '%s\n' 'Usage: sh burger.sh [HEX | @handle]' \
        'Examples: 0xBEEF, C0DE, 0x3FFFF, @gabe-maxxing' \
        '18 bits, 262144 combinations. Default 0xBEEF. No internet required.'
}
if [ "$#" -gt 1 ]; then usage >&2; exit 2; fi
case "${1-}" in -h|--help) usage; exit 0;; esac

# Pass the input as literal data. POSIX awk has no bitwise operators.
LC_ALL=C BURGER_INPUT="${1-0xBEEF}" awk '
function invalid() {
    print "Expected hex 0x0000 to 0x3FFFF or @handle (1 to 38 ASCII characters)." > "/dev/stderr"
    exit 2
}
function hashchar(n, code,    i) {
    n = (n * 33) % 262144
    for (i = 1; i <= code; i *= 2)
        if (int(code / i) % 2) n += (int(n / i) % 2 ? -i : i)
    return n
}
BEGIN {
    raw = tolower(ENVIRON["BURGER_INPUT"])
    sub(/^[[:space:]]+/, "", raw); sub(/[[:space:]]+$/, "", raw)
    key = raw
    sub(/^@/, "", key)
    if (raw ~ /^(0x)?[0-9a-f]+$/) {
        sub(/^0x/, "", raw)
        if (length(raw) > 5) invalid()
        n = 0
        for (i = 1; i <= length(raw); i++)
            n = n * 16 + index("0123456789abcdef", substr(raw, i, 1)) - 1
        if (n > 262143) invalid()
    } else {
        if (raw ~ /^0x/ || key !~ /^[a-z0-9_.-]+$/ || length(key) > 38) invalid()
        for (i = 45; i <= 122; i++) ord[sprintf("%c", i)] = i
        n = 5381
        for (i = 1; i <= length(key); i++) n = hashchar(n, ord[substr(key, i, 1)])
        handle = "  @" key
    }
    id = sprintf("0x%04X", n)
    split("Lettuce|Tomatoes|Onions|Pickles|Green peppers|Jalapeños|Grilled onions|Mushrooms|Relish|Ketchup|Mustard|BBQ sauce|Hot sauce|Steak sauce|Mayo", names, "[|]")
    for (i = 0; i < 18; i++) {
        bit[i] = int(n / (2 ^ i)) % 2
        bits = bit[i] bits
        if (i < 15 && bit[i]) {
            if (length(line) + length(names[i+1]) > 58) {
                ingredients = ingredients line ",\n  "; line = ""
            }
            line = line (line ? ", " : "") names[i+1]
            count++
        }
    }
    base = (bit[17] ? "" : "Little ") (bit[16] ? "Bacon " : "")
    base = base (bit[15] ? "Cheeseburger" : (bit[16] ? "Burger" : "Hamburger"))
    print "BURGER BITS  /  " id handle
    print "    .-o---o---o-.     " base
    print "   /__o___o___o__\\    " bits
    if (bit[0]) print "   ~~~~~~~~~~~~~~~"
    if (bit[1]) print "   (=====)(======)"
    if (bit[2] || bit[3] || bit[4] || bit[5]) print "   (o)(o)(o)(o)(o)"
    if (bit[6] || bit[7]) print "   (___)(___)(___)"
    if (int(n / 256) % 128) print "   ~~~v~~~~~v~~~~~"
    if (bit[16]) print "   =/=/=/=/=/=/=/="
    if (bit[15]) print "   ---\\/------\\/---"
    print "   [#############]"
    if (bit[17]) print "   [#############]"
    printf "   \\_____________/    %d topping%s\n", count, (count == 1 ? "" : "s")
    if (count) print "  " ingredients line
    print "https://corvus-burger-bits.vercel.app/#" id
}'
