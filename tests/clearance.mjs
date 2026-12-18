import {Box3,Triangle,Vector3} from 'three'
import {BOUNDS,roomAt,START} from '../src/scene/plan.js'
import {STAIRS,UPPER,inStairLane,upperObstacles,stairBack} from '../src/scene/upper-plan.js'
import {STRIDE} from '../src/scene/forge.js'
import {deckHeight,CROUCH,WALK_RADIUS,walkable} from '../src/walk.js'

// Cover the reachable floor by a regular grid. Expand each column by half
// a cell to also cover samples that are not at its centre. Include the
// complete sweep of the camera from crouching to standing plus head bob.
export function clearance(g,spacing=.04,eyeRadius=.07,bodyRadius=WALK_RADIUS,upper=false){
  const obstacles=upper?upperObstacles:[...g.obstacles,stairBack]
  const eye=START.y+(upper?UPPER.y:0)
  const {x0,z0,x1,z1}=BOUNDS
  const w=Math.ceil((x1-x0)/spacing),h=Math.ceil((z1-z0)/spacing)
  const columns=new Array(w*h)
  const pad=spacing/2,extent=pad+eyeRadius
  let checked=0
  for(let i=0;i<w;i++)for(let j=0;j<h;j++){
    const x=x0+(i+.5)*spacing,z=z0+(j+.5)*spacing
    if(roomAt(x,z)<0)continue
    // The stair lane uses a separate sloping eye trajectory.
    if(inStairLane(x)&&z>=STAIRS.z0&&z<STAIRS.z1)continue
    if(!walkable(x,z,obstacles,bodyRadius-pad*Math.SQRT2))continue
    const base=eye+deckHeight(x,z)
    const vpad=.015+eyeRadius+spacing*.5
    columns[i+j*w]=new Box3(new Vector3(x-extent,base-CROUCH-vpad,z-extent),new Vector3(x+extent,base+vpad,z+extent))
    checked++
  }
  const triangle=new Triangle(),bounds=new Box3()
  const failures=new Map()
  for(const batch of g.parts){
    const v=batch.vertices,ids=batch.indices
    for(let i=0;i<ids.length;i+=3){
      triangle.a.fromArray(v,ids[i]*STRIDE)
      triangle.b.fromArray(v,ids[i+1]*STRIDE)
      triangle.c.fromArray(v,ids[i+2]*STRIDE)
      bounds.makeEmpty().expandByPoint(triangle.a).expandByPoint(triangle.b).expandByPoint(triangle.c)
      const {min,max}=bounds
      if(max.y<eye-CROUCH-.04-eyeRadius||min.y>eye+.27+eyeRadius)continue
      const ax=Math.max(Math.floor((min.x-x0-eyeRadius)/spacing),0)
      const az=Math.max(Math.floor((min.z-z0-eyeRadius)/spacing),0)
      const bx=Math.min(Math.floor((max.x-x0+eyeRadius)/spacing),w-1)
      const bz=Math.min(Math.floor((max.z-z0+eyeRadius)/spacing),h-1)
      for(let y=az;y<=bz;y++)for(let x=ax;x<=bx;x++){
        const key=x+w*y,box=columns[key]
        if(!box||!box.intersectsBox(bounds)||!box.intersectsTriangle(triangle))continue
        const point=box.getCenter(new Vector3())
        const hit={batch:batch.name,x:+point.x.toFixed(3),z:+point.z.toFixed(3),y:+min.y.toFixed(3)}
        failures.set(key,hit)
        columns[key]=null
      }
    }
  }
  return {checked,hits:Array.from(failures.values())}
}
