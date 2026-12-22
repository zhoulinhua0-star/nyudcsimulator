#!/usr/bin/env python3
"""Street names and Metro stations for the map, from OpenStreetMap, in the same local metres as data/<name>.json.

  python3 tools/fetch_labels.py --name nyudc

Writes data/<name>-map.json: { streets: [{ n: name, k: class, p: [x0, z0, x1, z1, ...] }], stations: [{ n, x, z }] }.
Standard library only. It sends a generic User-Agent and nothing about you.
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import urllib.parse
from fetch_campus import Proj, http, OVERPASS, OUT, simplify_line

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--name', required=True); a = ap.parse_args()
    d = json.load(open(os.path.join(OUT, a.name + '.json'))); s, w, n, e = d['bbox']; proj = Proj(*d['center']); b = f'{s},{w},{n},{e}'
    q = f"""[out:json][timeout:90];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|pedestrian|living_street)$"]["name"]({b});
  node["railway"="station"]({b}); node["station"="subway"]({b});
);
out body; >; out skel qt;"""
    osm = http(OVERPASS, data=urllib.parse.urlencode({'data': q}).encode())
    nodes = {el['id']: el for el in osm['elements'] if el['type'] == 'node'}
    x0, z0 = proj(n, w); x1, z1 = proj(s, e); inside = lambda p: x0 - 40 <= p[0] <= x1 + 40 and z0 - 40 <= p[1] <= z1 + 40
    streets, stations, seen = [], [], set()
    for el in osm['elements']:
        t = el.get('tags') or {}
        if el['type'] == 'way' and t.get('name'):
            pts = [proj(nodes[i]['lat'], nodes[i]['lon']) for i in el['nodes'] if i in nodes]; pts = [p for p in pts if inside(p)]
            if len(pts) < 2: continue
            pts = simplify_line(pts, 1.5)
            streets.append({'n': t['name'], 'k': t['highway'], 'p': [round(v, 1) for p in pts for v in p]})
        elif el['type'] == 'node' and t.get('name') and (t.get('railway') == 'station' or t.get('station') == 'subway'):
            x, z = proj(el['lat'], el['lon'])
            if t['name'] in seen or not inside((x, z)): continue
            seen.add(t['name']); stations.append({'n': t['name'], 'x': round(x, 1), 'z': round(z, 1)})
    out = os.path.join(OUT, a.name + '-map.json'); json.dump({'streets': streets, 'stations': stations}, open(out, 'w'), separators=(',', ':'))
    print(f'{len(streets)} street pieces, {len(set(s["n"] for s in streets))} names, {len(stations)} stations -> {out} ({os.path.getsize(out) // 1024} KB)')
    print(sorted(set(s['n'] for s in streets))); print(stations)

if __name__ == '__main__': main()
