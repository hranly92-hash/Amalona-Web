/* A tenant's private messages and recent in-app notifications. No push claim. */
(function(root){
 'use strict';
 const E=(tag,t='',attrs={})=>{const n=document.createElement(tag);n.textContent=t;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
 const hex=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 function attach({session,scope,content,nav,run,check,btn,status,close}){
  if(!scope.canMessage)return {stop:()=>{}};let stop=()=>{};
  function heading(t){check();content.replaceChildren(E('h3',t))}
  async function messages(){heading('المراسلات');content.append(btn('رسالة جديدة',compose,true));const list=E('div'),paging=E('div');content.append(list,paging);let cursor='',first=true;
   const load=async()=>{const result=await session.list('messages',cursor);check();if(first&&!result.records.length)list.append(E('p','لا توجد مراسلات.'));first=false;for(const m of result.records){const box=E('section','',{class:'panel'}),sent=m.senderUid===scope.uid,contact=sent?m.recipientName:m.senderName;box.append(E('b',`${sent?'إلى':'من'} ${contact}`),E('p',m.body),E('small',`${new Date(m.sentAt).toLocaleString('ar')}${m.readAt?' • مقروءة':''}`));if(!sent&&!m.readAt)box.append(btn('تأكيد القراءة',async()=>{await session.readMessage(m.id);await messages()}));box.append(btn('رد',()=>compose(sent?m.recipientUid:m.senderUid,contact)));list.append(box)}cursor=result.nextCursor;paging.replaceChildren();if(cursor)paging.append(btn('تحميل الأقدم',load))};await load();}
  async function compose(recipient='',name=''){heading('رسالة جديدة');let choices=[];if(scope.canManage){const members=await session.members();check();choices=members.filter(m=>m.status==='active'&&m.uid!==scope.uid).map(m=>[m.uid,m.name||({owner:'مدير المؤسسة',assistant:'مدير مساعد',delegate:'مندوب',researcher:'باحث',accountant:'محاسب'})[m.role]||'عضو']);}
   else if(scope.managementContact&&scope.managementContact!==scope.uid)choices.push([scope.managementContact,'مدير المؤسسة']);if(recipient&&!choices.some(([uid])=>uid===recipient))choices.push([recipient,name||'مرسل سابق']);if(!choices.length){content.append(E('p','لا يوجد مستلم متاح.'));return;}
   const form=E('form','',{class:'panel'}),l=E('label','المستلم'),s=E('select','',{required:'required'});for(const [uid,t] of choices)s.append(E('option',t,{value:uid}));if(recipient)s.value=recipient;l.append(s);const label=E('label','الرسالة'),body=E('input','',{type:'text',required:'required',maxlength:'2000'});label.append(body);form.append(l,label,E('button','إرسال',{type:'submit',class:'primary'}),btn('إلغاء',messages));let op=hex();form.addEventListener('input',()=>op=hex());form.onsubmit=e=>{e.preventDefault();run(async()=>{check();await session.sendMessage(s.value,body.value.trim(),op);check();status.textContent='تم الإرسال.';await messages()})};content.append(form);}
  async function notifications(){heading('الإشعارات');const list=E('div'),paging=E('div');content.append(list,paging);let cursor='',first=true;const load=async()=>{const result=await session.list('notifications',cursor);check();if(first&&!result.records.length)list.append(E('p','لا توجد إشعارات.'));first=false;for(const n of result.records){const r=E('section','',{class:'panel'});r.append(E('b',n.kind==='message'?'رسالة واردة':'إشعار'),E('p',`${new Date(n.createdAt).toLocaleString('ar')} • ${n.readAt?'مقروء':'جديد'}`));if(n.kind==='message'&&!n.readAt)r.append(btn('عرض المراسلات',messages));list.append(r)}cursor=result.nextCursor;paging.replaceChildren();if(cursor)paging.append(btn('تحميل الأقدم',load))};await load()}
  const notice=btn('الإشعارات',notifications);nav.append(btn('المراسلات',messages),notice);
  stop=session.watchNotices(items=>{const n=items.filter(x=>!x.readAt).length;notice.textContent=n?`الإشعارات (${n}${n===30?'+':''})`:'الإشعارات'},close);
  return {stop:()=>stop(),messages,notifications};
 }
 root.AmalonaV7MessagesPanel=Object.freeze({attach});
})(globalThis);
