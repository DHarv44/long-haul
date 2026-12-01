"""Build a simplified interstate graph for the lower 48 from Natural Earth 10m roads + populated places.
Output: graph_raw.json (lon/lat) -> projected later by project.mjs
"""
import json, math
import networkx as nx
from shapely.geometry import LineString, MultiLineString, Point
from shapely.ops import unary_union, nearest_points
from shapely.strtree import STRtree

def in48(lon, lat):
    return -125.5 < lon < -66 and 24 < lat < 49.6

def hav(a, b):
    R = 3958.8
    lon1, lat1 = map(math.radians, a); lon2, lat2 = map(math.radians, b)
    d = math.sin((lat2-lat1)/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 2*R*math.asin(math.sqrt(d))

def linelen(cs):
    return sum(hav(cs[i], cs[i+1]) for i in range(len(cs)-1))

roads = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'raw','roads.geojson')))
feats = []
for f in roads['features']:
    p = f['properties']
    lvl = p.get('level')
    # Interstates, all US highways, and major state highways (e.g. CA-99)
    if p.get('sov_a3') != 'USA' or not (lvl in ('Interstate', 'Federal') or (lvl == 'State' and p.get('type') == 'Major Highway')):
        continue
    if p.get('type') == 'Ferry Route':
        continue
    g = f['geometry']
    parts = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
    for cs in parts:
        cs = [(round(x, 5), round(y, 5)) for x, y in cs]
        if all(in48(*c) for c in cs) and len(cs) > 1:
            feats.append((LineString(cs), p.get('name'), lvl))
print('highway parts', len(feats))

named = [ln for ln, _, _ in feats]
name_tree = STRtree(named)
# Make roads that nearly touch actually connect (the source often leaves a few hundred meters between pieces):
# 1) merge line ends that sit within ~1.3 km of each other into one shared point
import shapely
ends = []
for i, ln in enumerate(named):
    cs = list(ln.coords); ends.append([i, 0, cs[0]]); ends.append([i, -1, cs[-1]])
parent = list(range(len(ends)))
def find(x):
    while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
    return x
etree = STRtree([Point(e[2]) for e in ends])
for k, e in enumerate(ends):
    for j in etree.query(Point(e[2]).buffer(0.012)):
        if j != k and hav(e[2], ends[j][2]) < 0.8: parent[find(j)] = find(k)
groups = {}
for k in range(len(ends)): groups.setdefault(find(k), []).append(k)
coords = [list(ln.coords) for ln in named]
merged_end = set()
for g_ in groups.values():
    if len(g_) < 2: continue
    cx = sum(ends[k][2][0] for k in g_) / len(g_); cy = sum(ends[k][2][1] for k in g_) / len(g_)
    for k in g_: i, end, _ = ends[k]; coords[i][end] = (cx, cy); merged_end.add(k)
# 2) a line end that stops just short of (or just past) another road: add a shared vertex on that road
lines = [LineString(c) for c in coords]
ltree = STRtree(lines)
inserts = {}
for k, (i, end, _) in enumerate(ends):
    p = Point(coords[i][end]); best = None
    for j in ltree.query(p.buffer(0.012)):
        if j == i: continue
        d = lines[j].distance(p)
        if hav((p.x, p.y), (p.x + d, p.y)) < 0.8 and (best is None or d < best[0]): best = (d, j)
    if best:
        j = best[1]; q = lines[j].interpolate(lines[j].project(p)); qq = (round(q.x, 6), round(q.y, 6))
        coords[i][end] = qq; inserts.setdefault(j, []).append((lines[j].project(q), qq))
for j, pts in inserts.items():
    ln = lines[j]; cs = list(ln.coords); cum = [0.0]
    for m in range(1, len(cs)): cum.append(cum[-1] + Point(cs[m - 1]).distance(Point(cs[m])))
    out = []; pts = sorted(pts); pi = 0
    for m in range(len(cs)):
        while pi < len(pts) and pts[pi][0] < cum[m]: out.append(pts[pi][1]); pi += 1
        out.append(cs[m])
    while pi < len(pts): out.append(pts[pi][1]); pi += 1
    coords[j] = out
noded = unary_union([LineString(c) for c in coords if len(c) > 1 and LineString(c).length > 0])
segs = list(noded.geoms) if hasattr(noded, 'geoms') else [noded]
print('noded segments', len(segs))

G = nx.Graph()
def key(c):
    return (round(c[0], 4), round(c[1], 4))
for s in segs:
    cs = [key(c) for c in s.coords]
    a, b = cs[0], cs[-1]
    if a == b:
        continue
    L = linelen(cs)
    if G.has_edge(a, b) and G[a][b]['miles'] <= L:
        continue
    G.add_edge(a, b, miles=L, coords=cs)

# Close small breaks in the source data: join every dead end to the nearest other node within 3 miles
nodes = list(G.nodes)
ptree = STRtree([Point(n) for n in nodes])
added = 0
for n in [n for n in nodes if G.degree(n) == 1]:
    best = None
    for i in ptree.query(Point(n).buffer(0.06)):
        m = nodes[i]
        if m == n or G.has_edge(n, m): continue
        d = hav(n, m)
        if d <= 3 and (best is None or d < best[0]): best = (d, m)
    if best:
        G.add_edge(n, best[1], miles=best[0] * 1.05, coords=[n, best[1]]); added += 1
print('gap joins', added)
comps = sorted(nx.connected_components(G), key=len, reverse=True)
print('components', [len(c) for c in comps[:8]])
G = G.subgraph(comps[0]).copy()

# Cities
places = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'raw','places.geojson')))
cands = []
for f in places['features']:
    p = f['properties']
    if p.get('adm0_a3') != 'USA':
        continue
    lon, lat = p['longitude'], p['latitude']
    if not in48(lon, lat):
        continue
    cands.append((p['pop_max'], p['nameascii'], p['adm1name'], lon, lat))
cands.sort(reverse=True)

ABBR = {'Alabama':'AL','Arizona':'AZ','Arkansas':'AR','California':'CA','Colorado':'CO','Connecticut':'CT','Delaware':'DE','District of Columbia':'DC','Florida':'FL','Georgia':'GA','Idaho':'ID','Illinois':'IL','Indiana':'IN','Iowa':'IA','Kansas':'KS','Kentucky':'KY','Louisiana':'LA','Maine':'ME','Maryland':'MD','Massachusetts':'MA','Michigan':'MI','Minnesota':'MN','Mississippi':'MS','Missouri':'MO','Montana':'MT','Nebraska':'NE','Nevada':'NV','New Hampshire':'NH','New Jersey':'NJ','New Mexico':'NM','New York':'NY','North Carolina':'NC','North Dakota':'ND','Ohio':'OH','Oklahoma':'OK','Oregon':'OR','Pennsylvania':'PA','Rhode Island':'RI','South Carolina':'SC','South Dakota':'SD','Tennessee':'TN','Texas':'TX','Utah':'UT','Vermont':'VT','Virginia':'VA','Washington':'WA','West Virginia':'WV','Wisconsin':'WI','Wyoming':'WY'}

edges_list = list(G.edges(data=True))
def edge_tree():
    lines = [LineString(d['coords']) for _, _, d in edges_list]
    return STRtree(lines), lines

MUST = ['Amarillo','Flagstaff','Cheyenne','Billings','Fargo','Sioux Falls','Rapid City','Missoula','Great Falls','Bismarck','Santa Fe','Midland','Abilene','Joplin','Springfield','Pocatello','Twin Falls','Elko','Grand Junction','Las Cruces','Yuma','Texarkana','Meridian','Savannah','Duluth','Sioux City','North Platte','Salina','Medford','Redding','Wichita Falls','Laredo','Barstow','Casper','Gallup','Bangor','Portland','Memphis','Kingman','St. George','Butte','Dodge City','Hays','Erie','Scranton','Roanoke','Wilmington']
chosen = []
MAXC = 160
seen=set()
for pop, name, st, lon, lat in cands:
    if name in MUST and name not in seen and not any(hav((lon, lat), (c['lon'], c['lat'])) < 45 for c in chosen):
        seen.add(name)
        chosen.append(dict(name=name, st=ABBR.get(st, st[:2].upper()), pop=pop, lon=lon, lat=lat))
print('must found', sorted(seen), 'missing', sorted(set(MUST)-seen))
for pop, name, st, lon, lat in cands:
    if len(chosen) >= MAXC:
        break
    if any(hav((lon, lat), (c['lon'], c['lat'])) < 45 for c in chosen):
        continue
    chosen.append(dict(name=name, st=ABBR.get(st, st[:2].upper()), pop=pop, lon=lon, lat=lat))
print('cities chosen', len(chosen))

final_cities = []
for c in chosen:
    tree, lines = edge_tree()
    pt = Point(c['lon'], c['lat'])
    i = tree.nearest(pt)
    ln = lines[i]
    proj = nearest_points(ln, pt)[0]
    dist = hav((proj.x, proj.y), (c['lon'], c['lat']))
    if dist > 35:
        print('skip (off interstate)', c['name'], round(dist))
        continue
    a, b, d = edges_list[i]
    cs = d['coords']
    # split coords at projected point
    t = ln.project(proj)
    acc = 0
    split_idx = len(cs) - 1
    for j in range(len(cs) - 1):
        seg = LineString([cs[j], cs[j+1]]).length
        if acc + seg >= t:
            split_idx = j
            break
        acc += seg
    pk = key((proj.x, proj.y))
    if pk in (cs[0], cs[-1]) or pk in G:
        node = pk if pk in G else (cs[0] if pk == cs[0] else cs[-1])
    else:
        first = cs[:split_idx+1] + [pk]
        second = [pk] + cs[split_idx+1:]
        # orient to edge endpoints a,b
        u, v = cs[0], cs[-1]
        G.remove_edge(a, b)
        G.add_edge(u, pk, miles=linelen(first), coords=first)
        G.add_edge(pk, v, miles=linelen(second), coords=second)
        node = pk
        edges_list = list(G.edges(data=True))
    if G.nodes[node].get('city'):
        print('dup node', c['name'], G.nodes[node]['city']['name'])
        continue
    c['access'] = round(dist, 1)
    G.nodes[node]['city'] = c
    final_cities.append(c)
print('cities on network', len(final_cities))

# Contract degree-2 non-city nodes
changed = True
while changed:
    changed = False
    for n in list(G.nodes):
        if n not in G or G.nodes[n].get('city') or G.degree(n) != 2:
            continue
        (u, d1), (v, d2) = [(m, G[n][m]) for m in G.neighbors(n)]
        if u == v or G.has_edge(u, v):
            continue
        c1 = d1['coords'] if d1['coords'][-1] == n else d1['coords'][::-1]
        c2 = d2['coords'] if d2['coords'][0] == n else d2['coords'][::-1]
        cs = c1 + c2[1:]
        G.remove_node(n)
        G.add_edge(u, v, miles=d1['miles'] + d2['miles'], coords=cs)
        changed = True

# contract degree-2 chains (geometry kept, junctions and cities stay as nodes)
changed = True
while changed:
    changed = False
    for n in list(G.nodes):
        if n not in G or G.nodes[n].get('city') or G.degree(n) != 2:
            continue
        (u, d1), (v, d2) = [(m, G[n][m]) for m in G.neighbors(n)]
        if u == v or G.has_edge(u, v):
            continue
        c1 = d1['coords'] if d1['coords'][-1] == n else d1['coords'][::-1]
        c2 = d2['coords'] if d2['coords'][0] == n else d2['coords'][::-1]
        G.remove_node(n)
        G.add_edge(u, v, miles=d1['miles'] + d2['miles'], coords=c1 + c2[1:])
        changed = True

print('final nodes', G.number_of_nodes(), 'edges', G.number_of_edges())

# Interstate name per edge from nearest original feature at midpoint
def ename(cs):
    ln = LineString(cs)
    mid = ln.interpolate(0.5, normalized=True)
    i = name_tree.nearest(mid)
    nm, lvl = feats[i][1], feats[i][2]
    if not nm: return ('', 'US' if lvl != 'Interstate' else 'I')
    if lvl == 'Interstate': return (('I-' + nm) if nm[0].isdigit() else nm, 'I')
    if lvl == 'Federal': return ('US-' + nm, 'US')
    return ('SR-' + nm, 'US')

idx = {n: i for i, n in enumerate(G.nodes)}
out_nodes = []
for n in G.nodes:
    c = G.nodes[n].get('city')
    out_nodes.append(dict(lon=n[0], lat=n[1], city=c))
out_edges = []
for a, b, d in G.edges(data=True):
    cs = d['coords']
    if cs[0] != a:
        cs = cs[::-1]
    simp = list(LineString(cs).simplify(0.01).coords)
    nm, cls = ename(cs)
    out_edges.append(dict(a=idx[a], b=idx[b], miles=round(d['miles'], 1), name=nm, cls=cls, coords=simp))
draw = [dict(c=1 if lvl == 'Interstate' else 0, coords=list(ln.simplify(0.004).coords)) for ln, _, lvl in feats]
json.dump(dict(nodes=out_nodes, edges=out_edges, draw=draw), open('pipeline/graph_raw.json', 'w'))
print('wrote graph_raw.json')
