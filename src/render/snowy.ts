import * as THREE from 'three';
import { Scenery, material, random, type V3, type Collider, type TreeObstacle } from './world';
import type { TownPlan, TownScenery } from './regions';

const smooth = THREE.MathUtils.smoothstep;
function noise(x:number,z:number,period?:number):number {
  const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;
  const u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
  const hash=(a:number,b:number)=>{
    if(period){a%=period;b%=period;}
    const n=Math.sin(a*127.1+b*311.7)*43758.5453;
    return n-Math.floor(n);
  };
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
  // Keep the resort, walking routes and the entire runway approach on the original floor.
  if(r<=77 || (x>=44 && r<=110)) return Math.max(0,foot*airport);
  // Long, offset divides with shorter ribs running down into the glacial bowls.
  // Warp the drainage before folding it so the spurs branch instead of radiating from town.
  const u=.84*x+.54*z, v=.84*z-.54*x;
  const warp=22*(noise(u/52,v/46)-.5)+6*(noise(x/16,z/16)-.5);
  const divide=u+warp+18*Math.sin(v*.024);
  const main=24*Math.exp(-(((divide+156)/42)**2+(v/165)**2));
  const south=16*Math.exp(-(((z-.32*x+warp-157)/38)**2+((x+32)/145)**2));
  const ribs=1-Math.abs(2*noise((v+warp)/35,(u-warp)/71)-1);
  const gullies=Math.abs(2*noise((v+.35*warp)/15,(u+warp)/39)-1);
  const crags=1-Math.abs(2*noise((v+warp*.3)/9,(u+warp*.6)/21)-1);
  const rise=12+24*noise(x/88+7,z/94)+main+south+10*ribs-7*gullies
    +4.2*crags**2+3.5*(noise(u/8,v/9)-.5)+1.6*(noise(x/4,z/4)-.5);
  const apron=smooth(r,77,159+warp*1.6)*(1-smooth(r,214,325));
  const shoulder=16*smooth(r,77,115)*(1-smooth(r,115,160))*noise(v/46+1,u/58);
  const eastClearance=1-smooth(x,4+warp,44)*(1-smooth(r,110,168+warp*.9));
  return Math.max(0,foot*airport+(rise*apron+shoulder)*eastClearance);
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
  const bark = material('#fffaf2'), barkDark = material('#866a54');
  const timber = material('#84604a'), timberLight = material('#b88d67'), charcoal = material('#374954');
  const red = material('#be3c2c'), metal = material('#69767c'), blue=material('#1f6996');
  const glass = new THREE.MeshStandardMaterial({ color: '#adced7', roughness: .22, metalness: .2, emissive: '#dfb471', emissiveIntensity: .17 });
  const snowMap = document.createElement('canvas'); snowMap.width = snowMap.height = 256;
  const ctx = snowMap.getContext('2d')!;
  ctx.fillStyle = '#e2e9ed'; ctx.fillRect(0,0,256,256);
  for(let i=0;i<16000;i++) { ctx.fillStyle = rand()>.5 ? 'rgba(255,255,255,.25)' : 'rgba(108,139,156,.12)'; ctx.fillRect(rand()*256,rand()*256,1+rand()*2,1); }
  for(let i=0;i<40;i++) { ctx.strokeStyle='rgba(255,255,255,.16)'; ctx.beginPath(); const y=rand()*256; ctx.moveTo(0,y); ctx.bezierCurveTo(80,y-8,160,y+8,256,y);ctx.stroke(); }
  const map = new THREE.CanvasTexture(snowMap); map.wrapS=map.wrapT=THREE.RepeatWrapping; map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  // One seamless tile supplies speckled granite up close and a multi-scale
  // fracture mask on the range. Keep its random stream independent of obstacle placement.
  const textureRand=random(298), granite=new Uint8Array(256*256*4);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=(y*256+x)*4;
    const seam=noise(x/32,y/32,8)*.48+noise(x/12.8,y/12.8,20)*.27
      +noise(x/4,y/4,64)*.17+textureRand()*.08;
    const fleck=110+seam*87+textureRand()*52;
    granite[i]=fleck+6;granite[i+1]=fleck+3;granite[i+2]=fleck;
    granite[i+3]=seam*255;
  }
  const rockMap=new THREE.DataTexture(granite,256,256);
  rockMap.wrapS=rockMap.wrapT=THREE.RepeatWrapping;rockMap.colorSpace=THREE.SRGBColorSpace;
  rockMap.generateMipmaps=true;rockMap.minFilter=THREE.LinearMipMapLinearFilter;
  rockMap.magFilter=THREE.LinearFilter;rockMap.needsUpdate=true;
  rock.map=rockMap;rock.bumpMap=rockMap;rock.bumpScale=.08;darkRock.map=rockMap;
  // Bake soft contact shadows into a single mask. The moving shadow camera
  // only covers a small part of the valley, especially from the air.
  const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=512;
  const shade=shadeCanvas.getContext('2d')!;
  shade.fillStyle='white';shade.fillRect(0,0,512,512);
  const falloff=shade.createRadialGradient(0,0,0,0,0,1);
  falloff.addColorStop(0,'#000');falloff.addColorStop(1,'rgba(0,0,0,0)');
  function shadow(x:number,z:number,w:number,d:number,strength=.6) {
    shade.setTransform(w*2,0,0,d*2,256+x*2,256-z*2);
    shade.globalAlpha=strength;shade.fillStyle=falloff;shade.fillRect(-1,-1,2,2);
  }
  const occlusion=new THREE.CanvasTexture(shadeCanvas);
  occlusion.repeat.set(12/256,12/256);occlusion.offset.set(.5,.5);
  const terrainMaterial = new THREE.MeshStandardMaterial({map,aoMap:occlusion,bumpMap:map,bumpScale:.04,vertexColors:true,roughness:.96});
  terrainMaterial.onBeforeCompile=shader=>{
    shader.uniforms.rockMap={value:rockMap};
    shader.vertexShader='attribute float exposure; varying vec4 vSlope;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vSlope=vec4(position.xzy,exposure);
    `);
    shader.fragmentShader='uniform sampler2D rockMap; varying vec4 vSlope;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vSlope.xy;
      float drift=texture2D(rockMap,p/143.).a;
      // Different projections break up snow lines on both flat and steep ground.
      float fracture=texture2D(rockMap,(p+vec2(.34,-.27)*vSlope.z)*vec2(.024,.039)).a;
      float layer=vSlope.z+dot(p,vec2(.16,-.09))+2.1*fracture+2.7*drift;
      float grain=texture2D(rockMap,vec2(p.x+.4*p.y,layer*1.7)/9.7).a;
      float shelf=texture2D(rockMap,vec2(.015*p.y-.025*p.x,layer*.082)).a;
      float field=vSlope.w+(drift-.5)*1.14+(fracture-.5)*1.24+(grain-.5)*.87+(shelf-.5)*1.14;
      float bare=smoothstep(.80,.91,field);
      // Separate the relief of the rock from the snow mask. Otherwise every
      // outcrop has the same dark perimeter and a bright centre.
      float joint=texture2D(rockMap,vec2(.078*p.y-.058*p.x,layer*.117)+.34).a;
      float crease=smoothstep(.012,.09,abs(joint-.48));
      vec3 granite=mix(vec3(.088,.10,.13),vec3(.29,.27,.25),smoothstep(.31,.68,joint));
      granite *= .64+.36*crease;
      float relief=bare*(.43*crease+.83*joint-.7)+.14*shelf;
      diffuseColor.rgb *= mix(vec3(.78,.88,.98),vec3(1.14,1.10,1.04),drift);
      diffuseColor.rgb *= 1.0 + .24*(fracture-.5)+.14*(shelf-.5);
      diffuseColor.rgb = mix(diffuseColor.rgb,granite,bare);
    `).replace('#include <normal_fragment_maps>',`
      normal = perturbNormalArb(-vViewPosition,normal,dHdxy_fwd()+vec2(dFdx(relief),dFdy(relief)),faceDirection);
    `).replace('#include <aomap_fragment>',`
      float skyLight=texture2D(aoMap,vAoMapUv).r;
      reflectedLight.directDiffuse *= .25+.75*skyLight;
      reflectedLight.indirectDiffuse *= .78+.22*skyLight;
    `);
  };
  terrainMaterial.customProgramCacheKey=()=> 'snowy-wind-scoured-granite';
  const groomCanvas=document.createElement('canvas');groomCanvas.width=groomCanvas.height=256;const gc=groomCanvas.getContext('2d')!;gc.fillStyle='#eef4f7';gc.fillRect(0,0,256,256);
  for(let x=0;x<256;x+=4){gc.fillStyle='#b7ccdc';gc.fillRect(x,0,1,256);gc.fillStyle='#f5f8fa';gc.fillRect(x+1,0,1,256);}
  for(let i=0;i<1500;i++){
    gc.fillStyle=i%2?'rgba(153,182,202,.20)':'rgba(255,255,255,.48)';
    gc.fillRect(textureRand()*256,textureRand()*256,1+textureRand(),1+textureRand()*15);
  }
  const groomMap=new THREE.CanvasTexture(groomCanvas);groomMap.wrapS=groomMap.wrapT=THREE.RepeatWrapping;groomMap.colorSpace=THREE.SRGBColorSpace;groomMap.anisotropy=4;groomMap.repeat.set(2,1);
  const barkCanvas=document.createElement('canvas');barkCanvas.width=128;barkCanvas.height=256;const bc=barkCanvas.getContext('2d')!;bc.fillStyle='#e1d7c5';bc.fillRect(0,0,128,256);
  const barkTones=['#a0836a','#cbc2a6','#ae765d','#f6efdc','#998e79','#ece3d1'];
  for(let i=0;i<100;i++){
    const x=textureRand()*128,y=textureRand()*316-60,w=1+textureRand()*15;
    bc.fillStyle=barkTones[i%barkTones.length];bc.beginPath();bc.moveTo(x,y);
    bc.bezierCurveTo(x-8,y+24,x+w,y+31,x+2,y+72);
    bc.bezierCurveTo(x+w*1.5,y+26,x+2,y+25,x,y);bc.fill();
  }
  const barkMap=new THREE.CanvasTexture(barkCanvas);barkMap.colorSpace=THREE.SRGBColorSpace;bark.map=barkMap;
  function terrain(geo:THREE.BufferGeometry) {
    const positions=geo.getAttribute('position'), uv=geo.getAttribute('uv');
    const colors=new Float32Array(positions.count*3), exposure=new Float32Array(positions.count);
    for(let i=0;i<positions.count;i++) {
      const x=positions.getX(i),z=positions.getZ(i);
      positions.setY(i,height(x,z));uv.setXY(i,x/12,z/12);
    }
    geo.computeVertexNormals();
    const normals=geo.getAttribute('normal'), tint=new THREE.Color();
    for(let i=0;i<positions.count;i++) {
      const x=positions.getX(i),z=positions.getZ(i),y=positions.getY(i);
      const outer=smooth(Math.hypot(x,z),77,111);
      const slope=1-normals.getY(i);
      const wind=.62*normals.getZ(i)-.64*normals.getX(i);
      // Scoured faces and lower outcrops break through, lee gullies hold snow.
      exposure[i]=outer*(.22+1.45*slope+.14*wind+.16*(1-smooth(y,14,37)))-.55*(1-outer);
      const sun=smooth(wind,-.48,.4),albedo=.94+.12*noise(x/19,z/19);
      // A short, baked horizon test shades the lee of each spur outside the shadow map.
      const shade=outer>0?outer*smooth(Math.max((height(x-6,z+6)-y)/8.5,(height(x-16,z+16)-y)/22.6),.35,.83):0;
      tint.setRGB(.79+.32*sun-.31*shade,.91+.19*sun-.24*shade,1.10-.04*sun-.12*shade)
        .multiplyScalar(albedo).toArray(colors,i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geo.setAttribute('exposure',new THREE.BufferAttribute(exposure,1));
    const mesh=new THREE.Mesh(geo,terrainMaterial);mesh.receiveShadow=true;root.add(mesh);
  }
  const near = new THREE.PlaneGeometry(180,180,88,88); near.rotateX(-Math.PI/2); terrain(near);
  // Square rings meet the near terrain exactly, with lower density on the distant skyline.
  const ringPositions:number[]=[], ringUV:number[]=[], ringIndices:number[]=[];
  const sides=88,rings=58;
  for(let r=0;r<=rings;r++) {
    const extent=90+r*2.35+Math.max(0,r-39)**2*.31;
    for(let i=0;i<sides*4;i++) {
      const side=Math.floor(i/sides),t=(i%sides)/sides*2-1;
      const x=side===0?t*extent:side===1?extent:side===2?-t*extent:-extent;
      const z=side===0?-extent:side===1?t*extent:side===2?extent:-t*extent;
      ringPositions.push(x,0,z);ringUV.push(0,0);
      if(r<rings) {const a=r*sides*4+i,b=r*sides*4+(i+1)%(sides*4),c=a+sides*4,d=b+sides*4;ringIndices.push(a,b,c,b,d,c);}
    }
  }
  const far=new THREE.BufferGeometry();far.setAttribute('position',new THREE.Float32BufferAttribute(ringPositions,3));far.setAttribute('uv',new THREE.Float32BufferAttribute(ringUV,2));far.setIndex(ringIndices);terrain(far);

  const pathPaint=new THREE.MeshStandardMaterial({vertexColors:true,map,roughness:1,transparent:true,depthWrite:false});
  const pistePaint=pathPaint.clone();pistePaint.map=groomMap;
  const tracks=new THREE.MeshStandardMaterial({vertexColors:true,map,roughness:1});
  tracks.userData.noShadow=true;
  function ribbon(points:Array<[number,number]>,width:number,color:string,offset=.035) {
    const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)));
    const piste=width>5,across=Math.max(1,Math.ceil(width/1.15));
    const p:number[]=[],uv:number[]=[],indices:number[]=[],colors:number[]=[];
    const base=new THREE.Color(color),edge=new THREE.Color('#b7ccdf'),ice=new THREE.Color();
    for(let i=0;i<=180;i++) {
      const t=i/180,c=curve.getPoint(t),tangent=curve.getTangent(t);
      const fade=1-smooth(Math.min(t,1-t),0,.06);
      for(let j=0;j<=across;j++){
        const side=j/across-.5,dx=width*side*(1-.23*fade);
        const x=c.x-tangent.z*dx,z=c.z+tangent.x*dx;
        const bank=piste?smooth(Math.abs(side),.36,.5):0;
        p.push(x,height(x,z)+offset+.071*bank,z);uv.push(j/across,i/8);
        ice.copy(base).lerp(edge,bank*.57).toArray(colors,colors.length);
        if(width>1)colors.push((1-fade)*(Math.abs(side)===.5?.14:1));
      }
      if(i<180)for(let j=0;j<across;j++){
        const a=i*(across+1)+j,b=a+across+1;
        indices.push(a,a+1,b,a+1,b+1,b);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,width>1?4:3));
    geo.setIndex(indices);geo.computeVertexNormals();
    batch.add(geo,piste?pistePaint:width>1?pathPaint:tracks);geo.dispose();
    return curve;
  }
  ribbon([[-9,15],[-2,21],[8,24],[16,25],[24,27],[31,32]],2.2,'#d9e3e7',.045);
  ribbon([[37,-12],[23,-9],[12,4],[8,18],[14,29],[24,39]],3.4,'#cedce4');
  const express=ribbon([[-22,-53],[-20,-39],[-9,-27],[1,-15],[-2,-1],[-8,12]],12,'#ffffff');
  const traverse=ribbon([[-30,-48],[-32,-31],[-25,-19],[-28,-7],[-20,11],[-6,20]],6,'#eff8ff');
  for(const shift of [-.21,.21]) {
    ribbon([[-19+shift,-45],[-15+shift,-36],[-6+shift,-29],[-5+shift,-19],[3+shift,-9],[-2+shift,3]],.064,'#a8c2d6',.066);
    ribbon([[-31+shift,-43],[-30+shift,-29],[-24+shift,-20],[-28+shift,-11],[-24+shift,2]],.065,'#aac2d5',.065);
    ribbon([[-16+shift,-38],[-13+shift,-30],[-3+shift,-24],[1+shift,-16],[-3+shift,-9],[-1+shift,-3],[-7+shift,8]],.053,'#bbd2e3',.072);
  }

  const boulder=new THREE.IcosahedronGeometry(1,1);
  const drift=new THREE.SphereGeometry(1,12,6);
  const driftPositions=drift.getAttribute('position');
  for(let i=0;i<driftPositions.count;i++){const x=driftPositions.getX(i),y=driftPositions.getY(i),z=driftPositions.getZ(i);driftPositions.setXYZ(i,x*(1+.12*Math.sin(z*8)),y,z*(1+.12*Math.sin(x*11)));}drift.computeVertexNormals();
  const art=random(1908),clump=new THREE.IcosahedronGeometry(1,0);
  // Flatten the joint planes of the granite and put a lip of snow on its upper edges.
  const face=boulder.getAttribute('position');
  for(let i=0;i<face.count;i++){
    const x=face.getX(i),y=face.getY(i),z=face.getZ(i);
    face.setXYZ(i,x+.12*y+.05*Math.cos(7*z),Math.min(.71,y)+.1*x-.07*z,z+.14*x*y);
  }
  boulder.computeVertexNormals();
  const trail=traverse.getSpacedPoints(70),mainTrail=express.getSpacedPoints(70);
  function stone(x:number,z:number,s:number) {
    const y=height(x,z),rot:V3=[(rand()-.5)*.32,rand()*6,(rand()-.5)*.34];
    if(s<=1.5 && (trail.some(p=>Math.hypot(x-p.x,z-p.z)<3.3+s)
      || mainTrail.some(p=>Math.hypot(x-p.x,z-p.z)<6.3+s)))return;
    const h=s*(.48+art()*.52);
    batch.add(boulder,art()>.38?rock:darkRock,[x,y,z],[s,h,s*.82],rot);
    batch.add(boulder,snow,[x-.06*s,y+h*.62,z],[s*.8,s*.17,s*.65],rot);
    shadow(x,z,s*1.95,s*1.65);
    if(s>1.5){
      batch.add(boulder,darkRock,[x-.16*s,y+h*.85,z],[s*.68,s*.46,s*.61],rot);
      batch.add(boulder,snow,[x-.18*s,y+h*.85+s*.31,z],[s*.58,s*.14,s*.47],rot);
    }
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
    const a=rand()*6.28,r=62+rand()*24,x=Math.cos(a)*r,z=Math.sin(a)*r,s=.7+rand()*1.8;
    if(x>32)continue;
    for(let j=0;j<4;j++){
      const bx=x+(art()-.5)*s*3,bz=z+(art()-.5)*s*2,by=height(bx,bz),w=s*(.48+.56*art());
      batch.add(clump,rock,[bx,by-w*.21,bz],[w*1.4,w*.56,w*.8],[.1,a,.09]);
      batch.add(clump,snow,[bx,by+w*.19,bz],[w*1.2,w*.24,w*.7],[.1,a,.09]);
      shadow(bx,bz,w*2,w*1.5);
    }
  }

  // Crossed sprays let daylight through the narrow eucalyptus leaves.
  // The same brush paints the distant trees.
  const brush=document.createElement('canvas');brush.width=brush.height=128;
  const brushCtx=brush.getContext('2d')!;
  for(let i=0;i<560;i++){
    const a=art()*Math.PI*2,r=Math.sqrt(art()),x=64+Math.cos(a)*51*r,y=55+Math.sin(a)*41*r;
    brushCtx.fillStyle=['#a9b1a0','#708e83','#c5cfb5','#738579','#e3ebdf'][i%5];
    brushCtx.beginPath();brushCtx.ellipse(x,y,1.1+art()*.83,3.4+art()*6,(64-x)*.012+art()-.5,0,Math.PI*2);brushCtx.fill();
  }
  const sprays=new THREE.CanvasTexture(brush);sprays.colorSpace=THREE.SRGBColorSpace;
  const fringe=new THREE.MeshStandardMaterial({map:sprays,side:THREE.DoubleSide,alphaTest:.37,roughness:1});
  fringe.userData.noShadow=true;
  const card=new THREE.PlaneGeometry();
  function gum(x:number,z:number,s:number) {
    if(Math.hypot(x,z)<80)s=Math.min(s,(13.7-height(x,z))/4.2);
    const y=height(x,z),lean=(rand()-.5)*1.2, twist=(art()-.5)*.76;
    const knee:V3=[x+lean*.45,y+s*.85,z+twist*.5],fork:V3=[x-lean*.28,y+s*1.53,z+twist];
    shadow(x,z,2.6*s,2.2*s);
    batch.beam(bark,[x,y-.14,z],knee,.21*s);
    batch.beam(bark,knee,fork,.17*s);
    batch.beam(barkDark,[x+.12,y-.14,z+.06],knee,.08*s);
    for(let j=0;j<(Math.hypot(x,z)>70?3:4);j++) {
      const a=j*1.8+rand()*.7+twist*4,h=(2.76+rand()*1.11)*s;
      const reach=(.77+art()*.85)*s,dx=Math.cos(a)*reach,dz=Math.sin(a)*reach;
      const elbow:V3=[x+dx*.84-lean*.2,y+h*.61,z+dz*.54+twist];
      const joint:V3=[x+dx*.64+lean*.6,y+h*.84,z+dz*.89];
      const tip:V3=[x+dx+lean,y+h,z+dz];
      batch.beam(bark,j%2?fork:knee,elbow,.118*s);
      batch.beam(bark,elbow,joint,.09*s);
      batch.beam(bark,joint,tip,.057*s);
      batch.beam(barkDark,elbow,[elbow[0]-dz*.34,elbow[1]+.48*s,elbow[2]+dx*.46],.027*s);
      const spread=(.78+art()*.43)*s;
      for(let k=0;k<2;k++){
        const px=tip[0]+(k-.5)*.7*s,pz=tip[2]+(art()-.5)*.55*s,py=tip[1]+(art()-.5)*.39*s;
        const sway=art()-.5;
        batch.add(card,fringe,[px,py,pz],[spread*2.21,s*1.59,1],[.24,a+k*1.55,.18]);
        batch.add(card,fringe,[px,py-.08*s,pz],[spread*2.16,s*1.55,1],[-.52,a+k*1.55+1.4,-.06]);
        batch.add(card,fringe,[px,py-.14*s,pz],[spread*1.94,s*1.6,1],[1.16+sway,.44,1.6*a]);
        if(k===0||art()>.44)batch.add(clump,snow,[px-.05*s,py+.29*s,pz],[spread*.66,.23*s,spread*.61],[.06,a+k,.09]);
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
  // A pair of intersecting cutouts per snow gum keeps the forest below the
  // flight path inexpensive. Paint both forks and wind-loaded snow in the atlas.
  const grove=random(850),atlas=document.createElement('canvas');atlas.width=512;atlas.height=256;
  const trees=atlas.getContext('2d')!;
  for(let i=0;i<2;i++){
    const cx=128+i*256;
    for(let j=0;j<11;j++){
      const dx=(grove()-.5)*152,py=50+grove()*64+Math.abs(dx)*.38;
      trees.strokeStyle=j%3?'#756e61':'#aaa38f';trees.lineWidth=3+grove()*4;
      trees.beginPath();trees.moveTo(cx,256);trees.bezierCurveTo(cx-22,140,cx+dx*.8,192,cx+dx,py);trees.stroke();
      trees.globalAlpha=.59;trees.drawImage(brush,cx+dx-46,py-40,92,80);trees.globalAlpha=1;
      for(let k=0;k<14;k++){
        trees.fillStyle=k>11?'#c6d8e5':k<8?'#304549':'#586f69';
        trees.beginPath();trees.ellipse(cx+dx+grove()*46-23,py+grove()*19-k*2,8+grove()*13,6+grove()*8,grove()-.5,0,Math.PI*2);trees.fill();
      }
    }
  }
  trees.clearRect(252,0,8,256);
  const treeMap=new THREE.CanvasTexture(atlas);treeMap.colorSpace=THREE.SRGBColorSpace;
  const forest=new THREE.MeshBasicMaterial({map:treeMap,alphaTest:.36,side:THREE.DoubleSide,vertexColors:true});
  forest.userData.noShadow=true;
  const panels=[0,1].map(i=>{
    const panel=new THREE.PlaneGeometry(),uv=panel.getAttribute('uv');
    for(let j=0;j<uv.count;j++)uv.setX(j,(i+uv.getX(j))*.5);
    return panel;
  });
  const tint=new THREE.Color();
  for(let i=0;i<159;i++){
    const a=grove()*Math.PI*2,r=67+grove()*64;
    for(let j=0;j<15;j++){
      const x=Math.cos(a)*r+grove()*24-12,z=Math.sin(a)*r+grove()*21-10;
      if(Math.hypot(x,z)<62 || (x>35 && x<85 && Math.abs(z)<89))continue;
      const y=height(x,z);
      if(y>6+noise(x/24,z/21)*13)continue;
      const h=(2.6+grove()*3.3)*(1-.56*smooth(y,6,18)),w=h*(.78+grove()*.5);
      shadow(x+.16*h,z-.16*h,w*.76,w*.66,.63);
      shadow(x,z,w*.31,w*.31,.73);
      tint.setRGB(.59,.74,.91).multiplyScalar(.58+.52*grove());
      for(let k=0;k<2;k++)batch.add(panels[k],forest,[x,y+h*.36,z],[w,h,1],[0,a+k*Math.PI/2,0],tint);
    }
  }
  // White texels at the edge keep the clamped shadow map off the upper peaks.
  shade.resetTransform();shade.globalAlpha=1;shade.strokeStyle='white';shade.lineWidth=6;
  shade.strokeRect(0,0,512,512);
  for(const shape of [...panels,clump,card])shape.dispose();

  function sign(text:string,x:number,z:number,width=3) {
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d')!;
    c.fillStyle='#30434b';c.fillRect(0,0,512,128);c.strokeStyle='#dddfce';c.lineWidth=5;c.strokeRect(9,9,494,110);
    c.fillStyle='#faf6e9';c.font='bold 36px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,65,470);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const y=height(x,z);
    for(const side of [-1,1]){
      const px=x+side*width*.36;
      batch.beam(timber,[px,height(px,z)-.06,z],[px,y+1.82-width/8,z],.076);
    }
    const signFace=new THREE.MeshStandardMaterial({map:tex,roughness:.9,side:THREE.DoubleSide});
    signFace.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor *= texture2D(map,vec2(gl_FrontFacing?vMapUv.x:1.-vMapUv.x,vMapUv.y));');
    };
    const board=new THREE.Mesh(new THREE.PlaneGeometry(width,width/4),signFace);
    board.position.set(x,y+1.8,z);root.add(board);
    batch.box(snow,[x,y+1.82+width/8,z],[width+.12,.084,.17]);
  }
  const cedar=document.createElement('canvas');cedar.width=cedar.height=256;
  const wood=cedar.getContext('2d')!;
  for(let i=0;i<16;i++){
    wood.fillStyle=['#e1c5a6','#f5dec8','#eed4b5','#eedcc6'][Math.floor(art()*4)];
    wood.fillRect(0,i*16,256,16);wood.fillStyle='#a08067';wood.fillRect(0,i*16,256,1);
    for(let k=0;k<18;k++){
      wood.fillStyle=k%2?'rgba(99,56,33,.16)':'rgba(255,245,222,.35)';
      wood.fillRect(art()*256,i*16+art()*15,art()*80,.75);
    }
  }
  const boards=new THREE.CanvasTexture(cedar);boards.colorSpace=THREE.SRGBColorSpace;boards.anisotropy=4;
  timber.map=timberLight.map=boards;
  const siding=[timberLight,timber,material('#8e4437'),material('#416360')];
  siding[2].map=siding[3].map=boards;
  const lamp=new THREE.MeshStandardMaterial({color:'#edc58d',emissive:'#ffb35e',emissiveIntensity:.58,roughness:.44});
  const chimneyOrigins:THREE.Vector3[]=[];
  function chalet(x:number,z:number,w:number,d:number,index:number) {
    const lodge=index===1||index===5,wall=siding[index%4],trim=index%3===2?timberLight:charcoal;
    const y=height(x,z),h=(lodge?3.72:2)+rand()*.5,roofRise=w*(index%2?.34:.43);
    const front=z+d/2,back=z-d/2,light=index%3===0?glass:lamp;
    shadow(x,z,w,d,.92);
    chimneyOrigins.push(new THREE.Vector3(x+w*.27,y+h+roofRise+1,z-.6));
    const gable=new THREE.BufferGeometry();
    gable.setAttribute('position',new THREE.Float32BufferAttribute([-w/2,0,d/2,w/2,0,d/2,0,roofRise,d/2,w/2,0,-d/2,-w/2,0,-d/2,0,roofRise,-d/2],3));
    gable.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.5,.55,0,0,1,0,.5,.55],2));
    gable.computeVertexNormals();batch.add(gable,wall,[x,y+h+.3,z]);gable.dispose();
    batch.box(rock,[x,y+.04,z],[w+.2,.9,d+.2]);
    batch.box(wall,[x,y+h/2+.3,z],[w,h,d]);
    for(const face of [-1,1]){
      const f=z+face*(d/2+.04);
      batch.box(trim,[x,y+h+.27,f],[w+.15,.14,.12]);
      batch.box(trim,[x,y+h+.3+roofRise*.35,f],[.64,.61,.09]);
      batch.box(light,[x,y+h+.3+roofRise*.35,f+face*.055],[.47,.43,.035]);
      for(const side of [-1,1]){
        batch.box(trim,[x+side*(w/2-.06),y+.3+h*.5,f],[.14,h,.12]);
        batch.beam(trim,[x+side*w*.45,y+h+.26,f],[x+side*.29,y+h+.23+roofRise*.77,f],.054);
      }
    }
    // Glazed rear facades and balconies are the first side seen on the descent.
    for(let floor=0;floor<=(lodge?1:0);floor++){
      const wy=y+1.43+floor*1.67;
      for(const side of [-1,1]){
        const wx=x+side*w*.3,sx=x+side*(w/2+.036);
        for(const face of [-1,1]){
          const f=z+face*(d/2+.046);
          batch.box(trim,[wx,wy,f],[1.02,1,.11]);
          batch.box(light,[wx,wy,f+face*.065],[.83,.81,.034]);
          batch.box(trim,[wx,wy,f+face*.092],[.049,.83,.04]);
          batch.box(trim,[wx,wy+.08,f+face*.092],[.86,.041,.04]);
          batch.box(snow,[wx,wy-.48,f+face*.106],[1.09,.097,.25]);
        }
        batch.box(trim,[sx,wy,z],[.13,1,1.55]);
        batch.box(light,[sx+side*.075,wy,z],[.045,.79,1.35]);
        for(const bar of [-.24,.24])batch.box(trim,[sx+side*.12,wy,z+bar],[.052,.85,.044]);
        batch.box(snow,[sx+side*.09,wy-.47,z],[.26,.095,1.65]);
      }
    }
    if(lodge){
      batch.box(trim,[x,y+2.31,back-.38],[w+.1,.17,.98]);
      batch.box(timberLight,[x,y+3.12,back-.84],[w+.1,.105,.105]);
      batch.box(snow,[x,y+3.19,back-.84],[w+.15,.06,.14]);
      for(let j=0;j<=12;j++)batch.box(timber,[x+w*(j/12-.5),y+2.73,back-.84],[.085,.77,.08]);
      for(const side of [-1,1])batch.box(trim,[x+side*(w/2-.14),y+1.13,back-.81],[.14,2.38,.14]);
      batch.box(trim,[x,y+3.19,back-.05],[.78,1.62,.1]);
      batch.box(lamp,[x,y+3.42,back-.11],[.59,.77,.04]);
    }
    // Two pitched snow slabs retain a readable timber eave below the snow.
    const angle=Math.atan2(roofRise,w/2+.35),length=Math.hypot(w/2+.35,roofRise);
    for(const side of [-1,1]) {
      batch.box(trim,[x+side*(w/4+.175),y+h+.3+roofRise*.5,z],[length,.19,d+.8],[0,0,-side*angle]);
      batch.box(snow,[x+side*(w/4+.175),y+h+.43+roofRise*.5,z],[length+.03,.19,d+.84],[0,0,-side*angle]);
    }
    if(w>4) {
      const dy=y+h+roofRise*.67;
      batch.box(timberLight,[x+w*.29,dy,z],[1.4,.85,1.1]);
      batch.box(charcoal,[x+w*.29+.72,dy,z],[.06,.6,.7]);batch.box(light,[x+w*.29+.76,dy,z],[.025,.45,.53]);
      for(const side of [-1,1])batch.box(snow,[x+w*.29,dy+.54,z+side*.3],[1.6,.14,.8],[side*.42,0,0]);
    }
    for(let ic=0;ic<8;ic++){
      const xx=x-w/2+ic*w/8,icicle=.1+rand()*.19;
      const eave=y+h+.33+roofRise*(1-Math.abs(xx-x)/(w/2+.35));
      batch.cylinder(snow,[xx,eave-icicle*.5,front+.39],.014+rand()*.013,icicle);
    }
    for(let log=0;log<9;log++)batch.cylinder(timberLight,[x+w/2+.4,y+.2+Math.floor(log/3)*.19,z-d*.25+(log%3)*.2],.1,.7,[0,0,Math.PI/2]);
    batch.box(snow,[x+w/2+.4,y+.72,z-d*.25+.2],[.85,.1,.8]);
    batch.box(darkRock,[x+w*.27,y+h+roofRise+.2,z-.6],[.42,1.4,.45]);batch.box(snow,[x+w*.27,y+h+roofRise+.93,z-.6],[.56,.12,.59]);
    batch.box(trim,[x,y+1.2,front+.062],[.86,1.77,.13]);
    batch.box(timber,[x,y+1.2,front+.14],[.7,1.6,.055]);
    batch.box(lamp,[x,y+1.53,front+.18],[.48,.49,.04]);
    batch.box(trim,[x,y+1.56,front+.21],[.51,.045,.034]);
    batch.box(metal,[x+.24,y+1.04,front+.22],[.067,.13,.11]);
    batch.box(timber,[x,y+.28,front+.7],[w+.1,.22,1.3]);
    batch.box(trim,[x,y+2.29,front+.54],[1.75,.14,1.27],[.14,0,0]);
    batch.box(snow,[x,y+2.41,front+.54],[1.8,.15,1.32],[.14,0,0]);
    for(const side of [-1,1]){
      const start=x+side*.74,end=x+side*(w/2-.09);
      batch.box(trim,[start,y+1.22,front+1.06],[.102,1.92,.102]);
      batch.box(timberLight,[(start+end)/2,y+1.05,front+1.22],[Math.abs(start-end)+.09,.095,.093]);
      for(let j=0;j<=4;j++)batch.box(timberLight,[start+(end-start)*j/4,y+.69,front+1.22],[.066,.7,.066]);
      batch.box(lamp,[start,y+1.92,front+1.15],[.144,.19,.084]);
    }
    for(let i=0;i<3;i++)batch.box(rock,[x,y+.08+i*.065,z+d/2+1.7-i*.22],[1.2,.15,.3]);
    batch.sphere(snow,[x-w*.45,y+.13,z-d*.3],[.8,.25,d*.6]);
    for(const side of [-1,1]){
      const sx=x+w*.38+side*.12;
      batch.box(index%2?red:blue,[sx,y+1.28,front+.42],[.13,1.83,.062],[-.2,0,.13]);
      batch.box(charcoal,[sx,y+1.24,front+.49],[.12,.27,.11],[-.2,0,.13]);
    }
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
  sign('CHARLOTTE PASS',15.7,30,4);sign('MAIN RANGE',-23,-34);sign('SNOW GUM WALK',-34,5);sign('GRANITE TOR',-35,-15,2.6);
  for(let i=0;i<8;i++) {
    const x=4+i*3.2,z=27+Math.sin(i)*1.2,y=height(x,z);
    batch.cylinder(charcoal,[x,y+1.6,z],.045,3.2);batch.box(lamp,[x,y+3.1,z],[.24,.37,.24]);
    for(const side of [-1,1])batch.box(charcoal,[x,y+3.1+side*.19,z],[.35,.08,.35]);
    batch.sphere(snow,[x,y+3.35,z],[.25,.08,.25]);
  }
  for(const [x,z] of [[13,24],[-23,-30],[-32,7]]) {
    const y=height(x,z);batch.box(timber,[x,y+.55,z],[2,.14,.6]);batch.box(timber,[x,y+.95,z-.3],[2,.6,.1]);for(const side of [-1,1])batch.box(charcoal,[x+side*.7,y+.3,z],[.1,.6,.5]);
  }
  // Use the actual edges of each groomed run for trail markers and safety netting.
  const meshCanvas=document.createElement('canvas');meshCanvas.width=128;meshCanvas.height=64;
  const net=meshCanvas.getContext('2d')!;net.fillStyle='#f65728';
  for(let i=0;i<128;i+=8)net.fillRect(i,0,2.6,64);
  for(let i=0;i<64;i+=8)net.fillRect(0,i,128,2.6);
  net.fillRect(0,0,128,5);net.fillRect(0,59,128,5);
  const meshMap=new THREE.CanvasTexture(meshCanvas);meshMap.colorSpace=THREE.SRGBColorSpace;
  meshMap.wrapS=THREE.RepeatWrapping;meshMap.repeat.x=2;
  const safety=new THREE.MeshStandardMaterial({map:meshMap,side:THREE.DoubleSide,alphaTest:.41,roughness:1});
  safety.userData.noShadow=true;
  const panel=new THREE.PlaneGeometry();
  function markRun(curve:THREE.CatmullRomCurve3,half:number,count:number,paint:THREE.Material) {
    for(const side of [-1,1]){
      let previous:THREE.Vector3|undefined;
      for(let i=0;i<=count;i++){
        const t=.055+.89*i/count,c=curve.getPointAt(t),dir=curve.getTangentAt(t);
        const x=c.x-dir.z*half*side,z=c.z+dir.x*half*side,y=height(x,z);
        const rot:V3=[0,Math.atan2(dir.x,dir.z),0];
        batch.cylinder(paint,[x,y+.78,z],.036,1.56);
        batch.box(paint,[x,y+1.39,z],[.32,.35,.06],rot);
        batch.box(snow,[x,y+1.4,z],[.22,.075,.065],rot);
        const post=new THREE.Vector3(x,y+.65,z);
        if(previous && ((side<0 && t>.34 && t<.63) || (side>0 && t>.72 && t<.91))){
          const delta=post.clone().sub(previous);
          const centre=post.clone().lerp(previous,.5);
          batch.add(panel,safety,centre.toArray() as V3,[delta.length(),.86,1],
            [0,-Math.atan2(delta.z,delta.x),Math.asin(delta.y/delta.length())]);
        }
        previous=post;
      }
    }
  }
  markRun(express,6.22,17,blue);
  markRun(traverse,3.22,13,red);
  panel.dispose();
  for(let i=0;i<18;i++){
    const x=-39+i*.8,z=-36,y=height(x,z);
    if(trail.some(p=>Math.hypot(x-p.x,z-p.z)<3.55))continue;
    batch.box(timberLight,[x,y+.6,z],[.07,1.2,.1]);
    for(const yy of [.35,.8])batch.box(timber,[x,y+yy,z],[.84,.07,.06]);
  }

  const liftPoints:Array<[number,number]>=[[-12,7],[-14,-5],[-18,-18],[-22,-34]];
  const pylons=liftPoints.map(([x,z])=>new THREE.Vector3(x,height(x,z)+5.5,z));
  for(const p of pylons) {
    const y=height(p.x,p.z);batch.cylinder(rock,[p.x,y+.18,p.z],.5,.36);batch.cylinder(metal,[p.x,(y+p.y)/2,p.z],.13,p.y-y);
    shadow(p.x,p.z,1.15,1.15);
    batch.cylinder(blue,[p.x,y+.89,p.z],.29,1.38);
    batch.cylinder(snow,[p.x,y+1.34,p.z],.297,.1);
    batch.box(metal,[p.x,p.y,p.z],[3,.2,.35]);
    for(const side of [-1,1]){
      batch.beam(metal,[p.x,p.y-.97,p.z],[p.x+side*1.12,p.y,p.z],.069);
      batch.box(charcoal,[p.x+side*1.1,p.y-.05,p.z],[.2,.13,1.17]);
    }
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
    batch.box(red,[p.x,p.y-.35,p.z],[3.6,.65,2.8]);
    batch.box(charcoal,[p.x,p.y-.58,p.z],[3.62,.15,2.83]);
    batch.box(snow,[p.x,p.y+.04,p.z],[3.73,.15,2.94]);
    for(const side of [-1,1]){
      batch.box(metal,[p.x+side*1.82,p.y-.31,p.z],[.05,.27,1.93]);
      for(let i=0;i<8;i++)batch.box(charcoal,[p.x+side*1.86,p.y-.3,p.z-.8+i*.23],[.04,.21,.075]);
    }
  }
  sign('KOSCIUSZKO EXPRESS',-18,11,3.4);
  const chairTemplate=new THREE.Group(),chairBatch=new Scenery();
  chairBatch.beam(metal,[0,0,0],[0,-1.45,0],.035);chairBatch.beam(metal,[0,-1.45,0],[-.8,-1.9,0],.035);
  chairBatch.box(red,[0,-2,.1],[1.6,.13,.62]);chairBatch.box(charcoal,[0,-1.65,-.22],[1.6,.65,.09]);
  chairBatch.beam(metal,[-.8,-1.9,0],[-.8,-1.4,.5],.03);chairBatch.beam(metal,[.8,-1.9,0],[.8,-1.4,.5],.03);chairBatch.beam(metal,[-.8,-1.4,.5],[.8,-1.4,.5],.03);
  for(const side of [-1,1]){
    chairBatch.beam(metal,[0,-1.42,0],[side*.77,-1.53,-.22],.032);
    chairBatch.box(red,[side*.4,-1.65,-.272],[.74,.51,.054]);
    chairBatch.box(metal,[side*.8,-1.78,.15],[.07,.08,.64]);
  }
  chairBatch.finish(chairTemplate);const chairs:THREE.Group[]=[];
  for(let i=0;i<12;i++) {const chair=chairTemplate.clone();root.add(chair);chairs.push(chair);}
  const groomer=new THREE.Group(),groomBatch=new Scenery();
  groomBatch.box(red,[0,.65,0],[1.3,.7,1.8]);
  groomBatch.box(charcoal,[0,1.19,-.25],[1.15,.81,1]);
  groomBatch.box(glass,[0,1.25,-.77],[.98,.53,.035]);
  groomBatch.box(snow,[0,1.65,-.25],[1.25,.08,1.05]);
  groomBatch.box(glass,[0,1.24,.26],[.96,.51,.032]);
  for(const side of [-1,1]) {
    groomBatch.box(charcoal,[side*.85,.35,0],[.45,.6,2.2]);
    groomBatch.box(glass,[side*.58,1.25,-.25],[.035,.53,.81]);
    groomBatch.box(lamp,[side*.42,.83,-.96],[.19,.12,.09]);
    groomBatch.beam(metal,[side*.48,.48,-.67],[side*.67,.32,-1.44],.049);
    for(let i=0;i<10;i++)groomBatch.box(metal,[side*.85,.66,-1+i*.22],[.48,.045,.09]);
    for(let i=0;i<4;i++)groomBatch.cylinder(metal,[side*1.08,.33,-.78+i*.51],.17,.041,[0,0,Math.PI/2]);
  }
  groomBatch.box(red,[0,.25,-1.4],[2.6,.5,.15],[.12,0,0]);
  groomBatch.box(metal,[0,.1,-1.49],[2.66,.11,.13]);
  groomBatch.box(metal,[0,.2,1.4],[2.7,.18,.55]);
  groomBatch.sphere(lamp,[0,1.82,-.25],[.13,.16,.13]);groomBatch.finish(groomer);root.add(groomer);
  const skiers:THREE.Group[]=[];
  const skiCurve=new THREE.CatmullRomCurve3([[-19,-46],[-17,-37],[-6,-28],[-3,-17],[1,-7],[-4,7]].map(([x,z])=>new THREE.Vector3(x,0,z)));
  for(const color of ['#d95c38','#326f9e']) {
    const skier=new THREE.Group(),sb=new Scenery(),jacket=material(color);
    sb.cylinder(jacket,[0,.9,.06],.23,.55,[.18,0,0]);
    sb.box(charcoal,[0,.95,-.16],[.31,.38,.15],[.18,0,0]);
    sb.sphere(charcoal,[0,1.34,.12],[.2,.21,.2]);
    sb.box(glass,[0,1.36,.29],[.31,.11,.05]);
    sb.sphere(jacket,[0,1.45,.12],[.206,.126,.21]);
    for(const side of [-1,1]) {
      sb.beam(charcoal,[side*.13,.67,.02],[side*.18,.43,.16],.094);
      sb.beam(charcoal,[side*.18,.43,.16],[side*.19,.2,-.06],.078);
      sb.box(jacket,[side*.19,.17,-.03],[.15,.15,.29]);
      sb.box(charcoal,[side*.2,.07,.08],[.12,.055,1.5],[0,side*.07,0]);
      sb.box(jacket,[side*.256,.11,.89],[.12,.05,.18],[-.47,side*.07,0]);
      sb.beam(jacket,[side*.18,1.08,.07],[side*.4,.79,.3],.07);
      sb.sphere(charcoal,[side*.4,.79,.3],[.079,.081,.08]);
      sb.beam(metal,[side*.4,.79,.3],[side*.54,.08,-.5],.018);
    }
    sb.finish(skier);root.add(skier);skiers.push(skier);
  }
  batch.finish(root);boulder.dispose();drift.dispose();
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
