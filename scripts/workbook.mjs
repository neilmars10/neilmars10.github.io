import ExcelJS from 'exceljs';
import {createHash} from 'node:crypto';
import '../portfolio-data.js';

const {validate, parseSkills} = globalThis.PortfolioData;
const COLUMNS = ['Title', 'Organization', 'Date', 'Description', 'Skills', 'Link', 'Publish', 'ID'];

function text(cell, label) {
  const value = cell?.value;
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value.richText) return value.richText.map(part => part.text).join('').trim();
  if (value.hyperlink) return String(value.hyperlink).trim();
  if (value.error) throw new Error(`${label}: fix the Excel error ${value.error}.`);
  throw new Error(`${label}: enter plain text rather than a formula.`);
}

function findHeaders(sheet) {
  for (let number = 1; number <= Math.min(sheet.rowCount, 30); number++) {
    const row = sheet.getRow(number), columns = new Map();
    row.eachCell({includeEmpty:false}, (cell, column) => {
      const value = typeof cell.value === 'string' ? cell.value.trim().toLowerCase() : '';
      if (COLUMNS.some(name => name.toLowerCase() === value)) {
        if (columns.has(value)) throw new Error(`Experiences row ${number}: duplicate column ${value}.`);
        columns.set(value, column);
      }
    });
    if (columns.has('title') && columns.has('skills')) {
      for (const name of COLUMNS) if (!columns.has(name.toLowerCase())) throw new Error(`Experiences is missing the ${name} column.`);
      return {number, columns};
    }
  }
  throw new Error('Experiences needs a header row with Title, Organization, Date, Description, Skills, Link, Publish, and ID.');
}

function readDate(cell, label, date1904) {
  const value = cell?.value;
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) throw new Error(`${label}: invalid date.`);
    return value.toISOString().slice(0,7);
  }
  // ExcelJS normally types date-formatted cells as Date. Preserve month semantics
  // for a real Excel date serial even if a workbook editor removed its formatting.
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 1 || value > 146097) throw new Error(`${label}: enter an Excel date or YYYY-MM.`);
    const epoch = date1904 ? Date.UTC(1904,0,1) : Date.UTC(1899,11,30);
    return new Date(epoch + value * 86400000).toISOString().slice(0,7);
  }
  const result = text(cell,label);
  if (result && !/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(result)) throw new Error(`${label}: use YYYY-MM, a real Excel date, or leave it blank.`);
  return result;
}

export function extractPortfolio(workbook) {
  const sheet = workbook.getWorksheet('Experiences'), profileSheet = workbook.getWorksheet('Profile');
  if (!sheet || !profileSheet) throw new Error('The workbook must have Experiences and Profile tabs.');
  const profile = {};
  for (let number = 1; number <= profileSheet.rowCount; number++) {
    const row = profileSheet.getRow(number);
    const label = typeof row.getCell(2).value === 'string' ? row.getCell(2).value.trim().toLowerCase() : '';
    if (label === 'name') profile.name = text(row.getCell(3), `Profile C${number}`);
    if (label === 'introduction') profile.intro = text(row.getCell(3), `Profile C${number}`);
  }
  const header = findHeaders(sheet), experiences = [], ids = new Set();
  for (let number = header.number + 1; number <= sheet.rowCount; number++) {
    const row = sheet.getRow(number), cell = name => row.getCell(header.columns.get(name.toLowerCase()));
    const location = `Experiences row ${number}`;
    const fields = Object.fromEntries(['Title','Organization','Description','Skills','Link','ID'].map(name => [name.toLowerCase(),text(cell(name),`${location}, ${name}`)]));
    if (!Object.values(fields).some(Boolean) && !cell('Date').value) continue;
    const publish = text(cell('Publish'),`${location}, Publish`).toLowerCase();
    if (['no','false','0'].includes(publish)) continue;
    if (publish && !['yes','true','1'].includes(publish)) throw new Error(`${location}: Publish must be Yes or No.`);
    if (!fields.title) throw new Error(`${location}: add a Title, or delete the unused row.`);
    const date = readDate(cell('Date'),`${location}, Date`,!!workbook.properties?.date1904);
    let skills;
    try {skills = parseSkills(fields.skills);} catch (error) {throw new Error(`${location}, Skills: ${error.message}`);}
    const digest = createHash('sha256').update(JSON.stringify([fields.title,fields.organization,date])).digest('hex').slice(0,12);
    const id = fields.id || 'experience-' + digest;
    if (ids.has(id)) throw new Error(`${location}: duplicate experience. Give copied rows distinct titles or IDs.`);
    ids.add(id);
    const entry = {id,title:fields.title,organization:fields.organization,date,description:fields.description,skills,link:fields.link};
    try {validate({version:1,profile,experiences:[entry]});} catch(error) {throw new Error(`${location}: ${error.message.replace(/^Row 1: /,'')}`);}
    experiences.push(entry);
  }
  return validate({version:1,profile,noticeDismissed:false,experiences});
}

export async function readPortfolioWorkbook(filename) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filename);
  return extractPortfolio(workbook);
}
