# CampusConnect — College Community Portal

A responsive college community website built with HTML, CSS, JavaScript, Firebase Authentication and Cloud Firestore.

## Included features

### Student
- Register and sign in with email/password
- Submit campus requests (Facilities, Academics, Library, IT Support, Events, Transport, Other)
- Track request status (Pending, In Progress, Resolved)
- Read college announcements
- See a personal dashboard and request history

### Admin
- Separate administrator sign-in
- Dashboard with request and announcement counts
- View all student requests
- Change request status
- Publish campus announcements

## Project structure

```text
CampusConnect/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   └── firebase-config.js
├── firestore.rules
└── README.md
```

## Setup — follow in order

### Step 1: Open the project
1. Extract `CampusConnect.zip`.
2. Open VS Code.
3. Choose **File → Open Folder** and select the extracted `CampusConnect` folder.
4. Install the **Live Server** extension if it is not installed.

### Step 2: Create / select your Firebase project
1. Open https://console.firebase.google.com/
2. Create a Firebase project or select your existing project.
3. Click the gear icon → **Project settings** → **General**.
4. Under **Your apps**, choose the Web (`</>`) app. Register an app if needed.
5. Copy the Firebase configuration object.

### Step 3: Add Firebase config
1. In VS Code open `js/firebase-config.js`.
2. Replace each `PASTE_...` value with the matching value from your Firebase web config.
3. Save the file. Do not add `<script>` tags or paste the whole config object inside the file.

Example format (use your own real values):

```js
export const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

### Step 4: Enable Email/Password authentication
1. Firebase Console → **Build → Authentication**.
2. Click **Get started** if prompted.
3. Open **Sign-in method**.
4. Select **Email/Password**, enable it, and save.

### Step 5: Create Firestore database
1. Firebase Console → **Build → Firestore Database**.
2. Click **Create database**.
3. Choose a location close to your users (for example, `asia-south1` if available).
4. Finish database creation.

### Step 6: Publish security rules
1. Open the project's `firestore.rules` file in VS Code.
2. Copy all its contents.
3. Firebase Console → Firestore Database → **Rules**.
4. Replace the existing rules with the copied rules.
5. Click **Publish**.

### Step 7: Run the website
1. In VS Code, right-click `index.html`.
2. Select **Open with Live Server**.
3. The website should open in your browser.
4. Register a student account and test submitting a request.

Do not open `index.html` by double-clicking it. Firebase modules need to be served over HTTP/HTTPS.

## Create the first admin account

For security, the public registration form always creates a `student` role. You must manually promote your own account to admin.

1. Open the website and create an account using an email address you control.
2. In Firebase Console, open **Authentication → Users**.
3. Find that account and copy its **User UID**.
4. Open **Firestore Database → Data**.
5. Open the `users` collection and find the document whose document ID equals that UID.
6. Change its `role` field from `student` to `admin` (string value, not a map).
   - If the document is not visible yet, use **Start collection** → Collection ID `users` → Document ID = the exact UID, then add fields:
     - `name` (string)
     - `email` (string)
     - `role` (string) = `admin`
7. Sign out of CampusConnect, then sign in using **Admin Login**.

Never make admin role assignment available through public registration. Do not share the admin account password.

## Important notes

- The Firebase web config is designed to be included in client-side code. Firestore Security Rules protect the database; the config itself is not a secret.
- The first administrator must be assigned manually in Firestore by the project owner.
- Student request lists are queried by `userId`; Firestore may show a link to create a composite index if you later add more filters. Follow the Firebase Console link if that happens.
- This is a college-project starter. Before real institutional deployment, add institution-approved privacy notices, moderation procedures, backups, monitoring and a reviewed admin provisioning process.
- The public landing page can show published notices. The signed-in app reads the same Firestore announcements collection.
- No student can read another student's private request. Admins can read all requests and update status.

## Troubleshooting

**The page is blank**
- Confirm you opened the folder with Live Server, not `file://`.
- Open browser DevTools → Console and check for errors.
- Check that `firebase-config.js` contains your actual Firebase values.

**Firebase: Error (auth/operation-not-allowed)**
- Enable Email/Password in Firebase Authentication.

**Missing or insufficient permissions**
- Publish the supplied `firestore.rules`.
- Confirm the user document exists in `users/{UID}`.
- Confirm admin account has `role: "admin"` exactly.

**Admin login sends me back / says no administrator access**
- Sign in with the account you promoted in Firestore.
- Make sure the document ID is the exact Authentication UID, and role is a string `admin`.
- Sign out and sign in again after changing the role.

**Announcements do not load on the public page**
- Check Firestore rules are published and the `announcements` collection contains a published announcement.
- Make sure Firestore database is created in the same Firebase project as the web config.

## Suggested project presentation

1. Problem statement: campus concerns and notices are scattered.
2. Proposed solution: one portal for students and administrators.
3. Modules: student authentication, request management, status tracking, announcements.
4. Technology: HTML, CSS, JavaScript, Firebase Authentication, Cloud Firestore.
5. Demonstration: student submits a request; admin updates its status; student sees the live update.
