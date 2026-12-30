import {limitar,byte} from './png.mjs'
const faixa=(a,l,h)=>limitar((a-l)/(h-l),0,1)
export function pele(r,g,b){
 return faixa(r,55,120)*faixa(r-g,7,23)*faixa(b,12,54)*faixa(g-b,-9,4)*(1-faixa(g-b,49,73))*(1-faixa(r-g,97,135))
}
export function perfil(im,regiao=null){
 const {data:d,width:w}=im,h=Array.from({length:3},()=>new Uint32Array(256))
 let n=0
 for(let i=0;i<d.length;i+=4){
  const k=i/4
  if(d[i+3]<205 || pele(d[i],d[i+1],d[i+2])<.88 || (regiao&&!regiao(k%w,k/w|0)))continue
  for(let c=0;c<3;c++)h[c][d[i+c]]++
  n++
 }
 function quantil(q){return h.map(a=>{let soma=0;for(let i=0;i<=255;i++){soma+=a[i];if(soma>=q*n)return i}})}
 return {n,sombra:quantil(.1),meio:quantil(.5),luz:quantil(.9)}
}
// Tabelas contínuas por canal, limitadas à faixa da pele. Preservam extremos, matiz dos óculos, ouro e textura.
export function calibrar(im,alvo,uniforme=true){
 const {data:d}=im,antes=perfil(im)
 if(antes.n<2000)throw Error('Amostra de pele insuficiente')
 const mapas=[0,1,2].map(c=>{
  const pontos=[[0,0],...['sombra','meio','luz'].map(k=>[antes[k][c],alvo[k][c]]),[255,255]]
  const arr=[]
  for(let t=0;t<=255;t++){
   let k=1;while(pontos[k][0]<t)k++
   const [x,y]=pontos[k-1],[u,v]=pontos[k]
   arr.push(limitar(y+(t-x)*(v-y)/Math.max(1,u-x)-t,-48,48))
  }
  return arr
 })
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3])continue
  const r=d[i],g=d[i+1],b=d[i+2],mix=pele(r,g,b)
  if(mix>0){
   for(let c=0;c<3;c++)d[i+c]=byte(d[i+c]+mix*mapas[c][d[i+c]])
  }else if(uniforme && b>=r && b>g && b-g<54 && r-g<30 && r>g+1){
   // Neutraliza apenas o excesso de magenta nas sombras frias de tecidos brancos e pretos.
   const diferenca=(r-g-1)*.68
   d[i]=byte(r-diferenca*.8);d[i+1]=byte(g+diferenca*.2)
  }
 }
 return {antes,depois:perfil(im)}
}