import json,networkx as nx
g=json.load(open('pipeline/graph_raw.json'))
G=nx.Graph()
for e in g['edges']:
  t=e['miles']/(1.0 if e['cls']=='I' else 0.87)
  if G.has_edge(e['a'],e['b']) and G[e['a']][e['b']]['t']<=t: continue
  G.add_edge(e['a'],e['b'],t=t,m=e['miles'],nm=e['name'])
cid={n['city']['name']+','+n['city']['st']:i for i,n in enumerate(g['nodes']) if n['city']}
def path(a,b):
  p=nx.shortest_path(G,cid[a],cid[b],weight='t'); m=sum(G[p[i]][p[i+1]]['m'] for i in range(len(p)-1))
  names=[]
  for i in range(len(p)-1):
    nm=G[p[i]][p[i+1]]['nm']
    if nm and (not names or names[-1]!=nm): names.append(nm)
  return round(m), names[:10]
# real-world driving miles (approx, common routing) for reference
REAL={('Dallas,TX','Oklahoma City,OK'):206,('Houston,TX','Wichita Falls,TX'):360,('Dallas,TX','Wichita Falls,TX'):140,('Houston,TX','Dallas,TX'):239,('Houston,TX','Wichita,KS'):600,('Los Angeles,CA','Phoenix,AZ'):372,('Chicago,IL','New York,NY'):790,('Fresno,CA','Los Angeles,CA'):220,('McAllen,TX','Houston,TX'):350,('Amarillo,TX','Dallas,TX'):365,('Denver,CO','Amarillo,TX'):425,('Laredo,TX','San Antonio,TX'):157,('Houston,TX','Los Angeles,CA'):1547,('Seattle,WA','Miami,FL'):3300,('Atlanta,GA','Nashville,TN'):250,('Kansas City,MO','St. Louis,MO'):248,('Memphis,TN','Little Rock,AR'):137,('Salt Lake City,UT','Denver,CO'):520,('Minneapolis,MN','Chicago,IL'):408,('Albuquerque,NM','Phoenix,AZ'):420,('Boise,ID','Portland,OR'):430,('San Antonio,TX','Houston,TX'):197,('Dallas,TX','Austin,TX'):195,('Oklahoma City,OK','Wichita,KS'):160,('Tulsa,OK','Dallas,TX'):257,('Fort Worth,TX','Amarillo,TX'):340}
bad=0
for (a,b),real in REAL.items():
  if a not in cid or b not in cid: print('missing',a,b); continue
  m,names=path(a,b); off=(m-real)/real
  flag='  <-- CHECK' if abs(off)>0.10 else ''
  if flag: bad+=1
  print(f"{a:20s} -> {b:20s} {m:5d} mi (real ~{real}) {off:+.0%} {' / '.join(names[:6])}{flag}")
print('off by >10%:',bad,'of',len(REAL))
