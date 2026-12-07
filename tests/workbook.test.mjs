import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ExcelJS from 'exceljs';
import {extractPortfolio,readPortfolioWorkbook} from '../scripts/workbook.mjs';

const filename=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../portfolio.xlsx');
async function load() {const workbook=new ExcelJS.Workbook();await workbook.xlsx.readFile(filename);return workbook;}

test('saved workbook preserves the four published experiences, profile, real dates, and source links',async()=>{
  const content=await readPortfolioWorkbook(filename);
  assert.equal(content.profile.name,'Neil Marquez');
  assert.deepEqual(content.experiences.map(e=>e.id),['mit-education','balloon-project','matlab-certification','languages']);
  assert.equal(content.experiences[1].date,'2025-12');
  assert.equal(content.experiences[2].date,'2024-05');
  assert.equal(content.experiences[0].date,'');
  assert.equal(content.experiences[3].skills.length,3);
  assert.equal(content.experiences[1].link,'https://www.linkedin.com/in/neilmarquez');
});

test('editing a row changes published content and retains its stable ID',async()=>{
  const workbook=await load(),sheet=workbook.getWorksheet('Experiences');
  sheet.getCell('B8').value='Updated balloon project';
  sheet.getCell('E8').value='Updated contribution.';
  sheet.getCell('F8').value='Aerospace / Flight projects / High-altitude balloons; Computing / Programming / MATLAB';
  const entry=extractPortfolio(workbook).experiences.find(e=>e.id==='balloon-project');
  assert.equal(entry.title,'Updated balloon project');assert.equal(entry.description,'Updated contribution.');
  assert.deepEqual(entry.skills,['Aerospace / Flight projects / High-altitude balloons','Computing / Programming / MATLAB']);
});

test('new rows outside the initial Excel table work and receive IDs that survive sorting',async()=>{
  const workbook=await load(),sheet=workbook.getWorksheet('Experiences');
  const row=['Independent project','MIT','2026-12','A new contribution.','Engineering / Design / CAD; Computing / Programming / MATLAB','','Yes',''];
  row.forEach((value,index)=>sheet.getRow(12).getCell(index+2).value=value);
  const first=extractPortfolio(workbook).experiences.at(-1);
  assert.equal(first.title,'Independent project');assert.match(first.id,/^experience-[a-f0-9]{12}$/);
  row.forEach((value,index)=>sheet.getRow(18).getCell(index+2).value=value);
  row.forEach((_,index)=>sheet.getRow(12).getCell(index+2).value=null);
  assert.equal(extractPortfolio(workbook).experiences.at(-1).id,first.id);
});

test('Publish No excludes a row while preserving it in Excel',async()=>{
  const workbook=await load(),sheet=workbook.getWorksheet('Experiences');
  sheet.getCell('H8').value='No';
  assert.equal(extractPortfolio(workbook).experiences.length,3);
  assert.equal(sheet.getCell('B8').value,'High-Altitude Balloon');
});

test('date input accepts typed Excel dates and YYYY-MM, and rejects invalid months',async()=>{
  const workbook=await load(),sheet=workbook.getWorksheet('Experiences');
  sheet.getCell('D8').value=new Date('2026-07-15T00:00:00Z');assert.equal(extractPortfolio(workbook).experiences[1].date,'2026-07');
  sheet.getCell('D8').value='2026-09';assert.equal(extractPortfolio(workbook).experiences[1].date,'2026-09');
  sheet.getCell('D8').value='2026-13';assert.throws(()=>extractPortfolio(workbook),/Experiences row 8, Date/);
});

test('incomplete rows and unsafe links stop the build with their worksheet location',async()=>{
  const workbook=await load(),sheet=workbook.getWorksheet('Experiences');
  sheet.getCell('F8').value='';assert.throws(()=>extractPortfolio(workbook),/Experiences row 8, Skills/);
  sheet.getCell('F8').value='Aerospace / AeroAstro';sheet.getCell('G8').value='javascript:alert(1)';
  assert.throws(()=>extractPortfolio(workbook),/Experiences row 8.*https/);
});

test('accidentally copied IDs are rejected',async()=>{
  const workbook=await load();workbook.getWorksheet('Experiences').getCell('I8').value='mit-education';
  assert.throws(()=>extractPortfolio(workbook),/Experiences row 8: duplicate/);
});
