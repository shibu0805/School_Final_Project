import React from 'react';
import type {RunningSlots} from './types';
function clock(value:string){return new Date(value).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false});}
export function RunningSlotsPanel({comparison,aqi}:{comparison:RunningSlots;aqi:number|null}){
 const label=comparison.activityLabel||'跑步';
 return <section className="aw-running-slots" aria-label={label+'天氣候選時段'}><div className="aw-running-heading"><h3>{label}候選時段</h3><span>僅依天氣比較</span></div><p>{comparison.date} · {comparison.message}</p>
 {aqi===null?<p className="aw-running-warning">目前空品資料不足，以下天氣比較不能作為適合{label}的判定。</p>:aqi>100?<p className="aw-running-warning">目前空品需留意；即使下列天氣較理想，也不代表建議現在{label==='跑步'?'外出跑步':'進行'+label}。</p>:null}
 <div className="aw-running-grid">{comparison.candidates.map(p=><div key={p.start}><strong>{clock(p.start)}–{clock(p.end)}</strong><span>{p.description}</span><p>預報溫度 {p.min}–{p.max}°C<br/>降雨機率 {p.pop}%</p></div>)}</div>
 <p className="aw-running-limit">{comparison.limitation}</p><details><summary>時段怎麼挑選？</summary><p>{comparison.method}</p><a href={comparison.source} target="_blank" rel="noreferrer">中央氣象署每三小時天氣預報</a></details></section>;
}
