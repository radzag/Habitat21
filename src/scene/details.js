import {H,PI} from './forge.js'
import {CENTER,PORTS,BRIDGE_POD} from './plan.js'
import {both,fasten,screw,louvres,wireLoom,ribbedHose} from './metal.js'
import {print} from './props.js'
import * as M from './materials.js'

function serviceTag(g,x,y,z,n){
  g.at(x,y,z,()=>{
    g.box(M.charcoal,0,0,0,.151,.093,.003,.001)
    g.box(M.putty,0,0,.0017,.146,.088,.001)
    g.text(M.white,0,.029,.0027,.139,.023,'K – 24   /   '+n,'black')
    for(let i=0;i<38;i++){
      const w=g.random(.0004,.0026)
      g.box(M.black,(i-18.5)*.00336,-.001,.00255,w,.029,.00046)
    }
    g.text(M.parchment,0,-.029,.0028,.132,.014,'PLO – 86   03 – 127 A')
  })
}
export function cooling(g){
  g.at(1.18,2.528,-4.025,()=>{
    g.box(M.putty,0,0,0,.347,.203,.503,.023)
    g.cyl(M.darkBronze,0,-.119,0,.122,.106,'y',18)
    g.cyl(M.steel,0,-.166,0,.117,.059,'y',18)
    g.text(M.white,0,0,.2525,.262,.064,'WYCIĄG  1','red')
  })
  g.box(M.ash,1.598,1.152,-4.914,.261,.249,.233,.021)
  g.cyl(M.pewter,1.438,1.152,-4.914,.108,.122,'x',18)
  ribbedHose(g,[[1.18,2.345,-4.025],[1.16,2.245,-4.04],[1.058,2.127,-4.146],
    [1.01,1.971,-4.266],[1.04,1.482,-4.318],[1.015,1.115,-4.42],
    [.966,.964,-4.635],[1.029,.994,-4.84],[1.24,1.123,-4.918],[1.39,1.152,-4.914]],.079,92,M.ivory)
  for(const z of [-4.117,-3.853]){
    g.tube(z<-4?M.rust:M.black,[[1.177,2.548,z],[1.01,2.443,z],[.94,2.205,z-.115],
      [.899,2.067,z-.282],[.967,1.923,z-.374],[1.076,1.897,z-.393],[1.322,1.947,z-.456]],.009,31,7)
  }
  g.block(1.25,-4.296,.671,.456)
  for(const [x,y,z] of [[1.587,2.491,-3.668],[1.373,2.72,-5.155]]){
    g.box(M.gunmetal,x,y,z,.107,.099,.149,.01)
    g.box(M.pewter,x,y-.057,z,.07,.031,.103,.007)
  }
  wireLoom(g,[[1.587,2.436,-3.668],[1.123,2.442,-3.712],[.781,2.205,-3.985],
    [.698,2.12,-4.312],[.77,2.226,-4.541],[.931,2.307,-4.775],[1.258,2.206,-5.054],
    [1.373,2.665,-5.155]],4,.008,[M.black,M.mustard,M.rust,M.black],'z')
  g.tube(M.bone,[[1.453,2.251,-5.642],[1.299,2.211,-5.642],[1.045,2.271,-5.147],[.937,2.013,-4.777],
    [.798,1.913,-4.395],[.712,2.025,-3.927],[.858,2.361,-3.69],[1.309,2.643,-3.456],[1.405,2.893,-3.456]],.008,45,6)
}
function labCase(g) {
  // Removable filter cartridge under the locker beside the aft hatch.
  g.at(1.139,.273,-1.034,[0,PI,0],()=>{
    g.box(M.sand,0,-.011,.003,.525,.407,.011,.005)
    g.box(M.charcoal,0,-.011,.01,.471,.343,.005,.002)
    g.box(M.ivory,0,-.011,.016,.464,.338,.013,.004)
    fasten(g,.505,.396,.011,.009,.014,.026,M.gunmetal)
    louvres(g,M.putty,.103,-.012,.03,.152,.252,15)
    g.text(M.white,-.09,.088,.024,.191,.047,'FILTR   /   03','red')
    serviceTag(g,-.089,-.033,.025,'A27')
    for(const k of both){
      g.box(M.pewter,k*.204,-.012,.028,.034,.131,.015,.004)
      g.cyl(M.gunmetal,k*.204,0,.04,.013,.01,'z',6)
      g.box(M.black,k*.204,.0,.046,.017,.002,.001)
    }
    g.cyl(M.red,-.105,-.121,.03,.009,.012,'z',12)
    g.text(M.parchment,-.037,-.121,.024,.091,.022,'REZERWA')
  })
  g.at(1.873,1.471,-2.731,[0,-H,0],()=>{
    g.box(M.sage,0,0,-.058,.328,.443,.116,.01)
    print(g,-.044,-.026,.001,.177,.247,8,.117)
    print(g,.068,.074,.003,.126,.159,12,-.109)
  })
  g.at(-1.449,.419,-.7617,()=>{
    serviceTag(g,.127,.106,0,'A26')
    g.text(M.white,-.067,.114,.0004,.165,.041,'28 V   DC','warning')
    louvres(g,M.sand,-.001,-.059,.006,.326,.098,7)
  })
}
function airlocks(g) {
  for(const {a,b,x,z,yaw} of PORTS)for(const dir of both)g.at(x,CENTER,z,[0,yaw+(dir>0?0:PI),0],()=>{
    const tag=(dir>0?a.id:b.id)+'   —   '+(dir>0?b.id:a.id)
    for(const k of both){
      g.at(k*1.289,.019,.217,[0,0,k*H],()=>{
        g.text(M.parchment,0,0,.0009,.194,.036,'UWAGA    /   PRÓG','warning')
        for(let j=0;j<4;j++)g.box(j===1?M.rust:M.darkBronze,.112+j*.008,0,.002,.003,.031,.001)
      })
      g.at(k*1.093,.693,.218,[0,0,-k*.972],()=>{
        g.text(M.white,0,0,0,.164,.035,'■   '+tag,'red')
      })
      g.at(k*1.11,-.664,.218,[0,0,k*.991],()=>{
        g.text(M.parchment,0,0,0,.176,.045,'D–18    /   '+(dir>0?b.id:a.id),'ink')
      })
      g.box(M.slate,k*1.769,-.861,.183,.346,.214,.015,.006)
      g.box(M.bone,k*1.769,-.861,.192,.329,.197,.012,.004)
      serviceTag(g,k*1.769,-.845,.199,'H04')
    }
    g.at(0,-CENTER+.101,.343,[.52,0,0],()=>g.at(0,.0634,.0345,[-H,0,0],()=>{
      g.text(M.white,0,0,0,.223,.032,'UWAGA   PRÓG','warning')
    }))
  })
  // Flush deck service markings run along the removable centre panels.
  for(const [z,id] of [[-1.619,'02A'],[-3.14,'02B'],[-5.74,'02C'],[-8.37,'01B'],[1.13,'03A']]){
    g.at(.551,.00074,z,[-H,0,0],()=>{
      g.text(M.sand,-.006,0,0,.172,.037,'↓  '+id+'   /   K','black')
      for(let j=0;j<6;j++)g.box(j===0?M.mustard:M.sand,.072,-.033-j*.015,0,.022,.005,.0004)
    })
  }
}
function bridge(g) {
  g.at(-BRIDGE_POD.x,.942,BRIDGE_POD.z,[0,BRIDGE_POD.yaw,0],()=>g.at(0,0,BRIDGE_POD.face,()=>{
    serviceTag(g,-.12,.04,.0015,'K01')
    g.box(M.pewter,-.045,-.042,.002,.286,.018,.012,.003)
    g.box(M.ash,.105,.044,.008,.111,.094,.025,.004)
    g.cyl(M.brass,.105,.044,.03,.028,.042,'z',9)
    g.cyl(M.black,.105,.044,.061,.021,.031,'z',10)
    g.cyl(M.pewter,-.165,-.078,.017,.024,.036,'z',8)
    g.tube(M.black,[[.105,.044,.064],[.091,-.057,.074],[.031,-.108,.063],[-.13,-.207,.075],[-.25,-.377,.094],[-.223,-.143,.073],[-.165,-.078,.02]],.0079,25,7)
  }))
  g.at(-1.579,.779,-8.591,[0,H,0],()=>{
    g.box(M.bone,-.251,.048,0,.167,.172,.116,.016)
    g.block(-.251,.017,.19,.175)
    g.cyl(M.steel,-.251,.047,.064,.043,.039,'z',9)
    g.cyl(M.rubber,-.251,.047,.102,.026,.057,'z',10)
    g.tube(M.ash,[[-.251,.047,.119],[-.261,-.066,.181],[-.131,-.212,.194],[.134,-.221,.105],[.227,-.163,.075],[.287,-.061,.012],[.391,-.031,-.091]],.0093,34,8)
    g.text(M.white,-.251,.113,.059,.118,.023,'POMIAR','black')
  })
}
export function details(g){
  g.section('Osprzęt pracowni',()=>labCase(g))
  g.section('Oznakowanie',()=>airlocks(g))
  g.section('Osprzęt obserwatorium',()=>bridge(g))
}
