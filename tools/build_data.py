#!/usr/bin/env python3
"""Build the data of the ATLAS science screensaver from the published joint atlas.

Usage: python3 build_data.py <Atlas_Science folder> <output data.js>        the full version: everything in one file
       python3 build_data.py --cloud <Atlas_Science folder> <output folder>  the cloud version: a small index.json,
           c/<conference>.json with the people and works of one conference, f/<letters>.json to find a person by name
Run it again after the joint atlas has changed.
"""
import collections, gzip, hashlib, itertools, json, os, re, sys, unicodedata

import segno  # pip install segno (draws the QR codes)

KINDS = ["paper", "poster", "talk", "invited", "keynote", "panel", "session"]
WORKS = {"industry": "paper", "journal": "paper", "demo": "poster"}        # the screensaver needs only: a joint work or not


def load(path, a, b):
    """The JSON between the first a and the last b of a file; the parts of the atlas may be packed with gzip."""
    with (gzip.open if path.endswith(".gz") else open)(path, "rt", encoding="utf-8") as f:
        s = f.read()
    return json.loads(s[s.index(a):s.rindex(b) + 1])


def rows(d, what, fields):
    """The people or papers of a part as (number, record). The atlas writes the field names once (pf, kf) and then only values."""
    for i, *v in d[what]:
        yield i, {f: x for f, x in zip(d[fields], v) if x is not None} if fields in d else v[0]


def columns(cols, n):
    """The records of a part written column after column (since the end of December 2026): a column is a list, or one
    value when all are the same."""
    return [{f: x for f, v in cols.items() if (x := v[j] if isinstance(v, list) else v) is not None} for j in range(n)]


def part(d):
    """The people and the papers of a part as (number, record), whatever form the atlas has written them in."""
    if d.get("v") != 2:
        return list(rows(d, "people", "pf")), list(rows(d, "papers", "kf"))
    ids, ks = list(itertools.accumulate(d["i"])), list(itertools.accumulate(d["j"]))
    people, papers = columns(d["P"], len(ids)), columns(d["K"], len(ks))
    for p in people:
        cp = p.get("cp", [])
        p["cp"] = [cp[n:n + 3] for n in range(0, len(cp), 3)]
    for q in papers:
        q["a"], q["t"] = [ids[a] for a in q.get("a", [])], q.get("t", "")
    return list(zip(ids, people)), list(zip(ks, papers))


def plain_id(name):
    """The id most people have; the atlas writes only the other ones."""
    return "person:" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def qr(url):
    """The QR code of an address as rows of 0 and 1."""
    return "/".join("".join("1" if m else "0" for m in row) for row in segno.make(url, error="m").matrix) if url else ""


def read(root):
    """The joint atlas as one table; the second result is the id of every person."""
    docs = os.path.join(root, "docs")
    A = load(os.path.join(docs, "atlas.js"), "{", "}")
    file = os.path.join(docs, A["split"]["names"].split("?")[0])
    try:
        d = load(file, "{", "}")
        names = [[f"person:{i}" if i else plain_id(n), n, al or []] for i, n, al in zip(d["id"], d["name"], d["al"])]
    except (ValueError, KeyError):              # the form before the end of December 2026: a list of rows
        names = load(file, "[", "]")
    np_, nk = A["split"]["np"], A["split"]["nk"]
    papers, home, copies = [None] * nk, {}, {}
    for entry in A["split"]["parts"].values():
        some, works = part(load(os.path.join(docs, entry["js"].split("?")[0]), "{", "}"))
        for k, p in works:
            papers[k] = p
        for i, p in some:
            home[i] = (p["h"], p["x"], p["y"])
            copies.setdefault(i, {}).update({c: (x, y) for c, x, y in p.get("cp", [])})
    assert len(home) == np_ == len(names), (len(home), np_, len(names))
    assert all(papers), "a paper is missing"
    ci, cc, cx, cy = [], [], [], []
    for i in range(np_):
        h, x, y = home[i]
        spots = {h: (x, y), **copies[i]}
        for c in sorted(spots):
            ci.append(i); cc.append(c)
            cx.append(round(spots[c][0])); cy.append(round(spots[c][1]))
    data = {
        "names": "\n".join(n[1] for n in names),
        "alias": {i: n[2] for i, n in enumerate(names) if n[2]},
        "ci": ci, "cc": cc, "cx": cx, "cy": cy,
        "pc": [p["c"] for p in papers], "py": [p["y"] for p in papers],
        "pk": [KINDS.index(WORKS.get(p["k"], p["k"])) for p in papers],
        "pp": [p.get("tp", -1) for p in papers],
        "pt": "\n".join(" ".join(p["t"].split()) for p in papers),
        "pa": ";".join(",".join(str(a) for a in p["a"]) for p in papers),
        "conf": [{"s": c["short"], "n": c["name"], "tp": c["tp"][:4], "u": c["site"], "qr": qr(c["site"])} for c in A["conferences"]],
        "ed": [[w["c"], w["year"], w["place"]] for w in A["workshops"]],
        "topics": [t["name"] for t in A["topics"]],
        "gal": [[g["c"], round(g["x"]), round(g["y"]), round(g["r"]), g["n"], g.get("in", -1)] for g in A["galaxies"]],
        "site": A["meta"]["site"], "qr": qr(A["meta"]["site"]),
        "links": A["galaxy_links"],
    }
    return data, [n[0] for n in names], [c["id"] for c in A["conferences"]]


def full(root, out):
    data, ids, _ = read(root)
    with open(out, "w", encoding="utf-8") as f:
        f.write("window.SS_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"{out}: {os.path.getsize(out) / 1e6:.1f} MB, people {len(ids)}, circles {len(data['ci'])}, works {len(data['pc'])}")


def fold(s):
    return "".join(ch for ch in unicodedata.normalize("NFD", s) if not "\u0300" <= ch <= "\u036f").lower()


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", fold(s)).strip("-")


def cloud(root, out):
    D, ids, cid = read(root)
    names, titles = D["names"].split("\n"), D["pt"].split("\n")
    team = [[int(x) for x in q.split(",")] if q else [] for q in D["pa"].split(";")]
    short = [i.removeprefix("person:") for i in ids]
    assert len(set(short)) == len(short), "two people with one id"
    own = [0 if s == slug(n) else s for s, n in zip(short, names)]       # the id is written only when the name does not give it
    of_conf, people, spot = collections.defaultdict(list), collections.defaultdict(list), {}
    for k, c in enumerate(D["pc"]):
        of_conf[c].append(k)
    confs = collections.defaultdict(list)
    for i, c, x, y in zip(D["ci"], D["cc"], D["cx"], D["cy"]):
        people[c].append(i); confs[i].append(c); spot[i, c] = (x, y)
    count, joint = collections.Counter(), collections.defaultdict(set)   # works of a person in a conference; where two people have joint works
    for k, a in enumerate(team):
        if D["pk"][k] <= 1:
            for i in set(a):
                count[i, D["pc"][k]] += 1
            for pair in itertools.combinations(sorted(set(a)), 2):
                joint[pair].add(D["pc"][k])
    # people of one conference who worked together, but only elsewhere: "You two should meet" must not offer them
    apart = collections.defaultdict(list)
    for (a, b), where in joint.items():
        for c in set(confs[a]) & set(confs[b]) - where:
            if count[a, c] >= 3 and count[b, c] >= 3:
                apart[c].append((a, b))

    def save(path, obj):
        b = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()
        path = os.path.join(out, path)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(b)
        return hashlib.sha1(b).hexdigest()[:8], round(len(gzip.compress(b, 6)) / 1024, 1)

    index = {"topics": D["topics"], "gal": D["gal"], "links": D["links"], "site": D["site"], "qr": D["qr"], "conf": [], "find": {}}
    for c, conf in enumerate(D["conf"]):
        ps, ks = sorted(people[c]), of_conf[c]
        at = {i: j for j, i in enumerate(ps)}
        v, kb = save(f"c/{cid[c]}.json", {
            "n": "\n".join(names[i] for i in ps), "id": {j: own[i] for j, i in enumerate(ps) if own[i]},
            "x": [spot[i, c][0] for i in ps], "y": [spot[i, c][1] for i in ps],
            "m": {j: [[cid[q], count[i, q]] for q in confs[i]] for j, i in enumerate(ps) if len(confs[i]) > 1},
            "t": "\n".join(titles[k] for k in ks), "py": [D["py"][k] for k in ks], "pk": [D["pk"][k] for k in ks],
            "pp": [D["pp"][k] for k in ks], "a": [[at[i] for i in team[k]] for k in ks],
            "w": [at[i] for pair in sorted(apart[c]) for i in pair], "ed": [e[1:] for e in D["ed"] if e[0] == c], "qr": conf["qr"]})
        index["conf"].append({"id": cid[c], "v": v, "kb": kb, **{q: conf[q] for q in ("s", "n", "tp", "u")}})
    find, total = collections.defaultdict(list), collections.Counter()
    for (i, _), n in count.items():
        total[i] += n
    for i, n in enumerate(names):
        al = D["alias"].get(i, [])
        row = [n, own[i], total[i], [cid[c] for c in confs[i]]] + ([al] if al else [])
        for w in sorted({w[:2] for w in re.split(r"[\s\-]+", fold(" ".join([n, *al]))) if len(w) > 1}):
            find[w].append(row)
    for w, rows in sorted(find.items()):
        index["find"][w] = save(f"f/{'-'.join(format(ord(ch), 'x') for ch in w)}.json", rows)[0]
    kb = save("index.json", index)[1]
    print(f"{out}: index {kb} KB, {len(cid)} conferences {sum(c['kb'] for c in index['conf']) / 1024:.1f} MB compressed, {len(find)} files of names")


if __name__ == "__main__":
    cloud(*sys.argv[2:4]) if sys.argv[1] == "--cloud" else full(*sys.argv[1:3])
