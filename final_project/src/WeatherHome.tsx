import React,{useEffect,useState} from 'react';
import {countyNames,observationTime} from '../shared/air-quality.mjs';
import type {County} from './types';
import './weather-home.css';

type Period={start:string;end:string;description:string;min:number|null;max:number|null;pop:number|null};
type Day={date:string;description:string;min:number|null;max:number|null;pop:number|null;available:boolean};
type Weather={status:string;periods?:Period[];days?:Day[];message?:string};
const number=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const rain=(v:unknown)=>number(v)&&v>=0&&v<=100;
function time(value:string){const d=new Date(observationTime(value));return Number.isFinite(d.getTime())?d.toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Taipei'}):'—';}
function dayLabel(date:string){const d=new Date(date+'T12:00:00+08:00');return {date:d.toLocaleDateString('zh-TW',{month:'numeric',day:'numeric',timeZone:'Asia/Taipei'}),weekday:d.toLocaleDateString('zh-TW',{weekday:'short',timeZone:'Asia/Taipei'})};}
function range(p?:Pick<Period,'min'|'max'>){return p&&number(p.min)&&number(p.max)?`${p.min}–${p.max}°`:'—';}
function WeatherIcon({description='',size=36}:{description?:string;size?:number}){
 const wet=/雨|雷/.test(description),sun=/晴/.test(description),cloud=!sun||/雲|陰/.test(description);
 return <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
 {sun&&<g stroke="#ffe4a3" strokeWidth="3" strokeLinecap="round"><circle cx="27" cy="25" r="11" fill="#ffdc89" stroke="none"/>{[0,45,90,135,180,225,270,315].map(a=><path key={a} d="M27 5v4" transform={`rotate(${a} 27 25)`}/>)}</g>}
 {cloud&&<path d="M17 45a10 10 0 0 1-1-20 15 15 0 0 1 29-1 10.5 10.5 0 1 1 3 21Z" fill="#f3f8ff"/>}
 {wet&&<g stroke="#a6dfff" strokeWidth="3.5" strokeLinecap="round"><path d="m22 51-3 6m15-6-3 6m15-6-3 6"/></g>}
 </svg>;
}
export function WeatherHome({countyName,county,mode,refresh,loading,airError,onCounty,onAsk,onMap,onRefresh,load}:{countyName:string;county:County|null;mode:string;refresh:number;loading:boolean;airError:string;onCounty:(v:string)=>void;onAsk:()=>void;onMap:()=>void;onRefresh:()=>void;load:(path:string,options?:RequestInit)=>Promise<any>}){
 const [weather,setWeather]=useState<Weather|null>(null),[weatherLoading,setWeatherLoading]=useState(true),[weatherError,setWeatherError]=useState('');
 useEffect(()=>{const abort=new AbortController();setWeather(null);setWeatherLoading(true);setWeatherError('');load('weather?county='+encodeURIComponent(countyName)+'&mode='+mode+'&range=week',{signal:abort.signal}).then(data=>{if(!abort.signal.aborted)setWeather(data);}).catch(()=>{if(!abort.signal.aborted)setWeatherError('天氣資料暫時無法取得，請稍後重試。');}).finally(()=>{if(!abort.signal.aborted)setWeatherLoading(false);});return()=>abort.abort();},[countyName,mode,refresh,load]);
 const now=Date.now(),periods=weather?.status===(mode==='demo'?'demo':'live')&&Array.isArray(weather.periods)?weather.periods.filter(p=>observationTime(p.end)>observationTime(p.start)&&(mode==='demo'||observationTime(p.end)>now)).sort((a,b)=>observationTime(a.start)-observationTime(b.start)):[];
 const days=weather?.status===(mode==='demo'?'demo':'live')&&Array.isArray(weather.days)?weather.days:[];
 const temperatures=days.filter(p=>p.available&&number(p.min)&&number(p.max)&&p.min!<=p.max!).flatMap(p=>[p.min!,p.max!]);
 const rawLow=temperatures.length?Math.min(...temperatures):0,rawHigh=temperatures.length?Math.max(...temperatures):0;
 const scaleLow=rawLow===rawHigh?rawLow-1:rawLow,scaleHigh=rawLow===rawHigh?rawHigh+1:rawHigh;
 const temperatureBar=(p:Day)=>({left:`${number(p.min)?(p.min-scaleLow)/(scaleHigh-scaleLow)*100:0}%`,width:`${number(p.min)&&number(p.max)?(p.max-p.min)/(scaleHigh-scaleLow)*100:0}%`,visibility:p.available&&number(p.min)&&number(p.max)&&p.min<=p.max?'visible' as const:'hidden' as const});
 const current=periods.find(p=>observationTime(p.start)<=now&&now<observationTime(p.end))||periods[0];
 const currentNow=current&&observationTime(current.start)<=now&&now<observationTime(current.end);
 const wet=/雨|雷/.test(current?.description||''),sun=/晴/.test(current?.description||'');
 const quality=county?.aqi??null;
 const airAdvice=quality===null?'空品資料尚未齊全，出門前請再次確認。':quality>150?'空氣品質不佳，建議減少戶外活動。':quality>100?'敏感族群請減少戶外暴露，留意身體狀況。':'空品可供日常外出參考，敏感族群仍請留意身體反應。';
 const weatherAdvice=current?(number(current.pop)&&current.pop>=50&&current.pop<=100?'有降雨機會，出門記得帶傘。':rain(current.pop)?'出門前可再確認最新降雨預報。':'目前時段缺少降雨機率。'):'目前尚無可用天氣時段。';
 return <main className={'wh-home '+(wet?'wh-rainy':sun?'wh-sunny':'wh-cloudy')}>
 <div className="wh-sky" aria-hidden="true"><div/><div/><div/></div>
 <div className="wh-content">
 <div className="wh-location-bar"><span>每天出門前的一眼</span><label><span className="visually-hidden">天氣縣市</span><select aria-label="天氣縣市" value={countyName} onChange={e=>onCounty(e.target.value)}>{countyNames.map(c=><option key={c}>{c}</option>)}</select></label><button onClick={onRefresh} disabled={loading||weatherLoading} aria-label="重新整理天氣與空品">↻</button></div>
 <section className="wh-hero" aria-label={countyName+'天氣總覽'}>
 <p className="wh-kicker">WEATHER & AIR</p><h1>{countyName}</h1>
 <div className="wh-temperature" aria-live="polite">{range(current)}</div>
 <p className="wh-condition">{weatherLoading?'正在取得天氣…':current?.description||'暫無天氣資料'}</p>
 <p className="wh-highlow">{current?`${currentNow?'本時段':'接下來時段'}預報 · 最高 ${number(current.max)?current.max+'°':'—'}　最低 ${number(current.min)?current.min+'°':'—'}`:'溫度與降雨以氣象署預報為準'}</p>
 <div className="wh-hero-chips"><span>☂ 降雨 {current&&rain(current.pop)?current.pop+'%':'—'}</span><span><i style={{background:county?.grade.color||'#bccad3'}}/>AQI {quality??'—'} · {county?.grade.label||'暫無資料'}</span></div>
 </section>
 {(weatherError||airError)&&<div className="wh-error" role="alert">{weatherError}{weatherError&&airError?' ':''}{airError?'空品資料暫時無法取得，請稍後重新整理。':''}</div>}
 <div className="wh-dashboard">
 <section className="wh-glass wh-air" aria-label={countyName+'空氣品質'}><h2><span>≋</span> 空氣品質</h2><div className="wh-air-value"><strong>{quality??'—'}</strong><div><b>{county?.grade.label||'暫無資料'}</b><span>AQI · 縣市測站最高值</span></div></div><div className="wh-aqi-scale"><i style={{left:`${Math.min(100,Math.max(0,(quality??0)/300*100))}%`,visibility:quality===null?'hidden':'visible'}}/></div><p>{airAdvice}</p><button className="wh-text-button" onClick={onMap}>查看空品地圖與測站 <span>＋</span></button></section>
 <section className="wh-glass wh-forecast-list" aria-label="一週每日預報"><h2><span>▦</span> 七日溫度與降雨預報</h2>
 {temperatures.length>0&&<p className="wh-scale-label">整週溫度刻度 {rawLow}°–{rawHigh}°C</p>}
 {days.length?days.map((p,i)=><div className="wh-forecast-row" key={p.date}><div><b>{i===0?'今天':dayLabel(p.date).weekday}</b><small>{dayLabel(p.date).date}</small></div>{p.available?<WeatherIcon description={p.description}/>:<span aria-label="暫無預報">—</span>}<span>{number(p.min)?p.min+'°':'—'}</span><div className="wh-temp-track" role="img" aria-label={number(p.min)&&number(p.max)?`${p.min}–${p.max}°C`:'暫無溫度預報'}><i style={temperatureBar(p)}/></div><strong>{number(p.max)?p.max+'°':'—'}</strong><small title={rain(p.pop)?'當日時段最高降雨機率':'氣象署尚未提供此日降雨機率'}>{rain(p.pop)?'☂ '+p.pop+'%':'尚無'}</small></div>):<p className="wh-empty">{weatherLoading?'載入一週預報中…':weatherError||weather?.message||'目前沒有可用的一週預報，請稍後再試。'}</p>}
 <p className="wh-source">每日高低溫與降雨採當日可用預報彙整；降雨顯示時段最高機率。今天僅涵蓋剩餘時段，缺資料顯示「—」。{mode==='demo'?'目前為教學模擬預報。':''}</p></section>
 <section className="wh-glass wh-advice"><h2><span>✧</span> 出門小提醒</h2><h3>{wet?'帶把傘，再出發。':quality!==null&&quality>100?'出門前，多留意空氣。':'今天的行程，從這裡開始。'}</h3><p>{weatherAdvice}{airAdvice}</p><button onClick={onAsk}>問問 AI 顧問 <span>✧</span></button><small>有特定目的地、時間或活動？直接問。</small></section>
 </div>
 <footer className="wh-data-note">{mode==='demo'?'教學展示：所有數值為模擬資料':'天氣：中央氣象署 · 空品：環境部'}<span>溫度為預報範圍；AQI 為測站觀測，兩者時段不同。</span>{county?.latestTime&&<span>空品發布 {time(county.latestTime)} · 納入 {county.validCount}／{county.total} 站</span>}</footer>
 </div></main>;
}
