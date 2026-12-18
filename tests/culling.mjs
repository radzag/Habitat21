import {upperRooms,STAIRS,UPPER} from '../src/scene/upper-plan.js'
import {inspect} from './browser.mjs'
import {VIEWS,START,HALL_VIEW,ROOMS,PORTS} from '../src/scene/plan.js'
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'

// Compare an unrestricted draw with visibility and reflective bounds enabled.
// Include view directions close to door edges, the floor and the ceiling.
const width=+process.env.W||1152,height=Math.round(width*.625)
const poses=[START,HALL_VIEW,...VIEWS]
for(const {x,z,yaw} of PORTS){
  for(const d of [-1.34,-.29,.17,1.34])for(const turn of [-1.12,-.36,0,.51,1.23]){
    poses.push({x:x+d*Math.sin(yaw),y:1.425,z:z+d*Math.cos(yaw),yaw:yaw+turn,pitch:turn*.4-.05})
  }
}
for(const {view} of ROOMS){
  for(let i=0;i<16;i++){
    poses.push({...view,yaw:i*Math.PI/8,pitch:Math.sin(i*1.46)*1.1})
  }
}
for(let i=0;i<18;i++){
  const t=i/17
  poses.push({x:3.231+2.55*t,y:1.082+t*.609,z:-4.063,yaw:-2.6-t,pitch:-.42+t*.54})
}
for(const {view} of upperRooms){
  for(let i=0;i<12;i++)poses.push({...view,yaw:i*Math.PI/6,pitch:Math.sin(i*1.14)*1.17})
}
for(let i=0;i<=STAIRS.steps;i++){
  const t=i/STAIRS.steps
  for(const yaw of [0,Math.PI])poses.push({x:0,y:1.425+UPPER.y*t,
    z:STAIRS.z0+t*(STAIRS.z1-STAIRS.z0),yaw,pitch:yaw?.35:-.63})
}
const {browser,page,errors}=await inspect({width,height})
try{
  const result=await page.evaluate(({list,part,selected})=>{
    const {view:v,clock,p}=window.demo
    clock.freeze=true
    v.quality=2
    v.resize()
    v.uniforms.uGrain.value=0
    const render=v.visibility.render,scissor=v.reflectionBounds.scissor
    const gl=v.renderer.getContext(),n=gl.drawingBufferWidth*gl.drawingBufferHeight
    const a=new Uint8Array(4*n),b=new Uint8Array(a.length)
    const raw=(view,c)=>view.renderer.render(view.scene,c)
    if(part==='keep-weather')for(const item of v.visibility.items)item.window=true
    if(part==='all-rooms')for(const item of v.visibility.items)item.membership=[]
    function filtered(view,c){
      const current=c===view.camera?'primary':c.position.y<0?'deck':'table'
      if(['primary','table','deck'].includes(part)&&current!==part)raw(view,c)
      else render.call(view.visibility,view,c)
    }
    const full=t=>{t.scissorTest=false;return true}
    let pass=0,max=0,worst=0
    const failures=[]
    const draw=(before,data)=>{
      v.visibility.render=before||part==='bounds'?raw:filtered
      v.reflectionBounds.scissor=before||part==='visibility'?full:scissor
      v.frame=157
      v.history=0
      v.draw(p,11.4)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
    }
    for(const [id,pose] of list.entries()){
      if(selected&&!selected.includes(id))continue
      Object.assign(p,pose)
      v.lighting.update(3,p)
      draw(true,a)
      draw(false,b)
      let different=0,peak=0,total=0,location
      for(let j=0;j<a.length;j+=4){
        const e=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))
        if(e>4)different++
        if(e>peak){peak=e;location=[j/4%gl.drawingBufferWidth,gl.drawingBufferHeight-1-Math.floor(j/4/gl.drawingBufferWidth)]}
        total+=e
      }
      max=Math.max(max,peak)
      worst=Math.max(worst,total/n)
      if(different>n*.000035||total/n>.003)failures.push({id,pose,different,peak,location,error:total/n})
      else pass++
    }
    return {pass,max,worst,failures,error:gl.getError()}
  },{list:poses,part:process.env.PART,selected:process.env.ONLY?.split(',').map(Number)})
  writeFileSync('.work/visibility.json',JSON.stringify(result,null,2))
  const {pass,max,worst,failures,error}=result
  console.log({pass,max,worst,failed:failures.length,error})
  console.log('Examples',failures.slice(0,3))
  assert.equal(error,0)
  assert.equal(failures.length,0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
