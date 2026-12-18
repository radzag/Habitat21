import {inspect} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'

// Error of a moving frame against a 48-frame stationary reference at the
// very same final camera pose. Hold exposure, animation and film grain fixed.
const width=+process.env.W||1152,height=Math.round(width*.625)
const {browser,page,errors}=await inspect({width,height})
try{
  const result=await page.evaluate(({width,height})=>{
    const {view:v,clock,p}=window.demo
    clock.freeze=true
    v.quality=1
    v.pixelBudget=width*height
    v.resize()
    v.uniforms.uGrain.value=0
    const read=()=>{
      const gl=v.renderer.getContext(),buffer=new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
      return buffer
    }
    function metrics(a,b){
      let sum=0,sq=0,large=0,high=0,edges=0,total=0
      for(let j=0;j<a.length;j+=4){
        const err=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))
        sum+=err
        sq+=err*err
        if(err>20)large++
        if(err>64)high++
        if(j>=4&&Math.abs(b[j-3]-b[j+1])>25){edges+=err;total++}
      }
      const n=a.length/4
      return {mean:sum/n,rms:Math.sqrt(sq/n),over20:large,over64:high,edge:edges/total}
    }
    const cases=[
      ['forest',.213,-7.55,.61,-.045,.002,.001],
      ['hall',.016,1.23,.004,-.055,.019,.00066],
      ['field',-.21,-.738,.42,-.071,.026,.0041],
      ['hatch',.712,-4.47,-1.565,-.053,.017,-.0048],
      ['laboratory',3.547,-4.698,-1.631,-.085,.025,.0023],
      ['bench',3.673,-4.13,-2.962,-.205,.008,.0018],
      ['scope',5.31,-4.163,-3.12,-.177,.002,-.006],
      ['glass',5.374,-4.222,-1.395,.015,.006,-.0012],
      ['fast',3.218,-4.519,-1.576,-.123,.042,.0237],
      ['slow',.391,-1.239,-.138,-.162,.0009,-.00042]
    ]
    const tests=[]
    for(const [name,x,z,yaw,pitch,d,angle] of cases){
      Object.assign(p,{x,y:1.425,z,yaw,pitch})
      v.lighting.update(8,p)
      v.history=0
      v.frame=803
      for(let i=0;i<48;i++)v.draw(p,11.44)
      const reference=read()
      for(const reuse of [false,true]){
        v.frame=1935;v.history=0
        for(let i=8;i>=0;i--){
          if(!reuse)v.history=0
          Object.assign(p,{x:x+Math.sin(yaw)*d*i,z:z+Math.cos(yaw)*d*i,yaw:yaw+angle*i})
          v.draw(p,11.44)
        }
        if(v.uniforms.uReproject.value!==reuse)throw Error('Missing motion state '+name)
        tests.push({name,reuse,...metrics(read(),reference)})
      }
    }
    // A hard cut should never drag the glass or the previous surface
    // history across to the opposite end of the habitat.
    p.x=3.63;p.z=-4.41;p.yaw=-1.52
    v.draw(p,11.44)
    if(v.uniforms.uReproject.value)throw Error('History crossed a camera cut')
    return tests
  },{width,height})
  const keys=['mean','rms','over20','over64','edge']
  const rows=[]
  for(let i=0;i<result.length;i+=2){
    const a=result[i],b=result[i+1]
    rows.push({name:a.name,...Object.fromEntries(keys.map(k=>[k,+((b[k]/Math.max(a[k],1e-7)-1)*100).toFixed(2)]))})
  }
  console.log('Change in error (%)')
  console.table(rows)
  console.log('Overall',keys.map(k=>{
    const sum=q=>result.filter(r=>r.reuse===q).reduce((a,r)=>a+r[k],0)
    return [k,+((sum(true)/sum(false)-1)*100).toFixed(2)]
  }))
  writeFileSync('.work/'+(process.env.OUTPUT||'motion')+'.json',JSON.stringify({width,height,result},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
