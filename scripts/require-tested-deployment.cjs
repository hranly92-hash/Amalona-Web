'use strict';
// Direct CLI deployment must not bypass the verified production workflow.
console.error('Use GitHub Actions > Publish tested Amalona release > Run workflow on main. Direct deployment is blocked to protect the tested release.');
process.exit(1);
