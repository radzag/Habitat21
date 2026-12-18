import {Box3,Vector3,Frustum,Matrix4} from 'three'
import {ROOMS,PORTS,CENTER,CEIL,roomAt} from '../scene/plan.js'
import {UPPER} from '../scene/upper-plan.js'

// A straight viewing ray can only reach another module through a hatch.
// Test conservative boxes containing the complete hatch, including its
// collars. A straddling batch is retained if either module is reachable.
// The virtual cameras for the two planar mirrors use their own frusta.
const rooms=ROOMS.map(r=>new Box3(
  new Vector3(r.x0-.45,-.58,r.z0-.45),
  new Vector3(r.x1+.45,UPPER.y+CEIL+.58,r.z1+.45)))
const gates=PORTS.map(({a,b,x,z,sideways})=>{
  const half=sideways?new Vector3(.38,1.4+UPPER.y/2,1.4):new Vector3(1.4,1.4+UPPER.y/2,.38)
  const center=new Vector3(x,CENTER+UPPER.y/2,z)
  return {a:a.index,b:b.index,box:new Box3(center.clone().sub(half),center.add(half))}
})

export class Visibility {
  constructor(chunks,windows){
    this.frustum=new Frustum()
    this.primary=new Frustum()
    this.projection=new Matrix4()
    this.seen=new Uint8Array(ROOMS.length)
    this.hidden=[]
    this.items=chunks.map(mesh=>{
      const g=mesh.geometry
      if(!g.boundingBox)g.computeBoundingBox()
      const box=g.boundingBox.clone().expandByScalar(g.userData.colony?.246:.012)
      const membership=[]
      for(let i=0;i<rooms.length;i++)if(rooms[i].intersectsBox(box))membership.push(i)
      return {box,mesh,membership,window:windows.includes(mesh)}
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
    let outside=false
    for(const {mesh,box,membership,window} of this.items){
      if(!mesh.visible)continue
      let possible=membership.length===0
      for(const i of membership)possible||=!!seen[i]
      if(possible&&frustum.intersectsBox(box)){
        if(window)outside=true
      }else{
        mesh.visible=false
        hidden.push(mesh)
      }
    }
    if(!outside){
      for(const o of [view.weather,view.forest.root])if(o.visible){
        o.visible=false
        hidden.push(o)
      }
    }
    try{view.renderer.render(view.scene,camera)}
    finally{
      for(const mesh of hidden)mesh.visible=true
      hidden.length=0
    }
  }
}

