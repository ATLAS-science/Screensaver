#!/usr/bin/env python3
"""Copy the published joint atlas from its site, as far as the screensaver needs it: the index, the names and one file
for every conference (not the people packs). The repository of the atlas does not keep these files: GitHub makes them
when the site is published.

Usage: python3 get_atlas.py <folder>        writes <folder>/docs/..., the folder that build_data.py reads
"""
import concurrent.futures, json, pathlib, sys, time, urllib.request

SITE = "https://zebozebo702.github.io/Atlas_Science/"


def get(src, tries=4):
    for n in range(tries):
        try:
            with urllib.request.urlopen(SITE + src, timeout=60) as r:
                return r.read()
        except OSError:
            if n == tries - 1:
                raise
            time.sleep(2 ** n)


def main(root):
    docs = pathlib.Path(root) / "docs"

    def save(src):
        b, path = get(src), docs / src.split("?")[0]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b)
        return len(b)
    save("atlas.js")
    text = (docs / "atlas.js").read_text(encoding="utf-8")
    split = json.loads(text[text.index("{"):text.rindex("}") + 1])["split"]
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        size = sum(pool.map(save, [split["names"]] + [p["js"] for p in split["parts"].values()]))
    print(f"{docs}: {len(split['parts'])} conferences, {size / 1e6:.0f} MB")


if __name__ == "__main__":
    main(sys.argv[1])
