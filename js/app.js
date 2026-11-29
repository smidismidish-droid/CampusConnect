import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, collection, query, where,
  orderBy, onSnapshot, updateDoc, serverTimestamp, limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const configReady = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE_") &&
  firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("PASTE_");
let app, auth, db, currentUser = null, currentRole = "student", authMode = "login";
let unsubscribers = [], requestsCache = [], noticesCache = [], toastTimer;

if (configReady) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  onAuthStateChanged(auth, handleAuthState);
} else {
  $("publicNotices").innerHTML = '<div class="empty-state">Add your Firebase web configuration in <b>js/firebase-config.js</b> to enable live announcements and accounts.</div>';
}

$("year").textContent = new Date().getFullYear();

function cleanupListeners() { unsubscribers.forEach(fn => fn()); unsubscribers = []; }
function showToast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use":"This email already has an account.",
    "auth/invalid-email":"Please enter a valid email address.",
    "auth/weak-password":"Choose a password with at least 6 characters.",
    "auth/invalid-credential":"Email or password is incorrect.",
    "auth/user-not-found":"No account was found for this email.",
    "auth/wrong-password":"Email or password is incorrect.",
    "permission-denied":"Permission denied. Check your Firestore security rules and account role.",
    "unavailable":"Network unavailable. Please try again."
  };
  return messages[error.code] || error.message || "Something went wrong. Please try again.";
}

function openAuth(role = "student") {
  if (!configReady) { showToast("First add your Firebase config in js/firebase-config.js"); return; }
  $("authModal").classList.add("open"); $("authModal").setAttribute("aria-hidden","false");
  $("authEyebrow").textContent = role === "admin" ? "ADMINISTRATOR ACCESS" : "WELCOME TO CAMPUSCONNECT";
  $("authTitle").textContent = role === "admin" ? "Admin sign in" : "Student sign in";
  $("authSubtitle").textContent = role === "admin" ? "Sign in with an administrator account." : "Sign in or create your student account.";
  $("authTabs").classList.toggle("hidden", role === "admin");
  $("authName").required = false; $("nameField").classList.add("hidden");
  $("authForm").dataset.role = role; setAuthMode("login"); $("authMessage").textContent = "";
}
function closeAuth() { $("authModal").classList.remove("open"); $("authModal").setAttribute("aria-hidden","true"); }
function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll(".auth-tabs button").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
  $("nameField").classList.toggle("hidden", mode !== "register");
  $("authName").required = mode === "register";
  $("authSubmit").innerHTML = mode === "register" ? "Create account <span>→</span>" : "Sign in <span>→</span>";
  $("authTitle").textContent = mode === "register" ? "Create student account" : ($("authForm").dataset.role === "admin" ? "Admin sign in" : "Student sign in");
  $("authMessage").textContent = "";
}
$("navStudentLogin").onclick = () => openAuth("student");
$("navAdminLogin").onclick = () => openAuth("admin");
$("heroStudent").onclick = () => openAuth("student");
$("ctaLogin").onclick = () => openAuth("student");
$("closeAuth").onclick = closeAuth;
$("authModal").addEventListener("click", e => { if (e.target === $("authModal")) closeAuth(); });
document.querySelectorAll(".auth-tabs button").forEach(b => b.onclick = () => setAuthMode(b.dataset.mode));
$("menuToggle").onclick = () => document.querySelector(".desktop-nav").classList.toggle("mobile-open");

$("authForm").addEventListener("submit", async e => {
  e.preventDefault(); if (!configReady) return;
  const email = $("authEmail").value.trim(), password = $("authPassword").value;
  const roleRequested = $("authForm").dataset.role;
  const submit = $("authSubmit"); submit.disabled = true; $("authMessage").textContent = "";
  try {
    if (authMode === "register" && roleRequested === "student") {
      const name = $("authName").value.trim();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await setDoc(doc(db, "users", cred.user.uid), { name, email, role: "student", createdAt: serverTimestamp() });
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      if (roleRequested === "admin") {
        const userDoc = await getDoc(doc(db, "users", cred.user.uid));
        if (!userDoc.exists() || userDoc.data().role !== "admin") {
          await signOut(auth);
          throw new Error("This account does not have administrator access. Ask the project owner to assign the admin role in Firestore.");
        }
      }
    }
    closeAuth();
  } catch (err) { $("authMessage").textContent = friendlyError(err); }
  finally { submit.disabled = false; }
});

async function handleAuthState(user) {
  cleanupListeners(); currentUser = user;
  if (!user) { currentRole = "student"; $("appShell").classList.add("hidden"); document.body.style.overflow = ""; return; }
  try {
    const profileSnap = await getDoc(doc(db, "users", user.uid));
    if (!profileSnap.exists()) {
      await setDoc(doc(db, "users", user.uid), { name: user.displayName || "Student", email: user.email, role: "student", createdAt: serverTimestamp() });
      currentRole = "student";
    } else currentRole = profileSnap.data().role === "admin" ? "admin" : "student";
    renderApp(profileSnap.exists() ? profileSnap.data() : {name:user.displayName || "Student"});
  } catch (err) { showToast(friendlyError(err)); }
}
function renderApp(profile) {
  $("appShell").classList.remove("hidden"); document.body.style.overflow = "hidden";
  const name = profile.name || currentUser.displayName || currentUser.email.split("@")[0];
  $("sidebarName").textContent = name; $("welcomeTitle").textContent = `Welcome back, ${name.split(" ")[0]}!`;
  $("sidebarRole").textContent = currentRole === "admin" ? "Administrator" : "Student account";
  $("userAvatar").textContent = $("topAvatar").textContent = name.charAt(0).toUpperCase();
  document.querySelectorAll(".admin-only").forEach(el => el.classList.toggle("hidden", currentRole !== "admin"));
  document.querySelectorAll(".student-only").forEach(el => el.classList.toggle("hidden", currentRole !== "student"));
  $("requestsNav").classList.toggle("hidden", currentRole === "admin");
  $("activityTitle").textContent = currentRole === "admin" ? "Latest campus requests" : "Your recent requests";
  $("quickAction").classList.toggle("hidden", currentRole === "admin");
  navigate("overview"); subscribeData();
}
function navigate(view) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const target = $("view-" + view);
  if (!target || (target.classList.contains("admin-only") && currentRole !== "admin")) view = "overview";
  $("view-" + view).classList.add("active");
  document.querySelectorAll(".side-link[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  const labels = {overview:"OVERVIEW",requests:"MY REQUESTS",announcements:"ANNOUNCEMENTS",manage:"MANAGE REQUESTS",publish:"PUBLISH NOTICE"};
  const headings = {overview:"Your campus overview",requests:"My requests",announcements:"Announcements",manage:"Manage requests",publish:"Publish a notice"};
  $("breadcrumb").textContent = labels[view]; $("pageHeading").textContent = headings[view];
  document.querySelector(".sidebar").classList.remove("open");
}
document.querySelectorAll(".side-link[data-view]").forEach(b => b.onclick = () => navigate(b.dataset.view));
document.querySelectorAll("[data-goto]").forEach(b => b.onclick = () => { navigate(b.dataset.goto); if (b.dataset.goto === "requests" && currentRole === "student") $("requestFormPanel").classList.remove("hidden"); });
$("mobileMenu").onclick = () => document.querySelector(".sidebar").classList.toggle("open");
$("signOut").onclick = () => signOut(auth);

function subscribeData() {
  const requestRef = collection(db, "requests");
  const requestQuery = currentRole === "admin"
    ? query(requestRef, orderBy("createdAt", "desc"), limit(150))
    : query(requestRef, where("userId", "==", currentUser.uid), orderBy("createdAt", "desc"), limit(100));
  unsubscribers.push(onSnapshot(requestQuery, snap => {
    requestsCache = snap.docs.map(d => ({id:d.id,...d.data()}));
    renderRequests(); renderStats();
  }, err => showToast(friendlyError(err))));
  const noticeQuery = query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(30));
  unsubscribers.push(onSnapshot(noticeQuery, snap => {
    noticesCache = snap.docs.map(d => ({id:d.id,...d.data()}));
    renderAnnouncements(); renderStats();
  }, err => showToast(friendlyError(err))));
}
function dateLabel(value) {
  if (!value) return "Just now";
  const date = value.toDate ? value.toDate() : new Date(value);
  return date.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
}
function statusClass(status) { return (status || "Pending").toLowerCase().replace(" ","-"); }
function statusPill(status) { return `<span class="status-badge ${statusClass(status)}">${escapeHtml(status || "Pending")}</span>`; }
function escapeHtml(value="") { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderRequests() {
  const filtered = (items, filter) => filter === "all" ? items : items.filter(r => r.status === filter);
  const studentItems = filtered(requestsCache, $("requestFilter").value);
  $("recentRequests").innerHTML = requestMarkup(requestsCache.slice(0,4), false, true);
  $("allRequests").innerHTML = requestMarkup(studentItems, false, false);
  const adminItems = filtered(requestsCache, $("adminFilter").value);
  $("manageRequests").innerHTML = requestMarkup(adminItems, true, false);
}
function requestMarkup(items, admin, recent) {
  if (!items.length) return '<div class="empty-state">No requests found yet.</div>';
  return items.map(r => `<div class="request-item ${admin?"admin-request":""}">
    <div class="request-symbol">▤</div><div class="request-info"><b>${escapeHtml(r.title)}</b><small>${escapeHtml(r.category || "General")} · ${dateLabel(r.createdAt)}${admin ? ` · ${escapeHtml(r.studentName || r.email || "Student")}` : ""}</small>${admin && r.description ? `<small>${escapeHtml(r.description)}</small>` : ""}</div>
    <div class="request-side">${statusPill(r.status)}${admin ? `<div class="admin-controls"><select data-status-id="${r.id}" aria-label="Update status"><option ${r.status==="Pending"?"selected":""}>Pending</option><option ${r.status==="In Progress"?"selected":""}>In Progress</option><option ${r.status==="Resolved"?"selected":""}>Resolved</option></select></div>` : ""}</div>
  </div>`).join("");
}
$("requestFilter").onchange = renderRequests; $("adminFilter").onchange = renderRequests;
$("manageRequests").addEventListener("change", async e => {
  const id = e.target.dataset.statusId; if (!id) return;
  try { await updateDoc(doc(db,"requests",id), {status:e.target.value, updatedAt:serverTimestamp()}); showToast("Request status updated."); }
  catch(err) { showToast(friendlyError(err)); }
});
function renderAnnouncements() {
  const cards = noticesCache.map(n => `<article class="notice-card"><div class="notice-meta"><span>${escapeHtml(n.category || "GENERAL").toUpperCase()}</span><time>${dateLabel(n.createdAt)}</time></div><h3>${escapeHtml(n.title)}</h3><p>${escapeHtml(n.body)}</p><div class="notice-meta"><span>Posted by ${escapeHtml(n.authorName || "College admin")}</span></div></article>`);
  $("allAnnouncements").innerHTML = cards.length ? cards.join("") : '<div class="empty-state">No announcements have been published yet.</div>';
  $("recentAnnouncements").innerHTML = noticesCache.slice(0,4).map(n => `<div class="announcement-item"><b>${escapeHtml(n.title)}</b><p>${escapeHtml(n.body).slice(0,105)}${n.body.length>105?"…":""}</p><small>${dateLabel(n.createdAt)}</small></div>`).join("") || '<div class="empty-state">No announcements yet.</div>';
  $("publicNotices").innerHTML = noticesCache.slice(0,3).map(n => `<article class="public-notice"><small>${escapeHtml(n.category || "GENERAL").toUpperCase()}</small><h3>${escapeHtml(n.title)}</h3><p>${escapeHtml(n.body).slice(0,150)}${n.body.length>150?"…":""}</p><time>${dateLabel(n.createdAt)}</time></article>`).join("") || '<div class="empty-state">No announcements published yet.</div>';
}
function renderStats() {
  const resolved = requestsCache.filter(r => r.status === "Resolved").length;
  const progress = requestsCache.filter(r => r.status === "In Progress").length;
  if (currentRole === "admin") {
    $("statOneLabel").textContent="Total requests"; $("statTwoLabel").textContent="Resolved"; $("statThreeLabel").textContent="In progress"; $("statFourLabel").textContent="Announcements";
    $("statOne").textContent=requestsCache.length; $("statTwo").textContent=resolved; $("statThree").textContent=progress; $("statFour").textContent=noticesCache.length;
  } else {
    $("statOneLabel").textContent="My requests"; $("statTwoLabel").textContent="Resolved"; $("statThreeLabel").textContent="In progress"; $("statFourLabel").textContent="Announcements";
    $("statOne").textContent=requestsCache.length; $("statTwo").textContent=resolved; $("statThree").textContent=progress; $("statFour").textContent=noticesCache.length;
  }
}
$("openRequestForm").onclick = () => $("requestFormPanel").classList.remove("hidden");
$("closeRequestForm").onclick = () => $("requestFormPanel").classList.add("hidden");
$("requestForm").addEventListener("submit", async e => {
  e.preventDefault(); const btn=$("requestSubmit"), msg=$("requestMessage"); btn.disabled=true; msg.textContent="";
  try {
    await addDoc(collection(db,"requests"), {
      title:$("requestTitle").value.trim(), category:$("requestCategory").value,
      priority:$("requestPriority").value, description:$("requestDescription").value.trim(),
      status:"Pending", userId:currentUser.uid, studentName:currentUser.displayName || currentUser.email.split("@")[0],
      email:currentUser.email, createdAt:serverTimestamp(), updatedAt:serverTimestamp()
    });
    e.target.reset(); $("requestFormPanel").classList.add("hidden"); showToast("Your request has been submitted."); navigate("requests");
  } catch(err) { msg.textContent=friendlyError(err); }
  finally { btn.disabled=false; }
});
$("noticeForm").addEventListener("submit", async e => {
  e.preventDefault(); const btn=$("noticeSubmit"), msg=$("noticeMessage"); btn.disabled=true; msg.textContent="";
  try {
    await addDoc(collection(db,"announcements"), {
      title:$("noticeTitle").value.trim(), category:$("noticeCategory").value,
      body:$("noticeBody").value.trim(), authorId:currentUser.uid,
      authorName:currentUser.displayName || currentUser.email, createdAt:serverTimestamp()
    });
    e.target.reset(); showToast("Announcement published successfully."); navigate("announcements");
  } catch(err) { msg.textContent=friendlyError(err); }
  finally { btn.disabled=false; }
});
