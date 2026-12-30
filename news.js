/* ==========================================================================
   F1TR Haberler & The Paddock Post — Profesyonel F1 Editoryal Haber Merkezi (v3.1)
   ========================================================================== */

window.F1TRNews = (function() {
  let activeCategory = "ALL";
  let searchQuery = "";
  let lastData = null;

  function getCatStyle(cat) {
    const c = (cat || "PADOK").toLocaleUpperCase("tr-TR");
    if (c.includes("SON DAKİKA") || c.includes("BREAKING")) {
      return {
        label: cat || "SON DAKİKA",
        dot: "bg-[#E10600]",
        accent: "#E10600",
        pillCls: "bg-[#E10600] text-white",
        borderCls: "border-white/10 hover:border-[#E10600]/70",
        textCls: "text-red-400"
      };
    }
    if (c.includes("RÖPORTAJ")) {
      return {
        label: cat || "RÖPORTAJ",
        dot: "bg-cyan-400",
        accent: "#06B6D4",
        pillCls: "bg-cyan-500/20 text-cyan-300 border border-cyan-400/45",
        borderCls: "border-white/10 hover:border-cyan-400/65",
        textCls: "text-cyan-300"
      };
    }
    if (c.includes("ALL-STAR") || c.includes("ALL STAR")) {
      return {
        label: cat || "ALL-STAR KULİS",
        dot: "bg-amber-400",
        accent: "#F59E0B",
        pillCls: "bg-gradient-to-r from-amber-500 to-red-600 text-white shadow-[0_0_12px_rgba(245,158,11,0.4)]",
        borderCls: "border-amber-400/40 hover:border-amber-300",
        textCls: "text-amber-300"
      };
    }
    if (c.includes("TRANSFER") || c.includes("KULİS")) {
      return {
        label: cat || "TRANSFER",
        dot: "bg-purple-400",
        accent: "#A855F7",
        pillCls: "bg-purple-500/20 text-purple-300 border border-purple-400/45",
        borderCls: "border-white/10 hover:border-purple-400/65",
        textCls: "text-purple-300"
      };
    }
    if (c.includes("ANALİZ") || c.includes("YARIŞ")) {
      return {
        label: cat || "ANALİZ",
        dot: "bg-amber-400",
        accent: "#F59E0B",
        pillCls: "bg-amber-400/20 text-amber-300 border border-amber-400/45",
        borderCls: "border-white/10 hover:border-amber-400/65",
        textCls: "text-amber-300"
      };
    }
    return {
      label: cat || "PADOK",
      dot: "bg-emerald-400",
      accent: "#10B981",
      pillCls: "bg-emerald-500/20 text-emerald-300 border border-emerald-400/45",
      borderCls: "border-white/10 hover:border-emerald-400/65",
      textCls: "text-emerald-300"
    };
  }

  function estimateReadMin(text) {
    const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 170));
  }

  // Top Breaking News Ticker (uses exact index.html IDs: breakingTickerBar & breakingTickerTrack)
  function renderTicker(data) {
    lastData = data;
    const bar = document.getElementById("breakingTickerBar");
    const track = document.getElementById("breakingTickerTrack");
    if (!bar || !track) return;

    const all = (data && data.news) ? data.news : [];
    const breaking = all.filter(n => n.breaking);
    const items = breaking.length ? breaking : all.slice(0, 5);

    if (!items.length) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");

    const html = items.map(n => `
      <button onclick="window.F1TRNews.openArticle('${n.id}')"
              class="inline-flex items-center gap-2.5 mx-6 text-xs text-slate-100 hover:text-amber-300 transition whitespace-nowrap">
        <span class="px-1.5 py-0.5 rounded bg-[#E10600] text-white font-racing text-[9px] font-black uppercase tracking-wider">${n.category || "SON DAKİKA"}</span>
        <span class="font-semibold tracking-tight">${n.title}</span>
      </button>
    `).join('<span class="text-[#E10600]/60 font-bold">///</span>');

    track.innerHTML = html + '<span class="text-[#E10600]/60 font-bold">///</span>' + html;
  }

  function formatBodyHtml(body) {
    if (!body) return "";
    return body.split(/\n\n+/).map(p => {
      const t = p.trim();
      if (!t) return "";
      if (t.length < 80 && !t.endsWith(".") && !t.startsWith('"') && !t.startsWith("“")) {
        return `<h4 class="font-racing italic font-black text-base sm:text-lg text-white pt-3 pb-1 border-l-[3px] border-[#E10600] pl-3">${t}</h4>`;
      }
      if ((t.startsWith('"') || t.startsWith("“")) && t.length < 360) {
        return `<blockquote class="p-4 rounded-xl bg-white/[0.03] border-l-[3px] border-amber-400 text-sm sm:text-[15px] italic text-slate-100 leading-relaxed">${t.replace(/\n/g, "<br>")}</blockquote>`;
      }
      return `<p class="text-sm sm:text-[15px] text-slate-200/95 leading-[1.75]">${t.replace(/\n/g, "<br>")}</p>`;
    }).join("");
  }

  function openArticle(id) {
    const data = lastData || (window.F1TRApp && window.F1TRApp.getStateData());
    const item = ((data && data.news) || []).find(n => n.id === id);
    if (!item) return;

    const st = getCatStyle(item.category);
    const readMin = estimateReadMin(item.body);

    let modal = document.getElementById("f1trNewsModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "f1trNewsModal";
      modal.className = "fixed inset-0 z-[90] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6";
      modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
      document.body.appendChild(modal);
    }

    const pilotChips = (item.pilots || []).map(p => `
      <button onclick="document.getElementById('f1trNewsModal')?.remove(); window.F1TRApp.openPilotProfile('${p}')"
              class="px-3 py-1 rounded-lg bg-white/[0.06] hover:bg-[#E10600]/25 border border-white/10 hover:border-[#E10600]/60 font-mono text-[11px] font-bold text-slate-200 transition">
        ${p}
      </button>
    `).join("");

    modal.innerHTML = `
      <div class="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0A0D13] shadow-[0_25px_70px_rgba(0,0,0,0.85)] relative">
        <div class="h-1.5 w-full" style="background:linear-gradient(90deg, ${st.accent} 0%, #E10600 60%, #F59E0B 100%);"></div>

        <div class="p-6 sm:p-8 space-y-5">
          <!-- Meta Top -->
          <div class="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div class="space-y-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded font-racing text-[10px] font-black uppercase tracking-widest ${st.pillCls}">${st.label}</span>
                <span class="font-mono text-[11px] text-slate-400">${item.date || ""}</span>
                <span class="text-slate-600">•</span>
                <span class="font-mono text-[11px] text-slate-400">${readMin} dk okuma</span>
                ${item.author ? `<span class="text-slate-600">•</span><span class="font-mono text-[11px] text-cyan-400 font-semibold">${item.author}</span>` : ""}
              </div>
              <h2 class="font-racing italic font-black text-2xl sm:text-3xl text-white leading-[1.15]">${item.title}</h2>
            </div>
            <button onclick="document.getElementById('f1trNewsModal')?.remove()" class="w-9 h-9 rounded-xl bg-white/[0.07] hover:bg-white/15 text-slate-200 font-bold text-sm shrink-0 transition">✕</button>
          </div>

          ${item.summary ? `
            <div class="p-4 rounded-xl bg-white/[0.03] border-l-[3px] text-sm sm:text-[15px] font-medium text-slate-200 leading-relaxed" style="border-color:${st.accent};">
              ${item.summary}
            </div>
          ` : ""}

          ${item.image ? `<img src="${item.image}" alt="${item.title}" class="w-full max-h-80 object-cover rounded-xl border border-white/10">` : ""}

          <div class="space-y-4 pt-1">${formatBodyHtml(item.body)}</div>

          ${pilotChips ? `
            <div class="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-[10px] uppercase tracking-widest text-slate-500 mr-1">İLGİLİ PİLOTLAR:</span>
                ${pilotChips}
              </div>
              <span class="font-racing italic text-xs font-bold text-slate-500">THE PADDOCK POST • F1TR</span>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  function renderView(container, data) {
    lastData = data;
    const allNews = (data && data.news) ? data.news.slice() : [];

    const cats = ["ALL", ...Array.from(new Set(allNews.map(n => (n.category || "PADOK").toLocaleUpperCase("tr-TR"))))];
    const q = (searchQuery || "").toLocaleLowerCase("tr-TR").trim();

    const filtered = allNews.filter(n => {
      const catOk = activeCategory === "ALL" || (n.category || "PADOK").toLocaleUpperCase("tr-TR") === activeCategory;
      const qOk = !q ||
        (n.title || "").toLocaleLowerCase("tr-TR").includes(q) ||
        (n.summary || "").toLocaleLowerCase("tr-TR").includes(q) ||
        (n.pilots || []).some(p => p.toLocaleLowerCase("tr-TR").includes(q));
      return catOk && qOk;
    });

    const hero = filtered[0];
    const rest = filtered.slice(1);
    const wireItems = allNews.slice(0, 6);

    const heroHtml = hero ? (() => {
      const st = getCatStyle(hero.category);
      const readMin = estimateReadMin(hero.body);
      const pilots = (hero.pilots || []).map(p => `
        <button onclick="event.stopPropagation(); window.F1TRApp.openPilotProfile('${p}')"
                class="px-2.5 py-0.5 rounded-md bg-white/[0.06] hover:bg-[#E10600]/30 border border-white/10 font-mono text-[10px] font-bold text-slate-200 transition">${p}</button>
      `).join("");

      return `
        <article onclick="window.F1TRNews.openArticle('${hero.id}')"
                 class="lg:col-span-8 cursor-pointer rounded-2xl bg-[#0C1018] border border-white/10 hover:border-[#E10600]/65 overflow-hidden flex flex-col justify-between transition group shadow-2xl relative">
          <div>
            <div class="h-1.5 w-full f1-racing-stripe"></div>
            <div class="p-6 sm:p-7 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded font-racing text-[10px] font-black uppercase tracking-[0.16em] ${st.pillCls}">${st.label}</span>
                  ${hero.breaking ? `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#E10600]/15 border border-[#E10600]/45 font-mono text-[9.5px] font-bold text-red-400"><span class="w-1.5 h-1.5 rounded-full bg-[#E10600] animate-ping"></span>MANŞET</span>` : ""}
                </div>
                <div class="font-mono text-[11px] text-slate-400">${hero.date || ""} • ${readMin} dk okuma</div>
              </div>

              <h3 class="font-racing italic font-black text-2xl sm:text-[32px] text-white group-hover:text-amber-300 transition leading-[1.12] tracking-tight">${hero.title}</h3>
              <p class="text-sm sm:text-[15px] text-slate-300/90 leading-relaxed">${hero.summary || ""}</p>
            </div>
          </div>

          <div class="px-6 sm:px-7 py-4 bg-black/40 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-mono text-[10px] text-cyan-400 font-semibold mr-2">${hero.author || "@the_paddock_post"}</span>
              ${pilots}
            </div>
            <span class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#E10600] group-hover:bg-red-500 text-white font-racing text-xs font-black uppercase tracking-wider transition">
              Haberi Oku <span>→</span>
            </span>
          </div>
        </article>
      `;
    })() : `<div class="lg:col-span-8 panel-obsidian rounded-2xl p-10 text-center text-slate-400">Bu filtrede haber bulunamadı.</div>`;

    const wireHtml = `
      <aside class="lg:col-span-4 rounded-2xl bg-[#0C1018] border border-white/10 overflow-hidden flex flex-col">
        <div class="px-4 py-3 bg-black/50 border-b border-white/[0.08] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-[#E10600] animate-pulse"></span>
            <span class="font-racing text-xs font-black uppercase tracking-[0.16em] text-white">PADOK AKIŞI</span>
          </div>
          <span class="font-mono text-[10px] text-slate-500">${allNews.length} HABER</span>
        </div>
        <div class="divide-y divide-white/[0.06] flex-1 overflow-y-auto max-h-[380px]">
          ${wireItems.map(w => {
            const st = getCatStyle(w.category);
            return `
              <button onclick="window.F1TRNews.openArticle('${w.id}')"
                      class="w-full text-left px-4 py-3 hover:bg-white/[0.04] transition group block">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-bold uppercase ${st.textCls}">
                    <span class="w-1.5 h-1.5 rounded-full ${st.dot}"></span>${st.label}
                  </span>
                  <span class="font-mono text-[9.5px] text-slate-500">${w.date || ""}</span>
                </div>
                <div class="font-racing italic font-bold text-xs sm:text-[13px] text-slate-100 group-hover:text-amber-300 transition leading-snug line-clamp-2">${w.title}</div>
              </button>
            `;
          }).join("")}
        </div>
      </aside>
    `;

    const gridHtml = rest.map(n => {
      const st = getCatStyle(n.category);
      const readMin = estimateReadMin(n.body);
      const pilots = (n.pilots || []).slice(0, 3).map(p => `
        <button onclick="event.stopPropagation(); window.F1TRApp.openPilotProfile('${p}')"
                class="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/15 border border-white/10 font-mono text-[9.5px] text-slate-300 transition">${p}</button>
      `).join("");

      return `
        <article onclick="window.F1TRNews.openArticle('${n.id}')"
                 class="cursor-pointer rounded-2xl bg-[#0C1018] border ${st.borderCls} overflow-hidden flex flex-col justify-between transition group">
          <div>
            <div class="h-1 w-full" style="background:${st.accent};"></div>
            <div class="p-5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2 py-0.5 rounded font-racing text-[9.5px] font-black uppercase tracking-wider ${st.pillCls}">${st.label}</span>
                <span class="font-mono text-[10px] text-slate-500">${n.date || ""} • ${readMin} dk</span>
              </div>
              <h4 class="font-racing italic font-black text-lg text-white group-hover:text-amber-300 transition leading-snug">${n.title}</h4>
              <p class="text-xs sm:text-[13px] text-slate-400 leading-relaxed line-clamp-3">${n.summary || ""}</p>
            </div>
          </div>
          <div class="px-5 py-3 bg-black/35 border-t border-white/[0.06] flex items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1">${pilots}</div>
            <span class="font-racing text-[11px] font-bold uppercase ${st.textCls} shrink-0">Oku →</span>
          </div>
        </article>
      `;
    }).join("");

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Editorial Masthead -->
        <div class="panel-obsidian rounded-2xl p-5 border-t-2 border-t-[#E10600] space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded bg-[#E10600] text-white font-racing text-[9.5px] font-black uppercase tracking-[0.18em]">F1TR MEDIA</span>
                <span class="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">THE PADDOCK POST • RESMİ HABER MERKEZİ</span>
              </div>
              <h2 class="font-racing italic font-black text-2xl sm:text-3xl uppercase text-white mt-1">PADOK HABERLERİ & ÖZEL RÖPORTAJLAR</h2>
            </div>

            <input type="text" value="${searchQuery}" oninput="window.F1TRNews.setSearch(this.value)"
                   placeholder="Haber veya pilot ara..." class="f1-input text-xs w-full sm:w-56">
          </div>

          <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/[0.06]">
            ${cats.map(c => `
              <button onclick="window.F1TRNews.setCategory('${c}')"
                      class="px-3 py-1 rounded-lg font-racing text-[11px] font-bold uppercase tracking-wider transition ${activeCategory === c ? 'bg-[#E10600] text-white' : 'bg-white/[0.05] text-slate-400 hover:text-white hover:bg-white/10'}">
                ${c === "ALL" ? "Tümü" : c}
              </button>
            `).join("")}
          </div>
        </div>

        <!-- Top Editorial Deck (Hero + Padok Akışı Wire) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          ${heroHtml}
          ${wireHtml}
        </div>

        <!-- Secondary Magazine Grid -->
        ${rest.length ? `
          <div class="space-y-3 pt-1">
            <div class="flex items-center gap-2">
              <span class="w-1 h-5 rounded-full bg-[#E10600]"></span>
              <h3 class="font-racing italic font-black text-base uppercase tracking-wider text-white">DİĞER HABERLER & RÖPORTAJLAR</h3>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">${gridHtml}</div>
          </div>
        ` : ""}
      </div>
    `;
  }


  // ========================================================================
  // Admin Haber Formu Otomatik Geliştirici (ALL-STAR KULİS + Görsel Yükleme)
  // ========================================================================
  function compressImageToDataUrl(file, maxW, quality, cb) {
    const reader = new FileReader();
    reader.onload = function(ev) {
      const img = new Image();
      img.onload = function() {
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.round(h * (maxW / w));
          w = maxW;
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        cb(dataUrl);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function enhanceAdminNewsForm() {
    const root = document.getElementById("mainContent");
    if (!root) return;

    // 1) Kategori select kutusuna ALL-STAR KULİS ekle
    root.querySelectorAll("select").forEach(sel => {
      const opts = Array.from(sel.options).map(o => (o.value || o.text || "").toLocaleUpperCase("tr-TR"));
      const isNewsCat = opts.some(t => t.includes("SON DAKİKA") || t.includes("RÖPORTAJ") || t.includes("TRANSFER"));
      if (isNewsCat && !opts.some(t => t.includes("ALL-STAR"))) {
        const opt = document.createElement("option");
        opt.value = "ALL-STAR KULİS";
        opt.textContent = "⭐ ALL-STAR KULİS";
        sel.insertBefore(opt, sel.options[1] || null);
      }
    });

    // 2) Görsel URL kutusunun altına "Bilgisayardan Görsel Seç" butonu ekle
    root.querySelectorAll("input[type='text'], input[type='url'], input:not([type])").forEach(inp => {
      if (inp.dataset.f1trImgEnhanced) return;
      const hint = ((inp.id || "") + " " + (inp.name || "") + " " + (inp.placeholder || "")).toLocaleLowerCase("tr-TR");
      const isImgField = hint.includes("görsel") || hint.includes("gorsel") || hint.includes("resim") || hint.includes("image") || hint.includes("img") || hint.includes("foto") || hint.includes("kapak");
      if (!isImgField) return;

      inp.dataset.f1trImgEnhanced = "1";
      const wrap = document.createElement("div");
      wrap.className = "mt-2 flex flex-wrap items-center gap-2";

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/*";
      fileInput.className = "hidden";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "px-3 py-1.5 rounded-lg bg-[#E10600]/20 hover:bg-[#E10600]/35 border border-[#E10600]/50 text-red-200 font-racing text-[11px] font-bold uppercase tracking-wider transition";
      btn.textContent = "📁 Bilgisayardan Görsel Seç";
      btn.onclick = () => fileInput.click();

      const status = document.createElement("span");
      status.className = "font-mono text-[10px] text-slate-400";
      status.textContent = "PNG/JPG seçersen otomatik siteye gömülür";

      const preview = document.createElement("img");
      preview.className = "hidden mt-2 max-h-36 rounded-lg border border-white/15 object-cover";

      fileInput.onchange = function() {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        status.textContent = "Görsel hazırlanıyor...";
        compressImageToDataUrl(f, 1080, 0.82, function(dataUrl) {
          inp.value = dataUrl;
          inp.dispatchEvent(new Event("input", { bubbles: true }));
          inp.dispatchEvent(new Event("change", { bubbles: true }));
          preview.src = dataUrl;
          preview.classList.remove("hidden");
          status.textContent = "✅ Yüklendi (" + Math.round(dataUrl.length / 1024) + " KB) — Şimdi Haberi Yayınla'ya bas!";
          status.className = "font-mono text-[10px] text-emerald-400 font-semibold";
        });
      };

      wrap.appendChild(fileInput);
      wrap.appendChild(btn);
      wrap.appendChild(status);
      inp.insertAdjacentElement("afterend", wrap);
      wrap.insertAdjacentElement("afterend", preview);
    });
  }

  // DOM değişikliklerini izle (Admin sekmesi açıldığında otomatik çalışsın)
  if (typeof MutationObserver !== "undefined") {
    const startObserver = () => {
      const target = document.getElementById("mainContent");
      if (!target) { setTimeout(startObserver, 400); return; }
      const obs = new MutationObserver(() => enhanceAdminNewsForm());
      obs.observe(target, { childList: true, subtree: true });
      enhanceAdminNewsForm();
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startObserver);
    } else {
      startObserver();
    }
  }

  return {
    renderTicker,
    renderView,
    openArticle,
    setCategory(c) {
      activeCategory = c;
      window.F1TRApp.refreshView();
    },
    setSearch(q) {
      searchQuery = q;
      window.F1TRApp.refreshView();
    }
  };
})();
