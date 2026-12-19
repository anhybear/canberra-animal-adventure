import * as THREE from 'three';
import { Scenery, material, texture, random, surfaceTexture } from './world';
import type { V3, Collider, TreeObstacle } from './world';
import type { TownPlan, TownScenery } from './regions';

type Point = [number, number];
// One outline drives the shoreline, swimming and the paved harbour edge.
const southShore: Point[] = [[-220,70],[-204,49],[-183,46],[-171,27],[-148,22],[-133,7],[-121,-2],[-107,-7],[-98,-2],[-91,12],[-80,9],[-74,-2],[-75,-16],[-52,-13],[-39,-12],[-31,-10],[-19,-9],[-11,-5],[5,-5],[8,-13],[9,-26],[12,-30],[18,-30],[23,-25],[25,-16],[30,-11],[37,-10],[43,-16],[43,-25],[43,-52],[82,-52],[85,-25],[97,-19],[109,-14],[119,-24],[126,-39],[143,-47],[161,-40],[179,-51],[197,-63],[220,-69],[220,220],[-220,220]];
const northShore: Point[] = [[-220,-220],[220,-220],[220,-140],[199,-126],[186,-107],[166,-111],[152,-93],[138,-84],[125,-89],[111,-76],[93,-71],[73,-75],[43,-65],[24,-61],[15,-55],[3,-59],[-8,-53],[-17,-49],[-25,-46],[-34,-47],[-48,-41],[-60,-43],[-78,-49],[-110,-42],[-122,-35],[-135,-18],[-148,-11],[-158,-9],[-168,-13],[-177,1],[-187,10],[-202,15],[-220,9]];
const inside = (x: number, z: number, points: Point[]) => {
  let yes = false;
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i], b=points[j];
    if ((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) yes=!yes;
  }
  return yes;
};
function bridgeHeight(x: number,z: number) {
  if (Math.abs(x+25)>2.45 || z>1 || z< -55) return undefined;
  return 0.12+1.58*Math.min(1,Math.max(0,(1-z)/11),Math.max(0,(z+55)/9));
}
function groundHeight(x: number,z: number) {
  if(x>=43) return 0;
  const bridge=bridgeHeight(x,z);
  if(bridge!==undefined) return bridge;
  // The Opera House platform has a broad shallow ceremonial stair/ramp.
  if(x>10 && x<22 && z< -13 && z> -28) return Math.min(0.78,0.12+(-13-z)*0.22);
  return 0.12;
}
function isWater(x: number,z: number) {
  if(bridgeHeight(x,z)!==undefined) return false;
  // Ferry fingers are also playable, with their surface flush to the quay.
  if([-7,-2,3].some(px=>Math.abs(x-px)<0.78) && z>=-11.5 && z<=-4) return false;
  return !inside(x,z,southShore) && !inside(x,z,northShore);
}

export const sydney: TownPlan = {
  id:'sydney', name:'Sydney', code:'SYD', raceName:'Harbour Dash',
  landmarks:[
    {id:'sydney-opera',name:'Sydney Opera House',shortName:'Opera House',position:[16,0.12,-12],radius:6,color:'#fff0cc'},
    {id:'sydney-bridge',name:'Sydney Harbour Bridge',shortName:'Harbour Bridge',position:[-25,1.7,-16],radius:5,color:'#9ec7db'},
    {id:'sydney-quay',name:'Circular Quay',shortName:'Circular Quay',position:[0,0.12,-2],radius:5,color:'#f4cb52'},
    {id:'sydney-gardens',name:'Royal Botanic Garden',shortName:'Botanic Garden',position:[29,0.12,3],radius:5,color:'#95cf81'},
    {id:'sydney-rocks',name:'The Rocks',shortName:'The Rocks',position:[-34,0.12,5],radius:5,color:'#ddad81'},
  ],
  raceRoute:[[0,-2],[12,-9],[28,-7],[29,10],[5,17],[-22,4],[-25,-20],[-25,-5],[0,8]],
  leaves:[[-7,-9],[3,-9],[15,-14],[23,-14],[32,-4],[34,9],[25,18],[11,21],[-8,19],[-20,10],[-34,5],[-40,-6],[-25,-24],[-25,-43]],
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
  // A quiet city street south of the walking precinct.
  path([[-65,28],[-40,28],[-20,28],[0,28],[23,28],[42,28]],6,palette.road);
  for(let x=-62;x<43;x+=3)scene.box(palette.white,[x,.145,28],[1.5,.02,.1]);
  path([[-45,25],[-20,25],[3,25],[40,25]],1.5);

  // Bennelong Point's sandstone podium and its broad, shallow ceremonial stairs.
  for(let i=0;i<6;i++)scene.box(palette.stone,[16,.12+i*.11,-16-i*.55],[12,.18,5.5-i*.5]);
  scene.box(palette.stone,[16,.4,-22],[12,.74,11]);
  scene.box(palette.paving,[16,.785,-22],[12.15,.08,11.1]);
  const tileCanvas=document.createElement('canvas');tileCanvas.width=tileCanvas.height=256;
  const tile=tileCanvas.getContext('2d')!;tile.fillStyle='#d4d0bf';tile.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=16)for(let x=0;x<256;x+=12){tile.fillStyle=(x/12+y/16)%3===0?'#f7f2dc':'#eae7d6';tile.fillRect(x+1,y+1,10,14);}
  const tileMap=new THREE.CanvasTexture(tileCanvas);tileMap.wrapS=tileMap.wrapT=THREE.RepeatWrapping;tileMap.colorSpace=THREE.SRGBColorSpace;tileMap.repeat.set(2.5,3);tileMap.anisotropy=4;
  const shellMat=new THREE.MeshStandardMaterial({color:'#fff9e5',map:tileMap,bumpMap:tileMap,bumpScale:.016,roughness:.48,side:THREE.DoubleSide});
  // Triangular spherical segments: a doubly curved shell, never a cone or flat sail.
  const sail=(cx:number,cz:number,width:number,length:number,height:number,angle:number)=>{
    const rows=24,cols=24,vertices:number[]=[],uv:number[]=[],indices:number[]=[];
    // A doubly curved shell section widens at the foot and closes to a high curved sail edge.
    const point=(t:number,u:number):V3=>{
      const w=width*Math.pow(1-t,.48),arc=Math.sin(t*Math.PI/2);
      return [u*w,.97+height*arc*(1-.44*u*u),length*(.52-t)+length*.17*u*u*(1-t)];
    };
    for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){vertices.push(...point(r/rows,c/cols*2-1));uv.push(c/cols,r/rows);}
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const a=r*(cols+1)+c;indices.push(a,a+1,a+cols+1,a+1,a+cols+2,a+cols+1);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    scene.add(geo,shellMat,[cx,0,cz],[1,1,1],[0,angle,0]);geo.dispose();
    const world=(p:V3):V3=>[cx+p[0]*Math.cos(angle)+p[2]*Math.sin(angle),p[1],cz-p[0]*Math.sin(angle)+p[2]*Math.cos(angle)];
    // Fine ivory ribs and the front edge make the shell's construction legible close up.
    for(const u of [-1,-.66,-.33,0,.33,.66,1])for(let r=0;r<16;r++)scene.beam(palette.white,world(point(r/16,u)),world(point((r+1)/16,u)),u===-1||u===1?.036:.018);
    for(const side of [-1,1]){
      const glassVertices:number[]=[];
      for(let r=0;r<16;r++){
        const a=point(r/16,side),b=point((r+1)/16,side);
        glassVertices.push(a[0],.95,a[2],...a,...b,a[0],.95,a[2],...b,b[0],.95,b[2]);
        if(r%2===0)scene.beam(palette.rail,world([a[0],.95,a[2]]),world(a),.025);
      }
      const glass=new THREE.BufferGeometry();glass.setAttribute('position',new THREE.Float32BufferAttribute(glassVertices,3));glass.computeVertexNormals();
      scene.add(glass,palette.glass,[cx,0,cz],[1,1,1],[0,angle,0]);glass.dispose();
    }
    const base=world([0,1,0]);scene.box(palette.glass,[base[0],1.25,base[2]],[width*1.45,.65,length*.7],[0,angle,0]);
  };
  for(const [x,z,w,l,h,a] of [[13.4,-24,2.3,6,6.3,-.08],[13.3,-20.6,2.2,5.4,4.9,-.08],[13.2,-17.8,1.9,4.5,3.3,-.08],[18.6,-23.1,2.2,5.8,5.7,.08],[18.6,-19.8,2.1,5,4.5,.08],[18.6,-17.1,1.7,3.9,2.9,.08],[21,-25.2,1.25,2.8,2.9,.7]])sail(x,z,w,l,h,a);
  colliders.push({kind:'box',id:'sydney-opera-shells',center:[16,-22],halfSize:[4.5,5.2]});

  // Sydney's two-hinged through-arch, with two steel truss planes and four masonry pylons.
  const bridgeX=-25,deckY=1.7,near=-10,far=-46,span=near-far;
  scene.box(palette.road,[bridgeX,deckY-.16,(near+far)/2],[4.9,.3,span]);
  for(const [start,end]of [[near,1],[far,-55]]){
    const z=(start+end)/2,dy=deckY-.12,length=Math.hypot(end-start,dy);
    scene.box(palette.road,[bridgeX,(deckY+.12)/2-.12,z],[4.9,.24,length],[Math.atan2(start===near?dy:-dy,Math.abs(end-start)),0,0]);
  }
  for(let z=-54;z<=0;z+=1.6){
    const y=groundHeight(bridgeX,z);
    scene.box(palette.white,[bridgeX,y+.02,z],[.09,.025,.7]);
    for(const x of [bridgeX-2.3,bridgeX+2.3]){scene.cylinder(palette.rail,[x,y+.45,z],.035,.9);if(z<-.1)scene.beam(palette.rail,[x,y+.87,z],[x,groundHeight(x,Math.min(0,z+1.6))+.87,Math.min(0,z+1.6)],.035);}
  }
  const arch=(t:number,upper:boolean)=>deckY+.32+Math.sin(Math.PI*t)*(upper?10.4:8.9);
  for(const x of [bridgeX-1.9,bridgeX+1.9]){
    for(let i=0;i<24;i++){
      const t=i/24,nt=(i+1)/24,z=near-span*t,nz=near-span*nt;
      scene.beam(palette.steel,[x,arch(t,true),z],[x,arch(nt,true),nz],.16);
      scene.beam(palette.steel,[x,arch(t,false),z],[x,arch(nt,false),nz],.13);
      scene.beam(palette.steel,[x,arch(t,false),z],[x,arch(nt,true),nz],.065);
      if(i%2===0){scene.beam(palette.steel,[x,deckY,z],[x,arch(t,false),z],.045);scene.beam(palette.steel,[bridgeX-1.9,arch(t,true),z],[bridgeX+1.9,arch(t,true),z],.09);}
    }
  }
  for(let i=1;i<12;i++){
    const t=i/12,nt=(i+1)/12;
    scene.beam(palette.steel,[bridgeX-1.9,arch(t,true),near-span*t],[bridgeX+1.9,arch(nt,true),near-span*nt],.048);
    scene.beam(palette.steel,[bridgeX+1.9,arch(t,true),near-span*t],[bridgeX-1.9,arch(nt,true),near-span*nt],.048);
  }
  for(const z of [near,far])for(const x of [bridgeX-3.15,bridgeX+3.15]){
    scene.box(palette.stone,[x,3.2,z],[1.95,6.3,2.3]);
    scene.box(palette.stone,[x,6.5,z],[1.7,.5,2.05]);
    scene.box(palette.paving,[x,6.85,z],[2.05,.23,2.4]);
    for(let y=1;y<6.5;y+=1)scene.box(palette.paving,[x,y,z],[2,.06,2.35]);
    for(const dx of [-.48,.48])scene.box(palette.dark,[x+dx,5.2,z+1.16],[.25,.78,.025]);
    colliders.push({kind:'box',id:`sydney-pylon-${x}-${z}`,center:[x,z],halfSize:[.98,1.16]});
  }

  // Circular Quay fingers, curved roofs, piles, fenders and gangway markings.
  const curvedRoof=(x:number,z:number,width:number,length:number,height:number)=>{
    const g=new THREE.CylinderGeometry(width/2,width/2,length,16,1,true,0,Math.PI);g.rotateZ(Math.PI/2);g.rotateY(Math.PI/2);
    scene.add(g,palette.white,[x,height,z],[1,1,1]);g.dispose();
  };
  for(const x of [-7,-2,3]){
    scene.box(palette.wood,[x,.055,-7.8],[1.55,.13,7.4]);
    curvedRoof(x,-8,1.3,4.8,1.6);
    for(const z of [-5.2,-7,-9,-11]){
      for(const dx of [-.64,.64]){scene.cylinder(palette.dark,[x+dx,.1,z],.09,.9);scene.cylinder(palette.rail,[x+dx,.9,z],.025,1.5);}
      scene.box(palette.yellow,[x,.14,z],[1.2,.02,.08]);
    }
    for(let z=-11.2;z< -4;z+=.22)scene.box(palette.stone,[x,.127,z],[1.4,.01,.018]);
  }

  // Botanical planting: branching trunks and irregular interlocking crowns.
  const foliageCanvas=document.createElement('canvas');foliageCanvas.width=foliageCanvas.height=128;
  const foliageCtx=foliageCanvas.getContext('2d')!;foliageCtx.fillStyle='#a5b38b';foliageCtx.fillRect(0,0,128,128);
  for(let i=0;i<1500;i++){foliageCtx.fillStyle=['#cbd6b3','#8b9f75','#73895e','#adbd91'][i%4];foliageCtx.beginPath();foliageCtx.ellipse(rand()*128,rand()*128,1+rand()*2,2+rand()*3,rand()*6.28,0,6.28);foliageCtx.fill();}
  const foliageMap=new THREE.CanvasTexture(foliageCanvas);foliageMap.colorSpace=THREE.SRGBColorSpace;
  for(const leaf of palette.leaves){leaf.map=foliageMap;leaf.bumpMap=foliageMap;leaf.bumpScale=.07;leaf.side=THREE.DoubleSide;}
  const crownGeo=new THREE.SphereGeometry(1,9,6);
  const cp=crownGeo.getAttribute('position');for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),v=1+.13*Math.sin(x*17+z*8)*Math.cos(y*13);cp.setXYZ(i,x*v,y*v,z*v);}crownGeo.computeVertexNormals();
  const tree=(x:number,z:number,size:number,palm=false,base=0)=>{
    const height=base+(palm?4:3.2)*size;
    scene.beam(palette.bark,[x,base+.1,z],[x+.18*size,height,z],.13*size);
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
    }else for(let j=0;j<6;j++){
      const a=j*2.4,spread=j===0?0:.8*size,px=x+Math.cos(a)*spread,pz=z+Math.sin(a)*spread,py=height+(j%3)*.33*size;
      scene.beam(palette.bark,[x,base+(height-base)*.55,z],[px,py,pz],.06*size);
      scene.add(crownGeo,palette.leaves[j%4],[px,py,pz],[1.12*size,.8*size,1.05*size],[0,a,0]);
    }
    if(Math.hypot(x,z)<60)treeObstacles.push({x,z,radius:palm?.5*size:1.55*size,minY:height-1,maxY:height+1.3*size,trunkRadius:.15*size,climbHeight:height-.6,canopyHeight:height+.7});
  };
  for(const [x,z,s]of [[28,-2,1.1],[34,2,1.3],[24,5,1],[33,13,1.4],[27,21,1.2],[37,18,1],[-40,18,1.2],[-43,11,1.3],[-37,23,1.1],[-15,19,1],[-8,23,.9],[10,23,.9],[-46,-5,1.2]])tree(x,z,s);
  for(let i=0;i<55;i++){
    const x=23+rand()*17,z=-5+rand()*29;
    if(Math.abs(z-(.58*x-2))<2||Math.hypot(x-29,z-3)<3.5||Math.abs(x-31)<2.5||Math.abs(z-15)<2)continue;
    tree(x,z,.55+rand()*.55,i%6===0);
  }
  for(let i=0;i<65;i++){
    const x=-72+rand()*112,z=-50-rand()*21;
    if(inside(x,z,northShore)&&Math.abs(x+25)>5&&x<33)tree(x,z,.65+rand()*1.1);
  }
  for(const x of [-11,7,30,38])tree(x,x===7?3:-.5,.75,true);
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
  crownGeo.dispose();

  // Original facade atlas: mullions, recessed spandrels and varied occupied windows.
  const facade=(base:string,seed:number)=>{
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;const ctx=canvas.getContext('2d')!,rnd=random(seed);
    ctx.fillStyle=base;ctx.fillRect(0,0,128,256);
    for(let y=0;y<256;y+=8)for(let x=0;x<128;x+=8){ctx.fillStyle=rnd()>.74?'#c6cab3':rnd()>.5?'#5b7c83':'#35505d';ctx.fillRect(x+1,y+1,6,6);ctx.fillStyle='rgba(225,237,224,.28)';ctx.fillRect(x+1,y+1,6,1);}
    const map=new THREE.CanvasTexture(canvas);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    return new THREE.MeshStandardMaterial({color:'#dce3dc',map,roughness:.48,metalness:.16});
  };
  const towers=[facade('#83918e',9),facade('#b6b3a2',12),facade('#677f86',5)];
  const building=(x:number,z:number,w:number,d:number,h:number,index:number,distant=false)=>{
    const mat=towers[index%3];
    scene.box(palette.stone,[x,.65,z],[w+1,1.1,d+1]);
    if(index%5===2){
      const cylinder=new THREE.CylinderGeometry(w*.56,w*.56,h,14);
      scene.add(cylinder,mat,[x,h/2+.1,z],[1,1,d/w]);cylinder.dispose();
    } else scene.box(mat,[x,h/2+.1,z],[w,h,d]);
    if(index%3===0)for(const dx of [-.4,-.2,0,.2,.4])scene.box(palette.rail,[x+dx*w,h/2+.1,z+d/2+.025],[.065,h,.1]);
    scene.box(palette.rail,[x,h+.16,z],[w+.12,.16,d+.12]);
    scene.box(palette.dark,[x,h+.5,z],[w*.45,.6,d*.45]);
    for(let y=2;y<h;y+=2.2)scene.box(palette.rail,[x,y,z],[w+.04,.045,d+.04]);
    if(index%4===0){scene.box(mat,[x,h+1,z],[w*.65,1.8,d*.65]);scene.box(palette.rail,[x,h+1.95,z],[w*.69,.12,d*.69]);}
    if(!distant){
      for(let dx=-w/2+.8;dx<w/2;dx+=1.3)scene.box(palette.glass,[x+dx,.85,z-d/2-.03],[1.05,1.25,.05]);
      scene.box(index%2?palette.white:palette.green,[x,1.6,z-d/2-.55],[w,.1,1.2],[.08,0,0]);
      for(const dx of [-w/2+.1,w/2-.1])scene.cylinder(palette.steel,[x+dx,.8,z-d/2-1],.035,1.6);
    }
    if(!distant)colliders.push({kind:'box',id:`sydney-building-${x}-${z}`,center:[x,z],halfSize:[w/2+.55,d/2+.55]});
  };
  // Human-scale heritage precinct precedes the layered modern skyline.
  const brick=material('#ad8061'),roof=material('#596d6d');
  for(let i=0;i<9;i++){
    const x=-43+(i%3)*6,z=3+Math.floor(i/3)*6,h=2.5+(i%3)*.3;
    if(i===1||i===4)continue;
    scene.box(brick,[x,h/2,z],[4.3,h,3.3]);scene.box(palette.stone,[x,.3,z],[4.5,.45,3.5]);
    for(const sign of [-1,1])scene.box(roof,[x,h+.42,z+sign*.83],[4.6,.12,1.87],[sign*.47,0,0]);
    for(const wx of [-1.4,0,1.4])for(const y of [.9,1.95]){scene.box(palette.stone,[x+wx,y,z+1.68],[.83,.83,.09]);scene.box(palette.glass,[x+wx,y,z+1.74],[.58,.65,.025]);}
    scene.box(palette.white,[x,1.5,z+2],[4.4,.1,.9],[.12,0,0]);scene.box(palette.stone,[x,h+.5,z],[.38,1, .42]);
    colliders.push({kind:'box',id:`sydney-rocks-house-${i}`,center:[x,z],halfSize:[2.2,1.8]});
  }
  for(let i=0;i<16;i++){
    const x=-46+(i%8)*11.5+(rand()-.5)*2,z=35+Math.floor(i/8)*12+(rand()-.5)*3;
    if(x>39)continue;
    building(x,z,5+rand()*2,5+rand()*3,5+rand()*6,i);
  }
  for(let i=0;i<34;i++){
    const x=-102+(i%12)*12.4+(rand()-.5)*5,z=88+Math.floor(i/12)*16+(rand()-.5)*8;
    building(x,z,6+rand()*3,6+rand()*4,12+rand()*24,i,true);
  }
  // Customs House closes the urban square with a sandstone arcade and copper roof.
  scene.box(palette.stone,[0,1.75,22],[11,3.3,3.7]);
  scene.box(palette.paving,[0,3.5,22],[11.4,.25,4]);
  scene.box(palette.green,[0,3.8,22],[10,.35,3.4]);
  for(let x=-4.8;x<=5;x+=1.2){
    scene.cylinder(palette.stone,[x,1.4,19.8],.14,2.55);
    scene.box(palette.paving,[x,2.7,19.8],[.4,.18,.55]);
    scene.box(palette.dark,[x,1.45,20.12],[.66,1.9,.035]);
    scene.box(palette.glass,[x,3,20.12],[.65,.48,.035]);
  }
  scene.box(palette.stone,[0,4.05,21.3],[2,1.2,2.2]);
  scene.cylinder(palette.white,[0,4.15,20.16],.38,.06,[Math.PI/2,0,0]);
  scene.beam(palette.steel,[0,4.15,20.11],[0,4.42,20.11],.018);scene.beam(palette.steel,[0,4.15,20.11],[.18,4.05,20.11],.018);
  colliders.push({kind:'box',id:'sydney-customs-house',center:[0,22],halfSize:[5.6,2.2]});
  // A slender glazed setback tower gives the distant CBD a recognisable varied crown.
  building(-27,102,7,7,30,2,true);
  for(let i=0;i<5;i++)scene.box(towers[2],[-27+i*.35,32+i,102],[5-i*.65,2,5-i*.5]);
  // Sydney Tower's slender mast and gold observation crown, kept beyond flight play.
  scene.cylinder(palette.stone,[-4,17,96],.42,34);scene.cylinder(palette.yellow,[-4,34,96],2.5,2.1);
  scene.cylinder(palette.glass,[-4,34,96],2.56,1);scene.cylinder(palette.rail,[-4,38,96],.11,6);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;scene.beam(palette.rail,[-4+Math.cos(a)*2.2,33,96+Math.sin(a)*2.2],[-4,25,96],.035);}
  // North-shore homes peek out of trees without competing with the bridge silhouette.
  for(let i=0;i<52;i++){
    const x=-73+(i%18)*5.8,z=-65-Math.floor(i/18)*6-rand()*3;
    if(x>33||Math.abs(x+25)<4)continue;
    const base=headlandHeight(x,z),houseHeight=1.7+(i%3)*.5;
    scene.box(i%2?palette.stone:brick,[x,base+houseHeight/2,z],[3,houseHeight,2.5]);
    for(const s of [-1,1])scene.box(roof,[x,base+houseHeight+.45,z+s*.66],[3.3,.16,1.6],[s*.45,0,0]);
    for(const dx of [-.75,.75])scene.box(palette.glass,[x+dx,base+1.1,z+1.27],[.6,.65,.04]);
    scene.box(palette.white,[x,base+.75,z+1.55],[3.2,.08,.6]);
    for(const dx of [-1.3,1.3])scene.cylinder(palette.white,[x+dx,base+.4,z+1.75],.035,.75);
    scene.box(palette.stone,[x,base+houseHeight+.6,z],[.25,.7,.3]);
  }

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
      backdrop.add(hipRoof,lot%3?roof:brick,[x,base+height,z],[width*.55,1.4+lot%4*.29,depth*.55]);
      for (const side of [-1,1]) {
        backdrop.add(windowQuad,palette.glass,[x,base+height*.55,z+side*(depth/2+.015)],[width*.65,height*.35,1]);
        backdrop.add(windowQuad,palette.glass,[x+side*(width/2+.015),base+height*.55,z],[depth*.5,height*.35,1],[0,Math.PI/2,0]);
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
  for(let i=0;i<3;i++)label(`FERRY ${i+1}`,[-7,-2,3][i],-5,1.2);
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
  for(const [a,b]of [[[10,-12],[11,-25]],[[23,-15],[29,-8]],[[-41,-10],[-31,-8]]] as [Point,Point][]){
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
  return {root,ground,treeObstacles,colliders,water,groundHeight,isWater,ride:{name:'Ride the ferry',stop:'sydney-quay',vehicle:boats[0].root,eye:[0,2.08,-1.25],chase:[0,6.6,10],aim:[0,1.8,-12]},update(elapsed:number){
    cars.forEach((car,i)=>{const direction=i%2?1:-1;car.position.set(direction*(((elapsed*1.7+i*19)%105)-52.5)-9.5,.05,28+direction*1.25);car.rotation.y=-direction*Math.PI/2;});
    waterMap.offset.set(elapsed*.003,elapsed*.0015);
    for(const boat of boats){const t=(elapsed*boat.speed+boat.phase)%1,p=boat.curve.getPointAt(t),direction=boat.curve.getTangentAt(t);boat.root.position.copy(p);boat.root.rotation.set(Math.sin(elapsed*1.7+boat.phase)*.008,Math.atan2(-direction.x,-direction.z),Math.sin(elapsed*1.3+boat.phase)*.012);boat.wake.scale.x=1+Math.sin(elapsed*2)*.05;}
  }};
}
