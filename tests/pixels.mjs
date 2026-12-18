import sharp from 'sharp'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
const folder=process.argv[2]||'.work/comparison'
const same=process.argv.includes('--identical')
const results=[]
for(const file of readdirSync(folder).filter(n=>n.endsWith('-base.png'))){
  const before=readFileSync(join(folder,file))
  const after=readFileSync(join(folder,file.replace('-base.png','-new.png')))
  const rgb=buffer=>sharp(buffer).removeAlpha().raw().toBuffer()
  const a=await rgb(before),b=await rgb(after)
  if(a.length!==b.length)throw Error('Different pixel counts')
  let sum=0,sq=0,max=0,over=0,pixel=0
  for(let i=0;i<a.length;i+=3){
    const l=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    if(l>max){max=l;pixel=i/3}
    if(l>3)over++
    sum+=l;sq+=l*l
  }
  const {width:w}=await sharp(before).metadata()
  results.push({pose:file.split('-')[0],mean:+(sum*3/a.length).toFixed(4),
    rms:+Math.sqrt(sq*3/a.length).toFixed(4),peak:max,above3:over,location:[pixel%w,Math.floor(pixel/w)]})
  if(same&&max)process.exitCode=1
}
console.table(results)
if(!results.length)throw Error('No matching images')

