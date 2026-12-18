import {PI,TAU,H,V} from './forge.js'
import {both,handle,fasten,screw,louvres,circle,gasket,around} from './metal.js'
import {picture} from './graphics.js'
import {lampDot,knob} from './instruments.js'
import * as M from './materials.js'
export function print(g,x,y,z,w,h,id,angle=0,tape=true){
  g.at(x,y,z,[0,0,angle],()=>{
    const bend=g.random(-.004,.012)
    const warp=g.random(.002,.016)
    const slope=g.random(-1,1)
    const height=(s,t)=>.0008+t**3*(warp*t*t+Math.max(0,bend*s))*
      (w>.23&&tape?1-.97*Math.max(0,s)**2:1)
    g.grid(M.parchment,7,10,(u,v)=>{
      const s=(u-.5)*2,t=1-v
      const dx=(height(s-.001,t)-height(s+.001,t))/(w*.001)
      const dy=(height(s,t+.001)-height(s,t-.001))/(h*.002)
      return [V(s*w*.5,(v-.5)*h,height(s,t)),V(dx,dy,1).normalize()]
    },picture(id))
    if(tape){
      const tilt=g.random(-.22,.19),strip=g.pick([M.sand,M.putty,M.cream,M.sand])
      if(w<=.23){
        g.cyl(M.nickel,0,h*.423,-.002,.0017,.013,'z',7)
        g.cyl([M.rust,M.pewter,M.mustard][id%3],0,h*.423,.004,.0059,.005,'z',10,.005)
      }else g.at(0,h*.492,.00142,[0,0,tilt],()=>g.box(strip,0,0,0,w*.46,.018,.00092))
      if(w>.23)g.at(w*.48,-h*.415,.0005,[0,0,slope*.15],()=>{
        g.grid(M.putty,8,2,(u,v)=>{
          const x=(u-.5)*.064,y=(v-.5)*.021
          const dz=height(.96+2*x/w,.915-y/h)
          return [V(x,y,dz),V(dz/.016,0,1).normalize()]
        })
      })
    }
  })
}
export function papers(g,x,y,z,angle=0,w=.205,n=5,id=8) {
  g.at(x,y,z,[0,angle,0],()=>{
    for(let i=0;i<n;i++)g.at(g.random(-.019,.016),.0025*i+.002,g.random(-.021,.021),[-H,0,g.random(-.19,.15)],()=>{
      g.box(M.parchment,0,0,0,w,w*1.35,.002,.0005,picture((id+n-i)%16))
    })
  })
}
export function book(g,x,y,z,w,d,h,m,title,angle=0,art=-1){
  g.at(x,y,z,[0,angle,0],()=>{
    for(const j of [0,1])g.box(m,0,j*(h-.003)+.002,0,w,.004,d,.001)
    g.box(m,-w*.5+.004,h*.5,0,.011,h,d,.004)
    g.box(M.parchment,0,h*.5,0,w-.017,h-.007,d-.009,.003)
    g.text(M.white,0,h*.5,d/2-.003,w*.65,Math.min(.019,h-.011),title,'print')
    g.at(0,h+.002,0,[-H,0,0],()=>{
      if(art>=0)g.plate(M.white,0,0,0,w*.885,d*.897,picture(art))
      else g.text(M.ivory,w*.028,d*.174,0,w*.72,d*.084,title,'black')
    })
  })
}
export function mug(g,x,y,z,m=M.enamel,angle=0){
  g.at(x,y,z,[0,angle,0],()=>{
    g.revolve(m,0,0,0,[[.001,.001],[.036,.001],[.043,.005],[.047,.098],[.048,.101],[.041,.103],[.041,.015],[.001,.012]],30)
    g.torus(M.navy,0,.103,0,.045,.0038,'y',32,6)
    g.tube(m,[[.041,.083,0],[.071,.083,0],[.082,.071,0],[.081,.044,0],[.07,.031,0],[.041,.023,0]],.0062,18,8)
    g.cyl(M.darkHide,0,.082,0,.041,.002,'y',28)
    g.torus(M.rust,0,.052,.045,.014,.002,'z',20,5)
    g.box(M.rust,0,.052,.046,.021,.003,.002)
  })
}
export function thermos(g,x,y,z,m=M.steel) {
  g.at(x,y,z,()=>{
    g.cyl(M.black,0,.0165,0,.054,.033,'y',24)
    g.cyl(m,0,.14,0,.055,.228,'y',24)
    g.cyl(M.slate,0,.254,0,.054,.019,'y',24,.038)
    g.cyl(M.nickel,0,.273,0,.04,.027,'y',24)
    g.cyl(m,0,.312,0,.053,.071,'y',24,.049)
    g.cyl(M.rubber,0,.351,0,.047,.005,'y',24)
    g.cyl(M.rust,0,.231,0,.056,.018,'y',24)
    g.tube(M.charcoal,[[.035,.199,0],[.07,.194,0],[.075,.066,0],[.035,.068,0]],.009,11,7)
  })
}
export function cans(g,x,y,z,n=5){
  for(let i=0;i<n;i++)g.at(x+.098*i,y,z+g.random(-.026,.03),[0,g.random(-.31,.53),0],()=>{
    const h=g.random(.077,.16),m=g.pick([M.ivory,M.rust,M.pewter,M.sage,M.cyan])
    g.cyl(m,0,h/2,0,.043,h,'y',18)
    for(const j of both)g.cyl(M.steel,0,h/2+j*(h/2-.003),0,.044,.006,'y',18)
    g.text(M.white,0,h*.45,.042,.049,.021,'Nº '+(22+i),'ink')
  })
}
export function pens(g,x,y,z,m=M.pewter){
  g.revolve(m,x,y,z,[[.001,0],[.041,0],[.044,.004],[.044,.109],[.041,.11],[.04,.008],[.001,.008]],24)
  g.torus(M.nickel,x,y+.11,z,.043,.003,'y',22,5)
  for(let j=0;j<7;j++){
    const a=TAU*j/7+g.random(-.18,.18),r=g.random(.028,.044),h=g.random(.135,.216)
    const dx=r*Math.cos(a),dz=r*Math.sin(a)
    const tip=[x+dx,y+h,z+dz]
    g.rod(g.pick([M.red,M.navy,M.sand,M.black,M.orange,M.steel]),[x+.45*dx,y+.008,z+.45*dz],tip,.0042,7)
    g.rod(M.bone,tip,[x+dx*1.043,y+h+.011,z+dz*1.043],.0042,7,.001)
  }
}
export function drawers(g,w,h,d,m=M.ivory,n=3){
  g.box(M.bone,0,h*.489,0,w,h*.977,d,.021)
  g.box(M.gunmetal,0,h*.98,0,w-.017,h*.04,d-.017,.004)
  g.box(M.charcoal,0,.009,0,w-.035,.022,d-.043,.005)
  g.box(M.ash,0,h*.506,d/2,w-.04,h-.088,.023,.009)
  const dy=(h-.102)/n
  for(let i=0;i<n;i++){
    const y=h-.058-dy*(i+.5)
    g.at(0,y,d/2+.011,()=>{
      g.box(M.tint(m,g.random(.956,1.016)),0,0,0,w-.056,dy-.006,.039,.008)
      g.box(M.pewter,0,dy*.176,.021,w*.377,.049,.012,.005)
      g.box(M.charcoal,0,dy*.176,.029,w*.335,.038,.007,.002)
      g.box(M.steel,0,dy*.231,.045,w*.358,.019,.027,.005)
      g.text(M.parchment,-w*.286,.031,.021,.088,.024,'A–0'+(i+1),'red')
      g.cyl(M.nickel,w*.36,0,.022,.011,.016,'z',10)
    })
  }
}
export function locker(g,w,h,m=M.bone,id='01',tagX=.2){
  g.box(M.basalt,0,0,-.045,w,h,.076,.008)
  g.box(m,0,0,0,w-.019,h-.018,.043,.009)
  g.box(M.ash,-w*.355,0,.026,.067,.153,.017,.007)
  g.box(M.black,-w*.355,0,.034,.054,.129,.012,.004)
  g.box(M.steel,-w*.352,.003,.048,.025,.118,.023,.007)
  g.cyl(M.gunmetal,-w*.352,.052,.06,.008,.005,'z',10)
  g.text(M.parchment,tagX*w,h*.33,.023,.136,.035,'M / '+id,id.endsWith('1')?'red':'print')
  fasten(g,w-.022,h-.02,.022,.006,.017,.017)
  for(const k of both) {
    g.cyl(M.steel,w*.481,k*h*.298,.028,.011,.12,'y',10)
    g.box(M.pewter,w*.459,k*h*.298,.028,.035,.079,.011,.002)
  }
  if(h>.7)louvres(g,M.putty,0,-h*.337,.023,w*.614,.102,7)
}
// Curved, squashable canvas with seams, handles and two retaining straps.
export function pouch(g,w,h,d,m=M.canvas,name='ZESTAW',straps=true) {
  const phase=g.random(0,TAU)
  const warp=(u,v)=>.0047*Math.sin(16*u+5*v+phase)*Math.cos(8*v+phase)+.0023*Math.sin(31*v-7*u)
  function front(u,v){
    const s=2*u-1,t=2*v-1
    const a=1-.085*t**8,b=1-.106*s**8
    return V(s*w*.5*a,t*h*.5*b,d*(.476+.556*Math.sqrt(Math.max(0,(1-s**6)*(1-t**6))))+warp(s,t))
  }
  const cloth=(u,v,lift=0)=>{
    const p=front(u,v),dx=front(u+.001,v).sub(front(u-.001,v)),dy=front(u,v+.001).sub(front(u,v-.001))
    const n=dx.cross(dy).normalize()
    return [p.addScaledVector(n,lift),n]
  }
  g.box(m,0,0,d*.22,w*.943,h*.948,d*.478,Math.min(w,h,d)*.194)
  g.grid(m,20,16,(u,v)=>cloth(u,v))
  // The cover folds around the perimeter and meets the back panel.
  for(const k of both)for(const vertical of [true,false]){
    g.grid(m,vertical?16:20,3,(u,v)=>{
      const t=vertical?k:-k,a=t>0?u:1-u,b=(1+k)*.5
      const p=vertical?front(b,a):front(a,b)
      const n=vertical?V(k,0,0):V(0,k,0)
      p.x*=.901+.099*v;p.y*=.901+.099*v
      p.z=d*.22*(1-v)+v*p.z
      return [p,n]
    })
  }
  const edge=[]
  for(let i=0;i<14;i++)edge.push(front(i/14,.023).toArray())
  for(let i=0;i<12;i++)edge.push(front(.977,i/12).toArray())
  for(let i=0;i<14;i++)edge.push(front(1-i/14,.977).toArray())
  for(let i=0;i<12;i++)edge.push(front(.023,1-i/12).toArray())
  g.tube(M.tint(m,.58),edge,.0047,63,5,true)
  if(straps)for(const k of both){
    const x=w*k*.315
    const strap=u=>x/w+.5+(u-.5)*.083
    g.grid(M.webbing,3,32,(u,v)=>cloth(strap(u),v,.003))
    for(const j of both)g.grid(M.webbing,3,2,(u,v)=>{
      const p=cloth(strap(u),j===1?1:0,.003)[0],t=j===1?v:1-v
      p.z*=1-t;p.y+=j*t*h*.006
      return [p,V(0,j,0)]
    })
    const clasp=front(strap(.5),.39)
    g.box(M.pewter,x,-.11*h,clasp.z+.005,.055,.065,.016,.005)
    g.box(M.webbing,x,-.111*h,clasp.z+.014,.036,.047,.006,.002)
  }
  if(name)g.grid(M.parchment,12,4,(u,v)=>cloth(.5+(u-.5)*.414,.575+(v-.5)*Math.min(.22,.038/h),.003),g.sign(name,'print',w*.414/.038))
}
export function caseBox(g,x,y,z,w,h,d,m=M.rust,angle=0){
  g.at(x,y,z,[0,angle,0],()=>{
    g.box(M.black,0,h*.52,0,w*.986,h*.957,d*.98,.022)
    g.box(m,0,h*.401,0,w,h*.728,d,.021)
    g.box(m,0,h*.889,0,w,h*.215,d,.017)
    g.box(M.gunmetal,0,h*.769,0,w+.006,.019,d+.006,.004)
    for(const i of both){
      g.box(M.charcoal,i*w*.316,h*.693,d*.5,.065,.105,.038,.009)
      g.box(M.steel,i*w*.316,h*.708,d*.5+.022,.048,.074,.021,.005)
      for(const j of both) {
        g.box(M.gunmetal,i*(w*.5-.028),h*.085,j*(d*.5-.031),.067,h*.17,.073,.011)
        g.box(M.charcoal,i*(w*.5-.064),h*.975,j*(d*.5-.046),.091,h*.084,.075,.009)
      }
      g.box(M.tint(m,.862),w*i*.419,h*.393,0,.036,h*.686,d+.015,.008)
      g.box(M.tint(m,.827),w*i*.298,h*.989,0,.024,.016,d*.762,.003)
    }
    handle(g,0,h*.542,d*.504,w*.349,.041,.012,M.black)
    g.text(M.parchment,.066,h*.266,d*.502,.163,.044,'ŁAD.  07 – D','ink')
  })
}
export function lamp(g,x,y,z,dir=1,shade=M.teal){
  g.at(x,y,z,()=>{
    const points=[[0,.05,0],[-.117*dir,.38,-.035],[.198*dir,.61,.036]]
    g.cyl(M.black,0,.009,0,.108,.018,'y',24)
    g.cyl(shade,0,.029,0,.106,.037,'y',24,.065)
    g.cyl(M.gunmetal,0,.054,0,.031,.042,'y',16)
    for(let j=0;j<2;j++) {
      for(const k of both)g.rod(k>0?M.nickel:M.charcoal,points[j].map((v,i)=>v+(i===2?.016*k:0)),points[j+1].map((v,i)=>v+(i===2?.016*k:0)),.0069)
      g.cyl(M.rubber,...points[j+1],.023,.064,'z',12)
      screw(g,points[j+1][0],points[j+1][1],points[j+1][2]+.033,.013,M.nickel)
    }
    g.at(.198*dir,.61,.036,[-.17,0,dir*.436],()=>{
      g.cyl(M.brass,0,-.048,0,.032,.082,'y',18)
      g.revolve(shade,0,-.194,0,[[.125,0],[.125,.023],[.119,.046],[.088,.109],[.061,.132],[.029,.146]],36)
      g.revolve(M.ivory,0,-.194,0,[[.031,.134],[.08,.102],[.116,.038],[.121,.001]],32)
      g.torus(M.pewter,0,-.193,0,.124,.004,'y',34,6)
      g.cyl(M.bone,0,-.096,0,.028,.052,'y',16)
      g.ball(M.filament,0,-.167,0,.048,.064,.048)
      g.light(0,-.221,0,[1,.496,.193],.122,.053)
    })
    // The lead drops through a rubber grommet in the desk.
    const port=-.103*dir
    g.cyl(M.steel,port,.002,-.107,.023,.004,'y',14)
    g.cyl(M.rubber,port,.008,-.107,.016,.012,'y',14)
    g.cyl(M.gunmetal,-.104*dir,.02,.004,.009,.023,'x',9)
    g.tube(M.black,[[-.111*dir,.02,.004],[-.137*dir,.013,.003],[-.143*dir,.006,-.047],
      [-.131*dir,.019,-.094],[port,.028,-.106],[port,.011,-.107]],.0048,16,6)
  })
}
export function desk(g,w,h,d,top=M.putty,legs=both,obstacle=true){
  g.box(M.ash,0,h-.062,0,w-.014,.064,d-.019,.015)
  g.box(top,0,h-.024,0,w,.048,d,.012,null,top===M.counter?{step:.012,topStep:.004}:{})
  g.box(M.gunmetal,0,h-.051,d*.5-.004,.963*w,.01,.015)
  // An under-counter drawer pedestal replaces the pair of legs on that end.
  for(const k of legs){
    g.box(M.sand,k*(w*.5-.085),h-.136,0,.071,.089,d*.912,.012)
    for(const j of both) {
      const x=k*(w*.5-.094),z=j*(d*.5-.071)
      g.cyl(M.nickel,x,h*.435,z,.026,h*.871,'y',14)
      g.cyl(M.charcoal,x,.039,z,.035,.078,'y',12)
      g.cyl(M.pewter,x,.014,z,.069,.021,'y',14)
    }
    g.cyl(M.pewter,k*(w*.5-.094),.184,0,.018,d*.874,'z',12)
  }
  if(obstacle)g.block(0,0,w,d)
}
