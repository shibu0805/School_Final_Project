import {observationTime,countyNames} from '../shared/air-quality.mjs';
import {targetDate} from './forecast.mjs';
export const detailedWeatherSource='https://opendata.cwa.gov.tw/dataset/all/F-D0047-089';
const hour=3600000;
const numeric=(v,min,max)=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null;
export function asksRunningTime(message,profile){return /幾點|什麼時候|何時|時段|時間|早上|下午|晚上|傍晚/.test(message)&&['跑步','慢跑'].includes(profile.activity)&&['explicit','inherited'].includes(profile.activitySource);}
export function asksActivityTime(message,profile){return asksRunningTime(message,profile)||/幾點|什麼時候|何時|時段|時間|早上|下午|晚上|傍晚/.test(message)&&profile.activity==='其他戶外活動'&&['explicit','inherited'].includes(profile.activitySource);}
export function parseDetailedWeather(body,county){
 const raw=body.records?.Locations,groups=Array.isArray(raw)?raw:[raw];
 const location=groups.flatMap(g=>g?.Location||[]).find(l=>l.LocationName===county);
 if(!Array.isArray(location?.WeatherElement))throw Error('missing county');
 const times=name=>location.WeatherElement.find(e=>e.ElementName===name)?.Time||[];
 const at=(name,key,start,end)=>{
  const t=times(name).find(t=>observationTime(t.StartTime)<=start&&observationTime(t.EndTime)>=end);
  return t?.ElementValue?.[0]?.[key];
 };
 return times('天氣現象').flatMap(t=>{
  const start=observationTime(t.StartTime),end=observationTime(t.EndTime);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>3*hour)return [];
  const points=times('溫度').filter(p=>observationTime(p.DataTime)>=start&&observationTime(p.DataTime)<end);
  const values=points.map(p=>numeric(p.ElementValue?.[0]?.Temperature,-70,70));
  // A missing temperature sample must not be interpolated into a complete forecast.
  const complete=points.length>0&&values.every(v=>v!==null)&&observationTime(points[0].DataTime)===start;
  const wind=times('風速').find(p=>observationTime(p.DataTime)===start);
  return [{start:t.StartTime,end:t.EndTime,description:t.ElementValue?.[0]?.Weather||'',min:complete?Math.min(...values):null,max:complete?Math.max(...values):null,pop:numeric(at('3小時降雨機率','ProbabilityOfPrecipitation',start,end),0,100),wind:numeric(wind?.ElementValue?.[0]?.WindSpeed,0,100)}];
 });
}
export async function getDetailedWeather(county,mode='live',{env=process.env,fetcher=fetch}={}){
 const empty=(status,message)=>({status,source:detailedWeatherSource,periods:[],message});
 if(mode==='demo')return empty('unavailable','教學模式未提供跑步時段預報，請切換官方資料。');
 if(!countyNames.includes(county))return empty('error','請先選擇縣市。');
 if(!env.CWA_API_KEY)return empty('unconfigured','尚未設定氣象署金鑰，無法比較跑步時段。');
 try{
  const url=new URL('https://opendata.cwa.gov.tw/api/v1/rest/datastore/F-D0047-089');url.search=new URLSearchParams({Authorization:env.CWA_API_KEY,LocationName:county});
  const response=await fetcher(url,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('upstream');
  const periods=parseDetailedWeather(await response.json(),county);if(!periods.length)throw Error('no periods');
  return {status:'live',source:detailedWeatherSource,periods};
 }catch{return empty('error','每三小時天氣預報暫時無法取得，無法可靠比較跑步時段。');}
}
export function selectRunningSlots(weather,profile,now=Date.now()){
 const activityLabel=['跑步','慢跑'].includes(profile.activity)?'跑步':'戶外活動';
 const date=targetDate(profile,now),dayStart=Date.parse(date+'T00:00:00+08:00');
 const detail=profile.timeDetail||'';
 const [from,to]=/早上|上午/.test(detail)?[6,12]:/中午/.test(detail)?[12,14]:/下午/.test(detail)?[12,18]:/傍晚/.test(detail)?[16,19]:/晚上/.test(detail)?[18,21]:[6,21];
 const base={status:'unavailable',scope:'weather_only',activityLabel,date,evaluatedAt:now,source:detailedWeatherSource,candidates:[],best:null,
  method:'依降雨機率較低、氣溫接近舒適範圍排序；僅比較完整資料中氣溫介於 12–28°C、降雨不高於 30%、已知風速不高於 8 m/s 且無雷雨的時段。這是本工具的篩選偏好，並非官方運動安全標準；比較範圍為 06:00–21:00。',
  limitation:`僅依天氣挑選候選時段，沒有逐時空品預報，也未納入日照、濕度、路線照明與個人體能，不能保證適合${activityLabel}；出發前務必確認所在地即時 AQI。`};
 if(weather?.status!=='live')return {...base,message:weather?.message||'未取得每三小時天氣預報，無法推薦候選時段。'};
 const valid=(weather.periods||[]).flatMap(p=>{
  const s=observationTime(p.start),e=observationTime(p.end);
  if(!Number.isFinite(s)||!Number.isFinite(e)||e<=s||e-s>3*hour)return [];
  const start=Math.max(s,dayStart+from*hour,Math.ceil(now/hour)*hour),end=Math.min(e,dayStart+to*hour);
  if(end-start<hour||![p.min,p.max,p.pop].every(v=>typeof v==='number'&&Number.isFinite(v))||p.min>p.max||p.min<12||p.max>28||p.pop<0||p.pop>30||/雷|豪雨|大雨/.test(p.description||'')||(p.wind!==null&&p.wind!==undefined&&p.wind>8))return [];
  const score=p.pop*2+Math.abs((p.min+p.max)/2-20);
  return [{start:new Date(start).toISOString(),end:new Date(end).toISOString(),forecastStart:p.start,forecastEnd:p.end,min:p.min,max:p.max,pop:p.pop,description:p.description,score}];
 }).sort((a,b)=>a.score-b.score||observationTime(a.start)-observationTime(b.start));
 const candidates=[];
 for(const p of valid)if(!candidates.some(c=>observationTime(p.start)<observationTime(c.end)&&observationTime(p.end)>observationTime(c.start))){candidates.push(p);if(candidates.length===2)break;}
 return {...base,status:candidates.length?'weather_candidates':'unavailable',candidates,message:candidates.length?`以下是依天氣比較的${activityLabel}候選時段。`:'指定日期或時段沒有符合篩選條件且資料完整的候選區間；不勉強推薦。'};
}
function clock(time){return new Date(time).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false});}
export function runningSlotsText(comparison){
 if(!comparison)return '';
 const slots=comparison.candidates.map(p=>`${clock(p.start)}–${clock(p.end)}（${p.min}–${p.max}°C，降雨機率 ${p.pop}%）`).join('、');
 return `${comparison.date} ${comparison.activityLabel||'跑步'}時段（僅依天氣）：${slots||comparison.message}。${comparison.limitation}`;
}
export function validateRunningSlots(comparison,weather,profile){
 if(!comparison||comparison.scope!=='weather_only')return true;
 const expected=selectRunningSlots(weather,profile,comparison.evaluatedAt);
 return comparison.date===expected.date&&comparison.source===expected.source&&comparison.activityLabel===expected.activityLabel&&JSON.stringify(comparison.candidates)===JSON.stringify(expected.candidates);
}
