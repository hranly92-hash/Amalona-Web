'use strict';
// V6.5.64 candidate: isolated record merge core. Not connected to production.
function directRecordExchange() {
  'use strict';
  const id = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(v) && !['__proto__','prototype','constructor'].includes(v);
  const plain = v => !!v && typeof v === 'object' && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
  const canonical = v => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) return v;
    if (Array.isArray(v)) return v.map(canonical);
    if (!plain(v)) throw Error('Non-JSON value');
    const entries = Object.keys(v).sort().map(k => {
      if (['__proto__','prototype','constructor'].includes(k)) throw Error('Unsafe field');
      return [k,canonical(v[k])];
    });
    return Object.fromEntries(entries);
  };
  const encode = v => JSON.stringify(canonical(v));
  const copy = v => JSON.parse(encode(v));
  const exact = (v,keys) => plain(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
  const fail = m => { throw Error(m); };
  const validRev = v => Number.isSafeInteger(v) && v >= 0 && v < Number.MAX_SAFE_INTEGER;
  // A transfer is a change to an existing record from the authenticated source
  // area, never a permission to read or overwrite a record in a destination area.
  function validMove(b,area){
    const f=b?.family;
    return !!f && id(f.area) && f.area!==area && Array.isArray(b.requests) &&
      b.requests.some(r=>r.fid===f.id && id(r.id) && r.kind==='move' && r.state==='approved' &&
        r.area===area && r.before?.area===area && r.data?.area===f.area &&
        typeof r.reason==='string' && r.reason.trim().length>0);
  }
  function validateOperation(op, scope, validateBundle) {
    if (!exact(op,['protocol','operationId','sender','area','changes']) || op.protocol !== 4 || !id(op.operationId) || !id(op.sender) || !id(op.area) ||
        !Array.isArray(op.changes) || op.changes.length < 1 || op.changes.length > 100) fail('Invalid direct operation');
    if (!scope || scope.active !== true || scope.exchange !== true || scope.uid !== op.sender || scope.area !== op.area) fail('Unauthorized scope');
    if (typeof validateBundle !== 'function') fail('Bundle validator required');
    const seen = new Set();
    for (const ch of op.changes) {
      if (!exact(ch,['familyId','baseRevision','bundle']) || !id(ch.familyId) || !(ch.baseRevision===null || validRev(ch.baseRevision)) ||
          seen.has(ch.familyId) || !plain(ch.bundle) || ch.bundle.family?.id !== ch.familyId || (ch.bundle.family?.area !== op.area && !(ch.baseRevision!==0 && validMove(ch.bundle,op.area)))) fail('Invalid or out-of-area family change');
      seen.add(ch.familyId);
      if (encode(ch.bundle).length > 200000 || validateBundle(ch.bundle) !== true) fail('Invalid family bundle');
    }
    return copy(op);
  }
  // Pure planner. Caller must read current records and receipt in one authoritative transaction
  // and commit ALL resulting writes plus receipt atomically. Not a replacement for server authorization.
  function planMerge(op, scope, current, receipt, validateBundle, findDuplicate) {
    op = validateOperation(op,scope,validateBundle);
    if (!(current instanceof Map) || typeof findDuplicate !== 'function') fail('Authoritative records and duplicate check required');
    const receiptKey = op.sender + ':' + op.operationId;
    const body = encode(op);
    if (receipt != null) {
      if (receipt.key !== receiptKey || receipt.body !== body) fail('Operation ID collision');
      return {status:'already-applied',writes:[],conflicts:[],receipt:copy(receipt)};
    }
    const writes = [], conflicts = [], proposed = new Map(current);
    for (const ch of op.changes) {
      const old = current.get(ch.familyId);
      if (old && (!validRev(old.revision) || old.revision === 0 || old.bundle?.family?.id !== ch.familyId)) fail('Invalid authoritative record');
      if (old && old.bundle.family.area !== op.area) { conflicts.push({familyId:ch.familyId,reason:'area-conflict'}); continue; }
      if (ch.bundle.family.area!==op.area) {
        if(!old || !validMove(ch.bundle,op.area)) {conflicts.push({familyId:ch.familyId,reason:'transfer-source-missing'});continue;}
        const previousIds=new Set((old.bundle.requests||[]).map(r=>r.id));
        if(!ch.bundle.requests.some(r=>!previousIds.has(r.id)&&r.fid===ch.familyId&&r.kind==='move'&&r.state==='approved'&&r.area===op.area&&r.before?.area===op.area&&r.data?.area===ch.bundle.family.area&&typeof r.reason==='string'&&r.reason.trim())) {
          conflicts.push({familyId:ch.familyId,reason:'transfer-not-new'});continue;
        }
      }
      // A legacy delegate may have no verified baseline at all. Exact matches need
      // no write; any other change requires explicit administrator review.
      if (ch.baseRevision===null) {
        if (old && encode(old.bundle)===encode(ch.bundle)) continue;
        conflicts.push({familyId:ch.familyId,reason:'unverified-baseline'}); continue;
      }
      if ((old?.revision || 0) !== ch.baseRevision) { conflicts.push({familyId:ch.familyId,reason:'revision-conflict'}); continue; }
      if (old && old.bundle.family.number !== ch.bundle.family.number) { conflicts.push({familyId:ch.familyId,reason:'number-conflict'}); continue; }
      if (old && encode(old.bundle) === encode(ch.bundle)) continue;
      const next = {familyId:ch.familyId,revision:ch.baseRevision+1,bundle:copy(ch.bundle)};
      if (!validRev(next.revision)) fail('Revision overflow');
      proposed.set(ch.familyId,next); writes.push(next);
    }
    for (const write of writes) {
      if (findDuplicate(write,proposed)) conflicts.push({familyId:write.familyId,reason:'possible-duplicate'});
    }
    if (conflicts.length) return {status:'conflict',writes:[],conflicts,receipt:null};
    return {status:'ready',writes,conflicts:[],receipt:{key:receiptKey,body}};
  }
  // Only changed records are sent; absence never means deletion.
  function buildChanges(records, baseline, area) {
    if (!(records instanceof Map) || !(baseline instanceof Map) || !id(area)) fail('Invalid record set');
    const out = [];
    for (const [familyId,bundle] of records) {
      if (!id(familyId) || bundle?.family?.id !== familyId || bundle.family.area !== area) fail('Record outside area');
      const base = baseline.get(familyId);
      if (base && (!validRev(base.revision) || base.revision === 0 || base.bundle?.family?.id !== familyId || base.bundle.family.area !== area)) fail('Invalid baseline');
      if (!base || encode(base.bundle) !== encode(bundle)) out.push({familyId,baseRevision:base?.revision||0,bundle:copy(bundle)});
    }
    return out;
  }
  return {validateOperation,planMerge,buildChanges,validMove};
}
module.exports = directRecordExchange();
