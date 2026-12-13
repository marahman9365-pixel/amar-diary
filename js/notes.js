import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

let currentUser = null, activeFolder = "সব";
let customFolders = JSON.parse(localStorage.getItem("ad_folders") || '["সাধারণ", "মাদরাসা", "IELTS", "জরুরি"]');
let allNotes = JSON.parse(localStorage.getItem("ad_notes") || "[]");
let allDiaries = JSON.parse(localStorage.getItem("ad_diaries") || "[]");
let audioCtx = null, alarmInterval = null;
const alarmAudio = new Audio("./assets/alarm.mp3");

const $ = (id) => document.getElementById(id);
const saveLocal = () => {
  localStorage.setItem("ad_folders", JSON.stringify(customFolders));
  localStorage.setItem("ad_notes", JSON.stringify(allNotes));
  localStorage.setItem("ad_diaries", JSON.stringify(allDiaries));
};
const todayStr = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
};
const nowStr = () => new Date().toLocaleString("bn-BD", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

$("diary-date").value = todayStr();

function renderFolders() {
  const set = new Set(["সাধারণ", "মাদরাসা", "IELTS", "জরুরি", ...customFolders]);
  allNotes.forEach((n) => { if (n.folder) set.add(n.folder); });
  const folders = Array.from(set);
  const sel = $("note-folder-select"), prev = sel.value;
  sel.innerHTML = folders.map((f) => `<option value="${f}">📁 ${f}</option>`).join("");
  if (prev && folders.includes(prev)) sel.value = prev;

  const tabs = $("folder-tabs");
  tabs.innerHTML = "";
  ["সব", ...folders].forEach((tab) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "folder-tab" + (activeFolder === tab ? " active" : "");
    const c = tab === "সব" ? allNotes.length : allNotes.filter((n) => (n.folder || "সাধারণ") === tab).length;
    b.textContent = tab === "সব" ? `সব নোট (${c})` : `📁 ${tab} (${c})`;
    b.onclick = () => { activeFolder = tab; if (tab !== "সব") sel.value = tab; renderFolders(); renderNotes(); };
    tabs.appendChild(b);
  });
}

renderFolders();
renderNotes();
renderDiaries();

$("add-folder-btn").onclick = () => {
  const name = $("new-folder-name").value.trim();
  if (!name) return alert("নতুন ফোল্ডারের নাম লিখুন।");
  if (!customFolders.includes(name)) {
    customFolders.push(name);
    saveLocal();
    if (currentUser) addDoc(collection(db, "users", currentUser.uid, "folders"), { name }).catch(() => {});
  }
  activeFolder = name;
  $("new-folder-name").value = "";
  renderFolders();
  $("note-folder-select").value = name;
  renderNotes();
};

$("enable-diary-alarm").onchange = (e) => {
  $("diary-alarm-fields").classList.toggle("hidden", !e.target.checked);
  $("diary-alarm-time").required = e.target.checked;
};

function unlockAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  alarmAudio.play().then(() => { alarmAudio.pause(); alarmAudio.currentTime = 0; }).catch(() => {});
}

$("enable-voice-btn").onclick = () => {
  unlockAudio();
  if ("Notification" in window && Notification.permission !== "granted") Notification.requestPermission();
  $("voice-status").textContent = "সক্রিয় ✓";
  $("voice-status").style.background = "#2a9d8f";
  $("enable-voice-btn").textContent = "🔔 অ্যালার্ম ও ভয়েস চালু আছে";
  speakBangla("আমার ডায়েরি অ্যালার্ম ও ভয়েস চালু হয়েছে।");
};

function speakBangla(t) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t);
  u.lang = "bn-BD";
  window.speechSynthesis.speak(u);
}

function playAlarmSound() {
  alarmAudio.currentTime = 0;
  alarmAudio.play().catch(() => {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      o.connect(audioCtx.destination);
      o.start();
      setTimeout(() => o.stop(), 600);
    } catch (e) {}
  });
}

async function shareText(title, body) {
  const text = `${title}\n\n${body}\n\n— আমার ডায়েরি`;
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) {} }
  try { await navigator.clipboard.writeText(text); alert("লেখাটি কপি হয়েছে!"); } catch (e) { alert(text); }
}

onAuthStateChanged(auth, (user) => {
  if (!user) return;
  currentUser = user;
  onSnapshot(collection(db, "users", user.uid, "folders"), (s) => {
    s.forEach((d) => { const f = d.data().name; if (f && !customFolders.includes(f)) customFolders.push(f); });
    saveLocal();
    renderFolders();
  }, () => {});
  onSnapshot(collection(db, "users", user.uid, "notes"), (s) => {
    if (!s.empty || allNotes.length === 0) {
      allNotes = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      saveLocal();
      renderFolders();
      renderNotes();
    }
  }, () => {});
  onSnapshot(collection(db, "users", user.uid, "diaries"), (s) => {
    if (!s.empty || allDiaries.length === 0) {
      allDiaries = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      saveLocal();
      renderDiaries();
    }
  }, () => {});
});

$("note-form").onsubmit = async (e) => {
  e.preventDefault();
  const title = $("note-title").value.trim(), content = $("note-content").value.trim(), folder = $("note-folder-select").value || "সাধারণ";
  if (!title || !content) return;
  const id = $("edit-note-id").value;
  if (id) {
    const idx = allNotes.findIndex((n) => n.id === id);
    if (idx > -1) allNotes[idx] = { ...allNotes[idx], title, content, folder };
    saveLocal(); renderFolders(); renderNotes();
    if (currentUser) updateDoc(doc(db, "users", currentUser.uid, "notes", id), { title, content, folder }).catch(() => {});
  } else {
    const item = { id: "local_" + Date.now(), title, content, folder, createdAtText: nowStr(), timestamp: Date.now() };
    allNotes.unshift(item);
    saveLocal(); renderFolders(); renderNotes();
    if (currentUser) {
      addDoc(collection(db, "users", currentUser.uid, "notes"), { title, content, folder, createdAtText: item.createdAtText, timestamp: item.timestamp }).catch(() => {});
    }
  }
  $("note-form").reset();
  $("edit-note-id").value = "";
  $("save-note-btn").textContent = "নোট সেভ করুন";
  $("cancel-note-edit").classList.add("hidden");
  if (activeFolder !== "সব") $("note-folder-select").value = activeFolder;
};

$("cancel-note-edit").onclick = () => {
  $("note-form").reset();
  $("edit-note-id").value = "";
  $("save-note-btn").textContent = "নোট সেভ করুন";
  $("cancel-note-edit").classList.add("hidden");
};

function renderNotes() {
  const box = $("notes-list");
  box.innerHTML = "";
  const list = activeFolder === "সব" ? allNotes : allNotes.filter((n) => (n.folder || "সাধারণ") === activeFolder);
  if (!list.length) { box.innerHTML = '<p class="empty-msg">এই ফোল্ডারে কোনো নোট নেই।</p>'; return; }
  list.forEach((n) => {
    const div = document.createElement("div");
    div.className = "list-item";
    div.innerHTML = `<div class="item-header"><div><h4>📌 ${n.title}</h4><div class="item-meta"><span class="folder-badge">📁 ${n.folder || "সাধারণ"}</span> 🕒 ${n.createdAtText || ""}</div></div></div><div class="list-item-body">${n.content}</div><div class="card-actions"><button type="button" class="action-btn edit-btn">✏️ এডিট</button><button type="button" class="action-btn share-btn">📤 শেয়ার</button><button type="button" class="action-btn delete-btn">🗑️ মুছুন</button></div>`;
    div.querySelector(".edit-btn").onclick = () => { $("edit-note-id").value = n.id; $("note-title").value = n.title; $("note-content").value = n.content; $("note-folder-select").value = n.folder || "সাধারণ"; $("save-note-btn").textContent = "নোট আপডেট করুন"; $("cancel-note-edit").classList.remove("hidden"); };
    div.querySelector(".share-btn").onclick = () => shareText("📌 " + n.title, n.content);
    div.querySelector(".delete-btn").onclick = () => {
      if (confirm("মুছবেন?")) {
        allNotes = allNotes.filter((x) => x.id !== n.id);
        saveLocal(); renderFolders(); renderNotes();
        if (currentUser && !n.id.startsWith("local_")) deleteDoc(doc(db, "users", currentUser.uid, "notes", n.id)).catch(() => {});
      }
    };
    box.appendChild(div);
  });
}

$("diary-form").onsubmit = async (e) => {
  e.preventDefault();
  unlockAudio();
  const date = $("diary-date").value, entry = $("diary-entry").value.trim(), hasAlarm = $("enable-diary-alarm").checked;
  const alarmTime = hasAlarm ? $("diary-alarm-time").value : "", useVoice = hasAlarm ? $("diary-voice-alert").checked : false;
  const id = $("edit-diary-id").value;
  if (id) {
    const idx = allDiaries.findIndex((d) => d.id === id);
    if (idx > -1) allDiaries[idx] = { ...allDiaries[idx], date, entry, hasAlarm, alarmTime, useVoice, triggeredToday: "" };
    saveLocal(); renderDiaries();
    if (currentUser && !id.startsWith("local_")) updateDoc(doc(db, "users", currentUser.uid, "diaries", id), { date, entry, hasAlarm, alarmTime, useVoice, triggeredToday: "" }).catch(() => {});
  } else {
    const item = { id: "local_" + Date.now(), date, entry, hasAlarm, alarmTime, useVoice, triggeredToday: "", createdAtText: nowStr(), timestamp: Date.now() };
    allDiaries.unshift(item);
    saveLocal(); renderDiaries();
    if (currentUser) {
      addDoc(collection(db, "users", currentUser.uid, "diaries"), { date, entry, hasAlarm, alarmTime, useVoice, triggeredToday: "", createdAtText: item.createdAtText, timestamp: item.timestamp }).catch(() => {});
    }
  }
  $("diary-form").reset();
  $("edit-diary-id").value = "";
  $("diary-date").value = todayStr();
  $("diary-alarm-fields").classList.add("hidden");
  $("save-diary-btn").textContent = "ডায়েরি সেভ করুন";
  $("cancel-diary-edit").classList.add("hidden");
};

$("cancel-diary-edit").onclick = () => {
  $("diary-form").reset();
  $("edit-diary-id").value = "";
  $("diary-date").value = todayStr();
  $("diary-alarm-fields").classList.add("hidden");
  $("save-diary-btn").textContent = "ডায়েরি সেভ করুন";
  $("cancel-diary-edit").classList.add("hidden");
};

function renderDiaries() {
  const box = $("diary-list");
  box.innerHTML = "";
  if (!allDiaries.length) { box.innerHTML = '<p class="empty-msg">কোনো ডায়েরি নেই।</p>'; return; }
  allDiaries.forEach((d) => {
    const div = document.createElement("div");
    div.className = "list-item";
    div.style.borderLeftColor = "#1e6091";
    div.innerHTML = `<div class="item-header"><div><h4>📅 ${d.date}</h4><div class="item-meta">🕒 ${d.createdAtText || d.date}</div>${d.hasAlarm && d.alarmTime ? `<div class="alarm-badge">⏰ ${d.alarmTime} ${d.useVoice ? "(🗣️ ভয়েস)" : ""}</div>` : ""}</div></div><div class="list-item-body">${d.entry}</div><div class="card-actions">${d.hasAlarm && d.alarmTime ? '<button type="button" class="action-btn test-btn">🔔 টেস্ট</button>' : ""}<button type="button" class="action-btn edit-btn">✏️ এডিট</button><button type="button" class="action-btn share-btn">📤 শেয়ার</button><button type="button" class="action-btn delete-btn">🗑️ মুছুন</button></div>`;
    if (div.querySelector(".test-btn")) div.querySelector(".test-btn").onclick = () => { unlockAudio(); triggerAlarm(d); };
    div.querySelector(".edit-btn").onclick = () => { $("edit-diary-id").value = d.id; $("diary-date").value = d.date; $("diary-entry").value = d.entry; $("enable-diary-alarm").checked = Boolean(d.hasAlarm); $("diary-alarm-fields").classList.toggle("hidden", !d.hasAlarm); if (d.hasAlarm) { $("diary-alarm-time").value = d.alarmTime || ""; $("diary-voice-alert").checked = d.useVoice !== false; } $("save-diary-btn").textContent = "ডায়েরি আপডেট করুন"; $("cancel-diary-edit").classList.remove("hidden"); };
    div.querySelector(".share-btn").onclick = () => shareText("📖 ডায়েরি (" + d.date + ")", d.entry);
    div.querySelector(".delete-btn").onclick = () => {
      if (confirm("মুছবেন?")) {
        allDiaries = allDiaries.filter((x) => x.id !== d.id);
        saveLocal(); renderDiaries();
        if (currentUser && !d.id.startsWith("local_")) deleteDoc(doc(db, "users", currentUser.uid, "diaries", d.id)).catch(() => {});
      }
    };
    box.appendChild(div);
  });
}

setInterval(() => {
  const now = new Date(), hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`, today = todayStr();
  allDiaries.forEach((d) => {
    if (d.hasAlarm && d.alarmTime === hhmm && (!d.date || d.date === today) && d.triggeredToday !== today) {
      d.triggeredToday = today;
      saveLocal();
      if (currentUser && !d.id.startsWith("local_")) updateDoc(doc(db, "users", currentUser.uid, "diaries", d.id), { triggeredToday: today }).catch(() => {});
      triggerAlarm(d);
    }
  });
}, 1500);

function triggerAlarm(d) {
  clearInterval(alarmInterval);
  const txt = d.entry.length > 60 ? d.entry.slice(0, 60) + "..." : d.entry;
  $("modal-task-text").textContent = `এখন আপনার "${txt}"-এর সময় হয়েছে (${d.alarmTime})।`;
  $("alarm-modal").classList.remove("hidden");
  const loop = () => { playAlarmSound(); if (d.useVoice) setTimeout(() => speakBangla("সময় হয়েছে। আপনার কাজ: " + txt), 900); };
  loop();
  alarmInterval = setInterval(loop, 5000);
}

$("stop-alarm-btn").onclick = () => { clearInterval(alarmInterval); alarmAudio.pause(); alarmAudio.currentTime = 0; window.speechSynthesis.cancel(); $("alarm-modal").classList.add("hidden"); };
