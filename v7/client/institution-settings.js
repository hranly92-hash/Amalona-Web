/* V7 candidate institution administration panel. No organization records are opened here. */
(function(root){
 'use strict';
 const roles={owner:'مدير المؤسسة',assistant:'مدير مساعد',accountant:'محاسب',researcher:'باحث',delegate:'مندوب'};
 const statuses={active:'نشط',pending:'بانتظار الاعتماد',rejected:'مرفوض',revoked:'متوقف'};
 function el(tag,text,attrs={}){const n=document.createElement(tag);if(text)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n}
 function operationId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')}
 function mount(host,api){
  if(!host)return;const previous=host.querySelector('[data-v7-institutions]'),binding=api?(api.freeMode?'free-connected':'connected'):typeof root.AmalonaV7PrepareExisting==='function'?'prepare':'disabled';if(previous){if(previous.dataset.v7Cloud===binding)return;previous.v7CloseWorkspace?.();previous.remove();}
  const panel=el('section','',{'data-v7-institutions':'1',class:'panel',dir:'rtl'}),status=el('p','',{role:'status','aria-live':'polite'}),body=el('div'),workspace=el('div');
  panel.dataset.v7Cloud=binding;panel.append(el('h2','المؤسسات'),status,body,workspace);host.append(panel);
  if(!api){status.textContent='إدارة المؤسسات المتعددة قيد الاختبار. لم تُفعّل الخدمة السحابية الجديدة أو نقل البيانات بعد.';
   if(binding==='prepare'){
    const b=el('button','تهيئة اتصال V7 من الإعدادات',{type:'button'});
    b.onclick=async()=>{b.disabled=true;status.textContent='جارٍ تهيئة الاتصال…';try{await root.AmalonaV7PrepareExisting()}catch(e){status.textContent=e?.publicMessage||'تعذر تهيئة اتصال V7.';b.disabled=false;}};
    body.append(b);
   }
   return
  }
  let generation=0,busy=false,unsubscribe=null,closeWorkspace=null;
  function closeActive(){closeWorkspace?.();closeWorkspace=null;workspace.replaceChildren();body.hidden=false;}
  const user=()=>api.currentUser()?.uid||'';
  const button=(label,action)=>{const b=el('button',label,{type:'button'});b.onclick=()=>run(action);return b};
  function field(label,name,max){const l=el('label',label),i=el('input','',{name,required:'required',maxlength:String(max),autocomplete:'off'});l.append(i);return [l,i]}
  async function run(fn){if(busy||!panel.isConnected)return;busy=true;const started=generation;panel.setAttribute('aria-busy','true');status.textContent='جارٍ التنفيذ…';try{await fn();if(generation===started&&status.textContent==='جارٍ التنفيذ…')status.textContent=''}catch(e){if(started===generation)status.textContent=e?.publicMessage||'تعذر إتمام العملية. تحقق من الاتصال وأعد المحاولة.'}finally{busy=false;panel.removeAttribute('aria-busy')}}
  function valid(expected,seq){if(!panel.isConnected||!expected||user()!==expected||generation!==seq)throw Error('session changed')}
  async function refresh(){const seq=++generation,uid=user();closeActive();body.replaceChildren();
   if(!uid){status.textContent='اربط حساب Google لتأسيس مؤسسة أو الانضمام إليها.';body.append(button('ربط حساب Google',async()=>{await api.signIn();await refresh()}));return}
   status.textContent='جارٍ تحديث مؤسساتك…';
   if(api.pilotMode){
    try{const r=await api.checkConnection();valid(uid,seq);if(!r.available||r.mode!=='pilot')throw Error('not enabled');}
    catch(e){valid(uid,seq);status.textContent='خدمة V7 ليست مفعّلة لهذا الحساب. العمل الحالي مستمر دون تغيير.';body.append(button('إعادة التحقق',refresh),button('فصل الحساب السحابي',async()=>{await api.signOut();await refresh()}));return}
    body.append(el('p','التحقق من V7 على المشروع الحالي — استخدم بيانات تجريبية فقط. نقل البيانات الحقيقية والإشعارات الخارجية غير مفعّلين.'));
   }
   const list=await api.listMemberships();valid(uid,seq);
   status.textContent='';body.append(el('p','حساب Google مرتبط. لا تُنقل بيانات العمل المحلي تلقائيًا.'));if(api.freeMode)body.append(el('p','إدارة المؤسسة والأعضاء عبر الخدمات الحالية. تبقى السجلات التشغيلية والمالية في مساحة العمل الحالية حتى اكتمال الربط الآمن.'));const email=api.currentUser()?.email;if(email)body.append(el('p','البريد المؤكد: '+email));
   body.append(button('تحديث القائمة',refresh),button('فصل الحساب السحابي',async()=>{await api.signOut();await refresh()}));
   if(typeof api.enablePush==='function'&&typeof api.disablePush==='function')body.append(button('تفعيل إشعارات هذا الجهاز',async()=>{await api.enablePush();valid(uid,seq);status.textContent='تم تسجيل الجهاز للإشعارات.'}),button('إيقاف إشعارات هذا الجهاز',async()=>{await api.disablePush();valid(uid,seq);status.textContent='تم إيقاف إشعارات الجهاز.'}));
   const create=el('form'),[nameRow,name]=field('اسم المؤسسة','name',120),createBtn=el('button','إنشاء مؤسسة',{type:'submit',class:'primary'});create.append(el('h3','إنشاء مؤسسة جديدة'),nameRow,createBtn);let createOp=operationId();name.oninput=()=>{createOp=operationId()};create.onsubmit=e=>{e.preventDefault();run(async()=>{valid(uid,seq);await api.create({name:name.value.trim(),operationId:createOp});valid(uid,seq);await refresh()})};
   const join=el('form'),[codeRow,code]=field('رمز الانضمام للمؤسسة','institutionId',36),[memberRow,memberName]=field('اسمك الكامل','name',120);let joinOp=operationId();for(const i of [code,memberName])i.oninput=()=>{joinOp=operationId()};join.append(el('h3','الانضمام إلى مؤسسة'),codeRow,memberRow,el('button','إرسال الطلب',{type:'submit'}));join.onsubmit=e=>{e.preventDefault();run(async()=>{valid(uid,seq);await api.join({name:memberName.value.trim(),institutionId:code.value.trim(),operationId:joinOp});valid(uid,seq);await refresh()})};
   body.append(create,join,el('h3','مؤسساتي'));
   if(!list.length)body.append(el('p','لا توجد مؤسسات مرتبطة بهذا الحساب.'));
   for(const item of list){const card=el('section','',{class:'panel'});card.append(el('b',item.name),el('p',[roles[item.role],statuses[item.status]].filter(Boolean).join(' • ')));
    if(item.role==='owner'&&item.status==='active'){
     const invite=el('input','',{readonly:'readonly','aria-label':'رمز الانضمام'});
     if(api.freeMode){
      invite.hidden=true;card.append(button('عرض رمز الانضمام',async()=>{valid(uid,seq);invite.value=await api.getInvite(item.institutionId);valid(uid,seq);invite.hidden=false}),invite,
       button('نسخ الرمز',async()=>{valid(uid,seq);const c=await api.getInvite(item.institutionId);valid(uid,seq);invite.value=c;invite.hidden=false;await navigator.clipboard.writeText(c);status.textContent='تم نسخ رمز الانضمام.'}),
       button('تغيير رمز الانضمام',async()=>{valid(uid,seq);if(!confirm('سيصبح رمز الانضمام القديم غير صالح. متابعة؟'))return;invite.value=await api.rotateInvite(item.institutionId);valid(uid,seq);invite.hidden=false;status.textContent='تم تغيير الرمز.'}));
     }else{invite.value=item.institutionId;card.append(el('label','رمز انضمام الموظفين'),invite,button('نسخ الرمز',async()=>{await navigator.clipboard.writeText(item.institutionId);status.textContent='تم نسخ رمز الانضمام.'}));}
     const details=el('div');card.append(button('طلبات الانضمام والأعضاء',async()=>{valid(uid,seq);await manage(details,item,uid,seq)}),details);
    }
    if(item.status==='active'&&typeof api.getScope==='function'&&globalThis.AmalonaV7WorkspacePanel){card.append(button('فتح مساحة المؤسسة',async()=>{valid(uid,seq);closeActive();body.hidden=true;closeWorkspace=globalThis.AmalonaV7WorkspacePanel.mount(workspace,api,item,()=>{body.hidden=false;closeWorkspace=null})}));}else if(item.status==='active')card.append(el('small','ربط مساحة العمل والبيانات بهذه المؤسسة متاح بعد اكتمال الاختبارات.'));
    body.append(card);
   }
  }
  async function manage(host,item,uid,seq){
   const [requests,members]=await Promise.all([api.listRequests(item.institutionId),api.listMembers(item.institutionId)]);valid(uid,seq);host.replaceChildren(el('h4','طلبات الانضمام'));
   for(const r of requests.filter(x=>x.status==='pending')){const row=el('div'),role=el('select','',{'aria-label':'دور '+r.name});for(const [key,label] of Object.entries(roles))if(key!=='owner')role.append(el('option',label,{value:key}));role.value='delegate';row.append(el('p',r.name),role);
    for(const [label,decision] of [['اعتماد','approve'],['رفض','reject']])row.append(button(label,async()=>{valid(uid,seq);await api.decide({institutionId:item.institutionId,uid:r.uid,decision,role:role.value,operationId:operationId()});valid(uid,seq);await manage(host,item,uid,seq)}));host.append(row)}
   host.append(el('h4','الأعضاء'));
   for(const m of members.filter(x=>x.role!=='owner')){const row=el('div');row.append(el('p',([requests.find(r=>r.uid===m.uid)?.name||'عضو',roles[m.role],statuses[m.status]].filter(Boolean).join(' • '))));if(api.freeMode&&m.status==='active'){const role=el('select','',{'aria-label':'تعديل دور '+(requests.find(r=>r.uid===m.uid)?.name||'عضو')});for(const [key,label] of Object.entries(roles))if(key!=='owner')role.append(el('option',label,{value:key}));role.value=m.role;row.append(role,button('حفظ الدور',async()=>{valid(uid,seq);await api.decide({institutionId:item.institutionId,uid:m.uid,decision:'role',role:role.value});valid(uid,seq);await manage(host,item,uid,seq)}));}const decision=m.status==='active'?'revoke':m.status==='revoked'?'restore':null;if(decision)row.append(button(decision==='revoke'?'إيقاف':'استعادة',async()=>{valid(uid,seq);await api.decide({institutionId:item.institutionId,uid:m.uid,decision,operationId:operationId()});valid(uid,seq);await manage(host,item,uid,seq)}));host.append(row)}
  }
  panel.v7CloseWorkspace=closeActive;
  const safeRefresh=()=>{const expected=generation+1;return refresh().catch(()=>{if(panel.isConnected&&generation===expected)status.textContent='تعذر تحديث مؤسساتك.'})};
  if(typeof api.onAuthChange==='function'){unsubscribe=api.onAuthChange(()=>{++generation;closeActive();body.replaceChildren();if(panel.isConnected)void safeRefresh()});const observer=new MutationObserver(()=>{if(!panel.isConnected){observer.disconnect();closeActive();unsubscribe?.()}});observer.observe(document.body,{subtree:true,childList:true});}
  else void safeRefresh();
 }
 root.AmalonaV7InstitutionSettings=Object.freeze({mount});
})(globalThis);
