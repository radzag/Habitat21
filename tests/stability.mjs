import assert from 'node:assert/strict'
import {inspect} from './browser.mjs'
import {UPPER} from '../src/scene/upper-plan.js'

// Read actual RGBA16F targets: some drivers hide NaNs on the last conversion
// to 8-bit, although the damaged region is still growing in temporal history.
const {browser,page,errors}=await inspect({width:720,height:450})
try{
  const result=await page.evaluate(({n,up})=>{
    const {view:v,clock,p}=window.demo
    clock.freeze=true
    v.quality=1
    v.resize()
    v.uniforms.uGrain.value=0
    const gl=v.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
    const rgb=new Uint8Array(w*h*4),half=new Uint16Array(w*h*4)
    const previous=()=>v.temporal[1-v.writeIndex]
    function invalid(target){
      v.renderer.readRenderTargetPixels(target,0,0,target.width,target.height,half)
      for(let i=0;i<target.width*target.height*4;i++)if((half[i]&0x7c00)===0x7c00)return true
      return false
    }
    let frames=0
    function draw(){
      if(!(v.uniforms.uExposure.value>0&&Number.isFinite(v.uniforms.uExposure.value)))throw Error('Invalid exposure')
      v.draw(p,3+frames++/60)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
      // The film toe lifts even unlit surfaces above zero without grain.
      for(let i=0;i<rgb.length;i+=4)if(!(rgb[i]|rgb[i+1]|rgb[i+2]))throw Error('Black pixel at frame '+frames)
      if(invalid(v.shafts)||invalid(previous()))throw Error('Non-finite light at frame '+frames+' '+JSON.stringify(p))
    }
    const poses=[[.16,-7.35],[.16,-1.03],[3.6,-4.47],[5.3,-4.2],[0,.8],[.28,-8.4,1.12],
      [.8,4.52,up],[0,-8.03,up],[5.37,-4.47,up],[11.3,-4.63],[.02,2.95,3.21]]
    for(const [x,z,y=1.425] of poses)for(let i=0;i<n;i++){
      const k=i/n*Math.PI*2
      Object.assign(p,{x:x+.15*Math.cos(k),z:z+.205*Math.sin(k),y,yaw:k,pitch:i%16===0?0:Math.sin(2*k)*.97})
      draw()
    }
    // Exercise the real movement integrator while rotating the view, including
    // both ends of the flight and both changes of the reflection probes.
    const {walk}=window.demo.controls
    walk.reset({x:0,y:1.425,z:1.22,yaw:Math.PI,pitch:0})
    for(const key of ['KeyW','KeyS']){
      walk.keys.add(key)
      for(let i=0;i<70;i++){
        walk.look(6*Math.cos(i*.37),22*Math.sin(i*.27))
        walk.update(1/30)
        draw()
      }
      walk.clear()
      if(walk.upper!==(key==='KeyW')||walk.stair)throw Error('Did not reach landing')
    }
    // Damage both types of history, with and without camera motion.
    const poison=new v.down.constructor({
      vertexShader:v.down.vertexShader,depthTest:false,depthWrite:false
    })
    poison.fragmentShader='void main(){gl_FragColor=vec4(uintBitsToFloat(0x7fc00000u),uintBitsToFloat(0x7f800000u),0.,1.);}'
    for(const moving of [false,true]){
      v.pass(poison,previous())
      if(!invalid(previous()))throw Error('Fixture did not write NaN or Infinity')
      if(moving)p.yaw+=.012
      draw()
      if(v.uniforms.uReproject.value!==moving)throw Error('Unexpected history path')
      draw()
    }
    poison.dispose()
    return {frames,gl:gl.getError()}
  },{n:Number(process.env.N||72),up:UPPER.y+1.425})
  assert.equal(result.gl,0)
  assert.deepEqual(errors,[])
  console.log(result.frames,'frames, finite scattering and history, recovery after injected NaN/Infinity OK')
}finally{await browser.close()}
