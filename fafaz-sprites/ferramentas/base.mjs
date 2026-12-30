import {ler,salvar,item,fonte,nome,sha,unicas} from './estado.mjs'
import {abrir,png,caixa,limpar} from './png.mjs'
import {perfil,calibrar} from './paleta.mjs'
const d=ler()
const v=process.argv[2]||'00'
if(!['00','06'].includes(v))throw Error('Use 00 ou 06')
const inicial=abrir(fonte(v)),alvo=perfil(inicial)
const quais=process.argv.slice(3)
for(const p of quais.length?quais:unicas){
 const q=item(d,v,p)
 if(!q.arquivos.arte)continue
 const i=abrir(q.arquivos.arte)
 if(i.width!==1024||i.height!==1536)throw Error('Dimensões divergentes')
 limpar(i)
 const amostra=calibrar(i,alvo,v==='00')
 if(p==='idle-03' && v==='00'){
   // Trava no corpo do repouso aprovado abaixo do pescoço.
   for(let y=247;y<1536;y++){
    for(let x=0;x<1024;x++){
     const k=4*(y*1024+x)
     if(y>=310||x<430||x>645)i.data.writeUInt32LE(inicial.data.readUInt32LE(k),k)
    }
   }
 }
 const path='matrizes/'+nome(v,p)
 png(path,i)
 q.arquivos.matriz=path
 q.paleta={referencia:fonte(v),alvo,antes:amostra.antes,depois:perfil(i)}
 q.shaMatriz=sha(path)
 q.estado='aguarda conferência da matriz'
 console.log(p,caixa(i),q.paleta.antes.meio,'=>',q.paleta.depois.meio)
 salvar(d)
}