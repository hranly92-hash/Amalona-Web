/* V6.5.93 — verify encrypted backups locally before they are offered for
 * export/upload. No change to encryption format, data keys, or cloud paths. */
const q93baseBackupSeal=backup675seal;
function q93verifiedSeal(seal,open){
 return async(raw,password)=>{
  const envelope=await seal(raw,password);
  if(await open(envelope,password)!==raw)throw Error('تعذر التحقق من تطابق النسخة المشفرة. لم يتم حفظها.');
  return envelope
 }
}
backup675seal=q93verifiedSeal(q93baseBackupSeal,backup675open);
function q93inspectBackup(){
 if(access701state()!=='active'||access705switching||backup675busy)throw Error('افتح الحساب وأنهِ العملية الجارية أولًا');
 const workspace=access705entry?.id;
 modal('فحص سلامة نسخة احتياطية',
  '<p class="notice">يفتح الفحص الملف محليًا دون استعادة أو رفع أي بيانات. لن يغيّر بيانات التطبيق الحالية.</p>'+
  field('ملف النسخة المشفرة','<input type="file" id="q93backupfile" accept=".amalonabackup" required>',true)+x32password(),
  async v=>{
   if(backup675busy)return false;
   const file=document.getElementById('q93backupfile')?.files?.[0];
   if(!file||file.size>Math.ceil((backup675max+32)*4/3)+4096)throw Error('اختر ملف نسخة صالحًا');
   if(access701state()!=='active'||access705entry?.id!==workspace||access705switching)throw Error('تغير الحساب؛ أعد الفحص');
   backup675busy=true;const save=document.getElementById('modalSave');if(save)save.disabled=true;
   try{
    const raw=await backup675open(await file.text(),v.password),obj=backup675validate(raw);
    if(access701state()!=='active'||access705entry?.id!==workspace||access705switching)throw Error('تغير الحساب؛ أعد الفحص');
    const d=obj.database;
    modal('تم فحص النسخة بنجاح',
     '<p class="notice">النسخة سليمة من ناحية التشفير والبنية ومتوافقة مع نطاق المساحة الحالية. لم تتم الاستعادة أو تغيير أي بيانات.</p>'+
     table(['البيان','القيمة'],[['تاريخ النسخة',esc(obj.created||'—')],['عدد الأسر',d.families.length],['الحارات',d.areas.length],['السنة',d.year]]),
     null);
    return false
   }catch(e){toast('تعذر فحص النسخة: '+String(e.message||e));return false}
   finally{backup675busy=false;if(save)save.disabled=false}
  },'فحص النسخة');
}
const q93previousSettings=settings;
settings=function(){
 const html=q93previousSettings(),marker='<button type="button" id="backup675restore">';
 if(access701state()!=='active'||!html.includes(marker))return html;
 return html.replace(marker,'<button type="button" id="q93backupinspect">فحص سلامة نسخة احتياطية</button>'+marker);
};
document.addEventListener('click',e=>{if(e.target.closest('button')?.id==='q93backupinspect')access701handle(q93inspectBackup)});
