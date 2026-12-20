import test from 'node:test';
import assert from 'node:assert/strict';
import {getWeeklyWeather,parseWeeklyWeather,weeklyDays} from '../server/weekly-weather.mjs';
const now=Date.parse('2026-11-28T10:00:00+08:00');
const period=(start,end,min,max,pop)=>({start,end,min,max,pop,description:'多雲'});
test('一週彙整依臺灣日期合併日夜、跨午夜與降雨，保留缺資料日期',()=>{
 const days=weeklyDays([
  period('2026-11-28T06:00:00+08:00','2026-11-28T18:00:00+08:00',18,25,0),
  period('2026-11-28T18:00:00+08:00','2026-11-29T06:00:00+08:00',16,21,60),
  period('2026-11-29T06:00:00+08:00','2026-11-29T18:00:00+08:00',19,27,null)
 ],now);
 assert.equal(days.length,7);assert.equal(days[0].date,'2026-11-28');assert.equal(days[6].date,'2026-12-04');
 assert.deepEqual([days[0].min,days[0].max,days[0].pop],[16,25,60]);
 assert.deepEqual([days[1].min,days[1].max,days[1].pop],[16,27,60]);
 assert.deepEqual([days[2].available,days[2].min,days[2].pop],[false,null,null]);
});
test('一週官方格式依時間對齊欄位，零降雨與負溫不當缺值',()=>{
 const start='2026-11-28T06:00:00+08:00',end='2026-11-28T18:00:00+08:00';
 const element=(ElementName,key,v)=>({ElementName,Time:[{StartTime:start,EndTime:end,ElementValue:[{[key]:v}]}]});
 const body={records:{Locations:[{Location:[{LocationName:'臺北市',WeatherElement:[element('天氣現象','Weather','晴'),element('最低溫度','MinTemperature','-2'),element('最高溫度','MaxTemperature','5'),element('12小時降雨機率','ProbabilityOfPrecipitation','0')]}]}]}};
 const periods=parseWeeklyWeather(body,'臺北市');assert.equal(periods[0].min,-2);assert.equal(periods[0].pop,0);
 body.records.Locations[0].Location[0].WeatherElement[3].Time[0].ElementValue[0].ProbabilityOfPrecipitation='-';
 assert.equal(parseWeeklyWeather(body,'臺北市')[0].pop,null);assert.throws(()=>parseWeeklyWeather(body,'宜蘭縣'));
});
test('金鑰缺失或官方失敗時不補造一週天氣',async()=>{
 const missing=await getWeeklyWeather('臺北市','live',{env:{},now});assert.equal(missing.status,'unconfigured');assert.equal(missing.days.length,7);assert(missing.days.every(d=>d.pop===null&&!d.available));
 const failed=await getWeeklyWeather('臺北市','live',{env:{CWA_API_KEY:'test'},now,fetcher:async()=>({ok:false})});assert.equal(failed.status,'error');assert.equal(failed.periods.length,0);
});
test('教學模式提供七天並清楚標示為模擬',async()=>{
 const result=await getWeeklyWeather('臺北市','demo',{now});assert.equal(result.status,'demo');assert.equal(result.days.length,7);assert(result.days.every(d=>d.available));
});
