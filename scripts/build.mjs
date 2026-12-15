import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require=createRequire(import.meta.url);
export async function buildSite({outputDirectory=path.join(root,'dist')}={}) {
  await fs.mkdir(outputDirectory,{recursive:true});
  // Remove obsolete generated data when reusing an earlier build directory.
  await fs.rm(path.join(outputDirectory,'content.js'),{force:true});
  await fs.rm(path.join(outputDirectory,'portfolio-data.js'),{force:true});
  for (const file of ['index.html','app.js','styles.css','site-config.js','sheet-data.js','tree-data.js','timeline.js']) await fs.copyFile(path.join(root,file),path.join(outputDirectory,file));
  await fs.cp(path.join(root,'assets'),path.join(outputDirectory,'assets'),{recursive:true});
  await fs.mkdir(path.join(outputDirectory,'vendor'),{recursive:true});
  const papaDirectory=path.dirname(require.resolve('papaparse/package.json'));
  await fs.copyFile(path.join(papaDirectory,'papaparse.min.js'),path.join(outputDirectory,'vendor/papaparse.min.js'));
  await fs.copyFile(path.join(papaDirectory,'LICENSE'),path.join(outputDirectory,'vendor/PapaParse-LICENSE.txt'));
  await fs.writeFile(path.join(outputDirectory,'_headers'),'/*.js\n  Cache-Control: public, max-age=0, must-revalidate\n/vendor/*\n  Cache-Control: public, max-age=0, must-revalidate\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {await buildSite();console.log('Built dist/. Portfolio content loads from Google Sheets in the browser.');}
  catch(error) {console.error('Website build stopped: '+error.message);process.exitCode=1;}
}
