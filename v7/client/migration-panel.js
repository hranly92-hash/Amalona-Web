/* Owner-only backup preview and resumable staging; does not promote staged records. */
(function(root){
 'use strict';
 const E=(tag,t='',attrs={})=>{const x=document.createElement(tag);x.textContent=t;for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 function attach({session,scope,content,nav,run,check,btn,status}){
  if(scope.role!=='owner')return;
  async function show(){check();content.replaceChildren(E('h3','ترحيل نسخة آمالنا السابقة'),E('p','معاينة محلية لملف JSON صادر من الإصدار السابق. النقل هنا مرحلي للتحقق فقط، ولا يستبدل بيانات المؤسسة.'));
   const f=E('input','',{type:'file',accept:'.json,application/json'}),out=E('section','',{class:'panel'});content.append(f,btn('فحص النسخة',async()=>{
    const file=f.files?.[0];if(!file)throw Error('اختر نسخة JSON أولًا.');if(file.size>40*1024*1024)throw Error('الملف يتجاوز 40 ميغابايت.');const raw=JSON.parse(await file.text()),plan=await root.AmalonaV7MigrationPlan.makePlan(raw);check();out.replaceChildren(E('h4','نتيجة الفحص'));
    for(const [k,label] of [['areas','الحارات'],['families','الأسر'],['people','الأفراد'],['events','الأحداث الفردية'],['aid','المساعدات الفردية']])out.append(E('p',label+': '+plan.counts[k]));
    const remaining=Object.entries(plan.legacyOnly).filter(([,n])=>n>0);if(remaining.length||plan.excludedSections.length){out.append(E('h4','بيانات تبقى محفوظة في النسخة الأصلية'),E('p','لن تُنقل في هذه المرحلة التكليفات والمالية وسجلات المساعدات العامة والموظفون أو إعدادات الحساب. احتفظ بالنسخة الأصلية كاملة.'));for(const [key,n] of remaining)out.append(E('p',({staff:'الموظفون',requests:'حركات الأسر',annualTasks:'مهام البحث السنوي',campaigns:'الحملات',stock:'المخزون',logs:'سجل العمليات',history:'تاريخ الأسرة',sponsorships:'الكفالات'})[key]+': '+n));}
    if(plan.errors.length){out.append(E('p','تعذر تهيئة النقل: '+plan.errors.length+' مشكلة.'));for(const e of plan.errors.slice(0,30))out.append(E('p',e));return}
    out.append(E('p','الملف سليم مبدئيًا. عدد دفعات التهيئة: '+plan.batches.length),E('p','البيانات المرحلية لن تظهر في الأقسام ولن تكتب فوق أي سجل.'));
    const allow=E('input','',{type:'checkbox'}),label=E('label','أحتفظ بالنسخة الأصلية وأوافق على تهيئة الأسر والحارات فقط داخل هذه المؤسسة.');label.append(allow);out.append(label);
    out.append(btn('تهيئة نسخة مرحلية',async()=>{check();if(!allow.checked)throw Error('أكّد الاحتفاظ بالنسخة الأصلية أولًا.');let r=await session.migration('startMigration',{manifest:plan.manifest,planId:plan.planId});check();if(!Number.isInteger(r.next)||r.next<0||r.next>plan.batches.length)throw Error('حالة التهيئة غير متوافقة.');
      for(let i=r.next;i<plan.batches.length;i++){status.textContent='تهيئة الدفعة '+(i+1)+' من '+plan.batches.length;const result=await session.migration('appendMigration',{planId:plan.planId,index:i,rows:plan.batches[i]});check();if(result.next<i+1)throw Error('لم تُؤكد الدفعة. أعد فحص النسخة نفسها للاستئناف.');r=result;}
      if(r.status!=='staged'||r.areas!==plan.counts.areas||r.families!==plan.counts.families)throw Error('لم تتطابق إجماليات التهيئة.');status.textContent='اكتملت التهيئة والتحقق من الإجماليات. لم تُنشر البيانات ولم تُدمج.';out.append(E('p','تمت تهيئة '+r.families+' أسرة و'+r.areas+' حارة في مساحة الترحيل المعزولة.'));},true));
   },true),out);}
  nav.append(btn('ترحيل البيانات',show));
 }
 root.AmalonaV7MigrationPanel=Object.freeze({attach});
})(globalThis);
