import fs from 'node:fs'
import {ler,unicas,nome,alias} from './estado.mjs'
import {abrir,png,fundo,por,reduzir} from './png.mjs'
const [modo,visual,l,n,...quais]=process.argv.slice(2)
const w=Number(l),h=w*1.5,colunas=Number(n),lista=[]
for(const v of visual.split(','))for(const p of quais.length?quais:unicas){
 const f=(modo==='m'?'matrizes/':modo==='c'?'conferencia/compostos/':modo==='j'?'conferencia/jogo/':modo+'/')+nome(v,p)
 if(fs.existsSync(f))lista.push(f)
}
if(!lista.length)throw Error('Sem quadros')
const img=fundo(w*colunas,h*Math.ceil(lista.length/colunas))
for(const [idx,f] of lista.entries()){
 const im=abrir(f),esc=w/im.width,x=(idx%colunas)*w,y=Math.floor(idx/colunas)*h
 if(idx%2)por(img,fundo(w,h,[31,36,49]),x,y)
 if(esc<1)por(img,reduzir(im,w,h,esc,0,0),x,y)
 else por(img,im,x,y,esc)
}
png('ferramentas/tmp/painel.png',img)
console.log(lista.join(' '))