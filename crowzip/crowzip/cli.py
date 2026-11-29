"""crowzip command line.

  crowzip encode "<text>"        compress (reads stdin if no text)
  crowzip decode "<crowzip>"     deterministic unzip to terse English
  crowzip codebook [--rebuild]   print the legend (rebuild = re-run the min-max search)
  crowzip count "<text>"         tokens per tokenizer
"""
import argparse
import sys
from . import core, codebook as cb, tok


def main(argv=None):
    p = argparse.ArgumentParser(prog="crowzip")
    sub = p.add_subparsers(dest="cmd", required=True)
    for name in ("encode", "decode", "count"):
        sp = sub.add_parser(name)
        sp.add_argument("text", nargs="?")
    sp = sub.add_parser("codebook")
    sp.add_argument("--rebuild", action="store_true")
    a = p.parse_args(argv)

    if a.cmd == "codebook":
        if a.rebuild:
            book = cb.build()
            cb.save(book, core.DEFAULT_BOOK)
        else:
            book = core.default_book()
        print(cb.legend(book))
        return 0
    text = a.text if a.text is not None else sys.stdin.read()
    if a.cmd == "encode":
        print(core.encode(text))
    elif a.cmd == "decode":
        print(core.decode(text))
    else:
        for t in tok.BENCH:
            print(f"{t:12s} {tok.count(text, t)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
