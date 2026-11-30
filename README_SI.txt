FOOD ORDER SYSTEM v1.1 – සිංහල Setup Guide
================================================

මෙම ZIP එකේ සියලුම Files එකම Root Level එකේ ඇත. Folder එකක් නැත.
GitHub Repository එකේ Root එකට Files සියල්ල Upload කරන්න.

ප්‍රධාන Features
----------------
- Customer Form: නම සහ කෑම ප්‍රමාණය (1–4) පමණයි.
- දවසකට එක් කෑම වර්ගයක්: Admin විසින් දිනය සහ කෑම විස්තරය සකසයි.
- Live status: Admin ඇණවුම් විවෘත/වසා දැමූ විට Customer Form එක ස්වයංක්‍රීයව යාවත්කාලීන වේ.
- Admin Login: Firebase Email/Password.
- Admin allow-list: Firestore admins/{Admin UID} ලේඛනයේ enabled=true විය යුතුය.
- Live Orders: Dashboard එකට අලුත් ඇණවුම් ස්වයංක්‍රීයව පෙන්වයි.
- Search, delete, totals, CSV/Excel export සහ PDF/Print.
- WhatsApp Group එකට යැවීමට Customer Link Copy පහසුකම.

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

A. Firebase Project එක
----------------------
Firebase Project ID: food-order-system-303f3
Web App Config එක firebase-config.js තුළ දැනටමත් ඇතුළත් කර ඇත.
මෙය public browser configuration එකකි. Service Account private key හෝ Password
කිසිවිටෙක GitHub වෙත Upload නොකරන්න.

B. Firestore Rules
------------------
Firebase Console > Firestore Database > Rules වෙත යන්න.
මෙම ZIP එකේ firestore.rules ගොනුවේ සම්පූර්ණ Code එක Paste කර Publish කරන්න.
මෙම Version එකේ Rules මඟින්:
- Public customer කෙනෙකුට active order settings කියවිය හැක.
- ඇණවුම් විවෘත නම් පමණක් නිවැරදි fields සහිත order එකක් Create කළ හැක.
- Customer කෙනෙකුට orders කියවීමට/වෙනස් කිරීමට/මකා දැමීමට නොහැක.
- Admin UID එක admins Collection එකේ enabled=true නම් පමණක් Admin ක්‍රියාකාරකම් කළ හැක.
- Admin allow-list ලේඛන Console එකෙන් පමණක් කළමනාකරණය කරයි.

C. Authentication සහ Admin
---------------------------
1. Firebase Console > Authentication > Sign-in method.
2. Email/Password Enable කර Save කරන්න.
3. Authentication > Users > Add user මඟින් Admin Email සහ Password සාදන්න.
4. අදාළ User UID එක Copy කරන්න.
5. Firestore > Data > Start collection:
   Collection ID: admins
   Document ID: (Admin User UID)
   Field: enabled | Type: boolean | Value: true
6. Admin Dashboard එක: /admin.html

D. GitHub Pages
---------------
1. මෙම ZIP එක Extract කරන්න.
2. Files සියල්ල GitHub Repository Root එකට Upload කර Commit කරන්න.
3. Repository > Settings > Pages වෙත යන්න.
4. Build and deployment > Deploy from a branch තෝරන්න.
5. Branch: main සහ Folder: /(root) තෝරා Save කරන්න.
6. Deploy සම්පූර්ණ වූ පසු Customer Page එක විවෘත කරන්න.

Repository නම food-order-system සහ GitHub username iros... නම් URL ආකෘතිය:
https://YOUR-GITHUB-USERNAME.github.io/food-order-system/
Admin:
https://YOUR-GITHUB-USERNAME.github.io/food-order-system/admin.html

E. Firebase Authentication Authorized Domains
------------------------------------------------
Firebase Console > Authentication > Settings > Authorized domains වෙත යන්න.
ඔබගේ GitHub Pages hostname එක (උදා: YOUR-GITHUB-USERNAME.github.io) නොමැති නම්
Add domain මඟින් එක් කරන්න. Email/Password Login සඳහා මෙය අවශ්‍ය විය හැක.

F. පළමු භාවිතය
---------------
1. Admin URL එක විවෘත කර Email/Password මඟින් Login වන්න.
2. ඇණවුම් දිනය සහ කෑම විස්තරය ඇතුළත් කරන්න.
3. "සැකසුම් Save කරන්න" ඔබන්න.
4. "ඇණවුම් විවෘත කරන්න" ඔබන්න.
5. "Customer Link Copy" ඔබා WhatsApp Group එකට Paste කර යවන්න.
6. Customerලා නම සහ ප්‍රමාණය තෝරා Submit කරයි.
7. Admin Dashboard එකට ඇණවුම් Live පෙන්වයි.
8. CSV/Excel හෝ PDF/Print භාවිතා කර වාර්තාව ගන්න.
9. අවසන් වූ විට "ඇණවුම් වසා දමන්න" ඔබන්න.

සීමා සහ වැදගත් සටහන්
--------------------
- Customerලාට Internet Data අවශ්‍ය වේ; මෙය WhatsApp ඇතුළත Native Form එකක් නොවේ.
  WhatsApp Group එකට Website Link එකක් යැවීමයි ක්‍රමය.
- එකම දිනයේ එකම නමෙන් දෙවන ඇණවුමක් යැවීම duplicate ලෙස අවහිර වේ.
  එකම නම ඇති පුද්ගලයන් දෙදෙනෙක් සිටී නම් නමට වෙනස් හඳුනාගත හැකි කොටසක් එක්කරන්න.
- Customer Form එකේ Phone Number field එකක් байхෙන්නේ නැත.
- Firebase Spark plan එකට usage limits ඇත. නොමිලේ සීමා ඉක්මවූ විට සේවාව තාවකාලිකව සීමා විය හැක.
- මෙම ZIP එකෙන් Firestore Rules publish කිරීම ස්වයංක්‍රීයව සිදු නොවේ. Console එකට
  Rules paste කර Publish කළ යුතුය.
- GitHub Pages සහ Firebase Firestore එකිනෙකට වෙනස් සේවා දෙකකි. GitHub Pages website එක
  සපයන අතර Firebase Authentication/Firestore දත්ත හා Login සපයයි.
- Launch කිරීමට පෙර Admin Login, test order, duplicate order, close orders, CSV සහ PDF
  සියල්ල පරීක්ෂා කරන්න.

Firebase Pricing:
https://firebase.google.com/pricing
Firebase Authentication docs:
https://firebase.google.com/docs/auth
Firestore Security Rules:
https://firebase.google.com/docs/firestore/security/get-started
