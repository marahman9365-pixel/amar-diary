let pendingImgs = [];

const form = document.getElementById("note-form");
const box = document.getElementById("note-content");

if (form && box) {
  const bar = document.createElement("div");
  bar.className = "img-upload-bar";
  bar.style.flexDirection = "column";
  bar.style.alignItems = "flex-start";
  bar.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <label class="btn-img-pick" style="background:#e6f4ea;border-color:#2a9d8f;color:#1b4332;">
        📷 ক্যামেরা (লাইভ ছবি)
        <input type="file" id="note-cam-in" accept="image/*" capture="environment" class="hidden">
      </label>
      <label class="btn-img-pick">
        🖼️ গ্যালারি (একাধিক)
        <input type="file" id="note-img-in" accept="image/*" multiple class="hidden">
      </label>
    </div>
    <div id="note-img-grid" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;"></div>`;
  box.parentNode.insertBefore(bar, box.nextSibling);

  const renderPreviews = () => {
    const grid = document.getElementById("note-img-grid");
    grid.innerHTML = "";
    pendingImgs.forEach((src, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "img-preview-box";
      wrap.innerHTML = `<img src="${src}"><button type="button" class="remove-img-btn">✕</button>`;
      wrap.querySelector("button").onclick = () => {
        pendingImgs.splice(idx, 1);
        renderPreviews();
      };
      grid.appendChild(wrap);
    });
  };

  const processFiles = (fileList) => {
    Array.from(fileList || []).forEach((f) => {
      const r = new FileReader();
      r.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas");
          const max = 650;
          let w = img.width, h = img.height;
          if (w > max || h > max) {
            if (w > h) { h = Math.round((h * max) / w); w = max; }
            else { w = Math.round((w * max) / h); h = max; }
          }
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          pendingImgs.push(c.toDataURL("image/jpeg", 0.6));
          renderPreviews();
        };
        img.src = ev.target.result;
      };
      r.readAsDataURL(f);
    });
  };

  const clearImgs = () => {
    pendingImgs = [];
    document.getElementById("note-cam-in").value = "";
    document.getElementById("note-img-in").value = "";
    renderPreviews();
  };

  document.getElementById("note-cam-in").onchange = (e) => {
    processFiles(e.target.files);
    e.target.value = "";
  };

  document.getElementById("note-img-in").onchange = (e) => {
    processFiles(e.target.files);
    e.target.value = "";
  };

  form.addEventListener("submit", () => {
    if (!pendingImgs.length) return;
    const t = document.getElementById("note-title").value.trim();
    const c = document.getElementById("note-content").value.trim();
    if (!t || !c) return;
    try {
      const map = JSON.parse(localStorage.getItem("ad_img_map") || "{}");
      const key = t + "::" + c;
      map[key] = Array.isArray(map[key]) ? [...map[key], ...pendingImgs] : [...pendingImgs];
      localStorage.setItem("ad_img_map", JSON.stringify(map));
    } catch (err) {
      alert("ফোনের স্টোরেজ পূর্ণ হওয়ায় সব ছবি সেভ করা যায়নি।");
    }
    setTimeout(() => {
      clearImgs();
      renderAllImages();
    }, 150);
  }, true);

  document.getElementById("cancel-note-edit")?.addEventListener("click", clearImgs);
}

function renderAllImages() {
  const map = JSON.parse(localStorage.getItem("ad_img_map") || "{}");
  document.querySelectorAll("#notes-list .list-item").forEach((card) => {
    const t = (card.querySelector("h4")?.textContent || "").replace(/^📌\s*/, "").trim();
    const c = (card.querySelector(".list-item-body")?.textContent || "").trim();
    const raw = map[t + "::" + c];
    const imgs = Array.isArray(raw) ? raw : (raw ? [raw] : []);

    if (imgs.length && !card.querySelector(".note-card-gallery")) {
      const gal = document.createElement("div");
      gal.className = "note-card-gallery";
      gal.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;";
      imgs.forEach((src) => {
        const el = document.createElement("img");
        el.src = src;
        el.className = "note-card-img";
        el.style.width = imgs.length > 1 ? "48%" : "100%";
        el.onclick = () => card.querySelector(".read-btn")?.click();
        gal.appendChild(el);
      });
      const body = card.querySelector(".list-item-body");
      if (body) body.parentNode.insertBefore(gal, body.nextSibling);
    }

    const readBtn = card.querySelector(".read-btn");
    if (readBtn && !readBtn.dataset.imgReady) {
      readBtn.dataset.imgReady = "1";
      readBtn.addEventListener("click", () => {
        setTimeout(() => {
          const rv = document.getElementById("fs-read-view");
          if (!rv) return;
          rv.querySelectorAll(".fs-read-img").forEach((x) => x.remove());
          const curRaw = map[t + "::" + c];
          const curImgs = Array.isArray(curRaw) ? curRaw : (curRaw ? [curRaw] : []);
          const contentEl = document.getElementById("fs-read-content");
          curImgs.forEach((src) => {
            const big = document.createElement("img");
            big.src = src;
            big.className = "fs-read-img";
            rv.insertBefore(big, contentEl);
          });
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
