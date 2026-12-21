import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDetailedWeather,selectRunningSlots,getDetailedWeather,asksRunningTime,validateRunningSlots} from '../server/running-slots.mjs';
import {runAgent,parseIntent,validate_response} from '../server/agent.mjs';
import {isAirQualityMessage} from '../shared/message-intent.mjs';
import {targetDate} from '../server/forecast.mjs';
const now=Date.parse('2026-12-19T10:15:00+08:00');
const profile={county:'臺中市',time:'今天',activity:'跑步',activitySource:'explicit'};
const period=(start,end,pop=10,min=18,max=23)=>({start,end,pop,min,max,description:'多雲',wind:2});
const at=(hour)=>`2026-12-19T${String(hour).padStart(2,'0')}:00:00+08:00`;
function body(date,county='臺中市'){
 const times=[6,9,12,15,18].map(h=>({start:`${date}T${String(h).padStart(2,'0')}:00:00+08:00`,end:`${date}T${String(h+3).padStart(2,'0')}:00:00+08:00`}));
 const interval=(ElementName,key,v)=>({ElementName,Time:times.map(t=>({StartTime:t.start,EndTime:t.end,ElementValue:[{[key]:v}]}))});
 return {records:{Locations:[{Location:[{LocationName:county,WeatherElement:[interval('天氣現象','Weather','多雲'),interval('3小時降雨機率','ProbabilityOfPrecipitation','0'),{ElementName:'溫度',Time:times.map(t=>({DataTime:t.start,ElementValue:[{Temperature:'21'}]}))}]}]}]}};
}
test('依降雨與氣溫排序，只提供今天未過期且不重疊的天氣候選',()=>{
 const weather={status:'live',periods:[period(at(6),at(9)),period(at(9),at(12)),period(at(12),at(15),70),period(at(15),at(18),0),period(at(18),at(21),0,19,21)]};
 const result=selectRunningSlots(weather,profile,now);
 assert.equal(result.scope,'weather_only');assert.equal(result.best,null);assert.equal(result.candidates.length,2);
 assert.equal(result.candidates[0].forecastStart,at(18));assert.equal(result.candidates[1].forecastStart,at(15));
 assert(result.candidates.every(p=>Date.parse(p.start)>now));assert.match(result.limitation,/即時 AQI/);
 const remaining=selectRunningSlots({status:'live',periods:[period(at(9),at(12))]},profile,now);assert.equal(remaining.candidates[0].start,'2026-12-19T03:00:00.000Z');
});
test('晚間、明天、缺值、高溫、雷雨、超出三小時資料不勉強推薦',()=>{
 for(const p of [period(at(12),at(15),null),period(at(12),at(15),0,null),period(at(12),at(15),0,29,34),{...period(at(12),at(15)),description:'雷陣雨'},period(at(12),at(18)),{...period(at(12),at(15)),wind:10}])assert.equal(selectRunningSlots({status:'live',periods:[p]},profile,now).candidates.length,0);
 assert.equal(selectRunningSlots({status:'live',periods:[period(at(15),at(18))]},{...profile,timeDetail:'晚上'},now).candidates.length,0);
 assert.equal(selectRunningSlots({status:'live',periods:[period(at(15),at(18))]},{...profile,time:'明天'},now).candidates.length,0);
 assert.equal(selectRunningSlots({status:'live',periods:[period(at(18),at(21))]},profile,Date.parse(at(22))).candidates.length,0);
});
test('官方資料按時段對齊溫度與降雨，零值保留；模式失敗不補造預報',async()=>{
 const fixture=body('2026-12-19');const periods=parseDetailedWeather(fixture,'臺中市');assert.equal(periods[0].pop,0);assert.equal(periods[0].min,21);
 fixture.records.Locations[0].Location[0].WeatherElement[1].Time[0].ElementValue[0].ProbabilityOfPrecipitation='-';assert.equal(parseDetailedWeather(fixture,'臺中市')[0].pop,null);
 assert.equal((await getDetailedWeather('臺中市','live',{env:{}})).status,'unconfigured');assert.equal((await getDetailedWeather('臺中市','demo')).periods.length,0);
});
test('只有明確跑步或沿用跑步的時段問題啟用，候選不可脫離原始證據',()=>{
 assert(asksRunningTime('今天幾點適合去跑步',profile));assert(!asksRunningTime('台中天氣怎麼樣',profile));assert(!asksRunningTime('今天幾點出門',{...profile,activitySource:'unspecified'}));
 const weather={status:'live',periods:[period(at(15),at(18))]},result=selectRunningSlots(weather,profile,now);assert(validateRunningSlots(result,weather,profile));
 const forged=structuredClone(result);forged.candidates[0].start=at(14);assert(!validateRunningSlots(forged,weather,profile));
});
test('顧問串接三小時預報，空品離線仍可提供明確標示的天氣比較',async t=>{
 const previous=process.env.CWA_API_KEY;process.env.CWA_API_KEY='test';t.after(()=>{if(previous===undefined)delete process.env.CWA_API_KEY;else process.env.CWA_API_KEY=previous;});
 const tomorrow=targetDate({time:'明天'});t.mock.method(globalThis,'fetch',async url=>{if(String(url).includes('F-D0047-089'))return {ok:true,json:async()=>body(tomorrow)};throw Error('offline');});
 const result=await runAgent({message:'明天台中幾點適合去跑步？',profile:{},mode:'live',provider:'rules'});
 assert.equal(result.comparison.scope,'weather_only');assert.equal(result.comparison.candidates.length,2);assert.equal(result.validation.passed,true);assert.match(result.reply,/僅依天氣/);assert.equal(result.summary.aqi,null);
 assert(result.trace.some(t=>t.name==='get_detailed_weather'));assert(!result.bestTime);
 const forged=structuredClone(result);forged.comparison.candidates[0].pop=99;assert.equal(validate_response(forged,result.station,result.details.airForecast).passed,false);
});
test('截圖追問「那幾點去運動比較好呢」辨識一般活動，不自行加入跑步',async t=>{
 const previous=process.env.CWA_API_KEY;process.env.CWA_API_KEY='test';t.after(()=>{if(previous===undefined)delete process.env.CWA_API_KEY;else process.env.CWA_API_KEY=previous;});
 const context={county:'臺中市',time:'明天',activity:'其他戶外活動',activitySource:'unspecified'};
 const message='那幾點去運動比較好呢',parsed=parseIntent(message,context);
 assert.equal(parsed.activity,'其他戶外活動');assert.equal(parsed.activitySource,'explicit');assert.equal(parsed.time,'明天');
 t.mock.method(globalThis,'fetch',async url=>{if(String(url).includes('F-D0047-089'))return {ok:true,json:async()=>body(targetDate(context))};throw Error('offline');});
 const result=await runAgent({message,profile:context,mode:'live',provider:'rules'});
 assert.equal(result.comparison.candidates.length,2);assert.equal(result.comparison.activityLabel,'戶外活動');assert.equal(result.validation.passed,true);
 assert.match(result.reply,/戶外活動時段（僅依天氣）/);assert.doesNotMatch(result.reply,/跑步/);
});
test('簡短時段追問沿用已確認活動；否定或室內運動不套用戶外跑步時段',()=>{
 const context={...profile,time:'明天'};
 for(const message of ['那幾點呢','那什麼時候比較好呢','那幾點去運動比較好呢']){
  assert(isAirQualityMessage(message,context));const parsed=parseIntent(message,context);
  assert.equal(parsed.activity,'跑步');assert.equal(parsed.activitySource,'inherited');assert.equal(parsed.time,'明天');
 }
 for(const message of ['那不要運動呢','那室內運動呢'])assert.equal(parseIntent(message,context).activitySource,'unspecified');
});
test('完整對話：問逛街後直接問「幾點適合」，保留活動與日期並產生時段',async t=>{
 const previous=process.env.CWA_API_KEY;process.env.CWA_API_KEY='test';t.after(()=>{if(previous===undefined)delete process.env.CWA_API_KEY;else process.env.CWA_API_KEY=previous;});
 const first=await runAgent({message:'明天台中適合逛街嗎',profile:{},mode:'demo',provider:'rules'});
 assert.equal(first.profile.activitySource,'explicit');assert.equal(first.profile.activity,'其他戶外活動');
 t.mock.method(globalThis,'fetch',async url=>{if(String(url).includes('F-D0047-089'))return {ok:true,json:async()=>body(targetDate(first.profile))};throw Error('offline');});
 for(const message of ['幾點適合','幾點比較適合','那幾點適合呢','什麼時候去比較好','哪個時段比較好']){
  assert(isAirQualityMessage(message,first.profile),message);
  const result=await runAgent({message,profile:first.profile,mode:'live',provider:'rules'});
  assert.equal(result.profile.time,'明天',message);assert.equal(result.profile.county,'臺中市',message);assert.equal(result.profile.activitySource,'inherited',message);
  assert.equal(result.comparison.scope,'weather_only',message);assert.equal(result.comparison.candidates.length,2,message);assert.equal(result.validation.passed,true,message);assert.doesNotMatch(result.reply,/跑步/);
 }
 assert.equal(isAirQualityMessage('幾點股市開盤',first.profile),false);
 const unknown=parseIntent('幾點適合',{county:'臺中市',activitySource:'unspecified'});assert.equal(unknown.activitySource,'unspecified');
});
