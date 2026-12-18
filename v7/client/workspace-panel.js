/* Isolated online organization workspace in Settings; never feeds the V6 database. */
(function(root){
 'use strict';
 const fields=[['name','اسم معيل الأسرة'],['spouse','اسم الزوج / الزوجة'],['phone','الهاتف'],['docType','نوع الوثيقة'],['doc','رقم الوثيقة'],['governorate','المحافظة'],['district','المديرية'],['job','العمل'],['housing','نوع السكن'],['tenure','ملكية السكن'],['category','حالة الأسرة'],['income','الدخل'],['health','الحالات المرضية'],['need','الاحتياج'],['notes','ملاحظات']];
 const el=(tag,t='',attrs={})=>{const n=document.createElement(tag);n.textContent=t;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
 const hex=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 function mount(host,api,item,onClose){
  const session=root.AmalonaV7TenantSession.createTenantSession(api),uid=api.currentUser()?.uid;
  let ended=false,busy=false,scope=null,unsubscribe=null,lockObserver=null,stopMember=null,expiryTimer=null,communication=null;
  host.replaceChildren();host.dataset.v7Workspace='1';
  const card=el('section','',{class:'panel',dir:'rtl'}),heading=el('h2',item.name),status=el('p','جارٍ التحقق من صلاحية المؤسسة…',{role:'status','aria-live':'polite'}),content=el('div'),nav=el('div','',{class:'tools'});
  const close=()=>{if(ended)return;ended=true;session.close();unsubscribe?.();stopMember?.();communication?.stop?.();clearTimeout(expiryTimer);window.removeEventListener('offline',close);document.removeEventListener('visibilitychange',checkExpiry);lockObserver?.disconnect();host.replaceChildren();delete host.dataset.v7Workspace;onClose?.()};
  const btn=(label,action,primary=false)=>{const b=el('button',label,{type:'button',class:primary?'primary':''});b.onclick=()=>run(action);return b};
  const back=el('button','العودة إلى مؤسساتي',{type:'button'});back.onclick=close;card.append(heading,back,status,nav,content);host.append(card);
  function checkExpiry(){if(scope?.endsAt&&Date.now()>=scope.endsAt)close();}
  function check(){checkExpiry();if(ended||!host.isConnected||api.currentUser()?.uid!==uid||!session.current())throw Error('تغيرت مساحة العمل.');}
  function scheduleExpiry(){clearTimeout(expiryTimer);if(!scope?.endsAt)return;checkExpiry();if(!ended)expiryTimer=setTimeout(scheduleExpiry,Math.min(3600000,Math.max(1,scope.endsAt-Date.now())));}
  async function run(fn){if(busy||ended)return;busy=true;card.setAttribute('aria-busy','true');status.textContent='جارٍ التنفيذ…';try{await fn();if(!ended&&status.textContent==='جارٍ التنفيذ…')status.textContent=''}catch(e){if(!ended)status.textContent=e?.code==='functions/permission-denied'?'تم رفض الصلاحية. أعد فتح المؤسسة.':e?.code==='functions/aborted'?'السجل تغيّر. حدّثه قبل الحفظ.':e?.message||'تعذر إتمام الطلب.'}finally{busy=false;card.removeAttribute('aria-busy')}}
  const field=(label,name,type,value,max)=>{const l=el('label',label),input=el('input','',{name,type});input.value=String(value??'');if(max)input.maxLength=max;l.append(input);return[l,input]};
  function select(label,choices,value){const l=el('label',label),s=el('select');for(const [id,name] of choices)s.append(el('option',name,{value:id}));if(value)s.value=value;l.append(s);return[l,s]}
  function formBox(title){const f=el('form','',{class:'panel'});f.append(el('h3',title));return f}
  async function allAreas(){const rows=[];let next='';do{const r=await session.list('areas',next);check();rows.push(...r.records);if(rows.length>2000)throw Error('عدد الحارات كبير، يلزم البحث المخصص.');next=r.nextCursor}while(next);return rows}
  function opFor(form){let op=hex();form.addEventListener('input',()=>{op=hex()});return()=>op}
  async function displayAreas(){check();content.replaceChildren(el('h3','الحارات'));const list=el('div');content.append(list);if(scope.canManage)content.append(btn('إضافة حارة',()=>areaForm(null),true));
   const areas=await allAreas();check();if(!areas.length)list.append(el('p','لا توجد حارات.'));for(const a of areas){const row=el('div','',{class:'row'});row.append(el('b',a.name));if(scope.canManage)row.append(btn('تعديل',()=>areaForm(a)));list.append(row)}
  }
  async function areaForm(area){check();const form=formBox(area?'تعديل الحارة':'إضافة حارة'),[label,name]=field('اسم الحارة','name','text',area?.name||'',120);name.required=true;const id=area?.id||'area_'+hex(),operation=opFor(form);form.append(label,el('button','حفظ',{type:'submit',class:'primary'}),btn('إلغاء',displayAreas));content.replaceChildren(form);
   form.onsubmit=e=>{e.preventDefault();run(async()=>{check();await session.save('areas',id,area?.revision||0,{name:name.value.trim()},operation());check();await displayAreas()})};
  }
  async function displayFamilies(){check();content.replaceChildren(el('h3','الأسر والأفراد'));const areas=await allAreas();check();const areaNames=new Map(areas.map(a=>[a.id,a.name]));
   if(scope.canWriteFamilies)content.append(btn('إضافة أسرة',()=>familyForm(null,areas),true));const list=el('div'),paging=el('div');content.append(list,paging);let next='';
   const load=async()=>{const r=await session.list('families',next);check();if(!r.records.length&&!next)list.append(el('p','لا توجد أسر.'));for(const f of r.records){const row=el('section','',{class:'panel'});row.append(el('b',`#${f.number||'—'} ${f.name}`),el('p',`${areaNames.get(f.areaId)||'حارة غير معروفة'} • ${f.active?'نشطة':'مؤرشفة'}`));if(scope.canWriteFamilies)row.append(btn('عرض وتعديل',()=>familyForm(f,areas)));list.append(row)}next=r.nextCursor;paging.replaceChildren();if(next)paging.append(btn('تحميل المزيد',load))};await load();
  }
  async function familyForm(f,areas){check();if(!areas.length)throw Error('أضف حارة أو اطلب تكليفك بحارة أولًا.');const form=formBox(f?'تعديل الأسرة':'إضافة أسرة'),[areaLabel,areaSelect]=select('الحارة',areas.map(a=>[a.id,a.name]),f?.areaId||scope.areaId||areas[0].id);const inputs={};form.append(areaLabel);for(const [name,label] of fields){const [l,i]=field(label,name,'text',f?.[name]||'',name==='notes'||name==='health'?2000:name==='doc'||name==='phone'?160:240);if(name==='name')i.required=true;form.append(l);inputs[name]=i}
   for(const [name,label] of [['count','عدد الأفراد'],['orphans','عدد الأيتام'],['widows','عدد الأرامل']]){const [l,i]=field(label,name,'number',f?.[name]??(name==='count'?1:0));i.min=name==='count'?1:0;i.max=1000;i.required=true;form.append(l);inputs[name]=i}
   const [activeLabel,active]=select('حالة السجل',[['true','نشطة'],['false','مؤرشفة']],String(f?.active??true));form.append(activeLabel,el('button','حفظ',{type:'submit',class:'primary'}),btn('إلغاء',displayFamilies));const id=f?.id||'family_'+hex(),operation=opFor(form);content.replaceChildren(form);
   form.onsubmit=e=>{e.preventDefault();run(async()=>{check();const data={areaId:areaSelect.value,active:active.value==='true'};for(const [key,input] of Object.entries(inputs))data[key]=['count','orphans','widows'].includes(key)?Number(input.value):input.value.trim();await session.save('families',id,f?.revision||0,data,operation());check();await displayFamilies()})};
  }
  async function displayAssignments(){check();content.replaceChildren(el('h3','تكليف المندوبين والباحثين'));const [areas,members]=await Promise.all([allAreas(),session.members()]);check();const field=members.filter(m=>m.status==='active'&&['delegate','researcher'].includes(m.role));if(!field.length||!areas.length){content.append(el('p','تستلزم هذه الخدمة حارة واحدة على الأقل وعضوًا معتمدًا.'));return}
   for(const m of field){const form=formBox(m.name||'مندوب / باحث معتمد'),[areaLabel,area]=select('الحارة',areas.map(a=>[a.id,a.name]),m.areaId||areas[0].id);const date=d=>{const n=new Date(d);return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`};const [startLabel,start]=fieldInput('تاريخ بداية التكليف',date(m.startsAt||Date.now())),[endLabel,end]=fieldInput('آخر يوم للتكليف',date(m.endsAt?m.endsAt-1:Date.now()+30*86400000));const op=opFor(form);form.append(areaLabel,startLabel,endLabel,el('button','حفظ التكليف',{type:'submit',class:'primary'}));
    form.onsubmit=e=>{e.preventDefault();run(async()=>{check();const from=new Date(start.value+'T00:00:00'),to=new Date(end.value+'T00:00:00');to.setDate(to.getDate()+1);await session.assign(m.uid,area.value,from.getTime(),to.getTime(),op());check();await displayAssignments()})};content.append(form)}
  }
  function fieldInput(label,value){const l=el('label',label),i=el('input','',{type:'date',required:'required'});i.value=value;l.append(i);return[l,i]}
  if(typeof api.onAuthChange==='function')unsubscribe=api.onAuthChange(()=>{if(api.currentUser()?.uid!==uid)close()});
  lockObserver=new MutationObserver(()=>{if(!host.isConnected)close()});lockObserver.observe(document.body,{subtree:true,childList:true});
  void run(async()=>{scope=await session.open(item.institutionId);check();if(typeof api.observeMember==='function')stopMember=api.observeMember(scope,close);window.addEventListener('offline',close);document.addEventListener('visibilitychange',checkExpiry);scheduleExpiry();if(scope.canManage||scope.assigned)nav.append(btn('الحارات',displayAreas));if(scope.canReadFamilies)nav.append(btn('الأسر',displayFamilies,true));if(scope.canManage)nav.append(btn('تكليف الحارات',displayAssignments));const operations=root.AmalonaV7OperationsPanel?.attach({session,scope,content,nav,run,check,btn,status});communication=root.AmalonaV7MessagesPanel?.attach({session,scope,content,nav,run,check,btn,status,close});if(scope.canReadFamilies)await displayFamilies();else if(scope.canFinance&&operations)await operations.finance();else content.append(el('p','لا توجد حارة وتكليف صالحان لهذا الحساب.'))});
  return close;
 }
 root.AmalonaV7WorkspacePanel=Object.freeze({mount});
})(globalThis);
