# CampusConnect – VTU Project No. 22

A beginner-friendly campus support and announcements portal built with HTML, CSS, JavaScript and Firebase.

## Included features
- Student email/password registration and login
- Student dashboard
- Submit campus support requests
- View personal request history and status
- Admin dashboard with request statistics
- Admin can change request status
- Admin can publish campus announcements
- Light Liquid Glass responsive interface
- Firestore security rules

## 1. Requirements
- A Google account
- Firebase project
- Visual Studio Code
- Google Chrome or another modern browser
- Internet connection

## 2. Configure Firebase
1. Open https://console.firebase.google.com/ and select your project.
2. Open **Build → Authentication → Get started**.
3. Open **Sign-in method**, enable **Email/Password**, and save.
4. Open **Build → Firestore Database** and create a database if you have not already.
5. In **Project settings → General → Your apps**, register a Web app if needed.
6. Copy the Firebase web configuration.
7. Open `js/firebase.js` in VS Code. Replace all `YOUR_...` placeholders with the exact values from your Firebase web config. Do not add a service-account private key here.

## 3. Open in VS Code
1. Extract the ZIP file.
2. In VS Code choose **File → Open Folder** and select the extracted `CampusConnect` folder.
3. Install the **Live Server** extension if you do not already have it.
4. Right-click `index.html` and choose **Open with Live Server**.
5. Keep the browser internet connection active. Firebase's module imports require the internet.

> Do not open `index.html` by double-clicking it. Use Live Server so JavaScript modules work correctly.

## 4. Publish Firestore security rules
1. In Firebase Console open **Firestore Database → Rules**.
2. Replace the existing rules with the contents of `firestore.rules`.
3. Click **Publish**.

## 5. Test student registration
1. Open the website through Live Server.
2. Click **Get started**.
3. Create an account with your name, email and password (at least 6 characters).
4. In Firebase Console open **Authentication → Users** and confirm the account appears.
5. Open **Firestore Database → Data**. A `users` collection and a document with the new user's UID should appear.

## 6. Make one account an administrator
1. First register a separate account through the website, using an email you control.
2. In Firebase Console open **Firestore Database → Data → users**.
3. Open that account's document. Change its `role` field from `student` to `admin`.
4. Save the document.
5. Log out of the website and log in using that administrator account. You should see the admin dashboard.

**Important:** Never give users permission to change their own role. The provided rules prevent users from editing their profile through the client. Promote an admin manually in the Firebase Console.

## 7. Firestore collections

### users
`uid`, `name`, `email`, `role`, `createdAt`

### requests
`userId`, `userEmail`, `title`, `category`, `description`, `status`, `createdAt`, `updatedAt`

### announcements
`title`, `body`, `authorId`, `authorName`, `createdAt`

## 8. Troubleshooting
- **Firebase: Error (auth/operation-not-allowed):** Enable Email/Password in Authentication sign-in methods.
- **Permission denied:** Check that you published `firestore.rules`. If using admin features, confirm the signed-in user's `users/{uid}` document has `role: admin`.
- **Invalid API key / configuration error:** Copy the config again from Project settings and replace the values in `js/firebase.js`.
- **Blank page:** Open browser Developer Tools (F12) → Console and read the first red error. Confirm you launched the site using Live Server.
- **Admin account still shows student dashboard:** Log out and log in again after changing the role field.
- **Announcements fail to load:** Confirm Firestore exists and the rules have been published.

## Notes
- This is a student project starter, not a production-ready campus system.
- For a real deployment, add stronger validation, moderation, backups, privacy notices, abuse prevention, and a trusted admin-provisioning process.
- The Firebase web config is designed to be used in browser apps; Firestore security rules protect the database. Never publish service-account credentials or private keys.
