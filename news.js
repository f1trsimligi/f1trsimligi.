/* ==========================================================================
   F1TR Haberler, Son Dakika Bandı & Padok Post Modülü
   ========================================================================== */

window.F1TRNews = (function() {
  let activeCategory = "TÜMÜ";

  const CAT_STYLES = {
    "SON DAKİKA": "bg-red-600/20 text-red-300 border-red-500/40",
    "TRANSFER": "bg-cyan-500/15 text-cyan-300 border-cyan-400/35",
    "RÖPORTAJ": "bg-amber-400/15 text-amber-300 border-amber-400/35",
    "YARIŞ RAPORU": "bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
    "ALL-STAR KULİS": "bg-purple-500/15 text-purple-300 border-purple-400/35"
  };

  function getCatClass(cat) {
    return CAT_STYLES[cat] || "bg-white/10 text-slate-300 border-white/15";
  }

  function renderTicker(data) {
    const el = document.getElementById("breakingTickerBar");
    if (!el) return;
    const items = (data.news || []).filter(n => n.breaking);
    if (!items.length) {
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    const strip = items.map(n => `
      <button onclick="window.F1TRNews.openArticle('${n.id}')" class="inline-flex items-center gap-2.5 px-6 text-xs text-slate-200 hover:text-white transition whitespace-nowrap">
        <span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>
        <span class="font-racing font-bold text-red-400 uppercase tracking-wider">[${n.category}]</span>
        <span class="font-medium">${n.title}</span>
      </button>
    `).join("");

    document.getElementById("breakingTickerTrack").innerHTML = strip + strip;
  }

  function renderView(container, data) {
    const allNews = [...(data.news || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const categories = ["TÜMÜ", "SON DAKİKA", "TRANSFER", "RÖPORTAJ", "YARIŞ RAPORU", "ALL-STAR KULİS"];
    const filtered = activeCategory === "TÜMÜ" ? allNews : allNews.filter(n => n.category === activeCategory);

    const catPills = categories.map(cat => `
      <button onclick="window.F1TRNews.setCategory('${cat}')"
              class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition ${activeCategory === cat ? 'bg-red-600 text-white shadow' : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'}">
        ${cat}
      </button>
    `).join("");

    if (!filtered.length) {
      container.innerHTML = `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap gap-2">${catPills}</div>
            <button onclick="window.F1TRApp.openAdmin('news')" class="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-racing font-bold uppercase tracking-wider text-white">+ Haber Yayınla</button>
          </div>
          <div class="panel-obsidian rounded-2xl p-10 text-center text-slate-400 text-sm">Bu kategoride henüz haber bulunmuyor.</div>
        </div>
      `;
      return;
    }

    const hero = filtered[0];
    const rest = filtered.slice(1);

    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-1.5">${catPills}</div>
          <button onclick="window.F1TRApp.openAdmin('news')" class="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-racing font-bold uppercase tracking-wider text-white shadow transition">+ Yeni Haber / Röportaj Ekle</button>
        </div>

        <!-- Hero Featured Story -->
        <article onclick="window.F1TRNews.openArticle('${hero.id}')"
                 class="panel-obsidian rounded-2xl overflow-hidden cursor-pointer group border border-white/10 hover:border-red-500/40 transition">
          <div class="grid grid-cols-1 lg:grid-cols-12">
            ${hero.image ? `
              <div class="lg:col-span-5 bg-black/50 min-h-[220px] overflow-hidden">
                <img src="${hero.image}" alt="${hero.title}" class="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300">
              </div>
            ` : `
              <div class="lg:col-span-4 p-6 flex flex-col justify-between bg-gradient-to-br from-red-600/20 via-[#111520] to-[#0A0C12] border-b lg:border-b-0 lg:border-r border-white/[0.07]">
                <div class="font-racing text-[11px] uppercase tracking-[0.22em] text-red-400 font-bold">THE PADDOCK POST • MANŞET</div>
                <div class="my-6">
                  <div class="font-racing text-4xl font-black italic text-white/15 tracking-tight">F1TR</div>
                  <div class="font-racing text-xs uppercase tracking-[0.18em] text-slate-400 mt-1">${hero.date || ""} • ${hero.author || "@the_paddock_post"}</div>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  ${(hero.pilots || []).map(p => `<span class="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-slate-200">${p}</span>`).join("")}
                </div>
              </div>
            `}
            <div class="${hero.image ? 'lg:col-span-7' : 'lg:col-span-8'} p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div class="flex items-center gap-2.5 mb-3">
                  <span class="px-2.5 py-0.5 rounded-md border text-[10px] font-racing font-bold uppercase tracking-widest ${getCatClass(hero.category)}">${hero.category}</span>
                  <span class="text-xs text-slate-500 font-mono">${hero.date || ""}</span>
                </div>
                <h2 class="font-racing text-xl sm:text-2xl font-bold text-white group-hover:text-red-300 transition leading-snug">${hero.title}</h2>
                <p class="text-sm text-slate-300 mt-3 leading-relaxed">${hero.summary}</p>
              </div>
              <div class="flex items-center justify-between pt-5 mt-5 border-t border-white/[0.06]">
                <span class="text-xs text-slate-400">Yazar: <b class="text-slate-200">${hero.author || "@the_paddock_post"}</b></span>
                <span class="font-racing text-xs font-bold uppercase tracking-wider text-red-400 group-hover:translate-x-1 transition">Haberin Tamamını Oku →</span>
              </div>
            </div>
          </div>
        </article>

        <!-- News Cards Grid -->
        ${rest.length ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${rest.map(n => `
              <article onclick="window.F1TRNews.openArticle('${n.id}')"
                       class="panel-obsidian rounded-2xl p-5 cursor-pointer hover:border-white/20 transition flex flex-col justify-between group">
                <div>
                  ${n.image ? `<img src="${n.image}" alt="${n.title}" class="w-full h-44 object-cover rounded-xl mb-4 border border-white/10">` : ""}
                  <div class="flex items-center justify-between gap-2 mb-2.5">
                    <span class="px-2 py-0.5 rounded-md border text-[10px] font-racing font-bold uppercase tracking-widest ${getCatClass(n.category)}">${n.category}</span>
                    <span class="text-[11px] font-mono text-slate-500">${n.date || ""}</span>
                  </div>
                  <h3 class="font-racing text-base sm:text-lg font-bold text-white group-hover:text-red-300 transition leading-snug">${n.title}</h3>
                  <p class="text-xs text-slate-400 mt-2 leading-relaxed">${n.summary}</p>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 pt-4 mt-4 border-t border-white/[0.06]">
                  <div class="flex flex-wrap gap-1">
                    ${(n.pilots || []).slice(0, 3).map(p => `<span class="px-2 py-0.5 rounded bg-white/5 text-[10px] font-mono text-slate-300">${p}</span>`).join("")}
                  </div>
                  <span class="text-[11px] font-racing font-bold text-slate-300 group-hover:text-white">Oku →</span>
                </div>
              </article>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  function openArticle(id) {
    const data = window.F1TRApp.getData();
    const article = (data.news || []).find(n => n.id === id);
    if (!article) return;

    const modal = document.getElementById("genericModal");
    const content = document.getElementById("genericModalBody");
    const paragraphs = (article.body || article.summary || "").split("\n").filter(Boolean).map(p => `<p class="text-sm text-slate-200 leading-relaxed">${p}</p>`).join("");

    content.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-md border text-[10px] font-racing font-bold uppercase tracking-widest ${getCatClass(article.category)}">${article.category}</span>
            <span class="text-xs font-mono text-slate-400">${article.date || ""}</span>
          </div>
          <button onclick="window.F1TRApp.closeModal()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-bold">✕</button>
        </div>
        <h2 class="font-racing text-xl sm:text-2xl font-bold text-white leading-tight">${article.title}</h2>
        ${article.image ? `<img src="${article.image}" class="w-full max-h-[380px] object-contain rounded-xl bg-black/50 border border-white/10">` : ""}
        <div class="space-y-3 pt-1">${paragraphs}</div>
        ${(article.pilots && article.pilots.length) ? `
          <div class="pt-4 border-t border-white/10">
            <div class="text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-2">HABERDE GEÇEN PİLOTLAR (PROFİLE GİT)</div>
            <div class="flex flex-wrap gap-2">
              ${article.pilots.map(p => `
                <button onclick="window.F1TRApp.openPilotProfile('${p}')" class="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-mono text-slate-200 transition">${p}</button>
              `).join("")}
            </div>
          </div>
        ` : ""}
        <div class="flex items-center justify-between pt-3 border-t border-white/10 text-xs text-slate-500">
          <span>Kaynak: ${article.author || "@the_paddock_post"}</span>
          <button onclick="window.F1TRApp.deleteNews('${article.id}')" class="text-red-400/70 hover:text-red-300 text-[11px]">Haberi Sil</button>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  return {
    renderTicker,
    renderView,
    openArticle,
    setCategory(cat) {
      activeCategory = cat;
      window.F1TRApp.renderCurrentTab();
    }
  };
})();
