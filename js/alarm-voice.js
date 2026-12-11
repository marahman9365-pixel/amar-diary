cat << 'EOF' > ~/amar-diary/js/alarm-voice.js
import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

let alarms = [];
let currentUser = null;
let audioCtx = null;
let alarmInterval = null;

const alarmAudio = new Audio("./assets/alarm.mp3");
alarmAudio.preload = "auto";

const enableVoiceBtn = document.getElementById("enable-voice-btn");
const voiceStatus = document.getElementById("voice-status");
const alarmForm = document.getElementById("alarm-form");
const alarmList = document.getElementById("alarm-list");
const alarmModal = document.getElementById("alarm-modal");
const modalTaskText = document.getElementById("modal-task-text");
const stopAlarmBtn = document.getElementById("stop-alarm-btn");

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

onAuthStateChanged(auth, (user) => {
  if (!user) return;
  currentUser = user;
  onSnapshot(collection(db, "users", user.uid, "alarms"), (snapshot) => {
    alarms = [];
    snapshot.forEach((docSnap) => {
      alarms.push({ id: docSnap.id, ...docSnap.data() });
    });
    renderAlarms();
  });
});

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
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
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
  alarmAudio.play().catch(() => {
    playFallbackBeep();
  });
}

alarmForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  unlockAudio();
  if (!currentUser) return;
  const title = document.getElementById("task-title").value.trim();
  const time = document.getElementById("task-time").value;
  const useVoice = document.getElementById("voice-alert").checked;
  if (!title || !time) return;

  try {
    await addDoc(collection(db, "users", currentUser.uid, "alarms"), {
      title,
      time,
      useVoice,
      triggeredToday: ""
    });
    alarmForm.reset();
    document.getElementById("voice-alert").checked = true;
  } catch (err) {
    alert("অ্যালার্ম সেট করতে সমস্যা হয়েছে: " + err.message);
  }
});

function renderAlarms() {
  alarmList.innerHTML = "";
  alarms.sort((a, b) => a.time.localeCompare(b.time)).forEach((alarm) => {
    const div = document.createElement("div");
    div.className = "list-item";
    div.innerHTML = `
      <div class="list-item-content">
        <h4>⏰ ${alarm.time} — ${alarm.title}</h4>
        <p>${alarm.useVoice ? "🗣️ ভয়েস অ্যালার্ট চালু" : "🔔 শুধু অ্যালার্ম টোন"}</p>
      </div>
      <div style="display:flex; gap:6px;">
        <button class="test-btn" data-id="${alarm.id}" style="background:#2a9d8f; color:#fff; border:none; padding:6px 10px; border-radius:6px; cursor:pointer;">টেস্ট</button>
        <button class="delete-btn" data-id="${alarm.id}">মুছুন</button>
      </div>
    `;
    alarmList.appendChild(div);
  });

  document.querySelectorAll("#alarm-list .test-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      unlockAudio();
      const target = alarms.find((a) => a.id === e.target.dataset.id);
      if (target) triggerAlarm(target);
    });
  });

  document.querySelectorAll("#alarm-list .delete-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      if (!currentUser) return;
      await deleteDoc(doc(db, "users", currentUser.uid, "alarms", e.target.dataset.id));
    });
  });
}

function getLocalTodayStr(now) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

setInterval(() => {
  if (!currentUser) return;
  const now = new Date();
  const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const todayStr = getLocalTodayStr(now);

  alarms.forEach(async (alarm) => {
    if (alarm.time === currentHHMM && alarm.triggeredToday !== todayStr) {
      alarm.triggeredToday = todayStr;
      try {
        await updateDoc(doc(db, "users", currentUser.uid, "alarms", alarm.id), {
          triggeredToday: todayStr
        });
      } catch (e) {}
      triggerAlarm(alarm);
    }
  });
}, 1500);

function triggerAlarm(alarm) {
  clearInterval(alarmInterval);
  modalTaskText.textContent = `এখন আপনার "${alarm.title}"-এর সময় হয়েছে (${alarm.time})।`;
  alarmModal.classList.remove("hidden");

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("📔 আমার ডায়েরি — অ্যালার্ম", {
      body: `কাজের সময় হয়েছে: ${alarm.title}`
    });
  }

  const ringLoop = () => {
    playAlarmSound();
    if (alarm.useVoice) {
      setTimeout(() => {
        speakBangla(`সময় হয়েছে। আপনার কাজ: ${alarm.title}`);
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
EOF
