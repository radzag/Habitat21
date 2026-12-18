import {PI,TAU,H} from './forge.js'
import {both,handle,screw,fasten,around,circle,louvres,wireLoom} from './metal.js'
import {tabletopCRT,screen,unit,rack,keyboard,knob,button,lampDot,toggle} from './instruments.js'
import {desk,print,mug,papers,book,thermos,cans,pens,locker,drawers,caseBox,pouch,lamp} from './props.js'
import {SIDE} from './plan.js'
import {cluster,pot,ivy} from './botany.js'
import {upperDeck} from './upper-deck.js'
import * as M from './materials.js'
const sin=Math.sin,cos=Math.cos
function rearGarden(g) {
  g.block(0,5.095,3.83,.56)
  // Deep planter under the rear observation window.
  g.at(0,.735,5.098,()=>{
    g.box(M.pine,0,-.013,0,2.737,.292,.476,.026)
    for(const k of both)g.box(M.slate,k*.943,-.409,.049,.097,.666,.232,.009)
    g.box(M.bone,0,.021,-.228,2.709,.217,.078,.018)
    g.box(M.darkBronze,0,.121,0,2.617,.033,.356,.008)
    for(const i of both)g.box(M.teal,0,.145,i*.193,2.712,.038,.045,.009)
    for(let i=0;i<10;i++){
      const x=(i-4.5)*.268
      g.box(M.slate,x,.022,-.275,.039,.129,.03,.004)
      g.cyl(M.nickel,x,.052,-.293,.011,.013,'z',8)
      cluster(g,x,.135,g.random(-.066,.068),g.random(.272,.821),i===2||i===5||i===6||i===8,5)
    }
    ivy(g,-1.194,.229,-.227,.74,2)
    ivy(g,1.244,.216,-.231,.385,2)
  })
  g.at(0,1.068,5.336,[0,PI,0],()=>{
    for(const i of both) {
      // Standoffs clear the raised seal around the rear glazing.
      for(const y of [-.349,1.054])g.box(M.gunmetal,1.632*i,y,-.047,.315,.095,.15,.008)
      g.box(M.pewter,.938*i,1.561,-.004,.127,.1,.239,.009)
      g.box(M.pewter,1.632*i,.36,.117,.386,1.831,.194,.012)
      g.at(1.639*i,.512,.216,()=>unit(g,0,0,0,.316,.48,'dial','OBIEG',M.ivory,i===1?1:6))
      g.at(1.659*i,.023,.217,()=>unit(g,0,0,0,.32,.346,'vent','FILTER',M.putty))
    }
    g.box(M.gunmetal,0,1.561,.177,2.428,.128,.145,.024)
    g.cyl(M.stripCold,0,1.493,.158,.022,2.127,'x',14)
    for(const k of [-1,0,1])g.light(k*.71,1.416,.24,[.86,1.,.79],.115,.177)
    for(let i=0;i<3;i++)g.tube(i===1?M.ash:M.rust,[[-1.88+i*.044,.467,.247],[-1.817+i*.034,.972,.294],[-1.511+i*.03,1.238,.289],[-1.473+i*.026,1.342,.221],[-.861,1.412+i*.037,.214],[-.147,1.458+i*.019,.231]],.012,20,7)
  })
}
export function stool(g){
  for(let j=0;j<5;j++)g.at(0,0,0,[0,j*TAU/5,0],()=>{
    g.rod(M.charcoal,[0,.137,0],[.281,.058,0],.021,12)
    g.cyl(M.rubber,.278,.044,0,.044,.046,'z',12)
    g.cyl(M.nickel,.278,.044,0,.014,.056,'z',10)
  })
  g.cyl(M.pewter,0,.257,0,.039,.306,'y',14)
  g.cyl(M.black,0,.213,0,.048,.221,'y',14)
  g.torus(M.nickel,0,.223,0,.218,.012,'y',32,6)
  for(const k of both)g.cyl(M.pewter,0,.216,0,.011,.418,k<0?'x':'z',8)
  g.cyl(M.charcoal,0,.409,0,.242,.032,'y',30)
  g.revolve(M.leather,0,.407,0,[[.003,0],[.227,0],[.25,.017],[.25,.056],[.24,.088],[.184,.101],[.001,.115]],32)
  g.torus(M.darkHide,0,.472,0,.25,.0046,'y',36,5)

}
function headphones(g){
  const pts=[]
  for(let i=0;i<12;i++){
    const a=i/11*PI*1.066-.104
    pts.push([.092*cos(a),.019+.131*sin(a),.037])
  }
  g.tube(M.black,pts,.012,21,6)
  g.tube(M.nickel,pts.map(([x,y,z])=>[x,y,z+.013]),.003,21,5)
  for(const i of both){
    g.cyl(M.black,i*.073,0,.039,.056,.055,'x',20)
    g.cyl(M.sand,i*.104,0,.039,.056,.027,'x',20)
    g.cyl(M.slate,i*.119,0,.039,.039,.009,'x',16)
    g.torus(M.gunmetal,i*.047,0,.039,.038,.016,'x',18,7)
  }
  g.box(M.gunmetal,.091,-.699,-.139,.102,.077,.098,.006)
  g.box(M.charcoal,.091,-.699,-.066,.104,.079,.065,.008)
  g.cyl(M.nickel,.091,-.699,-.025,.014,.025,'z',10)
  g.cyl(M.black,.091,-.699,.008,.009,.052,'z',10)
  g.tube(M.black,[[-.093,-.012,.059],[-.132,-.168,.116],[-.076,-.459,.137],[.012,-.646,.154],[.073,-.726,.116],[.096,-.718,.053],[.091,-.699,.032]],.0036,25,5)
}
function workspace(g){
  g.at(-SIDE,0,2.927,[0,H,0],()=>{
    g.at(0,0,.521,()=>{
      desk(g,2.338,.814,.815,M.bone,[])
      g.at(.773,0,0,()=>drawers(g,.681,.721,.711,M.ivory,3))
      g.at(-.799,0,-.017,()=>drawers(g,.552,.721,.694,M.putty,2))
      tabletopCRT(g,.271,.814,.067,.59,12,M.sage,-.072,-.092)
      g.at(.243,.814,.266,[0,-.037,0],()=>keyboard(g,.497,M.ivory,M.bone))
      g.at(-.684,.815,.117,[0,.151,0],()=>{
        book(g,0,0,0,.214,.304,.049,M.navy,'UKŁADY',.075)
        book(g,0,.051,-.002,.175,.273,.041,M.cream,'GEOLOGIA',-.163)
        papers(g,.067,.095,-.001,-.034,.159,3,14)
      })
      mug(g,-.177,.813,.214,M.cream,-.237)
      thermos(g,-.917,.814,-.183,M.rust)
      pens(g,.68,.814,-.023,M.olive)
      papers(g,.826,.815,.137,-.221,.199,6,8)
      lamp(g,.927,.814,-.217,-1,M.pine)
      print(g,-.598,.566,.361,.106,.133,9,.045)
      g.box(M.gunmetal,0,.7,-.371,2.162,.097,.097,.019)
      g.cyl(M.lamp,.121,.634,-.323,.026,.81,'x',12)
      g.light(0,.577,-.276,[1,.534,.207],.037,.084)
      g.tube(M.charcoal,[[.076,.828,.165],[.013,.823,.135],[-.086,.824,.093],
        [-.115,.821,-.037],[-.039,.829,-.112],[.032,.897,-.162]],.0054)
    })
    g.at(1.588,0,.454,()=>{
      g.box(M.bone,0,1.304,-.218,.831,2.182,.327,.013)
      g.box(M.charcoal,0,1.266,.019,.761,1.998,.149,.011)
      for(let i=0;i<5;i++){
        const y=.386+i*.381
        g.box(M.sand,0,y,.098,.78,.046,.445,.012)
        for(const k of both)g.rod(M.steel,[.366*k,y-.144,-.036],[.366*k,y,.28],.013)
        g.cyl(M.gunmetal,0,y+.116,.328,.012,.783,'x',10)
        for(const k of both)g.rod(M.pewter,[.368*k,y,.299],[.368*k,y+.119,.33],.012,8)
      }
      g.box(M.charcoal,0,1.691,.173,.714,.281,.187,.013)
      g.at(0,1.695,.176,()=>unit(g,0,0,.122,.719,.285,'radio','RADIO    /   PASMO  A',M.putty))
      cans(g,-.271,1.171,.236,6)
      pot(g,.155,1.933,.174,.098,M.rust)
      pot(g,-.212,1.933,.183,.09,M.enamel)
      g.at(-.161,.9,.09,()=>pouch(g,.332,.218,.223,M.canvas,'HERBATA',false))
      g.at(.169,.911,.093,()=>pouch(g,.262,.241,.205,M.petrol,'KAWA'))
      g.at(-.053,.531,.079,()=>pouch(g,.592,.243,.243,M.coal,'P-07'))
      g.block(0,-.031,.849,.639)
    })
    g.at(2.171,0,.249,()=>rack(g,.355,[
      [.321,'vent','01',M.putty],[.363,'dial','H₂O',M.putty,5],[.334,'vent','A',M.ash],
      [.263,'toggle','AUTO',M.slate],[.379,'blank','',M.bone],[.311,'dial','P',M.bone,3]
    ]))
    g.block(2.196,.224,.461,.483)
    g.at(.618,1.728,.041,[0,0,.063],()=>{
      g.box(M.olive,0,0,-.009,.584,.722,.084,.013)
      print(g,.064,.17,.035,.329,.449,4,.034)
      print(g,-.139,-.086,.036,.172,.172,3,-.094)
      print(g,.13,-.237,.0343,.198,.143,1,.072)
      print(g,-.157,.159,.036,.118,.14,12,-.153)
    })
    g.at(.942,1.659,.179,()=>{
      g.box(M.walnut,0,.124,-.089,.179,.077,.201,.015)
      handle(g,0,.128,.012,.108,.078,.011,M.ash)
      headphones(g)
    })
    g.block(-1.34,.218,.476,.41)
    g.at(-1.339,1.625,.078,[0,.213,0],()=>{
      g.box(M.bone,0,0,.092,.408,1.079,.243,.022)
      print(g,-.013,.206,.214,.328,.486,6,-.015)
      print(g,.056,-.119,.216,.22,.215,2,.084)
      print(g,-.085,-.314,.218,.153,.187,14,-.143)
    })
    g.box(M.gunmetal,.685,2.485,.112,.166,.11,.235,.011)
    wireLoom(g,[[-1.097,.768,.109],[-1.045,1.246,.154],[-1.056,2.021,.149],[-.99,2.239,.148],[-.496,2.334,.174],[.142,2.262,.172],[.427,2.281,.161],[.635,2.361,.184],[.678,2.462,.191]],3,.009,[M.rubber,M.black,M.sand])
  })
}
function reel(g,x,y,r){
  g.at(x,y,0,()=>{
    g.cyl(M.black,0,0,.048,r,.052,'z',32)
    g.cyl(M.rubber,0,0,.064,r*.83,.067,'z',32)
    g.cyl(M.darkBronze,0,0,.101,r*.81,.017,'z',32)
    circle(g,M.nickel,0,0,.11,r*.844,r,.012,.002,32)
    g.cyl(M.pewter,0,0,.113,r*.354,.032,'z',16)
    g.cyl(M.black,0,0,.137,r*.188,.045,'z',14)
    around(g,r*.576,3,()=>g.box(M.nickel,0,0,.11,r*.761,r*.237,.011,.004))
    g.torus(M.steel,0,0,.123,r*.35,.003,'z',16,5)
  })
}
function reelDeck(g){
  g.box(M.charcoal,0,0,-.085,.711,.603,.163,.022)
  g.box(M.bone,0,0,0,.691,.569,.038,.015)
  for(const i of both)g.cyl(M.gunmetal,i*.166,.089,.023,.049,.034,'z',14)
  // Thread the tape around both guide posts and past the playback head.
  const path=[[-.28,.046],[-.284,-.104],[-.28,-.117],[-.261,-.127],[-.181,-.118],[.181,-.118],[.261,-.127],[.28,-.117],[.284,-.104],[.28,.046]]
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[u,v]=path[i]
    g.at((x+u)/2,(y+v)/2,.072,[0,0,Math.atan2(v-y,u-x)],()=>{
      g.box(M.darkHide,0,0,0,Math.hypot(u-x,v-y)+.001,.0012,.017)
    })
  }
  fasten(g,.681,.553,.022,.009,.016)
  reel(g,-.166,.089,.147);reel(g,.166,.089,.147)
  g.box(M.slate,0,-.088,.057,.414,.088,.086,.009)
  g.box(M.rubber,0,-.096,.089,.371,.038,.039,.005)
  for(const k of both)g.cyl(M.nickel,k*.261,-.104,.069,.023,.097,'z',12)
  g.box(M.charcoal,.005,-.186,.029,.614,.089,.024,.004)
  for(let i=0;i<6;i++)button(g,(i-2.5)*.043,-.19,.041,.034,.033,i===0?M.red:M.putty)
  knob(g,-.203,-.188,.044,.023,M.black)
  knob(g,.212,-.188,.044,.023,M.black)
  lampDot(g,-.262,-.187,.041,M.ledRed,.008)
  g.text(M.white,0,-.093,.1095,.251,.031,'DZIENNIK    /   T–04','black')
}
function books(g,n){
  let x=0
  for(let i=0;i<n;i++){
    const w=g.random(.027,.069),h=g.random(.192,.32),z=g.random(-.023,.033)
    const m=g.pick([M.bluegray,M.cream,M.ivory,M.rust,M.pewter,M.pine,M.navy])
    x+=w/2
    g.box(m,x,h*.5,z,w,h,.173,.006)
    g.box(M.parchment,x,h-.007,z-.016,w*.776,.011,.163)
    g.box(M.sand,x,h*.168,z+.087,w*.96,.011,.004)
    g.at(x,h*.6,z+.0865,[0,0,H],()=>g.text(M.parchment,0,0,.001,h*.475,w*.47,['FLORA','ATLAS','GADY','CYKL 01','PAPROCIE','OWADY','GRZYBY'][i%7],i%2?'print':'black'))
    x+=w/2+.003
  }
}
function speaker(g){
  g.box(M.walnut,0,0,-.094,.323,.537,.204,.016)
  g.box(M.charcoal,0,0,.012,.296,.507,.022,.014)
  for(let k=0;k<2;k++){
    const r=k===0?.113:.067,y=k===0?-.086:.129
    g.cyl(M.black,0,y,.031,r,.027,'z',32)
    g.torus(M.gunmetal,0,y,.047,r*.911,r*.062,'z',32,6)
    g.cyl(M.ash,0,y,.049,r*.787,.029,'z',28,r*.251)
    g.ball(M.rubber,0,y,.066,r*.292,r*.292,r*.161,16,7)
  }
  fasten(g,.301,.51,.023,.004)
}
function storage(g){
  g.at(SIDE,0,2.644,[0,-H,0],()=>{
    g.at(-1.716,.234,.509,()=>{
      rack(g,.672,[
        [.236,'vent','ŁĄCZE',M.ash],[.158,'graph','BAT. B',M.slate],
        [.337,'screen','KLIMAT',M.sage,8],[.172,'toggle','AKTYWNE',M.bone],
        [.254,'dial','TEMP.',M.ivory,3],[.164,'radio','VHF',M.slate],
        [.234,'patch','GAZ',M.charcoal],[.284,'vent','WYCIĄG',M.bone]
      ])
      g.block(0,-.143,.694,.578)
      g.box(M.charcoal,0,-.114,-.143,.656,.25,.392,.012)
    })
    g.at(-.781,0,.311,()=>{
      g.box(M.sand,0,1.302,-.038,1.066,2.221,.393,.013)
      for(let j=0;j<3;j++)for(const k of both){
        g.at(k*.259,.582+.65*j,.164,()=>locker(g,.506,.646,j===1?M.bone:M.putty,'3'+(j*2+(k===1?1:0))))
      }
      g.at(-.28,1.21,.187,()=>pouch(g,.358,.438,.194,M.petrol,'T  /  5'))
      print(g,.169,1.864,.186,.301,.418,7,-.034)
      print(g,.292,1.619,.188,.164,.182,0,.082)
      print(g,.215,1.245,.187,.241,.324,10,-.071)
      g.block(0,-.012,1.11,.594)
      g.at(-.214,.328,.243,[0,-.145,-.057],()=>pouch(g,.397,.654,.269,M.moss,'PK–42'))
      g.block(-.214,.383,.452,.342)
    })
    g.at(.393,0,.441,()=>{
      g.box(M.sage,0,1.308,-.286,1.232,2.198,.161,.018)
      g.box(M.ash,0,1.511,-.184,1.139,1.43,.123,.021)
      g.at(0,0,.123,()=>drawers(g,1.234,.853,.678,M.bone))
      for(const y of [1.209,1.495])g.box(M.gunmetal,0,y,-.101,1.096,.074,.098,.005)
      g.at(-.148,1.344,.097,()=>reelDeck(g))
      g.at(.411,1.357,.123,()=>speaker(g))
      g.box(M.walnut,0,1.708,.034,1.292,.056,.564,.014)
      g.box(M.gunmetal,0,1.659,.305,.971,.045,.086,.01)
      g.box(M.filament,0,1.636,.303,.853,.012,.041,.005)
      for(const i of both)g.light(i*.25,1.572,.348,[1,.527,.245],.056,.099)
      g.box(M.walnut,0,2.14,.034,1.292,.046,.564,.014)
      g.at(-.511,1.738,.126,()=>books(g,11))
      g.cyl(M.nickel,0,1.853,.332,.008,1.213,'x',9)
      for(const i of both){
        g.box(M.bone,i*.627,1.463,.037,.036,1.326,.556,.011)
        g.cyl(M.pewter,i*.608,1.781,.319,.021,.159,'y',10)
      }
      g.at(.31,1.859,.074,()=>pouch(g,.313,.248,.239,M.canvas,'K-03'))
      for(let i=0;i<3;i++) {
        book(g,-.34,.853+i*.045,.237,.27,.189,.044,i===1?M.sage:M.rust,['DZIENNIK','KATALOG','MAPY'][i],-.181+i*.164)
      }
      pot(g,.378,.853,.265,.123,M.teal)
      g.block(0,.033,1.287,.883)
      g.box(M.navy,.154,.88,.278,.154,.055,.121,.011)
      g.box(M.nickel,.154,.909,.278,.157,.012,.122,.003)
    })
    g.at(1.544,0,.367,()=>{
      g.box(M.walnut,0,1.32,-.162,.829,1.231,.166,.021)
      g.box(M.bone,0,.727,.034,.843,.054,.542,.011)
      pot(g,-.14,.754,.078,.164,M.rust)
      pot(g,.207,.754,-.046,.117,M.ivory)
      g.box(M.putty,0,1.937,.078,.816,.038,.528,.014)
      pot(g,.145,1.956,.094,.142,M.bone)
      ivy(g,.115,2.031,.382,1.081,3)
      ivy(g,-.263,1.987,.363,.861,2)
      g.box(M.slate,0,.359,-.168,.771,.706,.157,.01)
      g.block(0,.054,.951,1.053)
    })
    g.at(2.396,1.138,.19,()=>print(g,0,0,.044,.306,.408,4,.098))
    g.box(M.gunmetal,.864,2.202,.419,.152,.096,.162,.009)
    wireLoom(g,[[.869,2.229,.433],[.817,2.351,.482],[.476,2.409,.52],[.132,2.461,.537],[-.061,2.488,.598],[-.182,2.589,.653]],3,.012)
  })
}
function ceiling(g) {
  for(const k of both) {
    g.at(.457*k,2.852,1.287,[H,0,.015],()=>pouch(g,.833,.598,.23,k===1?M.canvas:M.webbing,'',true))
  }
  g.at(0,.003,2.955,[0,.039,0],()=>{
    g.box(M.mat(0x79422f,.9,0,M.CLOTH),0,.003,0,1.483,.008,1.113,.003)
    for(const i of both)for(let j=0;j<3;j++) {
      const col=[M.canvas,M.sand,M.petrol][j]
      g.box(col,0,.008, (.499-.017*j)*i,1.406,.001,j===0?.016:.007)
      g.box(col,(.7-.014*j)*i,.008,0,.007,.001,1.003)
    }
    for(let i=-6;i<=6;i++)for(const k of both) {
      g.at(i*.096,.008,k*.401,[0,PI*.25,0],()=>{
        g.box(M.canvas,0,0,0,.041,.001,.041)
        g.box(M.webbing,0,.0007,0,.028,.001,.028)
      })
    }
  })
}
export function cabin(g) {
  g.section('Ogród rufowy',()=>rearGarden(g))
  g.section('Schody i górny pokład',()=>upperDeck(g))
  g.section('Biurko',()=>workspace(g))
  g.section('Biblioteka',()=>storage(g))
  g.section('Kabina',()=>ceiling(g))
}
