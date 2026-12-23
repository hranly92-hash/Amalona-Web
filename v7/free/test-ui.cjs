'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const p=await browser.newPage({viewport:{width:360,height:780}});
 await p.setContent('<html lang="ar" dir="rtl"><main id="settings"></main></html>');
 await p.addScriptTag({path:path.resolve('v7/client/institution-settings.js')});
 await p.evaluate(()=>{
  const rows=[];let user=null,invite='a'.repeat(32);const api={freeMode:true,currentUser:()=>user,
   signIn:async()=>{user={uid:'ownerA',email:'synthetic@example.test'}},signOut:async()=>{user=null},
   listMemberships:async()=>structuredClone(rows),create:async d=>{rows.push({institutionId:'ownerA_1',name:d.name,role:'owner',status:'active'})},
   join:async()=>{},getInvite:async()=>invite,rotateInvite:async()=>{invite='b'.repeat(32);return invite},
   listRequests:async()=>[{uid:'alice',name:'الموظف',status:'approved'}],
   listMembers:async()=>[{uid:'alice',role:'delegate',status:'active'}],
   decide:async d=>{window.lastDecision=d}};
  AmalonaV7InstitutionSettings.mount(document.querySelector('#settings'),api);
 });
 await p.getByRole('button',{name:'ربط حساب Google'}).click();
 await p.locator('form').first().locator('input').fill('مؤسسة اختبار');
 await p.getByRole('button',{name:'إنشاء مؤسسة',exact:true}).click();
 await p.getByText('مؤسسة اختبار',{exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'فتح مساحة المؤسسة'}).count(),0,'Unverified operational workspace must stay closed');
 assert.equal(await p.getByLabel('رمز الانضمام',{exact:true}).inputValue(),'');
 await p.getByRole('button',{name:'عرض رمز الانضمام'}).click();
 assert.equal(await p.getByLabel('رمز الانضمام',{exact:true}).inputValue(),'a'.repeat(32));
 p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'تغيير رمز الانضمام'}).click();
 await p.waitForFunction(()=>document.querySelector('[aria-label="رمز الانضمام"]').value==='b'.repeat(32));
 await p.getByRole('button',{name:'طلبات الانضمام والأعضاء'}).click();
 await p.getByLabel('تعديل دور الموظف').selectOption('accountant');await p.getByRole('button',{name:'حفظ الدور'}).click();
 assert.equal(await p.evaluate(()=>window.lastDecision.role),'accountant');
 await p.getByRole('button',{name:'فصل الحساب السحابي'}).click();
 await p.getByRole('button',{name:'ربط حساب Google'}).waitFor();assert.equal(await p.getByText('مؤسسة اختبار',{exact:true}).count(),0);
 console.log('FREE_V7_UI=verified settings onboarding, invite rotation, role change, session cleanup');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
