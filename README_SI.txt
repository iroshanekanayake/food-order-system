FOOD ORDER SYSTEM v1.3 – NO LOGIN + INSTALLABLE PWA
==================================================

ZIP එකේ සියලුම files එකම Root Level එකේ ඇත. ඇතුළත අමතර folder එකක් නැත.
GitHub repository food-order-system හි පැරණි files replace කර සියල්ල upload කරන්න.

PAGES
-----
Customer: https://iroshanekanayake.github.io/food-order-system/
Admin:    https://iroshanekanayake.github.io/food-order-system/admin.html

FEATURES
--------
- Customer order form: නම සහ කෑම ප්‍රමාණය 1–4
- Admin dashboard: දිනය/කෑම සැකසුම්, orders open/close
- Live order list, search, totals, delete
- CSV/Excel-compatible export සහ PDF/Print
- Login නැත
- PWA manifest, app icons, service worker, install button
- Android Chrome: Install app / Add to Home screen
- iPhone Safari: Share > Add to Home Screen

APP INSTALL
-----------
1. GitHub Pages site එක HTTPS මගින් open කරන්න.
2. Customer හෝ Admin page එකේ “App එක Install කරන්න” ඔබන්න.
3. Android Chrome prompt එකෙන් Install තෝරන්න.
4. Prompt එක නොපෙනේ නම් Chrome menu (⋮) > Install app හෝ Add to Home screen.
5. iPhone එකේ Safari Share > Add to Home Screen.

APP ICONS / PWA FILES
--------------------
manifest.json, service-worker.js, pwa.js, icon.svg, icon-192.png,
icon-512.png, icon-maskable-512.png.

FIREBASE SETUP – අනිවාර්යයි
--------------------------
GitHub upload කිරීමෙන් Firestore Rules ස්වයංක්‍රීයව publish නොවේ.
Firebase Console > Firestore Database > Rules වෙත ගොස් මෙම ZIP එකේ
firestore.rules ගොනුවේ සම්පූර්ණ rules code එක paste කර Publish කරන්න.
Project ID: food-order-system-303f3
Firebase browser configuration: firebase-config.js

IMPORTANT SECURITY WARNING
--------------------------
මෙය ඔබ ඉල්ලූ Login නැති සරල සංස්කරණයයි. Admin URL එක දන්නා ඕනෑම අයෙකුට
Admin Dashboard එක භාවිතා කළ හැක. Firestore Rules ද public read/write access
ලබා දෙන බැවින් orders/settings කියවීම හෝ වෙනස් කිරීම public වේ. Customer names
සහ quantities රහස්‍ය නොවේ. මෙම අවදානම පිළිගෙන පමණක් භාවිතා කරන්න.

OFFLINE NOTE
------------
Service worker එක app shell files cache කරයි. නමුත් Firebase වෙත orders
යැවීමට, live orders ලබාගැනීමට සහ settings save කිරීමට Internet අවශ්‍යය.

NO FOLDER STRUCTURE
-------------------
සියලුම HTML, JS, CSS, JSON සහ icon files ZIP root එකේම ඇත.
