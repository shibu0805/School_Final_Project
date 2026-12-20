import {useEffect,useState} from 'react';
import {countyNames} from '../shared/air-quality.mjs';
export type Page='weather'|'map'|'advisor'|'research';
const routes:Record<Page,string>={weather:'#weather',map:'#map',advisor:'#ask',research:'#research'};
export function pageFromHash():Page{return (Object.keys(routes) as Page[]).find(p=>routes[p]===window.location.hash)||'weather';}
export function useAppPage(){
 const [page,setPage]=useState<Page>(pageFromHash);
 useEffect(()=>{const sync=()=>setPage(pageFromHash());window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);},[]);
 function navigate(next:Page){setPage(next);if(window.location.hash!==routes[next])window.location.hash=routes[next];}
 return [page,navigate] as const;
}
export function savedCounty():string{try{const county=localStorage.getItem('airwise-county');if(countyNames.includes(county||''))return county!;}catch{}return '臺北市';}
