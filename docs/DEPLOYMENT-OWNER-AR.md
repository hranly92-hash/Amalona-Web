# إعداد النشر المؤسسي (مرة واحدة)

يُنفذ هذا الإعداد فقط بواسطة مالك مشروع Firebase وبعد التأكد من سيطرة المؤسسة على المستودع وفرع main. لا تتطلب الأعمال الإدارية اليومية الطرفية.

- لا ترفع مفتاح JSON أو كلمة مرور أو رمز وصول إلى المحادثة أو المستودع.
- راجع scripts/configure-deploy.sh قبل تشغيله. ينشئ هوية نشر محدودة لمشروع amalona-3c58f باستخدام Workload Identity Federation، ويقيّدها بمعرف المستودع والمالك ومسار Workflow والفرع.
- شغّل السكربت في Cloud Shell بحساب المالك. إذا ظهرت مشكلة أذونات أو طلب تفعيل فوترة فتوقف. لا تنتقل إلى خطة مدفوعة لمجرد تفعيل النشر.
- ضع متغيري AMALONA_WIF_PROVIDER وAMALONA_DEPLOY_SERVICE_ACCOUNT اللذين يطبعهما السكربت في Settings > Secrets and variables > Actions > Variables.
- من Actions اختر Publish tested Amalona release ثم Run workflow على main. يتوقف النشر إذا فشل اختبار أو كانت الهوية غير مهيأة.
- بعد نجاح النشر اليدوي يمكن للمالك تعيين AMALONA_AUTO_DEPLOY=true، أو إبقاؤه غير مفعل والموافقة يدويًا على كل إصدار.
- يوصى بحماية فرع main وبيئة production والمراجعة قبل نشر أي تحديث. صلاحية نشر الواجهة وقواعد الحماية حساسة حتى لو لم يُمنح الحساب حق قراءة سجلات Firestore مباشرة.
- نقل ملكية الإدارة داخل التطبيق لا ينقل ملكية Google Cloud أو GitHub تلقائيًا. ينبغي أن تكون حسابات المالك والمستودع والاستضافة تحت سيطرة المؤسسة، ويمكنها إلغاء هوية النشر متى شاءت.

وثائق Google: https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines
وثائق Firebase: https://firebase.google.com/docs/projects/iam/roles-predefined-product
