import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, addDoc, query, where, orderBy, limit, getDocs, onSnapshot, doc, updateDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const $ = (selector) => document.querySelector(selector);
const els = {
  connection: $('#connectionBadge'), authButton: $('#authButton'), authDialog: $('#authDialog'),
  reportDialog: $('#reportDialog'), noticeDialog: $('#noticeDialog'), toast: $('#toast'),
  list: $('#complaintList'), notices: $('#noticeList')
};
let auth, db, currentUser = null, isAdmin = false, isSignup = false, activeFilter = 'all', stopComplaints;
let allComplaints = [];
const iconFor = (category='') => category.includes('Clean') ? '♻' : category.includes('Safety') ? '⌑' : category.includes('Water') ? '≈' : category.includes('IT') ? '⌁' : '⌂';
const escapeHtml = (value='') => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function toast(message) { els.toast.textContent = message; els.toast.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => els.toast.classList.remove('show'), 3300); }
function setConnection(online, label) { els.connection.className = `connection ${online ? 'online' : 'offline'}`; els.connection.querySelector('span').textContent = label; }
function asDate(value) { if (!value) return new Date(); if (value.toDate) return value.toDate(); return new Date(value); }
function prettyDate(value) { return asDate(value).toLocaleDateString(undefined, {month:'short', day:'numeric'}); }
function statusLabel(status) { return ({open:'Open','in-progress':'In progress',resolved:'Resolved'})[status] || 'Open'; }

$('#todayDate').textContent = new Intl.DateTimeFormat(undefined, {weekday:'short', month:'short', day:'numeric'}).format(new Date());
$('#reportHero').addEventListener('click', openReport); $('#reportTip').addEventListener('click', openReport);
$('#authButton').addEventListener('click', () => currentUser ? signOut(auth).catch(showError) : openAuth());
$('#viewAll').addEventListener('click', () => { activeFilter = 'all'; updateFilters(); renderComplaints(); });
document.querySelectorAll('.filter-pill').forEach(button => button.addEventListener('click', () => { activeFilter = button.dataset.filter; updateFilters(); renderComplaints(); }));
$('#authSwitch').addEventListener('click', () => { isSignup = !isSignup; setAuthMode(); });
$('#authForm').addEventListener('submit', submitAuth); $('#reportForm').addEventListener('submit', submitReport); $('#noticeForm').addEventListener('submit', submitNotice);
$('#addNotice').addEventListener('click', () => els.noticeDialog.showModal());
document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); }));
document.querySelectorAll('.nav-link').forEach(link => link.addEventListener('click', () => { document.querySelectorAll('.nav-link').forEach(item => item.classList.remove('active')); link.classList.add('active'); }));

const configReady = Object.values(firebaseConfig).every(value => value && !value.startsWith('YOUR_'));
if (!configReady) {
  setConnection(false, 'Firebase setup needed');
  renderLoggedOut();
  console.info('CampusConnect: add your Firebase web app settings to firebase-config.js to enable account and data features.');
} else {
  try {
    const app = initializeApp(firebaseConfig); auth = getAuth(app); db = getFirestore(app);
    setConnection(true, 'Firebase connected'); subscribeNotices();
    onAuthStateChanged(auth, async user => {
      currentUser = user;
      isAdmin = false;
      if (user) {
        try { isAdmin = (await user.getIdTokenResult(true)).claims.admin === true; }
        catch (error) { console.warn('Could not read account role:', error); }
      }
      updateAccountUI();
      if (user) subscribeComplaints(); else { if (stopComplaints) stopComplaints(); allComplaints = []; renderComplaints(); updateStats(); }
    });
  } catch (error) {
    console.error(error); setConnection(false, 'Could not connect'); renderLoggedOut();
    toast('Firebase could not start. Check firebase-config.js and reload.');
  }
}
function renderLoggedOut() { currentUser = null; isAdmin = false; allComplaints = []; updateAccountUI(); renderComplaints(); updateStats(); }
function updateAccountUI() {
  els.authButton.textContent = currentUser ? 'Sign out' : 'Sign in';
  $('#greetingName').textContent = currentUser ? `, ${currentUser.displayName?.split(' ')[0] || 'there'}` : '';
  $('#adminPanel').classList.toggle('hidden', !isAdmin); $('#adminNoticeAction').classList.toggle('hidden', !isAdmin);
}
function openAuth() { isSignup = false; setAuthMode(); els.authDialog.showModal(); }
function setAuthMode() {
  $('#nameField').classList.toggle('hidden', !isSignup); $('#displayName').required = isSignup;
  $('#authTitle').textContent = isSignup ? 'Create your account.' : 'Good to see you.';
  $('#authIntro').textContent = isSignup ? 'Join your campus community and make a difference.' : 'Sign in to submit reports and follow your campus updates.';
  $('#authSubmit').textContent = isSignup ? 'Create account' : 'Sign in';
  $('#authSwitch').textContent = isSignup ? 'Already have an account? Sign in' : 'New here? Create an account';
}
async function submitAuth(event) {
  event.preventDefault(); const email = $('#email').value.trim(), password = $('#password').value;
  const button = $('#authSubmit'); button.disabled = true;
  try {
    if (isSignup) {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const name = $('#displayName').value.trim(); if (name) await updateProfile(credential.user, {displayName:name});
      toast('Account created. Welcome to CampusConnect!');
    } else { await signInWithEmailAndPassword(auth, email, password); toast('You’re signed in. Welcome back!'); }
    els.authDialog.close(); event.target.reset();
  } catch (error) { showError(error); } finally { button.disabled = false; }
}
function openReport() { if (!currentUser) { openAuth(); toast('Sign in first to submit and track reports.'); return; } $('#reportForm').reset(); els.reportDialog.showModal(); }
async function submitReport(event) {
  event.preventDefault(); if (!currentUser) return openAuth();
  const button = event.submitter; button.disabled = true;
  try {
    await addDoc(collection(db,'complaints'), {uid:currentUser.uid, authorName:currentUser.displayName || 'Campus member', category:$('#category').value, location:$('#location').value.trim(), description:$('#description').value.trim(), status:'open', createdAt:serverTimestamp(), updatedAt:serverTimestamp()});
    els.reportDialog.close(); toast('Report submitted. You can follow its progress here.');
  } catch (error) { showError(error); } finally { button.disabled = false; }
}
function subscribeComplaints() {
  if (stopComplaints) stopComplaints();
  const base = collection(db,'complaints');
  const complaintsQuery = isAdmin ? query(base, orderBy('createdAt','desc'), limit(100)) : query(base, where('uid','==',currentUser.uid), orderBy('createdAt','desc'), limit(50));
  stopComplaints = onSnapshot(complaintsQuery, snapshot => {
    allComplaints = snapshot.docs.map(item => ({id:item.id, ...item.data()}));
    renderComplaints(); updateStats();
  }, error => { console.error(error); toast('Could not load reports. Check the Firestore rules and indexes.'); });
}
function renderComplaints() {
  $('#myCount').textContent = allComplaints.length;
  let items = allComplaints;
  if (activeFilter !== 'all') items = items.filter(item => item.status === activeFilter);
  if (!currentUser) { els.list.innerHTML = '<div class="empty-state"><span>✧</span><strong>Your activity will show up here</strong><p>Sign in to submit a report and track its progress.</p></div>'; return; }
  if (!items.length) { els.list.innerHTML = `<div class="empty-state"><span>✧</span><strong>${activeFilter === 'all' ? 'No reports just yet' : `No ${escapeHtml(activeFilter)} reports`}</strong><p>${activeFilter === 'all' ? 'When you submit a report, you can track it here.' : 'Try another filter to see your reports.'}</p></div>`; return; }
  els.list.innerHTML = items.slice(0, isAdmin ? 20 : 8).map(item => `<article class="complaint-item"><span class="complaint-icon">${iconFor(item.category)}</span><span><strong class="complaint-title">${escapeHtml(item.category)} · ${escapeHtml(item.location)}</strong><small class="complaint-meta">${prettyDate(item.createdAt)}${isAdmin ? ` · ${escapeHtml(item.authorName || 'Student')}` : ''}</small></span><span class="status ${escapeHtml(item.status)}">${statusLabel(item.status)}</span>${isAdmin ? `<select class="admin-select" aria-label="Update report status" data-id="${escapeHtml(item.id)}"><option value="open" ${item.status==='open'?'selected':''}>Open</option><option value="in-progress" ${item.status==='in-progress'?'selected':''}>In progress</option><option value="resolved" ${item.status==='resolved'?'selected':''}>Resolved</option></select>` : ''}</article>`).join('');
  if (isAdmin) els.list.querySelectorAll('.admin-select').forEach(select => select.addEventListener('change', async event => { try { await updateDoc(doc(db,'complaints',event.target.dataset.id), {status:event.target.value, updatedAt:serverTimestamp()}); toast('Report status updated.'); } catch(error) { showError(error); } }));
}
function updateFilters() { document.querySelectorAll('.filter-pill').forEach(button => button.classList.toggle('selected', button.dataset.filter === activeFilter)); }
function updateStats() {
  $('#statTotal').textContent = currentUser ? allComplaints.length : '—';
  $('#statProgress').textContent = currentUser ? allComplaints.filter(item => item.status === 'in-progress').length : '—';
  $('#statResolved').textContent = currentUser ? allComplaints.filter(item => item.status === 'resolved').length : '—';
  $('#adminOpen').textContent = allComplaints.filter(item => item.status === 'open').length;
  $('#adminAll').textContent = allComplaints.length;
}
function subscribeNotices() {
  const noticesQuery = query(collection(db,'notices'), orderBy('createdAt','desc'), limit(5));
  onSnapshot(noticesQuery, snapshot => {
    const notices = snapshot.docs.map(item => ({id:item.id,...item.data()}));
    els.notices.innerHTML = notices.length ? notices.map(item => `<article class="notice-entry"><small class="notice-date">${prettyDate(item.createdAt)}</small><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join('') : '<div class="empty-notices">No new notices. Check back for campus updates.</div>';
  }, error => { console.error(error); setConnection(false,'Firestore access issue'); });
}
async function submitNotice(event) {
  event.preventDefault(); if (!isAdmin) return toast('Admin access is required to post notices.');
  const button = event.submitter; button.disabled = true;
  try { await addDoc(collection(db,'notices'), {title:$('#noticeTitle').value.trim(), body:$('#noticeBody').value.trim(), authorUid:currentUser.uid, createdAt:serverTimestamp()}); els.noticeDialog.close(); event.target.reset(); toast('Notice published.'); }
  catch(error) { showError(error); } finally { button.disabled = false; }
}
function showError(error) {
  console.error(error);
  const messages = {'auth/invalid-credential':'Email or password is incorrect.','auth/email-already-in-use':'That email already has an account.','auth/weak-password':'Use a password with at least 6 characters.','auth/invalid-email':'Enter a valid email address.','permission-denied':'Firebase denied this action. Check your security rules and admin role.','unavailable':'Could not reach Firebase. Check your connection.'};
  toast(messages[error?.code] || error?.message || 'Something went wrong. Please try again.');
}
