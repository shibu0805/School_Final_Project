import {gzip,brotliCompress,constants} from 'node:zlib';
import {promisify} from 'node:util';
const zip=promisify(gzip),brotli=promisify(brotliCompress);
export function preferredEncoding(header=''){
 const options=new Map(String(header).split(',').map(part=>{const [name,...params]=part.trim().toLowerCase().split(';');const q=params.find(p=>p.trim().startsWith('q='));const quality=q?Number(q.trim().slice(2)):1;return [name,Number.isFinite(quality)&&quality>=0&&quality<=1?quality:0];}));
 const available=['br','gzip'].map(name=>({name,q:options.get(name)??options.get('*')??0})).filter(o=>o.q>0).sort((a,b)=>b.q-a.q);
 return available[0]?.name||null;
}
export async function compressStatic(body,encoding){
 if(encoding==='br')return brotli(body,{params:{[constants.BROTLI_PARAM_QUALITY]:5}});
 if(encoding==='gzip')return zip(body,{level:6});
 return body;
}
