FOOD ORDER SYSTEM v1.4 – TWO SEPARATE INSTALLABLE APPS
=====================================================

All files are at ZIP root level (no folders). Replace the repository files with all files in this ZIP.

TWO DIFFERENT LINKS
-------------------
Customer app: https://iroshanekanayake.github.io/food-order-system/
Management app: https://iroshanekanayake.github.io/food-order-system/admin.html

INSTALL AS TWO SEPARATE APPS
----------------------------
1. First remove/uninstall the older combined Food Order PWA from the phone.
2. Open the Customer link in Chrome and choose Install app. It installs as “Food Order”.
3. Open the Management link in Chrome and choose Install app. It installs as “Food Admin”.
4. Check that two different icons/names appear on the home screen.

The pages use separate manifests and unique manifest IDs:
- customer-manifest.json: customer app identity and start URL
- admin-manifest.json: management app identity and start URL
They share the same site/service worker scope because both pages and assets live in one GitHub Pages repository. The distinct manifest IDs make them separate installed apps in browsers supporting manifest IDs.

For iPhone: open each link separately in Safari > Share > Add to Home Screen. Remove the old combined shortcut first.

FIREBASE
--------
GitHub upload does not publish Firestore Rules. Publish the firestore.rules file separately in Firebase Console > Firestore Database > Rules.

SECURITY WARNING
----------------
This is the no-login version. Anyone with the management URL can use the admin page, and public Firestore rules expose order/settings data and allow the operations defined in firestore.rules. Do not use for confidential data.

FILES
-----
All files are at the root of this ZIP. No nested folders.
