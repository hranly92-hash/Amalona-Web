/* Owner-only backup preview, staged import, exclusive activation, rollback and staging cleanup. */
(function(root){
 'use strict';
 const E=(tag,t='',attrs={})=>{const x=document.createElement(tag);x.textContent=t;for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 function attach({session,scope,content,nav,run,check,btn,status,beforeActivation=()=>{}}){
  if(scope.role!=='owner')return;
  const jobStatus={staging:'تهيئة غير مكتملة',staged:'جاهزة للتفعيل',activating:'جارٍ التفعيل',rollingBack:'جارٍ التراجع',active:'مفعّلة',purging:'جارٍ تنظيف النسخة المرحلية'};
  async function show(){check();content.replaceChildren(E('h3','ترحيل نسخة آمالنا السابقة'),E('p','معاينة محلية لملف JSON. التفعيل مسموح فقط لمؤسسة جديدة فارغة، مع بقاء النسخة الأصلية لدى المالك.'));
   const jobsBox=E('section','',{class:'panel'});content.append(jobsBox);
   async function jobs(){const response=await session.migration('listMigrations',{});check();if(!Array.isArray(response.jobs))throw Error('تعذر تحميل خطط الترحيل.');jobsBox.replaceChildren(E('h4','خطط الترحيل المحفوظة'));if(!response.jobs.length)jobsBox.append(E('p','لا توجد خطط محفوظة.'));
    for(const j of response.jobs){const row=E('section','',{class:'panel'});row.append(E('b',jobStatus[j.status]||j.status),E('p',j.areas+' حارة — '+j.families+' أسرة — '+j.people+' فرد'),E('p','التهيئة: '+j.next+' / '+j.totalBatches));if(['activating','rollingBack'].includes(j.status))row.append(E('p','الدفعات المفعلة: '+j.activationNext+' / '+j.totalBatches));jobsBox.append(row);
     const action=(label,warning,fn)=>{const labelEl=E('label',warning),ok=E('input','',{type:'checkbox'});labelEl.append(ok);row.append(labelEl,btn(label,async()=>{if(!ok.checked)throw Error('أكّد الإجراء أولًا.');check();await fn();check();await jobs();},true))};
     if(j.status==='staged'||j.status==='activating')action(j.status==='staged'?'تفعيل الأسر والحارات':'استئناف التفعيل','أحتفظ بالنسخة الأصلية وأوافق على التفعيل في المؤسسة الفارغة فقط.',async()=>{
      beforeActivation();let r=await session.migration('beginActivation',{planId:j.planId});check();
      while(r.status==='activating'){if(!Number.isInteger(r.activationNext)||r.activationNext<0||r.activationNext>=r.totalBatches)throw Error('حالة تفعيل غير صالحة.');const previous=r.activationNext;status.textContent='تفعيل الدفعة '+(previous+1)+' من '+r.totalBatches;r=await session.migration('activateBatch',{planId:j.planId,index:previous});check();if(r.activationNext<=previous)throw Error('لم تتقدم عملية التفعيل.');}
      if(r.status!=='active')throw Error('لم يكتمل التفعيل.');status.textContent='تم تفعيل الأسر والحارات بنجاح. أعد فتح مساحة المؤسسة لعرض البيانات.';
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

   const f=E('input','',{type:'file',accept:'.json,application/json'}),out=E('section','',{class:'panel'});content.append(f,btn('فحص النسخة',async()=>{
    const file=f.files?.[0];if(!file)throw Error('اختر نسخة JSON أولًا.');if(file.size>40*1024*1024)throw Error('الملف يتجاوز 40 ميغابايت.');const raw=JSON.parse(await file.text()),plan=await root.AmalonaV7MigrationPlan.makePlan(raw);check();out.replaceChildren(E('h4','نتيجة الفحص'));
    for(const [k,label] of [['areas','الحارات'],['families','الأسر'],['people','الأفراد'],['events','الأحداث الفردية'],['aid','المساعدات الفردية']])out.append(E('p',label+': '+plan.counts[k]));
    const remaining=Object.entries(plan.legacyOnly).filter(([,n])=>n>0);if(remaining.length||plan.excludedSections.length){out.append(E('h4','بيانات تبقى محفوظة في النسخة الأصلية'),E('p','لن تُنقل في هذه المرحلة التكليفات والمالية وسجلات المساعدات العامة والموظفون أو إعدادات الحساب. احتفظ بالنسخة الأصلية كاملة.'));for(const [key,n] of remaining)out.append(E('p',({staff:'الموظفون',requests:'حركات الأسر',annualTasks:'مهام البحث السنوي',campaigns:'الحملات',stock:'المخزون',logs:'سجل العمليات',history:'تاريخ الأسرة',sponsorships:'الكفالات'})[key]+': '+n));}
    if(plan.errors.length){out.append(E('p','تعذر تهيئة النقل: '+plan.errors.length+' مشكلة.'));for(const e of plan.errors.slice(0,30))out.append(E('p',e));return}
    out.append(E('p','الملف سليم مبدئيًا. عدد دفعات التهيئة: '+plan.batches.length),E('p','البيانات المرحلية لن تظهر في الأقسام ولن تكتب فوق أي سجل.'));
    const allow=E('input','',{type:'checkbox'}),label=E('label','أحتفظ بالنسخة الأصلية وأوافق على تهيئة الأسر والحارات فقط داخل هذه المؤسسة.');label.append(allow);out.append(label);
    out.append(btn('تهيئة نسخة مرحلية',async()=>{check();if(!allow.checked)throw Error('أكّد الاحتفاظ بالنسخة الأصلية أولًا.');let r=await session.migration('startMigration',{manifest:plan.manifest,planId:plan.planId});check();if(!Number.isInteger(r.next)||r.next<0||r.next>plan.batches.length)throw Error('حالة التهيئة غير متوافقة.');
      for(let i=r.next;i<plan.batches.length;i++){status.textContent='تهيئة الدفعة '+(i+1)+' من '+plan.batches.length;const result=await session.migration('appendMigration',{planId:plan.planId,index:i,rows:plan.batches[i]});check();if(result.next<i+1)throw Error('لم تُؤكد الدفعة. أعد فحص النسخة نفسها للاستئناف.');r=result;}
      if(r.status!=='staged'||r.areas!==plan.counts.areas||r.families!==plan.counts.families)throw Error('لم تتطابق إجماليات التهيئة.');status.textContent='اكتملت التهيئة والتحقق من الإجماليات. لم تُدمج البيانات بعد.';out.append(E('p','تمت تهيئة '+r.families+' أسرة و'+r.areas+' حارة في مساحة الترحيل المعزولة.'));await jobs();},true));
   },true),out);}
  nav.append(btn('ترحيل البيانات',show));return {show};
 }
 root.AmalonaV7MigrationPanel=Object.freeze({attach});
})(globalThis);
