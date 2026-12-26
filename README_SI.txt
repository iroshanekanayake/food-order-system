FOOD ORDER SYSTEM v1.8 – CUSTOMER + MANAGEMENT APPS
===================================================

ZIP එකේ සියලුම files root එකේ ඇත. Folder එකක් ඇතුළේ නැත.
පැරණි repository files replace කර මේ ZIP එකේ සියලු files upload කරන්න.

APP LINKS
---------
Customer: https://iroshanekanayake.github.io/food-order-system/
Management: https://iroshanekanayake.github.io/food-order-system/admin.html

අලුත් පහසුකම්
-------------
1. Management App එකෙන් දිනපතා විවෘත වන වේලාව තෝරන්න.
2. Management App එකෙන් ඇණවුම් අවසන් වන වේලාව තෝරන්න.
3. අවසන් වේලාව පසු වූ විට Customer App එකෙන් Submit කිරීම ස්වයංක්‍රීයව නවතී.
4. Customer App එකේ ඇණවුම් කළ හැකි වේලාව පැහැදිලිව පෙන්වයි.
5. Admin ට අවශ්‍ය විට වේලාවට පෙරද ඇණවුම් වසා දැමිය හැක.
6. Customer පළමුව නම සහ ප්‍රමාණය ඇතුළත් කර Preview එකක් බලයි.
7. දෙවන වරට “ඔව්, ඇණවුම තහවුරු කරන්න” තෝරාගත් පසු පමණක් Order එක Save වේ.
8. Order එක යැවූ පසු Admin විසින් සකස් කළ මිනිත්තු ගණන ඇතුළත Customer ට එය අවලංගු කළ හැක.
9. Cancel window එක: 1, 2, 3, 5 හෝ 10 minutes. Default = 2 minutes.
10. වේලාවන් Sri Lanka time (Asia/Colombo, UTC+05:30) අනුව ගණනය වේ.
11. Customer නම සමඟ 07XXXXXXXX ආකාරයේ දුරකථන අංකය අනිවාර්යයෙන් ලබාගනී.
12. Management App එකේ Image / WhatsApp බොත්තමෙන් අද ඇණවුම් PNG රූපයක් ලෙස සකස් කර Android Share Sheet හරහා WhatsApp වෙත යැවිය හැක.
13. App එකට අලුත් Version එකක් ලැබුණු විට Update notification එකක් පෙන්වයි. “දැන් Update කරන්න” තෝරාගත් පසු App එක reload වේ.
14. Management Dashboard එකේ Install බොත්තම, Save success status line, Excel/CSV සහ PDF/Print බොත්තම් ඉවත් කර ඇත.
15. දිනය Asia/Colombo (ශ්‍රී ලංකා වේලාව) අනුව ස්වයංක්‍රීයව අද දිනයට මාරු වේ.
16. අලුත් දිනය ආරම්භ වූ විට Management App එක activeOrder දිනය අදට යාවත්කාලීන කර Orders ස්වයංක්‍රීයව වසා දමයි. නැවත භාරගැනීමට Management App එකෙන් “ඇණවුම් විවෘත කරන්න” තෝරන්න.
17. Customer App එක පැරණි දිනයක් තිබුණත් අද දිනය පෙන්වයි; Management App එකෙන් අද දිනය ආරම්භ කර Orders විවෘත කරන තෙක් Submit කිරීමට ඉඩ නොදෙයි.

GITHUB UPLOAD
-------------
1. Repository එකේ පැරණි files replace කර v1.6 ZIP එකේ files සියල්ල upload කරන්න.
2. Commit changes කරන්න.
3. GitHub Pages update වූ පසු Customer සහ Management links වෙන වෙනම පරීක්ෂා කරන්න.

FIRESTORE RULES – අනිවාර්යයි
----------------------------
GitHub upload කිරීමෙන් Firebase Rules ස්වයංක්‍රීයව update නොවේ.
Firebase Console > Firestore Database > Rules වෙත යන්න.
මෙම ZIP එකේ firestore.rules ගොනුවේ සම්පූර්ණ code එක paste කර Publish කරන්න.
මෙම Version එකේ දුරකථන අංකය අනිවාර්ය බැවින් අලුත් Rules Publish කිරීම අත්‍යවශ්‍යයි. දිනය ස්වයංක්‍රීයව මාරු කිරීම සඳහා අලුත් Rules අවශ්‍ය නොවේ; දැනට පවතින Rules භාවිතා කළ හැක.
එසේ නොකළහොත් නව schedule validation සඳහා අලුත් Rules publish කිරීම අනිවාර්යයි.

වැදගත් ආරක්ෂක සටහන
-------------------
මෙය Login නැති සරල සංස්කරණයයි. දැනට පවතින architecture එක අනුව orders read/delete සඳහා public access ඇත.
ඒ නිසා Management URL එක රහසිගත ආරක්ෂක ක්‍රමයක් නොවේ; URL එක දන්නා අයෙකුට දත්ත බැලීමට හෝ delete කිරීමට හැකිය.
Customer cancel පහසුකම ද මෙම public delete permission එක භාවිතා කරයි.
පුද්ගලික හෝ සංවේදී දත්ත සඳහා Login සහිත admin authentication එකක් භාවිතා කළ යුතුය.

NOTES
-----
- Cancel button එක submit කළ එම browser session එකේ පමණක් පවතී. Page refresh/close කළ පසු එම customerට undo button එක නැවත නොපෙන්වයි. Cancel countdown එක Firestore server-created timestamp එක මත ගණනය වේ.
- Admin dashboard එකෙන් orders ඕනෑම වේලාවක මකා දැමිය හැක.
- Firebase Rules publish කළ පසු පමණක් server-side opening/closing time validation ක්‍රියාත්මක වේ.


18. Management App එකේ “Notification සක්‍රිය කරන්න” ඔබා Android Notification permission ලබාදිය හැක.
19. Management App එක foreground/background එකේ ක්‍රියාත්මකව සිටින විට අවසන් වේලාවට local timer එකකින් notification එකක් පෙන්වීමට උත්සාහ කරයි.
20. Notification එක Touch කළ විට Management App එක විවෘත වී අද Order Image එක සකස් කරයි.

NOTIFICATION LIMITATION
-----------------------
මෙය server push හෝ Android native alarm එකක් නොවේ. Pure PWA එකකට phone එක lock වූ විට, browser එක OS එකෙන් suspend/kill කළහොත්, battery saver ක්‍රියාත්මක වූ විට හෝ app එක force-stop කළ විට නියමිත වේලාවට notification එක පෙන්වීම සහතික කළ නොහැක.
Reliable scheduled notification සඳහා server-side push service එකක් හෝ native Android app/background alarm එකක් අවශ්‍ය විය හැක. මෙම version එක නොමිලේ best-effort local notification එකක් පමණක් සපයයි.


VERSION 1.9 - CUSTOMER ORDER RECEIPT
- Customer submits an order and sees a generated image receipt for their own order.
- Customer can download or share the receipt image.
- Customer page does not provide edit or cancel/delete controls after submission.
- Duplicate protection: same normalized name + phone number + order date uses the same Firestore document ID; Firestore create-only rules reject a second submission.
- No Firestore Rules update is required for this feature; existing rules already reject duplicate document IDs and deny customer updates.


V1.10 Customer Live Order Board:
- Customer App එකේ අද දවසේ සියලුම ඇණවුම් සජීවීව පෙන්වයි.
- නම සහ කෑම ප්‍රමාණය පමණක් පෙන්වයි; දුරකථන අංක සඟවා ඇත.
- මුළු ඇණවුම් ගණන සහ මුළු කෑම ප්‍රමාණය පෙන්වයි.
- සම්පූර්ණ ලැයිස්තුව Image එකක් ලෙස Download කළ හැකියි.
- Customer පැත්තෙන් Edit/Delete පහසුකම් නැත.


Version 1.12: Customer App එකේ Order Image සහ සියලු Order List Image Download/Share බොත්තම් ඉවත් කර ඇත. Customerලාට ලැයිස්තුව සහ තමන්ගේ Order විස්තර තිරයේ පමණක් බැලිය හැක. Image Download පහසුකම Management App එකේ පමණක් පවතී.


VERSION 1.12 නව විශේෂාංග
- Management Settings Save කළ පසු දෛනික කාලසටහන සක්‍රිය වේ.
- Opening Time පැමිණි විට Customer App සහ Management App දෙකේම ඇණවුම් ස්වයංක්‍රීයව විවෘත වේ.
- Closing Time පැමිණි විට ඇණවුම් ස්වයංක්‍රීයව නවතී.
- කාලසටහන සක්‍රියව තිබේ නම් අලුත් ශ්‍රී ලංකා දිනයේද එම වේලා සැකසුම ක්‍රියාත්මක වේ.
- Management Dashboard එකේ Settings පැනලය ⚙️ Settings බොත්තමෙන් පෙන්වන්න/සඟවන්න පුළුවන්.
- Customer සහ Management App දෙකටම නව Premium Theme එකක් එක්කර ඇත.
සටහන: ස්වයංක්‍රීය විවෘත/වසා දැමීම Firebase හි සුරකින කාලසටහන අනුව Apps වල වේලා පරීක්ෂාවෙන් සිදුවේ. නිශ්චිත වේලාවට වෙනම push notification යැවීම සඳහා app/browser එක පසුබිමේ ධාවනය වීම හෝ server-side scheduler එකක් අවශ්‍ය වේ.


Version 1.13: Customer App එකේ දින මාරුවීමෙන් පසු අද විවෘත වන වේලාව පැමිණෙන තුරු පෙර දිනයේ LIVE Order List එක පෙන්වයි. අද ආරම්භක වේලාවෙන් පසු අද දිනයේ ලැයිස්තුවට මාරු වේ. Management App එකට Home / Orders / Settings පහළ Navigation Bar එකක් එක් කර ඇත. Customer App එකට Navigation Bar එකක් එක් කර නැත.


VERSION 1.14 UPDATE
- Admin top Settings button removed; Settings is opened from the bottom navigation only.
- Admin navigation active color changed to match the purple theme; blue tap/focus glow removed.
- Optional egg-meal choice can be enabled from Admin Settings when available. It is hidden from customers when disabled or outside the order window, and automatically resets after the closing time/new day.
- Normal and egg meal unit prices are configurable in Admin Settings. Customer sees unit price and calculated total before confirming.
- Orders store meal type, unit price and total price; Admin list and customer live board show the meal type.
- IMPORTANT: Deploy the included firestore.rules to Firebase Rules before using v1.14. The new order fields and settings fields are validated by these rules.
- Existing historical orders remain in Firestore. Old order records without mealType/price display as normal with zero/unspecified price.


VERSION 1.15 THEME UPDATE
- Both Customer and Management apps use a deep forest-green / charcoal neumorphic theme inspired by the supplied LIFE-BUDDY screenshot.
- Raised glossy mint-green primary buttons and dark teal outlined secondary buttons.
- Management bottom navigation active state uses mint green instead of orange/purple.
- Removed duplicate Settings shortcut from the control-center heading; Settings remains in the bottom navigation.
- Removed blue touch highlight/focus glow and applied a teal/mint keyboard focus indicator.
- Updated PWA theme and background colors and Service Worker cache to v1.19.


V1.16 THEME UPDATE
- Management Settings now include Forest, Ocean, Sunset, Royal and Night themes.
- Profile/accent colour and wallpaper selections are stored in Firestore settings/activeOrder.
- Customer App listens to the same Firestore settings document and applies the selected theme live.
- Firestore Rules were extended to validate appTheme, profileColour and appWallpaper. Publish the included firestore.rules before using the new theme settings.
- Order availability status and opening/closing time notices are larger and use clear green/red emphasis.


v1.19 Design update:
- Imported the LIFE-BUDDY reference theme palettes and six wallpaper gradients.
- Theme, profile accent colour and wallpaper remain synced to Customer and Management apps through Firestore.
- Updated controls with the light neumorphic appearance and soft cyan edges.


v1.19 Design rebuild:
- LIFE-BUDDY reference HTML visual system recreated for Customer and Management apps.
- Five theme palettes, six preset wallpapers, profile accent colours, neumorphic buttons/cards and wallpaper brightness slider.
- Wallpaper brightness is stored in Firestore order settings and syncs to Customer App.
- Old Food Order theme CSS overrides are superseded by the new v1.19 design layer; order and Firebase logic retained.


v1.19 Firestore Rules Fix: wallpaperBrightness field එකට 50-100 අතර integer අගයක් Save කිරීමට Rules අවසරය එක් කර ඇත. GitHub වෙත ZIP upload කිරීම පමණක් ප්‍රමාණවත් නොවේ; Firebase Console > Firestore Database > Rules වෙත firestore.rules ගොනුවේ සම්පූර්ණ අන්තර්ගතය paste කර Publish කරන්න.


v1.21 Contrast Fix:
- Fixed public customer order-list name, number, meal type and quantity text contrast across Forest, Ocean, Sunset, Royal and Night themes.
- Removed inherited pale text colour on light themes; enforced readable theme-specific text colours.
- Service worker cache updated to v1.21. No Firestore Rules changes.


v1.21 Date selection and manual orders:
- Customer can choose yesterday (previousDate), today, or a future date; public live list follows the selected date.
- Customer orders are saved under the selected date and duplicate prevention remains date + normalized name + phone.
- Admin has a Manual Order form to add an order to any date, even outside customer ordering hours.
- Firestore Rules now require previousDate in activeOrder and allow manualEntry records. Publish the included firestore.rules after uploading.
- IMPORTANT: This no-login project cannot securely prove that a manualEntry write came only from the Admin page. Anyone able to call Firestore directly may forge manualEntry=true. Use Firebase Authentication / App Check before relying on this for restricted admin-only writes.


VERSION 1.29 – CUSTOMER REMINDER NOTIFICATIONS (WEB PUSH)
=========================================================
Customer App එකේ "🔔 කෑම ඇණවුම් මතක් කිරීම් සක්‍රිය කරන්න" බොත්තමක් ඇත. Customer එය ඔබා Allow කළ පසු:
 - හවස 8.00ට "හෙට කෑම ඇණවුම් කළාද?" notification එක එයි.
 - ඇණවුම් අවසන් වීමට විනාඩි 30කට පෙර (Admin ගේ Closing Time අනුව) දෙවන මතක් කිරීම එයි.
 - අදට/හෙටට දැනටමත් ඇණවුම් කළ අයට එම දිනය සඳහා මතක් කිරීම නොයැවේ.
Android Chrome හි App එක Install නොකළත් ක්‍රියා කරයි. iPhone හි Home Screen එකට Add කර එතැනින් විවෘත කළ යුතුයි.

SETUP (එක් වරක් පමණි)
-----------------------
1. Firebase Console > Project settings > Cloud Messaging > "Web Push certificates" > Generate key pair.
   ලැබෙන PUBLIC key එක firebase-config.js හි vapidKey හි paste කරන්න (රහස් key එකක් නොවේ).
2. Firebase Console > Firestore > Rules: මෙම ZIP එකේ firestore.rules සම්පූර්ණයෙන් paste කර Publish කරන්න (pushTokens නීති එකතු වී ඇත).
3. Firebase Console > Project settings > Service accounts > "Generate new private key". JSON file එක බාගන්න.
   GitHub repo > Settings > Secrets and variables > Actions > New repository secret:
       Name: FIREBASE_SERVICE_ACCOUNT     Value: JSON file එකේ සම්පූර්ණ අන්තර්ගතය
   (මෙම JSON එක repo එකට upload කරන්න එපා; Secret එකක් ලෙස පමණක් දාන්න.)
4. Google Cloud Console හි "Firebase Cloud Messaging API" Enabled බව තහවුරු කරන්න (සාමාන්‍යයෙන් default enabled).
5. ZIP එකේ සියලු files GitHub repo එකේ root එකට upload කරන්න (folders නැත; send-reminders.mjs සහ reminder-logic.mjs ද root එකේම).
   පසුව GitHub > Add file > Create new file: filename එකට  .github/workflows/reminders.yml  කියා type කර (/ ගැසූ විට folder හැදේ),
   ZIP එකේ ඇති reminders.yml හි සම්පූර්ණ අන්තර්ගතය paste කර Commit කරන්න. (root එකේ ඇති reminders.yml එක upload කළත් නොවැරදේ; එය වැඩ නොකරයි.)
6. පරීක්ෂා කිරීම: Phone එකේ Customer App එකේ බොත්තම ඔබා Allow කරන්න. GitHub > Actions > "Customer reminders" > Run workflow > test ✔ > Run.
   විනාඩියක් ඇතුළත phone එකට "Food Order test" notification එක ලැබිය යුතුයි.

තාවකාලිකව නවත්වන්න: GitHub repo > Settings > Secrets and variables > Actions > Variables > REMINDERS_ENABLED = false.

සීමා
-----
 - GitHub Actions schedule එක විනාඩි 5–30ක් පමණ ප්‍රමාද විය හැක. 8.00ට නියමිත notification එක 8.00 – 9.30 අතර යැවේ.
 - Repo එකේ මාස 2ක් activity නැත්නම් GitHub scheduled workflow එක auto-pause කරයි; Actions tab එකෙන් නැවත Enable කරන්න.
 - Customer ගේ phone එක Offline / Battery saver නම් notification ප්‍රමාද විය හැක.
 - Admin Settings වල Closing Time වෙනස් කළොත් closing-reminder එක ස්වයංක්‍රීයව එයට අනුව ගැලපේ.
 - service-worker එකේ notification click URL එක දැන් site scope එකට අනුව විවෘත වේ (GitHub Pages sub-folder එකේදී ද නිවැරදිව).

v1.29b – Reminder fixes
-----------------------
 - Customer බොත්තම දැන් Firestore Rules Publish කර නැත්නම් "සාර්ථකයි" කියා වැරදි පණිවුඩයක් නොපෙන්වයි; දෝෂය පෙන්වයි.
 - Subscribe කරන විට නවතම Service Worker (push handler සහිත) ස්වයංක්‍රීයව සක්‍රිය කරයි.
 - Admin Dashboard එකේ "🔔 Customer මතක් කිරීම්" කාඩ් එකක්: subscribers ගණන, අවසන් යැවීම, සාර්ථක/අසාර්ථක ගණන, දෝෂ.
 - firestore.rules නැවත Publish කරන්න (pushState rule එක අලුත්).
 - GitHub Actions run log එකේ FAILED / SEND ERROR පේළි බලන්න; දෝෂ කේතය ඒවායින් පෙනේ.


VERSION 1.30 – TOP BANNER
-------------------------
Customer සහ Admin app දෙකේම උඩින් banner රූපයක් පෙන්වයි. රූපය repo එකේ root එකට  banner.png  නමින් upload කරන්න.
 - රූපය නැත්නම් banner එක ස්වයංක්‍රීයව සැඟවේ (හිස් ඉඩක් නොපෙන්වයි).
 - රූපය වෙනස් කිරීමට එම නමින්ම (banner.png) නැවත upload කරන්න; App එක ඊළඟ විවෘත කිරීමේදී අලුත් රූපය පෙන්වයි.
 - banner.png දැන් ‘රයිස් & කරී බත් පාර්සල්’ poster එක සහ බත් පැකට් එක සහිත රූපයකි (1200x560). වෙනත් රූපයක් දැමීමට එම නමින්ම replace කරන්න.


v1.31: Customer App උඩ කොටස කුඩා කර ඇත – පැරණි 🍱 logo සහ "DAILY FOOD ORDER" ඉවත් කර, නම එක් පේළියකට ද, දුරකථන අංකය / Install / මතක් කිරීම් බොත්තම් කුඩා බොත්තම් තුනක් ලෙස එක් පේළියකට ද ගෙන ඇත.


v1.32 – ගෙවීම් (Payments) සහ PIN Lock
=====================================
පොතේ සල්ලි ලියන වැඩේ App එකටම ඇතුළත් කළා.

1. Orders table එකේ හැම නමක් ඉදිරියෙන්ම "ගෙව්වා ✓" බොත්තම තිබේ. එක tap එකකින් සම්පූර්ණ මුදල ගෙවූ බව සටහන් වේ.
2. "✎" බොත්තමෙන් අඩුවෙන් / වෙනස් මුදලක් ගෙවූ විට ඇතුළත් කළ හැක (උදා: 400 න් 200ක් පමණක්). ගෙවූ තැනක් ඔබා ගෙවීම ඉවත් කිරීම හෝ වෙනස් කිරීම කළ හැක.
3. Dashboard එකේ "ලැබුණු මුදල" සහ "හිඟ මුදල" තෝරාගත් දිනය සඳහා ස්වයංක්‍රීයව පෙන්වයි.
4. "Payments" (💰) tab එකේ:
   - හිඟ ඇති අය (අවසාන දින 90 තුළ) – නම ඔබා දින අනුව බලන්න, "සියල්ල ගෙව්වා ✓" ඔබන්න, WhatsApp මතක් කිරීමක් යවන්න, Call කරන්න.
   - "හිඟ ලැයිස්තුව Share" – WhatsApp වෙත හිඟ ලැයිස්තුව යවන්න.
   - දිනපතා සාරාංශය – ලැබුණු / හිඟ මුදල් දිනපතා. දිනයක් ඔබා එම දින ඇණවුම් බලන්න.
5. Settings තුළ "Admin PIN Lock" – PIN එකක් දැමූ විට App එක විවෘත කරන විට (සහ පසුබිමේ විනාඩි 5කට වඩා ගියහොත්) PIN ඉල්ලයි.
6. කෑම මිල (Settings තුළ) ඇතුළත් කර තිබිය යුතුයි, නැතිනම් ගෙවිය යුතු මුදල 0 ලෙස පෙනේ. එවිට ✎ බොත්තමෙන් මුදල අතින් ඇතුළත් කරන්න.
7. පැරණි පොතේ දත්ත ඇතුළත් කිරීමට: "Admin Manual Order" මගින් පැරණි දිනයට Order එක ඇතුළත් කර, ගෙව්වා ✓ ඔබන්න.

FIRESTORE RULES – අනිවාර්යයි (v1.32)
-----------------------------------
මෙම ZIP එකේ firestore.rules සම්පූර්ණයෙන් Firebase Console > Firestore Database > Rules තුළ paste කර Publish කරන්න.
(අලුත් "payments" collection එක සඳහා Rule එකක් එහි ඇත. Publish නොකළහොත් ගෙවීම් Save නොවේ.)

සටහන: PIN Lock එක මෙම දුරකථනයේ App එක පමණක් ආරක්ෂා කරයි. Login නැති edition එකක් නිසා Firebase දත්ත ආරක්ෂාව වෙනස් නොවේ (README ඉහළ ආරක්ෂක සටහන බලන්න).


v1.35 – ඇණවුම් විශ්වසනීයත්වය (Reliability)
==========================================
1. පාරිභෝගිකයාට: ඇණවුම යවද්දී Internet දුර්වල නම් තත්පර 20කට පසු "තවම තහවුරු වී නැහැ" කියා පැහැදිලිව පෙන්වයි (දිගටම "යවමින්..." ලෙස නොහිටී). නැවත ඔබන්න පුළුවන්, දෙවරක් ඇණවුම් නොවේ. ඇණවුම ඇත්තටම Server එකේ තිබේදැයි පරීක්ෂා කර නිවැරදි පණිවිඩය පෙන්වයි.
2. "ඊයේ ලැයිස්තුව": කලින් Admin App එක විවෘත නොකළ දවසක් තිබුණොත් පරණ දිනයක (උදා: 23) ලැයිස්තුව පෙන්නුවා. දැන් සැමවිටම සැබෑ "ඊයේ" දිනය පෙන්වයි.
3. Admin App: Orders කොටසේ ඉහළින් අවසන් දින 7හි කෑම සංඛ්‍යාව සහ ඇණවුම් ගණන chips ලෙස පෙන්වයි (උදා: ඊයේ 14 කෑම). ඔබා එම දින ලැයිස්තුව බලන්න. උයන කෙනාට එක බැල්මකින් ගණන දැනගත හැක.
4. ගෙවීම් (💰 Payments) සහ PIN Lock (v1.32) ඇතුළත්. ගෙවීම් දත්ත "payRecords" නමැති අලුත් collection එකක ගබඩා වේ (v1.34 හි "payments" collection එකට බලපාන්නේ නැත).
5. FIRESTORE RULES: zip එකේ firestore.rules සම්පූර්ණයෙන් Firebase Console > Rules තුළ paste කර Publish කරන්න.

v1.36: "කෑම අවශ්‍ය දිනය" දැන් ඇණවුම් දිනයට +1 ලෙස ගණනය වේ (මධ්‍යම රාත්‍රියෙන් පසුවත් නිවැරදිය: ඇණවුම් දිනය 25 නම් කෑම දිනය 26).
