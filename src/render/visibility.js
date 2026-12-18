import {Box3,Vector3,Frustum,Matrix4} from 'three'
import {ROOMS,PORTS,CENTER,CEIL,roomAt} from '../scene/plan.js'
import {UPPER,STAIRS,stairLeft,stairRight} from '../scene/upper-plan.js'

// A straight viewing ray can only reach another module through a hatch.
// Test conservative boxes containing the complete hatch, including its
// collars. A straddling batch is retained if either module is reachable.
// The virtual cameras for the two planar mirrors use their own frusta.
const bridge=ROOMS.find(r=>r.key==='bridge')
const wings=ROOMS.filter(r=>r.sideways)
const rooms=ROOMS.map(r=>new Box3(
  new Vector3(r.x0-.45,-.58,r.z0-.45),
  new Vector3(r.x1+.45,UPPER.y+CEIL+.58,r.z1+.45)))
const gates=PORTS.map(({a,b,x,z,sideways})=>{
  const half=sideways?new Vector3(.38,1.4+UPPER.y/2,1.4):new Vector3(1.4,1.4+UPPER.y/2,.38)
  const center=new Vector3(x,CENTER+UPPER.y/2,z)
  return {a:a.index,b:b.index,box:new Box3(center.clone().sub(half),center.add(half))}
})

// The stairwell is the only opening between decks. Include the throat
// through the slab and the full thickness of both handrails.
const opening=new Box3(
  new Vector3(stairLeft-.13,CEIL-.19,STAIRS.z0-.13),
  new Vector3(stairRight+.13,UPPER.y+.19,STAIRS.z1+.13))
// The continuous lower ceiling is the occluder. Upstairs furniture feet
// extend into the floor slab, so testing against the upper *floor* would
// keep almost the entire combined batch alive.
const occluder=CEIL+.015
function lowerRange(g){
  // The stair mesh and its upstairs furnishings share a buffer. Trim only
  // a trailing run of triangles entirely above the floor, without copying.
  const positions=g.getAttribute('position'),index=g.getIndex()
  if(!index)return Infinity
  for(let i=index.count-1;i>=0;i--){
    if(positions.getY(index.getX(i))<occluder)return 3*(1+Math.floor(i/3))
  }
  return 0
}

export class Visibility {
  constructor(chunks,windows){
    this.frustum=new Frustum()
    this.primary=new Frustum()
    this.projection=new Matrix4()
    this.seen=new Uint8Array(ROOMS.length)
    this.hidden=[]
    this.trimmed=[]
    this.items=chunks.map(mesh=>{
      const g=mesh.geometry
      if(!g.boundingBox)g.computeBoundingBox()
      const box=g.boundingBox.clone().expandByScalar(g.userData.colony?.246:.012)
      const membership=[]
      for(let i=0;i<rooms.length;i++)if(rooms[i].intersectsBox(box))membership.push(i)
      const trim=box.min.y<occluder&&box.max.y>UPPER.y+.3?lowerRange(g):Infinity
      return {box,mesh,membership,trim,window:windows.includes(mesh)}
    })
  }
  select(camera,primary=null,worktop=false){
    const {frustum,seen,projection}=this
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const {x,z}=camera.position
    // A mirror ray can reach the floor of a different room before its
    // reflected segment begins. Doors along *either* part of the path
    // must qualify, even when the virtual camera would pass below them.
    if(primary)this.primary.setFromProjectionMatrix(projection.multiplyMatrices(primary.projectionMatrix,primary.matrixWorldInverse))
    // At a grazing worktop angle the oblique near plane can remove a
    // gate entirely. Its virtual eye can be inside a cabinet. Keep the
    // conservative frustum test for this small reflection region.
    const here=worktop?-1:roomAt(x,z)
    seen.fill(here<0?1:0)
    if(here>=0){
      seen[here]=1
      let more=true
      while(more){
        more=false
        for(const {a,b,box} of gates){
          if(seen[a]!==seen[b]&&(frustum.intersectsBox(box)||primary&&this.primary.intersectsBox(box))){
            seen[a]=seen[b]=1
            more=true
          }
        }
      }
    }
    return seen
  }
  render(view,camera){
    const {frustum,hidden}=this
    const mirror=view.uniforms.uReflecting.value
    const seen=this.select(camera,mirror?view.camera:null,mirror&&view.renderer.getRenderTarget()===view.bench)
    const y=view.camera.position.y
    const through=frustum.intersectsBox(opening)||(mirror&&this.primary.intersectsBox(opening))
    const lower=!through&&y<CEIL-.19
    const upper=!through&&y>UPPER.y+.19
    // Along the L-shaped exterior the observation deck and the side
    // modules face each other through the upper glazing, bypassing hatches.
    if(!lower){
      const fromBridge=seen[bridge.index]
      for(const room of wings){
        if(seen[room.index])seen[bridge.index]=1
        if(fromBridge)seen[room.index]=1
      }
    }
    let outside=false
    for(const {mesh,box,membership,window,trim} of this.items){
      if(!mesh.visible)continue
      let possible=membership.length===0
      for(const i of membership)possible||=!!seen[i]
      if((lower&&box.min.y>occluder)||(upper&&box.max.y<CEIL-.03))possible=false
      if(possible&&frustum.intersectsBox(box)){
        if(lower&&trim<mesh.geometry.drawRange.count){
          this.trimmed.push(mesh.geometry,mesh.geometry.drawRange.count)
          mesh.geometry.drawRange.count=trim
        }
        if(window)outside=true
      }else{
        mesh.visible=false
        hidden.push(mesh)
      }
    }
    if(!outside){
      // A low-angle reflection can sample the canopy through the narrow
      // seams around the floor, beyond the projected window bounds.
      for(const o of [view.weather,view.forest.root])if(o.visible&&!(mirror&&o===view.forest.root)){
        o.visible=false
        hidden.push(o)
      }
    }
    try{view.renderer.render(view.scene,camera)}
    finally{
      for(const mesh of hidden)mesh.visible=true
      hidden.length=0
      for(let i=0;i<this.trimmed.length;i+=2)this.trimmed[i].drawRange.count=this.trimmed[i+1]
      this.trimmed.length=0
    }
  }
}

