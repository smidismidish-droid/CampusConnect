import { auth, db } from "./firebase.js";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  collection, doc, setDoc, addDoc, getDoc, getDocs, query, where,
  orderBy, limit, serverTimestamp, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const sections = ["heroSection", "features", "announcements", "authSection", "studentDashboard", "adminDashboard"];
let authMode = "login";
let selectedLoginRole = "student";
let currentUser = null;
let currentRole = null;
let toastTimer;

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}
function showOnly(sectionIds) {
  for (const id of sections) {
    const element = $(id);
    if (!element) continue;
    if (["features", "announcements"].includes(id)) {
      element.classList.toggle("hidden", !sectionIds.includes(id));
    } else {
      element.classList.toggle("hidden", !sectionIds.includes(id));
    }
  }
}
function openAuth(mode = "login", role = "student") {
  authMode = mode;
  selectedLoginRole = role;
  updateAuthMode();
  showOnly(["authSection"]);
  $("authMessage").textContent = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function updateAuthMode() {
  const registering = authMode === "register";
  $("authTitle").textContent = registering ? "Create your student account" : (selectedLoginRole === "admin" ? "Administrator login" : "Student login");
  $("authSubtitle").textContent = registering ? "Register with your college email address." : (selectedLoginRole === "admin" ? "Sign in using your authorised administrator account." : "Sign in using your student account.");
  $("nameLabel").classList.toggle("hidden", !registering);
  $("fullName").classList.toggle("hidden", !registering);
  $("fullName").required = registering;
  $("password").autocomplete = registering ? "new-password" : "current-password";
  $("authSubmit").textContent = registering ? "Create account" : "Login";
  $("loginTab").classList.toggle("active", !registering);
  $("registerTab").classList.toggle("active", registering);
}
function dateLabel(timestamp) {
  if (!timestamp) return "Just now";
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function statusClass(status = "Pending") {
  return status.toLowerCase().replace(/\s+/g, "-");
}
function announcementMarkup(item) {
  return `<article class="announcement-item">
    <h4>${escapeHTML(item.title)}</h4>
    <p>${escapeHTML(item.body)}</p>
    <span class="announcement-meta">${escapeHTML(item.authorName || "Campus Admin")} · ${dateLabel(item.createdAt)}</span>
  </article>`;
}
async function loadAnnouncements(targetId = "publicAnnouncements") {
  const target = $(targetId);
  if (!target) return;
  try {
    const snapshot = await getDocs(query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(20)));
    if (snapshot.empty) {
      target.innerHTML = '<div class="empty-state">No announcements have been published yet.</div>';
      return;
    }
    const html = snapshot.docs.map((item) => announcementMarkup(item.data())).join("");
    target.innerHTML = html;
  } catch (error) {
    console.error("Announcement loading error:", error);
    target.innerHTML = '<div class="empty-state">Could not load announcements. Check your Firestore setup and rules.</div>';
  }
}
async function loadStudentRequests() {
  const target = $("studentRequests");
  try {
    const snapshot = await getDocs(query(collection(db, "requests"), where("userId", "==", currentUser.uid)));
    const requests = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    requests.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    if (!requests.length) {
      target.innerHTML = '<div class="empty-state">You have not submitted a request yet.</div>';
      return;
    }
    target.innerHTML = requests.map((item) => `<article class="request-card">
      <div class="request-card-top"><div><h4>${escapeHTML(item.title)}</h4><span class="request-meta">${escapeHTML(item.category)} · ${dateLabel(item.createdAt)}</span></div>
      <span class="status ${statusClass(item.status)}">${escapeHTML(item.status || "Pending")}</span></div>
      <p>${escapeHTML(item.description)}</p>
    </article>`).join("");
  } catch (error) {
    console.error("Request loading error:", error);
    target.innerHTML = '<div class="empty-state">Could not load requests. Please check Firestore rules.</div>';
  }
}
async function loadAdminRequests() {
  const target = $("adminRequests");
  try {
    const snapshot = await getDocs(query(collection(db, "requests"), limit(100)));
    const requests = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    requests.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    const pending = requests.filter((item) => (item.status || "Pending") === "Pending").length;
    const resolved = requests.filter((item) => item.status === "Resolved").length;
    $("totalRequests").textContent = requests.length;
    $("pendingRequests").textContent = pending;
    $("resolvedRequests").textContent = resolved;
    if (!requests.length) {
      target.innerHTML = '<div class="empty-state">No student requests have been submitted yet.</div>';
      return;
    }
    target.innerHTML = requests.map((item) => `<article class="request-card">
      <div class="request-card-top"><div><h4>${escapeHTML(item.title)}</h4><span class="request-meta">${escapeHTML(item.category)} · ${escapeHTML(item.userEmail || "Student")} · ${dateLabel(item.createdAt)}</span></div>
      <span class="status ${statusClass(item.status)}">${escapeHTML(item.status || "Pending")}</span></div>
      <p>${escapeHTML(item.description)}</p>
      <div class="admin-request-actions"><select class="field status-select" data-request-id="${escapeHTML(item.id)}" aria-label="Update request status">
        ${["Pending", "In Progress", "Resolved"].map((status) => `<option ${item.status === status ? "selected" : ""}>${status}</option>`).join("")}
      </select><button class="button button-small button-secondary update-status" data-request-id="${escapeHTML(item.id)}">Update</button></div>
    </article>`).join("");
  } catch (error) {
    console.error("Admin request loading error:", error);
    target.innerHTML = '<div class="empty-state">Could not load requests. Confirm your admin role and Firestore rules.</div>';
  }
}
async function checkUserRole(user) {
  const profile = await getDoc(doc(db, "users", user.uid));
  if (!profile.exists()) {
    // A profile can be briefly missing while a new registration is being saved.
    return "student";
  }
  return profile.data().role === "admin" ? "admin" : "student";
}
function showSignedInUI(role, displayName) {
  currentRole = role;
  $("logoutButton").classList.remove("hidden");
  $("studentLoginButton").classList.add("hidden");
  $("adminLoginButton").classList.add("hidden");
  if (role === "admin") {
    showOnly(["adminDashboard"]);
    loadAdminRequests();
    loadAnnouncements("adminAnnouncements");
  } else {
    $("studentName").textContent = displayName || "Student";
    showOnly(["studentDashboard"]);
    loadStudentRequests();
    loadAnnouncements("studentAnnouncements");
  }
}
$("studentLoginButton").addEventListener("click", () => openAuth("login", "student"));
$("adminLoginButton").addEventListener("click", () => openAuth("login", "admin"));
$("heroGetStarted").addEventListener("click", () => openAuth("register"));
$("backHome").addEventListener("click", () => {
  showOnly(["heroSection", "features", "announcements"]);
  window.scrollTo({ top: 0, behavior: "smooth" });
});
$("loginTab").addEventListener("click", () => { authMode = "login"; updateAuthMode(); });
$("registerTab").addEventListener("click", () => { authMode = "register"; selectedLoginRole = "student"; updateAuthMode(); });
$("logoutButton").addEventListener("click", async () => {
  try { await signOut(auth); showToast("You have logged out."); }
  catch (error) { showToast(error.message); }
});

$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = $("email").value.trim().toLowerCase();
  const password = $("password").value;
  const fullName = $("fullName").value.trim();
  const message = $("authMessage");
  const button = $("authSubmit");
  message.textContent = "";
  button.disabled = true;
  button.textContent = authMode === "register" ? "Creating account..." : "Signing in...";
  try {
    if (authMode === "register") {
      if (fullName.length < 2) throw new Error("Please enter your full name.");
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: fullName });
      await setDoc(doc(db, "users", credential.user.uid), {
        uid: credential.user.uid, name: fullName, email, role: "student",
        createdAt: serverTimestamp()
      });
      message.textContent = "Account created successfully.";
      showToast("Welcome to CampusConnect!");
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const profile = await getDoc(doc(db, "users", credential.user.uid));
      const actualRole = profile.exists() && profile.data().role === "admin" ? "admin" : "student";
      if (actualRole !== selectedLoginRole) {
        await signOut(auth);
        throw new Error(selectedLoginRole === "admin"
          ? "This account is not an administrator. Please use Student Login or contact the project administrator."
          : "This is an administrator account. Please use Admin Login.");
      }
      showToast("Login successful.");
    }
  } catch (error) {
    console.error(error);
    message.textContent = friendlyAuthError(error);
  } finally {
    button.disabled = false;
    updateAuthMode();
  }
});
function friendlyAuthError(error) {
  const messages = {
    "auth/email-already-in-use": "This email already has an account. Please log in.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/network-request-failed": "Network error. Check your internet connection."
  };
  return messages[error.code] || error.message || "Something went wrong.";
}

$("requestForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  $("requestMessage").textContent = "";
  try {
    await addDoc(collection(db, "requests"), {
      userId: currentUser.uid,
      userEmail: currentUser.email,
      title: $("requestTitle").value.trim(),
      category: $("requestCategory").value,
      description: $("requestDescription").value.trim(),
      status: "Pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    $("requestForm").reset();
    $("requestMessage").textContent = "Your request has been submitted.";
    showToast("Request submitted successfully.");
    await loadStudentRequests();
  } catch (error) {
    console.error(error);
    $("requestMessage").textContent = "Could not submit. Please check your Firestore rules.";
  } finally { button.disabled = false; }
});

$("adminRequests").addEventListener("click", async (event) => {
  const button = event.target.closest(".update-status");
  if (!button) return;
  const requestId = button.dataset.requestId;
  const select = $("adminRequests").querySelector(`.status-select[data-request-id="${CSS.escape(requestId)}"]`);
  if (!select) return;
  button.disabled = true;
  try {
    await updateDoc(doc(db, "requests", requestId), {
      status: select.value, updatedAt: serverTimestamp()
    });
    showToast("Request status updated.");
    await loadAdminRequests();
  } catch (error) {
    console.error(error);
    showToast("Could not update status. Check admin security rules.");
  } finally { button.disabled = false; }
});

$("announcementForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  $("announcementMessage").textContent = "";
  try {
    await addDoc(collection(db, "announcements"), {
      title: $("announcementTitle").value.trim(),
      body: $("announcementBody").value.trim(),
      authorId: currentUser.uid,
      authorName: currentUser.displayName || "Campus Admin",
      createdAt: serverTimestamp()
    });
    $("announcementForm").reset();
    $("announcementMessage").textContent = "Announcement published.";
    showToast("Announcement published.");
    await loadAnnouncements("adminAnnouncements");
  } catch (error) {
    console.error(error);
    $("announcementMessage").textContent = "Could not publish. Check admin security rules.";
  } finally { button.disabled = false; }
});

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (!user) {
    currentRole = null;
    $("logoutButton").classList.add("hidden");
    $("studentLoginButton").classList.remove("hidden");
    $("adminLoginButton").classList.remove("hidden");
    showOnly(["heroSection", "features", "announcements"]);
    loadAnnouncements("publicAnnouncements");
    return;
  }
  try {
    const role = await checkUserRole(user);
    showSignedInUI(role, user.displayName || user.email?.split("@")[0]);
  } catch (error) {
    console.error("Could not read user profile:", error);
    showToast("Could not load your profile. Check Firestore rules.");
    showOnly(["heroSection", "features", "announcements"]);
  }
});

showOnly(["heroSection", "features", "announcements"]);
loadAnnouncements("publicAnnouncements");
