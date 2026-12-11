import * as THREE from 'three';

const $ = id => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc8d3);
scene.fog = new THREE.Fog(0x9bc8d3, 45, 150);
const camera = new THREE.PerspectiveCamera(70, innerWidth/innerHeight, .1, 250);
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:"high-performance"});
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdff5ff,0x526247,2));
const sun = new THREE.DirectionalLight(0xfff0d9,2.2);
sun.position.set(25,40,20); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); scene.add(sun);

// Training ground
const ground = new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshStandardMaterial({color:0x647d52,roughness:1}));
ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
const grid = new THREE.GridHelper(180,36,0x78916a,0x78916a); grid.position.y=.015; grid.material.transparent=true; grid.material.opacity=.17; scene.add(grid);

// Distant hills and simple training props
for(let i=0;i<24;i++){
  const a=i/24*Math.PI*2, r=65+Math.random()*18, h=9+Math.random()*18;
  const hill=new THREE.Mesh(new THREE.ConeGeometry(10+Math.random()*8,h,7),new THREE.MeshStandardMaterial({color: i%2?0x506d59:0x71846a}));
  hill.position.set(Math.cos(a)*r,h/2-1,Math.sin(a)*r); hill.castShadow=true; scene.add(hill);
}
for(let i=0;i<18;i++){
  const x=(Math.random()-.5)*65,z=(Math.random()-.5)*65;
  if(Math.hypot(x,z)<9) continue;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.35,2.5,7),new THREE.MeshStandardMaterial({color:0x60452d}));
  trunk.position.set(x,1.25,z); trunk.castShadow=true; scene.add(trunk);
  const leaves=new THREE.Mesh(new THREE.ConeGeometry(1.5,3.5,8),new THREE.MeshStandardMaterial({color:0x285b3b}));
  leaves.position.set(x,3.7,z); leaves.castShadow=true; scene.add(leaves);
}

// Player made from simple 3D body parts
const player = new THREE.Group(); scene.add(player);
const skin = new THREE.MeshStandardMaterial({color:0xb87954});
const shirt = new THREE.MeshStandardMaterial({color:0x183c55});
const pants = new THREE.MeshStandardMaterial({color:0x202c3b});
function part(geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;player.add(m);return m;}
part(new THREE.CylinderGeometry(.32,.38,.95,10),shirt,0,1.25,0);
part(new THREE.SphereGeometry(.27,12,10),skin,0,1.93,0);
part(new THREE.BoxGeometry(.22,.78,.25),pants,-.19,.42,0);
part(new THREE.BoxGeometry(.22,.78,.25),pants,.19,.42,0);
const armL=part(new THREE.BoxGeometry(.18,.72,.2),shirt,-.43,1.28,0);
const armR=part(new THREE.BoxGeometry(.18,.72,.2),shirt,.43,1.28,0);
const face=part(new THREE.BoxGeometry(.13,.07,.04),new THREE.MeshStandardMaterial({color:0x151515}),0,1.96,-.245);
player.position.set(0,0,0);

// Camera and movement state
let yaw=0, pitch=.12, cameraMode=0, running=false, velocityY=0, onGround=true;
let moveX=0, moveY=0, joystickPointer=null, lookPointer=null, lastX=0,lastY=0;
const keys={};
const clock=new THREE.Clock();
const forward=new THREE.Vector3(), right=new THREE.Vector3(), direction=new THREE.Vector3();

function setNotice(msg){$('notice').textContent=msg;$('notice').style.display='block';setTimeout(()=>$('notice').style.display='none',1600)}
function startGame(){$('menu').classList.add('hidden');$('hud').classList.remove('hidden');running=true;setNotice('TRAINING ZONE READY')}
$('start').addEventListener('click',startGame);
$('backBtn').addEventListener('click',()=>{running=false;$('hud').classList.add('hidden');$('menu').classList.remove('hidden')});
$('cameraBtn').addEventListener('click',()=>{cameraMode=(cameraMode+1)%2;$('camLabel').textContent=cameraMode?'FIRST PERSON':'THIRD PERSON';setNotice(cameraMode?'FIRST PERSON VIEW':'THIRD PERSON VIEW')});
$('jumpBtn').addEventListener('pointerdown',e=>{e.preventDefault();if(onGround){velocityY=7.2;onGround=false}});

// Virtual joystick
const joy=$('joystick'), stick=$('stick');
joy.addEventListener('pointerdown',e=>{joystickPointer=e.pointerId;joy.setPointerCapture(e.pointerId);updateJoy(e)});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointer)updateJoy(e)});
function updateJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=37,len=Math.hypot(dx,dy);if(len>max){dx=dx/len*max;dy=dy/len*max}moveX=dx/max;moveY=dy/max;stick.style.transform=`translate(${dx}px,${dy}px)`}
function resetJoy(){joystickPointer=null;moveX=moveY=0;stick.style.transform='translate(0,0)'}
joy.addEventListener('pointerup',resetJoy);joy.addEventListener('pointercancel',resetJoy);

// Drag on the right side to look around
renderer.domElement.addEventListener('pointerdown',e=>{if(!running||e.clientX<innerWidth*.42)return;lookPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});
renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;yaw-=dx*.004;pitch=THREE.MathUtils.clamp(pitch-dy*.003,-.35,.65)});
renderer.domElement.addEventListener('pointerup',()=>lookPointer=null);
renderer.domElement.addEventListener('pointercancel',()=>lookPointer=null);
addEventListener('keydown',e=>keys[e.code]=true);addEventListener('keyup',e=>keys[e.code]=false);

function update(dt){
  if(running){
    const kx=(keys.KeyD?1:0)-(keys.KeyA?1:0), ky=(keys.KeyW?1:0)-(keys.KeyS?1:0);
    const ix=THREE.MathUtils.clamp(moveX+kx,-1,1), iy=THREE.MathUtils.clamp(-moveY+ky,-1,1);
    forward.set(-Math.sin(yaw),0,-Math.cos(yaw));right.set(Math.cos(yaw),0,-Math.sin(yaw));
    direction.set(0,0,0).addScaledVector(right,ix).addScaledVector(forward,iy);
    if(direction.lengthSq()>1)direction.normalize();
    const speed=(keys.ShiftLeft?8:5.2);
    player.position.addScaledVector(direction,speed*dt);
    if(direction.lengthSq()>.001){player.rotation.y=Math.atan2(-direction.x,-direction.z);armL.rotation.x=Math.sin(performance.now()*.012)*.35;armR.rotation.x=-armL.rotation.x}
    velocityY-=18*dt;player.position.y+=velocityY*dt;
    if(player.position.y<=0){player.position.y=0;velocityY=0;onGround=true}
    player.position.x=THREE.MathUtils.clamp(player.position.x,-78,78);
    player.position.z=THREE.MathUtils.clamp(player.position.z,-78,78);
  }
  const targetY=player.position.y+(cameraMode?1.72:1.55);
  let desired;
  if(cameraMode===0){
    const dist=7.2,h=dist*Math.cos(pitch);
    desired=new THREE.Vector3(player.position.x+Math.sin(yaw)*h,targetY+2.3+dist*Math.sin(pitch),player.position.z+Math.cos(yaw)*h);
  }else{
    desired=new THREE.Vector3(player.position.x-Math.sin(yaw)*.08,targetY,player.position.z-Math.cos(yaw)*.08);
  }
  camera.position.lerp(desired,Math.min(1,dt*9));
  const lookAt=cameraMode===0?new THREE.Vector3(player.position.x,targetY+.1,player.position.z):new THREE.Vector3(player.position.x-Math.sin(yaw)*12,targetY-Math.sin(pitch)*12,player.position.z-Math.cos(yaw)*12);
  camera.lookAt(lookAt);
}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);update(dt);renderer.render(scene,camera)}
camera.position.set(0,5,9);camera.lookAt(0,1,0);animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))});
if('serviceWorker'in navigator&&location.protocol!=='file:'){addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn))}
