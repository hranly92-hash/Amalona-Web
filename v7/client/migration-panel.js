/* Owner-only backup preview, staged import, exclusive activation, rollback and staging cleanup. */
(function(root){
 'use strict';
 const E=(tag,t='',attrs={})=>{const x=document.createElement(tag);x.textContent=t;for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 function attach({session,scope,content,nav,run,check,btn,status,beforeActivation=()=>{}}){
  if(scope.role!=='owner')return;
  const jobStatus={staging:'تهيئة غير مكتملة',staged:'جاهزة للتفعيل',activating:'جارٍ التفعيل',rollingBack:'جارٍ التراجع',active:'مفعّلة',purging:'جارٍ تنظيف النسخة المرحلية'};
  async function show(){check();content.replaceChildren(E('h3','ترحيل نسخة آمالنا السابقة'),E('p','معاينة محلية لنسخة JSON أو نسخة احتياطية مشفرة. التفعيل مسموح فقط لمؤسسة جديدة فارغة، مع بقاء النسخة الأصلية لدى المالك.'));
   const jobsBox=E('section','',{class:'panel'});content.append(jobsBox);
   async function jobs(){const response=await session.migration('listMigrations',{});check();if(!Array.isArray(response.jobs))throw Error('تعذر تحميل خطط الترحيل.');jobsBox.replaceChildren(E('h4','خطط الترحيل المحفوظة'));if(!response.jobs.length)jobsBox.append(E('p','لا توجد خطط محفوظة.'));
    for(const j of response.jobs){const row=E('section','',{class:'panel'});row.append(E('b',jobStatus[j.status]||j.status),E('p',j.areas+' حارة — '+j.families+' أسرة — '+j.people+' فرد — '+(j.research||0)+' بحث — '+(j.cashRegisters||0)+' كشف صرف سابق'),E('p','التهيئة: '+j.next+' / '+j.totalBatches));if(['activating','rollingBack'].includes(j.status))row.append(E('p','الدفعات المفعلة: '+j.activationNext+' / '+j.totalBatches));jobsBox.append(row);
     const action=(label,warning,fn)=>{const labelEl=E('label',warning),ok=E('input','',{type:'checkbox'});labelEl.append(ok);row.append(labelEl,btn(label,async()=>{if(!ok.checked)throw Error('أكّد الإجراء أولًا.');check();await fn();check();await jobs();},true))};
     if(j.status==='staged'||j.status==='activating')action(j.status==='staged'?'تفعيل السجلات المرحلية':'استئناف التفعيل','أحتفظ بالنسخة الأصلية وأوافق على التفعيل في المؤسسة الفارغة فقط.',async()=>{
      beforeActivation();let r=await session.migration('beginActivation',{planId:j.planId});check();
      while(r.status==='activating'){if(!Number.isInteger(r.activationNext)||r.activationNext<0||r.activationNext>=r.totalBatches)throw Error('حالة تفعيل غير صالحة.');const previous=r.activationNext;status.textContent='تفعيل الدفعة '+(previous+1)+' من '+r.totalBatches;r=await session.migration('activateBatch',{planId:j.planId,index:previous});check();if(r.activationNext<=previous)throw Error('لم تتقدم عملية التفعيل.');}
      if(r.status!=='active')throw Error('لم يكتمل التفعيل.');status.textContent='تم تفعيل السجلات المرحلية بنجاح. أعد فتح مساحة المؤسسة لعرض البيانات.';
     });
     if(j.status==='activating'||j.status==='rollingBack')action('التراجع عن التفعيل','أوافق على إزالة الدفعات التي كتبها الترحيل غير المكتمل فقط، مع حفظ النسخة المرحلية.',async()=>{
      let r=j.status==='rollingBack'?j:await session.migration('beginRollback',{planId:j.planId});check();
      while(r.status==='rollingBack'){const previous=r.activationNext;if(!Number.isInteger(previous)||previous<1)throw Error('حالة تراجع غير صالحة.');status.textContent='استرجاع الدفعة '+previous;r=await session.migration('rollbackBatch',{planId:j.planId,index:previous-1});check();if(r.activationNext>=previous)throw Error('لم تتقدم عملية التراجع.');}
      if(r.status!=='staged')throw Error('لم يكتمل التراجع.');status.textContent='تم التراجع؛ النسخة المرحلية محفوظة. أعد فتح المؤسسة.';
     });
     if(['staging','staged','active','purging'].includes(j.status)&&!response.lock)action('تنظيف النسخة المرحلية','أوافق على حذف نسخة الترحيل المرحلية فقط، دون حذف الأسر المفعلة أو الملف الأصلي.',async()=>{
      let r=await session.migration('beginPurge',{planId:j.planId});check();while(r.status==='purging'){const remaining=r.purgeRemaining;if(!Number.isInteger(remaining)||remaining<1)throw Error('حالة تنظيف غير صالحة.');status.textContent='تنظيف الدفعات المرحلية: '+remaining;r=await session.migration('purgeBatch',{planId:j.planId,index:remaining-1});check();if(r.purgeRemaining>=remaining)throw Error('لم تتقدم عملية التنظيف.');}if(r.status!=='purged')throw Error('لم يكتمل التنظيف.');status.textContent='تم تنظيف النسخة المرحلية؛ السجلات النشطة لم تتغير.';
     });
    }
    return response;
   }
   const initial=await jobs();check();if(initial.lock||scope.migrationOnly){content.append(E('p','المؤسسة في وضع الترحيل. أكمل العملية أو تراجع عنها ثم أعد فتح مساحة المؤسسة.'));return;}

   const f=E('input','',{type:'file',accept:'.json,.amalonabackup,application/json,application/octet-stream'}),pw=E('input','',{type:'password',autocomplete:'off',placeholder:'كلمة مرور النسخة المشفرة فقط'}),out=E('section','',{class:'panel'});const pwLabel=E('label','كلمة مرور الملف (إن كان مشفرًا)');pwLabel.append(pw);f.onchange=()=>{pw.value='';out.replaceChildren()};content.append(f,pwLabel,btn('فحص النسخة',async()=>{
    const file=f.files?.[0];if(!file)throw Error('اختر نسخة احتياطية أولًا.');out.replaceChildren();if(file.size>root.AmalonaV7LegacyBackup.MAX_FILE)throw Error('حجم الملف يتجاوز الحد الآمن.');const password=pw.value;pw.value='';const source=await root.AmalonaV7LegacyBackup.read(await file.text(),password);check();if(f.files?.[0]!==file)throw Error('تغير الملف؛ أعد الفحص.');const raw=source.database;out.replaceChildren(E('h4','نتيجة الفحص'));
    out.append(E('p',source.encrypted?'تم التحقق من سلامة تشفير النسخة.':'تم فتح ملف JSON محليًا.'),E('p','بصمة محتوى النسخة SHA-256: '+source.fingerprint));
    const archive=E('section','',{class:'panel'}),inv=E('details');inv.append(E('summary','جرد جميع أقسام النسخة الأصلية'));for(const row of root.AmalonaV7LegacyBackup.inventory(raw))inv.append(E('p',row.section+': '+row.count));archive.append(E('h4','حفظ أرشيف كامل مشفر'),E('p','يحافظ على كل أقسام النسخة القديمة بما فيها المالية والتكليفات والتاريخ. لا يرفعها إلى السحابة ولا يدمجها. يمكن فتحه لاحقًا بنفس كلمة المرور أو استعادته في آمالنا V6 وفق شروطها.'),inv);
    const secret=E('input','',{type:'password',autocomplete:'new-password',minlength:'12',placeholder:'كلمة مرور جديدة (12 حرفًا على الأقل)'}),repeat=E('input','',{type:'password',autocomplete:'new-password',placeholder:'تأكيد كلمة المرور'});archive.append(secret,repeat,btn('حفظ الأرشيف المشفر',async()=>{
     check();const pass=secret.value,again=repeat.value;secret.value=repeat.value='';if(pass!==again||pass.length<12)throw Error('أدخل كلمة مرور قوية من 12 حرفًا على الأقل وأكّدها.');
     const result=await root.AmalonaV7LegacyBackup.archive(source,pass);check();if(f.files?.[0]!==file||!archive.isConnected)throw Error('تغير الملف؛ أعد الفحص.');const name='Amalona-V6-full-archive.amalonabackup',mime='application/octet-stream';
     if(root.AmalonaNative?.exportFile){const encoded=await new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(Error('تعذر تجهيز الملف'));r.onload=()=>resolve(String(r.result).split(',')[1]);r.readAsDataURL(new Blob([result.envelope],{type:mime}))});check();if(f.files?.[0]!==file||!archive.isConnected)throw Error('تغير الملف؛ أعد الفحص.');if(!root.AmalonaNative.exportFile(name,mime,encoded))throw Error('تعذر فتح نافذة الحفظ.');}
     else{const url=URL.createObjectURL(new Blob([result.envelope],{type:mime})),a=E('a','',{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
     status.textContent='تم التحقق من إمكانية فك الأرشيف وطلب حفظه. تأكد من وجود الملف في جهازك واحفظ كلمة المرور.';
     archive.append(E('p','بصمة محتوى الأرشيف بعد فك التشفير: '+result.fingerprint));
    },true));out.append(archive);
    let plan;try{plan=await root.AmalonaV7MigrationPlan.makePlan(raw)}catch(e){check();out.append(E('p','لا يمكن تهيئة النقل: '+e.message));return}check();if(f.files?.[0]!==file)throw Error('تغير الملف؛ أعد الفحص.');
    for(const [k,label] of [['areas','الحارات'],['families','الأسر'],['people','الأفراد'],['events','الأحداث الفردية'],['aid','المساعدات الفردية'],['research','نتائج البحث السنوي'],['cashRegisters','كشوف الصرف السابقة']])out.append(E('p',label+': '+plan.counts[k]));
    const remaining=Object.entries(plan.legacyOnly).filter(([,n])=>n>0);if(remaining.length||plan.excludedSections.length){out.append(E('h4','بيانات تبقى محفوظة في النسخة الأصلية'),E('p','لن تُنقل في هذه المرحلة التكليفات والسندات والأرصدة المالية غير المطابقة وسجلات المساعدات العامة والموظفون أو إعدادات الحساب. صور بداية ونهاية البحث تبقى في الأرشيف الأصلي. احتفظ بالنسخة الأصلية كاملة.'));for(const [key,n] of remaining)out.append(E('p',({staff:'الموظفون',requests:'حركات الأسر',annualSnapshots:'صور بداية ونهاية البحث',campaigns:'الحملات',stock:'المخزون',logs:'سجل العمليات',history:'تاريخ الأسرة',sponsorships:'الكفالات'})[key]+': '+n));}
    if(plan.errors.length){out.append(E('p','تعذر تهيئة النقل: '+plan.errors.length+' مشكلة.'));for(const e of plan.errors.slice(0,30))out.append(E('p',e));return}
    out.append(E('p','الملف سليم مبدئيًا. عدد دفعات التهيئة: '+plan.batches.length),E('p','البيانات المرحلية لن تظهر في الأقسام ولن تكتب فوق أي سجل. كشوف الصرف السابقة لا تدخل في الأرصدة الجديدة.'));
    const allow=E('input','',{type:'checkbox'}),label=E('label','أحتفظ بالنسخة الأصلية وأوافق على تهيئة الأسر والحارات والبحث والكشوف المالية التاريخية داخل هذه المؤسسة.');label.append(allow);out.append(label);
    out.append(btn('تهيئة نسخة مرحلية',async()=>{check();if(f.files?.[0]!==file||!out.isConnected)throw Error('تغير الملف؛ أعد الفحص.');if(!allow.checked)throw Error('أكّد الاحتفاظ بالنسخة الأصلية أولًا.');let r=await session.migration('startMigration',{manifest:plan.manifest,planId:plan.planId});check();if(!Number.isInteger(r.next)||r.next<0||r.next>plan.batches.length)throw Error('حالة التهيئة غير متوافقة.');
      for(let i=r.next;i<plan.batches.length;i++){status.textContent='تهيئة الدفعة '+(i+1)+' من '+plan.batches.length;const result=await session.migration('appendMigration',{planId:plan.planId,index:i,rows:plan.batches[i]});check();if(result.next<i+1)throw Error('لم تُؤكد الدفعة. أعد فحص النسخة نفسها للاستئناف.');r=result;}
      if(r.status!=='staged'||r.areas!==plan.counts.areas||r.families!==plan.counts.families||(r.research||0)!==plan.counts.research||(r.cashRegisters||0)!==plan.counts.cashRegisters)throw Error('لم تتطابق إجماليات التهيئة.');status.textContent='اكتملت التهيئة والتحقق من الإجماليات. لم تُدمج البيانات بعد.';out.append(E('p','تمت تهيئة '+r.families+' أسرة و'+r.areas+' حارة في مساحة الترحيل المعزولة.'));await jobs();},true));
   },true),out);}
  nav.append(btn('ترحيل البيانات',show));return {show};
 }
 root.AmalonaV7MigrationPanel=Object.freeze({attach});
})(globalThis);
