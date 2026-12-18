'use strict';
// Automatic enablement is confined to this exact loopback-only demo environment.
// No production config, user-supplied header or client environment can open this gate.
const loopback=(value,port)=>value===`127.0.0.1:${port}`||value===`localhost:${port}`;
function isIsolatedEmulator(env){return env.FUNCTIONS_EMULATOR==='true'&&env.GCLOUD_PROJECT==='demo-amalona-v7'&&loopback(env.FIREBASE_AUTH_EMULATOR_HOST,9199)&&loopback(env.FIRESTORE_EMULATOR_HOST,8180);}
module.exports={isIsolatedEmulator};
