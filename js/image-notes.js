let pendingImg = "";

const form = document.getElementById("note-form");
const box = document.getElementById("note-content");

if (form && box) {
  const bar = document.createElement("div");
  bar.className = "img-upload-bar";
  bar.innerHTML = `
    <label class="btn-img-pick">🖼️ ছবি যুক্ত করুন<input type="file" id="note-img-in" accept="image/*" class="hidden"></label>
    <div id="note-img-box" class="img-preview-box hidden">
      <img id="note-img-pre" src="">
      <button type="button" id="note-img-del" class="remove-img-btn">✕</button>
    </div>`;
  box.parentNode.insertBefore(bar, box.nextSibling);

  const clearImg = () => {
    pendingImg = "";
    document.getElementById("note-img-in").value = "";
    document.getElementById("note-img-pre").src = "";
    document.getElementById("note-img-box").classList.add("hidden");
  };

  document.getElementById("note-img-del").onclick = clearImg;

  document.getElementById("note-img-in").onchange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        const max = 720;
        let w = img.width, h = img.height;
        if (w > max || h > max) {
          if (w > h) { h = Math.round((h * max) / w); w = max; }
          else { w = Math.round((w * max) / h); h = max; }
        }
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        pendingImg = c.toDataURL("image/jpeg", 0.65);
        document.getElementById("note-img-pre").src = pendingImg;
        document.getElementById("note-img-box").classList.remove("hidden");
      };
      img.src = ev.target.result;
    };
    r.readAsDataURL(f);
  };

  form.addEventListener("submit", () => {
    if (!pendingImg) return;
    const t = document.getElementById("note-title").value.trim();
    const c = document.getElementById("note-content").value.trim();
    const map = JSON.parse(localStorage.getItem("ad_img_map") || "{}");
    map[t + "::" + c] = pendingImg;
    localStorage.setItem("ad_img_map", JSON.stringify(map));
    clearImg();
    setTimeout(renderAllImages, 200);
  });

  document.getElementById("cancel-note-edit")?.addEventListener("click", clearImg);
}

function renderAllImages() {
  const map = JSON.parse(localStorage.getItem("ad_img_map") || "{}");
  document.querySelectorAll("#notes-list .list-item").forEach((card) => {
    const t = (card.querySelector("h4")?.textContent || "").replace(/^📌\s*/, "").trim();
    const c = (card.querySelector(".list-item-body")?.textContent || "").trim();
    const imgData = map[t + "::" + c];

    if (imgData && !card.querySelector(".note-card-img")) {
      const el = document.createElement("img");
      el.src = imgData;
      el.className = "note-card-img";
      el.onclick = () => card.querySelector(".read-btn")?.click();
      const body = card.querySelector(".list-item-body");
      if (body) body.parentNode.insertBefore(el, body.nextSibling);
    }

    const readBtn = card.querySelector(".read-btn");
    if (readBtn && !readBtn.dataset.imgReady) {
      readBtn.dataset.imgReady = "1";
      readBtn.addEventListener("click", () => {
        setTimeout(() => {
          const rv = document.getElementById("fs-read-view");
          if (!rv) return;
          rv.querySelector(".fs-read-img")?.remove();
          const curImg = map[t + "::" + c];
          if (curImg) {
            const big = document.createElement("img");
            big.src = curImg;
            big.className = "fs-read-img";
            rv.insertBefore(big, document.getElementById("fs-read-content"));
          }
        }, 40);
      });
    }
  });
}

const listEl = document.getElementById("notes-list");
if (listEl) {
  new MutationObserver(renderAllImages).observe(listEl, { childList: true, subtree: true });
  setInterval(renderAllImages, 800);
}
