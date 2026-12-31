# التحقق من الربط السحابي V7 – بيئة المحاكاة

- البناء `dist-v7-candidate` مستقل وغير مربوط بخادم الإنتاج.
- البناء الإضافي `dist-v7-emulator` للاختبارات على HTTP داخل localhost فقط؛ لا ينقل إلى أندرويد أو الاستضافة.
- مشروع المحاكاة `demo-amalona-v7` وحساباته من نطاق `example.test` اصطناعية. التحقق من App Check على الخادم يبقى إلزاميًا؛ رمز المحاكاة ليس إثبات جهاز حقيقيًا.
- استخدام Firebase Auth وFirestore وFunctions ومصادقة SDK، لا محولات مزيفة لاختبار الربط. الذاكرة المؤقتة ليست تخزينًا دائمًا، ولا تُرحل بيانات محلية ضمن هذه المرحلة.
- لا تفعل الخدمة في مشروع الإنتاج قبل اختيار بيئة اختبار فعلية مستقلة، وضبط App Check ومصادقة Google، واختبار الأجهزة والنسخ الاحتياطية.

## التشغيل الآلي

فرع `development/v7-multi-institution` وحده يشغّل workflow `V7 isolated candidate checks`. بعد بناء النسخة المحلية ينفّذ:

```sh
node v7/build-emulator-candidate.cjs
npx firebase emulators:exec --only auth,firestore,functions --project demo-amalona-v7 --config v7/firebase.emulator.json "node v7/tests/cloud-emulator.test.cjs"
```

يختبر افتتاح حساب، إنشاء مؤسستين، حفظ واسترجاع أسر منفصلة، طلب عضوية واعتمادها، تكليف الحارة، إلغاء العضوية، منع الهوية المجهولة ورفض الطلب دون App Check. لا تستخدم أي بيانات مؤسسة حقيقية.
