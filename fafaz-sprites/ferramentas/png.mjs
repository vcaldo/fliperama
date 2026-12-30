import fs from 'node:fs'
import {dirname} from 'node:path'
import {createRequire} from 'node:module'
const {PNG}=createRequire(import.meta.url)('../../node_modules/playwright-core/lib/utilsBundle.js')
export const novo=(width=1024,height=1536)=>({width,height,data:Buffer.alloc(width*height*4)})
export const abrir=path=>PNG.sync.read(fs.readFileSync(path))
export function png(path,im){
 fs.mkdirSync(dirname(path),{recursive:true})
 fs.writeFileSync(path+'.tmp',PNG.sync.write(im,{colorType:6,deflateLevel:7}))
 fs.renameSync(path+'.tmp',path)
}
export const limitar=(n,a=0,b=255)=>Math.max(a,Math.min(n,b))
export const byte=n=>limitar(Math.round(n))
export function caixa(im,corte=100){
 let {width:w,height:h,data:d}=im,left=w,top=h,right=-1,bottom=-1,n=0
 for(let i=3;i<d.length;i+=4)if(d[i]>corte){
   const j=i>>2,x=j%w,y=Math.floor(j/w)
   if(x<left)left=x
   if(x>right)right=x
   if(y<top)top=y
   if(y>bottom)bottom=y
   n++
 }
 return {left,top,right,bottom,n}
}
// Mede os grupos opacos conectados. Mantém a cobertura antisserrilhada na borda do personagem.
export function limpar(im,corte=111,margem=5){
 const {width:w,height:h,data:d}=im
 const grupos=new Uint32Array(w*h),fila=new Int32Array(w*h)
 let maior=0,tamanho=0,id=0
 const adj=[-w-1,-w,-w+1,-1,1,w-1,w,w+1]
 for(let i=0;i<grupos.length;i++){
   if(grupos[i]||d[4*i+3]<corte)continue
   let ini=0,fim=1
   fila[0]=i;grupos[i]=++id
   while(ini<fim){
     const n=fila[ini++],x=n%w
     for(const a of adj){
       const k=n+a
       if(k<0||k>=grupos.length||grupos[k]||d[4*k+3]<corte||Math.abs(k%w-x)>1)continue
       grupos[k]=id;fila[fim++]=k
     }
   }
   if(fim>tamanho){tamanho=fim;maior=id}
 }
 if(tamanho<30000)throw Error('Figura sem silhueta principal')
 let fim=0,ini=0
 for(let i=0;i<grupos.length;i++)if(grupos[i]===maior)fila[fim++]=i
 for(let j=0;j<margem;j++){
   let ate=fim
   while(ini<ate){
     const n=fila[ini++]
     for(const a of adj){
       const k=n+a
       if(k<0||k>=grupos.length||grupos[k]===maior||d[k*4+3]<5||Math.abs(k%w-n%w)>1)continue
       grupos[k]=maior;fila[fim++]=k
     }
   }
 }
 for(let i=0;i<grupos.length;i++)if(grupos[i]!==maior)d.writeUInt32LE(0,4*i)
 return im
}
export function por(dest,src,x=0,y=0,s=1){
 const {width:w,height:h,data:d}=dest,{width:a,height:b,data:f}=src
 for(let v=Math.max(0,y);v<Math.min(h,Math.round(y+b*s));v++){
  const j=Math.min(b-1,Math.floor((v-y+.5)/s))
  for(let u=Math.max(0,x);u<Math.min(w,Math.round(x+a*s));u++){
   const k=(j*a+Math.min(a-1,Math.floor((u-x+.5)/s)))*4,i=(v*w+u)*4
   if(!f[k+3])continue
   const alpha=f[k+3]/255,beta=(1-alpha)*d[i+3]/255
   for(let c=0;c<3;c++)d[i+c]=byte((f[k+c]*alpha+d[i+c]*beta)/(alpha+beta))
   d[i+3]=byte(255*(alpha+beta))
  }
 }
 return dest
}
// Redução por área em RGBA pré-multiplicado. O pivô é um dado da pose, compartilhado por todas as peças.
export function reduzir(im,w,h,escala,dx,dy){
 const {width:W,height:H,data:d}=im,o=novo(w,h),r=o.data,area=1/(escala*escala)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const x0=(x-dx)/escala,y0=(y-dy)/escala,x1=x0+1/escala,y1=y0+1/escala
  let a=0,red=0,g=0,b=0
  for(let v=Math.max(0,Math.floor(y0));v<Math.min(H,y1);v++){
   const altura=Math.min(y1,v+1)-Math.max(y0,v)
   for(let u=Math.max(0,Math.floor(x0));u<Math.min(W,x1);u++){
    const i=4*(v*W+u),peso=d[i+3]*altura*(Math.min(x1,u+1)-Math.max(x0,u))
    a+=peso;red+=peso*d[i];g+=peso*d[i+1];b+=peso*d[i+2]
   }
  }
  const i=4*(y*w+x)
  if(a/area>=.5){r[i]=byte(red/a);r[i+1]=byte(g/a);r[i+2]=byte(b/a);r[i+3]=byte(a/area)}
 }
 return o
}
export function fundo(w,h,cor=[237,237,233]){
 const o=novo(w,h)
 o.data.fill(Buffer.from([...cor,255]))
 return o
}