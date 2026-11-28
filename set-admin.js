import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { readFileSync } from 'node:fs';

const [action, email] = process.argv.slice(2);
if (!['grant','revoke'].includes(action) || !email) {
  console.error('Usage: npm run admin:grant -- person@college.edu');
  console.error('   or: npm run admin:revoke -- person@college.edu');
  process.exit(1);
}
const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!keyPath) {
  console.error('Set FIREBASE_SERVICE_ACCOUNT to the path of your private Firebase service-account JSON file.');
  process.exit(1);
}
let serviceAccount;
try { serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8')); }
catch (error) { console.error(`Could not read the service-account file: ${error.message}`); process.exit(1); }

const app = initializeApp({ credential: cert(serviceAccount), projectId: serviceAccount.project_id });
const auth = getAuth(app);
try {
  const user = await auth.getUserByEmail(email);
  // Preserve any other existing custom claims while changing only the admin flag.
  const claims = { ...(user.customClaims || {}) };
  if (action === 'grant') claims.admin = true;
  else delete claims.admin;
  await auth.setCustomUserClaims(user.uid, claims);
  console.log(`${email}: admin access ${action === 'grant' ? 'granted' : 'revoked'}. Ask the user to sign out and sign in again.`);
} catch (error) {
  console.error(error.code === 'auth/user-not-found' ? `No Firebase Authentication user found for ${email}. Have them create an account first.` : error.message);
  process.exitCode = 1;
} finally { await app.delete(); }
