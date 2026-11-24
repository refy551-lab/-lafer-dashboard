# تشغيل لوحة LA FER (نفس طريقة لوحة حنان)

## ١. قاعدة البيانات (Supabase)
1. ادخلي supabase.com وسوي مشروع جديد باسم lafer.
2. افتحي SQL Editor، والصقي محتوى ملف setup.sql كامل.
3. في آخر سطر غيّري your-email@example.com لإيميلك، ثم اضغطي Run.
4. من Project Settings ← API انسخي Project URL ومفتاح anon public.
5. افتحي ملف config.js وحطي الرابط والمفتاح مكان النص العربي.

## ٢. الموقع (GitHub Pages)
1. في GitHub سوي مستودع جديد عام (Public) باسم lafer-dashboard.
2. Add file ← Upload files، وارفعي كل الملفات (ما عدا setup.sql وهذا الملف).
3. Settings ← Pages ← Branch: main ← Save.
4. بعد دقيقة يطلع الرابط: https://اسم-حسابك.github.io/lafer-dashboard/

## ٣. ربط الدخول
1. في Supabase: Authentication ← URL Configuration.
2. حطي رابط الموقع في Site URL وفي Redirect URLs.
3. الدخول بالإيميل وكلمة المرور يشتغل مباشرة. لو تبين Google، فعّليه من Authentication ← Providers مثل لوحة حنان.

## ٤. على الآيباد أو الجوال
افتحي الرابط في Safari ← مشاركة ← إضافة إلى الشاشة الرئيسية.
