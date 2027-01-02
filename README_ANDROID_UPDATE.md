# دليل بناء Android APK ونظام التحديث التلقائي — Super Mind

## 1. معلومات الإصدار الحالي المبني فعلياً
- **اسم التطبيق:** Super Mind
- **Package Name:** `com.supermind.fatmaeldeep`
- **versionCode (Gradle):** `6`
- **versionName (Gradle):** `2.4.0`
- **نوع البناء:** Real Android Gradle Debug Build (`Capacitor 6` + `AGP 8` + `OpenJDK 17` + `Android SDK 34`)
- **Min / Target SDK:** `22` / `34`
- **الحجم:** `7,276,748` بايت (~6.94 MiB)
- **SHA-256:** `f9e80b15fe5ea02178577d7e9f6df3e17fe941535452b13dcc7e4e690eb72abf`
- **أماكن حفظ الملف (نسختان متطابقتان تماماً):**
  - `APK_DOWNLOAD/app-debug.apk`
  - `.build-outputs/app-debug.apk`

## 2. التقنية وهيكل المشروع
- **الواجهة الأمامية:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (مجمّعة داخل `dist/` ومضمّنة داخل التطبيق في `assets/public/`).
- **الخادم (Backend):** Express (`server.ts`) مع تخزين دائم في `data/store.json`.
- **غلاف Android:** Capacitor 6 + كود Java أصلي داخل `MainActivity.java` يربط الواجهة بواجهة `@JavascriptInterface` باسم `SuperMindNative`.
- **ربط رقم الإصدار:** يُقرأ رقم الإصدار داخل APK مباشرة من `BuildConfig.VERSION_NAME` و `BuildConfig.VERSION_CODE` المولّدَين من إعدادات Gradle (`buildFeatures { buildConfig true }`)، ويظهر أسفل الصفحات الرئيسية بصيغة `Version 2.4.0 (6)`.

## 3. الصلاحيات المضمّنة في `AndroidManifest.xml`
- `android.permission.INTERNET` (الاتصالات المشفّرة عبر HTTPS فقط؛ `usesCleartextTraffic="false"`)
- `android.permission.RECORD_AUDIO` و `android.permission.MODIFY_AUDIO_SETTINGS` (للمحادثات الصوتية)
- `android.permission.POST_NOTIFICATIONS` (لإشعارات التحديث على Android 13+)
- `android.permission.REQUEST_INSTALL_PACKAGES` (لفتح مثبّت Android الرسمي عبر `FileProvider` بعد التحقق من الملف)

## 4. كيف يعمل نظام التحديث التلقائي
1. عند فتح التطبيق أو عودته للواجهة (أو عند الضغط على **التحقق من وجود تحديث** في الفوتر)، يستعلم التطبيق من `GET /api/app-version`.
2. داخل Android APK، تتم مقارنة `versionCode` المنشور على السيرفر مع `BuildConfig.VERSION_CODE` المثبت فعلياً.
3. **إذا لم يوجد تحديث (عند الفحص اليدوي):** تظهر رسالة `"أنت تستخدم أحدث إصدار من التطبيق"` مع إشعار محلي اختياري.
4. **إذا وُجد تحديث أحدث:** تظهر نافذة `"يتوفر تحديث جديد للتطبيق"` تتضمن:
   - رقم الإصدار الحالي ورقم الإصدار الجديد.
   - ملاحظات التحديث وتاريخ النشر.
   - زر **تحديث الآن** وزر **لاحقًا** (يُخفى زر "لاحقًا" في التحديث الإجباري أو إذا كان الإصدار الحالي أقل من `minSupportedVersionCode`).
5. **أثناء التنزيل والتحقق:**
   - يرفض التطبيق أي رابط غير `https://`.
   - يعرض شريط ونسبة تقدم التحميل الفعلية لحظياً.
   - يحفظ التنزيل في ملف مؤقت `.part` داخل `cacheDir/updates/`.
   - يرفض الملفات غير المكتملة أو الأصغر من 1 MB.
   - يتحقق من بصمة **SHA-256** الفعلية للملف ويحذف الملف فوراً إذا لم تطابق القيمة المسجّلة على السيرفر.
6. **التثبيت والحفاظ على البيانات:** يستخدم `FileProvider` و `Intent.ACTION_VIEW` (`application/vnd.android.package-archive`) لفتح مثبّت Android الرسمي دون مسح بيانات المستخدمين أو إعداداتهم (وعلى Android 8+ يوجّه المستخدم لإذن التثبيت من هذا المصدر رسمياً إن لم يكن مفعّلاً).
7. **انقطاع الإنترنت:** يعرض رسالة واضحة عند الفحص اليدوي أو التنزيل دون تعطيل التطبيق.

## 5. نقاط API الخاصة بنظام التحديثات
| المسار | الوصف | الصلاحية |
| --- | --- | --- |
| `GET /api/app-version` | يعيد بيانات الإصدار المنشور (`versionCode`, `versionName`, `apkDownloadUrl`, `releaseNotes`, `publishedAt`, `minSupportedVersionCode`, `mandatory`, `sha256`, `hasServerApk`, `serverApkSha256`, `fcmConfigured`) | عام |
| `GET /api/app/download-apk` | يبث ملف `APK_DOWNLOAD/app-debug.apk` مع ترويسة `X-APK-SHA256` | عام |
| `GET /api/admin/release` | جلب إعدادات الإصدار الحالية للوحة المدير | Owner فقط |
| `PUT /api/admin/release` | تحديث بيانات الإصدار (يقبل `https://` أو `/api/app/download-apk` فقط، ويتحقق من SHA-256 بطول 64 رمز Hex) | Owner فقط |
| `POST /api/admin/broadcast-update` | إرسال تنبيه تحديث داخل التطبيق لجميع المستخدمين | Owner فقط |

> **ملاحظة مهمة حول رابط السيرفر:** بيئة المعاينة في AI Studio محمية ببوابة تحقق من الجلسة ولا تُعد دليلاً عامًا يوصله تطبيق Android. لنشر التحديثات فعلياً، انشر `server.ts` وتطبيق الويب على نطاق HTTPS عام، ثم افتح **لوحة تحكم المدير ← إدارة الإصدار** وأدخل الرابط العام في حقل **رابط سيرفر AI Studio العام**. يحفظ الإعداد في بيانات المتصفح أو APK على كل جهاز عند إدخاله داخله، ولا يُنقل تلقائياً إلى هواتف أخرى؛ يمكن أيضاً تضمينه في البناء عبر `VITE_API_BASE_URL`. لا تستخدم رابط المعاينة المحمي كـ API قاعدة لإصدار APK.

## 6. خطوات إعادة البناء ونشر إصدار جديد
1. عدّل `dist/` بتشغيل:
   ```bash
   npm run build
   ```
2. داخل مشروع Android المبني بـ Capacitor 6:
   - زد `versionCode` بمقدار 1 (مثال: من `3` إلى `4`).
   - حدّث `versionName` (مثال: من `"2.3.0"` إلى `"2.3.1"`).
   - تأكد من وجود `buildFeatures { buildConfig true }` في `android/app/build.gradle`.
   - انسخ ملفات `dist/` (بعد استبعاد `server.mjs`, `server.mjs.map`, `server.js`) إلى مجلد الويب الخاص بـ Capacitor ثم نفّذ:
     ```bash
     npx cap copy android
     cd android
     ./gradlew assembleDebug --no-daemon
     ```
3. انسخ الملف الناتج `android/app/build/outputs/apk/debug/app-debug.apk` إلى:
   - `APK_DOWNLOAD/app-debug.apk`
   - `.build-outputs/app-debug.apk`
4. احسب SHA-256:
   ```bash
   sha256sum APK_DOWNLOAD/app-debug.apk
   ```
5. من **لوحة تحكم المدير ← إدارة التحديثات وإصدارات Android**:
   - أدخل `versionName` و `versionCode` الجديدين.
   - أدخل رابط APK بصيغة `https://` (أو `/api/app/download-apk`).
   - اضغط زر ملء بصمة SHA-256 تلقائياً من الملف الموجود على السيرفر.
   - أضف ملاحظات التحديث وحدد إن كان اختيارياً أم إجبارياً، ثم احفظ.

> **قاعدة مهمة للتحديثات:** احتفظ بنفس مفتاح التوقيع (`debug.keystore` للـ Debug أو نفس `release.keystore` للنسخ الرسمية) عند ترقية التطبيق على الهواتف حتى يسمح Android بالتثبيت فوق الإصدار السابق مع الحفاظ على جميع بيانات المستخدمين.

## 7. حالة إشعارات Android و Firebase Cloud Messaging (FCM)
- **الإشعارات المحلية داخل Android:** مفعّلة بالكامل عبر `NotificationChannel` باسم `supermind_updates` مع طلب إذن `POST_NOTIFICATIONS` على Android 13+، ومنع تكرار الإشعار لنفس `versionCode` عبر `SharedPreferences`، وزر تفعيل/إيقاف الإشعارات داخل نافذة التحديث.
- **إشعارات الدفع السحابية (FCM):** غير مفعّلة حالياً في هذا المستودع لأنه لا يوجد ملف `google-services.json` ولا مفتاح خادم `FIREBASE_SERVICE_ACCOUNT_JSON`. لا يحتوي التطبيق أو السيرفر على أي مفاتيح وهمية أو سرية.
- **لتفعيل FCM لاحقاً بشكل حقيقي:**
  1. أنشئ مشروع Firebase وأضف تطبيق Android بالمعرّف `com.supermind.fatmaeldeep`.
  2. ضع ملف `google-services.json` داخل `android/app/` (يفعّل `build.gradle` تلقائياً ملحق `com.google.gms.google-services`).
  3. أضف اعتمادية `firebase-messaging` وخدمة `FirebaseMessagingService` لاشتراك المستخدمين في Topic مثل `supermind_updates`.
  4. ضع متغير البيئة السري `FIREBASE_SERVICE_ACCOUNT_JSON` على الخادم فقط (لا تضعه أبداً داخل ملفات العميل أو APK) وأرسل منه رسالة FCM عند نشر إصدار جديد.

## 8. ما تم التحقق منه داخل بيئة البناء
- نجاح بناء الويب `npm run build` والفحص `tsc --noEmit`.
- نجاح بناء Gradle الأصلي `./gradlew assembleDebug` وتوليد ملف APK فعلي بحجم `7,276,748` بايت.
- تطابق النسختين `.build-outputs/app-debug.apk` و `APK_DOWNLOAD/app-debug.apk` ببصمة SHA-256 واحدة.
- نجاح فحص التوقيع (`apksigner verify`), وفحص الحزمة (`aapt dump badging`), وسلامة الأرشيف (`zipfile.testzip()`).
- **تنبيه صادق:** لا يتوفر جهاز Android فعلي أو محاكي داخل بيئة البناء هذه، لذا يُرجى اختبار التثبيت الفعلي وتشغيل الإشعارات والتحديث على هاتف Android حقيقي قبل التوزيع العام.
