let pendingImageData = "";

// নোট ফর্মে ছবি বাছাইয়ের বাটন ও প্রিভিউ যুক্ত করা
const noteForm = document.getElementById("note-form");
const noteTextarea = document.getElementById("note-content");

if (noteForm && noteTextarea) {
  const bar = document.createElement("div");
  bar.className = "img-upload-bar";
  bar.innerHTML = `
    <label class="btn-img-pick">
      🖼️ ছবি যুক্ত করুন (গ্যালারি/ক্যামেরা)
      <input type="file" id="note-image-input" accept="image/*" class="hidden">
    </label>
    <div id="note-img-preview" class="img-preview-box hidden">
      <img id="note-preview-el" src="" alt="Preview">
      <button type="button" id="remove-note-img" class="remove-img-btn" title="ছবি সরান">✕</button>
    </div>
  `;
  noteTextarea.parentNode.insertBefore(bar, noteTextarea.nextSibling);

  const fileInput = document.getElementById("note-image-input");
  const previewBox = document.getElementById("note-img-preview");
  const previewImg = document.getElementById("note-preview-el");
  const removeBtn = document.getElementById("remove-note-img");

  const clearPendingImage = () => {
    pendingImageData = "";
    fileInput.value = "";
    previewImg.src = "";
    previewBox.classList.add("hidden");
  };

  removeBtn.onclick = clearPendingImage;

  // ছবি নির্বাচন করলে স্বয়ংক্রিয়ভাবে অপ্টিমাইজ/কম্প্রেস করা
  fileInput.onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 900;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        pendingImageData = canvas.toDataURL("image/jpeg", 0.72);
        previewImg.src = pendingImageData;
        previewBox.classList.remove("hidden");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  // নোট সেভ হওয়ার পর ছবির ডাটা সংরক্ষণ ও সিঙ্ক করা
  noteForm.addEventListener("submit", () => {
    const imgToAttach = pendingImageData;
    const titleVal = document.getElementById("note-title")?.value.trim();
    const editId = document.getElementById("edit-note-id")?.value;
    if (!imgToAttach && !editId) return;

    setTimeout(() => {
      try {
        const notes = JSON.parse(localStorage.getItem("ad_notes") || "[]");
        if (editId) {
          const idx = notes.findIndex((n) => n.id === editId);
          if (idx > -1 && imgToAttach) notes[idx].image = imgToAttach;
        } else if (notes.length > 0 && notes[0].title === titleVal && imgToAttach) {
          notes[0].image = imgToAttach;
        }
        localStorage.setItem("ad_notes", JSON.stringify(notes));
        clearPendingImage();
        injectImagesToCards();
      } catch (err) {
        alert("ছবিটি সংরক্ষণ করতে জায়গা কম পড়েছে। পুরোনো অপ্রয়োজনীয় নোট বা ব্যাকআপ নিয়ে মুছে নিতে পারেন।");
      }
    }, 120);
  });

  document.getElementById("cancel-note-edit")?.addEventListener("click", clearPendingImage);
}

// সেভ করা নোট কার্ডে ছবি দেখানো ও ফুল-স্ক্রিন বোর্ডে যুক্ত করা
function injectImagesToCards() {
  const notes = JSON.parse(localStorage.getItem("ad_notes") || "[]");
  document.querySelectorAll("#notes-list .list-item").forEach((card) => {
    const titleText = card.querySelector("h4")?.textContent?.replace(/^📌\s*/, "").trim();
    const bodyText = card.querySelector(".list-item-body")?.textContent?.trim();
    const matched = notes.find((n) => n.title === titleText && n.content === bodyText);

    // এডিট বাটনে ক্লিক করলে আগের ছবি প্রিভিউতে লোড করা
    const editBtn = card.querySelector(".edit-btn");
    if (editBtn && !editBtn.dataset.imgHooked) {
      editBtn.dataset.imgHooked = "1";
      editBtn.addEventListener("click", () => {
        if (matched?.image) {
          pendingImageData = matched.image;
          const pBox = document.getElementById("note-img-preview");
          const pImg = document.getElementById("note-preview-el");
          if (pBox && pImg) {
            pImg.src = matched.image;
            pBox.classList.remove("hidden");
          }
        }
      });
    }

    if (matched?.image && !card.querySelector(".note-card-img")) {
      const imgEl = document.createElement("img");
      imgEl.src = matched.image;
      imgEl.className = "note-card-img";
      imgEl.alt = matched.title;
      imgEl.onclick = () => card.querySelector(".read-btn")?.click();
      const bodyEl = card.querySelector(".list-item-body");
      if (bodyEl) bodyEl.parentNode.insertBefore(imgEl, bodyEl.nextSibling);
    }

    // ফুল-স্ক্রিন রিডিং বোর্ডে ছবি দেখানো
    const readBtn = card.querySelector(".read-btn");
    if (readBtn && !readBtn.dataset.imgHooked) {
      readBtn.dataset.imgHooked = "1";
      readBtn.addEventListener("click", () => {
        setTimeout(() => {
          const readView = document.getElementById("fs-read-view");
          if (!readView) return;
          readView.querySelector(".fs-read-img")?.remove();
          if (matched?.image) {
            const bigImg = document.createElement("img");
            bigImg.src = matched.image;
            bigImg.className = "fs-read-img";
            const contentDiv = document.getElementById("fs-read-content");
            readView.insertBefore(bigImg, contentDiv);
          }
        }, 30);
      });
    }
  });
}

const notesBox = document.getElementById("notes-list");
if (notesBox) {
  new MutationObserver(injectImagesToCards).observe(notesBox, { childList: true, subtree: true });
  injectImagesToCards();
}
