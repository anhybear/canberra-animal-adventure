import * as THREE from 'three';
import { Scenery, material, random, type V3, type Collider, type TreeObstacle } from './world';
import type { TownPlan, TownScenery } from './regions';

const smooth = THREE.MathUtils.smoothstep;
function noise(x:number,z:number):number {
  const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;
  const u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
  const hash=(a:number,b:number)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n);};
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iz),hash(ix+1,iz),u),THREE.MathUtils.lerp(hash(ix,iz+1),hash(ix+1,iz+1),u),v);
}
/** A low glacial valley leads into the weathered, asymmetric Main Range. */
function height(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const airport = 1 - smooth(x, 32, 44);
  const foot = 1.4 + 6.4 * Math.exp(-((x + 20) ** 2 / 600 + (z + 35) ** 2 / 650))
    + 2.2 * Math.exp(-((x + 43) ** 2 / 150 + z ** 2 / 1100))
    + 1.8 * Math.exp(-((x - 20) ** 2 / 180 + (z + 20) ** 2 / 450))
    + 1.5 * Math.exp(-((x + 4) ** 2 / 650 + (z - 44) ** 2 / 200))
    + .45 * Math.sin(x * .08) * Math.cos(z * .07) + .2 * Math.sin(z * .18 + x * .07);
  const angle = Math.atan2(z, x);
  // Eroded spurs on the outer range, well above the playable ski runs.
  const spur = 1 - Math.abs(2 * noise(x * .035, z * .035) - 1);
  const broken = 13 * spur ** 2 + 6 * noise(x * .08,z * .08) + 2.2 * noise(x * .16,z * .16);
  const ridge = 23 + 10 * Math.sin(angle * 5 + 0.8) + 7 * Math.sin(angle * 9 - 0.5)
    + 4 * Math.sin(x * 0.074 + z * 0.047) + broken;
  const mountain = smooth(r, 77, 139) * (1 - smooth(r, 220, 340)) * ridge;
  const eastClearance = 1-smooth(x,18,44)*(1-smooth(r,110,175));
  return Math.max(0, foot * airport + mountain * eastClearance);
}

export const snowy: TownPlan = {
  id: 'snowy', name: 'Snowy Mountains', code: 'OOM', raceName: 'Snow Run',
  landmarks: [
    { id: 'snowy-main-range', name: 'Main Range Lookout', shortName: 'Main Range', position: [-23, height(-23,-33) + 1, -33], radius: 6, color: '#a0d7ed' },
    { id: 'snowy-snow-gums', name: 'Snow Gum Grove', shortName: 'Snow Gums', position: [-34, height(-34,3) + 1, 3], radius: 6, color: '#b7d6c2' },
    { id: 'snowy-village', name: 'Alpine Village', shortName: 'Village', position: [13, height(13,25) + 1, 25], radius: 7, color: '#e6b373' },
    { id: 'snowy-chairlift', name: 'Kosciuszko Chairlift', shortName: 'Chairlift', position: [-7, height(-7,8) + 1, 8], radius: 6, color: '#e5826d' },
    { id: 'snowy-granite', name: 'Granite Tor', shortName: 'Granite Tor', position: [-37, height(-37,-18) + 1, -18], radius: 6, color: '#c5bfd4' },
  ],
  raceRoute: [[3,-4], [-4,-17], [-12,-30], [-23,-33], [-31,-20], [-29,-6], [-22,8], [-5,16], [0,8]],
  leaves: [[6,3], [8,-14], [-8,-23], [-22,-32], [-31,-16], [-36,1], [-25,14], [-9,8], [7,24], [22,27], [25,10], [30,-4], [-14,31], [-4,-40]],
  build: createSnowy,
};

function createSnowy(): TownScenery {
  const root = new THREE.Group(); root.name = 'Snowy Mountains';
  const batch = new Scenery(), rand = random(1964);
  const treeObstacles: TreeObstacle[] = [], colliders: Collider[] = [];
  const snow = material('#eaf1f4'), rock = material('#7c8181'), darkRock = material('#5c6669');
  const bark = material('#b7ada0'), barkDark = material('#7b7166'), leaves = material('#667b76');
  const timber = material('#84604a'), timberLight = material('#b88d67'), charcoal = material('#374954');
  const red = material('#a83b32'), metal = material('#69767c');
  const glass = new THREE.MeshStandardMaterial({ color: '#adced7', roughness: .22, metalness: .2, emissive: '#dfb471', emissiveIntensity: .17 });
  const snowMap = document.createElement('canvas'); snowMap.width = snowMap.height = 256;
  const ctx = snowMap.getContext('2d')!;
  ctx.fillStyle = '#e2e9ed'; ctx.fillRect(0,0,256,256);
  for(let i=0;i<16000;i++) { ctx.fillStyle = rand()>.5 ? 'rgba(255,255,255,.25)' : 'rgba(108,139,156,.12)'; ctx.fillRect(rand()*256,rand()*256,1+rand()*2,1); }
  for(let i=0;i<40;i++) { ctx.strokeStyle='rgba(255,255,255,.16)'; ctx.beginPath(); const y=rand()*256; ctx.moveTo(0,y); ctx.bezierCurveTo(80,y-8,160,y+8,256,y);ctx.stroke(); }
  const map = new THREE.CanvasTexture(snowMap); map.wrapS=map.wrapT=THREE.RepeatWrapping; map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  const rockCanvas=document.createElement('canvas');rockCanvas.width=rockCanvas.height=256;const rc=rockCanvas.getContext('2d')!;
  rc.fillStyle='#d0d7dd';rc.fillRect(0,0,256,256);
  const textureRand=random(298);
  for(let i=0;i<18000;i++){rc.fillStyle=textureRand()>.5?'rgba(45,61,78,.16)':'rgba(255,255,255,.2)';rc.fillRect(textureRand()*256,textureRand()*256,1+textureRand()*3,1);}
  for(let y=0;y<256;y+=9){rc.strokeStyle='rgba(43,57,71,.3)';rc.lineWidth=.7+textureRand();rc.beginPath();rc.moveTo(0,y);for(let x=0;x<=256;x+=16)rc.lineTo(x,y+Math.sin(x*.06+y)*3+textureRand()*2);rc.stroke();}
  const rockMap=new THREE.CanvasTexture(rockCanvas);rockMap.wrapS=rockMap.wrapT=THREE.RepeatWrapping;rockMap.colorSpace=THREE.SRGBColorSpace;rockMap.anisotropy=4;
  rock.map=rockMap;rock.bumpMap=rockMap;rock.bumpScale=.12;darkRock.map=rockMap;
  const terrainMaterial = new THREE.MeshStandardMaterial({ map, bumpMap:map,bumpScale:.04,vertexColors:true, roughness: .96 });
  terrainMaterial.onBeforeCompile=shader=>{
    shader.uniforms.rockMap={value:rockMap};
    shader.vertexShader='attribute float rockWeight; varying float vRockWeight;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRockWeight=rockWeight;');
    shader.fragmentShader='uniform sampler2D rockMap; varying float vRockWeight;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,texture2D(rockMap,vMapUv).rgb,vRockWeight);');
  };
  terrainMaterial.customProgramCacheKey=()=> 'snowy-rock-snow-blend';
  const groomCanvas=document.createElement('canvas');groomCanvas.width=groomCanvas.height=256;const gc=groomCanvas.getContext('2d')!;gc.fillStyle='#e2ebf1';gc.fillRect(0,0,256,256);
  for(let x=0;x<256;x+=4){gc.fillStyle='#c5d4df';gc.fillRect(x,0,1,256);gc.fillStyle='#f5f8fa';gc.fillRect(x+1,0,1,256);}
  const groomMap=new THREE.CanvasTexture(groomCanvas);groomMap.wrapS=groomMap.wrapT=THREE.RepeatWrapping;groomMap.colorSpace=THREE.SRGBColorSpace;groomMap.anisotropy=4;groomMap.repeat.set(2,1);
  const barkCanvas=document.createElement('canvas');barkCanvas.width=128;barkCanvas.height=256;const bc=barkCanvas.getContext('2d')!;bc.fillStyle='#e1d7c5';bc.fillRect(0,0,128,256);
  for(let i=0;i<80;i++){const x=textureRand()*128,y=textureRand()*256;bc.strokeStyle=i%3===0?'#a18a70':i%3===1?'#d2be9d':'#f0e9dc';bc.lineWidth=1+textureRand()*5;bc.beginPath();bc.moveTo(x,y);bc.bezierCurveTo(x+8,y+12,x-7,y+30,x+3,y+50);bc.stroke();}
  const barkMap=new THREE.CanvasTexture(barkCanvas);barkMap.wrapS=barkMap.wrapT=THREE.RepeatWrapping;barkMap.colorSpace=THREE.SRGBColorSpace;bark.map=barkMap;bark.color.set('#e1d6c5');
  const terrainColor = new THREE.Color(), exposedRock = new THREE.Color('#566678');
  function terrain(geo:THREE.BufferGeometry) {
    const positions=geo.getAttribute('position'), uv=geo.getAttribute('uv');
    const colors=new Float32Array(positions.count*3),rockWeights=new Float32Array(positions.count);
    for(let i=0;i<positions.count;i++) {
      const x=positions.getX(i),z=positions.getZ(i),y=height(x,z);
      positions.setY(i,y); uv.setXY(i,x/12,z/12);
      const slope=Math.hypot(height(x+1,z)-height(x-1,z),height(x,z+1)-height(x,z-1))/2;
      const strata=.16*Math.sin(y*.6+x*.025+z*.018)+.07*Math.sin(y*1.2+x*.03);
      const ridgeRock=Math.max(smooth(Math.hypot(x,z),80,108)*smooth(slope + strata,.28,1.02),smooth(-x,27,39)*smooth(slope,.2,.55)*(.3+.15*Math.sin(z*.22)));
      rockWeights[i]=smooth(ridgeRock,.15,.85);
      terrainColor.set('#e2edf5').lerp(exposedRock,ridgeRock*.94);
      terrainColor.multiplyScalar(.97+.03*Math.sin(x*.11+z*.16)); terrainColor.toArray(colors,i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();
    geo.setAttribute('rockWeight',new THREE.BufferAttribute(rockWeights,1));
    const mesh=new THREE.Mesh(geo,terrainMaterial);mesh.receiveShadow=true;root.add(mesh);
  }
  const near = new THREE.PlaneGeometry(180,180,88,88); near.rotateX(-Math.PI/2); terrain(near);
  // Square rings meet the near terrain exactly, with lower density on the distant skyline.
  const ringPositions:number[]=[], ringUV:number[]=[], ringIndices:number[]=[];
  const sides=88,rings=46;
  for(let r=0;r<=rings;r++) {
    const extent=90+r*3.5+Math.max(0,r-24)**2*.2;
    for(let i=0;i<sides*4;i++) {
      const side=Math.floor(i/sides),t=(i%sides)/sides*2-1;
      const x=side===0?t*extent:side===1?extent:side===2?-t*extent:-extent;
      const z=side===0?-extent:side===1?t*extent:side===2?extent:-t*extent;
      ringPositions.push(x,0,z);ringUV.push(0,0);
      if(r<rings) {const a=r*sides*4+i,b=r*sides*4+(i+1)%(sides*4),c=a+sides*4,d=b+sides*4;ringIndices.push(a,b,c,b,d,c);}
    }
  }
  const far=new THREE.BufferGeometry();far.setAttribute('position',new THREE.Float32BufferAttribute(ringPositions,3));far.setAttribute('uv',new THREE.Float32BufferAttribute(ringUV,2));far.setIndex(ringIndices);terrain(far);

  function ribbon(points:Array<[number,number]>,width:number,color:string,offset=.035) {
    const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)));
    const p:number[]=[],uv:number[]=[],indices:number[]=[],across=Math.max(1,Math.ceil(width/1.5));
    for(let i=0;i<=180;i++) {
      const t=i/180,c=curve.getPoint(t), tangent=curve.getTangent(t);const nx=-tangent.z,nz=tangent.x;
      for(let j=0;j<=across;j++) {const side=j/across-.5,x=c.x+nx*width*side,z=c.z+nz*width*side;p.push(x,height(x,z)+offset,z);uv.push(j/across,i/8);}
      if(i<180)for(let j=0;j<across;j++){const a=i*(across+1)+j,b=a+across+1;indices.push(a,a+1,b,a+1,b+1,b);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,map:width>5?groomMap:map,roughness:1,side:THREE.DoubleSide}));mesh.receiveShadow=true;root.add(mesh);
  }
  ribbon([[37,-12],[23,-9],[12,4],[8,18],[14,29],[24,39]],3.4,'#ccd9df');
  ribbon([[-22,-53],[-20,-39],[-9,-27],[1,-15],[-2,-1],[-8,12]],12,'#f8fcff');
  ribbon([[-30,-48],[-32,-31],[-25,-19],[-28,-7],[-20,11],[-6,20]],6,'#e2edf3');
  for(const shift of [-.22,.22]) ribbon([[-19+shift,-45],[-15+shift,-36],[-6+shift,-29],[-5+shift,-19],[3+shift,-9],[-2+shift,3]],.09,'#95afc2',.065);
  for(const shift of [-.22,.22]) ribbon([[-24+shift,-41],[-27+shift,-29],[-22+shift,-20],[-25+shift,-11],[-19+shift,1]],.09,'#9eb8c9',.065);

  const boulder=new THREE.IcosahedronGeometry(1,1);
  const drift=new THREE.SphereGeometry(1,12,6);
  const driftPositions=drift.getAttribute('position');
  for(let i=0;i<driftPositions.count;i++){const x=driftPositions.getX(i),y=driftPositions.getY(i),z=driftPositions.getZ(i);driftPositions.setXYZ(i,x*(1+.12*Math.sin(z*8)),y,z*(1+.12*Math.sin(x*11)));}drift.computeVertexNormals();
  const crown=new THREE.SphereGeometry(1,8,5), farCrown=new THREE.SphereGeometry(1,6,4), crownPositions=crown.getAttribute('position');
  for(let i=0;i<crownPositions.count;i++) {const x=crownPositions.getX(i),y=crownPositions.getY(i),z=crownPositions.getZ(i),n=1+.13*Math.sin(x*12+z*7)*Math.cos(y*9-z*11);crownPositions.setXYZ(i,x*n,y*n,z*n);}
  crown.computeVertexNormals();
  function stone(x:number,z:number,s:number) {
    const y=height(x,z)-s*.22,rot:V3=[rand()*.6,rand()*6,rand()*.4];
    batch.add(boulder,rock,[x,y+s*.35,z],[s,s*.66,s*.82],rot);
    batch.sphere(snow,[x-.1*s,y+s*.82,z],[s*.85,s*.18,s*.68]);
    if(s>1.5&&Math.hypot(x,z)<58)colliders.push({kind:'circle',id:`snowy-rock-${colliders.length}`,center:[x,z],radius:s*.65});
  }
  for(let i=0;i<70;i++) {
    const x=-54+rand()*82,z=-50+rand()*105;
    if((x>-20&&x<12&&z<17)||Math.hypot(x,z)>63)continue;
    batch.add(drift,snow,[x,height(x,z)-.06,z],[1.1+rand()*2,.12+rand()*.22,.5+rand()*.65],[0,-.3,0]);
  }
  const grass=material('#a59b87');
  for(let i=0;i<280;i++) {
    const x=-53+rand()*82,z=-53+rand()*105;
    if((x>-28&&x<17&&z<18)||Math.hypot(x,z)>65)continue;
    const y=height(x,z);
    for(let j=0;j<3;j++)batch.beam(grass,[x,y,z],[x+(rand()-.5)*.25,y+.15+rand()*.2,z+(rand()-.5)*.25],.012);
  }
  for(let i=0;i<90;i++) {const x=-42+rand()*20,z=-52+rand()*103;if(Math.hypot(x,z)<69)stone(x,z,.35+rand()*.95);}
  for(let i=0;i<12;i++) stone(-39+rand()*7,-22+rand()*7,1+rand()*1.4);
  for(let i=0;i<55;i++) {
    const a=rand()*6.28,r=95+rand()*80,x=Math.cos(a)*r,z=Math.sin(a)*r,s=2+rand()*3;
    if(x<32) {
      const ground=Math.min(height(x-s,z),height(x+s,z),height(x,z-s),height(x,z+s));
      batch.add(boulder,darkRock,[x,ground-s*.9,z],[s*.85,s*1.2,s*1.7],[.2,a,.25]);
    }
  }

  function gum(x:number,z:number,s:number) {
    if(Math.hypot(x,z)<80)s=Math.min(s,(13.7-height(x,z))/4.2);
    const distant=Math.hypot(x,z)>70,crownGeometry=distant?farCrown:crown;
    const y=height(x,z)-(Math.hypot(x,z)>80?.7:0),lean=(rand()-.5)*1.2;
    batch.add(boulder,rock,[x+.25*s,y-.07,z],[.36*s,.18*s,.4*s]);
    batch.beam(bark,[x,y,z],[x+lean*.3,y+1.3*s,z+.1*s],.16*s);batch.beam(bark,[x+lean*.3,y+1.3*s,z+.1*s],[x+lean,y+2.7*s,z],.13*s);
    batch.beam(barkDark,[x+.08,y,z+.05],[x+lean+.07,y+1.4*s,z+.05],.07*s);
    for(let j=0;j<(distant?3:4);j++) {
      const a=j*1.8+rand()*.7,dx=Math.cos(a)*1.4*s,dz=Math.sin(a)*1.2*s,h=(3+rand()*.85)*s;
      batch.beam(bark,[x+lean*.5,y+1.5*s,z],[x+dx,y+h,z+dz],.095*s);
      batch.beam(bark,[x+dx*.6,y+h-.6*s,z+dz*.6],[x+dx+.6*s,y+h+.15*s,z+dz],.045*s);
      batch.add(crownGeometry,leaves,[x+dx,y+h,z+dz],[.95*s,.38*s,.8*s],[0,a,0]);
      for(let k=0;k<2;k++) {
        const ox=(k-.5)*.65*s,oz=Math.sin(k*2+a)*.22*s;
        batch.add(crownGeometry,snow,[x+dx+ox,y+h+.2*s+Math.cos(k)*.04*s,z+dz+oz],[.76*s,.24*s,.68*s],[0,a+k,0]);
      }
    }
    if(Math.hypot(x,z)<59)treeObstacles.push({x,z,radius:1.7*s,minY:2.7*s,maxY:4.2*s,trunkRadius:.2*s,climbHeight:2.6*s,canopyHeight:3.6*s});
  }
  // Clumped woodland leaves an open arrival corridor and a legible groomed ski valley.
  const groves:Array<[number,number,number,number,number]>=[[-38,4,11,16,37],[-43,-33,10,16,29],[23,-26,9,10,21],[25,5,8,9,21],[-18,34,12,11,16],[-52,26,8,13,16]];
  for(const [cx,cz,rx,rz,count] of groves)for(let i=0;i<count;i++) {
    const a=rand()*Math.PI*2,r=Math.sqrt(rand()),x=cx+Math.cos(a)*rx*r,z=cz+Math.sin(a)*rz*r;
    if(Math.hypot(x,z)>73||x>34||(x>-30&&x<10&&z<20)||(x>0&&z>14)||(x>25&&z<-32))continue;
    if(snowy.raceRoute.some(([gx,gz])=>Math.hypot(x-gx,z-gz)<3)||Math.hypot(x+11,z-36)<4)continue;
    gum(x,z,.72+rand()*.58);
  }
  // Distant woodland follows the lower slopes, thinning out at the snow line.
  const grove = random(850), clump = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 65; i++) {
    const a = 1.25 + grove() * 3.8, r = 69 + grove() * 54;
    for (let j = 0; j < 9; j++) {
      const x = Math.cos(a) * r + grove() * 18 - 9, z = Math.sin(a) * r + grove() * 15 - 7.5;
      const y = height(x,z), s = (.75 + .7 * grove()) * (1 - .46 * smooth(y, 8, 18));
      if (x > 36 || y > 17 + 3 * Math.sin(x * .21) || Math.hypot(x,z) < 63) continue;
      batch.box(barkDark, [x,y+.65*s,z], [.17*s,3.6*s,.17*s]);
      batch.add(clump, leaves, [x,y+2*s,z], [1.8*s,.75*s,1.48*s], [0,a,0]);
      batch.add(clump, snow, [x-.19*s,y+2.4*s,z], [1.57*s,.52*s,1.33*s], [0,a,0]);
    }
  }
  clump.dispose();

  function sign(text:string,x:number,z:number,width=3) {
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d')!;
    c.fillStyle='#30434b';c.fillRect(0,0,512,128);c.strokeStyle='#dddfce';c.lineWidth=5;c.strokeRect(9,9,494,110);
    c.fillStyle='#faf6e9';c.font='bold 36px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,65,470);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const y=height(x,z);batch.beam(timber,[x-width*.36,y,z],[x-width*.36,y+2,z],.065);batch.beam(timber,[x+width*.36,y,z],[x+width*.36,y+2,z],.065);
    const board=new THREE.Mesh(new THREE.PlaneGeometry(width,width/4),new THREE.MeshStandardMaterial({map:tex,roughness:.9,side:THREE.DoubleSide}));board.position.set(x,y+1.8,z);root.add(board);
  }
  const chimneyOrigins:THREE.Vector3[]=[];
  function chalet(x:number,z:number,w:number,d:number,index:number) {
    const y=height(x,z),h=2+rand()*.5,roofRise=w*.4;
    chimneyOrigins.push(new THREE.Vector3(x+w*.27,y+h+roofRise+1,z-.6));
    const gable=new THREE.BufferGeometry();gable.setAttribute('position',new THREE.Float32BufferAttribute([-w/2,0,d/2,w/2,0,d/2,0,roofRise,d/2,w/2,0,-d/2,-w/2,0,-d/2,0,roofRise,-d/2],3));gable.computeVertexNormals();batch.add(gable,timberLight,[x,y+h+.3,z]);gable.dispose();
    batch.box(rock,[x,y+.25,z],[w+.2,.5,d+.2]);batch.box(index%3===0?timberLight:timber,[x,y+h/2+.3,z],[w,h,d]);
    for(let yy=.55;yy<h+.3;yy+=.24) {
      batch.box(timberLight,[x,y+yy,z+d/2+.016],[w,.025,.035]);
      for(const side of [-1,1])batch.box(timberLight,[x+side*(w/2+.016),y+yy,z],[.035,.025,d]);
    }
    for(let yy=.25;yy<roofRise;yy+=.3)batch.box(timber,[x,y+h+.3+yy,z+d/2+.025],[w*(1-yy/roofRise),.025,.035]);
    batch.box(charcoal,[x,y+h+.3+roofRise*.35,z+d/2+.04],[.5,.5,.07]);batch.box(glass,[x,y+h+.3+roofRise*.35,z+d/2+.09],[.35,.35,.025]);
    // Two pitched snow slabs retain a readable timber eave below the snow.
    const angle=Math.atan2(roofRise,w/2+.35),length=Math.hypot(w/2+.35,roofRise);
    for(const side of [-1,1]) {
      batch.box(charcoal,[x+side*(w/4+.175),y+h+.3+roofRise*.5,z],[length,.16,d+.8],[0,0,-side*angle]);
      batch.box(snow,[x+side*(w/4+.175),y+h+.43+roofRise*.5,z],[length+.03,.19,d+.84],[0,0,-side*angle]);
    }
    if(w>4) {
      const dy=y+h+roofRise*.67;
      batch.box(timberLight,[x+w*.29,dy,z],[1.4,.85,1.1]);
      batch.box(charcoal,[x+w*.29+.72,dy,z],[.06,.6,.7]);batch.box(glass,[x+w*.29+.76,dy,z],[.025,.45,.53]);
      for(const side of [-1,1])batch.box(snow,[x+w*.29,dy+.54,z+side*.3],[1.6,.14,.8],[side*.42,0,0]);
    }
    for(let ic=0;ic<8;ic++){const xx=x-w/2+ic*w/8;batch.cylinder(snow,[xx,y+h+.15-rand()*.1,z+d/2+.4],.015,.14+rand()*.16);}
    for(let log=0;log<9;log++)batch.cylinder(timberLight,[x+w/2+.4,y+.2+Math.floor(log/3)*.19,z-d*.25+(log%3)*.2],.1,.7,[0,0,Math.PI/2]);
    batch.box(snow,[x+w/2+.4,y+.72,z-d*.25+.2],[.85,.1,.8]);
    batch.box(darkRock,[x+w*.27,y+h+roofRise+.2,z-.6],[.42,1.4,.45]);batch.box(snow,[x+w*.27,y+h+roofRise+.93,z-.6],[.56,.12,.59]);
    batch.box(charcoal,[x,y+1.05,z+d/2+.035],[.65,1.5,.08]);
    for(const side of [-1,1]) {
      const wx=x+side*w*.31;
      batch.box(charcoal,[wx,y+1.5,z+d/2+.04],[.9,.9,.09]);batch.box(glass,[wx,y+1.5,z+d/2+.095],[.7,.7,.03]);
      batch.box(timberLight,[wx,y+1.5,z+d/2+.12],[.035,.75,.045]);batch.box(timberLight,[wx,y+1.5,z+d/2+.12],[.75,.035,.045]);
      batch.box(snow,[wx,y+1.01,z+d/2+.15],[1,.1,.28]);
      batch.box(glass,[x+side*(w/2+.025),y+1.5,z-.3],[.035,.7,.8]);
    }
    batch.box(timber,[x,y+.28,z+d/2+.7],[w+.1,.22,1.3]);
    for(const side of [-1,1]) {batch.beam(timberLight,[x+side*(w/2-.2),y+.35,z+d/2+1.2],[x+side*(w/2-.2),y+1.15,z+d/2+1.2],.055);batch.box(timberLight,[x+side*w*.31,y+1.05,z+d/2+1.2],[w*.32,.09,.09]);}
    for(let i=0;i<3;i++)batch.box(rock,[x,y+.08+i*.065,z+d/2+1.7-i*.22],[1.2,.15,.3]);
    batch.sphere(snow,[x-w*.45,y+.13,z-d*.3],[.8,.25,d*.6]);
    for(const side of [-1,1])batch.box(index%2?red:charcoal,[x+w*.38+side*.12,y+.9,z+d/2+.2],[.12,1.8,.055],[.14,0,.13]);
    colliders.push({kind:'box',id:`snowy-chalet-${index}`,center:[x,z],halfSize:[w/2+.1,d/2+.1]});
  }
  [[2,31,4,3.8],[12,35,5.8,4.2],[23,33,4.2,4],[29,25,4.8,4],[21,18,3.8,3.5],[8,19,4.1,3.5],[-2,25,3.5,3.4],[32,15,3.4,3.6],[-11,36,4.6,4.1]].forEach(([x,z,w,d],i)=>chalet(x,z,w,d,i));
  const trailX=7,trailZ=8,trailY=height(trailX,trailZ);
  batch.cylinder(timber,[trailX,trailY+1.5,trailZ],.09,3);
  ['MAIN RANGE  2 km','VILLAGE  400 m','SNOW GUM WALK'].forEach((label,i)=> {
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d')!;
    c.fillStyle=i===1?'#785136':'#344c4f';c.beginPath();c.moveTo(0,0);c.lineTo(460,0);c.lineTo(512,48);c.lineTo(460,96);c.lineTo(0,96);c.closePath();c.fill();
    c.fillStyle='#fff7dd';c.font='bold 30px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(label,236,48,425);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.49),new THREE.MeshStandardMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));mesh.position.set(trailX,trailY+2.65-i*.55,trailZ+.11);mesh.rotation.y=i===1?-.22:.1;root.add(mesh);
  });
  const pine=material('#395b55'),pineGeo=new THREE.ConeGeometry(1,1,9);
  for(const [x,z] of [[-7,27],[28,35],[28,19],[0,36]]) {
    const y=height(x,z);batch.cylinder(bark,[x,y+1.8,z],.12,3.6);
    for(let tier=0;tier<6;tier++) {
      const radius=1.25-tier*.18,yy=y+1+tier*.55;
      batch.add(pineGeo,pine,[x,yy,z],[radius,1.55,radius],[.04,tier*.8,.03]);
      batch.add(pineGeo,snow,[x-.05,yy+.22,z],[radius*.85,1.3,radius*.85],[.04,tier*.8,.03]);
    }
    treeObstacles.push({x,z,radius:1.2,minY:.6,maxY:4.5,trunkRadius:.13,climbHeight:2.4,canopyHeight:3.6});
  }
  pineGeo.dispose();
  sign('CHARLOTTE PASS',13,30,4);sign('MAIN RANGE',-23,-34);sign('SNOW GUM WALK',-34,5);sign('GRANITE TOR',-35,-15,2.6);
  for(let i=0;i<8;i++) {
    const x=4+i*3.2,z=27+Math.sin(i)*1.2,y=height(x,z);
    batch.cylinder(charcoal,[x,y+1.6,z],.045,3.2);batch.box(charcoal,[x,y+3.1,z],[.34,.4,.34]);batch.box(glass,[x,y+3.1,z],[.27,.3,.27]);batch.sphere(snow,[x,y+3.35,z],[.25,.08,.25]);
  }
  for(const [x,z] of [[13,24],[-23,-30],[-32,7]]) {
    const y=height(x,z);batch.box(timber,[x,y+.55,z],[2,.14,.6]);batch.box(timber,[x,y+.95,z-.3],[2,.6,.1]);for(const side of [-1,1])batch.box(charcoal,[x+side*.7,y+.3,z],[.1,.6,.5]);
  }
  // Piste markers and woven snow fences give the open slopes human scale.
  for(let i=0;i<15;i++)for(const side of [-1,1]) {
    const z=-48+i*3.6,x=-6-14*smooth(-z,15,48)+Math.sin(z*.12)*2+side*7,y=height(x,z);
    batch.cylinder(red,[x,y+.65,z],.025,1.3);batch.box(side<0?red:charcoal,[x,y+1.2,z],[.22,.3,.035]);
  }
  for(let i=0;i<18;i++) {const x=-39+i*.8,z=-36,y=height(x,z);batch.box(timberLight,[x,y+.6,z],[.07,1.2,.1]);for(const yy of [.35,.8])batch.box(timber,[x,y+yy,z],[.84,.07,.06]);}

  const liftPoints:Array<[number,number]>=[[-12,7],[-14,-5],[-18,-18],[-22,-34]];
  const pylons=liftPoints.map(([x,z])=>new THREE.Vector3(x,height(x,z)+5.5,z));
  for(const p of pylons) {
    const y=height(p.x,p.z);batch.cylinder(rock,[p.x,y+.18,p.z],.5,.36);batch.cylinder(metal,[p.x,(y+p.y)/2,p.z],.13,p.y-y);
    batch.box(metal,[p.x,p.y,p.z],[3,.2,.35]);
    for(const side of [-1,1])for(const dz of [-.25,.25])batch.cylinder(charcoal,[p.x+side*1.1,p.y+.08,p.z+dz],.19,.13,[0,0,Math.PI/2]);
  }
  function cable(t:number,side:number) {
    const scaled=Math.min(.999999,Math.max(0,t))*(pylons.length-1),i=Math.floor(scaled),f=scaled-i;
    const p=pylons[i].clone().lerp(pylons[i+1],f);p.x+=side*1.1;p.y-=Math.sin(f*Math.PI)*.42;return p;
  }
  function chairPosition(t:number):THREE.Vector3 {
    if(t<.46)return cable(t/.46,1);
    if(t<.5){const a=(t-.46)/.04*Math.PI,p=pylons[3];return new THREE.Vector3(p.x+1.1*Math.cos(a),p.y,p.z-1.1*Math.sin(a));}
    if(t<.96)return cable(1-(t-.5)/.46,-1);
    const a=(t-.96)/.04*Math.PI,p=pylons[0];return new THREE.Vector3(p.x-1.1*Math.cos(a),p.y,p.z+1.1*Math.sin(a));
  }
  for(const end of [0,1])for(let i=0;i<20;i++) {
    const t=(end===0?.46:.96)+i*.04/20,tt=t+.04/20;
    batch.beam(charcoal,chairPosition(t).toArray() as V3,chairPosition(tt%1).toArray() as V3,.025);
  }
  for(const side of [-1,1])for(let i=0;i<105;i++)batch.beam(charcoal,cable(i/105,side).toArray() as V3,cable((i+1)/105,side).toArray() as V3,.025);
  for(const p of [pylons[0],pylons[3]]) {
    batch.box(red,[p.x,p.y-.35,p.z],[3.6,.65,2.8]);batch.sphere(snow,[p.x,p.y+.03,p.z],[1.9,.17,1.5]);
  }
  sign('KOSCIUSZKO EXPRESS',-18,11,3.4);
  const chairTemplate=new THREE.Group(),chairBatch=new Scenery();
  chairBatch.beam(metal,[0,0,0],[0,-1.45,0],.035);chairBatch.beam(metal,[0,-1.45,0],[-.8,-1.9,0],.035);
  chairBatch.box(red,[0,-2,.1],[1.6,.13,.62]);chairBatch.box(charcoal,[0,-1.65,-.22],[1.6,.65,.09]);
  chairBatch.beam(metal,[-.8,-1.9,0],[-.8,-1.4,.5],.03);chairBatch.beam(metal,[.8,-1.9,0],[.8,-1.4,.5],.03);chairBatch.beam(metal,[-.8,-1.4,.5],[.8,-1.4,.5],.03);
  chairBatch.finish(chairTemplate);const chairs:THREE.Group[]=[];
  for(let i=0;i<12;i++) {const chair=chairTemplate.clone();root.add(chair);chairs.push(chair);}
  const groomer=new THREE.Group(),groomBatch=new Scenery();
  groomBatch.box(red,[0,.65,0],[1.3,.7,1.8]);groomBatch.box(charcoal,[0,1.2,-.25],[1.15,.8,1]);groomBatch.box(glass,[0,1.25,-.77],[.98,.53,.035]);groomBatch.box(snow,[0,1.65,-.25],[1.25,.08,1.05]);
  for(const side of [-1,1]) {groomBatch.box(charcoal,[side*.85,.35,0],[.45,.6,2.2]);for(let i=0;i<10;i++)groomBatch.box(metal,[side*.85,.66,-1+i*.22],[.48,.045,.09]);}
  groomBatch.box(red,[0,.25,-1.4],[2.6,.5,.15],[.12,0,0]);groomBatch.box(metal,[0,.2,1.4],[2.7,.18,.55]);groomBatch.sphere(material('#eeb347'),[0,1.82,-.25],[.13,.16,.13]);groomBatch.finish(groomer);root.add(groomer);
  const skiers:THREE.Group[]=[];
  const skiCurve=new THREE.CatmullRomCurve3([[-19,-46],[-17,-37],[-6,-28],[-3,-17],[1,-7],[-4,7]].map(([x,z])=>new THREE.Vector3(x,0,z)));
  for(const color of ['#d95c38','#326f9e']) {
    const skier=new THREE.Group(),sb=new Scenery(),jacket=material(color);
    sb.cylinder(jacket,[0,.9,.06],.23,.55,[.18,0,0]);sb.sphere(charcoal,[0,1.36,.12],[.2,.21,.2]);sb.box(glass,[0,1.36,.29],[.3,.09,.035]);
    for(const side of [-1,1]) {
      sb.beam(charcoal,[side*.13,.67,.02],[side*.19,.22,-.14],.085);sb.box(charcoal,[side*.2,.07,.08],[.12,.055,1.5],[0,side*.07,0]);
      sb.beam(jacket,[side*.18,1.08,.07],[side*.4,.79,.3],.07);sb.beam(metal,[side*.4,.79,.3],[side*.54,.08,-.5],.018);
    }
    sb.finish(skier);root.add(skier);skiers.push(skier);
  }
  batch.finish(root);boulder.dispose();crown.dispose();farCrown.dispose();drift.dispose();
  const smokeCanvas=document.createElement('canvas');smokeCanvas.width=smokeCanvas.height=64;const smokeCtx=smokeCanvas.getContext('2d')!;
  const gradient=smokeCtx.createRadialGradient(32,32,0,32,32,31);gradient.addColorStop(0,'rgba(214,225,232,.32)');gradient.addColorStop(.45,'rgba(214,225,232,.16)');gradient.addColorStop(1,'rgba(214,225,232,0)');smokeCtx.fillStyle=gradient;smokeCtx.fillRect(0,0,64,64);
  const smokeMap=new THREE.CanvasTexture(smokeCanvas),smokeMaterial=new THREE.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false,opacity:.4});
  const smoke:THREE.Sprite[]=[];
  for(let i=0;i<chimneyOrigins.length*3;i++){const puff=new THREE.Sprite(smokeMaterial);root.add(puff);smoke.push(puff);}
  const flakes=new Float32Array(500*3);for(let i=0;i<500;i++){flakes[i*3]=(rand()-.5)*120;flakes[i*3+1]=3+rand()*20;flakes[i*3+2]=(rand()-.5)*120;}
  const flakeGeometry=new THREE.BufferGeometry();flakeGeometry.setAttribute('position',new THREE.BufferAttribute(flakes,3));
  const snowfall=new THREE.Points(flakeGeometry,new THREE.PointsMaterial({color:'#ffffff',size:.065,transparent:true,opacity:.7,depthWrite:false}));root.add(snowfall);
  return {root,treeObstacles,colliders,groundHeight:height,ride:{name:'Ride the chairlift',stop:'snowy-chairlift',vehicle:chairs[0],eye:[-.3,-1.23,.12],chase:[-3,1.8,-5.5],aim:[0,-1.3,4]},update(elapsed,aerial) {
    for(let i=0;i<chairs.length;i++) {
      const t=(elapsed*.013+i/chairs.length)%1,p=chairPosition(t),next=chairPosition((t+.0005)%1);
      chairs[i].position.copy(p);chairs[i].rotation.y=Math.atan2(next.x-p.x,next.z-p.z);chairs[i].rotation.z=Math.sin(elapsed*.8+i)*.025;
    }
    for(let i=0;i<skiers.length;i++) {
      const t=(elapsed*.023+i*.49)%1,p=skiCurve.getPoint(t),next=skiCurve.getPoint(Math.min(1,t+.005)),tangent=skiCurve.getTangent(t);
      skiers[i].position.set(p.x,height(p.x,p.z)+.06,p.z);skiers[i].rotation.set(-Math.atan2(height(next.x,next.z)-height(p.x,p.z),p.distanceTo(next)),Math.atan2(tangent.x,tangent.z),Math.sin(t*16)*.12);
    }
    const t=elapsed*.055,x=-17+Math.sin(t)*3,z=-14+Math.cos(t)*9;groomer.position.set(x,height(x,z)+.05,z);groomer.rotation.y=Math.atan2(Math.cos(t)*3,-Math.sin(t)*9);
    for(let i=0;i<smoke.length;i++){const phase=(elapsed*.17+(i%3)/3)%1,origin=chimneyOrigins[Math.floor(i/3)];smoke[i].position.set(origin.x+phase*.8,origin.y+phase*2.8,origin.z+phase*.25);smoke[i].scale.setScalar(.4+phase*1.1);}
    snowfall.visible=!aerial;snowfall.position.y=-(elapsed*.32)%7;snowfall.position.x=Math.sin(elapsed*.08)*2;
  }};
}
