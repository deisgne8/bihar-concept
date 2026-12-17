/* Run: node scripts/check-globe-routes.cjs [--countries /path/to/countries-50m.json]
 * Optional geometry: https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json
 * Natural Earth data is suitable for a design-level land-crossing audit, not navigation.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const sandbox={window:{}};vm.createContext(sandbox);
for(const name of ['globe-geography.js','globe-math.js','globe-voyages.js','shipping-network.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets',name),'utf8'),sandbox);
const {BiharGlobeMath:M,BiharGlobeVoyages:data,BiharShippingNetwork:network}=sandbox.window;
const close=(a,b)=>M.angle(a,b)<1e-6;
assert.equal(data.voyages.length,6);assert.equal(network.routes.length,59);
assert.deepEqual(Array.from(M.unwrap([[-170,0],[175,0],[160,0]]),p=>p[0]),[-170,-185,-200]);
assert.equal(M.uniqueEdges([[M.toVector(0,0),M.toVector(1,0)],[M.toVector(1,0),M.toVector(0,0)]]).length,1);
const prepared=data.voyages.map(M.prepareVoyage);
const preparedNetwork=network.routes.map(route=>({
  id:`network: ${route.port}, ${route.country}`,
  legs:[M.buildRoute([network.hub.lon,network.hub.lat],route.waypoints)]
}));
network.routes.forEach((route,index)=>{
  const points=preparedNetwork[index].legs[0].points;
  assert(close(points[0],M.toVector(network.hub.lon,network.hub.lat)),'every global route starts in Jeddah');
  assert(close(points.at(-1),M.toVector(route.lon,route.lat)),`${route.port}: retain the port endpoint`);
  points.forEach((p,i)=>{
    assert(p.every(Number.isFinite));
    if(i)assert(M.angle(p,points[i-1])<=.121*M.RAD,`${route.port}: no route jumps`);
  });
});
for(const voyage of prepared){
  assert.equal(voyage.legs.length,voyage.ports.length-1,`${voyage.id}: retain every port call`);
  voyage.legs.forEach((leg,index)=>{
    assert(close(leg.points[0],voyage.ports[index].vector));assert(close(leg.points.at(-1),voyage.ports[index+1].vector));
    leg.points.forEach((p,i)=>{assert(p.every(Number.isFinite));assert(Math.abs(Math.hypot(...p)-1)<1e-8);if(i)assert(M.angle(p,leg.points[i-1])<=.121*M.RAD,`${voyage.id}: no jumps`);});
    const longitudes=leg.geographic.map(p=>p[0]);
    assert(longitudes.every((lon,i)=>!i||Math.abs(lon-longitudes[i-1])<1),`${voyage.id}: continuous date-line crossing`);
  });
  assert(close(M.locate(voyage,0).vector,voyage.ports[0].vector));assert(close(M.locate(voyage,1).vector,voyage.ports.at(-1).vector));
  let previous=-1;for(let t=0;t<=M.duration(voyage);t+=.05){const next=M.voyageProgress(voyage,t);assert(next>=previous-1e-9);assert(next>=0&&next<=1);previous=next;}
  for(let index=1;index<voyage.ports.length-1;index++){
    const arrival=3+32*voyage.ports[index].progress+(index-1)*1.3;
    assert(Math.abs(M.voyageProgress(voyage,arrival+.65)-voyage.ports[index].progress)<1e-8,`${voyage.id}: dwell at ${voyage.ports[index].name}`);
  }
}
assert.equal(prepared[2].ports.length,4);
assert(data.voyages[4].confirmation.includes('pending'));assert(data.voyages[5].confirmation.includes('pending'));
assert(prepared[0].legs[0].length<Math.PI, 'Pacific route takes the date-line crossing');
console.log('PASS: six voyages, 59 preserved connections, exact port calls, directional progress, port dwells, date-line continuity and edge deduplication.');
const option=process.argv.indexOf('--countries');
if(option!==-1){
  const topo=JSON.parse(fs.readFileSync(process.argv[option+1],'utf8'));
  const arcs=topo.arcs.map(arc=>{let x=0,y=0;return arc.map(p=>[(x+=p[0])*topo.transform.scale[0]+topo.transform.translate[0],(y+=p[1])*topo.transform.scale[1]+topo.transform.translate[1]])});
  const ring=ids=>M.unwrap(ids.flatMap((id,i)=>{const a=id<0?[...arcs[~id]].reverse():arcs[id];return i?a.slice(1):a}));
  const polygons=topo.objects.countries.geometries.flatMap(g=>(g.type==='Polygon'?[g.arcs]:g.arcs).map(p=>{
    const rings=p.map(ring);return {name:g.properties.name,rings,bounds:[Math.min(...rings[0].map(p=>p[0])),Math.min(...rings[0].map(p=>p[1])),Math.max(...rings[0].map(p=>p[0])),Math.max(...rings[0].map(p=>p[1]))]};
  }));
  function inside(p,r){let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
  // Index candidate polygons so the complete global network can be checked densely.
  const grid=new Map();
  for(const polygon of polygons){
    const b=polygon.bounds;
    for(let x=Math.floor(b[0]);x<=Math.floor(b[2]);x++)for(let y=Math.floor(b[1]);y<=Math.floor(b[3]);y++){
      const key=((x+180)%360+360)%360+':'+y;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(polygon);
    }
  }
  function land(original){
    const key=((Math.floor(original[0])+180)%360+360)%360+':'+Math.floor(original[1]);
    for(const o of grid.get(key)||[]){const b=o.bounds,p=[o.rings[0][0][0]+M.longitudeDelta(original[0]-o.rings[0][0][0]),original[1]];
    if(p[0]<b[0]||p[0]>b[2]||p[1]<b[1]||p[1]>b[3])continue;
    if(inside(p,o.rings[0])&&!o.rings.slice(1).some(r=>inside(p,r)))return o.name;}return null;}
  // The generalized shoreline omits these actual narrow waterways/harbour interiors.
  // These small, named exceptions are reported separately, never treated as open-ocean clearance.
  const narrowWaterways=[
    {name:'Houston Ship Channel',country:'United States of America',box:[-95.29,29.67,-94.98,29.77]},
    {name:'Panama Canal locks and lake',country:'Panama',box:[-79.94,8.88,-79.53,9.4]},
    {name:'Maputo harbour',country:'Mozambique',box:[32.56,-25.99,32.63,-25.94]},
    {name:'Cairns harbour',country:'Australia',box:[145.77,-16.94,145.82,-16.89]},
    {name:'Suez Canal',country:'Egypt',box:[32.27,29.94,32.61,31.3]},
    {name:'Bosphorus channel',country:'Turkey',box:[29.04,41.11,29.16,41.22]},
    {name:'Western Scheldt and Antwerp docks',country:'Netherlands',box:[3.9,51.33,4.27,51.43]},
    {name:'Western Scheldt and Antwerp docks',country:'Belgium',box:[3.9,51.33,4.27,51.43]},
    {name:'Lower Elbe and Hamburg harbour',country:'Germany',box:[9.6,53.51,9.92,53.62]}
  ];
  let audited=0;const exceptions=new Set(),failures=[];
  for(const voyage of [...prepared,...preparedNetwork])for(const leg of voyage.legs)for(const chain of [leg.trace,leg.points])for(let i=1;i<chain.length;i++)for(let j=1;j<=12;j++){
    const point=M.toGeo(M.slerp(chain[i-1],chain[i],j/12));audited++;
    const country=land(point);if(!country)continue;
    const exception=narrowWaterways.find(w=>w.country===country&&point[0]>=w.box[0]&&point[0]<=w.box[2]&&point[1]>=w.box[1]&&point[1]<=w.box[3]);
    if(exception)exceptions.add(exception.name);else failures.push({voyage:voyage.id,country,point});
  }
  assert.equal(failures.length,0,JSON.stringify(failures.slice(0,10)));
  console.log(`PASS: ${audited.toLocaleString()} geography samples across six voyages and all 59 global connections; no open-ocean land crossings. Separately reviewed generalized-waterway exceptions: ${[...exceptions].join(', ')}.`);
}
