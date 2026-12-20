import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync,brotliDecompressSync} from 'node:zlib';
import {preferredEncoding,compressStatic} from '../server/static-compression.mjs';
test('依瀏覽器接受的格式壓縮，不採用明確拒絕的編碼',()=>{
 assert.equal(preferredEncoding('gzip, br'),'br');assert.equal(preferredEncoding('br;q=0, gzip;q=0.8'),'gzip');
 assert.equal(preferredEncoding('br;q=0,gzip;q=0'),null);assert.equal(preferredEncoding(''),null);assert.equal(preferredEncoding('gzip;q=0.9,br;q=0.2'),'gzip');
});
test('地圖 Brotli/gzip 壓縮可無損還原，顯著減少實際檔案傳輸',async()=>{
 const original=await readFile(new URL('../public/geo/taiwan-counties.geojson',import.meta.url));
 const br=await compressStatic(original,'br'),gz=await compressStatic(original,'gzip');
 assert.deepEqual(brotliDecompressSync(br),original);assert.deepEqual(gunzipSync(gz),original);
 assert(br.length<original.length*.35);assert(gz.length<original.length*.35);
 assert.equal(await compressStatic(original,null),original);
});
