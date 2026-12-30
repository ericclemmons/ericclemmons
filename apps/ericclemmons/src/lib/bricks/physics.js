// Bodies and scenery as JS objects over the flat memory that physics/brick.blood steps.
// Word offsets of `Sim` in brick.blood: change them together (loadPhysics checks the total size).
import wasmUrl from './bricks.wasm?url'
const BO=8,BW=36,SO=64808,SW=20,FO=124808,FW=20,END=831744
export async function loadPhysics() {
  const { instance } = await WebAssembly.instantiateStreaming(fetch(wasmUrl), {}), e = instance.exports
  e.__wasm_call_ctors?.()
  const size = e.bk_size() >>> 0
  if (size !== END * 4) throw new Error('Brick physics layout changed: ' + size)
  const ptr = e.blood_alloc(size, 16) >>> 0
  const f = new Float32Array(e.memory.buffer, ptr, END), u = new Uint32Array(e.memory.buffer, ptr, END)
  f.fill(0)
  u[0]=1;u[1]=0;u[5]=5;f[BO+6]=1
  const freeB=[],free3=[],free1=[],freeF=[];let next3=1800
  class Vec3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}}
  class View{constructor(o){this.o=o}
    get x(){return f[this.o]}set x(v){f[this.o]=v}get y(){return f[this.o+1]}set y(v){f[this.o+1]=v}get z(){return f[this.o+2]}set z(v){f[this.o+2]=v}
    set(x,y,z){const o=this.o;f[o]=x;f[o+1]=y;f[o+2]=z}
    lengthSquared(){const o=this.o;return f[o]*f[o]+f[o+1]*f[o+1]+f[o+2]*f[o+2]}
    scale(s,t){t.set(this.x*s,this.y*s,this.z*s)}}
  class QView extends View{get w(){return f[this.o+3]}set w(v){f[this.o+3]=v}set(x,y,z,w){super.set(x,y,z);f[this.o+3]=w}}
  class Quat{constructor(){this.x=this.y=this.z=0;this.w=1}setFromAxisAngle(a,t){const s=Math.sin(t/2);this.x=a.x*s;this.y=a.y*s;this.z=a.z*s;this.w=Math.cos(t/2)}}
  const axes=q=>{const{x,y,z,w}=q;return[[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]]}
  class Box{constructor(h){this.h=h}}
  class Plane{}
  class ConvexPolyhedron{constructor(o){const p=o.vertices.slice(0,o.vertices.length/2),a=p.at(-2),b=p.at(-1),l=Math.hypot(b.x-a.x,b.y-a.y);this.ca=(b.x-a.x)/l;this.sa=(b.y-a.y)/l
    const X=p.map(v=>v.x*this.ca+v.y*this.sa),Y=p.map(v=>v.y*this.ca-v.x*this.sa);this.h=new Vec3((Math.max(...X)-Math.min(...X))*.46,(Math.max(...Y)-Math.min(...Y))*.46,Math.abs(o.vertices[0].z))}}
  let ids=0
  class Body{
    static DYNAMIC=1;static STATIC=2;static SLEEPING=2
    constructor(o){this.id=ids++;this.mass=o.mass;this.world=null;this.group=o.collisionFilterGroup;this.fixed=!o.mass;this.shape=o.shape
      if(this.fixed){this.position=o.position;this.quaternion=new Quat();return}
      const s=this.slot=freeB.pop()??u[0]++,b=this.b=BO+s*BW;f.fill(0,b,b+BW)
      this.position=new View(b);this.quaternion=new QView(b+3);this.velocity=new View(b+7);this.angularVelocity=new View(b+10)
      this.position.set(o.position.x,o.position.y,o.position.z);f[b+6]=1;f[b+34]=o.linearDamping;f[b+35]=o.angularDamping;u[b+18]=this.group
      this.state=1;this.parts=0;this.first=0;if(this.shape)this.put(this.shape,new Vec3(),s,1)}
    put(sh,o,at,n){const k=SO+(at+this.parts)*SW,b=this.b;f[k]=o.x;f[k+1]=o.y;f[k+2]=o.z;f[k+3]=sh.ca??1;f[k+4]=sh.sa??0;f[k+5]=sh.h.x;f[k+6]=sh.h.y;f[k+7]=sh.h.z
      this.first=at;u[b+19]=at;u[b+20]=++this.parts;this.ext??=[0,0,0];const c=Math.abs(sh.ca??1),s=Math.abs(sh.sa??0);this.ext[0]=Math.max(this.ext[0],Math.abs(o.x)+c*sh.h.x+s*sh.h.y);this.ext[1]=Math.max(this.ext[1],Math.abs(o.y)+s*sh.h.x+c*sh.h.y);this.ext[2]=sh.h.z;this.updateMassProperties()}
    addShape(sh,o){if(!this.parts)this.three=free3.pop()??(next3+=3)-3;this.put(sh,o,this.three)}
    updateMassProperties(){if(!this.mass)return;const b=this.b,m=this.mass,[x,y,z]=this.ext.map(v=>v*v);f[b+13]=1/m;f[b+14]=3/(m*(y+z));f[b+15]=3/(m*(x+z));f[b+16]=3/(m*(x+y))}
    dispose(){this.world?.removeBody(this);if(this.three)free3.push(this.three);freeB.push(this.slot)}
    get sleepState(){const s=this.world?u[this.b+17]:this.state;return s>1?2:0}
    sleep(){this.state=3;if(this.world)u[this.b+17]=3}
    wakeUp(){this.state=1;f[this.b+21]=0;if(this.world)u[this.b+17]=1}
  }
  class World{
    constructor(o){this.gravity=o.gravity;f[4]=o.gravity.y;this.solver={set iterations(n){u[5]=n}};this.live=new Set();this.planes=new Set();this.acc=0}
    addBody(b){b.world=this;if(!b.fixed){u[b.b+17]=b.state;this.live.add(b);return}
      const s=b.f=freeF.pop()??u[1]++,o=FO+s*FW,p=b.position;u[o+16]=b.group;u[o+17]=1;u[o+18]=b.sectionFloor?1:0
      if(b.shape instanceof Plane||b.sectionFloor){u[o+15]=1;const n=b.sectionFloor?[0,-1,0]:axes(b.quaternion)[2];f.set([p.x,p.y-(b.sectionFloor?12:0),p.z,...n],o);this.planes.add(b)}
      else{u[o+15]=0;const a=axes(b.quaternion),h=b.shape.h;f.set([p.x,p.y,p.z,...a[0],...a[1],...a[2],h.x,h.y,h.z],o);f[o+19]=Math.abs(a[0][1])*h.x+Math.abs(a[1][1])*h.y+Math.abs(a[2][1])*h.z}}
    removeBody(b){if(b.world!==this)return;b.world=null;if(!b.fixed){b.state=u[b.b+17];u[b.b+17]=0;this.live.delete(b);return}
      u[FO+b.f*FW+17]=0;freeF.push(b.f);this.planes.delete(b)}
    supports(b){return u[b.b+24]===1}
    step(fixed,dt,max){for(const b of this.planes)if(b.sectionCeiling)f[FO+b.f*FW+1]=b.position.y
      this.acc+=dt;let n=0;while(this.acc>=fixed&&n<max){e.bk_step(ptr,1,fixed);this.acc-=fixed;n++
        for(const b of this.live){const hit=f[b.b+23];if(hit>0)b.onFloorHit?.(hit)}}
      this.acc%=fixed}
  }
  return {World,Body,Vec3,Box,Plane,ConvexPolyhedron}
}
