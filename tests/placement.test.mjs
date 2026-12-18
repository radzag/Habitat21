import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {Visibility} from '../src/render/visibility.js'
import {station} from '../src/scene/station.js'
import {Forge,STRIDE} from '../src/scene/forge.js'
import * as M from '../src/scene/materials.js'
import {volumeAt} from '../src/scene/vessels.js'
import {START} from '../src/scene/plan.js'
import {WALK_RADIUS,slide,walkable} from '../src/walk.js'
import {clearance} from './clearance.mjs'
import {groups} from './contacts.mjs'

const g=station()

test('All static parts belong to the same contact graph within 2 mm',()=>{
  const sets=groups(g)
  const loose=sets.slice(1,9).map(({items,bounds})=>({
    section:items[0].batch.name,part:items[0].id,count:items.length,corner:bounds.min
  }))
  assert.equal(sets.length,1,JSON.stringify(loose))
  const ids=new Set(sets[0].items.map(part=>part.id))
  assert(!ids.has(undefined))
  assert.equal(ids.size,sets[0].items.length)
  const animated=new Set()
  for(const batch of g.parts)if(batch.flags.colony){
    for(let i=0;i<batch.n;i++)animated.add(batch.vertices[i*STRIDE+13])
  }
  assert.equal(ids.size+animated.size,g.count)
})

test('Stairs retain their full draw range after rendering the lower deck',()=>{
  const geometry=g.parts.find(b=>b.name==='Schody i górny pokład').geometry()
  const mesh={geometry,visible:true}
  const camera=new PerspectiveCamera(65,1.6,.03,48)
  camera.position.set(0,START.y,-1)
  camera.updateMatrixWorld()
  const visible=new Visibility([mesh],[])
  const counts=[]
  const view={camera,uniforms:{uReflecting:{value:false}},weather:{visible:true},
    forest:{root:{visible:true}},renderer:{render(){
      counts.push(mesh.visible?Math.min(geometry.drawRange.count,geometry.index.count):0)
    }}}
  visible.render(view,camera)
  assert(counts[0]<geometry.index.count/2,'Most upstairs geometry should be hidden')
  camera.rotation.y=Math.PI
  camera.updateMatrixWorld()
  visible.render(view,camera)
  assert.equal(counts[1],geometry.index.count)
  assert.equal(geometry.drawRange.count,Infinity)
  assert(view.weather.visible&&view.forest.root.visible)
})

test('Empty space in a ring is not a support, a bracket is',()=>{
  const h=new Forge()
  h.section('Ring',()=>{
    h.torus(M.steel,0,1,0,.33,.06)
    h.box(M.ash,0,1,0,.1,.1,.1)
  })
  assert.equal(groups(h).length,2)
  h.section('Bracket',()=>h.box(M.pewter,.163,1,0,.254,.05,.019))
  assert.equal(groups(h).length,1)
})

test('Solid geometry stays clear of the full walking and crouching eye sweep',()=>{
  for(const upper of [false,true]){
    const {checked,hits}=clearance(g,.02,.083,WALK_RADIUS,upper)
    assert(checked>70000)
    assert.deepEqual(hits.slice(0,8),[])
  }
})

test('Clearance reports a small obstacle inside the starting view',()=>{
  const h=new Forge()
  h.section('Exposed wire',()=>h.cyl(M.black,START.x,START.y-.2,START.z,.006,.071,'x'))
  const {hits}=clearance(h,.04)
  assert(hits.length&&hits.every(hit=>hit.batch==='Exposed wire'))
})

test('A step cannot wedge the camera between the desk and the hatch lip',()=>{
  const gap=.439
  for(const order of [1,-1]){
    const walls=[[-2,-1,-1,0],[-2,gap,-.715,1]].sort((a,b)=>order*(a[1]-b[1]))
    const p={x:0,z:gap/2}
    for(let i=0;i<36;i++){
      slide(p,-.132,.02*Math.sin(i),walls)
      assert(walkable(p.x,p.z,walls))
      assert(p.x> -1)
    }
    slide(p,.8,0,walls)
    assert(p.x>-.2)
  }
})

test('Sweeps retain tangent motion on a wall and stop at rounded posts',()=>{
  const p={x:-1,z:.1}
  slide(p,3,1,[[0,-2,.001,2]])
  assert(Math.abs(p.x+WALK_RADIUS)<1e-6&&Math.abs(p.z-1.1)<1e-6)
  slide(p,-4,0,[[-2,1.1,-2,1.1,.19]])
  assert(Math.abs(p.x+2-WALK_RADIUS-.19)<1e-6)
})

test('Graduations account for vessel wall thickness, bottom and taper',()=>{
  const radius=.04,wall=.003,bottom=.01,h=.15
  const area=Math.PI*radius**2*1e6
  const profile=[[radius+wall,bottom],[radius+wall,bottom+h],[wall,bottom+h*2]]
  const close=(at,expected)=>assert(Math.abs(volumeAt(profile,wall,at)-expected)<1e-8)
  close(0,0)
  close(bottom+h*.5,area*h*.5)
  close(bottom+h,area*h)
  close(bottom+h*1.5,area*h*(1+7/24))
  close(bottom+h*2,area*h*4/3)
  close(1,area*h*4/3)
})
