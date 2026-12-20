import {countyNames,observationTime} from '../shared/air-quality.mjs';
export const weeklyWeatherSource='https://opendata.cwa.gov.tw/dataset/all/F-D0047-091';
const dayMs=86400000;
const dateKey=time=>new Date(time+8*3600000).toISOString().slice(0,10);
function value(raw,min,max){if(raw===null||raw===undefined||String(raw).trim()==='')return null;const n=Number(raw);return Number.isFinite(n)&&n>=min&&n<=max?n:null;}
export function weeklyDays(periods,now=Date.now()){
 const first=Date.parse(dateKey(now)+'T00:00:00+08:00');
 return Array.from({length:7},(_,i)=>{
  const start=first+i*dayMs,end=start+dayMs;
  const matches=periods.filter(p=>observationTime(p.start)<end&&observationTime(p.end)>Math.max(start,now));
  const temperatures=key=>matches.map(p=>p[key]).filter(n=>typeof n==='number'&&Number.isFinite(n));
  const mins=temperatures('min'),maxs=temperatures('max'),pops=temperatures('pop');
  const representative=matches.find(p=>observationTime(p.start)<=start+12*3600000&&observationTime(p.end)>start+12*3600000)||matches[0];
  return {date:dateKey(start),description:representative?.description||'',min:mins.length?Math.min(...mins):null,max:maxs.length?Math.max(...maxs):null,pop:pops.length?Math.max(...pops):null,available:matches.length>0};
 });
}
export function parseWeeklyWeather(body,county){
 const groups=body.records?.Locations;
 const locations=(Array.isArray(groups)?groups:[groups]).flatMap(g=>g?.Location||[]);
 const location=locations.find(l=>l.LocationName===county);
 if(!location||!Array.isArray(location.WeatherElement))throw Error('missing county');
 const elements=location.WeatherElement;
 const times=name=>elements.find(e=>e.ElementName===name)?.Time||[];
 const at=(name,key,t)=>{
  const match=times(name).find(p=>observationTime(p.StartTime)<=observationTime(t.StartTime)&&observationTime(p.EndTime)>=observationTime(t.EndTime));
  return match?.ElementValue?.[0]?.[key];
 };
 return times('天氣現象').map(t=>({start:t.StartTime,end:t.EndTime,description:t.ElementValue?.[0]?.Weather||'',min:value(at('最低溫度','MinTemperature',t),-70,70),max:value(at('最高溫度','MaxTemperature',t),-70,70),pop:value(at('12小時降雨機率','ProbabilityOfPrecipitation',t),0,100)})).filter(p=>Number.isFinite(observationTime(p.start))&&observationTime(p.end)>observationTime(p.start));
}
export async function getWeeklyWeather(county,mode='live',{fetcher=fetch,env=process.env,now=Date.now()}={}){
 const empty=(status,message)=>({status,source:weeklyWeatherSource,periods:[],days:weeklyDays([],now),message});
 if(!countyNames.includes(county))return empty('error','請選擇有效縣市。');
 if(mode==='demo'){
  const midnight=Date.parse(dateKey(now)+'T00:00:00+08:00');
  const periods=Array.from({length:14},(_,i)=>({start:new Date(midnight+i*12*3600000).toISOString(),end:new Date(midnight+(i+1)*12*3600000).toISOString(),description:i%3?'多雲':'多雲短暫雨',min:19+i%3,max:25+i%4,pop:i%3?20:60}));
  return {status:'demo',source:'教學模擬情境',periods,days:weeklyDays(periods,now)};
 }
 if(!env.CWA_API_KEY)return empty('unconfigured','氣象署金鑰尚未設定，無法取得一週預報。');
 try{
  const url=new URL('https://opendata.cwa.gov.tw/api/v1/rest/datastore/F-D0047-091');url.search=new URLSearchParams({Authorization:env.CWA_API_KEY,LocationName:county});
  const response=await fetcher(url,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('upstream');
  const periods=parseWeeklyWeather(await response.json(),county);if(!periods.length)throw Error('empty');
  return {status:'live',source:weeklyWeatherSource,periods,days:weeklyDays(periods,now)};
 }catch{return empty('error','一週天氣預報暫時無法取得，請稍後重試。');}
}
