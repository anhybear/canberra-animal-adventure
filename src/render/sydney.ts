import * as THREE from 'three';
import { addOperaHouse, podiumHeight } from './operaHouse';
import { Scenery, addFlag, material, texture, random, surfaceTexture, leafyFringeTexture, masonryTexture } from './world';
import type { V3, Collider, TreeObstacle } from './world';
import type { TownPlan, TownScenery } from './regions';

type Point = [number, number];
// One outline drives the shoreline, swimming and the paved harbour edge.
const bennelongPoint: Point[] = [[8.45,-12.6],[8.65,-26.8],[9.2,-28.5],[11,-29.5],[13,-30.1],[15.8,-30.45],[18.1,-30.1],[20.5,-29.1],[22.1,-27.65],[22.8,-25],[23.45,-15],[25,-13.3]];
const southShore: Point[] = [[-220,70],[-204,49],[-183,46],[-171,27],[-148,22],[-133,7],[-121,-2],[-107,-7],[-98,-2],[-91,12],[-80,9],[-74,-2],[-75,-16],[-52,-13],[-39,-12],[-31,-10],[-19,-9],[-11,-5],[5,-5],...bennelongPoint,[30,-11],[37,-10],[43,-16],[43,-25],[43,-52],[82,-52],[85,-25],[97,-19],[109,-14],[119,-24],[126,-39],[143,-47],[161,-40],[179,-51],[197,-63],[220,-69],[220,220],[-220,220]];
const northShore: Point[] = [[-220,-220],[220,-220],[220,-140],[199,-126],[186,-107],[166,-111],[152,-93],[138,-84],[125,-89],[111,-76],[93,-71],[73,-75],[43,-65],[24,-61],[15,-55],[3,-59],[-8,-53],[-17,-49],[-25,-46],[-34,-47],[-48,-41],[-60,-43],[-78,-49],[-110,-42],[-122,-35],[-135,-18],[-148,-11],[-158,-9],[-168,-13],[-177,1],[-187,10],[-202,15],[-220,9]];
const inside = (x: number, z: number, points: Point[]) => {
  let yes = false;
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i], b=points[j];
    if ((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) yes=!yes;
  }
  return yes;
};
const deckY = 3.37;
// Include the north landing and room to turn beyond the end of the ramp.
const walkRadius = 63;
function bridgeHeight(x: number,z: number) {
  if (Math.abs(x+25)>2.45 || z>1 || z< -55) return undefined;
  return 0.12+(deckY-.12)*Math.min(1,Math.max(0,(1-z)/11),Math.max(0,(z+55)/9));
}
function groundHeight(x: number,z: number) {
  if(x>=43) return 0;
  const bridge=bridgeHeight(x,z);
  if(bridge!==undefined) return bridge;
  return podiumHeight(x,z);
}
function isWater(x: number,z: number) {
  if(bridgeHeight(x,z)!==undefined) return false;
  // Ferry fingers are also playable, with their surface flush to the quay.
  if([-7,-2,3].some(px=>Math.abs(x-px)<0.78) && z>=-11.5 && z<=-4) return false;
  return !inside(x,z,southShore) && !inside(x,z,northShore);
}

export const sydney: TownPlan = {
  id:'sydney', name:'Sydney', code:'SYD', raceName:'Harbour Dash', walkRadius,
  landmarks:[
    {id:'sydney-opera',name:'Sydney Opera House',shortName:'Opera House',position:[16,0.12,-12],radius:6,color:'#fff0cc'},
    {id:'sydney-bridge',name:'Sydney Harbour Bridge',shortName:'Harbour Bridge',position:[-25,deckY,-16],radius:5,color:'#9ec7db'},
    {id:'sydney-quay',name:'Circular Quay',shortName:'Circular Quay',position:[0,0.12,-2],radius:5,color:'#f4cb52'},
    {id:'sydney-gardens',name:'Royal Botanic Garden',shortName:'Botanic Garden',position:[29,0.12,3],radius:5,color:'#95cf81'},
    {id:'sydney-rocks',name:'The Rocks',shortName:'The Rocks',position:[-34,0.12,5],radius:5,color:'#ddad81'},
  ],
  raceRoute:[[0,-2],[12,-9],[28,-7],[29,10],[5,17],[-22,4],[-25,-20],[-25,-5],[0,8]],
  leaves:[[-7,-9],[3,-9],[15,-14],[23,-14],[32,-4],[34,9],[25,18],[11,21],[-8,19],[-20,10],[-34,5],[-40,-6],[-25,-24],[-25,-56]],
  build:createSydney,
};

function createSydney(): TownScenery {
  const root=new THREE.Group(); root.name='Sydney Harbour';
  const scene=new Scenery(48), rand=random(7206);
  const colliders:Collider[]=[],treeObstacles:TreeObstacle[]=[];
  const stoneMap=texture('stone'); stoneMap.repeat.set(1.5,1.5);
  const grassMap=texture('grass'); grassMap.repeat.set(.22,.22);
  const pavers=surfaceTexture('pavers');
  const bark=surfaceTexture('bark');
  const palette={
    stone:new THREE.MeshStandardMaterial({color:'#c9b493',map:stoneMap,roughness:.95}),
    paving:new THREE.MeshStandardMaterial({color:'#d5ceba',map:pavers,bumpMap:pavers,bumpScale:.018,roughness:.91}),
    grass:new THREE.MeshStandardMaterial({color:'#9da977',map:grassMap,roughness:1}),
    steel:material('#42555c',.55), rail:material('#879795',.46), dark:material('#233b40',.6),
    white:material('#f6f1df',.6), glass:material('#315d69',.25), wood:material('#987250'),
    road:material('#626d6d'), yellow:material('#efbe39'), green:material('#2b715a'),
    bark:new THREE.MeshStandardMaterial({color:'#8f8b73',map:bark,roughness:1}),
    leaves:['#3d6547','#527a4e','#6d8a55','#829662'].map(c=>material(c)),
  };
  palette.paving.userData.worldUVScale=.35;palette.glass.side=THREE.DoubleSide;
  const plane=(points:Point[],height:number,mat:THREE.Material)=>{
    const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
    const g=new THREE.ShapeGeometry(shape); scene.add(g,mat,[0,height,0],[1,1,1],[-Math.PI/2,0,0]);g.dispose();
  };
  // Clip the land at the runway boundary so the airport remains exactly at its shared elevation.
  const airportSide=(east:boolean)=>{
    const points:Point[]=[];
    for(let i=0;i<southShore.length;i++){
      const a=southShore[i],b=southShore[(i+1)%southShore.length],inA=east?a[0]>=43:a[0]<=43,inB=east?b[0]>=43:b[0]<=43;
      if(inA!==inB){const t=(43-a[0])/(b[0]-a[0]);points.push([43,a[1]+(b[1]-a[1])*t]);}
      if(inB)points.push(b);
    }
    return points;
  };
  plane(airportSide(false),.09,palette.grass);plane(airportSide(true),-.045,palette.grass);
  plane(northShore,.09,palette.grass);
  plane([[-14,-2],[5,-2],[9,4],[8,12],[-12,12]],.112,palette.paving);
  for(let x=-12;x<=8;x+=4) scene.box(palette.stone,[x,.14,5],[.08,.02,13]);
  for(let z=0;z<=12;z+=4) scene.box(palette.stone,[-2,.14,z],[20,.02,.08]);
  const waterMap=texture('water');waterMap.repeat.set(38,38);
  const harbourShape=new THREE.Shape([new THREE.Vector2(-325,-325),new THREE.Vector2(325,-325),new THREE.Vector2(325,325),new THREE.Vector2(-325,325)]);
  for(const land of [southShore,northShore])harbourShape.holes.push(new THREE.Path(land.map(([x,z])=>new THREE.Vector2(x,-z))));
  const harbourGeometry=new THREE.ShapeGeometry(harbourShape),harbourUV=harbourGeometry.getAttribute('uv');
  for(let i=0;i<harbourUV.count;i++)harbourUV.setXY(i,(harbourUV.getX(i)+325)/650,(harbourUV.getY(i)+325)/650);
  const water=new THREE.Mesh(harbourGeometry,new THREE.MeshStandardMaterial({color:'#347d89',roughness:.23,metalness:.3,bumpMap:waterMap,bumpScale:.12}));
  water.rotation.x=-Math.PI/2;water.position.y=.055;water.receiveShadow=true;water.name='Sydney Harbour reflective water';root.add(water);

  const segment=(a:Point,b:Point,width:number,mat:THREE.Material,y=.115)=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    scene.box(mat,[(a[0]+b[0])/2,y,(a[1]+b[1])/2],[width,.04,length],[0,Math.atan2(b[0]-a[0],b[1]-a[1]),0]);
  };
  const path=(points:Point[],width:number,mat=palette.paving)=>points.slice(1).forEach((b,i)=>segment(points[i],b,width,mat));
  // Sandstone seawalls: capstones, lower tide band and individual coping blocks.
  const edgeFoam=new THREE.MeshBasicMaterial({color:'#bdd8cc',transparent:true,opacity:.17,depthWrite:false});
  const shallows=new THREE.MeshBasicMaterial({color:'#7cafa0',transparent:true,opacity:.13,depthWrite:false});
  const shore=(points:Point[],start:number,end:number)=>{
    for(let i=start;i<end;i++){
      const a=points[i],b=points[i+1],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      segment(a,b,.45,palette.stone,-.12);segment(a,b,.58,palette.paving,.18);
      const nx=(b[1]-a[1])/length,nz=-(b[0]-a[0])/length;
      if(length<60){segment([a[0]+nx*.8,a[1]+nz*.8],[b[0]+nx*.8,b[1]+nz*.8],1.1,shallows,.058);segment([a[0]+nx*.4,a[1]+nz*.4],[b[0]+nx*.4,b[1]+nz*.4],.13,edgeFoam,.064);}
      const count=Math.ceil(length/1.4);
      for(let j=0;j<count;j++){
        const t=(j+.5)/count;
        scene.box(palette.stone,[THREE.MathUtils.lerp(a[0],b[0],t),.05,THREE.MathUtils.lerp(a[1],b[1],t)],[.52,.35,length/count-.04],[0,Math.atan2(b[0]-a[0],b[1]-a[1]),0]);
      }
    }
  };
  shore(southShore,southShore.findIndex(p=>p[0]===-75),southShore.findIndex(p=>p[0]===85));shore(northShore,northShore.findIndex(p=>p[0]===24),northShore.findIndex(p=>p[0]===-78));
  path([[-51,-10],[-39,-9],[-30,-7],[-19,-6],[-10,-2],[5,-2],[10,-10],[11,-25],[14,-28],[18,-28],[21,-23],[23,-15],[29,-8],[37,-7],[41,-12]],2.8);
  path([[0,8],[0,-2]],5);path([[-40,4],[-23,3],[-8,7],[10,8],[27,6],[41,-12]],3.2);
  path([[-22,3],[-21,14],[-8,19],[8,20],[23,15],[31,3]],2.6);
  path([[15,-12],[15,0],[22,12],[30,20]],2.5);
  path([[-43,23],[-34,15],[-34,5],[-31,-6]],2.4);
  path([[-47,-51],[-27,-50],[-14,-53],[5,-61],[21,-59],[37,-64]],3);
  // The north ramp meets a tree-lined street, with a footpath behind the kerb.
  path([[-58,-55],[-44,-57.5],[-13,-57.5],[-1,-63],[26,-66]],5.1,palette.road);
  segment([-44,-60.7],[-13,-60.7],1.3,palette.paving);
  for(let x=-43;x<-13;x+=2.5)scene.box(palette.white,[x,.145,-57.5],[1.2,.016,.08]);
  for(const side of [-1,1])scene.box(palette.white,[-25+side*1.15,.17,-55.03],[1.97,.012,.12]);
  // A quiet city street south of the walking precinct.
  path([[-65,28],[-40,28],[-20,28],[0,28],[23,28],[42,28]],6,palette.road);
  for(let x=-62;x<43;x+=3)scene.box(palette.white,[x,.145,28],[1.5,.02,.1]);
  path([[-45,25],[-20,25],[3,25],[40,25]],1.5);

  plane([...bennelongPoint,[25,-9],[20,-7],[10,-7]],.145,palette.paving);
  addOperaHouse(scene,colliders,pavers);

  // The through arch springs from the waterline, crosses the deck and
  // narrows at the crown. The roadway is suspended from the lower chord.
  const bridgeX = -25, near = -10, far = -46, span = near - far, panels = 28;
  const steel = material('#36434b', .63), girder = material('#4e5d60', .56);
  const arch = (t: number, top: boolean) => {
    const rise = 4 * t * (1 - t);
    return top ? 4.19 + 5.97 * rise : .53 + 8.17 * rise;
  };
  // A single set of heights drives both approach grades, paint and railings.
  const roadY = (z: number) => bridgeHeight(bridgeX, z)!;
  for (const [a, b] of [[-55, far], [far, near], [near, 1]]) {
    const y = (roadY(a) + roadY(b)) / 2, z = (a + b) / 2;
    const angle = Math.atan2(roadY(a) - roadY(b), b - a), length = (b - a) / Math.cos(angle);
    scene.box(palette.road, [bridgeX, y - .17, z], [4.9, .33, length], [angle, 0, 0]);
    for (const side of [-1, 1]) {
      const x = bridgeX + side * 2.24;
      scene.box(steel, [x, y - .26, z], [.52, .32, length], [angle, 0, 0]);
      scene.box(palette.paving, [x, y + .034, z], [.48, .075, length], [angle, 0, 0]);
      scene.box(palette.white, [bridgeX + side * 1.78, y + .022, z], [.048, .013, length], [angle, 0, 0]);
      for (const h of [.35, .68]) scene.box(girder, [x + side * .15, y + h, z], [.08, .065, length], [angle, 0, 0]);
    }
    const count = Math.round(length / 1.18);
    for (let i = 0; i < count; i++) {
      const p = THREE.MathUtils.lerp(a, b, (i + .5) / count), h = roadY(p);
      scene.box(palette.white, [bridgeX, h + .019, p], [.071, .018, .63], [angle, 0, 0]);
      for (const dx of [-2.39, 2.39]) scene.box(girder, [bridgeX + dx, h + .37, p], [.068, .68, .068]);
    }
  }
  for (let i = 0; i <= panels; i++) {
    const t = i / panels, n = Math.min(1, (i + 1) / panels);
    const z = near - span * t, nz = near - span * n;
    const high = arch(t, true), low = arch(t, false);
    for (const dx of [-2.1, 2.1]) {
      const x = bridgeX + dx;
      scene.box(steel, [x, (high + low) / 2, z], [.105, high - low, .104]);
      if (low > deckY) scene.box(steel, [x, (low + deckY) / 2, z], [.067, low - deckY, .066]);
      if (i === panels) continue;
      for (const top of [false, true]) {
        const a = arch(t, top), b = arch(n, top);
        const length = Math.hypot(b - a, nz - z), tilt = Math.atan2(b - a, z - nz);
        scene.box(steel, [x, (a + b) / 2, (z + nz) / 2], [.24, .17, length + .035], [tilt, 0, 0]);
        scene.box(girder, [x, (a + b) / 2 + .084, (z + nz) / 2], [.30, .043, length + .06], [tilt, 0, 0]);
      }
      const inward = i < panels / 2;
      scene.beam(steel, [x, inward ? high : low, z], [x, arch(n, !inward), nz], .062);
      if (high > 7 && i % 2 === 0 && i + 2 < panels) {
        scene.beam(girder, [x, high, z], [bridgeX - dx, arch(t + 2 / panels, true), z - 2 * span / panels], .055);
      }
    }
    if (high > 7) scene.box(steel, [bridgeX, high, z], [4.2, .115, .132]);
    scene.box(steel, [bridgeX, deckY - .4, z], [4.88, .21, .14]);
  }

  const wind = { value: 0 }, crown = new THREE.Group();
  crown.position.set(bridgeX, arch(.5, true), (near + far) / 2);
  crown.rotation.y = -Math.PI / 2;
  root.add(crown);
  for (const side of [-1, 1]) {
    scene.cylinder(palette.rail, [bridgeX + side * 1.8, crown.position.y + .87, crown.position.z], .037, 1.76);
    addFlag(crown, 0, 1.39, -side * 1.8, wind, side < 0 ? 'national' : 'aboriginal');
  }

  // Granite pylons taper behind the lookout balconies. Scale the stone
  // courses with the wall, keeping the stones small even at the waterline.
  const blocksMap = masonryTexture();
  const masonry = new THREE.MeshStandardMaterial({color:'#c4c8c9',map:blocksMap,bumpMap:blocksMap,bumpScale:.026,roughness:.87});
  const pier = new THREE.BoxGeometry(2.14, 5.4, 2.54);
  const corners = pier.getAttribute('position'), blocks = pier.getAttribute('uv');
  for (let i = 0; i < corners.count; i++) {
    const t = corners.getY(i) > 0 ? 1 : 0;
    corners.setX(i, corners.getX(i) * (1 - .25 * t));
    corners.setZ(i, corners.getZ(i) * (1 - .26 * t));
    blocks.setXY(i, blocks.getX(i) * 1.75, blocks.getY(i) * 3.6);
  }
  pier.computeVertexNormals();
  const archway = new THREE.Shape().moveTo(-.25, 0).lineTo(.25, 0).lineTo(.25, .36);
  archway.absarc(0, .36, .25, 0, Math.PI, false);
  const opening = new THREE.ShapeGeometry(archway, 8);
  for (const z of [near, far]) {
    const inland = z === near ? 1 : -1;
    scene.box(masonry, [bridgeX, .22, z], [8.57, .48, 3.07]);
    for (const side of [-1, 1]) {
      const x = bridgeX + side * 3.07;
      scene.box(masonry, [x, .54, z], [2.31, .44, 2.77]);
      scene.add(pier, masonry, [x, 3.4, z]);
      scene.box(palette.paving, [x, 6.07, z], [1.72, .15, 2.02]);
      scene.box(masonry, [x, 6.28, z], [1.59, .32, 1.86]);
      scene.box(palette.paving, [x, 6.52, z], [1.39, .165, 1.71]);
      for (const face of [-1, 1]) {
        const at = (d: number) => x + face * d;
        scene.add(opening, palette.dark, [at(.946), 4.03, z], [1, 1, 1], [0, face * Math.PI / 2, 0]);
        scene.box(palette.paving, [at(.975), 3.99, z], [.31, .124, .84]);
        scene.box(palette.stone, [at(.95), 3.77, z], [.17, .34, .63]);
        scene.box(steel, [at(1.07), 4.17, z], [.028, .04, .72]);
        for (const d of [-.35, 0, .35]) scene.box(steel, [at(1.07), 4.11, z + d], [.028, .14, .028]);
        for (const d of [-.33, .33]) {
          scene.box(palette.paving, [at(.887), 5.01, z + d], [.09, 1.98, .088], [0, 0, face * .05]);
          scene.box(masonry, [x + d, 5.69, z + face * 1.004], [.1, .72, .12]);
        }
        for (const d of [-.22, .22]) scene.box(steel, [x + d, 5.34, z + face * 1.018], [.12, .61, .06]);
      }
      scene.box(masonry, [x - side * .99, .63, z - inland * .72], [.74, .51, .92]);
      const supportZ = z + inland * 2.76, height = roadY(supportZ) - .25;
      scene.box(masonry, [x - side * .94, height / 2, supportZ], [.56, height, .69]);
      colliders.push({kind:'box',id:`sydney-pylon-${x}-${z}`,center:[x,z],halfSize:[1.07,1.27]});
    }
  }
  opening.dispose();
  pier.dispose();

  // Low, green standing-seam roofs on open steel frames. Keep the centre
  // clear for the player walking down the wharf to the leaves.
  const zinc = material('#608781', .66);
  const wharfFrame = material('#244448', .78);
  const lifeRing = new THREE.TorusGeometry(.164,.044,6,16);
  const rescue = material('#d65429');
  const deckEdge = (offset:number) => 1.9 - .22 * offset * offset;
  for (const x of [-7,-2,3]) {
    scene.box(palette.wood,[x,.055,-7.8],[1.55,.13,7.4]);
    for (let i = -5; i < 5; i++) {
      const dx = (i+.5)*.168;
      scene.box(zinc,[x+dx,deckEdge(dx),-7.99],[.18,.05,5.73],[0,0,-.44*dx]);
      scene.box(wharfFrame,[x+dx-.081,deckEdge(dx-.081)+.026,-7.99],[.014,.026,5.73]);
    }
    for (const dx of [-.71,.71]) {
      scene.box(wharfFrame,[x+dx,1.69,-7.99],[.1,.18,5.75]);
      scene.box(wharfFrame,[x+dx,.6,-8.03],[.038,.044,5.85]);
      scene.box(palette.rail,[x+dx,.37,-8.03],[.028,.03,5.85]);
      for (const z of [-5.25,-7.08,-8.92,-10.75]) {
        scene.box(palette.dark,[x+dx,.1,z],[.17,.82,.19]);
        scene.box(wharfFrame,[x+dx,.95,z],[.069,1.55,.085]);
        scene.box(palette.white,[x+dx,.4,z],[.171,.064,.194]);
        scene.beam(wharfFrame,[x+dx,1.3,z],[x+dx*.41,1.79,z],.035);
      }
      scene.add(lifeRing,rescue,[x+dx*1.08,.69,-6.14],[1,1,1],[0,Math.PI/2,0]);
      scene.box(palette.white,[x+dx*1.08,.69,-6.14],[.072,.074,.37]);
    }
    for (const z of [-5.23,-10.77]) {
      scene.box(wharfFrame,[x,1.65,z],[1.59,.21,.065]);
      scene.box(palette.yellow,[x,1.58,z],[1.6,.025,.078]);
      scene.box(palette.yellow,[x,.13,z],[1.54,.023,.08]);
    }
    for(let z=-11.2;z< -4;z+=.22) scene.box(palette.stone,[x,.127,z],[1.4,.01,.018]);
  }
  lifeRing.dispose();

  // Botanical planting: branching trunks and irregular interlocking crowns.
  const foliageCanvas=document.createElement('canvas');foliageCanvas.width=foliageCanvas.height=128;
  const foliageCtx=foliageCanvas.getContext('2d')!;foliageCtx.fillStyle='#a5b38b';foliageCtx.fillRect(0,0,128,128);
  for(let i=0;i<1500;i++){foliageCtx.fillStyle=['#cbd6b3','#8b9f75','#73895e','#adbd91'][i%4];foliageCtx.beginPath();foliageCtx.ellipse(rand()*128,rand()*128,1+rand()*2,2+rand()*3,rand()*6.28,0,6.28);foliageCtx.fill();}
  const foliageMap=new THREE.CanvasTexture(foliageCanvas);foliageMap.colorSpace=THREE.SRGBColorSpace;
  for(const leaf of palette.leaves){leaf.map=foliageMap;leaf.bumpMap=foliageMap;leaf.bumpScale=.07;leaf.side=THREE.DoubleSide;}
  const crownGeo=new THREE.SphereGeometry(1,7,5);
  const headlandCrown = new THREE.SphereGeometry(1, 6, 4);
  const spray = new THREE.PlaneGeometry(1, 1);
  const fringe = new THREE.MeshStandardMaterial({
    color: '#769254', map: leafyFringeTexture(), alphaTest: .32, side: THREE.DoubleSide, roughness: 1,
  });
  fringe.userData.noShadow = true;
  const cp=crownGeo.getAttribute('position');for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),v=1+.13*Math.sin(x*17+z*8)*Math.cos(y*13);cp.setXYZ(i,x*v,y*v,z*v);}crownGeo.computeVertexNormals();
  const tree=(x:number,z:number,size:number,palm=false,base=0)=>{
    const height=base+(palm?4:3.2)*size;
    const far = Math.hypot(x,z) >= walkRadius + 1;
    const turn = Math.sin(x*4.3+z*12.7)*3.14;
    const fork:V3 = [x+.12*size,base+(height-base)*.53,z];
    scene.beam(palette.bark,[x,base+.03,z],palm||far ? [x,height,z] : fork,(palm?.1:.16)*size);
    if(palm){
      for(let j=0;j<9;j++){
        const a=j*Math.PI*2/9,tip:V3=[x+Math.cos(a)*1.8*size,height-.45*size,z+Math.sin(a)*1.8*size];
        const mid:V3=[x+Math.cos(a)*.85*size,height+.45*size,z+Math.sin(a)*.85*size];
        scene.beam(palette.leaves[j%4],[x,height,z],mid,.025*size);scene.beam(palette.leaves[j%4],mid,tip,.015*size);
        const leafVertices:number[]=[];
        for(let k=0;k<9;k++){
          const t=k/9,bx=THREE.MathUtils.lerp(mid[0],tip[0],t),by=THREE.MathUtils.lerp(mid[1],tip[1],t),bz=THREE.MathUtils.lerp(mid[2],tip[2],t);
          for(const side of [-1,1])leafVertices.push(bx,by,bz,bx+Math.sin(a)*.4*size*side,by-.2*size,bz-Math.cos(a)*.4*size*side,bx+Math.cos(a)*.26*size,by-.08*size,bz+Math.sin(a)*.26*size);
        }
        const frond=new THREE.BufferGeometry();frond.setAttribute('position',new THREE.Float32BufferAttribute(leafVertices,3));frond.computeVertexNormals();scene.add(frond,palette.leaves[j%4]);frond.dispose();
      }
    }else for(let j=0;j<(far?3:6);j++){
      const a=j*2.4+turn, c=Math.cos(a), s=Math.sin(a);
      const spread=(j===0?0:.87+.28*Math.sin(a*3))*size;
      const px=x+c*spread,pz=z+s*spread,py=height+(j===0?.67:.17+.37*Math.cos(a*2))*size;
      const width=size*(far?1.42:1.07+.19*Math.sin(a));
      scene.add(far?headlandCrown:crownGeo,palette.leaves[(j+1)%4],[px,py,pz],
        [width,width*.63,width*.93],[.14*s,a,.15*c]);
      if(far) continue;
      scene.beam(palette.bark,fork,[px,py,pz],.078*size);
      // Foliage around the outer silhouette, with a lower canopy facing the path.
      for (const side of [-1,1]) {
        const angle = a + side*.61;
        scene.add(spray,fringe,[px+Math.cos(angle)*width*.75,py,pz+Math.sin(angle)*width*.75],
          [1.9*width,1.97*width,1],[.25*side,Math.PI/2-angle,side*.26]);
      }
      if (j%2===0) scene.beam(palette.bark,[x+c*.33*size,base+.06,z+s*.33*size],[x,base+.5*size,z],.098*size);
    }
    if(!far)treeObstacles.push({x,z,radius:palm?.5*size:1.55*size,minY:height-1,maxY:height+1.3*size,trunkRadius:.15*size,climbHeight:height-.6,canopyHeight:height+.7});
  };
  for(const [x,z,s]of [[28,-2,1.1],[34,2,1.3],[24,5,1],[33,13,1.4],[27,21,1.2],[37,18,1],[-40,18,1.2],[-43,11,1.3],[-37,23,1.1],[-15,19,1],[-8,23,.9],[10,23,.9],[-46,-5,1.2]])tree(x,z,s);
  for(let i=0;i<55;i++){
    const x=23+rand()*17,z=-5+rand()*29;
    if(Math.abs(z-(.58*x-2))<2||Math.hypot(x-29,z-3)<3.5||Math.abs(x-31)<2.5||Math.abs(z-15)<2)continue;
    tree(x,z,.55+rand()*.55,i%6===0);
  }
  for(let i=0;i<65;i++){
    const x=-72+rand()*112,z=-50-rand()*21;
    if(!inside(x,z,northShore)||Math.abs(x+25)<=5||x>=33)continue;
    const size=.65+rand()*1.1;
    if(x>-45 && x< -12 && z< -54 && z> -61.8)continue;
    tree(x,z,size);
  }
  for (const x of [-35,-29.6,-24,-18.1,-12.5]) tree(x,-62.2,1.23+.24*Math.cos(x));
  for(const x of [-11,7,30,38])tree(x,x===7?3:-.5,.75,true);
  for (const [x,z,s] of [[-39,-2,.75],[-28.14,6,.92],[-40,13,.89],[-24,13,1.12],
    [-18,-1,.89],[-15,4,.87],[-12,12,.82],[6,14,.98],[-8,16,.79],[13,12,.83]]) tree(x,z,s);
  // The leafy headlands rise gently behind the inhabited shore; the runway approach stays clear.
  const headlandHeight=(x:number,z:number)=>Math.max(0,Math.min(1,(-z-65)/22,(35-x)/10,(x+150)/12,(z+185)/14))*(3.2+2*Math.sin(x*.045+z*.02)**2+2.1*Math.cos(z*.058-x*.014)**2);
  const landGeo=new THREE.PlaneGeometry(185,120,60,40);landGeo.rotateX(-Math.PI/2);landGeo.translate(-57.5,0,-125);
  const landPos=landGeo.getAttribute('position');for(let i=0;i<landPos.count;i++)landPos.setY(i,.1+headlandHeight(landPos.getX(i),landPos.getZ(i)));
  landGeo.computeVertexNormals();scene.add(landGeo,palette.grass);landGeo.dispose();
  for(let i=0;i<95;i++){
    const x=-145+rand()*175,z=-69-rand()*85;
    tree(x,z,.7+rand()*.85,false,headlandHeight(x,z));
  }
  const lawnMats=['#849968','#a8b583','#879b70'].map(color=>new THREE.MeshStandardMaterial({color,map:grassMap,roughness:1}));
  for(let i=0;i<65;i++){
    const x=-54+rand()*95,z=-8+rand()*33;
    if(!inside(x,z,southShore)||x<10&&x>-15&&z<13)continue;
    const radius=1+rand()*3.5,points:Point[]=[];
    for(let j=0;j<9;j++){const a=j*Math.PI*2/9,r=radius*(.7+rand()*.3);points.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}
    plane(points,.101,lawnMats[i%3]);
  }
  crownGeo.dispose(); spray.dispose();

  // Curtain wall, limestone office and silver ribbon windows. Keep the
  // storey height consistent as the buildings step back from the water.
  const towers = [
    ['#305469','#8fb9c9','#37596b','#94acb6'],
    ['#543e35','#cfb397','#4e5458','#d7c8ae'],
    ['#346070','#b8d7de','#486774','#d1dcd7'],
  ].map(([base,sky,shade,frame], style) => {
    const canvas = document.createElement('canvas');
    canvas.width=256; canvas.height=512;
    const ctx=canvas.getContext('2d')!, detail=random(451+style);
    const tint=ctx.createLinearGradient(0,0,0,512);
    tint.addColorStop(0,sky); tint.addColorStop(.53,base); tint.addColorStop(1,shade);
    ctx.fillStyle=tint; ctx.fillRect(0,0,256,512);
    for (let y=0; y<512; y+=16) {
      for (let x=0; x<256; x+=16) {
        const reflected = Math.sin(x*.065+style)+Math.sin(y*.037+x*.01);
        ctx.fillStyle = reflected > .35 ? '#e2f0f2' : '#142632';
        ctx.globalAlpha = Math.abs(reflected)*.09+detail()*.13;
        ctx.fillRect(x,y,16,16);
        if (detail()>.8) {
          ctx.fillStyle='#f7e6c5'; ctx.globalAlpha=.34;
          ctx.fillRect(x,y,16,2+detail()*9);
        }
        ctx.globalAlpha=1;
        ctx.fillStyle=frame;
        ctx.fillRect(x,y,style===1?4:1,16);
        ctx.fillStyle='#29404b'; ctx.fillRect(x+15,y,1,16);
      }
      ctx.fillStyle='#263c44'; ctx.fillRect(0,y,256,2);
      ctx.fillStyle=frame; ctx.fillRect(0,y+15,256,[1,4,2][style]);
      if (style===2) { ctx.fillStyle='#79969d'; ctx.fillRect(0,y+12,256,3); }
    }
    const map=new THREE.CanvasTexture(canvas);
    map.wrapS=THREE.RepeatWrapping; map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map,roughness:style===1?.53:.32,metalness:.09});
  });
  const building=(x:number,z:number,w:number,d:number,h:number,index:number,distant=false)=>{
    const mat=towers[index%3], round=index%7===2;
    const body=round ? new THREE.CylinderGeometry(w*.5,w*.5,h,18) : new THREE.BoxGeometry(w,h,d);
    const uv=body.getAttribute('uv'), normals=body.getAttribute('normal');
    const floors=Math.min(32,Math.round(h/(distant?.86:1.04)));
    for(let i=0;i<uv.count;i++){
      const width=round ? Math.PI*w : Math.abs(normals.getX(i))>.5 ? d : w;
      uv.setXY(i,uv.getX(i)*Math.round(width/.57)/16,1-(1-uv.getY(i))*floors/32);
    }
    scene.add(body,mat,[x,h*.5+.1,z],[1,1,round?d/w:1]);
    body.dispose();
    scene.box(palette.stone,[x,.65,z],[w+.44,1.1,d+.44]);
    if (round) {
      const rim = new THREE.CylinderGeometry(.5,.5,1,18);
      scene.add(rim,palette.rail,[x,h+.22,z],[w+.16,.25,d+.16]);
      scene.add(rim,palette.dark,[x,h+.4,z],[w*.75,.37,d*.75]);
      rim.dispose();
    } else {
      scene.box(palette.rail,[x,h+.16,z],[w+.1,.16,d+.1]);
      if(index%3===0) for(const dx of [-.494,0,.494])
        scene.box(palette.rail,[x+dx*w,h*.5+.1,z-d*.5-.025],[.11,h,.12]);
      if(index%3===2) for(let y=2.2;y<h-.3;y+=2.2)
        scene.box(palette.white,[x,y,z],[w+.23,.085,d+.23]);
      const setback=index%4===0;
      scene.box(setback?palette.glass:palette.dark,[x,h+(setback?.94:.53),z],[w*.64,setback?1.64:.63,d*.63]);
      scene.box(palette.rail,[x,h+(setback?1.83:.89),z],[w*.67,.16,d*.67]);
      if(index%2===1) scene.box(steel,[x-w*.11,h+1.04,z],[w*.23,.35,d*.36]);
    }
    if(!distant){
      for(let dx=-w/2+.8;dx<w/2;dx+=1.3)scene.box(palette.glass,[x+dx,.85,z-d/2-.245],[1.05,1.25,.05]);
      scene.box(index%2?palette.white:palette.green,[x,1.6,z-d/2-.55],[w,.1,1.2],[.08,0,0]);
      for(const dx of [-w/2+.1,w/2-.1])scene.cylinder(palette.steel,[x+dx,.8,z-d/2-1],.035,1.6);
      colliders.push({kind:'box',id:`sydney-building-${x}-${z}`,center:[x,z],halfSize:[w/2+.55,d/2+.55]});
    }
  };

  // The Rocks. Cut stone basements, sash windows and iron balconies face
  // both the harbour and the lanes. The gables close the end of each pitch.
  const brick = new THREE.MeshStandardMaterial({color:'#c78c72',map:blocksMap,roughness:.96});
  const roof = material('#505d61'), ridge = material('#889393');
  const lime = material('#f3e7c9'), iron = material('#365454');
  const gable = new THREE.ShapeGeometry(new THREE.Shape()
    .moveTo(-.5,0).lineTo(.5,0).lineTo(0,1).closePath());
  const sash = document.createElement('canvas');
  sash.width = 64; sash.height = 96;
  const windowCtx = sash.getContext('2d')!;
  windowCtx.fillStyle = '#f2e7ce';
  windowCtx.fillRect(0,0,64,96);
  for (let u=0;u<2;u++) for (let v=0;v<3;v++) {
    windowCtx.fillStyle = ['#61818c','#39525b','#273740'][v];
    windowCtx.fillRect(5+u*28,5+v*30,26,26);
    windowCtx.fillStyle = '#1f343a';
    windowCtx.fillRect(5+u*28,5+v*30,26,3);
  }
  const panes = new THREE.CanvasTexture(sash);
  panes.colorSpace = THREE.SRGBColorSpace;
  panes.anisotropy = 4;
  const sashGlass = new THREE.MeshStandardMaterial({map:panes,roughness:.48});
  const pane = new THREE.PlaneGeometry(1,1);
  for (let i=0;i<9;i++) {
    const x=-43+(i%3)*6,z=3+Math.floor(i/3)*6,h=2.69+(i%3)*.17;
    if(i===1||i===4)continue;
    const walls = i%3===0 ? masonry : i%3===1 ? palette.stone : brick;
    scene.box(walls,[x,h/2,z],[4.3,h,3.3]);
    scene.box(palette.stone,[x,.24,z],[4.4,.35,3.4]);
    scene.box(lime,[x,h,z],[4.46,.11,3.39]);
    scene.box(ridge,[x,h+.866,z],[4.69,.09,.11]);
    for (const sign of [-1,1]) {
      scene.add(gable,walls,[x+sign*2.15,h,z],[3.3,.82,1],[0,sign*Math.PI/2,0]);
      scene.box(roof,[x,h+.406,z+sign*.9],[4.66,.085,2.04],[sign*.47,0,0]);
      scene.box(lime,[x,h-.05,z+sign*1.79],[4.69,.13,.09]);
      for (const dx of [-1.36,0,1.36]) for (const y of [.87,h-.61]) {
        const door = y<1 && !dx;
        if (door) scene.box(i%2 ? iron : roof,[x,.8,z+sign*1.672],[.68,1.24,.056]);
        scene.add(pane,sashGlass,[x+dx,door?1.145:y,z+sign*1.711],
          [door?.48:.55,door?.37:.8,1],[0,sign<0?Math.PI:0,0]);
        if (!door) scene.box(lime,[x+dx,y-.42,z+sign*1.7],[.66,.057,.154]);
      }
      for (const dz of [-.86,.86]) for(const y of [.88,h-.61])
        scene.add(pane,sashGlass,[x+sign*2.157,y,z+dz],[.5,.75,1],[0,sign*Math.PI/2,0]);
      scene.box(lime,[x,1.516,z+sign*1.94],[4.51,.1,.72]);
      scene.box(iron,[x,1.97,z+sign*2.24],[4.49,.05,.048]);
      for(let u=-12;u<=12;u++) {
        const post=u%8===4||u%8===-4;
        scene.box(iron,[x+u*.18,post?h*.5:1.75,z+sign*2.24],
          post?[.05,h,.05]:[.022,.42,.022]);
      }
      scene.box(i%2?iron:ridge,[x,h-.106,z+sign*2.025],[4.55,.085,.8],[sign*.18,0,0]);
      scene.box(walls,[x+sign*1.71,h+.68,z],[.39,1.21,.54]);
      scene.box(lime,[x+sign*1.71,h+1.29,z],[.49,.12,.62]);
    }
    colliders.push({kind:'box',id:`sydney-rocks-house-${i}`,center:[x,z],halfSize:[2.2,1.8]});
  }
  // East Circular Quay apartments, with recessed balconies and a shaded
  // waterfront arcade. Leave the lane to the Opera House clear on the east.
  const quayX = 10.47, quayZ = 1.9;
  const quayGlass = towers[0];
  scene.box(quayGlass,[quayX,2.7,quayZ],[3.42,5.22,7.2]);
  scene.box(masonry,[quayX+.54,2.68,quayZ],[2.57,5.27,7.27]);
  for (let i=0;i<6;i++) {
    const y = 1.4+i*.786;
    scene.box(lime,[quayX-.18,y,quayZ],[4.27,.107,7.65]);
    if(i===5) break;
    scene.box(steel,[quayX-2.2,y+.303,quayZ],[.045,.048,7.46]);
    scene.box(palette.rail,[quayX-2.2,y+.172,quayZ],[.048,.135,7.46]);
  }
  for (let i=-4;i<=4;i++) {
    scene.box(lime,[quayX-2.1,2.745,quayZ+i*.91],[.12,5.27,.107]);
    scene.box(palette.rail,[quayX-1.74,2.745,quayZ+i*.91],[.07,5.27,.062]);
  }
  for (const side of [-1,1]) {
    for (let i=0;i<4;i++) scene.box(lime,[quayX-1.73+i*1.11,2.76,quayZ+side*3.68],[.146,5.3,.136]);
    scene.box(quayGlass,[quayX,2.72,quayZ+side*3.65],[3.57,5.19,.052]);
  }
  scene.box(lime,[quayX,5.52,quayZ],[3.47,.39,6.58]);
  scene.box(palette.rail,[quayX,5.83,quayZ-.9],[1.3,.3,2.7]);
  colliders.push({kind:'box',id:'sydney-quay-east',center:[quayX,quayZ],halfSize:[2.18,3.77]});

  // Café parasols and small round tables beside the promenade.
  const canopy = new THREE.CylinderGeometry(.09,.86,.34,10);
  for (const [x,z] of [[6.53,-.57],[6.53,1.61],[6.53,4.54],[-9.17,3.3],[-9.17,5.66]]) {
    scene.add(canopy,z<2?lime:z<5?zinc:rescue,[x,2.01,z]);
    scene.cylinder(iron,[x,1.15,z],.029,2.09);
    scene.cylinder(palette.wood,[x,.71,z],.41,.095);
    for (const dx of [-.53,.53]) {
      scene.box(iron,[x+dx,.33,z],[.34,.43,.31]);
      scene.box(palette.wood,[x+dx,.51,z],[.4,.083,.41]);
      scene.box(palette.wood,[x+dx*1.31,.69,z],[.069,.38,.41]);
    }
    colliders.push({kind:'box',id:`sydney-cafe-${x}-${z}`,center:[x,z],halfSize:[.7,.31]});
  }
  canopy.dispose();

  for(let i=0;i<16;i++){
    const x=-46+(i%8)*11.5+(rand()-.5)*2,z=35+Math.floor(i/8)*12+(rand()-.5)*3;
    if(x>39)continue;
    building(x,z,5+rand()*2,5+rand()*3,5+rand()*6,i);
  }
  for(let i=0;i<34;i++){
    const x=-102+(i%12)*12.4+(rand()-.5)*4,z=88+Math.floor(i/12)*16+(rand()-.5)*7;
    const width=6+rand()*3,depth=6+rand()*4,height=11+rand()*19;
    // Leave space for the observation tower and the curved western skyline.
    if(i===8||i===18)continue;
    building(x,z,width,depth,i===9?34:height,i,true);
  }
  // Customs House closes the urban square with a sandstone arcade and copper roof.
  scene.box(masonry,[0,1.75,22],[11,3.3,3.7]);
  scene.box(lime,[0,3.5,22],[11.4,.25,4]);
  scene.box(zinc,[0,3.8,22],[10,.35,3.4]);
  for (const side of [-1,1]) {
    scene.box(masonry,[4.76*side,2.09,21.81],[1.64,4.11,4.25]);
    scene.box(lime,[4.76*side,4.21,21.81],[1.76,.165,4.45]);
    for(const z of [20.2,21.28,22.37,23.44]) for(const y of [1.11,2.24,3.43])
      scene.add(pane,sashGlass,[5.588*side,y,z],[.52,.73,1],[0,side*Math.PI/2,0]);
    for (const y of [1,2.3,3.46]) for(const x of [4.41,5.09])
      scene.add(pane,sashGlass,[x*side,y,19.666],[.45,.71,1],[0,Math.PI,0]);
  }
  scene.box(lime,[0,2.72,19.77],[7.94,.18,.57]);
  for(let x=-4.8;x<=5;x+=1.2){
    if(Math.abs(x)>4) continue;
    scene.cylinder(palette.stone,[x,1.4,19.8],.14,2.55);
    scene.box(palette.paving,[x,2.7,19.8],[.4,.18,.55]);
    scene.box(palette.dark,[x,1.45,20.12],[.66,1.9,.035]);
    scene.box(palette.glass,[x,3,20.12],[.65,.48,.035]);
  }
  scene.box(palette.stone,[0,4.05,21.3],[2,1.2,2.2]);
  scene.box(lime,[0,4.69,21.22],[2.16,.125,2.45]);
  scene.add(gable,lime,[0,4.73,19.995],[2.14,.45,1],[0,Math.PI,0]);
  scene.cylinder(palette.white,[0,4.15,20.16],.38,.06,[Math.PI/2,0,0]);
  scene.beam(palette.steel,[0,4.15,20.11],[0,4.42,20.11],.018);scene.beam(palette.steel,[0,4.15,20.11],[.18,4.05,20.11],.018);
  colliders.push({kind:'box',id:'sydney-customs-house',center:[0,22],halfSize:[5.6,2.2]});
  // Swept glass tower on the western side of the CBD. Rotate the elliptical
  // floor plates as they taper into an inclined crown.
  const tower = new THREE.CylinderGeometry(1,1,1,22,15,true);
  const wall = tower.getAttribute('position'), skin = tower.getAttribute('uv');
  const towerPoint = (t:number, a:number):V3 => {
    const r=4.8-1.3*t, u=r*Math.cos(a), v=.77*r*Math.sin(a), turn=t*1.2;
    return [-27+u*Math.cos(turn)-v*Math.sin(turn)+t*t*1.9,
      .12+38*t+u*.61*t**6, 104+v*Math.cos(turn)+u*Math.sin(turn)];
  };
  for(let i=0;i<wall.count;i++){
    const t=skin.getY(i),a=skin.getX(i)*Math.PI*2;
    wall.setXYZ(i,...towerPoint(t,-a));
    skin.setX(i,skin.getX(i)*3);
  }
  tower.computeVertexNormals();
  scene.add(tower,towers[0]);
  tower.dispose();
  const crownCap = new THREE.CircleGeometry(1,22);
  const crownPoints = crownCap.getAttribute('position');
  crownPoints.setXYZ(0,-25.1,38.12,104);
  for (let i=0;i<=22;i++) crownPoints.setXYZ(i+1,...towerPoint(1,-Math.PI*i/11));
  crownCap.computeVertexNormals();
  scene.add(crownCap,palette.rail); crownCap.dispose();
  for(let j=0;j<22;j++){
    const a=Math.PI*j/11;
    scene.beam(palette.rail,towerPoint(1,a),towerPoint(1,a+Math.PI/11),.091);
    if(j%3===0) for(let i=0;i<5;i++)
      scene.beam(palette.rail,towerPoint(i/5,a),towerPoint((i+1)/5,a),.072);
  }

  // Sydney Tower. Its gold turret and guy cables break the office roofline.
  const towerX=-4,towerZ=87;
  const turret = new THREE.CylinderGeometry(1,1,1,24);
  const brass = material('#edb04e',.34);
  const band = (y:number,r:number,h:number,m:THREE.Material) =>
    scene.add(turret,m,[towerX,y,towerZ],[r,h,r]);
  band(18,.49,36,palette.rail);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    scene.beam(palette.rail,[towerX+Math.cos(a)*2.12,34,towerZ+Math.sin(a)*2.12],
      [towerX+Math.cos(a)*.42,14,towerZ+Math.sin(a)*.42],.045);
  }
  band(34,1.86,1.03,steel);
  band(35.85,2.39,3.37,brass);
  for(const y of [34.84,35.66,36.47]) band(y,2.43,.44,palette.dark);
  band(37.63,2.5,.21,brass); band(38.18,1.67,.94,steel);
  band(39.2,.46,2,brass); band(42,.149,4.35,palette.white);
  for(const y of [40.5,41.6,42.7,43.8]) band(y,.156,.51,rescue);
  turret.dispose();
  // North-shore homes peek out of trees without competing with the bridge silhouette.
  for(let i=0;i<52;i++){
    const x=-73+(i%18)*5.8,z=-65-Math.floor(i/18)*6-rand()*3;
    if(x>33||Math.abs(x+25)<4)continue;
    const base=headlandHeight(x,z),houseHeight=1.7+(i%3)*.5;
    scene.box(i%2?palette.stone:brick,[x,base+houseHeight/2,z],[3,houseHeight,2.5]);
    for(const side of [-1,1]){
      scene.add(gable,i%2?palette.stone:brick,[x+side*1.5,base+houseHeight,z],[2.5,.67,1],[0,side*Math.PI/2,0]);
      scene.box(roof,[x,base+houseHeight+.3,z+side*.69],[3.3,.118,1.57],[side*.45,0,0]);
      scene.add(pane,sashGlass,[x+side*1.51,base+houseHeight-.53,z],[.73,.75,1],[0,side*Math.PI/2,0]);
    }
    for(const dx of [-.95,.95]){
      scene.add(pane,sashGlass,[x+dx,base+.89,z+1.26],[.66,.78,1]);
      if(houseHeight>2)scene.add(pane,sashGlass,[x+dx,base+houseHeight-.38,z+1.26],[.66,.5,1]);
    }
    scene.box(i%2?iron:palette.green,[x,base+.7,z+1.26],[.62,1.29,.05]);
    scene.box(i%3?roof:iron,[x,base+1.49,z+1.58],[3.24,.09,.84],[.16,0,0]);
    scene.box(lime,[x,base+1.4,z+1.99],[3.25,.12,.08]);
    for(const dx of [-1.39,1.39])scene.box(lime,[x+dx,base+.71,z+1.91],[.07,1.43,.07]);
    if(i<18 && x> -43 && x< -12){
      scene.box(palette.stone,[x,base+.09,z+1.66],[3.18,.24,.89]);
      scene.box(palette.paving,[x,.105,(z+2.08-61.35)/2],[.83,.04,-63.43-z]);
      for(const side of [-1,1]){
        scene.box(masonry,[x+side*1.6,.27,-61.55],[2,.4,.24]);
        scene.box(lime,[x+side*1.6,.485,-61.55],[2.05,.06,.29]);
        for(let j=0;j<3;j++)scene.add(headlandCrown,palette.leaves[(j+i)%4],
          [x+side*(1+j*.58),.55,-62.14],[.66,.38+.12*Math.cos(i+j),.58]);
      }
    }
    scene.box(palette.stone,[x,base+houseHeight+.6,z],[.25,.7,.3]);
  }

  gable.dispose(); pane.dispose(); headlandCrown.dispose();

  // A single cheap batch fills the flight horizon with inhabited bays and connected street blocks.
  // The distant houses use 12-triangle bodies; their materials are shared with the hero precinct.
  const backdrop=new Scenery(),suburbRandom=random(4061);
  const suburbHeight=(x:number,z:number)=>x>=43?-.045:x>-150&&x<35&&z< -65&&z> -185?.1+headlandHeight(x,z):.09;
  const suburbLand=(x:number,z:number)=>Math.hypot(x,z)>64&&(inside(x,z,southShore)||inside(x,z,northShore))&&(Math.abs(x-53)>16||Math.abs(z)>110);
  const roadQuad=new THREE.PlaneGeometry(1,1);roadQuad.rotateX(-Math.PI/2);
  const windowQuad=new THREE.PlaneGeometry(1,1),suburbCube=new THREE.BoxGeometry(1,1,1),suburbUV=suburbCube.getAttribute('uv');
  for(let i=0;i<suburbUV.count;i++)suburbUV.setXY(i,suburbUV.getX(i)*.3,suburbUV.getY(i)*.18);
  const street=(a:Point,b:Point)=>{
    const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;
    if(!suburbLand(...a)||!suburbLand(...b)||!suburbLand(mx,mz))return;
    const ay=suburbHeight(...a)+.025,by=suburbHeight(...b)+.025,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    backdrop.add(roadQuad,palette.road,[mx,(ay+by)/2,mz],[2.1,1,Math.hypot(length,by-ay)],[Math.atan2(ay-by,length),Math.atan2(b[0]-a[0],b[1]-a[1]),0]);
    // Pavements show the street network clearly from the cockpit without extra texture assets.
    backdrop.add(roadQuad,palette.paving,[mx,(ay+by)/2-.013,mz],[3,1,Math.hypot(length,by-ay)],[Math.atan2(ay-by,length),Math.atan2(b[0]-a[0],b[1]-a[1]),0]);
  };
  for(let x=-208;x<212;x+=24)for(let z=-188;z<208;z+=8)street([x,z],[x,z+8]);
  for(let z=-188;z<212;z+=24)for(let x=-208;x<208;x+=8)street([x,z],[x+8,z]);
  const distantCrown=new THREE.IcosahedronGeometry(1,0);
  const roofVertices=new Float32Array([-1,0,-1,1,0,-1,0,.7,-.5,1,0,-1,1,0,1,0,.7,.5,1,0,-1,0,.7,.5,0,.7,-.5,1,0,1,-1,0,1,0,.7,.5,-1,0,1,-1,0,-1,0,.7,-.5,-1,0,1,0,.7,-.5,0,.7,.5]);
  const hipRoof=new THREE.BufferGeometry();hipRoof.setAttribute('position',new THREE.BufferAttribute(roofVertices,3));hipRoof.setIndex(Array.from({length:roofVertices.length/3},(_,i)=>i%3===1?i+1:i%3===2?i-1:i));hipRoof.computeVertexNormals();
  let lot=0;
  for(let z=-182;z<211;z+=12)for(let x=-202;x<211;x+=12){
    if(!suburbLand(x,z)||!suburbLand(x-4,z-4)||!suburbLand(x+4,z+4))continue;
    if(x>-112&&x<39&&z>80&&z<138)continue;
    if(x>-77&&x<34&&z< -61&&z> -85)continue;
    const base=suburbHeight(x,z),width=3.3+suburbRandom()*2.2,depth=3.2+suburbRandom()*2.8;
    const apartment=lot%5===0,height=apartment?4.3+suburbRandom()*3.5:1.8+suburbRandom()*1.7;
    backdrop.add(suburbCube,apartment?towers[lot%3]:lot%3===0?brick:palette.stone,[x,base+height/2,z],[width,height,depth]);
    if(apartment){
      backdrop.box(palette.paving,[x,base+height+.08,z],[width+.12,.16,depth+.12]);
      backdrop.box(palette.dark,[x,base+height+.3,z],[width*.35,.4,depth*.3]);
    }else{
      backdrop.add(hipRoof,lot%3?roof:palette.wood,[x,base+height,z],[width*.55,1.4+lot%4*.29,depth*.55]);
      for (const side of [-1,1]) {
        for(const offset of [-.23,.23]) {
          backdrop.add(windowQuad,sashGlass,[x+width*offset,base+height*.56,z+side*(depth/2+.015)],
            [width*.235,height*.43,1],[0,side<0?Math.PI:0,0]);
          backdrop.add(windowQuad,sashGlass,[x+side*(width/2+.015),base+height*.56,z+depth*offset],
            [depth*.21,height*.43,1],[0,side*Math.PI/2,0]);
        }
      }
    }
    if(lot%2===0){
      const tx=x+3.8,tz=z+3.5,ty=suburbHeight(tx,tz),h=2.8+suburbRandom()*1.4;
      backdrop.box(palette.bark,[tx,ty+h*.45,tz],[.15,h*.9,.15]);
      backdrop.add(distantCrown,palette.leaves[lot%4],[tx,ty+h,tz],[1.5,1.05,1.35],[0,suburbRandom()*6.28,0]);
    }
    lot++;
  }
  // Small rocky islets and moored yachts articulate the widening outer harbour.
  for(const [x,z,s]of [[-150,6,3.8],[-113,-23,3.1],[112,-53,4.8],[171,-76,5.5]]){
    backdrop.add(distantCrown,palette.stone,[x,.28,z],[s,.65,s*.65]);
    backdrop.add(distantCrown,palette.leaves[1],[x,.8,z],[s*.7,.8,s*.5]);
  }
  for(const [x,z]of [[-92,-30],[-130,-12],[-164,3],[102,-44],[131,-62],[157,-74],[183,-88]]){
    backdrop.box(palette.white,[x,.18,z],[.65,.25,2.1]);backdrop.cylinder(palette.rail,[x,1.35,z],.02,2.5);
    const sail=new THREE.BufferGeometry();sail.setAttribute('position',new THREE.Float32BufferAttribute([x,.4,z,x,2.65,z,x+1,.4,z+.2],3));sail.computeVertexNormals();backdrop.add(sail,palette.white);sail.dispose();
  }
  hipRoof.dispose();distantCrown.dispose();roadQuad.dispose();windowQuad.dispose();suburbCube.dispose();backdrop.finish(root,false);

  const label=(text:string,x:number,z:number,width:number,color='#245e58')=>{
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d')!;ctx.fillStyle=color;ctx.fillRect(0,0,512,96);ctx.font='600 40px sans-serif';ctx.fillStyle='#fff5dc';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,49);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const mat=new THREE.MeshStandardMaterial({map,roughness:.8});const geo=new THREE.PlaneGeometry(width,width*96/512);
    scene.add(geo,mat,[x,1.2,z]);geo.dispose();
    scene.cylinder(palette.steel,[x-width*.4,.7,z],.035,1.4);scene.cylinder(palette.steel,[x+width*.4,.7,z],.035,1.4);
  };
  label('CIRCULAR QUAY',-.5,-3.7,3.7);label('BENNELONG POINT',22.8,-12,3.1);label('THE ROCKS',-32,1.2,2.5);label('ROYAL BOTANIC GARDEN',29,7,3.8);
  label('NORTH SYDNEY',-25.64,-60.8,3.15);
  // Keep the three wharf entrances open at head height.
  for (const x of [-7,-2,3]) scene.box(palette.yellow,[x,.14,-4.98],[1.33,.018,.095]);
  for(const [x,z]of [[-13,-1],[7,-1],[24,-12],[34,-6],[-39,-7],[-17,9],[13,14],[31,17],[-38,20]]){
    scene.box(palette.wood,[x,.55,z],[1.9,.12,.55]);scene.box(palette.wood,[x,.88,z+.25],[1.9,.5,.1]);
    for(const dx of [-.7,.7])scene.box(palette.steel,[x+dx,.3,z],[.1,.5,.5]);
    scene.cylinder(palette.steel,[x+1.8,1.55,z],.045,3);scene.sphere(palette.white,[x+1.8,3.08,z],[.16,.22,.16]);
  }
  // Terracotta planters, low flowering borders, bollards and harbour moorings.
  for(let i=0;i<38;i++){
    const x=-16+i*1.5,z= i%2===0?22.6:23.3;
    scene.sphere(palette.leaves[i%4],[x,.36,z],[.55,.3,.45]);
    if(i%3===0)scene.sphere(i%2?palette.yellow:palette.white,[x,.64,z],[.18,.09,.15]);
  }
  for(let x=-16;x<7;x+=2.1)scene.cylinder(palette.steel,[x,.42,-3.3],.08,.6);
  // Low harbour rails leave the ferry entries and broad Opera House steps open.
  for(const [a,b]of [[[9.1,-14],[9.3,-26]],[[23,-15],[29,-8]],[[-41,-10],[-31,-8]]] as [Point,Point][]){
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),count=Math.ceil(length/.8);
    for(let i=0;i<=count;i++){const t=i/count;scene.cylinder(palette.rail,[THREE.MathUtils.lerp(a[0],b[0],t),.58,THREE.MathUtils.lerp(a[1],b[1],t)],.024,.85);}
    scene.beam(palette.rail,[a[0],1,a[1]],[b[0],1,b[1]],.032);
    scene.beam(palette.rail,[a[0],.46,a[1]],[b[0],.46,b[1]],.018);
  }
  // Reclaimed airport embankment has inset edge lights rather than trees in the flight path.
  for(let z=-49;z< -24;z+=4)scene.sphere(palette.yellow,[44.4,.24,z],[.08,.07,.08]);
  scene.finish(root);

  const cars:THREE.Group[]=[];
  for(let i=0;i<5;i++){
    const car=new THREE.Group(),parts=new Scenery(),paint=material(['#d0d5cf','#ac5949','#e7c267','#507a85','#6e7882'][i]);
    parts.box(paint,[0,.42,0],[.85,.46,1.65]);parts.box(palette.glass,[0,.76,0],[.7,.4,.85]);parts.box(paint,[0,.99,0],[.78,.08,.9]);
    for(const side of [-1,1])for(const z of [-.52,.52])parts.cylinder(palette.dark,[side*.44,.24,z],.18,.13,[0,0,Math.PI/2]);
    parts.box(palette.white,[0,.43,-.84],[.6,.12,.025]);parts.finish(car);root.add(car);cars.push(car);
  }
  const boats: Array<{root:THREE.Group;curve:THREE.CatmullRomCurve3;speed:number;phase:number;wake:THREE.Mesh}>=[];
  const ferry=(index:number,points:Point[])=>{
    const boat=new THREE.Group(),parts=new Scenery();boat.name=`Harbour ferry ${index+1}`;
    // Flared sheer hull, double-ended bow, two passenger decks and green funnel.
    const hullShape=new THREE.Shape();hullShape.moveTo(-.78,-2.1);hullShape.quadraticCurveTo(0,-2.8,.78,-2.1);hullShape.lineTo(.86,1.8);hullShape.quadraticCurveTo(0,2.7,-.86,1.8);hullShape.closePath();
    const hull=new THREE.ExtrudeGeometry(hullShape,{depth:.45,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.12,bevelThickness:.12,curveSegments:10});hull.rotateX(-Math.PI/2);parts.add(hull,palette.green,[0,.08,0]);hull.dispose();
    parts.box(palette.white,[0,.59,0],[1.65,.18,3.9]);parts.box(palette.yellow,[0,1.04,0],[1.35,.75,3.35]);
    parts.box(palette.white,[0,1.45,0],[1.57,.14,3.6]);parts.box(palette.yellow,[0,1.68,-.45],[1.12,.42,1.25]);
    parts.box(palette.glass,[0,1.72,-1.09],[.96,.27,.035]);parts.box(palette.green,[0,1.93,.55],[.35,.7,.45]);
    parts.box(palette.white,[0,1.94,-.45],[1.18,.1,1.3]);
    parts.box(palette.dark,[0,2.29,.55],[.4,.05,.5]);
    // The public forward upper deck stays open, with the bridge and mast behind the rider.
    for(const side of [-1,1]){
      parts.beam(palette.rail,[side*.69,1.97,-1.75],[side*.69,1.97,1.75],.019);
      parts.beam(palette.rail,[side*.69,1.75,-1.75],[side*.69,1.75,1.75],.014);
      for(let z=-1.65;z<1.8;z+=.42)parts.cylinder(palette.rail,[side*.69,1.75,z],.015,.44);
      parts.box(palette.wood,[side*.47,1.65,1.18],[.26,.09,.68]);
      parts.box(palette.wood,[side*.58,1.79,1.18],[.06,.28,.68]);
      for(const z of [.92,1.45])parts.box(palette.steel,[side*.47,1.56,z],[.2,.16,.04]);
      const ring=new THREE.TorusGeometry(.17,.048,6,16);parts.add(ring,palette.white,[side*.72,1.73,.02],[1,1,1],[0,Math.PI/2,0]);ring.dispose();
      parts.box(palette.yellow,[side*.77,1.73,.02],[.02,.06,.36]);
      parts.sphere(side<0?palette.green:palette.yellow,[side*.63,1.93,-.94],[.055,.045,.05]);
    }
    for(const x of [-.28,.28])parts.beam(palette.dark,[x,1.59,-1.12],[x+.09,1.77,-1.12],.009);
    parts.box(palette.white,[0,2.43,-.8],[.55,.045,.07]);
    const nameCanvas=document.createElement('canvas');nameCanvas.width=384;nameCanvas.height=64;const nameCtx=nameCanvas.getContext('2d')!;
    nameCtx.fillStyle='#245d4e';nameCtx.fillRect(0,0,384,64);nameCtx.fillStyle='#fff3ca';nameCtx.textAlign='center';nameCtx.textBaseline='middle';nameCtx.font='600 32px sans-serif';nameCtx.fillText(['BENNELONG','KIRRIBILLI','WALSH BAY'][index],192,34);
    const nameMap=new THREE.CanvasTexture(nameCanvas);nameMap.colorSpace=THREE.SRGBColorSpace;
    const nameMat=new THREE.MeshStandardMaterial({map:nameMap,roughness:.8}),nameGeo=new THREE.PlaneGeometry(1.35,.225);
    for(const side of [-1,1])parts.add(nameGeo,nameMat,[side*.865,.58,0],[1,1,1],[0,side*Math.PI/2,0]);nameGeo.dispose();
    for(const side of [-1,1])for(let k=0;k<7;k++)parts.box(palette.glass,[side*.685,1.11,-1.35+k*.44],[.025,.4,.31]);
    for(const z of [-1.75,1.75]){parts.box(palette.glass,[0,1.12,z],[1.05,.38,.035]);for(const x of [-.65,.65])parts.cylinder(palette.rail,[x,1.7,z],.02,.5);parts.beam(palette.rail,[-.65,1.95,z],[.65,1.95,z],.02);}
    parts.cylinder(palette.steel,[0,2.2,-.8],.024,1.3);parts.box(palette.white,[.15,2.65,-.8],[.3,.16,.015]);
    for(const side of [-1,1])for(const z of [-1.8,1.8]){const tire=new THREE.TorusGeometry(.16,.055,5,10);parts.add(tire,palette.dark,[side*.85,.57,z],[1,1,1],[0,Math.PI/2,0]);tire.dispose();}
    parts.finish(boat);
    const wakeGeo=new THREE.BufferGeometry();wakeGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.7,0,1.7,-2.4,0,7.5,-1.7,0,7.3,.7,0,1.7,1.7,0,7.3,2.4,0,7.5],3));wakeGeo.computeVertexNormals();
    const wake=new THREE.Mesh(wakeGeo,new THREE.MeshBasicMaterial({color:'#d9f0e7',transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}));wake.position.y=.065;boat.add(wake);
    const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,.09,z)),true,'centripetal');
    curve.arcLengthDivisions=1200;curve.updateArcLengths();
    root.add(boat);boats.push({root:boat,curve,speed:(index===0?1.05:.9)/curve.getLength(),phase:index*.32,wake});
  };
  ferry(0,[[-2,-16],[2,-25],[0,-39],[-15,-41],[-17,-28],[-9,-17]]);
  ferry(1,[[28,-23],[34,-33],[23,-44],[7,-43],[3,-35],[16,-34],[24,-30]]);
  ferry(2,[[-39,-18],[-51,-24],[-53,-34],[-38,-36],[-33,-27]]);
  // White sailboats beyond the ferry channels, with triangular cloth and slender spars.
  for(const [x,z] of [[-12,-46],[31,-48],[-58,-27],[9,-48]]){
    const s=new Scenery();s.sphere(palette.white,[x,.15,z],[.35,.2,1.25]);s.cylinder(palette.rail,[x,1.7,z],.024,3.3);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x,.45,z,x,3.3,z,x+1.2,.45,z+.2],3));g.computeVertexNormals();const mat=material('#eee8d4');mat.side=THREE.DoubleSide;s.add(g,mat);g.dispose();s.finish(root);
  }
  const ground=root.children.find((mesh):mesh is THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>=>mesh instanceof THREE.Mesh&&mesh.material===palette.grass);
  return {root,ground,treeObstacles,colliders,water,groundHeight,isWater,ride:{name:'Ride the ferry',stop:'sydney-quay',vehicle:boats[0].root,eye:[0,2.39,-1.4],chase:[0,6.6,10],aim:[0,2.46,-12]},update(elapsed:number){
    wind.value=elapsed;
    cars.forEach((car,i)=>{const direction=i%2?1:-1;car.position.set(direction*(((elapsed*1.7+i*19)%105)-52.5)-9.5,.05,28+direction*1.25);car.rotation.y=-direction*Math.PI/2;});
    waterMap.offset.set(elapsed*.003,elapsed*.0015);
    for(const boat of boats){const t=(elapsed*boat.speed+boat.phase)%1,p=boat.curve.getPointAt(t),direction=boat.curve.getTangentAt(t);boat.root.position.copy(p);boat.root.rotation.set(Math.sin(elapsed*1.7+boat.phase)*.008,Math.atan2(-direction.x,-direction.z),Math.sin(elapsed*1.3+boat.phase)*.012);boat.wake.scale.x=1+Math.sin(elapsed*2)*.05;}
  }};
}
