/* ==========================================================================
   F1TR Haberler & Paddock Post — F1 Renkli Editoryal Tasarım (v3.0)
   ========================================================================== */

window.F1TRNews = (function() {
  let activeCategory = "ALL";
  let lastData = null;

  function getCatStyle(cat) {
    const c = (cat || "HABER").toLocaleUpperCase("tr-TR");
    if (c.includes("SON DAKİKA") || c.includes("BREAKING")) {
      return {
        label: cat || "SON DAKİKA",
        icon: "🚨",
        accent: "#E10600",
        pillCls: "bg-[#E10600] text-white shadow-[0_0_16px_rgba(225,6,0,0.45)]",
        borderCls: "border-[#E10600]/45 hover:border-[#E10600]",
        glow: "linear-gradient(135deg, rgba(225,6,0,0.22) 0%, rgba(13,16,23,0.96) 58%, #090B10 100%)",
        textCls: "text-red-400"
      };
    }
    if (c.includes("RÖPORTAJ")) {
      return {
        label: cat || "RÖPORTAJ",
        icon: "🎙️",
        accent: "#06B6D4",
        pillCls: "bg-cyan-500/20 text-cyan-300 border border-cyan-400/50",
        borderCls: "border-cyan-500/35 hover:border-cyan-400/75",
        glow: "linear-gradient(135deg, rgba(6,182,212,0.18) 0%, rgba(13,16,23,0.96) 58%, #090B10 100%)",
        textCls: "text-cyan-300"
      };
    }
    if (c.includes("TRANSFER") || c.includes("KULİS")) {
      return {
        label: cat || "TRANSFER",
        icon: "🔁",
        accent: "#A855F7",
        pillCls: "bg-purple-500/20 text-purple-300 border border-purple-400/50",
        borderCls: "border-purple-500/35 hover:border-purple-400/75",
        glow: "linear-gradient(135deg, rgba(168,85,247,0.18) 0%, rgba(13,16,23,0.96) 58%, #090B10 100%)",
        textCls: "text-purple-300"
      };
    }
    if (c.includes("ANALİZ") || c.includes("YARIŞ")) {
      return {
        label: cat || "ANALİZ",
        icon: "📊",
        accent: "#F59E0B",
        pillCls: "bg-amber-400/20 text-amber-300 border border-amber-400/50",
        borderCls: "border-amber-400/35 hover:border-amber-400/75",
        glow: "linear-gradient(135deg, rgba(245,158,11,0.18) 0%, rgba(13,16,23,0.96) 58%, #090B10 100%)",
        textCls: "text-amber-300"
      };
    }
    return {
      label: cat || "PADOK",
      icon: "🏁",
      accent: "#10B981",
      pillCls: "bg-emerald-500/20 text-emerald-300 border border-emerald-400/45",
      borderCls: "border-emerald-500/30 hover:border-emerald-400/70",
      glow: "linear-gradient(135deg, rgba(16,185,129,0.15) 0%, rgba(13,16,23,0.96) 58%, #090B10 100%)",
      textCls: "text-emerald-300"
    };
  }

  function renderTicker(data) {
    lastData = data;
    const bar = document.getElementById("breakingTicker");
    const track = document.getElementById("tickerTrack");
    if (!bar || !track) return;
    const items = (data && data.news) ? data.news.filter(n => n.breaking) : [];
    if (!items.length) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    const html = items.map(n => `
      <button onclick="window.F1TRNews.openArticle('${n.id}')" class="inline-flex items-center gap-2 mx-6 text-xs text-slate-100 hover:text-amber-300 transition">
        <span class="px-1.5 py-0.5 rounded bg-[#E10600] text-white font-racing text-[9px] font-bold uppercase tracking-wider">${n.category || "SON DAKİKA"}</span>
        <span class="font-semibold">${n.title}</span>
      </button>
    `).join('<span class="text-red-500/50">•</span>');
    track.innerHTML = html + html;
  }

  function formatBodyHtml(body) {
    if (!body) return "";
    return body.split(/\n\n+/).map(p => {
      const trimmed = p.trim();
      if (!trimmed) return "";
      if (trimmed.length < 75 && !trimmed.endsWith(".") && !trimmed.startsWith('"')) {
        return `<h4 class="font-racing italic font-black text-base sm:text-lg text-white pt-2 border-l-4 border-[#E10600] pl-3">${trimmed}</h4>`;
      }
      return `<p class="text-sm sm:text-[15px] text-slate-200 leading-relaxed">${trimmed.replace(/\n/g, "<br>")}</p>`;
    }).join("");
  }

  function openArticle(id) {
    const data = lastData || (window.F1TRApp && window.F1TRApp.getStateData());
    const item = ((data && data.news) || []).find(n => n.id === id);
    if (!item) return;

    const st = getCatStyle(item.category);
    let modal = document.getElementById("f1trNewsModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "f1trNewsModal";
      modal.className = "fixed inset-0 z-[90] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6";
      modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
      document.body.appendChild(modal);
    }

    const pilotChips = (item.pilots || []).map(p => `
      <button onclick="document.getElementById('f1trNewsModal')?.remove(); window.F1TRApp.openPilotProfile('${p}')"
              class="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-[#E10600]/25 border border-white/10 hover:border-[#E10600]/60 font-mono text-[11px] font-bold text-slate-200 transition">
        ${p}
      </button>
    `).join("");

    modal.innerHTML = `
      <div class="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0B0E14] shadow-2xl relative">
        <div class="h-1.5 w-full" style="background:linear-gradient(90deg, ${st.accent}, #F59E0B, ${st.accent});"></div>
        <div class="p-5 sm:p-7 space-y-5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-1 rounded-lg font-racing text-[10px] font-black uppercase tracking-widest ${st.pillCls}">${st.icon} ${st.label}</span>
              <span class="font-mono text-[11px] text-slate-400">${item.date || ""}</span>
              ${item.author ? `<span class="font-mono text-[11px] text-cyan-400 font-semibold">${item.author}</span>` : ""}
            </div>
            <button onclick="document.getElementById('f1trNewsModal')?.remove()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-sm shrink-0">✕</button>
          </div>

          <h2 class="font-racing italic font-black text-2xl sm:text-3xl text-white leading-tight">${item.title}</h2>
          ${item.summary ? `<div class="p-3.5 rounded-xl bg-white/[0.04] border-l-4 text-sm italic text-slate-300" style="border-color:${st.accent};">${item.summary}</div>` : ""}
          ${item.image ? `<img src="${item.image}" alt="${item.title}" class="w-full max-h-72 object-cover rounded-xl border border-white/10">` : ""}

          <div class="space-y-3.5 pt-1">${formatBodyHtml(item.body)}</div>

          ${pilotChips ? `
            <div class="pt-4 border-t border-white/10 space-y-2">
              <div class="font-mono text-[10px] uppercase tracking-widest text-slate-400">İLGİLİ PİLOTLAR</div>
              <div class="flex flex-wrap gap-2">${pilotChips}</div>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  function renderView(container, data) {
    lastData = data;
    const allNews = (data && data.news) ? data.news.slice() : [];

    // Build category filter tabs
    const cats = ["ALL", ...Array.from(new Set(allNews.map(n => (n.category || "PADOK").toLocaleUpperCase("tr-TR"))))];
    const filtered = activeCategory === "ALL"
      ? allNews
      : allNews.filter(n => (n.category || "PADOK").toLocaleUpperCase("tr-TR") === activeCategory);

    const hero = filtered[0];
    const rest = filtered.slice(1);

    const heroHtml = hero ? (() => {
      const st = getCatStyle(hero.category);
      const pilots = (hero.pilots || []).map(p => `
        <button onclick="event.stopPropagation(); window.F1TRApp.openPilotProfile('${p}')" class="px-2 py-0.5 rounded bg-black/50 hover:bg-white/15 border border-white/15 font-mono text-[10px] font-bold text-slate-200 transition">${p}</button>
      `).join("");

      return `
        <article onclick="window.F1TRNews.openArticle('${hero.id}')"
                 class="cursor-pointer rounded-2xl border ${st.borderCls} overflow-hidden transition group relative shadow-2xl"
                 style="background:${st.glow};">
          <div class="h-1.5 w-full f1-racing-stripe"></div>
          <div class="p-5 sm:p-7 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-3 py-1 rounded-lg font-racing text-[10px] font-black uppercase tracking-[0.16em] ${st.pillCls}">${st.icon} ${st.label}</span>
                ${hero.breaking ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E10600]/20 border border-[#E10600]/50 font-mono text-[10px] font-bold text-red-300"><span class="w-1.5 h-1.5 rounded-full bg-[#E10600] animate-ping"></span>MANŞET</span>` : ""}
              </div>
              <div class="font-mono text-[11px] text-slate-400">${hero.date || ""} • <span class="text-cyan-400 font-semibold">${hero.author || "@the_paddock_post"}</span></div>
            </div>

            <h3 class="font-racing italic font-black text-2xl sm:text-4xl text-white group-hover:text-amber-300 transition leading-[1.12]">${hero.title}</h3>
            <p class="text-sm sm:text-base text-slate-300 leading-relaxed max-w-4xl">${hero.summary || ""}</p>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div class="flex flex-wrap items-center gap-1.5">${pilots}</div>
              <span class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E10600] group-hover:bg-red-500 text-white font-racing text-xs font-black uppercase tracking-wider shadow-lg transition">
                Haberi Oku <span>→</span>
              </span>
            </div>
          </div>
        </article>
      `;
    })() : `<div class="panel-obsidian rounded-2xl p-10 text-center text-slate-400">Bu kategoride henüz haber yok.</div>`;

    const gridHtml = rest.map(n => {
      const st = getCatStyle(n.category);
      const pilots = (n.pilots || []).slice(0, 3).map(p => `
        <button onclick="event.stopPropagation(); window.F1TRApp.openPilotProfile('${p}')" class="px-2 py-0.5 rounded bg-black/50 hover:bg-white/15 border border-white/10 font-mono text-[10px] text-slate-300 transition">${p}</button>
      `).join("");

      return `
        <article onclick="window.F1TRNews.openArticle('${n.id}')"
                 class="cursor-pointer rounded-2xl border ${st.borderCls} overflow-hidden flex flex-col justify-between transition group"
                 style="background:${st.glow};">
          <div>
            <div class="h-1 w-full" style="background:${st.accent};"></div>
            <div class="p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-md font-racing text-[9.5px] font-black uppercase tracking-wider ${st.pillCls}">${st.icon} ${st.label}</span>
                <span class="font-mono text-[10px] text-slate-400">${n.date || ""}</span>
              </div>
              <h4 class="font-racing italic font-black text-lg sm:text-xl text-white group-hover:text-amber-300 transition leading-snug">${n.title}</h4>
              <p class="text-xs sm:text-sm text-slate-300/90 leading-relaxed line-clamp-3">${n.summary || ""}</p>
            </div>
          </div>
          <div class="px-5 py-3 bg-black/35 border-t border-white/[0.06] flex items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1">${pilots}</div>
            <span class="font-racing text-[11px] font-bold uppercase ${st.textCls} group-hover:translate-x-0.5 transition shrink-0">Oku →</span>
          </div>
        </article>
      `;
    }).join("");

    container.innerHTML = `
      <div class="space-y-5">
        <!-- F1 Paddock Press Header -->
        <div class="panel-obsidian rounded-2xl p-5 border-l-4 border-l-[#E10600] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded bg-[#E10600] text-white font-racing text-[9.5px] font-black uppercase tracking-widest">F1TR PRESS</span>
              <span class="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">THE PADDOCK POST • RESMİ HABER MERKEZİ</span>
            </div>
            <h2 class="font-racing italic font-black text-2xl sm:text-3xl uppercase text-white mt-1">PADOK HABERLERİ & RÖPORTAJLAR</h2>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            ${cats.map(c => `
              <button onclick="window.F1TRNews.setCategory('${c}')"
                      class="px-3 py-1.5 rounded-xl font-racing text-[11px] font-bold uppercase tracking-wider transition ${activeCategory === c ? 'bg-[#E10600] text-white shadow' : 'bg-white/[0.06] text-slate-300 hover:bg-white/15'}">
                ${c === "ALL" ? "Tümü" : c}
              </button>
            `).join("")}
          </div>
        </div>

        ${heroHtml}

        ${rest.length ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">${gridHtml}</div>` : ""}
      </div>
    `;
  }

  return {
    renderTicker,
    renderView,
    openArticle,
    setCategory(c) {
      activeCategory = c;
      window.F1TRApp.refreshView();
    }
  };
})();
