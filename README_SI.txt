FOOD ORDER SYSTEM v1.0 – සිංහල Setup Guide
================================================

මෙම Project එකේ අඩංගු දේ:
- index.html              : පාරිභෝගික Order Form
- admin.html              : Admin Dashboard
- style.css               : Design
- customer.js             : Customer Form logic
- admin.js                : Admin logic
- firebase-config.js      : ඔබගේ Firebase config
- firestore.rules        : Database Security Rules
- firebase.json           : Firebase Hosting config

වැදගත්:
මෙය Source Code සම්පූර්ණ Project එකකි. Firebase Project එක ඔබගේ ගිණුමේ නිර්මාණය කර
Web App config එක ඇතුළත් කරන තුරු Live ඇණවුම් ලබාගත නොහැක.

A. Firebase Project එක සකස් කිරීම
---------------------------------
1. https://console.firebase.google.com/ වෙත යන්න.
2. Add project තෝරා food-order-system වැනි නමක් දෙන්න.
3. Google Analytics අවශ්‍ය නැත්නම් Off කරන්න.
4. Project එක තුළ Web App එකක් Add කරන්න (</> icon).
5. Firebase SDK configuration එකේ apiKey, authDomain, projectId, appId පිටපත් කරන්න.
6. firebase-config.js විවෘත කර අදාළ values වෙනස් කරන්න.
   firebaseConfig object එකේ අනිත් code වෙනස් නොකරන්න.

B. Firestore සකස් කිරීම
----------------------
1. Firebase Console > Build > Firestore Database > Create database.
2. Production mode තෝරන්න.
3. Location එක ඔබට සුදුසු ආසන්න region එකක් තෝරන්න. තෝරාගත් පසු වෙනස් කිරීම අසීරුයි.
4. Firestore > Rules වෙත ගොස් Project එකේ firestore.rules file එකේ සම්පූර්ණ content
   Paste කර Publish කරන්න.

C. Admin Login සකස් කිරීම
-------------------------
1. Firebase Console > Build > Authentication > Get started.
2. Sign-in method > Email/Password enable කරන්න.
3. Authentication > Users > Add user තෝරන්න.
4. Admin සඳහා Email සහ ශක්තිමත් Password එකක් සාදන්න.
5. Public sign-up form එකක් මෙම App එකේ නැත. Admin account එක Console එකෙන් පමණක් සාදන්න.
6. එම Email/Password භාවිතයෙන් /admin.html වෙත Login වන්න.

D. Local පරීක්ෂාව සහ Hosting
-----------------------------
1. Node.js සහ Firebase CLI install කරන්න:
   npm install -g firebase-tools
2. Project folder එක තුළ terminal එකක් විවෘත කරන්න.
3. Firebase login:
   firebase login
4. ඔබගේ Firebase Project එක තෝරන්න:
   firebase use --add
5. Deploy:
   firebase deploy --only firestore:rules,hosting

Deploy අවසන් වූ පසු Firebase Hosting URL එක ලැබේ.
Customer Form: https://YOUR-PROJECT.web.app/
Admin:         https://YOUR-PROJECT.web.app/admin.html

E. දිනපතා භාවිතය
-----------------
1. Admin URL එක විවෘත කර Login වන්න.
2. ඇණවුම් දිනය සහ කෑම විස්තරය සකසා Save කරන්න.
3. ඇණවුම් විවෘතව ඇති බව තහවුරු කරන්න.
4. Customer Link එක WhatsApp Group එකට යවන්න.
5. Dashboard එකෙන් එදින ඇණවුම් සහ එකතුව බලන්න.
6. PDF / Print ඔබා Print dialog එකෙන් "Save as PDF" තෝරන්න.
7. CSV බොත්තමෙන් Spreadsheet-compatible CSV ගොනුව ලබාගන්න.
8. ඇණවුම් අවසන් වූ විට "ඇණවුම් වසා දමන්න" ඔබන්න.

සීමා සහ ආරක්ෂාව පිළිබඳ සටහන්
-----------------------------
- Customer form එකට Internet data අවශ්‍යයි.
- Customer එකම දිනයේ එකම නමෙන් නැවත Submit කළහොත් duplicate වීම වැළැක්වීමට
  එකම order document ID එක භාවිතා කරයි. නම එකම පුද්ගලයන් දෙදෙනෙකු සිටියහොත්
  එකම නමක් යටතේ ගැටලුවක් ඇති විය හැක. එවැනි අවස්ථාවකට පසුව phone suffix හෝ
  unique code එකක් එක් කළ හැක.
- Customer කෙනෙකුට orders කියවීමට/මකා දැමීමට/වෙනස් කිරීමට Security Rules ඉඩ නොදේ.
- Authenticated Admin account එකකට සියලු orders කියවීමට සහ කළමනාකරණය කිරීමට හැක.
  Admin account එක කිසිවෙකුට බෙදා නොදෙන්න.
- Public config document එකෙන් active order date/title/open status පමණක් කියවිය හැක.
- Spark plan එකේ usage quotas ඇත. සීමා ඉක්මවුවහොත් සේවාව මාසයේ ඉතිරි කාලයට නවතින්න
  පුළුවන්; වියදම් නොවුණත් service availability සීමා විය හැක.
- මෙය පළමු Version එකකි. Launch කිරීමට පෙර ඔබේම test orders කිහිපයකින් පරීක්ෂා කරන්න.

Firebase pricing: https://firebase.google.com/pricing
Firebase Spark plan: https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
