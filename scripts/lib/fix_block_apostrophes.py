"""Undo single-quote escaping inside YAML block and plain scalars.

In a single-quoted YAML scalar an apostrophe is written as two (so f'(x) is typed f''(x)).
Inside a block scalar (>- or |) or a plain (unquoted) scalar there is no escaping, so the pair
stays two characters and f''(x) renders as a second derivative. In those unescaped contexts
this rewrites a quadruple apostrophe (an escaped second derivative) to ^{\\prime\\prime} and
every remaining pair to a single apostrophe.

Rule for authors: in an unquoted or block context write a second derivative as
f^{\\prime\\prime}; inside single quotes write it as four apostrophes.

    python3 scripts/lib/fix_block_apostrophes.py FILE [FILE ...]   # rewrite in place
    python3 scripts/lib/fix_block_apostrophes.py --check FILE ...  # exit 1 if anything would change
"""
from __future__ import annotations

import re
import sys

Q2 = "'" * 2
Q4 = "'" * 4
PRIME2 = "^{\\prime\\prime}"

BLOCK_START = re.compile(r"^(\s*)(?:- )?(?:[\w.-]+:\s*)?[>|][-+]?\s*$")
PLAIN = re.compile(r"""^(\s*(?:- )?[\w.-]+: )(?!['"|>])(.*)$""")


def _unescape(text: str) -> str:
    return text.replace(Q4, PRIME2).replace(Q2, "'")


def fix(text: str) -> tuple[str, int]:
    out: list[str] = []
    changes = 0
    block_indent: int | None = None
    for line in text.split("\n"):
        indent = len(line) - len(line.lstrip(" "))
        if block_indent is not None:
            if line.strip() == "" or indent > block_indent:
                if Q2 in line:
                    changes += line.count(Q2)
                    line = _unescape(line)
                out.append(line)
                continue
            block_indent = None
        if BLOCK_START.match(line):
            block_indent = indent
        else:
            pm = PLAIN.match(line)
            if pm and Q2 in pm.group(2):
                changes += pm.group(2).count(Q2)
                line = pm.group(1) + _unescape(pm.group(2))
        out.append(line)
    return "\n".join(out), changes


def main(argv: list[str]) -> int:
    check = "--check" in argv
    files = [a for a in argv if a != "--check"]
    bad = 0
    for f in files:
        src = open(f, encoding="utf-8").read()
        new, n = fix(src)
        if n:
            bad += 1
            print(f"{f}: {n} doubled apostrophe(s) in block or plain scalars")
            if not check:
                open(f, "w", encoding="utf-8").write(new)
    return 1 if (check and bad) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
