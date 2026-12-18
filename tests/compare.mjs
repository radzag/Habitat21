// Matched offline A/B measurement. Measure time for a batch through the
// last pixel readback, not animation callbacks capped by display refresh.
// Use two file URLs so both versions may have different shaders and atlases.
import {launch} from './browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync,statSync} from 'node:fs'
import {strict as assert} from 'node:assert'

const before=process.argv[2]
if(!before)throw Error('node tests/compare.mjs previous-build.html [candidate-build.html]')
const files=[before,process.argv[3]||'index.html']
const destination='.work/'+(process.env.OUTPUT||'comparison')
mkdirSync(destination,{recursive:true})
const width=+process.env.W||1600,height=+process.env.H||Math.round(width*.625)
const blocks=+process.env.BLOCKS||6,batch=+process.env.BATCH||12
const rounds=+process.env.ROUNDS||2
const runImages=!!process.env.IMAGES
const measure=!process.env.IMAGES||!!process.env.MEASURE
const shots={
  laboratory:[3.535,1.425,-4.7,-1.635,-.09],
  glass:[3.838,1.281,-3.873,-3.218,-.284],
  lagoon:[5.457,1.283,-4.986,-.187,-.196],
  sample:[5.234,1.399,-4.291,-1.474,-.038],
  microscope:[5.498,1.357,-4.046,-3.275,-.182],
  airlock:[.704,1.43,-4.47,-Math.PI/2,-.048],
  observation:[4.727,1.422,-4.926,-1.735,-.065,true],
  arch:[5.629,1.335,-5.111,-.918,-.117,true],
  corridor:[.016,1.395,1.26,0,-.045],
  window:[.163,1.425,-7.352,.567,-.036],
  cockpit:[.05,1.49,-7.266,.214,-.036],
  field:[-.21,1.425,-.836,.213,-.148],
  panel:[-.214,1.369,-2.671,-1.995,-.131],
  floor:[-.475,1.009,-1.483,-.016,-.26],
  cabin:[.136,1.425,1.234,3.187,-.083],
}
const scenarios=['forest','hall','port','lab','bench','orbit']
const browser=await launch()
const stats={browser:browser.version(),width,height,batch,blocks,rounds,runs:[]}
const median=a=>{const b=[...a].sort((a,b)=>a-b);return .5*(b[b.length>>1]+b[(b.length-1)>>1])}
const percentile=(a,p)=>[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*p)]
const rnd=x=>Math.round(x*100)/100
try{
  const pages=[]
  const errors=[]
  for(const id of [0,1]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    pages.push(page)
    await page.route(/https?:.*/,route=>route.abort())
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error'||/WebGL: INVALID|Shader Error/.test(e.text()))errors.push(e.text())})
    const tag=id?'new':'base'
    const entry=files[id],start=Date.now()
    await page.goto(pathToFileURL(resolve(entry)).href+'?inspect')
    await page.waitForFunction(()=>window.demo,null,{timeout:35000})
    const meta=await page.evaluate(({width,height,noCull})=>{
      const {view:v,clock}=window.demo
      clock.freeze=true
      if(noCull){
        v.visibility.render=(v,camera)=>v.renderer.render(v.scene,camera)
        if(v.reflectionBounds)v.reflectionBounds.scissor=t=>{t.scissorTest=false;return true}
      }
      v.quality=1
      v.pixelBudget=width*height
      v.resize()
      const gl=v.renderer.getContext()
      const debug=gl.getExtension('WEBGL_debug_renderer_info')
      const a=v.uniforms.uMaps.value.image
      return {gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
        size:[gl.drawingBufferWidth,gl.drawingBufferHeight],samples:v.hdr.samples,
        atlasBytes:a.data.byteLength,steps:v.uniforms.uSteps.value}
    },{width,height,noCull:!id&&!!process.env.RAW})
    const run={tag,load:Date.now()-start,bytes:statSync(entry).size,...meta,ms:{}}
    console.log(tag,run.load+' ms',meta.size.join('x'),meta.gpu)
    assert.deepEqual(run.size,[width,height])
    if(runImages){
      for(const [name,pose] of Object.entries(shots)){
        if(process.env.SHOTS&&!process.env.SHOTS.split(',').includes(name))continue
        const url=await page.evaluate(({pose,time,frames})=>{
          const {view:v,move,p}=window.demo
          move(...pose.slice(0,5))
          v.lighting.observe(!!pose[5],true)
          v.lighting.update(10,p)
          v.lighting.update(.25,p)
          v.uniforms.uGrain.value=.32
          v.frame=1112
          v.history=0
          v.draw(p,time)
          v.capture()
          v.frame=1112
          v.history=0
          for(let i=0;i<frames;i++)v.draw(p,time)
          return v.renderer.domElement.toDataURL('image/png').split(',')[1]
        },{pose,time:Number(process.env.TIME||11.4),frames:+process.env.STILL||24})
        writeFileSync(`${destination}/${name}-${tag}.png`,Buffer.from(url,'base64'))
      }
      console.log(tag,'stills saved')
    }
    if(errors.length)throw Error(errors.join('\n').slice(0,1500))
    stats.runs.push(run)
  }
  if(measure){
    assert.equal(stats.runs[0].steps,stats.runs[1].steps)
    assert.equal(stats.runs[0].samples,stats.runs[1].samples)
    // Keep both builds resident. Alternate A/B and B/A for adjacent
    // batches to cancel drift in GPU clocks and other local activity.
    for(let round=0;round<rounds;round++)for(const kind of scenarios){
      for(let j=-1;j<blocks;j++)for(const id of (j+round)%2?[1,0]:[0,1]){
        const page=pages[id],run=stats.runs[id]
        const result=await page.evaluate(({kind,batch,blocks,j})=>{
          const {view:v,p}=window.demo
          const gl=v.renderer.getContext(),pixel=new Uint8Array(4)
          const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          if(j<0){
            v.history=0;v.frame=2000
            v.lighting.observe(false,true)
            v.lighting.update(2,p)
            v.lighting.update(.42,p)
          }
          function draw(i) {
            const t=i/(batch*blocks)
            let pose
            switch(kind){
              case 'forest':pose=[.163,1.425,-7.352,.567,-.036];break
              case 'lab':pose=[3.535,1.425,-4.7,-1.635,-.09];break
              case 'hall':pose=[.024,1.458,1.26-4.48*t,.13*Math.sin(t*7),-.06];break
              case 'port':pose=[.13+4.687*t,1.435,-4.455,-1.573,-.045];break
              case 'orbit':pose=[4.12+1.23*t,1.352,-4.841+.83*t,-1.725+.48*t,-.04];break
              case 'bench':pose=[3.239+t*.811,1.31,-3.942,-2.772-.609*t,-.235];break
            }
            const [x,y,z,yaw,pitch]=pose
            Object.assign(p,{x,y,z,yaw,pitch})
            v.lighting.update(1/60,p)
            v.draw(p,8.5+i/60)
          }
          const start=performance.now()
          if(j<0)for(let i=0;i<batch+9;i++)draw(i%(batch*blocks))
          else for(let k=0;k<batch;k++)draw(j*batch+k)
          sync()
          return {ms:(performance.now()-start)/batch,error:gl.getError(),width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}
        },{kind,batch,blocks,j})
        assert.equal(result.error,0)
        assert.equal(result.width,width)
        assert.equal(result.height,height)
        if(j>=0)(run.ms[kind]??=[]).push(result.ms)
      }
      console.log(kind,'ms',stats.runs.map(r=>rnd(median(r.ms[kind]))))
      if(errors.length)throw Error(errors.join('\n').slice(0,1500))
      writeFileSync(`${destination}/measure.json`,JSON.stringify(stats,null,2))
    }
    const summary={}
    for(const name of [...scenarios,'overall']){
      const times=tag=>stats.runs.filter(r=>r.tag===tag).flatMap(r=>name==='overall'?Object.values(r.ms).flat():r.ms[name])
      const a=times('base'),b=times('new')
      const avg=x=>x.reduce((s,n)=>s+n,0)/x.length
      summary[name]={
        baseline:rnd(median(a)),candidate:rnd(median(b)),delta:rnd(100*(median(b)/median(a)-1)),
        paired:rnd(100*median(b.map((ms,i)=>ms/a[i]-1))),
        averageBefore:rnd(avg(a)),averageAfter:rnd(avg(b)),
        p90Before:rnd(percentile(a,.9)),p90After:rnd(percentile(b,.9))
      }
    }
    console.table(summary)
    writeFileSync(`${destination}/summary.json`,JSON.stringify(summary,null,2))
  }
}finally{await browser.close()}
