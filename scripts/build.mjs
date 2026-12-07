import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readPortfolioWorkbook} from './workbook.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function buildSite({workbookPath=path.join(root,'portfolio.xlsx'), outputDirectory=path.join(root,'dist')}={}) {
  // Validate the whole workbook before replacing any generated site files.
  const content = await readPortfolioWorkbook(workbookPath);
  const serialized = globalThis.PortfolioData.serialize(content);
  await fs.mkdir(outputDirectory,{recursive:true});
  for (const file of ['index.html','app.js','styles.css','portfolio-data.js','timeline.js']) await fs.copyFile(path.join(root,file),path.join(outputDirectory,file));
  await fs.cp(path.join(root,'assets'),path.join(outputDirectory,'assets'),{recursive:true});
  await fs.writeFile(path.join(outputDirectory,'content.js'),serialized);
  await fs.writeFile(path.join(outputDirectory,'_headers'),'/*.js\n  Cache-Control: public, max-age=0, must-revalidate\n');
  // Keep the double-clickable local preview in sync, too. This generated file
  // remains compatible with the previous plain HTML deployment.
  await fs.writeFile(path.join(root,'content.js'),serialized);
  return content;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {const content=await buildSite();console.log(`Built dist/ from portfolio.xlsx: ${content.experiences.length} experiences.`);}
  catch(error) {console.error('Website build stopped: '+error.message);process.exitCode=1;}
}
