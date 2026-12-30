import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
export const visuais=['00','01','02','03','04','05','06'], chaves=['00','skirt','bodice','necklace','crown','cape','06']
export const poses=['idle-01','idle-02','idle-03','idle-04','run-01','run-02','run-03','run-04','run-05','run-06','jump','fall','skid','land','hurt','celebrate-01','celebrate-02','celebrate-03','celebrate-04']
export const unicas=poses.filter(p=>p!=='idle-04')
export const pasta=v=>v==='00'||v==='06'?v:'camadas/'+chaves[+v]
export const fonte=(v,p='idle-01')=>'../fafaz-assets/'+v+'-'+p+'.png'
export const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
export const original=(v,p)=>p==='idle-01'||(v==='00'&&p==='idle-02')
export const alias=p=>p==='idle-04'?'idle-01':p
export const nome=(v,p)=>v+'/'+alias(p)+'.png'
export function gravar(path,data){
 fs.mkdirSync(dirname(path),{recursive:true})
 fs.writeFileSync(path+'.tmp',JSON.stringify(data,null,2)+'\n')
 fs.renameSync(path+'.tmp',path)
}
export function checar(){
 const originais={}
 for (const [,hash,n] of fs.readFileSync('../fafaz-assets/fafaz-codex.md','utf8').matchAll(/([0-9a-f]{64})  (\d\d-idle-\d\d.png)/g)) {
   if(sha('../fafaz-assets/'+n)!==hash) throw Error(n+' diverge da referência')
   originais[n]=hash
 }
 if (Object.keys(originais).length!==8) throw Error('Referências incompletas')
 return originais
}
export function iniciar(){
 const originais=checar()
 const quadros=visuais.flatMap(visual=>poses.map(pose=>{
  const caminho=nome(visual,pose)
  const origem=pose==='idle-04'?'repetição':original(visual,pose)?fonte(visual,pose):null
  return {visual,pose,origem,estado:'pendente',arquivos:{},revisao:{},tentativas:[],...(pose==='idle-04'?{apontaPara:caminho}:{})}
 }))
 return {etapa:'B',gerador:'$imagegen integrado',originais,quadros}
}
const estado='progresso.json'
export function ler(){return fs.existsSync(estado)?JSON.parse(fs.readFileSync(estado,'utf8')):iniciar()}
export const item=(d,v,p)=>d.quadros.find(q=>q.visual===v&&q.pose===p)
export function salvar(d){
 d.atualizado=new Date().toISOString()
 d.resumo={combinacoes:d.quadros.length,porEstado:{},matrizes:0,geracoesSelecionadas:0,referenciasUsadas:0,repeticoesValidadas:0,tentativas:0}
 for(const q of d.quadros){
   const r=d.resumo
   r.porEstado[q.estado]=(r.porEstado[q.estado]||0)+1
   r.tentativas+=q.tentativas.length
   if(q.pose==='idle-04'){if(q.estado==='validado')r.repeticoesValidadas++;continue}
   if(q.arquivos.matriz){r.matrizes++;if(q.origem?.startsWith('../'))r.referenciasUsadas++;else if(q.origem?.startsWith('imagegen'))r.geracoesSelecionadas++}
 }
 gravar(estado,d)
}
if (resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const d=ler()
 const [op,v,p,arg]=process.argv.slice(2)
 const q=item(d,v,p)
 if(op==='iniciar'){
   checar()
   for (const pose of ['idle-01','idle-02']){
     const f=item(d,'00',pose)
     const path='matrizes/'+nome('00',pose)
     fs.mkdirSync('matrizes/00',{recursive:true})
     if(!fs.existsSync(path))fs.copyFileSync(f.origem,path,fs.constants.COPYFILE_EXCL)
     if(sha(path)!==sha(f.origem))throw Error('Cópia divergente')
     f.arquivos.matriz=path
     if(f.estado==='pendente'){
      f.estado='matriz conferida'
      f.revisao.matriz=pose==='idle-01'?'Referência aprovada. Rosto, camisa, mãos e solas completos.':'Inspiração sutil, ombros sobem, pés no lugar. Referência aprovada.'
     }
   }
 }else if(op==='pedido'){
   if(!q||q.pose==='idle-04')throw Error('Identificação inválida')
   const a=JSON.parse(fs.readFileSync(arg,'utf8'))
   q.tentativas.push({...a,inicio:new Date().toISOString(),resultado:'em geração'})
   q.estado='em geração'
 }else if(op==='receber'){
   const t=q.tentativas.at(-1),file='geracoes/'+v+'/'+p+'-'+String(q.tentativas.length).padStart(2,'0')+'.png'
   fs.mkdirSync(dirname(file),{recursive:true})
   fs.copyFileSync(arg,file,fs.constants.COPYFILE_EXCL)
   Object.assign(t,{fim:new Date().toISOString(),arquivo:file,sha256:sha(file),resultado:'aguarda inspeção'})
   q.estado='aguarda inspeção'
   console.log(file)
 }else if(op==='falha'||op==='rejeitar'){
   Object.assign(q.tentativas.at(-1),{fim:new Date().toISOString(),resultado:op==='falha'?'falha':'rejeitada',motivo:arg})
   q.estado='pendente'
 }else if(op==='escolher'){
   const t=q.tentativas.at(-1)
   if(!t.arquivo)throw Error('Sem arquivo')
   t.resultado='selecionada'
   q.estado='arte conferida'
   q.origem='imagegen • '+t.arquivo
   q.arquivos.arte=t.arquivo
   q.revisao.arte=arg
 }else if(op==='resumo'){console.log(d.resumo);process.exit(0)}
 else throw Error('Operação inválida')
 salvar(d)
}