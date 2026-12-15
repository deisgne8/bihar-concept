/* Illustrative voyage references from the supplied Bihar feedback, December 2026.
 * Canal/channel context: pancanal.com/plan-de-uso-de-suelo/
 * Torres Strait context: amsa.gov.au/safety-navigation/navigating-coastal-waters/under-keel-clearance-management-coastal-pilots
 * Houston approach: swg.usace.army.mil/Projects/Houston-Ship-Channel-Improvement-Project/
 * These design courses are not AIS records or navigational instructions.
 */
(() => {
  const port = (id, name, country, lon, lat) => ({id, name, country, lon, lat});
  const houston = port('houston', 'Houston', 'USA', -95.273, 29.748);
  const gulfExit = [
    [-95.255,29.739],[-95.226,29.732],[-95.19,29.72],[-95.137,29.72],
    [-95.096,29.746],[-95.064,29.744],[-95.044,29.712],[-95.02,29.684],
    [-94.98,29.67],[-94.93,29.62],[-94.85,29.5],[-94.78,29.39],
    [-94.733,29.346],[-94.70,29.30],[-94.68,29.25],[-94.5,29.05]
  ];
  const yucatan = [[-93,27],[-90,25],[-87,23],[-85.6,21.8],[-85.3,21],[-84.5,19.5]];
  const panama = [
    [-79.9186,9.3874],[-79.9227,9.2722],[-79.9241,9.21],[-79.8667,9.1783],
    [-79.8451,9.1841],[-79.8136,9.159],[-79.804,9.121],[-79.7686,9.1116],
    [-79.7226,9.1177],[-79.6845,9.0962],[-79.6749,9.0768],[-79.6631,9.061],
    [-79.6502,9.0475],[-79.6374,9.0337],[-79.6248,9.021],[-79.607,9.0075],
    [-79.59,8.985],[-79.579,8.963],[-79.57,8.93],[-79.55,8.85]
  ];
  const voyages = [
    {
      id:'pisco-chiba', title:'Peru to Japan', focus:[-150,10],
      ports:[port('pisco','Pisco','Peru',-76.29,-13.8),port('chiba','Chiba','Japan',140.07,35.58)],
      legs:[[
        [-76.35,-13.75],[-76.5,-13.7],[-76.7,-13.9],[-77,-14.5],[-82,-16],[-94,-17],[-110,-13],[-130,-6],[-150,4],
        [-170,15],[175,24],[160,30],[148,32],[142,33.5],[140.5,34.3],
        [139.78,34.9],[139.77,35.1],[139.8,35.3],[140,35.5],[140.07,35.58]
      ]],
      passages:['International Date Line'], status:'illustrative',
      description:'Pisco across the South, Central and North Pacific to Chiba.'
    },
    {
      id:'houston-esmeraldas', title:'Houston to Ecuador', focus:[-86,16],
      ports:[houston,port('esmeraldas','Esmeraldas','Ecuador',-79.67,1.0)],
      legs:[[
        ...gulfExit,...yucatan,[-82,16],[-80.5,12],[-79.7,10],...panama,
        [-79.45,8.35],[-79.6,7.7],[-80.1,7.1],[-80.3,6.3],[-80.5,4],
        [-80.4,2],[-79.9,1.25],[-79.67,1.0]
      ]],
      passages:['Yucatán Channel','Panama Canal'],status:'illustrative',
      description:'Through the Gulf of Mexico, Yucatán Channel and Panama locks into the Pacific.'
    },
    {
      id:'paranagua-chittagong',title:'Brazil to Bangladesh',focus:[21,-8],
      ports:[
        port('paranagua','Paranaguá','Brazil',-48.5,-25.5),
        port('maputo','Maputo','Mozambique',32.57,-25.97),
        port('toamasina','Toamasina','Madagascar',49.44,-18.15),
        port('chittagong','Chittagong','Bangladesh',91.8,22.3)
      ],
      legs:[
        [[-48.2,-25.6],[-47,-27],[-42,-31],[-30,-35],[-15,-37],[0,-38],
         [15,-38],[23,-37],[30,-35.8],[34,-32],[35,-29],[34,-27],
         [33.4,-25.8],[33.1,-25.78],[32.85,-25.85],[32.7,-25.95],[32.57,-25.97]],
        [[32.7,-25.95],[32.85,-25.85],[33.1,-25.78],[33.4,-25.8],[34,-26],[37,-24.5],[40,-24.3],[42,-25.5],[44,-27],
         [46,-27],[49,-26.5],[51,-24],[52,-21],[50.5,-18.5],[49.44,-18.15]],
        [[50.5,-18],[53,-15],[58,-9],[65,-3],[73,3],[77,4.5],[80,4.5],
         [84,6],[87,10],[89,16],[91,20],[91.7,21.6],[91.8,22.3]]
      ],
      passages:['Cape of Good Hope','Mozambique Channel'],status:'illustrative',
      description:'Four port calls, rounding southern Africa and Madagascar before entering the Bay of Bengal.'
    },
    {
      id:'yeosu-botany',title:'South Korea to Australia',focus:[149,1],
      ports:[port('yeosu','Yeosu','South Korea',127.77,34.73),port('botany','Botany Bay','Australia',151.2,-33.97)],
      legs:[[
        [127.86,34.7],[128,34.5],[128,34],[127.5,33],[127,31.5],[129,29.5],[132,26],
        [136,20],[140,14],[148,7],[157,0],[165,-5],[170,-10],[171,-16],
        [170,-24],[165,-27],[157,-29],[153.5,-31],[152,-33.4],[151.5,-34.15],
        [151.25,-34.04],[151.2,-33.97]
      ]],
      passages:[],status:'illustrative',
      description:'East of the Philippines and Solomon Islands, then through the Coral Sea to Botany Bay.'
    },
    {
      id:'cairns-kerteh',title:'Australia to Malaysia',focus:[125,-6],
      ports:[port('cairns','Cairns','Australia',145.78,-16.92),port('kerteh','Kerteh','Malaysia',103.47,4.59)],
      legs:[[
        [146.4,-16.5],[146.8,-15.5],[146.4,-14.5],[145.8,-13.2],[145.1,-12],
        [144.2,-10.5],[143.5,-9.8],[143.3,-9.65],[142.9,-9.8],[142.7,-10],
        [142.5,-10.25],[142.1,-10.5],[141.5,-10.55],[139,-10.5],[136,-9.5],
        [132,-6.5],[130,-6.5],[128,-6.5],[125,-7.2],[122,-7.2],[119,-6.8],
        [116,-6.1],[113,-5.7],[110,-5.3],[109.5,-3],[109,-1],[108,1],
        [106,3],[104,4.5],[103.47,4.59]
      ]],
      passages:['Torres Strait','Karimata Strait'],status:'proposed',
      confirmation:'Torres Strait transit pending confirmation.',
      description:'Via Torres Strait, the Arafura, Banda, Flores and Java seas, then Karimata Strait.'
    },
    {
      id:'houston-santos',title:'Houston to Brazil',focus:[-64,4],
      ports:[houston,port('santos','Santos','Brazil',-46.3,-23.98)],
      legs:[[
        ...gulfExit,...yucatan,[-82,18],[-77,16.5],[-72,15],[-67,14.5],
        [-63.5,14.5],[-61.6,14.3],[-61.1,14.2],[-60.7,14.25],
        [-57,14],[-53,11],[-49,7],[-44,4],[-38,0],[-33,-4],[-32,-9],
        [-34,-15],[-37,-21],[-41,-24],[-44,-25.5],[-46,-24.4],[-46.3,-23.98]
      ]],
      passages:['Yucatán Channel','Lesser Antilles Passage'],status:'illustrative-pending',
      confirmation:'Illustrative voyage; actual passage pending confirmation.',
      description:'Through the Caribbean and Lesser Antilles, then offshore along Brazil’s northern and eastern coasts.'
    }
  ];
  const passages = [
    {name:'International Date Line',lon:180,lat:21},
    {name:'Yucatán Channel',lon:-85.5,lat:21.3},
    {name:'Panama Canal',lon:-79.72,lat:9.12},
    {name:'Cape of Good Hope',lon:18.45,lat:-34.5},
    {name:'Mozambique Channel',lon:39.5,lat:-23},
    {name:'Torres Strait',lon:142.2,lat:-10.5},
    {name:'Karimata Strait',lon:109,lat:-1.5},
    {name:'Lesser Antilles Passage',lon:-61.1,lat:14.2}
  ];
  window.BiharGlobeVoyages = Object.freeze({voyages,passages});
})();
