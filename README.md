# CampusConnect — VTU Project No. 22

CampusConnect is a lightweight campus community application. Students can submit and follow campus issue reports; authorized admins can update report status and publish notices. It is designed around VTU Project 22, **“Use of application / application program,”** whose listed outcome is to develop or demonstrate a useful community app and measure usability, adoption, or efficiency.

This folder contains the complete front end, Firebase client setup placeholder, Firestore rules, and an optional Admin SDK helper. **Firebase is not connected or deployed yet.** You must create/configure your own Firebase project and enter its settings.

## Files

```text
CampusConnect/
├── index.html                   Main screens and forms
├── styles.css                   Responsive light liquid-glass design
├── app.js                       Authentication and Firestore features
├── firebase-config.js           Your Firebase web app settings (placeholder)
├── firebase-config.example.js   Copy/reference configuration template
├── firestore.rules              Role-based database security rules
├── firebase.json                Firebase Hosting and rules deployment config
├── admin-tools/set-admin.js     Trusted admin-claim helper
├── package.json                 Admin helper dependency and commands
└── README.md
```

## 1. Create a Firebase project

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project. The free Spark plan is enough to try this app; Firebase pricing and quotas can change, so check the console before a larger deployment.
2. In **Build → Authentication → Get started → Sign-in method**, enable **Email/Password**.
3. In **Build → Firestore Database**, create a database. For the simplest setup, select a nearby region. Do not use the temporary test rules.
4. In **Project settings → General → Your apps**, add a **Web app**. You do not need to enable Firebase Hosting from this screen.
5. Copy the web app configuration. Open `firebase-config.js` and replace all `YOUR_...` values with the values from Firebase. Keep the quotes. This file is excluded from Git by `.gitignore`.

Example shape (use your actual values):

```js
export const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

The web configuration identifies your Firebase project; Firestore security rules still control access. Never put a service-account private key in this file or in browser code.

## 2. Publish the Firestore rules

The rules let students create and read only their own reports. Admins, identified by a Firebase Authentication custom claim, can read all reports, change only report status, and create notices. A signed-in user cannot assign themselves the admin claim through this website or Firestore.

### Console method

1. Open **Firestore Database → Rules** in Firebase Console.
2. Replace the editor contents with `firestore.rules`.
3. Click **Publish**.

### Firebase CLI method (optional)

Install Node.js, then in this folder run:

```bash
npm install
npx firebase-tools login
npx firebase-tools use YOUR_PROJECT_ID
npx firebase-tools deploy --only firestore:rules
```

If the Firebase CLI says the project is not configured in `.firebaserc`, select the project in the Firebase Console or add its project ID through the CLI. Never publish permissive test rules.

## 3. Run locally

Do not open `index.html` by double-clicking it. ES modules and Firebase need a local web server.

1. Install Node.js if it is not installed.
2. In a terminal, change into this `CampusConnect` folder.
3. Start a simple server:

   ```bash
   npx serve .
   ```

4. Open the local address printed by the command (often `http://localhost:3000`).
5. Create a student account with an email and password of at least six characters. Submit a report and check that it appears under **My complaints**.
6. In Firebase Console, open **Firestore Database → Data** to see the `complaints` and `notices` collections. These are created when the app first writes data.

The app shows **Firebase setup needed** until you replace the placeholders. Browser developer tools can help if configuration, rules, or network errors occur.

## 4. Grant admin access safely

Admin status is stored as a **Firebase Authentication custom claim**, which only a trusted Admin SDK credential can set. The browser UI has no admin-role field. Admin users should be limited to staff who are authorized to see student reports.

1. First create the intended admin’s normal account through the site.
2. In Firebase Console, open **Project settings → Service accounts → Generate new private key**. Save the downloaded JSON somewhere private outside this project folder. Do not commit it, upload it to a public site, or share it.
3. From a terminal in this folder, install the helper dependency:

   ```bash
   npm install
   ```

4. Set `FIREBASE_SERVICE_ACCOUNT` to the full path of that private JSON file, then grant the role to the account email:

   **PowerShell**

   ```powershell
   $env:FIREBASE_SERVICE_ACCOUNT = "C:\private\firebase-service-account.json"
   npm run admin:grant -- staff@college.edu
   ```

   **macOS/Linux**

   ```bash
   export FIREBASE_SERVICE_ACCOUNT="/private/firebase-service-account.json"
   npm run admin:grant -- staff@college.edu
   ```

5. The admin should sign out and sign back in. The app refreshes the token and shows the Admin overview, status controls, and notice posting button.
6. To remove access, run `npm run admin:revoke -- staff@college.edu` with the same environment variable, then have that person sign in again.

The helper preserves other custom claims while changing only `admin`. Protect the service-account JSON like a password. Do not use this script in a public browser or deploy the private key with the website.

## 5. Deploy to Firebase Hosting (optional)

After local testing and publishing the rules:

```bash
npx firebase-tools login
npx firebase-tools use YOUR_PROJECT_ID
npx firebase-tools deploy --only hosting
```

The `firebase.json` file publishes this folder as the site. Because the app uses Firebase Authentication, also open **Authentication → Settings → Authorized domains** and add your deployed hostname if it is not already present. The Firebase configuration file is intentionally present in the published site; it is not a secret. The Admin SDK service-account file must remain outside it.

## How permissions work

- A student can create a report only with their own authenticated user ID and the initial `open` status.
- Students can read only their own report documents. The app queries with that owner ID so Firestore can enforce the rule.
- Only a token with `admin: true` can read everyone’s reports, change report status, or create/edit/delete notices.
- A student cannot edit report ownership, category, location, or description after submission.
- The rules deny all other document paths by default.

If you change the data shape in `app.js`, update `firestore.rules` to match, then test with separate student and admin accounts in a non-production Firebase project.

## Project evaluation ideas

For the VTU outcome, collect simple evidence from a small campus trial: number of participants, time to submit a report, completion rate, and a short ease-of-use rating. Compare how reports are followed up before and after the app, and include anonymized observations in your presentation. The summary counts shown for a student account cover that student’s own reports; the admin overview covers reports visible to that admin.
