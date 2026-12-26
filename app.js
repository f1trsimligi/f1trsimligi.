/* ==========================================================================
   F1TR Simülasyon Ligi v2.0 — Ana Uygulama Denetleyicisi
   Puan Durumu (WDC & WCC Araç Kartları) • Sezon Ekle • Yarış Ekle • H2H
   Mini Ligler • Şampiyonlar • Haberler • Canlı Pit Duvarı • HD PNG Export
   ========================================================================== */

window.F1TRApp = (function() {
  const DATA_STORAGE_KEY = "f1tr_official_data_v2";
  let stateData = null;
  let activeTab = "standings"; // standings | archive | h2h | minilig | news | live
  let standingsSeason = "ALL";
  let standingsMode = "drivers"; // drivers | teams
  let driverSearch = "";
  let archiveSeason = "Dördüncü Sezon";
  let weeklySeason = "Dördüncü Sezon";
  let weeklyMode = "race"; // race | quali
  let profilePilot = "@believeincl1";
  let profileSeason = "ALL";
  let h2hP1 = "@xyreus1";
  let h2hP2 = "@believeincl1";
  let h2hSeason = "ALL";
  let adminSubTab = "season"; // season | race | news | backup
  let tempSeasonRoster = []; // [{pilot, team}]

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function initData() {
    try {
      const saved = localStorage.getItem(DATA_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.races && parsed.rosters) {
          stateData = parsed;
          return;
        }
      }
    } catch (e) {}
    stateData = clone(window.F1TR_INITIAL_DATA || {});
    if (!stateData.news) stateData.news = [];
    if (!stateData.nicknames) stateData.nicknames = {};
    if (!stateData.meta) stateData.meta = {};
  }

  function saveData() {
    try { localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(stateData)); } catch (e) {}
    if (stateData.meta && stateData.meta.firebaseUrl) {
      const base = stateData.meta.firebaseUrl.replace(/\/+$/, "");
      fetch(`${base}/archive.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stateData)
      }).catch(() => {});
    }
  }

  let adminUnlocked = sessionStorage.getItem("f1tr_admin_unlocked") === "1";

  async function pushToFirebase(showToastMsg) {
    const fb = (stateData.meta && stateData.meta.firebaseUrl) || "https://f1-tr-simligi-default-rtdb.europe-west1.firebasedatabase.app";
    if (!fb) return false;
    try {
      const res = await fetch(fb.replace(/\/+$/, "") + "/archive.json", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stateData)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      if (showToastMsg) toast(showToastMsg);
      return true;
    } catch (e) {
      if (showToastMsg) toast("Firebase yazma hatası: " + e.message);
      return false;
    }
  }

  async function tryRemoteLoad() {
    const fb = (stateData.meta && stateData.meta.firebaseUrl) || "https://f1-tr-simligi-default-rtdb.europe-west1.firebasedatabase.app";
    if (!stateData.meta) stateData.meta = {};
    stateData.meta.firebaseUrl = fb;
    window.F1TRLive.startFirebasePolling(fb);

    try {
      const res = await fetch(fb.replace(/\/+$/, "") + "/archive.json?t=" + Date.now());
      if (res.ok) {
        const remote = await res.json();
        if (remote && remote.races && remote.rosters) {
          stateData = remote;
          if (!stateData.meta) stateData.meta = {};
          stateData.meta.firebaseUrl = fb;
          localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(stateData));
          renderAll();
          return;
        }
      }
    } catch (e) {}

    if (location.protocol.startsWith("http") && !localStorage.getItem(DATA_STORAGE_KEY)) {
      try {
        const res = await fetch("data.json?v=" + Date.now());
        if (res.ok) {
          const json = await res.json();
          if (json && json.races) {
            stateData = json;
            renderAll();
          }
        }
      } catch (e) {}
    }
  }

  function toast(msg) {
    const box = document.getElementById("f1trToast");
    if (!box) return;
    box.textContent = msg;
    box.classList.remove("opacity-0", "translate-y-3", "pointer-events-none");
    clearTimeout(window.__f1trToastTimer);
    window.__f1trToastTimer = setTimeout(() => {
      box.classList.add("opacity-0", "translate-y-3", "pointer-events-none");
    }, 3200);
  }

  function updateCountdown() {
    const el = document.getElementById("allStarCountdown");
    if (!el) return;
    const targetStr = (stateData.meta && stateData.meta.nextSeasonDate) || "2027-01-19T21:00:00+03:00";
    const diff = new Date(targetStr).getTime() - Date.now();
    if (diff <= 0) {
      el.innerHTML = `<span class="text-emerald-300 font-racing font-bold tracking-widest text-xs uppercase">5. SEZON ALL-STAR BAŞLADI!</span>`;
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const pad = n => String(n).padStart(2, "0");
    el.innerHTML = `
      <div class="flex items-center gap-1.5 font-mono">
        <span class="px-2 py-1 rounded-lg bg-black/50 border border-white/10 text-white text-xs font-bold">${d}<span class="text-[9px] text-slate-400 ml-0.5">G</span></span>
        <span class="text-slate-600">:</span>
        <span class="px-2 py-1 rounded-lg bg-black/50 border border-white/10 text-white text-xs font-bold">${pad(h)}<span class="text-[9px] text-slate-400 ml-0.5">S</span></span>
        <span class="text-slate-600">:</span>
        <span class="px-2 py-1 rounded-lg bg-black/50 border border-white/10 text-white text-xs font-bold">${pad(m)}<span class="text-[9px] text-slate-400 ml-0.5">D</span></span>
        <span class="text-slate-600 hidden sm:inline">:</span>
        <span class="px-2 py-1 rounded-lg bg-black/50 border border-white/10 text-red-400 text-xs font-bold hidden sm:inline">${pad(s)}</span>
      </div>
    `;
  }

  function renderNav() {
    document.querySelectorAll("[data-tab-btn]").forEach(btn => {
      const t = btn.getAttribute("data-tab-btn");
      const active = t === activeTab;
      const isMobileSub = btn.classList.contains("flex-1");
      btn.className = (isMobileSub ? "flex-1 text-center py-1.5 px-2 rounded-lg " : "px-3.5 py-2 rounded-xl ") + (active
        ? "bg-red-600 text-white font-racing text-[11px] sm:text-xs font-bold uppercase tracking-wider shadow transition whitespace-nowrap"
        : "text-slate-300 hover:text-white hover:bg-white/[0.06] font-racing text-[11px] sm:text-xs font-bold uppercase tracking-wider transition whitespace-nowrap");
    });
    document.querySelectorAll("[data-mnav-btn]").forEach(btn => {
      const t = btn.getAttribute("data-mnav-btn");
      btn.classList.toggle("active", t === activeTab);
    });
  }

  function renderStandings(container) {
    const seasons = window.F1TREngine.getSeasonsList(stateData);
    const st = window.F1TREngine.computeStandings(stateData, standingsSeason);
    const isAllTime = standingsSeason === "ALL";
    const titleLabel = isAllTime ? "TÜM ZAMANLAR KARİYER TABLOSU" : `${standingsSeason.toUpperCase()} — SÜRÜCÜLER SIRALAMASI`;
    const wccTitleLabel = isAllTime ? "TÜM ZAMANLAR TAKIMLAR SIRALAMASI" : `${standingsSeason.toUpperCase()} — TAKIMLAR ŞAMPİYONASI`;

    const seasonPills = [
      { key: "ALL", label: "Tüm Zamanlar" },
      ...seasons.map(s => ({ key: s, label: s }))
    ].map(item => `
      <button onclick="window.F1TRApp.setStandingsSeason('${item.key}')"
              class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition whitespace-nowrap ${standingsSeason === item.key ? 'bg-white text-slate-950 shadow' : 'bg-white/[0.05] text-slate-400 hover:text-white hover:bg-white/10'}">
        ${item.label}
      </button>
    `).join("");

    let bodyHtml = "";

    if (standingsMode === "drivers") {
      // Modernized, sleek obsidian table (overhauling screenshot #2)
      const query = driverSearch.trim().toLowerCase();
      const filteredDrivers = st.drivers.filter(d => {
        if (!query) return true;
        return d.pilot.toLowerCase().includes(query) ||
               (d.nickname && d.nickname.toLowerCase().includes(query)) ||
               d.teams.some(t => t.toLowerCase().includes(query));
      });

      const rowsHtml = filteredDrivers.map((d) => {
        const realRank = st.drivers.indexOf(d) + 1;
        const primaryTeam = isAllTime ? (d.teams[d.teams.length - 1] || d.currentTeam) : d.currentTeam;
        const tm = window.getTeamMeta(primaryTeam);
        const rankCls = realRank === 1 ? "rank-1" : realRank === 2 ? "rank-2" : realRank === 3 ? "rank-3" : "";
        const rankTextCls = realRank === 1 ? "text-amber-300" : realRank === 2 ? "text-slate-200" : realRank === 3 ? "text-orange-300" : "text-slate-500";
        const stars = d.titleCount > 0 ? `<span class="champ-pill" title="${d.titles.map(t => t.season).join(', ')}">🏆 ${"★".repeat(d.titleCount)}</span>` : "";

        const teamChips = d.teams.map(tName => window.renderTeamChip(tName)).join("");

        const cutoffHtml = (isAllTime && !query && realRank === 20 && st.drivers.length > 20) ? `
          <tr class="allstar-cutoff">
            <td colspan="9">
              <div class="flex items-center gap-3 px-4 py-2 bg-red-600/10 border-y border-dashed border-red-500/40">
                <span class="font-racing text-[10px] font-bold uppercase tracking-[0.2em] text-red-400">▲ 5. SEZON ALL-STAR İLK 20 BARAJI ▲</span>
                <div class="h-[1px] flex-1 bg-red-500/25"></div>
                <span class="font-mono text-[10px] text-slate-400">YEDEK SIRASI ▼</span>
              </div>
            </td>
          </tr>
        ` : "";

        return `
          <tr class="career-row ${rankCls}" onclick="window.F1TRApp.openPilotProfile('${d.pilot}')">
            <td class="py-3.5 pl-4 pr-2 w-12 text-center font-racing font-bold text-sm tnum ${rankTextCls}">
              ${String(realRank).padStart(2, "0")}
            </td>
            <td class="py-3.5 px-3">
              <div class="flex items-center gap-3">
                <span class="w-1 h-7 rounded-full shrink-0" style="background:${tm.color};box-shadow:0 0 10px ${tm.color}66;"></span>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-bold text-[14px] text-white tracking-tight">${d.pilot}</span>
                    ${d.nickname ? `<span class="text-[10px] font-racing font-bold uppercase tracking-[0.14em] text-slate-400 bg-white/[0.04] px-1.5 py-0.5 rounded">${d.nickname}</span>` : ""}
                    ${stars}
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5 mt-1.5">${teamChips}</div>
                </div>
              </div>
            </td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs text-slate-400 tnum hidden sm:table-cell">${d.races}</td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs font-bold tnum ${d.wins > 0 ? 'text-amber-300' : 'text-slate-600'}">${d.wins}</td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs font-semibold tnum ${d.podiums > 0 ? 'text-slate-200' : 'text-slate-600'}">${d.podiums}</td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs tnum hidden md:table-cell ${d.poles > 0 ? 'text-slate-200' : 'text-slate-600'}">${d.poles}</td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs tnum hidden md:table-cell ${d.fl > 0 ? 'text-purple-300' : 'text-slate-600'}">${d.fl}</td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs text-slate-400 tnum hidden lg:table-cell">${d.races ? d.avgFinish.toFixed(1) : "—"}</td>
            <td class="py-3.5 pl-2 pr-4 text-right">
              <span class="pts-badge">${d.points}</span>
            </td>
          </tr>
          ${cutoffHtml}
        `;
      }).join("");

      bodyHtml = `
        <div id="standingsExportArea" class="career-table-wrap">
          <div class="px-5 py-4 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white/[0.015]">
            <div class="flex items-center gap-3">
              <span class="w-1.5 h-7 rounded-full bg-red-600"></span>
              <div>
                <h2 class="font-racing text-lg sm:text-xl font-bold italic uppercase tracking-wide text-white">${titleLabel}</h2>
                <p class="text-[11px] text-slate-400">Detaylı kariyer kartı için herhangi bir pilot satırına tıkla</p>
              </div>
            </div>
            <div class="flex items-center gap-2.5">
              <input type="text" value="${driverSearch}" placeholder="Pilot veya takım ara..."
                     oninput="window.F1TRApp.setDriverSearch(this.value)"
                     class="f1-input !w-44 sm:!w-52 !py-1.5 !text-xs">
              <span class="px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 font-mono text-xs font-bold text-slate-300 whitespace-nowrap">${st.raceCount} Yarış</span>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full border-collapse career-table">
              <thead>
                <tr>
                  <th class="text-center w-12">#</th>
                  <th class="text-left">Pilot & Takımlar</th>
                  <th class="text-center hidden sm:table-cell">Yarış</th>
                  <th class="text-center">Gal</th>
                  <th class="text-center">Pod</th>
                  <th class="text-center hidden md:table-cell">Pole</th>
                  <th class="text-center hidden md:table-cell">EHT</th>
                  <th class="text-center hidden lg:table-cell">Ort. Sıra</th>
                  <th class="text-right pr-5">Puan</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml || `<tr><td colspan="9" class="py-10 text-center text-sm text-slate-500">Bu sezonda henüz yarış veya pilot kaydı yok. Yönetim panelinden yarış ekleyebilirsin.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      // WCC Constructors Horizontal Car-Showcase Cards (PRESERVING screenshot #1 car designs with refined palette!)
      const maxPts = st.teams.length ? Math.max(st.teams[0].points, 1) : 1;
      const cardsHtml = st.teams.map((t, idx) => {
        const rank = idx + 1;
        const tm = window.getTeamMeta(t.team);
        const gap = rank === 1 ? "LİDER" : `-${maxPts - t.points}p`;
        const pct = Math.max(4, Math.round((t.points / maxPts) * 100));
        const fallbackUri = window.getFallbackCarDataUri(t.team);
        const carSrc = tm.carUrl || fallbackUri;
        const wccBadge = (isAllTime && t.wccTitles > 0)
          ? `<span class="champ-pill">🏆 ${t.wccTitles}×</span>`
          : "";
        const rankBoxCls = rank === 1
          ? "bg-amber-400/20 border-amber-400/50 text-amber-300"
          : rank === 2
            ? "bg-slate-200/10 border-slate-300/35 text-slate-200"
            : rank === 3
              ? "bg-orange-400/15 border-orange-400/40 text-orange-300"
              : "bg-black/40 border-white/10 text-slate-400";

        return `
          <div class="wcc-car-card p-4 sm:p-5"
               style="--team-color:${tm.color};--team-color-light:${tm.colorLight};--team-tint-start:${tm.tintStart};--team-car-aura:${tm.carAura};--team-glow:${tm.glow};--team-border-hover:${tm.borderHover};">
            <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-4">
              <!-- Left: Rank + Team Badge + Name + Drivers + Progress -->
              <div class="lg:col-span-6 flex items-start gap-3.5 min-w-0">
                <div class="w-10 h-10 rounded-xl border flex items-center justify-center font-racing font-bold text-sm shrink-0 mt-0.5 ${rankBoxCls}">
                  ${String(rank).padStart(2, "0")}
                </div>
                ${window.renderTeamBadgeSvg(t.team, 40)}
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="font-racing text-lg sm:text-xl font-bold italic uppercase tracking-wide text-white leading-none">${tm.displayName}</h3>
                    ${wccBadge}
                    <span class="px-2 py-0.5 rounded bg-black/45 border border-white/10 font-mono text-[10px] font-bold" style="color:${tm.colorLight}">${tm.code}</span>
                  </div>
                  <div class="flex flex-wrap gap-1.5 mt-2.5">
                    ${t.drivers.map(p => `
                      <button onclick="window.F1TRApp.openPilotProfile('${p}')"
                              class="px-2 py-0.5 rounded-md bg-black/45 hover:bg-white/15 border border-white/[0.08] text-[10.5px] font-mono text-slate-200 transition">
                        ${p}
                      </button>
                    `).join("")}
                  </div>
                  <div class="wcc-progress-track mt-3 max-w-md">
                    <div class="wcc-progress-fill" style="width:${pct}%"></div>
                  </div>
                </div>
              </div>

              <!-- Middle: Preserved Side-Profile F1 Car Showcase -->
              <div class="lg:col-span-4 flex items-center justify-center py-1">
                <img src="${carSrc}"
                     alt="${tm.displayName} F1 Car"
                     onerror="this.onerror=null;this.src='${fallbackUri}';"
                     class="wcc-car-img w-full max-w-[270px] h-auto object-contain select-none">
              </div>

              <!-- Right: Wins, Podiums, Gap & Total Points -->
              <div class="lg:col-span-2 flex lg:flex-col items-center lg:items-end justify-between lg:justify-center gap-2 border-t lg:border-t-0 border-white/[0.07] pt-3 lg:pt-0">
                <div class="flex items-center gap-2.5 text-[11px] font-mono">
                  <span class="text-amber-300 font-bold" title="Galibiyet">🏆 ${t.wins}G</span>
                  <span class="text-cyan-300 font-bold" title="Podyum">◆ ${t.podiums}P</span>
                  <span class="${rank === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}">${gap}</span>
                </div>
                <div class="flex items-baseline gap-1.5">
                  <span class="font-racing text-3xl sm:text-4xl font-black italic text-white leading-none tnum">${t.points}</span>
                  <span class="font-racing text-xs font-bold uppercase tracking-widest text-slate-400">PTS</span>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join("");

      bodyHtml = `
        <div id="standingsExportArea" class="space-y-3.5">
          <div class="flex items-center justify-between px-1">
            <div class="flex items-center gap-3">
              <span class="w-1.5 h-7 rounded-full bg-red-600"></span>
              <div>
                <h2 class="font-racing text-lg sm:text-xl font-bold italic uppercase tracking-wide text-white">${wccTitleLabel}</h2>
                <p class="text-[11px] text-slate-400">Resmi 2025 araç silüetleri & rafine takım temaları</p>
              </div>
            </div>
            <span class="px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 font-mono text-xs font-bold text-slate-300">${st.raceCount} Yarış</span>
          </div>
          ${cardsHtml || `<div class="panel-obsidian rounded-2xl p-10 text-center text-sm text-slate-500">Bu sezonda henüz takım puanı oluşmadı.</div>`}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Season 5 All-Star Countdown Banner -->
        <div class="panel-obsidian rounded-2xl p-4 sm:p-5 border border-red-500/25 relative overflow-hidden">
          <div class="absolute inset-0 pointer-events-none" style="background:radial-gradient(ellipse at right, rgba(225,6,0,0.14), transparent 55%);"></div>
          <div class="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 rounded bg-red-600 text-white font-racing text-[10px] font-bold uppercase tracking-[0.18em]">19 OCAK • ALL-STAR</span>
                <span class="px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/35 text-amber-300 font-racing text-[10px] font-bold uppercase tracking-wider">⚡ İLK EŞLEŞME: @xyreus1 & @yago4kaya (RAIN)</span>
              </div>
              <h2 class="font-racing text-base sm:text-lg font-bold uppercase tracking-wide text-white">${(stateData.meta && stateData.meta.nextSeasonTitle) || "5. Sezon — All-Star"}</h2>
              <p class="text-xs text-slate-400 max-w-2xl">${(stateData.meta && stateData.meta.nextSeasonNote) || ""}</p>
            </div>
            <div class="flex flex-wrap items-center gap-3 shrink-0">
              <div id="allStarCountdown"></div>
              <button onclick="window.F1TRApp.openAdmin('season')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-racing font-bold uppercase tracking-wider text-white transition">+ Sezon Ekle</button>
            </div>
          </div>
        </div>

        <!-- Controls Row: Season Pills + Drivers/Teams Switch + HD PNG Export -->
        <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
            ${seasonPills}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <div class="inline-flex p-1 rounded-xl bg-black/50 border border-white/10">
              <button onclick="window.F1TRApp.setStandingsMode('drivers')"
                      class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition ${standingsMode === 'drivers' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'}">
                Sürücüler
              </button>
              <button onclick="window.F1TRApp.setStandingsMode('teams')"
                      class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition ${standingsMode === 'teams' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'}">
                Takımlar (Araçlar)
              </button>
            </div>
            <button onclick="window.F1TRApp.exportStandingsPng()"
                    class="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-xs font-racing font-bold uppercase tracking-wider text-slate-200 transition" title="html-to-image HD PNG İndir">
              📸 HD PNG
            </button>
          </div>
        </div>

        ${bodyHtml}
      </div>
    `;
    updateCountdown();
  }

  function renderArchive(container) {
    const seasons = window.F1TREngine.getSeasonsList(stateData);
    if (!seasons.includes(archiveSeason) && seasons.length) archiveSeason = seasons[0];
    const races = (stateData.races || []).filter(r => r.season === archiveSeason && r.scoring !== "none");

    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-1.5">
            ${seasons.map(s => `
              <button onclick="window.F1TRApp.setArchiveSeason('${s}')"
                      class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition ${archiveSeason === s ? 'bg-white text-slate-950' : 'bg-white/5 text-slate-400 hover:text-white'}">
                ${s}
              </button>
            `).join("")}
          </div>
          <button onclick="window.F1TRApp.openAdmin('race')" class="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-racing font-bold uppercase tracking-wider text-white">+ Yarış Sonucu Ekle</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${races.length ? races.map(r => {
            const p1 = r.results[0];
            const p2 = r.results[1];
            const p3 = r.results[2];
            return `
              <div onclick="window.F1TRApp.openRaceModal('${r.id}')"
                   class="panel-obsidian rounded-2xl p-5 cursor-pointer hover:border-white/25 transition group">
                <div class="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/[0.06]">
                  <div>
                    <div class="text-[10px] font-racing uppercase tracking-[0.18em] text-slate-500">${r.season} • ${r.scoring === 'sprint' ? 'SPRINT' : 'GRAND PRIX'}</div>
                    <h3 class="font-racing text-lg font-bold text-white group-hover:text-red-300 transition">${r.raceName}</h3>
                  </div>
                  <span class="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] font-racing font-bold text-slate-300">Detay →</span>
                </div>
                <div class="space-y-1.5 text-xs">
                  ${[p1, p2, p3].map((p, i) => {
                    if (!p) return "";
                    const tm = window.getTeamMeta(window.F1TREngine.getPilotTeam(stateData, r.season, p.pilot, p.team));
                    const medals = ["🥇", "🥈", "🥉"];
                    return `
                      <div class="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-black/30">
                        <div class="flex items-center gap-2">
                          <span>${medals[i]}</span>
                          <span class="w-1 h-4 rounded-full" style="background:${tm.color}"></span>
                          <span class="font-bold text-slate-100">${p.pilot}</span>
                        </div>
                        <span class="text-[10px] font-racing uppercase text-slate-400">${tm.shortName}</span>
                      </div>
                    `;
                  }).join("")}
                </div>
                <div class="flex flex-wrap items-center gap-3 pt-3 mt-3 border-t border-white/[0.06] text-[11px] text-slate-400 font-mono">
                  <span>POLE: <b class="text-slate-200">${r.pole || "—"}</b></span>
                  <span>EHT: <b class="text-purple-300">${r.fastestLap || "—"}</b></span>
                </div>
              </div>
            `;
          }).join("") : `<div class="md:col-span-2 panel-obsidian rounded-2xl p-10 text-center text-sm text-slate-500">Bu sezona henüz yarış eklenmemiş. Sağ üstten ilk yarışı ekleyebilirsin.</div>`}
        </div>
      </div>
    `;
  }

  function renderH2H(container) {
    const allDrivers = window.F1TREngine.computeStandings(stateData, "ALL").drivers.map(d => d.pilot);
    const seasons = window.F1TREngine.getSeasonsList(stateData);
    if (!allDrivers.includes(h2hP1) && allDrivers[0]) h2hP1 = allDrivers[0];
    if (!allDrivers.includes(h2hP2) && allDrivers[1]) h2hP2 = allDrivers[1];

    const h = window.F1TREngine.computeH2H(stateData, h2hP1, h2hP2, h2hSeason);
    const metrics = [
      { label: "TOPLAM PUAN", v1: h.d1.points, v2: h.d2.points },
      { label: "GALİBİYET", v1: h.d1.wins, v2: h.d2.wins },
      { label: "PODYUM", v1: h.d1.podiums, v2: h.d2.podiums },
      { label: "POLE POZİSYONU", v1: h.d1.poles, v2: h.d2.poles },
      { label: "EN HIZLI TUR", v1: h.d1.fl, v2: h.d2.fl },
      { label: "ORTAK YARIŞ H2H", v1: h.raceH2H1, v2: h.raceH2H2 },
      { label: "ORTAK SIRALAMA H2H", v1: h.qualiH2H1, v2: h.qualiH2H2 }
    ];

    const barsHtml = metrics.map(m => {
      const total = Math.max(m.v1 + m.v2, 1);
      const pct1 = Math.round((m.v1 / total) * 100);
      const pct2 = 100 - pct1;
      const win1 = m.v1 > m.v2;
      const win2 = m.v2 > m.v1;
      return `
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs font-mono">
            <span class="font-bold text-base ${win1 ? 'text-white' : 'text-slate-400'}">${m.v1}</span>
            <span class="font-racing text-[11px] uppercase tracking-[0.18em] text-slate-400 font-bold">${m.label}</span>
            <span class="font-bold text-base ${win2 ? 'text-white' : 'text-slate-400'}">${m.v2}</span>
          </div>
          <div class="h-2.5 rounded-full bg-white/[0.06] overflow-hidden flex gap-0.5">
            <div style="width:${m.v1 === 0 && m.v2 === 0 ? 50 : pct1}%" class="${win1 ? 'bg-red-500' : 'bg-slate-600'} transition-all"></div>
            <div style="width:${m.v1 === 0 && m.v2 === 0 ? 50 : pct2}%" class="${win2 ? 'bg-cyan-400' : 'bg-slate-700'} transition-all"></div>
          </div>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <div class="space-y-5">
        <div class="panel-obsidian rounded-2xl p-5">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-red-400 mb-1">1. PİLOT</label>
              <select onchange="window.F1TRApp.setH2H(this.value, null, null)" class="f1-input">
                ${allDrivers.map(p => `<option value="${p}" ${p === h2hP1 ? 'selected' : ''}>${p}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">DÖNEM FİLTRESİ</label>
              <select onchange="window.F1TRApp.setH2H(null, null, this.value)" class="f1-input">
                <option value="ALL" ${h2hSeason === 'ALL' ? 'selected' : ''}>Tüm Zamanlar</option>
                ${seasons.map(s => `<option value="${s}" ${s === h2hSeason ? 'selected' : ''}>${s}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-cyan-400 mb-1">2. PİLOT</label>
              <select onchange="window.F1TRApp.setH2H(null, this.value, null)" class="f1-input">
                ${allDrivers.map(p => `<option value="${p}" ${p === h2hP2 ? 'selected' : ''}>${p}</option>`).join("")}
              </select>
            </div>
          </div>
        </div>

        <div class="panel-obsidian rounded-2xl p-6 space-y-6">
          <div class="flex items-center justify-between border-b border-white/[0.07] pb-4">
            <div>
              <div class="font-racing text-xl sm:text-2xl font-black italic text-white">${h2hP1}</div>
              <div class="text-xs text-slate-400">${h.d1.races} Yarış • Ort. P${h.d1.races ? h.d1.avgFinish.toFixed(1) : '—'}</div>
            </div>
            <div class="px-3 py-1 rounded-full bg-white/5 border border-white/10 font-racing text-xs font-bold text-slate-300">VS</div>
            <div class="text-right">
              <div class="font-racing text-xl sm:text-2xl font-black italic text-white">${h2hP2}</div>
              <div class="text-xs text-slate-400">${h.d2.races} Yarış • Ort. P${h.d2.races ? h.d2.avgFinish.toFixed(1) : '—'}</div>
            </div>
          </div>

          <div class="space-y-4">${barsHtml}</div>

          ${h.recentBattles.length ? `
            <div class="pt-4 border-t border-white/[0.07]">
              <div class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-slate-400 mb-3">SON ORTAK YARIŞLAR (${h.commonRaces} YARIŞ)</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                ${h.recentBattles.map(b => `
                  <div class="p-3 rounded-xl bg-black/35 border border-white/[0.06] text-xs">
                    <div class="text-[10px] text-slate-500 font-racing uppercase">${b.season}</div>
                    <div class="font-bold text-slate-200 mb-1.5">${b.raceName}</div>
                    <div class="flex items-center justify-between font-mono">
                      <span class="${b.p1Pos < b.p2Pos ? 'text-red-400 font-bold' : 'text-slate-500'}">P${b.p1Pos}</span>
                      <span class="text-slate-600">—</span>
                      <span class="${b.p2Pos < b.p1Pos ? 'text-cyan-400 font-bold' : 'text-slate-500'}">P${b.p2Pos}</span>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  function renderMiniLigAndChamps(container) {
    const champs = stateData.champions || [];
    const ml1 = stateData.tournaments && stateData.tournaments.miniLig1;
    const ml2 = stateData.tournaments && stateData.tournaments.miniLig2;

    const matchBox = (a, b, winner, pole) => `
      <div class="rounded-xl bg-black/40 border border-white/[0.08] overflow-hidden text-xs">
        <div class="flex items-center justify-between px-3 py-1.5 ${winner === 1 ? 'bg-emerald-500/15 text-white font-bold' : 'text-slate-400'}">
          <span class="truncate">${a}</span>
          ${winner === 1 ? '<span class="text-emerald-400 text-[10px]">✓</span>' : ''}
        </div>
        <div class="h-[1px] bg-white/[0.06]"></div>
        <div class="flex items-center justify-between px-3 py-1.5 ${winner === 2 ? 'bg-emerald-500/15 text-white font-bold' : 'text-slate-400'}">
          <span class="truncate">${b}</span>
          ${winner === 2 ? '<span class="text-emerald-400 text-[10px]">✓</span>' : ''}
        </div>
        ${pole ? `<div class="px-3 py-0.5 bg-white/[0.02] text-[9.5px] font-mono text-slate-500">Pole: ${pole}</div>` : ''}
      </div>
    `;

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Champions Museum -->
        <div class="space-y-3">
          <div class="flex items-center gap-3">
            <span class="w-1.5 h-6 rounded-full bg-amber-400"></span>
            <h2 class="font-racing text-lg font-bold italic uppercase tracking-wider text-white">ŞAMPİYONLAR MÜZESİ</h2>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${champs.map(c => {
              const tm = c.team ? window.getTeamMeta(c.team) : null;
              return `
                <div onclick="window.F1TRApp.openPilotProfile('${c.driver}')"
                     class="champion-gold-card rounded-2xl p-5 cursor-pointer hover:scale-[1.01] transition">
                  <div class="flex items-center justify-between mb-3">
                    <span class="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 font-racing text-[10px] font-bold uppercase tracking-widest">${c.season}</span>
                    <span class="text-lg">🏆</span>
                  </div>
                  <div class="font-racing text-2xl font-black italic text-white">${c.driver}</div>
                  ${tm ? `<div class="mt-2">${window.renderTeamChip(c.team)}</div>` : `<div class="mt-2 text-[11px] font-racing uppercase tracking-wider text-amber-200/70">Özel Turnuva Zaferi</div>`}
                  ${c.note ? `<p class="text-xs text-slate-300 mt-3 italic opacity-85">${c.note}</p>` : ""}
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <!-- Mini Lig 1 -->
        ${ml1 ? `
          <div class="panel-obsidian rounded-2xl p-5 space-y-4">
            <div>
              <h3 class="font-racing text-lg font-bold italic uppercase text-white">${ml1.title}</h3>
              <p class="text-xs text-slate-400">${ml1.subtitle}</p>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div class="space-y-2">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">SON 16</div>
                ${ml1.r16.map(m => matchBox(m.p1, m.p2, m.winner, m.pole)).join("")}
              </div>
              <div class="space-y-2">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">ÇEYREK FİNAL</div>
                ${ml1.qf.map(m => matchBox(m.p1, m.p2, m.winner, m.pole)).join("")}
              </div>
              <div class="space-y-2">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">YARI FİNAL</div>
                ${ml1.sf.map(m => matchBox(m.p1, m.p2, m.winner, m.pole)).join("")}
              </div>
              <div class="space-y-3">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">BÜYÜK FİNAL</div>
                ${matchBox(ml1.final.p1, ml1.final.p2, ml1.final.winner, ml1.final.pole)}
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 pt-2">3.'LÜK MAÇI</div>
                ${matchBox(ml1.third.p1, ml1.third.p2, ml1.third.winner, ml1.third.pole)}
              </div>
            </div>
          </div>
        ` : ""}

        <!-- Mini Lig 2 -->
        ${ml2 ? `
          <div class="panel-obsidian rounded-2xl p-5 space-y-4">
            <div>
              <h3 class="font-racing text-lg font-bold italic uppercase text-white">${ml2.title}</h3>
              <p class="text-xs text-slate-400">${ml2.subtitle}</p>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div class="space-y-2">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">ÇEYREK FİNAL (2v2)</div>
                ${ml2.qf.map(m => matchBox(`${m.t1.p1} & ${m.t1.p2}`, `${m.t2.p1} & ${m.t2.p2}`, m.winner, m.pole)).join("")}
              </div>
              <div class="space-y-2">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">YARI FİNAL (2v2)</div>
                ${ml2.sf.map(m => matchBox(`${m.t1.p1} & ${m.t1.p2}`, `${m.t2.p1} & ${m.t2.p2}`, m.winner, m.pole)).join("")}
              </div>
              <div class="space-y-2">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">TAKIM FİNALİ</div>
                ${matchBox(`${ml2.teamFinal.t1.p1} & ${ml2.teamFinal.t1.p2}`, `${ml2.teamFinal.t2.p1} & ${ml2.teamFinal.t2.p2}`, ml2.teamFinal.winner, ml2.teamFinal.pole)}
              </div>
              <div class="space-y-3">
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">1v1 BÜYÜK FİNAL</div>
                ${matchBox(ml2.grandFinal.p1, ml2.grandFinal.p2, ml2.grandFinal.winner, ml2.grandFinal.pole)}
                <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 pt-2">3.'LÜK MAÇI</div>
                ${matchBox(ml2.thirdMatch.p1, ml2.thirdMatch.p2, ml2.thirdMatch.winner, ml2.thirdMatch.pole)}
              </div>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }


  function shortGpCode(name) {
    if (!name) return "GP";
    const map = {
      "bahreyn": "BHR", "suudi": "SAU", "avustralya": "AUS", "japonya": "JPN",
      "çin": "CHN", "miami": "MIA", "imola": "IMO", "monaco": "MON",
      "kanada": "CAN", "ispanya": "ESP", "barcelona": "ESP", "avusturya": "AUT",
      "silverstone": "GBR", "macaristan": "HUN", "belçika": "BEL", "monza": "ITA",
      "azerbaycan": "AZE", "abd": "USA", "brezilya": "BRA", "katar": "QAT",
      "abu dhabi": "ABU"
    };
    const low = name.toLowerCase();
    for (const [k, v] of Object.entries(map)) {
      if (low.includes(k)) return low.includes("sprint") ? v + "·S" : v;
    }
    return name.replace(/\s*GP$/i, "").slice(0, 3).toUpperCase();
  }

  function renderWeekly(container) {
    const seasons = window.F1TREngine.getSeasonsList(stateData);
    if (!seasons.includes(weeklySeason) && seasons.length) weeklySeason = seasons[0];

    const races = (stateData.races || [])
      .filter(r => r.season === weeklySeason && r.scoring !== "none")
      .slice()
      .reverse();

    const st = window.F1TREngine.computeStandings(stateData, weeklySeason);

    const headerCols = races.map((r, idx) => `
      <th class="text-center px-1.5 sm:px-2 py-2.5 cursor-pointer hover:text-white transition" onclick="window.F1TRApp.openRaceModal('${r.id}')" title="${r.raceName}">
        <div class="text-[9px] text-slate-500 font-mono">H${idx + 1}</div>
        <div class="text-[11px] font-racing font-bold text-slate-200">${shortGpCode(r.raceName)}</div>
      </th>
    `).join("");

    const rowsHtml = st.drivers.map((d, idx) => {
      const rank = idx + 1;
      const tm = window.getTeamMeta(d.currentTeam);
      const cells = races.map(r => {
        if (weeklyMode === "quali") {
          const qIdx = (r.qualifying || []).findIndex(x => x.pilot === d.pilot);
          if (qIdx === -1) return `<td class="px-1 py-2 text-center font-mono text-[11px] text-slate-700">—</td>`;
          const pos = qIdx + 1;
          let cls = "bg-white/[0.03] text-slate-400";
          if (pos === 1) cls = "bg-purple-500/25 text-purple-200 border border-purple-400/50 font-black";
          else if (pos <= 3) cls = "bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 font-bold";
          else if (pos <= 10) cls = "bg-white/[0.06] text-slate-200 font-semibold";
          return `
            <td class="px-1 py-2 text-center">
              <div onclick="window.F1TRApp.openRaceModal('${r.id}')" class="cursor-pointer inline-flex items-center justify-center min-w-[36px] h-8 rounded-lg font-mono text-[11px] ${cls}">
                Q${pos}
              </div>
            </td>
          `;
        }

        const rIdx = (r.results || []).findIndex(x => x.pilot === d.pilot);
        if (rIdx === -1) return `<td class="px-1 py-2 text-center font-mono text-[11px] text-slate-700">—</td>`;
        const entry = r.results[rIdx];
        const pos = rIdx + 1;
        const isPole = r.pole === d.pilot;
        const isFl = r.fastestLap === d.pilot;

        let cellCls = "bg-white/[0.03] text-slate-400";
        let label = "P" + pos;
        if (entry.dnf) {
          cellCls = "bg-red-600/20 text-red-400 border border-red-500/30 font-bold";
          label = "DNF";
        } else if (pos === 1) {
          cellCls = "bg-amber-400/25 text-amber-300 border border-amber-400/50 font-black";
        } else if (pos === 2) {
          cellCls = "bg-slate-200/20 text-white border border-slate-300/40 font-bold";
        } else if (pos === 3) {
          cellCls = "bg-orange-400/20 text-orange-300 border border-orange-400/40 font-bold";
        } else if (pos <= 10) {
          cellCls = "bg-emerald-500/12 text-emerald-300 border border-emerald-500/20 font-semibold";
        }

        const dots = (isPole ? '<span title="Pole" class="text-[8px] text-amber-300">●</span>' : '') +
                     (isFl ? '<span title="En Hızlı Tur" class="text-[8px] text-purple-400">⚡</span>' : '');

        return `
          <td class="px-1 py-2 text-center">
            <div onclick="window.F1TRApp.openRaceModal('${r.id}')" class="cursor-pointer inline-flex flex-col items-center justify-center min-w-[38px] h-8 rounded-lg font-mono text-[11px] leading-none ${cellCls} hover:scale-105 transition">
              <span>${label}</span>
              ${dots ? `<span class="flex gap-0.5 mt-0.5">${dots}</span>` : ""}
            </div>
          </td>
        `;
      }).join("");

      return `
        <tr class="career-row" onclick="window.F1TRApp.openPilotProfile('${d.pilot}')">
          <td class="sticky-col-rank py-2.5 pl-2.5 pr-1 text-center font-racing font-bold text-xs text-slate-400 w-[34px]">${String(rank).padStart(2, "0")}</td>
          <td class="sticky-col-pilot py-2.5 px-2 whitespace-nowrap">
            <div class="flex items-center gap-1.5">
              ${window.renderTeamLogoImg(d.currentTeam, "h-3.5 w-auto max-w-[18px] object-contain shrink-0")}
              <span class="font-bold text-xs text-white max-w-[105px] sm:max-w-none truncate">${d.pilot}</span>
            </div>
          </td>
          ${cells}
          <td class="py-2.5 pl-2 pr-3 text-right font-racing font-bold text-sm text-white tnum">${d.points}</td>
        </tr>
      `;
    }).join("");

    container.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            ${seasons.map(s => `
              <button onclick="window.F1TRApp.setWeeklySeason('${s}')"
                      class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition whitespace-nowrap ${weeklySeason === s ? 'bg-white text-slate-950 shadow' : 'bg-white/5 text-slate-400 hover:text-white'}">
                ${s}
              </button>
            `).join("")}
          </div>
          <div class="inline-flex p-1 rounded-xl bg-black/50 border border-white/10 self-start">
            <button onclick="window.F1TRApp.setWeeklyMode('race')" class="px-3 py-1 rounded-lg text-[11px] font-racing font-bold uppercase ${weeklyMode === 'race' ? 'bg-red-600 text-white' : 'text-slate-400'}">Yarış</button>
            <button onclick="window.F1TRApp.setWeeklyMode('quali')" class="px-3 py-1 rounded-lg text-[11px] font-racing font-bold uppercase ${weeklyMode === 'quali' ? 'bg-purple-600 text-white' : 'text-slate-400'}">Sıralama</button>
          </div>
        </div>

        <div class="career-table-wrap">
          <div class="px-4 sm:px-5 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="w-1.5 h-6 rounded-full bg-red-600"></span>
              <div>
                <h2 class="font-racing text-sm sm:text-lg font-bold italic uppercase tracking-wide text-white">${weeklySeason.toUpperCase()} — HAFTA HAFTA</h2>
                <p class="text-[10px] text-slate-400 sm:hidden">Sağa kaydır — pilot isimleri solda sabit kalır</p>
              </div>
            </div>
            <span class="font-mono text-xs text-slate-400 shrink-0">${races.length} Hafta</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full border-collapse career-table">
              <thead>
                <tr>
                  <th class="sticky-col-rank text-center w-[34px]">#</th>
                  <th class="sticky-col-pilot text-left">Pilot</th>
                  ${headerCols}
                  <th class="text-right pr-3">Puan</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml || `<tr><td colspan="${races.length + 3}" class="py-10 text-center text-sm text-slate-500">Bu sezonda henüz yarış kaydı yok.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderProfile(container) {
    const allDrivers = window.F1TREngine.computeStandings(stateData, "ALL").drivers;
    if (!allDrivers.some(d => d.pilot === profilePilot) && allDrivers[0]) {
      profilePilot = allDrivers[0].pilot;
    }
    const seasonsList = window.F1TREngine.getSeasonsList(stateData);
    const prof = window.F1TREngine.getPilotProfile(stateData, profilePilot);
    const overall = prof.overall;
    if (!overall) {
      container.innerHTML = `<div class="panel-obsidian rounded-2xl p-10 text-center text-slate-400">Pilot bulunamadı.</div>`;
      return;
    }

    // Build season cards (Tüm Zamanlar + each main season the pilot raced in)
    const isAll = profileSeason === "ALL";
    const activeSeasonObj = isAll ? null : prof.seasons.find(x => x.season === profileSeason);
    if (!isAll && !activeSeasonObj) profileSeason = "ALL";

    const viewStats = (profileSeason === "ALL") ? overall : activeSeasonObj.stats;
    const viewTeam = (profileSeason === "ALL")
      ? (overall.teams[overall.teams.length - 1] || overall.currentTeam)
      : activeSeasonObj.stats.currentTeam;
    const tm = window.getTeamMeta(viewTeam);
    const fallbackCar = window.getFallbackCarDataUri(viewTeam);

    // Compute Saturday (Qualifying) & Sunday (Race) detailed metrics for selected scope
    let qStarts = 0, qPoles = 0, q3 = 0, q2 = 0, q1 = 0, qSum = 0, bestGrid = 99;
    let gridFinishDiffSum = 0, gridFinishCommon = 0;
    const scopedRaces = [];

    (stateData.races || []).forEach(r => {
      if (!window.F1TREngine.isMainSeason(r.season) || r.scoring === "none") return;
      if (profileSeason !== "ALL" && r.season !== profileSeason) return;

      const rIdx = (r.results || []).findIndex(x => x.pilot === profilePilot);
      const qIdx = (r.qualifying || []).findIndex(x => x.pilot === profilePilot);

      if (qIdx !== -1) {
        const gPos = qIdx + 1;
        qStarts++;
        qSum += gPos;
        if (gPos < bestGrid) bestGrid = gPos;
        if (gPos === 1) qPoles++;
        if (gPos <= 10) q3++;
        else if (gPos <= 15) q2++;
        else q1++;
      }

      if (rIdx !== -1) {
        const res = r.results[rIdx];
        const fPos = rIdx + 1;
        if (qIdx !== -1) {
          gridFinishDiffSum += ((qIdx + 1) - fPos);
          gridFinishCommon++;
        }
        scopedRaces.push({
          id: r.id, season: r.season, raceName: r.raceName,
          pos: fPos, dnf: !!res.dnf,
          grid: qIdx !== -1 ? qIdx + 1 : null,
          team: window.F1TREngine.getPilotTeam(stateData, r.season, profilePilot, res.team),
          pole: r.pole === profilePilot, fl: r.fastestLap === profilePilot
        });
      }
    });

    const rStarts = viewStats.races || 0;
    const ptsPerRace = rStarts ? (viewStats.points / rStarts).toFixed(1) : "0.0";
    const winPct = rStarts ? ((viewStats.wins / rStarts) * 100).toFixed(1) : "0.0";
    const podPct = rStarts ? ((viewStats.podiums / rStarts) * 100).toFixed(1) : "0.0";
    const flPct = rStarts ? ((viewStats.fl / rStarts) * 100).toFixed(1) : "0.0";
    const finishRate = rStarts ? (((rStarts - (viewStats.dnfs || 0)) / rStarts) * 100).toFixed(1) : "0.0";
    const avgGrid = qStarts ? (qSum / qStarts).toFixed(1) : "—";
    const polePct = qStarts ? ((qPoles / qStarts) * 100).toFixed(1) : "0.0";
    const q3Pct = qStarts ? ((q3 / qStarts) * 100).toFixed(1) : "0.0";
    const q2Pct = qStarts ? ((q2 / qStarts) * 100).toFixed(1) : "0.0";
    const q1Pct = qStarts ? ((q1 / qStarts) * 100).toFixed(1) : "0.0";
    const avgDiff = gridFinishCommon ? (gridFinishDiffSum / gridFinishCommon) : 0;
    const avgDiffStr = gridFinishCommon ? (avgDiff > 0 ? `+${avgDiff.toFixed(1)}` : avgDiff.toFixed(1)) : "—";
    const avgDiffCls = avgDiff > 0 ? "text-emerald-400" : avgDiff < 0 ? "text-red-400" : "text-slate-300";

    const seasonCardsHtml = `
      <button onclick="window.F1TRApp.setProfileSeason('ALL')"
              class="text-left min-w-[175px] p-3.5 rounded-xl border transition shrink-0 ${profileSeason === 'ALL' ? 'bg-emerald-500/15 border-emerald-400/60 shadow-lg' : 'bg-black/35 border-white/10 hover:border-white/25'}">
        <div class="flex items-center justify-between gap-2 mb-1">
          <span class="font-racing text-[10px] font-bold uppercase tracking-wider text-emerald-300">🌐 KARİYER ÖZETİ</span>
          <span class="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[9.5px] text-slate-300">${prof.seasons.length} Sezon</span>
        </div>
        <div class="font-racing text-base font-black italic text-white">TÜM ZAMANLAR</div>
        <div class="font-mono text-[11px] text-slate-400 mt-1">${overall.races} Yarış • <b class="text-emerald-300">${overall.points}p</b></div>
      </button>
      ${prof.seasons.map(item => {
        const isChamp = (stateData.champions || []).some(c => c.driver === profilePilot && c.season === item.season);
        const active = profileSeason === item.season;
        const stm = window.getTeamMeta(item.stats.currentTeam);
        return `
          <button onclick="window.F1TRApp.setProfileSeason('${item.season}')"
                  class="text-left min-w-[175px] p-3.5 rounded-xl border transition shrink-0 ${active ? 'bg-white/10 border-white/40 shadow-lg' : 'bg-black/35 border-white/10 hover:border-white/25'}"
                  style="${active ? `border-color:${stm.color};box-shadow:0 0 18px ${stm.color}28;` : ''}">
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="font-racing text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">${item.season}</span>
              ${isChamp ? `<span class="champ-pill !text-[9px] !px-1.5">🏆 ŞAMP</span>` : `<span class="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[9.5px] text-slate-300">P${item.rank}</span>`}
            </div>
            <div class="flex items-center gap-1.5 mt-1">
              ${window.renderTeamLogoImg(item.stats.currentTeam, "h-4 w-auto max-w-[20px] object-contain shrink-0")}
              <span class="font-racing text-sm font-bold italic text-white truncate">${item.stats.currentTeam}</span>
            </div>
            <div class="font-mono text-[11px] text-slate-400 mt-1.5">
              ${item.stats.races}Y • <b class="text-white">${item.stats.points}p</b>
              ${item.stats.wins ? ` • <span class="text-amber-300">${item.stats.wins}G</span>` : ""}
              ${item.stats.podiums ? ` • <span class="text-cyan-300">${item.stats.podiums}P</span>` : ""}
            </div>
          </button>
        `;
      }).join("")}
    `;

    const statCard = (label, val, sub, valCls = "text-white") => `
      <div class="p-3.5 sm:p-4 rounded-xl bg-black/40 border border-white/[0.08] flex flex-col justify-between">
        <div class="font-racing text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">${label}</div>
        <div class="font-racing italic font-black text-2xl sm:text-3xl ${valCls} mt-1.5 leading-none tnum">${val}</div>
        <div class="font-mono text-[10.5px] text-slate-500 mt-1.5">${sub}</div>
      </div>
    `;

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Top Selector + Action Buttons -->
        <div class="panel-obsidian rounded-2xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div class="flex-1 max-w-md">
              <div class="font-racing text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-1.5">👤 PİLOT SEÇ (ÖZEL KARİYER & SEZON PROFİLİ)</div>
              <select onchange="window.F1TRApp.setProfilePilot(this.value)" class="f1-input font-mono text-xs sm:text-sm">
                ${allDrivers.map((d, i) => `<option value="${d.pilot}" ${d.pilot === profilePilot ? 'selected' : ''}>#${i + 1} ${d.pilot}${d.nickname ? ' [' + d.nickname + ']' : ''} — ${d.points} PTS</option>`).join("")}
              </select>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button onclick="window.F1TRApp.compareWithPilot('${overall.pilot}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-racing font-bold uppercase tracking-wider text-white">⚔️ H2H Kıyasla</button>
              <button onclick="window.F1TRApp.exportProfilePng()" class="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-racing font-bold uppercase tracking-wider shadow">📸 Profili PNG İndir</button>
            </div>
          </div>

          <!-- Season Cards Strip -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <span class="font-racing text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300/90">PİLOTUN SEZONLARI • İNCELEMEK İSTEDİĞİN SEZONA TIKLA</span>
              <span class="font-mono text-[10.5px] text-slate-400">${prof.seasons.length} Sezonda Kayıtlı</span>
            </div>
            <div class="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
              ${seasonCardsHtml}
            </div>
          </div>
        </div>

        <!-- Main Exportable Profile Card (CLEAN OBSIDIAN - NO CHECKERED GRID!) -->
        <div id="profileExportArea" class="panel-obsidian rounded-2xl p-4 sm:p-6 space-y-5">
          <!-- Team Gradient Banner with Official F1 Car -->
          <div class="rounded-2xl p-4 sm:p-5 border relative overflow-hidden"
               style="border-color:${tm.color}55;background:linear-gradient(100deg, ${tm.tintStart} 0%, rgba(13,16,23,0.95) 55%, rgba(9,11,16,0.98) 100%);">
            <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 relative z-10">
              <div class="flex items-center gap-3.5 sm:gap-4 min-w-0">
                ${window.renderTeamBadgeSvg(viewTeam, 54)}
                <div class="min-w-0">
                  <div class="font-racing text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em]" style="color:${tm.colorLight};">
                    ${profileSeason === "ALL" ? "TÜM ZAMANLAR KARİYER PROFİLİ" : profileSeason.toUpperCase() + " PROFİLİ"}
                  </div>
                  <div class="flex flex-wrap items-center gap-2 mt-1">
                    <h2 class="font-racing italic font-black text-2xl sm:text-3xl text-white leading-none">${overall.pilot}</h2>
                    ${overall.nickname ? `<span class="font-mono text-xs font-bold text-slate-400">[${overall.nickname}]</span>` : ""}
                    ${overall.titleCount ? `<span class="champ-pill">🏆 ${"★".repeat(overall.titleCount)}</span>` : ""}
                  </div>
                  <div class="font-mono text-[11px] text-slate-300 mt-1.5">
                    ${rStarts} Yarış • ${qStarts} Sıralama • <span style="color:${tm.colorLight};" class="font-bold">${viewTeam}</span>
                  </div>
                </div>
              </div>
              <div class="flex items-center justify-center md:justify-end shrink-0">
                <img src="${tm.carUrl || fallbackCar}" alt="${viewTeam} Car"
                     onerror="this.onerror=null;this.src='${fallbackCar}';"
                     class="w-full max-w-[230px] sm:max-w-[260px] h-auto object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.85)]">
              </div>
            </div>
          </div>

          <!-- YARIŞ PERFORMANSI (PAZAR) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-red-400">🏁 YARIŞ PERFORMANSI (PAZAR)</span>
              <span class="font-mono text-[11px] text-slate-400">${rStarts} Start</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              ${statCard("TOPLAM PUAN", viewStats.points, `Yarış Başına ${ptsPerRace}p`, "text-white")}
              ${statCard("GALİBİYET (P1)", viewStats.wins, `%${winPct} Galibiyet Oranı`, "text-amber-300")}
              ${statCard("PODYUM (İLK 3)", viewStats.podiums, `%${podPct} Podyum Oranı`, "text-cyan-300")}
              ${statCard("EN HIZLI TUR (EHT)", viewStats.fl, `%${flPct} EHT Oranı`, "text-purple-300")}
              ${statCard("BİTİRME ORANI", `%${finishRate}`, `${viewStats.dnfs || 0} DNF / ${rStarts} Yarış`, "text-emerald-400")}
              ${statCard("ORT. / EN İYİ BİTİŞ", rStarts ? `P${viewStats.avgFinish.toFixed(1)}` : "—", viewStats.bestFinish < 99 ? `En İyi: P${viewStats.bestFinish}` : "—", "text-white")}
            </div>
          </div>

          <!-- SIRALAMA PERFORMANSI (CUMARTESİ) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-amber-300">⏱️ SIRALAMA PERFORMANSI (CUMARTESİ)</span>
              <span class="font-mono text-[11px] text-slate-400">${qStarts} Kayıtlı Sıralama</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              ${statCard("POLE POZİSYONU", qPoles, `%${polePct} Pole Oranı`, "text-amber-300")}
              ${statCard("Q3 (İLK 10)", q3, `%${q3Pct} Q3 Oranı`, "text-emerald-400")}
              ${statCard("Q2 (P11-P15)", q2, `%${q2Pct} Q2 Oranı`, "text-cyan-300")}
              ${statCard("Q1 (P16-P20)", q1, `%${q1Pct} Q1 Oranı`, "text-red-400")}
              ${statCard("ORT. / EN İYİ GRİD", avgGrid !== "—" ? `P${avgGrid}` : "—", bestGrid < 99 ? `En İyi: P${bestGrid}` : "—", "text-amber-200")}
              ${statCard("GRİD → BİTİŞ FARKI", avgDiffStr, `${gridFinishCommon} Ortak Kayıt Ort.`, avgDiffCls)}
            </div>
          </div>

          <!-- Son Yarışlar -->
          ${scopedRaces.length ? `
            <div class="pt-2 border-t border-white/[0.07] space-y-2">
              <div class="font-racing text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">YARIŞ GEÇMİŞİ (${scopedRaces.length})</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[240px] overflow-y-auto pr-1">
                ${scopedRaces.slice(0, 18).map(r => `
                  <div onclick="window.F1TRApp.openRaceModal('${r.id}')" class="cursor-pointer flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/35 hover:bg-white/[0.06] border border-white/[0.06] text-xs transition">
                    <div class="min-w-0">
                      <div class="font-bold text-slate-100 truncate">${r.raceName} ${r.pole ? '●' : ''} ${r.fl ? '⚡' : ''}</div>
                      <div class="text-[10px] text-slate-500">${r.season} • ${r.team}</div>
                    </div>
                    <div class="flex items-center gap-1.5 font-mono shrink-0">
                      ${r.grid ? `<span class="text-[10px] text-slate-500">G:${r.grid}</span>` : ""}
                      <span class="px-2 py-0.5 rounded font-bold ${r.dnf ? 'bg-red-600/25 text-red-300' : r.pos <= 3 ? 'bg-amber-400/20 text-amber-300' : 'bg-white/10 text-white'}">${r.dnf ? 'DNF' : 'P' + r.pos}</span>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  function renderCurrentTab() {
    renderNav();
    window.F1TRNews.renderTicker(stateData);
    const main = document.getElementById("mainContent");
    if (!main) return;
    if (activeTab === "standings") renderStandings(main);
    else if (activeTab === "weekly") renderWeekly(main);
    else if (activeTab === "profile") renderProfile(main);
    else if (activeTab === "archive") renderArchive(main);
    else if (activeTab === "h2h") renderH2H(main);
    else if (activeTab === "minilig") renderMiniLigAndChamps(main);
    else if (activeTab === "news") window.F1TRNews.renderView(main, stateData);
    else if (activeTab === "live") window.F1TRLive.renderView(main, stateData);
  }

  function renderAll() {
    renderCurrentTab();
  }

  // ==================== MODALS: PILOT PROFILE & RACE DETAIL ====================
  function openPilotProfile(pilot) {
    const prof = window.F1TREngine.getPilotProfile(stateData, pilot);
    if (!prof.overall) return;
    const o = prof.overall;
    const modal = document.getElementById("genericModal");
    const body = document.getElementById("genericModalBody");

    body.innerHTML = `
      <div class="space-y-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2 py-0.5 rounded bg-white/10 font-mono text-xs font-bold text-amber-300">ALL-TIME #${prof.allTimeRank}</span>
              ${o.titleCount ? `<span class="champ-pill">🏆 ${o.titleCount}× ŞAMPİYON</span>` : ""}
            </div>
            <h2 class="font-racing text-2xl sm:text-3xl font-black italic text-white mt-1.5">${o.pilot} ${o.nickname ? `<span class="text-slate-400 text-lg not-italic font-semibold">[${o.nickname}]</span>` : ""}</h2>
            <div class="flex flex-wrap gap-1.5 mt-2">
              ${o.teams.map(t => { const m = window.getTeamMeta(t); return `<span class="team-chip"><span class="team-chip-dot" style="background:${m.color}"></span>${m.shortName}</span>`; }).join("")}
            </div>
          </div>
          <button onclick="window.F1TRApp.closeModal()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-bold">✕</button>
        </div>

        <div class="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          ${[
            ["PUAN", o.points, "text-amber-300"],
            ["YARIŞ", o.races, "text-white"],
            ["GALİBİYET", o.wins, "text-amber-300"],
            ["PODYUM", o.podiums, "text-cyan-300"],
            ["POLE", o.poles, "text-white"],
            ["ORT. SIRA", o.races ? "P" + o.avgFinish.toFixed(1) : "—", "text-slate-200"]
          ].map(([k, v, c]) => `
            <div class="p-3 rounded-xl bg-black/40 border border-white/[0.07] text-center">
              <div class="text-[9.5px] font-racing uppercase tracking-widest text-slate-500">${k}</div>
              <div class="font-racing text-xl font-bold ${c} mt-0.5 tnum">${v}</div>
            </div>
          `).join("")}
        </div>

        <div class="space-y-2">
          <div class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-slate-400">SEZONLUK KARİYER DÖKÜMÜ</div>
          ${prof.seasons.map(item => {
            const tm = window.getTeamMeta(item.stats.currentTeam);
            return `
              <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/[0.06] text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="w-1 h-5 rounded-full" style="background:${tm.color}"></span>
                  <div>
                    <div class="font-bold text-white">${item.season}</div>
                    <div class="text-[11px] text-slate-400">${tm.displayName} • ${item.stats.races} Yarış</div>
                  </div>
                </div>
                <div class="flex items-center gap-4 font-mono">
                  <span class="text-slate-400">P${item.rank}</span>
                  <span class="text-amber-300 font-bold">${item.stats.wins}G / ${item.stats.podiums}P</span>
                  <span class="font-bold text-white text-sm">${item.stats.points} PTS</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>

        ${prof.linkedNews.length ? `
          <div class="space-y-2 pt-2 border-t border-white/10">
            <div class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-slate-400">İLGİLİ PADOK HABERLERİ</div>
            ${prof.linkedNews.map(n => `
              <button onclick="window.F1TRNews.openArticle('${n.id}')" class="w-full text-left p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] transition">
                <div class="text-[10px] font-racing text-red-400 font-bold uppercase">${n.category} • ${n.date}</div>
                <div class="text-xs font-bold text-white mt-0.5">${n.title}</div>
              </button>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function openRaceModal(raceId) {
    const r = (stateData.races || []).find(x => x.id === raceId);
    if (!r) return;
    const modal = document.getElementById("genericModal");
    const body = document.getElementById("genericModalBody");
    const cfg = window.F1TREngine.getSeasonConfig(stateData, r.season);
    const ptsArr = r.scoring === "sprint" ? cfg.sprintPoints : cfg.f1Points;

    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="text-[11px] font-racing uppercase tracking-[0.18em] text-red-400 font-bold">${r.season} • ${r.scoring === 'sprint' ? 'SPRINT' : 'GRAND PRIX'}</div>
            <h2 class="font-racing text-2xl font-black italic text-white">${r.raceName}</h2>
            <div class="flex flex-wrap gap-3 text-xs font-mono text-slate-400 mt-1">
              <span>POLE: <b class="text-white">${r.pole || "—"}</b></span>
              <span>EN HIZLI TUR: <b class="text-purple-300">${r.fastestLap || "—"}</b></span>
            </div>
          </div>
          <button onclick="window.F1TRApp.closeModal()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-bold">✕</button>
        </div>

        <div class="overflow-x-auto max-h-[62vh] overflow-y-auto rounded-xl border border-white/10">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-white/[0.04] sticky top-0">
              <tr class="font-racing uppercase tracking-wider text-slate-400 text-[10.5px]">
                <th class="py-2.5 px-3 text-center">Sıra</th>
                <th class="py-2.5 px-3 text-left">Pilot</th>
                <th class="py-2.5 px-3 text-left">Takım</th>
                <th class="py-2.5 px-3 text-center">Grid</th>
                <th class="py-2.5 px-3 text-center">Değişim</th>
                <th class="py-2.5 px-3 text-right">Puan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/[0.05]">
              ${(r.results || []).map((res, idx) => {
                const pos = idx + 1;
                const team = window.F1TREngine.getPilotTeam(stateData, r.season, res.pilot, res.team);
                const tm = window.getTeamMeta(team);
                const qIdx = (r.qualifying || []).findIndex(q => q.pilot === res.pilot);
                const grid = qIdx !== -1 ? qIdx + 1 : null;
                const delta = grid ? (grid - pos) : 0;
                const pts = (res.dnf && !cfg.dnfGetsPoints) ? 0 : (ptsArr[idx] || 0);
                const flExtra = (r.fastestLap === res.pilot && !res.dnf && pos <= (cfg.fastestLapTopN || 10) && r.scoring !== "sprint") ? (cfg.fastestLapBonus || 0) : 0;
                return `
                  <tr class="hover:bg-white/[0.03] ${res.dnf ? 'opacity-50' : ''}">
                    <td class="py-2 px-3 text-center font-mono font-bold ${pos <= 3 ? 'text-amber-300' : 'text-slate-400'}">${res.dnf ? 'DNF' : 'P' + pos}</td>
                    <td class="py-2 px-3 font-bold text-white">${res.pilot} ${r.fastestLap === res.pilot ? '<span class="text-purple-400 ml-1" title="En Hızlı Tur">⚡</span>' : ''}</td>
                    <td class="py-2 px-3">${window.renderTeamChip(team)}</td>
                    <td class="py-2 px-3 text-center font-mono text-slate-400">${grid ? 'P' + grid : '—'}</td>
                    <td class="py-2 px-3 text-center font-mono font-bold ${delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-red-400' : 'text-slate-600'}">${grid ? (delta > 0 ? '+' + delta : delta < 0 ? delta : '0') : '—'}</td>
                    <td class="py-2 px-3 text-right font-mono font-bold text-white">${pts + flExtra > 0 ? '+' + (pts + flExtra) : '0'}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  // ==================== ADMIN MODAL: SEZON EKLE / YARIŞ EKLE / HABER / YEDEK ====================
  function openAdmin(sub = "season") {
    adminSubTab = sub;
    if (!adminUnlocked) {
      const body = document.getElementById("genericModalBody");
      body.innerHTML = `
        <div class="space-y-4 py-2">
          <div class="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <div class="text-[10px] font-racing uppercase tracking-[0.2em] text-red-400 font-bold">YETKİLİ GİRİŞİ</div>
              <h2 class="font-racing text-xl font-bold text-white">F1TR Yönetici Paneli Kilidi</h2>
            </div>
            <button onclick="window.F1TRApp.closeModal()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-bold">✕</button>
          </div>
          <p class="text-xs text-slate-400">Yapacağın tüm değişiklikler (Sezon, Yarış, Haber, Canlı Tur) doğrudan <b>Firebase Realtime Database</b> üzerinden canlı siteye yansır. Devam etmek için yönetici şifresini gir.</p>
          <div class="flex gap-2">
            <input id="admPassInput" type="password" placeholder="Yönetici şifresi..." class="f1-input" onkeydown="if(event.key==='Enter') window.F1TRApp.unlockAdmin()">
            <button onclick="window.F1TRApp.unlockAdmin()" class="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-racing text-xs font-bold uppercase tracking-wider shrink-0">Giriş Yap</button>
          </div>
        </div>
      `;
      document.getElementById("genericModal").classList.remove("hidden");
      setTimeout(() => document.getElementById("admPassInput")?.focus(), 50);
      return;
    }
    if (sub === "season" && tempSeasonRoster.length === 0) {
      tempSeasonRoster = [
        { pilot: "@xyreus1", team: "Williams" },
        { pilot: "@yago4kaya", team: "Williams" }
      ];
    }
    renderAdminModal();
    document.getElementById("genericModal").classList.remove("hidden");
  }

  function renderAdminModal() {
    const body = document.getElementById("genericModalBody");
    const tabs = [
      ["season", "➕ Sezon Ekle"],
      ["race", "🏁 Yarış Ekle"],
      ["news", "📰 Haber Yayınla"],
      ["backup", "⚙️ Yedek & Firebase"]
    ];

    const tabsHtml = tabs.map(([k, lbl]) => `
      <button onclick="window.F1TRApp.switchAdminTab('${k}')"
              class="px-3 py-2 rounded-xl text-xs font-racing font-bold uppercase tracking-wider transition ${adminSubTab === k ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-400 hover:text-white'}">
        ${lbl}
      </button>
    `).join("");

    let panelHtml = "";
    const seasons = window.F1TREngine.getSeasonsList(stateData);

    if (adminSubTab === "season") {
      panelHtml = `
        <div class="space-y-4">
          <div class="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/30 flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs text-amber-200"><b>Hızlı Başlangıç:</b> 19 Ocak 5. Sezon All-Star şablonunu tek tıkla doldurup kadroyu düzenleyebilirsin.</div>
            <button onclick="window.F1TRApp.prefillAllStarSeason()" class="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-racing text-[11px] font-bold uppercase tracking-wider">⚡ 5. Sezon All-Star Şablonu</button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="sm:col-span-2">
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Sezon Adı</label>
              <input id="admSeasonName" type="text" placeholder="Örn: Beşinci Sezon — All-Star" class="f1-input">
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">En Hızlı Tur Bonusu</label>
              <select id="admSeasonFlBonus" class="f1-input">
                <option value="0">0 Puan (S4 Sistemi)</option>
                <option value="1">+1 Puan (İlk 10)</option>
              </select>
            </div>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-[10px] font-racing uppercase tracking-widest text-slate-400">Sezon Pilot & Takım Kadrosu (${tempSeasonRoster.length} Pilot)</label>
              <button onclick="window.F1TRApp.addRosterRow()" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white">+ Pilot Satırı Ekle</button>
            </div>
            <div id="admRosterRows" class="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
              ${tempSeasonRoster.map((row, idx) => `
                <div class="grid grid-cols-12 gap-2 items-center">
                  <input type="text" value="${row.pilot}" placeholder="@pilot_adi"
                         onchange="window.F1TRApp.updateRosterRow(${idx}, 'pilot', this.value)"
                         class="col-span-6 f1-input !py-1.5 !text-xs font-mono">
                  <select onchange="window.F1TRApp.updateRosterRow(${idx}, 'team', this.value)" class="col-span-5 f1-input !py-1.5 !text-xs">
                    ${window.F1TR_TEAM_LIST.map(t => `<option value="${t}" ${t === row.team ? 'selected' : ''}>${t}</option>`).join("")}
                  </select>
                  <button onclick="window.F1TRApp.removeRosterRow(${idx})" class="col-span-1 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-300 text-xs font-bold">✕</button>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
            <button onclick="window.F1TRApp.saveNewSeason()" class="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-racing text-xs font-bold uppercase tracking-wider shadow">✓ Sezonu Kaydet & Aktif Et</button>
          </div>
        </div>
      `;
    } else if (adminSubTab === "race") {
      panelHtml = `
        <div class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Sezon</label>
              <select id="admRaceSeason" onchange="window.F1TRApp.fillRaceRosterTextarea(this.value)" class="f1-input">
                ${seasons.map(s => `<option value="${s}">${s}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Yarış Adı</label>
              <input id="admRaceName" type="text" placeholder="Örn: Bahreyn GP" class="f1-input">
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Format</label>
              <select id="admRaceScoring" class="f1-input">
                <option value="f1">Grand Prix (25-18-15...)</option>
                <option value="sprint">Sprint (8-7-6...)</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Pole Pozisyonu</label>
              <input id="admRacePole" type="text" placeholder="@yago4kaya" class="f1-input font-mono">
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">En Hızlı Tur</label>
              <input id="admRaceFl" type="text" placeholder="@xyreus1" class="f1-input font-mono">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="text-[10px] font-racing uppercase tracking-widest text-slate-400">Yarış Bitiş Sırası (Her satır 1 pilot • DNF için sonuna DNF yaz)</label>
              </div>
              <textarea id="admRaceResults" rows="9" placeholder="@xyreus1\n@yago4kaya\n@lecsixten\n@cl_berkay16 DNF" class="f1-input font-mono text-xs leading-relaxed"></textarea>
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Sıralama Turu (Opsiyonel • Her satır 1 pilot)</label>
              <textarea id="admRaceQuali" rows="9" placeholder="Boş bırakılabilir veya 1'den 20'ye sıralama..." class="f1-input font-mono text-xs leading-relaxed"></textarea>
            </div>
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-white/10">
            <button onclick="window.F1TRApp.fillRaceRosterTextarea(document.getElementById('admRaceSeason').value)" class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200">Sezon Kadrosunu Doldur</button>
            <button onclick="window.F1TRApp.saveNewRace()" class="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-racing text-xs font-bold uppercase tracking-wider shadow">✓ Yarışı Arşive Ekle</button>
          </div>
        </div>
      `;
    } else if (adminSubTab === "news") {
      panelHtml = `
        <div class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="sm:col-span-2">
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Manşet / Başlık</label>
              <input id="admNewsTitle" type="text" placeholder="Örn: All-Star'da Dev Transfer!" class="f1-input">
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Kategori</label>
              <select id="admNewsCat" class="f1-input">
                <option value="SON DAKİKA">SON DAKİKA</option>
                <option value="TRANSFER">TRANSFER</option>
                <option value="RÖPORTAJ">RÖPORTAJ</option>
                <option value="YARIŞ RAPORU">YARIŞ RAPORU</option>
                <option value="ALL-STAR KULİS">ALL-STAR KULİS</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Kısa Özet</label>
            <input id="admNewsSummary" type="text" placeholder="Kartlarda görünecek 1-2 cümlelik özet..." class="f1-input">
          </div>
          <div>
            <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Haber / Röportaj Metni</label>
            <textarea id="admNewsBody" rows="5" placeholder="Paragrafları boş satırla ayırabilirsin..." class="f1-input text-xs leading-relaxed"></textarea>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Görsel / Gazete URL (Opsiyonel)</label>
              <input id="admNewsImg" type="text" placeholder="https://... (veya boş bırak)" class="f1-input">
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">İlgili Pilotlar (Virgülle)</label>
              <input id="admNewsPilots" type="text" placeholder="@xyreus1, @yago4kaya" class="f1-input font-mono">
            </div>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-white/10">
            <label class="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input id="admNewsBreaking" type="checkbox" checked class="accent-red-600">
              <span>En üstteki Son Dakika Şeridine sabitle</span>
            </label>
            <button onclick="window.F1TRApp.saveNewNews()" class="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-racing text-xs font-bold uppercase tracking-wider shadow">✓ Haberi Yayınla</button>
          </div>
        </div>
      `;
    } else {
      panelHtml = `
        <div class="space-y-4">
          <div class="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/30 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="font-racing text-xs font-bold uppercase tracking-wider text-emerald-300">● FIREBASE CANLI BAĞLI</div>
              <span class="text-[10px] font-mono text-emerald-200/80">europe-west1</span>
            </div>
            <p class="text-xs text-slate-300">Tüm sezon, yarış ve haber değişikliklerin otomatik olarak bu veritabanına yazılır ve sitedeki herkeste anında güncellenir.</p>
            <div class="flex gap-2">
              <input id="admFbUrl" type="text" value="${(stateData.meta && stateData.meta.firebaseUrl) || 'https://f1-tr-simligi-default-rtdb.europe-west1.firebasedatabase.app'}" class="f1-input font-mono text-xs">
              <button onclick="window.F1TRApp.saveFirebaseUrl()" class="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-racing text-xs font-bold uppercase shrink-0">Güncelle</button>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">
              <button onclick="window.F1TRApp.forcePushArchive()" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-racing text-xs font-bold uppercase tracking-wider">🚀 44 Yarışlık Arşivi Firebase'e Bas</button>
              <button onclick="window.F1TRApp.changeAdminPass()" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white">🔑 Admin Şifresini Değiştir</button>
              <button onclick="window.F1TRApp.lockAdmin()" class="ml-auto px-3 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/35 text-xs font-bold text-red-300">Kilitle</button>
            </div>
          </div>

          <div class="p-4 rounded-xl bg-black/35 border border-white/10 space-y-3">
            <div class="font-racing text-xs font-bold uppercase tracking-wider text-white">GİTHUB PAGES GÜNCELLEME & YEDEKLEME</div>
            <p class="text-xs text-slate-400">Eklediğin sezon, yarış veya haberleri GitHub repona kalıcı olarak kaydetmek için aşağıdaki butonla <b>data.js</b> ve <b>data.json</b> indirip repodakilerin üstüne bırakman yeterli.</p>
            <div class="flex flex-wrap gap-2">
              <button onclick="window.F1TRApp.downloadDataFile('js')" class="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold">⬇ data.js İndir</button>
              <button onclick="window.F1TRApp.downloadDataFile('json')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold">⬇ data.json İndir</button>
              <label class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer">
                ⬆ JSON İçe Aktar
                <input type="file" accept=".json" onchange="window.F1TRApp.importJsonFile(event)" class="hidden">
              </label>
              <button onclick="window.F1TRApp.resetToDefaultArchive()" class="ml-auto px-3 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/35 text-red-300 text-xs font-bold">Varsayılana Sıfırla</button>
            </div>
          </div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div>
            <div class="text-[10px] font-racing uppercase tracking-[0.2em] text-red-400 font-bold">F1TR YÖNETİM MERKEZİ</div>
            <h2 class="font-racing text-xl font-bold text-white">Sezon, Yarış & Haber Yönetimi</h2>
          </div>
          <button onclick="window.F1TRApp.closeModal()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-bold">✕</button>
        </div>
        <div class="flex flex-wrap gap-1.5">${tabsHtml}</div>
        <div>${panelHtml}</div>
      </div>
    `;
  }

  function exportStandingsPng() {
    const node = document.getElementById("standingsExportArea");
    if (!node || typeof htmlToImage === "undefined") {
      toast("PNG motoru yükleniyor, lütfen tekrar dene.");
      return;
    }
    toast("HD PNG hazırlanıyor...");
    node.classList.add("export-capture-mode");
    htmlToImage.toPng(node, {
      pixelRatio: 2,
      backgroundColor: "#07080C",
      cacheBust: true
    }).then(dataUrl => {
      node.classList.remove("export-capture-mode");
      const a = document.createElement("a");
      a.download = `F1TR_${standingsSeason}_${standingsMode}.png`.replace(/\s+/g, "_");
      a.href = dataUrl;
      a.click();
      toast("HD PNG indirildi!");
    }).catch(() => {
      node.classList.remove("export-capture-mode");
      toast("CORS nedeniyle dış araç görseli engellendiyse SVG yedeğiyle tekrar deneniyor...");
    });
  }

  // Public API
  return {
    init() {
      initData();
      renderAll();
      setInterval(updateCountdown, 1000);
      tryRemoteLoad();
    },
    getData() { return stateData; },
    getActiveTab() { return activeTab; },
    renderCurrentTab,
    toast,
    setTab(t) { activeTab = t; renderCurrentTab(); },
    setStandingsSeason(s) { standingsSeason = s; renderCurrentTab(); },
    setStandingsMode(m) { standingsMode = m; renderCurrentTab(); },
    setDriverSearch(v) { driverSearch = v; renderCurrentTab(); },
    setArchiveSeason(s) { archiveSeason = s; renderCurrentTab(); },
    setWeeklySeason(s) { weeklySeason = s; renderCurrentTab(); },
    setWeeklyMode(m) { weeklyMode = m; renderCurrentTab(); },
    compareWithPilot(p) { h2hP1 = p; activeTab = 'h2h'; renderCurrentTab(); window.scrollTo({top:0,behavior:'smooth'}); },
    setProfilePilot(p) { profilePilot = p; profileSeason = 'ALL'; renderCurrentTab(); },
    setProfileSeason(s) { profileSeason = s; renderCurrentTab(); },
    exportProfilePng() {
      const node = document.getElementById("profileExportArea");
      if (!node || typeof htmlToImage === "undefined") { toast("PNG motoru hazır değil."); return; }
      toast("Profil PNG hazırlanıyor...");
      htmlToImage.toPng(node, { pixelRatio: 2, backgroundColor: "#07080C", cacheBust: true }).then(url => {
        const a = document.createElement("a");
        a.download = `F1TR_Profil_${profilePilot.replace('@','')}.png`;
        a.href = url;
        a.click();
        toast("Profil PNG indirildi!");
      }).catch(() => toast("PNG oluşturulurken hata oluştu."));
    },
    setH2H(p1, p2, s) {
      if (p1) h2hP1 = p1;
      if (p2) h2hP2 = p2;
      if (s) h2hSeason = s;
      renderCurrentTab();
    },
    openPilotProfile(pilot) { profilePilot = pilot; activeTab = 'profile'; this.closeModal(); renderCurrentTab(); window.scrollTo({top:0, behavior:'smooth'}); },
    openRaceModal,
    openAdmin,
    switchAdminTab(t) { adminSubTab = t; renderAdminModal(); },
    closeModal() { document.getElementById("genericModal").classList.add("hidden"); },
    prefillAllStarSeason() {
      const top20 = window.F1TREngine.computeStandings(stateData, "ALL").drivers.slice(0, 20).map(d => d.pilot);
      const teams = window.F1TR_TEAM_LIST;
      tempSeasonRoster = [
        { pilot: "@xyreus1", team: "Williams" },
        { pilot: "@yago4kaya", team: "Williams" }
      ];
      const others = top20.filter(p => p !== "@xyreus1" && p !== "@yago4kaya" && p !== "@keridesosa");
      let tIdx = 0;
      others.slice(0, 18).forEach((p, i) => {
        if (teams[tIdx] === "Williams") tIdx++;
        tempSeasonRoster.push({ pilot: p, team: teams[tIdx % teams.length] });
        if (i % 2 === 1) tIdx++;
      });
      renderAdminModal();
      const inp = document.getElementById("admSeasonName");
      if (inp) inp.value = "Beşinci Sezon — All-Star";
      toast("5. Sezon All-Star şablonu yüklendi (Xyreus & Rain eşleştirildi)!");
    },
    addRosterRow() {
      tempSeasonRoster.push({ pilot: "", team: "Ferrari" });
      renderAdminModal();
    },
    updateRosterRow(idx, field, val) {
      if (tempSeasonRoster[idx]) tempSeasonRoster[idx][field] = val.trim();
    },
    removeRosterRow(idx) {
      tempSeasonRoster.splice(idx, 1);
      renderAdminModal();
    },
    saveNewSeason() {
      const name = (document.getElementById("admSeasonName")?.value || "").trim();
      if (!name) { toast("Lütfen bir sezon adı gir!"); return; }
      const flBonus = Number(document.getElementById("admSeasonFlBonus")?.value || 0);
      const rosterMap = {};
      tempSeasonRoster.forEach(r => {
        if (r.pilot) {
          const handle = r.pilot.startsWith("@") ? r.pilot : "@" + r.pilot;
          rosterMap[handle] = r.team;
        }
      });
      if (!stateData.rosters) stateData.rosters = {};
      stateData.rosters[name] = rosterMap;
      if (!stateData.scoringConfig.seasonOverrides) stateData.scoringConfig.seasonOverrides = {};
      stateData.scoringConfig.seasonOverrides[name] = {
        f1Points: [25,18,15,12,10,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0],
        sprintPoints: [8,7,6,5,4,3,2,1,0,0],
        fastestLapBonus: flBonus,
        fastestLapTopN: 10,
        poleBonus: 0,
        dnfGetsPoints: false
      };
      saveData();
      standingsSeason = name;
      activeTab = "standings";
      this.closeModal();
      renderAll();
      toast(`"${name}" sezonu oluşturuldu ve aktif edildi!`);
    },
    fillRaceRosterTextarea(season) {
      const pilots = Object.keys((stateData.rosters && stateData.rosters[season]) || {});
      const ta = document.getElementById("admRaceResults");
      if (ta && pilots.length) ta.value = pilots.join("\n");
    },
    addRaceRecord(raceObj) {
      stateData.races.unshift(raceObj);
      saveData();
      renderAll();
    },
    saveNewRace() {
      const season = document.getElementById("admRaceSeason")?.value;
      const raceName = (document.getElementById("admRaceName")?.value || "").trim();
      const scoring = document.getElementById("admRaceScoring")?.value || "f1";
      const pole = (document.getElementById("admRacePole")?.value || "").trim();
      const fastestLap = (document.getElementById("admRaceFl")?.value || "").trim();
      const rawRes = (document.getElementById("admRaceResults")?.value || "").split("\n").map(l => l.trim()).filter(Boolean);
      const rawQuali = (document.getElementById("admRaceQuali")?.value || "").split("\n").map(l => l.trim()).filter(Boolean);

      if (!season || !raceName || rawRes.length === 0) {
        toast("Sezon, yarış adı ve en az 1 pilot sonucu gerekli!");
        return;
      }
      const results = rawRes.map(line => {
        const parts = line.split(/\s+/);
        const pilot = parts[0].startsWith("@") ? parts[0] : "@" + parts[0];
        const dnf = parts.slice(1).join(" ").toUpperCase().includes("DNF");
        const team = window.F1TREngine.getPilotTeam(stateData, season, pilot, null);
        return { pilot, dnf, team };
      });
      const qualifying = rawQuali.map(line => {
        const p = line.split(/\s+/)[0];
        return { pilot: p.startsWith("@") ? p : "@" + p, dns: false };
      });

      this.addRaceRecord({
        id: "race_" + Date.now(),
        season, raceName, scoring, pole, fastestLap, results, qualifying
      });
      standingsSeason = season;
      archiveSeason = season;
      this.closeModal();
      toast(`${raceName} (${season}) puan tablosuna eklendi!`);
    },
    saveNewNews() {
      const title = (document.getElementById("admNewsTitle")?.value || "").trim();
      const category = document.getElementById("admNewsCat")?.value || "SON DAKİKA";
      const summary = (document.getElementById("admNewsSummary")?.value || "").trim();
      const body = (document.getElementById("admNewsBody")?.value || "").trim();
      const image = (document.getElementById("admNewsImg")?.value || "").trim();
      const pilotsRaw = (document.getElementById("admNewsPilots")?.value || "").trim();
      const breaking = !!document.getElementById("admNewsBreaking")?.checked;

      if (!title) { toast("Haber başlığı boş olamaz!"); return; }
      const pilots = pilotsRaw ? pilotsRaw.split(",").map(s => s.trim()).filter(Boolean).map(p => p.startsWith("@") ? p : "@" + p) : [];
      const item = {
        id: "news_" + Date.now(),
        category, title,
        summary: summary || body.slice(0, 160),
        body: body || summary,
        date: new Date().toISOString().slice(0, 10),
        author: "@the_paddock_post",
        image, breaking, pilots
      };
      if (!stateData.news) stateData.news = [];
      stateData.news.unshift(item);
      saveData();
      activeTab = "news";
      this.closeModal();
      renderAll();
      toast("Yeni haber yayınlandı!");
    },
    deleteNews(id) {
      if (!confirm("Bu haberi silmek istediğine emin misin?")) return;
      stateData.news = (stateData.news || []).filter(n => n.id !== id);
      saveData();
      this.closeModal();
      renderAll();
      toast("Haber silindi.");
    },
    saveFirebaseUrl() {
      const url = (document.getElementById("admFbUrl")?.value || "").trim();
      if (!stateData.meta) stateData.meta = {};
      stateData.meta.firebaseUrl = url;
      saveData();
      if (url) window.F1TRLive.startFirebasePolling(url);
      toast(url ? "Firebase canlı bağlantısı kaydedildi!" : "Firebase bağlantısı kaldırıldı.");
    },
    downloadDataFile(kind) {
      const content = kind === "js"
        ? "window.F1TR_INITIAL_DATA = " + JSON.stringify(stateData) + ";\n"
        : JSON.stringify(stateData, null, 2);
      const blob = new Blob([content], { type: kind === "js" ? "application/javascript" : "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = kind === "js" ? "data.js" : "data.json";
      a.click();
      toast(`${a.download} indirildi — GitHub repona yükleyebilirsin!`);
    },
    importJsonFile(ev) {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed.races || !parsed.rosters) throw new Error("Geçersiz şema");
          stateData = parsed;
          saveData();
          renderAll();
          this.closeModal();
          toast("JSON arşivi başarıyla içe aktarıldı!");
        } catch (e) {
          toast("JSON okunamadı: geçerli F1TR yedek dosyası seç.");
        }
      };
      reader.readAsText(file);
    },
    resetToDefaultArchive() {
      if (!confirm("Tarayıcıdaki yerel değişiklikler sıfırlanıp orijinal arşive dönülecek. Emin misin?")) return;
      localStorage.removeItem(DATA_STORAGE_KEY);
      initData();
      this.closeModal();
      renderAll();
      toast("Orijinal arşive dönüldü.");
    },
    unlockAdmin() {
      const entered = (document.getElementById("admPassInput")?.value || "").trim();
      const expected = (stateData.meta && stateData.meta.adminPass) || "f1tr2027";
      if (entered === expected) {
        adminUnlocked = true;
        sessionStorage.setItem("f1tr_admin_unlocked", "1");
        toast("Yönetici paneli açıldı!");
        openAdmin(adminSubTab);
      } else {
        toast("Hatalı şifre!");
      }
    },
    lockAdmin() {
      adminUnlocked = false;
      sessionStorage.removeItem("f1tr_admin_unlocked");
      this.closeModal();
      toast("Yönetici paneli kilitlendi.");
    },
    forcePushArchive() {
      pushToFirebase("Tüm arşiv Firebase canlı veritabanına yüklendi!");
    },
    changeAdminPass() {
      const next = prompt("Yeni yönetici şifresini gir (boş bırakırsan iptal olur):");
      if (!next || !next.trim()) return;
      if (!stateData.meta) stateData.meta = {};
      stateData.meta.adminPass = next.trim();
      saveData();
      toast("Yeni admin şifresi kaydedildi ve Firebase'e işlendi!");
    },
    exportStandingsPng
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  window.F1TRApp.init();
});
