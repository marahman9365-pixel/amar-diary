const board = document.createElement("div");
board.id = "fs-board";
board.className = "fs-overlay hidden";
board.innerHTML = `
  <div class="fs-top">
    <button type="button" id="fs-close-btn" class="btn-outline">← ফিরে যান</button>
    <h3 id="fs-header-title">ফুল স্ক্রিন বোর্ড</h3>
    <button type="button" id="fs-primary-btn" class="btn-voice">✓ সম্পন্ন</button>
  </div>
  <div id="fs-write-view" class="fs-body hidden">
    <input type="text" id="fs-title-input" placeholder="শিরোনাম লিখুন...">
    <textarea id="fs-text-input" class="fs-textarea" placeholder="এখানে স্বাচ্ছন্দ্যে বিস্তারিত লিখুন..."></textarea>
  </div>
  <div id="fs-read-view" class="fs-body hidden">
    <div id="fs-read-meta" class="fs-meta"></div>
    <div id="fs-read-content" class="fs-read-text"></div>
  </div>
`;
document.body.appendChild(board);

const closeBoard = () => board.classList.add("hidden");
document.getElementById("fs-close-btn").onclick = closeBoard;

function openWriteBoard({ header, showTitle, titleVal, textVal, onSave }) {
  document.getElementById("fs-header-title").textContent = header;
  document.getElementById("fs-write-view").classList.remove("hidden");
  document.getElementById("fs-read-view").classList.add("hidden");
  const titleEl = document.getElementById("fs-title-input");
  const textEl = document.getElementById("fs-text-input");
  titleEl.classList.toggle("hidden", !showTitle);
  titleEl.value = titleVal || "";
  textEl.value = textVal || "";
  const saveBtn = document.getElementById("fs-primary-btn");
  saveBtn.textContent = "💾 সেভ করুন";
  saveBtn.onclick = () => {
    onSave(titleEl.value, textEl.value);
    closeBoard();
  };
  board.classList.remove("hidden");
  textEl.focus();
}

function openReadBoard(title, meta, body, onEdit) {
  document.getElementById("fs-header-title").textContent = title;
  document.getElementById("fs-write-view").classList.add("hidden");
  document.getElementById("fs-read-view").classList.remove("hidden");
  document.getElementById("fs-read-meta").textContent = meta;
  document.getElementById("fs-read-content").textContent = body;
  const btn = document.getElementById("fs-primary-btn");
  btn.textContent = "✏️ এডিট করুন";
  btn.onclick = () => {
    closeBoard();
    if (onEdit) onEdit();
  };
  board.classList.remove("hidden");
}

const addExpandBtn = (targetTextarea, labelText, handler) => {
  if (!targetTextarea) return;
  const bar = document.createElement("div");
  bar.className = "expand-bar";
  bar.innerHTML = `<button type="button" class="btn-expand">⛶ ${labelText}</button>`;
  bar.querySelector("button").onclick = handler;
  targetTextarea.parentNode.insertBefore(bar, targetTextarea);
};

addExpandBtn(document.getElementById("note-content"), "বড় বোর্ডে নোট লিখুন", () => {
  const tIn = document.getElementById("note-title");
  const cIn = document.getElementById("note-content");
  openWriteBoard({
    header: "📝 ফুল-স্ক্রিন নোট বোর্ড",
    showTitle: true,
    titleVal: tIn.value,
    textVal: cIn.value,
    onSave: (newTitle, newText) => {
      tIn.value = newTitle;
      cIn.value = newText;
      if (newTitle.trim() && newText.trim()) {
        document.getElementById("note-form").requestSubmit();
      }
    }
  });
});

addExpandBtn(document.getElementById("diary-entry"), "বড় বোর্ডে ডায়েরি লিখুন", () => {
  const dIn = document.getElementById("diary-entry");
  const dateVal = document.getElementById("diary-date").value;
  openWriteBoard({
    header: `📖 ডায়েরি বোর্ড (${dateVal})`,
    showTitle: false,
    titleVal: "",
    textVal: dIn.value,
    onSave: (_, newText) => {
      dIn.value = newText;
      if (newText.trim()) {
        document.getElementById("diary-form").requestSubmit();
      }
    }
  });
});

const attachReadButtons = () => {
  document.querySelectorAll(".list-item").forEach((card) => {
    const actions = card.querySelector(".card-actions");
    if (!actions || actions.querySelector(".read-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "action-btn read-btn";
    btn.style.color = "#184e77";
    btn.textContent = "👁️ পড়ুন";
    btn.onclick = () => {
      const title = card.querySelector("h4")?.textContent || "বিস্তারিত";
      const meta = card.querySelector(".item-meta")?.textContent || "";
      const body = card.querySelector(".list-item-body")?.textContent || "";
      const editBtn = card.querySelector(".edit-btn");
      openReadBoard(title, meta, body, () => editBtn && editBtn.click());
    };
    actions.insertBefore(btn, actions.firstChild);
  });
};

const observer = new MutationObserver(attachReadButtons);
observer.observe(document.body, { childList: true, subtree: true });
attachReadButtons();
