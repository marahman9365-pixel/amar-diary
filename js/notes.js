// js/notes.js
import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const noteForm = document.getElementById("note-form");
const notesList = document.getElementById("notes-list");
const diaryForm = document.getElementById("diary-form");
const diaryDateInput = document.getElementById("diary-date");
const diaryList = document.getElementById("diary-list");

if (diaryDateInput) {
  diaryDateInput.value = new Date().toISOString().split("T")[0];
}

let currentUser = null;

onAuthStateChanged(auth, (user) => {
  if (!user) return;
  currentUser = user;
  listenToNotes(user.uid);
  listenToDiaries(user.uid);
});

// ১. দ্রুত নোট সেভ ও রিয়েল-টাইম লোড
noteForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const title = document.getElementById("note-title").value.trim();
  const content = document.getElementById("note-content").value.trim();
  if (!title || !content) return;

  try {
    await addDoc(collection(db, "users", currentUser.uid, "notes"), {
      title,
      content,
      createdAtText: new Date().toLocaleDateString("bn-BD"),
      createdAt: serverTimestamp()
    });
    noteForm.reset();
  } catch (err) {
    alert("নোট সেভ করতে সমস্যা হয়েছে: " + err.message);
  }
});

function listenToNotes(uid) {
  const q = query(collection(db, "users", uid, "notes"), orderBy("createdAt", "desc"));
  onSnapshot(q, (snapshot) => {
    notesList.innerHTML = "";
    snapshot.forEach((docSnap) => {
      const note = docSnap.data();
      const div = document.createElement("div");
      div.className = "list-item";
      div.innerHTML = `
        <div class="list-item-content">
          <h4>📌 ${note.title} <small style="font-weight:normal; color:#777;">(${note.createdAtText || ""})</small></h4>
          <p>${note.content}</p>
        </div>
        <button class="delete-btn" data-id="${docSnap.id}">মুছুন</button>
      `;
      notesList.appendChild(div);
    });

    document.querySelectorAll("#notes-list .delete-btn").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        await deleteDoc(doc(db, "users", uid, "notes", e.target.dataset.id));
      });
    });
  });
}

// ২. দৈনন্দিন ডায়েরি সেভ ও রিয়েল-টাইম লোড
diaryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const date = diaryDateInput.value;
  const entry = document.getElementById("diary-entry").value.trim();
  if (!date || !entry) return;

  try {
    await addDoc(collection(db, "users", currentUser.uid, "diaries"), {
      date,
      entry,
      createdAt: serverTimestamp()
    });
    diaryForm.reset();
    diaryDateInput.value = new Date().toISOString().split("T")[0];
  } catch (err) {
    alert("ডায়েরি সেভ করতে সমস্যা হয়েছে: " + err.message);
  }
});

function listenToDiaries(uid) {
  const q = query(collection(db, "users", uid, "diaries"), orderBy("createdAt", "desc"));
  onSnapshot(q, (snapshot) => {
    diaryList.innerHTML = "";
    snapshot.forEach((docSnap) => {
      const item = docSnap.data();
      const div = document.createElement("div");
      div.className = "list-item";
      div.style.borderLeftColor = "#1e6091";
      div.innerHTML = `
        <div class="list-item-content">
          <h4>📅 তারিখ: ${item.date}</h4>
          <p>${item.entry}</p>
        </div>
        <button class="delete-btn" data-id="${docSnap.id}">মুছুন</button>
      `;
      diaryList.appendChild(div);
    });

    document.querySelectorAll("#diary-list .delete-btn").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        await deleteDoc(doc(db, "users", uid, "diaries", e.target.dataset.id));
      });
    });
  });
}
