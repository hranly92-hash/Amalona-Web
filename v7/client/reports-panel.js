/* Reports use paginated server-confirmed rows and release only within selected tenant. */
(function(root){
 'use strict';
 const E=(tag,t='',attrs={})=>{const x=document.createElement(tag);x.textContent=t;for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 // Prefix formula-like values before CSV escaping to prevent spreadsheet formula execution.
 const csvCell=v=>{let s=String(v??'');if(/^[\s\u200e\u200f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const csv=(headers,rows)=>'\uFEFF'+[headers,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n');
 function attach({session,scope,content,nav,run,check,btn,status}){
  if(!scope.canReadFamilies&&!scope.canFinance)return;
  async function all(c){const rows=[];let cursor='';do{const result=await session.list(c,cursor);check();rows.push(...result.records);if(rows.length>20000)throw Error('عدد السجلات يتجاوز حد التقرير الواحد.');cursor=result.nextCursor}while(cursor);return rows}
  function download(headers,rows){check();const url=URL.createObjectURL(new Blob([csv(headers,rows)],{type:'text/csv;charset=utf-8'}));const a=E('a','',{href:url,download:'Amalona-V7-report.csv'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
  function draw(title,headers,rows,summary){check();content.replaceChildren(E('h3',title),E('p',summary),btn('تصدير كشف CSV',()=>download(headers,rows),true));const table=E('table'),head=E('thead'),tr=E('tr');for(const h of headers)tr.append(E('th',h));head.append(tr);table.append(head);const body=E('tbody');for(const row of rows.slice(0,100)){const tr=E('tr');for(const v of row)tr.append(E('td',String(v??'')));body.append(tr)}table.append(body);const wrap=E('div','',{class:'tablewrap'});wrap.append(table);content.append(wrap);if(rows.length>100)content.append(E('p','معاينة أول 100 سجل. التصدير يشمل جميع السجلات المطابقة.'));if(!rows.length)content.append(E('p','لا توجد بيانات مطابقة.'));}
  const money=n=>String(Math.floor(n/100))+'.'+String(n%100).padStart(2,'0');
  async function families(){const [fs,as]=await Promise.all([all('families'),all('areas')]);check();const areas=new Map(as.map(a=>[a.id,a.name]));const live=fs.filter(f=>f.active);draw('كشف الأسر النشطة',['رقم الأسرة','اسم المعيل','الحارة','الهاتف','عدد الأفراد','الأيتام','الأرامل','الحالة'],live.map(f=>[f.number,f.name,areas.get(f.areaId)||'',f.phone,f.count,f.orphans,f.widows,f.category]),'إجمالي الأسر: '+live.length+' — الأفراد: '+live.reduce((a,f)=>a+f.count,0))}
  async function research(){const rs=await all('research');draw('كشف البحث السنوي',['رقم الأسرة','السنة','الحالة','الملاحظات'],rs.map(r=>[r.number,r.year,({pending:'لم يتم البحث',in_progress:'جارٍ البحث',completed:'مكتمل',closed:'مغلق'})[r.status]||r.status,r.notes]),'السجلات: '+rs.length+' — المكتمل أو المغلق: '+rs.filter(r=>['completed','closed'].includes(r.status)).length)}
  async function finance(){const [balances,vs]=await Promise.all([all('financialBalances'),all('vouchers')]);check();const summary=balances.map(b=>b.currency+': قبض '+money(b.receiptsMinor)+' / صرف '+money(b.paymentsMinor)+' / رصيد '+money(b.balanceMinor)).join(' • ');draw('كشف السندات المالية',['رقم السند','النوع','العملة','المبلغ','الطرف','البيان','الحالة'],vs.sort((a,b)=>a.number-b.number).map(v=>[v.number,v.kind==='receipt'?'قبض':'صرف',v.currency,money(v.amountMinor),v.party,v.description,v.reversedBy?'معكوس':v.reversalOf?'سند عكسي':'قائم']),summary||'لا توجد أرصدة')}
  function show(){check();content.replaceChildren(E('h3','التقارير والكشوفات'));if(scope.canReadFamilies)content.append(btn('كشف الأسر النشطة',families),btn('كشف البحث السنوي',research));if(scope.canFinance)content.append(btn('كشف السندات والأرصدة',finance));}
  nav.append(btn('التقارير',show));
 }
 root.AmalonaV7ReportsPanel=Object.freeze({attach,csv});if(typeof module!=='undefined'&&module.exports)module.exports=root.AmalonaV7ReportsPanel;
})(globalThis);
