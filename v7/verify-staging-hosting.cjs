'use strict';
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {isStagingProject} = require('./staging-config.cjs');
const hash = data => createHash('sha256').update(data).digest('hex');
async function verify(project, fetcher = fetch, directory = 'dist-v7-staging') {
  if (!isStagingProject(project)) throw Error('Refusing non-staging hosting');
  const manifest=JSON.parse(fs.readFileSync(directory+'/v7-staging-project.json','utf8'));
  if (manifest.projectId!==project) throw Error('Manifest belongs to another project');
  for (const name of ['index.html','sw.js','v7-cloud-staging.mjs','v7-messaging-sw.js']) {
    const expected = hash(fs.readFileSync(directory+'/'+name));
    if (manifest.files[name]!==expected) throw Error('Local manifest checksum mismatch: '+name);
    let verified=false;
    for(let i=0;i<6;i++){
      const res=await fetcher('https://'+project+'.web.app/'+name+'?check='+encodeURIComponent(expected.slice(0,16)+'-'+i), {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
      if(res.ok && hash(Buffer.from(await res.arrayBuffer()))===expected){verified=true;break;}
      if(i<5)await new Promise(resolve=>setTimeout(resolve,5000));
    }
    if(!verified)throw Error('Live staging asset mismatch: '+name);
    console.log('Verified live staging file: '+name);
  }
}
if(require.main===module)verify(process.env.STAGE_PROJECT).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={verify};
