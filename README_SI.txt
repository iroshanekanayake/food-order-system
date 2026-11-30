FOOD ORDER SYSTEM v1.2 – LOGIN නැති සරල සංස්කරණය
====================================================

මෙම ZIP එකේ සියලුම Files එකම Root Level එකේ ඇත. Folder එකක් ඇතුළේ නැත.
GitHub Repository එකේ Root එකට Files සියල්ල Upload කර පැරණි Files Replace කරන්න.

ප්‍රධාන Pages
-------------
1. Customer Page: index.html
   - නම ඇතුළත් කිරීම
   - කෑම ප්‍රමාණය 1–4 තේරීම
   - ඇණවුම Submit කිරීම
   - Login අවශ්‍ය නැත.

2. Admin Page: admin.html
   - Login / Email / Password සම්පූර්ණයෙන් ඉවත් කර ඇත.
   - දිනය සහ කෑම විස්තරය සැකසීම
   - ඇණවුම් විවෘත / වසා දැමීම
   - Live Order List, Search සහ මුළු ගණන්
   - Order Delete
   - CSV/Excel සහ PDF/Print
   - Customer Link Copy

ZIP එකේ Files
-------------
index.html
admin.html
style.css
customer.js
admin.js
firebase-config.js
firestore.rules
firestore.indexes.json
firebase.json
README_SI.txt
.nojekyll

Firebase Project
----------------
Project ID: food-order-system-303f3
Web App Configuration එක firebase-config.js තුළ ඇත.
මෙය browser-side public configuration එකකි. Service Account private key හෝ
Firebase Admin SDK secret කිසිවිටෙක GitHub වෙත Upload නොකරන්න.

Firestore Rules යාවත්කාලීන කිරීම
---------------------------------
1. Firebase Console විවෘත කරන්න.
2. Firestore Database > Rules වෙත යන්න.
3. මෙම ZIP එකේ firestore.rules ගොනුවේ සම්පූර්ණ Code එක Paste කරන්න.
4. Publish කරන්න.

වැදගත් ආරක්ෂක සටහන – Login නැති නිසා
-------------------------------------
මෙය පරිශීලකයාගේ ඉල්ලීම අනුව Login නැති, සරල පද්ධතියකි.
Admin Page එකට Login හෝ Password ආරක්ෂාවක් නැත. admin.html URL එක දන්නා
ඕනෑම කෙනෙකුට Admin Dashboard එක විවෘත කර ඇණවුම් බැලීමට, මකා දැමීමට,
කෑම දිනය/විස්තරය වෙනස් කිරීමට සහ ඇණවුම් විවෘත/වසා දැමීමට හැකිය.

මෙම සැලසුම නිසා Firestore Rules මඟින් ඇණවුම් කියවීම සහ මකා දැමීම public කර ඇත.
එබැවින් Customer names සහ quantities ද රහස්‍ය දත්ත ලෙස ආරක්ෂා නොවේ.
මෙම අවදානම පිළිගෙන පමණක් මෙම Version එක භාවිතා කරන්න.

GitHub Pages
------------
Customer link: https://iroshanekanayake.github.io/food-order-system/
Admin link: https://iroshanekanayake.github.io/food-order-system/admin.html

Setup අවසන් වූ පසු Admin Page එක විවෘත කර දිනය සහ කෑම විස්තරය Save කරන්න.
ඉන්පසු "ඇණවුම් විවෘත කරන්න" ඔබන්න. Customer Link එක WhatsApp Group එකට යවන්න.
ඇණවුම් අවසන් වූ විට Admin Page එකෙන් "ඇණවුම් වසා දමන්න" ඔබන්න.

සටහන
-----
Firebase Rules Publish කිරීම GitHub Pages Upload කිරීමෙන් ස්වයංක්‍රීයව සිදු නොවේ.
Rules වෙනම Firebase Console එකේ Publish කළ යුතුය.
