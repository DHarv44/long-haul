const fs=require('fs');fs.writeFileSync('/tmp/combined.js',fs.readFileSync(__dirname+'/../src/catalog.js','utf8')+'\n'+fs.readFileSync(__dirname+'/../src/sim.js','utf8'));const S=require('/tmp/combined.js');
S.initData(JSON.parse(fs.readFileSync(__dirname+'/../data/data.json')));
const D=S.D; const hq=D.cities.find(c=>D.nodes[c].c.n==='Houston');
for (const mode of ['lease','authority','yard','loan']) {
  S.newGame('Test '+mode, mode, hq); const G=S.G;
  G.settings.pauseOnIdle=false;
  for (const t of G.trucks) t.auto=true;
  const t0=Date.now(); const days=60;
  for(let i=0;i<days*1440;i++) S.stepMinute();
  const w=G.weeks.slice(0,4).map(w=>Object.fromEntries(Object.entries(w).filter(([k])=>!['start','end'].includes(k)).map(([k,v])=>[k,Math.round(v)])));
  console.log(mode,'ms',Date.now()-t0,'cash',Math.round(G.cash),'delivered',G.stats.delivered,'late',G.stats.late,'miles',Math.round(G.stats.miles),'rev',G.stats.rev,'loads open',G.loads.length,'drivers',G.drivers.length,'over',G.over);
  console.log(' trucks', G.trucks.map(t=>`${t.name} ${t.status} odo+${Math.round(t.st.miles)} loaded ${Math.round(t.st.loaded)} rev ${Math.round(t.st.rev)} cost ${Math.round(t.st.cost)} cond ${t.cond.toFixed(2)}`).join(' | '));
  console.log(' week', JSON.stringify(w[1]));
  console.log(' alerts', G.alerts.slice(0,6).map(a=>a.msg).join(' || '));
}
