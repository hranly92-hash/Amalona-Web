'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});try{
 const p=await b.newPage({viewport:{width:360,height:780}});
 await p.setContent('<html lang="ar" dir="rtl"><main id="settings"></main></html>');
 await p.addScriptTag({path:path.resolve('v7/client/institution-settings.js')});
 await p.evaluate(()=>{const rows=[];let user=null;window.testAPI={currentUser:()=>user,signIn:async()=>{user={uid:'test'}},signOut:async()=>{user=null},listMemberships:async()=>structuredClone(rows),create:async d=>{rows.push({institutionId:'org_'+'a'.repeat(32),name:d.name,role:'owner',status:'active'})},join:async d=>{rows.push({institutionId:d.institutionId,name:'مؤسسة أخرى',role:'',status:'pending'})},listRequests:async()=>[{uid:'synthetic',name:'مندوب تجريبي',status:'pending'}],listMembers:async()=>[],decide:async d=>{window.lastDecision=d}};AmalonaV7InstitutionSettings.mount(document.querySelector('#settings'),testAPI)});
 await p.getByRole('button',{name:'ربط حساب Google'}).click();
 await p.getByText('اسم المؤسسة',{exact:true}).waitFor();await p.locator('form').first().locator('input').fill('مؤسسة تجريبية');
 await p.getByRole('button',{name:'إنشاء مؤسسة',exact:true}).click();await p.getByText('مؤسسة تجريبية',{exact:true}).waitFor();
 await p.getByRole('button',{name:'طلبات الانضمام والأعضاء'}).click();await p.getByText('مندوب تجريبي',{exact:true}).waitFor();
 await p.locator('select').selectOption('accountant');await p.getByRole('button',{name:'اعتماد',exact:true}).click();assert.equal(await p.evaluate(()=>window.lastDecision.role),'accountant');
 const form=p.locator('form').nth(1);await form.locator('input[name=institutionId]').fill('org_'+'b'.repeat(32));await form.locator('input[name=name]').fill('اختبار');await p.getByRole('button',{name:'إرسال الطلب'}).click();await p.getByText('بانتظار الاعتماد',{exact:true}).waitFor();
 await p.getByRole('button',{name:'فصل الحساب السحابي'}).click();await p.getByRole('button',{name:'ربط حساب Google'}).waitFor();assert.equal(await p.getByText('مؤسسة تجريبية',{exact:true}).count(),0);
 await p.evaluate(()=>{document.querySelector('#settings').replaceChildren();AmalonaV7InstitutionSettings.mount(document.querySelector('#settings'),null)});await p.getByText('إدارة المؤسسات المتعددة قيد الاختبار.',{exact:false}).waitFor();
 await p.evaluate(()=>{
  document.querySelector('#settings').replaceChildren();window.prepareCount=0;window.listCount=0;window.pilotPermit=false;
  window.AmalonaV7PrepareExisting=async()=>{prepareCount++;};
  AmalonaV7InstitutionSettings.mount(document.querySelector('#settings'),null);
 });
 assert.equal(await p.evaluate(()=>prepareCount),0);
 await p.getByRole('button',{name:'تهيئة اتصال V7 من الإعدادات'}).click();assert.equal(await p.evaluate(()=>prepareCount),1);
 await p.evaluate(()=>{document.querySelector('#settings').replaceChildren();window.pilotAPI={pilotMode:true,currentUser:()=>({uid:'pilot-test'}),checkConnection:async()=>({available:pilotPermit,mode:'pilot'}),listMemberships:async()=>{listCount++;return []},signOut:async()=>{},create:async()=>{},join:async()=>{}};AmalonaV7InstitutionSettings.mount(document.querySelector('#settings'),pilotAPI)});
 await p.getByText('خدمة V7 ليست مفعّلة لهذا الحساب.',{exact:false}).waitFor();assert.equal(await p.evaluate(()=>listCount),0);assert.equal(await p.getByRole('button',{name:'إنشاء مؤسسة',exact:true}).count(),0);
 await p.evaluate(()=>{pilotPermit=true});await p.getByRole('button',{name:'إعادة التحقق'}).click();await p.getByRole('button',{name:'إنشاء مؤسسة',exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>listCount),1);assert.equal(await p.getByRole('button',{name:'تفعيل إشعارات هذا الجهاز'}).count(),0);
 console.log('V7 settings UI interaction test passed (synthetic adapter, not real Google or cloud).');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
