import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

let currentUser = null;
let allNotes = [];
let allDiaries = [];
let customFolders = ["সাধারণ", "মাদরাসা", "IELTS", "জরুরি"];
let activeFolder = "সব";

let audioCtx = null;
let alarmInterval = null;
const alarmAudio = new Audio("./assets/alarm.mp3");
alarmAudio.preload = "auto";

// DOM এলিমেন্টসমূহ
const newFolderInput = document.getElementById("new-folder-name");
const addFolderBtn = document.getElementById("add-folder-btn");
const folderTabs = document.getElementById("folder-tabs");
const noteFolderSelect = document.getElementById("note-folder-select");
const noteForm = document.getElementById("note-form");
const editNoteId = document.getElementById("edit-note-id");
const noteTitleInput = document.getElementById("note-title");
const noteContentInput = document.getElementById("note-content");
const saveNoteBtn = document.getElementById("save-note-btn");
const cancelNoteEditBtn = document.getElementById("cancel-note-edit");
const notesList = document.getElementById("notes-list");

const diaryForm = document.getElementById("diary-form");
const editDiaryId = document.getElementById("edit-diary-id");
const diaryDateInput = document.getElementById("diary-date");
const diaryEntryInput = document.getElementById("diary-entry");
const enableDiaryAlarm = document.getElementById("enable-diary-alarm");
const diaryAlarmFields = document.getElementById("diary-alarm-fields");
const diaryAlarmTime = document.getElementById("diary-alarm-time");
const diaryVoiceAlert = document.getElementById("diary-voice-alert");
const saveDiaryBtn = document.getElementById("save-diary-btn");
const cancelDiaryEditBtn = document.getElementById("cancel-diary-edit");
const diaryList = document.getElementById("diary-list");

const enableVoiceBtn = document.getElementById("enable-voice-btn");
const voiceStatus = document.getElementById("voice-status");
const alarmModal = document.getElementById("alarm-modal");
const modalTaskText = document.getElementById("modal-task-text");
const stopAlarmBtn = document.getElementById("stop-alarm-btn");

function getTodayLocal() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getFormattedDateTime() {
  const now = new Date();
  return now.toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }) + ", " + now.toLocaleTimeString("bn-BD", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

if (diaryDateInput) {
  diaryDateInput.value = getTodayLocal();
}

// অ্যালার্ম চেকবক্স টগল
enableDiaryAlarm.addEventListener("change", () => {
  if (enableDiaryAlarm.checked) {
    diaryAlarmFields.classList.remove("hidden");
    diaryAlarmTime.required = true;
  } else {
    diaryAlarmFields.classList.add("hidden");
    diaryAlarmTime.required = false;
  }
});

// অডিও আনলক ও ভয়েস ফাংশন
function unlockAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  alarmAudio.play().then(() => {
    alarmAudio.pause();
    alarmAudio.currentTime = 0;
  }).catch(() => {});
}

enableVoiceBtn.addEventListener("click", () => {
  unlockAudio();
  if ("Notification" in window && Notification.permission !== "granted") {
    Notification.requestPermission();
  }
  voiceStatus.textContent = "সক্রিয় ✓";
  voiceStatus.style.background = "#2a9d8f";
  enableVoiceBtn.textContent = "🔔 অ্যালার্ম ও ভয়েস চালু আছে";
  speakBangla("আমার ডায়েরি অ্যালার্ম ও ভয়েস সিস্টেম চালু হয়েছে।");
});

function speakBangla(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "bn-BD";
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

function playFallbackBeep() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    setTimeout(() => osc.stop(), 600);
  } catch (e) {}
}

function playAlarmSound() {
  alarmAudio.currentTime = 0;
  alarmAudio.play().catch(() => playFallbackBeep());
}

// ফোল্ডার ম্যানেজমেন্ট
function renderFolders() {
  const folderSet = new Set(["সাধারণ", "মাদরাসা", "IELTS", "জরুরি", ...customFolders]);
  allNotes.forEach((n) => {
    if (n.folder) folderSet.add(n.folder);
  });
  const folders = Array.from(folderSet);

  // ড্রপডাউন আপডেট
  const currentSelected = noteFolderSelect.value;
  noteFolderSelect.innerHTML = "";
  folders.forEach((f) => {
    const opt = document.createElement("option");
    opt.value = f;
    opt.textContent = `📁 ${f}`;
    noteFolderSelect.appendChild(opt);
  });
  if (currentSelected && folders.includes(currentSelected)) {
    noteFolderSelect.value = currentSelected;
  }

  // ফিল্টার ট্যাব আপডেট
  folderTabs.innerHTML = "";
  ["সব", ...folders].forEach((tabName) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `folder-tab ${activeFolder === tabName ? "active" : ""}`;
    const count = tabName === "সব"
      ? allNotes.length
      : allNotes.filter((n) => (n.folder || "সাধারণ") === tabName).length;
    btn.textContent = tabName === "সব" ? `সব নোট (${count})` : `📁 ${tabName} (${count})`;
    btn.addEventListener("click", () => {
      activeFolder = tabName;
      if (tabName !== "সব") noteFolderSelect.value = tabName;
      renderFolders();
      renderNotes();
    });
    folderTabs.appendChild(btn);
  });
}

addFolderBtn.addEventListener("click", async () => {
  const name = newFolderInput.value.trim();
  if (!name || !currentUser) return;
  if (!customFolders.includes(name)) {
    customFolders.push(name);
    try {
      await addDoc(collection(db, "users", currentUser.uid, "folders"), { name });
    } catch (e) {}
  }
  activeFolder = name;
  newFolderInput.value = "";
  renderFolders();
  noteFolderSelect.value = name;
  renderNotes();
});

// শেয়ার ফাংশন
async function shareText(title, body) {
  const text = `${title}\n\n${body}\n\n— আমার ডায়েরি অ্যাপ`;
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch (e) {}
  }
  try {
    await navigator.clipboard.writeText(text);
    alert("লেখাটি কপি হয়েছে! এখন WhatsApp বা মেসেজে পেস্ট করতে পারবেন।");
  } catch (e) {
    alert(text);
  }
}

// Auth ও Firestore রিয়েল-টাইম লিসেনার
onAuthStateChanged(auth, (user) => {
  if (!user) return;
  currentUser = user;

  onSnapshot(collection(db, "users", user.uid, "folders"), (snap) => {
    snap.forEach((d) => {
      const fname = d.data().name;
      if (fname && !customFolders.includes(fname)) customFolders.push(fname);
    });
    renderFolders();
  });

  onSnapshot(collection(db, "users", user.uid, "notes"), (snapshot) => {
    allNotes = [];
    snapshot.forEach((docSnap) => {
      allNotes.push({ id: docSnap.id, ...docSnap.data() });
    });
    allNotes.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    renderFolders();
    renderNotes();
  });

  onSnapshot(collection(db, "users", user.uid, "diaries"), (snapshot) => {
    allDiaries = [];
    snapshot.forEach((docSnap) => {
      allDiaries.push({ id: docSnap.id, ...docSnap.data() });
    });
    allDiaries.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    renderDiaries();
  });
});

// ১. দ্রুত নোট সেভ ও এডিট
noteForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const title = noteTitleInput.value.trim();
  const content = noteContentInput.value.trim();
  const folder = noteFolderSelect.value || "সাধারণ";
  if (!title || !content) return;

  try {
    if (editNoteId.value) {
      await updateDoc(doc(db, "users", currentUser.uid, "notes", editNoteId.value), {
        title,
        content,
        folder,
        updatedAtText: getFormattedDateTime()
      });
    } else {
      await addDoc(collection(db, "users", currentUser.uid, "notes"), {
        title,
        content,
        folder,
        createdAtText: getFormattedDateTime(),
        timestamp: Date.now()
      });
    }
    resetNoteForm();
  } catch (err) {
    alert("নোট সেভ করতে সমস্যা হয়েছে: " + err.message);
  }
});

function resetNoteForm() {
  noteForm.reset();
  editNoteId.value = "";
  saveNoteBtn.textContent = "নোট সেভ করুন";
  cancelNoteEditBtn.classList.add("hidden");
  if (activeFolder !== "সব") noteFolderSelect.value = activeFolder;
}

cancelNoteEditBtn.addEventListener("click", resetNoteForm);

function renderNotes() {
  notesList.innerHTML = "";
  const filtered = activeFolder === "সব"
    ? allNotes
    : allNotes.filter((n) => (n.folder || "সাধারণ") === activeFolder);

  if (filtered.length === 0) {
    notesList.innerHTML = `<p class="empty-msg">এই ফোল্ডারে এখনো কোনো নোট লেখা হয়নি।</p>`;
    return;
  }

  filtered.forEach((note) => {
    const div = document.createElement("div");
    div.className = "list-item";
    div.innerHTML = `
      <div class="item-header">
        <div>
          <h4>📌 ${note.title}</h4>
          <div class="item-meta">
            <span class="folder-badge">📁 ${note.folder || "সাধারণ"}</span>
            <span>🕒 ${note.createdAtText || ""}</span>
          </div>
        </div>
      </div>
      <div class="list-item-body">${note.content}</div>
      <div class="card-actions">
        <button type="button" class="action-btn edit-btn" data-id="${note.id}">✏️ এডিট</button>
        <button type="button" class="action-btn share-btn" data-id="${note.id}">📤 শেয়ার</button>
        <button type="button" class="action-btn delete-btn" data-id="${note.id}">🗑️ মুছুন</button>
      </div>
    `;
    notesList.appendChild(div);
  });

  notesList.querySelectorAll(".edit-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = allNotes.find((n) => n.id === e.target.dataset.id);
      if (!target) return;
      editNoteId.value = target.id;
      noteTitleInput.value = target.title;
      noteContentInput.value = target.content;
      noteFolderSelect.value = target.folder || "সাধারণ";
      saveNoteBtn.textContent = "নোট আপডেট করুন";
      cancelNoteEditBtn.classList.remove("hidden");
      noteTitleInput.focus();
    });
  });

  notesList.querySelectorAll(".share-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = allNotes.find((n) => n.id === e.target.dataset.id);
      if (target) shareText(`📌 ${target.title}`, target.content);
    });
  });

  notesList.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      if (confirm("নোটটি মুছে ফেলতে চান?")) {
        await deleteDoc(doc(db, "users", currentUser.uid, "notes", e.target.dataset.id));
      }
    });
  });
}

// ২. সমন্বিত দৈনন্দিন ডায়েরি ও অ্যালার্ম সেভ
diaryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  unlockAudio();
  if (!currentUser) return;

  const date = diaryDateInput.value;
  const entry = diaryEntryInput.value.trim();
  const hasAlarm = enableDiaryAlarm.checked;
  const alarmTime = hasAlarm ? diaryAlarmTime.value : "";
  const useVoice = hasAlarm ? diaryVoiceAlert.checked : false;

  if (!date || !entry) return;
  if (hasAlarm && !alarmTime) {
    alert("দয়া করে অ্যালার্মের সময় নির্বাচন করুন।");
    return;
  }

  try {
    if (editDiaryId.value) {
      await updateDoc(doc(db, "users", currentUser.uid, "diaries", editDiaryId.value), {
        date,
        entry,
        hasAlarm,
        alarmTime,
        useVoice,
        triggeredToday: ""
      });
    } else {
      await addDoc(collection(db, "users", currentUser.uid, "diaries"), {
        date,
        entry,
        hasAlarm,
        alarmTime,
        useVoice,
        triggeredToday: "",
        createdAtText: getFormattedDateTime(),
        timestamp: Date.now()
      });
    }
    resetDiaryForm();
  } catch (err) {
    alert("ডায়েরি সেভ করতে সমস্যা হয়েছে: " + err.message);
  }
});

function resetDiaryForm() {
  diaryForm.reset();
  editDiaryId.value = "";
  diaryDateInput.value = getTodayLocal();
  diaryAlarmFields.classList.add("hidden");
  diaryAlarmTime.required = false;
  diaryVoiceAlert.checked = true;
  saveDiaryBtn.textContent = "ডায়েরি সেভ করুন";
  cancelDiaryEditBtn.classList.add("hidden");
}

cancelDiaryEditBtn.addEventListener("click", resetDiaryForm);

function renderDiaries() {
  diaryList.innerHTML = "";
  if (allDiaries.length === 0) {
    diaryList.innerHTML = `<p class="empty-msg">এখনো কোনো ডায়েরি লেখা হয়নি।</p>`;
    return;
  }

  allDiaries.forEach((item) => {
    const div = document.createElement("div");
    div.className = "list-item";
    div.style.borderLeftColor = "#1e6091";

    const alarmBadgeHtml = item.hasAlarm && item.alarmTime
      ? `<div class="alarm-badge">⏰ অ্যালার্ম: ${item.alarmTime} ${item.useVoice ? "(🗣️ ভয়েসসহ)" : "(🔔 টোন)"}</div>`
      : "";

    const testBtnHtml = item.hasAlarm && item.alarmTime
      ? `<button type="button" class="action-btn test-btn" data-id="${item.id}">🔔 টেস্ট</button>`
      : "";

    div.innerHTML = `
      <div class="item-header">
        <div>
          <h4>📅 তারিখ: ${item.date}</h4>
          <div class="item-meta">🕒 লেখা হয়েছে: ${item.createdAtText || item.date}</div>
          ${alarmBadgeHtml}
        </div>
      </div>
      <div class="list-item-body">${item.entry}</div>
      <div class="card-actions">
        ${testBtnHtml}
        <button type="button" class="action-btn edit-btn" data-id="${item.id}">✏️ এডিট</button>
        <button type="button" class="action-btn share-btn" data-id="${item.id}">📤 শেয়ার</button>
        <button type="button" class="action-btn delete-btn" data-id="${item.id}">🗑️ মুছুন</button>
      </div>
    `;
    diaryList.appendChild(div);
  });

  diaryList.querySelectorAll(".test-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      unlockAudio();
      const target = allDiaries.find((d) => d.id === e.target.dataset.id);
      if (target) triggerAlarm(target);
    });
  });

  diaryList.querySelectorAll(".edit-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = allDiaries.find((d) => d.id === e.target.dataset.id);
      if (!target) return;
      editDiaryId.value = target.id;
      diaryDateInput.value = target.date;
      diaryEntryInput.value = target.entry;
      enableDiaryAlarm.checked = Boolean(target.hasAlarm);
      if (target.hasAlarm) {
        diaryAlarmFields.classList.remove("hidden");
        diaryAlarmTime.required = true;
        diaryAlarmTime.value = target.alarmTime || "";
        diaryVoiceAlert.checked = target.useVoice !== false;
      } else {
        diaryAlarmFields.classList.add("hidden");
        diaryAlarmTime.required = false;
      }
      saveDiaryBtn.textContent = "ডায়েরি আপডেট করুন";
      cancelDiaryEditBtn.classList.remove("hidden");
      diaryEntryInput.focus();
    });
  });

  diaryList.querySelectorAll(".share-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = allDiaries.find((d) => d.id === e.target.dataset.id);
      if (target) shareText(`📖 ডায়েরি (${target.date})`, target.entry);
    });
  });

  diaryList.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      if (confirm("ডায়েরিটি মুছে ফেলতে চান?")) {
        await deleteDoc(doc(db, "users", currentUser.uid, "diaries", e.target.dataset.id));
      }
    });
  });
}

// প্রতি ১.৫ সেকেন্ড পরপর অ্যালার্ম চেক করা
setInterval(() => {
  if (!currentUser) return;
  const now = new Date();
  const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const todayStr = getTodayLocal();

  allDiaries.forEach(async (item) => {
    if (
      item.hasAlarm &&
      item.alarmTime === currentHHMM &&
      (!item.date || item.date === todayStr) &&
      item.triggeredToday !== todayStr
    ) {
      item.triggeredToday = todayStr;
      try {
        await updateDoc(doc(db, "users", currentUser.uid, "diaries", item.id), {
          triggeredToday: todayStr
        });
      } catch (e) {}
      triggerAlarm(item);
    }
  });
}, 1500);

function triggerAlarm(item) {
  clearInterval(alarmInterval);
  const shortText = item.entry.length > 60 ? item.entry.slice(0, 60) + "..." : item.entry;
  modalTaskText.textContent = `এখন আপনার "${shortText}"-এর সময় হয়েছে (${item.alarmTime})।`;
  alarmModal.classList.remove("hidden");

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("📔 আমার ডায়েরি — অ্যালার্ম", {
      body: `সময় হয়েছে: ${shortText}`
    });
  }

  const ringLoop = () => {
    playAlarmSound();
    if (item.useVoice) {
      setTimeout(() => {
        speakBangla(`সময় হয়েছে। আপনার কাজ: ${shortText}`);
      }, 900);
    }
  };

  ringLoop();
  alarmInterval = setInterval(ringLoop, 5000);
}

stopAlarmBtn.addEventListener("click", () => {
  clearInterval(alarmInterval);
  alarmAudio.pause();
  alarmAudio.currentTime = 0;
  window.speechSynthesis.cancel();
  alarmModal.classList.add("hidden");
});
