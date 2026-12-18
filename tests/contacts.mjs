// Geometric contact audit for the interior. Each construction primitive has a
// constant shader seed, even after batching. Check surfaces in their final world
// positions, without treating the empty middle of a ring as a supporting wall.
import {Box3,Vector3} from 'three'
import {STRIDE} from '../src/scene/forge.js'
const V=()=>new Vector3()
const a=[V(),V(),V()],b=[V(),V(),V()],u=[V(),V(),V()],v=[V(),V(),V()]
const n=V(),m=V(),axis=V()
function face(batch,i,points,edges,normal){
  for(let k=0;k<3;k++)points[k].fromArray(batch.vertices,STRIDE*batch.indices[i+k])
  for(let k=0;k<3;k++)edges[k].subVectors(points[(k+1)%3],points[k])
  normal.crossVectors(edges[0],edges[1])
}
function separate(dir,tol){
  const A=a[0].dot(dir),B=a[1].dot(dir),C=a[2].dot(dir)
  const D=b[0].dot(dir),E=b[1].dot(dir),F=b[2].dot(dir)
  const gap=Math.max(Math.min(A,B,C)-Math.max(D,E,F),Math.min(D,E,F)-Math.max(A,B,C))
  return gap>0&&gap*gap>tol*tol*dir.lengthSq()
}
function apart(tol){
  // Separating axes for two triangles, plus in-plane axes for coplanar faces.
  if(separate(n,tol)||separate(m,tol))return true
  for(const e of u){
    if(separate(axis.crossVectors(e,n),tol))return true
    for(const f of v)if(separate(axis.crossVectors(e,f),tol))return true
  }
  for(const f of v)if(separate(axis.crossVectors(f,m),tol))return true
  return false
}
function near(a,b,t){
  return a.min.x<=b.max.x+t&&a.max.x>=b.min.x-t
      &&a.min.y<=b.max.y+t&&a.max.y>=b.min.y-t
      &&a.min.z<=b.max.z+t&&a.max.z>=b.min.z-t
}
const vec=V(),size=V()
function split(node){
  const d=node.bounds.getSize(size)
  const k=d.x>d.y&&d.x>d.z?'x':d.y>d.z?'y':'z'
  const center=box=>box.min[k]+box.max[k]
  const items=node.items.sort((a,b)=>center(a.bounds)-center(b.bounds))
  const half=items.length>>1
  node.children=[items.slice(0,half),items.slice(half)].map(items=>{
    const bounds=new Box3()
    for(const item of items)bounds.union(item.bounds)
    return {bounds,items}
  })
}
function touch(x,y,A,B,tol){
  if(!near(x.bounds,y.bounds,tol))return false
  if(x.items.length>=y.items.length&&x.items.length>9){
    if(!x.children)split(x)
    return touch(x.children[0],y,A,B,tol)||touch(x.children[1],y,A,B,tol)
  }
  if(y.items.length>9){
    if(!y.children)split(y)
    return touch(x,y.children[0],A,B,tol)||touch(x,y.children[1],A,B,tol)
  }
  for(const p of x.items){
    if(!near(p.bounds,y.bounds,tol))continue
    for(const q of y.items){
      if(!near(p.bounds,q.bounds,tol))continue
      face(A,p.i,a,u,n);face(B,q.i,b,v,m)
      if(!apart(tol))return true
    }
  }
  return false
}
function facets(part){
  if(part.items)return
  const {batch,start,end}=part
  const items=part.items=[]
  for(let i=start;i<end;i+=3){
    const bounds=new Box3()
    for(let k=i;k<i+3;k++)bounds.expandByPoint(vec.fromArray(batch.vertices,batch.indices[k]*STRIDE))
    items.push({i,bounds})
  }
}
function primitives(g){
  const ids=new Map(Array.from({length:g.count},(_,i)=>[Math.fround(((i+1)*.381966)%1),i]))
  const parts=[]
  for(const batch of g.parts){
    if(batch.flags.colony)continue // deliberately free-swimming
    let current
    for(let j=0;j<batch.count;j+=3){
      const offset=STRIDE*batch.indices[j]
      const seed=batch.vertices[offset+13]
      if(current?.seed!==seed){
        current={batch,seed,id:ids.get(seed),bounds:new Box3(),start:j,end:j}
        parts.push(current)
      }
      for(let k=j;k<j+3;k++)current.bounds.expandByPoint(vec.fromArray(batch.vertices,STRIDE*batch.indices[k]))
      current.end+=3
    }
  }
  return parts
}
function root(x){
  while(x.parent){
    if(x.parent.parent)x.parent=x.parent.parent
    x=x.parent
  }
  return x
}
export function groups(g,tol=.00201){
  const parts=primitives(g).sort((a,b)=>a.bounds.min.z-b.bounds.min.z)
  for(let i=0;i<parts.length;i++){
    const a=parts[i]
    for(let j=i+1;j<parts.length;j++){
      const b=parts[j]
      if(b.bounds.min.z>a.bounds.max.z+tol)break
      if(!near(a.bounds,b.bounds,tol))continue
      let x=root(a),y=root(b)
      if(x===y)continue
      facets(a);facets(b)
      if(touch(a,b,a.batch,b.batch,tol)){
        if((x.size??1)<(y.size??1))[x,y]=[y,x]
        y.parent=x
        x.size=(x.size??1)+(y.size??1)
      }
    }
  }
  const sets=new Map()
  for(const part of parts){
    const key=root(part)
    if(!sets.has(key))sets.set(key,{bounds:new Box3(),items:[]})
    const group=sets.get(key)
    group.items.push(part)
    group.bounds.union(part.bounds)
  }
  return Array.from(sets.values()).sort((a,b)=>b.items.length-a.items.length)
}
