import {Vector3,Vector4} from 'three'
import {ROOMS} from '../scene/plan.js'

// The floor and polished worktops occupy only part of the view. Clip their
// rectangles in homogeneous coordinates. Include room to sample the final
// (roughest) mip level and for the normal-map offsets in the reflection.
const decks=ROOMS.map(r=>[
  new Vector3(r.x0-.14,0,r.z0-.14),new Vector3(r.x1+.14,0,r.z0-.14),
  new Vector3(r.x1+.14,0,r.z1+.14),new Vector3(r.x0-.14,0,r.z1+.14)
])
const planes=[[0,1],[0,-1],[1,1],[1,-1]]
const scratch=()=>Array.from({length:12},()=>new Vector4())
const guard=(x,low,limit)=>Math.max(0,Math.min(limit,low?Math.floor(x):Math.ceil(x)))
export class ReflectionBounds {
  constructor(counters){
    this.counters=counters
    this.src=scratch()
    this.dst=scratch()
  }
  scissor(target,projection,bench){
    let x0=1,y0=1,x1=0,y1=0
    const rectangles=bench?this.counters:decks
    for(const rect of rectangles){
      let a=this.src,b=this.dst,n=4
      for(let i=0;i<4;i++)a[i].copy(rect[i]).applyMatrix4(projection)
      for(const [axis,sign] of planes){
        if(!n)break
        let j=0,p=a[n-1],prev=p.w+sign*p.getComponent(axis)
        for(let i=0;i<n;i++){
          const q=a[i],d=q.w+sign*q.getComponent(axis)
          if((d>=0)!==(prev>=0))b[j++].lerpVectors(p,q,prev/(prev-d))
          if(d>=0)b[j++].copy(q)
          p=q;prev=d
        }
        n=j
        const tmp=a;a=b;b=tmp
      }
      for(let i=0;i<n;i++){
        const p=a[i]
        if(p.w<.00001)continue
        const x=.5+.5*p.x/p.w,y=.5+.5*p.y/p.w
        x0=Math.min(x,x0);x1=Math.max(x,x1)
        y0=Math.min(y,y0);y1=Math.max(y,y1)
      }
    }
    if(x1<x0||y1<y0)return false
    const {width:w,height:h}=target
    const blur=bench?54:201
    const dx=(bench?.034:.072)*w+blur,dy=(bench?.035:.108)*h+blur
    const left=guard(x0*w-dx,true,w),bottom=guard(y0*h-dy,true,h)
    const right=guard(x1*w+dx,false,w),top=guard(y1*h+dy,false,h)
    target.scissor.set(left,bottom,right-left,top-bottom)
    target.scissorTest=left!==0||bottom!==0||right!==w||top!==h
    return true
  }
}

