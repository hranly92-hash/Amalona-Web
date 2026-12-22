'use strict';
// Fail closed before any cloud authentication; a production WIF identity may never be reused.
const fs = require('node:fs');
const {validateStagingConfig} = require('./staging-config.cjs');

function validateDeployment({config, provider, serviceAccount, projectId}) {
  const stage = validateStagingConfig(config);
  if (projectId !== stage.projectId) throw Error('Deployment project and public configuration do not match');
  const prefix = 'projects/' + stage.messagingSenderId + '/locations/global/workloadIdentityPools/';
  if (typeof provider !== 'string' || !provider.startsWith(prefix) ||
      !/^[a-z][a-z0-9-]{2,31}\/providers\/[a-z][a-z0-9-]{2,31}$/.test(provider.slice(prefix.length))) {
    throw Error('A separate WIF provider hosted in the staging project is required');
  }
  if (typeof serviceAccount !== 'string' ||
      !serviceAccount.endsWith('@' + stage.projectId + '.iam.gserviceaccount.com') ||
      !/^[a-z][a-z0-9-]{4,29}[a-z0-9]$/.test(serviceAccount.split('@')[0])) {
    throw Error('A dedicated staging service account is required');
  }
  return stage.projectId;
}

if (require.main === module) {
  const {AMALONA_V7_STAGE_PUBLIC_CONFIG, AMALONA_V7_STAGE_PROJECT, AMALONA_V7_STAGE_WIF_PROVIDER,
    AMALONA_V7_STAGE_SERVICE_ACCOUNT, RUNNER_TEMP, GITHUB_OUTPUT} = process.env;
  if (!RUNNER_TEMP || !GITHUB_OUTPUT) throw Error('Run this gate in CI');
  const config = JSON.parse(AMALONA_V7_STAGE_PUBLIC_CONFIG || '{}');
  const project = validateDeployment({config, projectId: AMALONA_V7_STAGE_PROJECT,
    provider: AMALONA_V7_STAGE_WIF_PROVIDER, serviceAccount: AMALONA_V7_STAGE_SERVICE_ACCOUNT});
  const filename = require('node:path').join(RUNNER_TEMP, 'amalona-v7-stage-public.json');
  fs.writeFileSync(filename, JSON.stringify(config), { mode: 0o600 });
  fs.appendFileSync(GITHUB_OUTPUT, 'project=' + project + '\nconfig_file=' + filename + '\n');
  console.log('Staging configuration and isolated identity references validated; no cloud action performed.');
}
module.exports = {validateDeployment};
