// Only the current institution-owned Firebase project is supported by this build.
export const EXISTING_PROJECT='amalona-3c58f';
export const EXISTING_HOST=EXISTING_PROJECT+'.web.app';
export const EXISTING_NUMBER='852339330645';
export function publicExistingConfig(raw, hostname) {
 if(hostname!==EXISTING_HOST||!raw||raw.projectId!==EXISTING_PROJECT||
   raw.messagingSenderId!==EXISTING_NUMBER||
   !/^1:852339330645:web:[a-f0-9]+$/.test(raw.appId||'')||
   !/^AIza[A-Za-z0-9_-]{30,55}$/.test(raw.apiKey||''))throw Error('Invalid existing Firebase project configuration');
 return {projectId:EXISTING_PROJECT,authDomain:EXISTING_HOST,appId:raw.appId,apiKey:raw.apiKey,messagingSenderId:EXISTING_NUMBER};
}
