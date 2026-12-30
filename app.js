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
  let weeklyRaceIdx = -1; // -1 means latest race in selected season
  let weeklyViewMode = "wdc"; // wdc | wcc
  let trackKingsQuery = "";
  let h2hMode = "race"; // race | quali
  let miniLigKey = "miniLig1"; // miniLig1 | miniLig2
  let miniLigSub = "bracket"; // bracket | poles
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

      const maxWins = Math.max(0, ...st.drivers.map(x => x.wins || 0));
      const maxPods = Math.max(0, ...st.drivers.map(x => x.podiums || 0));
      const maxPoles = Math.max(0, ...st.drivers.map(x => x.poles || 0));
      const maxFl = Math.max(0, ...st.drivers.map(x => x.fl || 0));
      const validAvgs = st.drivers.filter(x => x.races > 0 && x.avgFinish > 0).map(x => x.avgFinish);
      const bestAvg = validAvgs.length ? Math.min(...validAvgs) : 99;

      const rowsHtml = filteredDrivers.map((d) => {
        const realRank = st.drivers.indexOf(d) + 1;
        const primaryTeam = isAllTime ? (d.teams[d.teams.length - 1] || d.currentTeam) : d.currentTeam;
        const tm = window.getTeamMeta(primaryTeam);
        const rankCls = realRank === 1 ? "rank-1" : realRank === 2 ? "rank-2" : realRank === 3 ? "rank-3" : "";
        const rankTextCls = realRank === 1 ? "text-amber-300" : realRank === 2 ? "text-slate-200" : realRank === 3 ? "text-orange-300" : "text-slate-500";
        const stars = d.titleCount > 0 ? window.renderChampBadge(d.titleCount > 1 ? `${d.titleCount}×` : "★", d.titles.map(t => t.season).join(", ")) : "";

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
            <td class="py-3.5 px-2.5 text-center font-mono text-xs tnum">
              ${(d.wins > 0 && d.wins === maxWins)
                ? `<span class="stat-leader-pill stat-leader-win" title="En Çok Galibiyet">🏆 ${d.wins}</span>`
                : `<span class="font-bold ${d.wins > 0 ? 'text-amber-300' : 'text-slate-600'}">${d.wins}</span>`}
            </td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs tnum">
              ${(d.podiums > 0 && d.podiums === maxPods)
                ? `<span class="stat-leader-pill stat-leader-pod" title="En Çok Podyum">★ ${d.podiums}</span>`
                : `<span class="font-semibold ${d.podiums > 0 ? 'text-slate-200' : 'text-slate-600'}">${d.podiums}</span>`}
            </td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs tnum hidden md:table-cell">
              ${(d.poles > 0 && d.poles === maxPoles)
                ? `<span class="stat-leader-pill stat-leader-pole" title="En Çok Pole Pozisyonu">⚡ ${d.poles}</span>`
                : `<span class="${d.poles > 0 ? 'text-orange-200/90 font-semibold' : 'text-slate-600'}">${d.poles}</span>`}
            </td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs tnum hidden md:table-cell">
              ${(d.fl > 0 && d.fl === maxFl)
                ? `<span class="stat-leader-pill stat-leader-fl" title="En Çok En Hızlı Tur">🟣 ${d.fl}</span>`
                : `<span class="${d.fl > 0 ? 'text-purple-300 font-semibold' : 'text-slate-600'}">${d.fl}</span>`}
            </td>
            <td class="py-3.5 px-2.5 text-center font-mono text-xs tnum hidden lg:table-cell">
              ${(d.races > 0 && Math.abs(d.avgFinish - bestAvg) < 0.01)
                ? `<span class="stat-leader-pill stat-leader-avg" title="En İyi Ortalama Bitiş">${d.avgFinish.toFixed(1)}</span>`
                : `<span class="text-slate-400">${d.races ? d.avgFinish.toFixed(1) : "—"}</span>`}
            </td>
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
          ? window.renderChampBadge(`${t.wccTitles}×`, "Takımlar Şampiyonluğu")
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
    const allDrivers = window.F1TREngine.computeStandings(stateData, "ALL").drivers;
    const seasons = window.F1TREngine.getSeasonsList(stateData);
    const pilotNames = allDrivers.map(d => d.pilot);
    if (!pilotNames.includes(h2hP1) && pilotNames[0]) h2hP1 = pilotNames[0];
    if (!pilotNames.includes(h2hP2) && pilotNames[1]) h2hP2 = pilotNames[1];

    const h = window.F1TREngine.computeH2H(stateData, h2hP1, h2hP2, h2hSeason);
    const s1 = h.d1;
    const s2 = h.d2;
    const q1 = h.q1Stats;
    const q2 = h.q2Stats;

    const tm1 = window.getTeamMeta(s1.currentTeam);
    const tm2 = window.getTeamMeta(s2.currentTeam);

    const isQuali = h2hMode === "quali";
    const score1 = isQuali ? (h.qualiW1 || 0) : (h.raceW1 || 0);
    const score2 = isQuali ? (h.qualiW2 || 0) : (h.raceW2 || 0);
    const commonCnt = isQuali ? (h.qualiCommon || 0) : (h.raceCommon || 0);
    const ties = Math.max(0, commonCnt - score1 - score2);
    const pct1 = commonCnt > 0 ? Math.round((score1 / commonCnt) * 100) : 50;
    const pct2 = commonCnt > 0 ? 100 - pct1 : 50;

    const podPct1 = s1.races ? ((s1.podiums / s1.races) * 100).toFixed(1) : "0.0";
    const podPct2 = s2.races ? ((s2.podiums / s2.races) * 100).toFixed(1) : "0.0";

    const rows = isQuali ? [
      ["Sıralama Seansı", q1.starts, q2.starts, true],
      ["Pole Pozisyonu (P1)", q1.poles, q2.poles, true],
      ["İlk Çizgi (P1–P2)", q1.frontRow, q2.frontRow, true],
      ["Q3 (İlk 10)", q1.q3, q2.q3, true],
      ["Q2 (P11–P15)", q1.q2, q2.q2, true],
      ["Q1 (P16–P20)", q1.q1, q2.q1, false],
      ["En İyi Grid", q1.bestGrid < 99 ? `P${q1.bestGrid}` : "—", q2.bestGrid < 99 ? `P${q2.bestGrid}` : "—", false, q1.bestGrid, q2.bestGrid],
      ["Ort. Grid", q1.starts ? `P${q1.avgGrid.toFixed(1)}` : "—", q2.starts ? `P${q2.avgGrid.toFixed(1)}` : "—", false, q1.starts ? q1.avgGrid : 99, q2.starts ? q2.avgGrid : 99],
      ["Pole Oranı", `%${q1.polePct.toFixed(1)}`, `%${q2.polePct.toFixed(1)}`, true, q1.polePct, q2.polePct],
      ["Q3 Oranı", `%${q1.q3Pct.toFixed(1)}`, `%${q2.q3Pct.toFixed(1)}`, true, q1.q3Pct, q2.q3Pct]
    ] : [
      ["Puan", s1.points, s2.points, true],
      ["Yarış", s1.races, s2.races, true],
      ["Galibiyet", s1.wins, s2.wins, true],
      ["Podyum", s1.podiums, s2.podiums, true],
      ["Pole", s1.poles, s2.poles, true],
      ["En hızlı tur", s1.fl, s2.fl, true],
      ["En iyi sonuç", s1.bestFinish < 99 ? `P${s1.bestFinish}` : "—", s2.bestFinish < 99 ? `P${s2.bestFinish}` : "—", false, s1.bestFinish, s2.bestFinish],
      ["Ort. sıra", s1.races ? `P${s1.avgFinish.toFixed(1)}` : "—", s2.races ? `P${s2.avgFinish.toFixed(1)}` : "—", false, s1.races ? s1.avgFinish : 99, s2.races ? s2.avgFinish : 99],
      ["DNF", s1.dnfs || 0, s2.dnfs || 0, false, s1.dnfs || 0, s2.dnfs || 0],
      ["Podyum oranı", `%${podPct1}`, `%${podPct2}`, true, parseFloat(podPct1), parseFloat(podPct2)]
    ];

    const winColor = isQuali ? "text-purple-300 font-black" : "text-amber-300 font-black";
    const rowsHtml = rows.map(([label, v1, v2, higherBetter, n1, n2]) => {
      const a = n1 !== undefined ? n1 : Number(v1);
      const b = n2 !== undefined ? n2 : Number(v2);
      let c1 = "text-slate-200", c2 = "text-slate-200";
      if (!isNaN(a) && !isNaN(b) && a !== b) {
        const p1Wins = higherBetter ? a > b : a < b;
        c1 = p1Wins ? winColor : "text-slate-400";
        c2 = !p1Wins ? winColor : "text-slate-400";
      }
      return `
        <div class="grid grid-cols-3 items-center py-3 sm:py-3.5 border-b border-white/[0.06] last:border-b-0">
          <div class="text-center font-racing italic font-bold text-base sm:text-lg tnum ${c1}">${v1}</div>
          <div class="text-center text-xs sm:text-sm text-slate-400 font-medium">${label}</div>
          <div class="text-center font-racing italic font-bold text-base sm:text-lg tnum ${c2}">${v2}</div>
        </div>
      `;
    }).join("");

    const recentList = isQuali ? (h.recentQualis || []) : (h.recentRaces || []);
    const recentHtml = recentList.length ? `
      <div class="pt-4 border-t border-white/[0.08] space-y-2.5">
        <div class="font-racing text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
          ${isQuali ? `SON ORTAK SIRALAMALAR (${commonCnt} SEANS)` : `SON ORTAK YARIŞLAR (${commonCnt} YARIŞ)`}
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${recentList.map(b => {
            const p1W = b.p1Pos < b.p2Pos;
            const pref = isQuali ? "Q" : "P";
            const t1 = (!isQuali && b.p1Dnf) ? "DNF" : `${pref}${b.p1Pos}`;
            const t2 = (!isQuali && b.p2Dnf) ? "DNF" : `${pref}${b.p2Pos}`;
            return `
              <div onclick="window.F1TRApp.openRaceModal('${b.id}')" class="cursor-pointer p-2.5 rounded-xl bg-black/40 hover:bg-white/[0.06] border border-white/[0.06] transition">
                <div class="text-[9px] font-mono text-slate-500 uppercase truncate">${b.season}</div>
                <div class="font-racing font-bold text-xs text-white truncate mt-0.5">${b.raceName}</div>
                <div class="flex items-center justify-between font-mono text-xs mt-1.5">
                  <span class="${p1W ? (isQuali ? 'text-purple-300 font-black' : 'text-amber-300 font-black') : 'text-slate-400'}">${t1}</span>
                  <span class="text-slate-600 text-[10px]">vs</span>
                  <span class="${!p1W ? (isQuali ? 'text-purple-300 font-black' : 'text-amber-300 font-black') : 'text-slate-400'}">${t2}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    ` : "";

    container.innerHTML = `
      <div class="space-y-5 max-w-4xl mx-auto">
        <!-- Selectors -->
        <div class="panel-obsidian rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">1. PİLOT</label>
            <select onchange="window.F1TRApp.setH2H('p1', this.value)" class="f1-input font-mono text-xs">
              ${pilotNames.map(p => `<option value="${p}" ${p === h2hP1 ? 'selected' : ''}>${p}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">DÖNEM FİLTRESİ</label>
            <select onchange="window.F1TRApp.setH2H('season', this.value)" class="f1-input text-xs">
              <option value="ALL" ${h2hSeason === 'ALL' ? 'selected' : ''}>Tüm Zamanlar</option>
              ${seasons.map(s => `<option value="${s}" ${h2hSeason === s ? 'selected' : ''}>${s}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">2. PİLOT</label>
            <select onchange="window.F1TRApp.setH2H('p2', this.value)" class="f1-input font-mono text-xs">
              ${pilotNames.map(p => `<option value="${p}" ${p === h2hP2 ? 'selected' : ''}>${p}</option>`).join("")}
            </select>
          </div>
        </div>

        <!-- Main Clean H2H Card -->
        <div class="panel-obsidian rounded-2xl p-5 sm:p-7 space-y-6 ${isQuali ? 'border-purple-400/25' : ''}">
          <!-- Mode Toggle -->
          <div class="flex items-center justify-center">
            <div class="inline-flex p-1 rounded-xl bg-black/50 border border-white/10">
              <button onclick="window.F1TRApp.setH2HMode('race')" class="px-4 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition ${!isQuali ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'}">🏁 Yarış H2H</button>
              <button onclick="window.F1TRApp.setH2HMode('quali')" class="px-4 py-1.5 rounded-lg text-xs font-racing font-bold uppercase tracking-wider transition ${isQuali ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'}">⏱️ Sıralama H2H</button>
            </div>
          </div>

          <!-- Scoreboard Header -->
          <div class="space-y-3">
            <div class="grid grid-cols-3 items-center gap-2 sm:gap-4">
              <button onclick="window.F1TRApp.openPilotProfile('${h2hP1}')"
                      class="px-3 sm:px-5 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border-b-2 text-center transition"
                      style="border-color:${tm1.color};">
                <div class="flex items-center justify-center gap-1.5">
                  ${window.renderTeamLogoImg(s1.currentTeam, "h-4 w-auto max-w-[20px] object-contain shrink-0")}
                  <span class="font-racing italic font-black text-sm sm:text-lg text-white truncate">${h2hP1}</span>
                </div>
              </button>

              <div class="text-center">
                <div class="font-racing italic font-black text-3xl sm:text-5xl ${isQuali ? 'text-purple-300' : 'text-amber-300'} tracking-wider leading-none tnum">
                  ${score1} <span class="opacity-50">:</span> ${score2}
                </div>
                <div class="font-mono text-[10px] sm:text-xs text-slate-400 mt-1.5">
                  ${commonCnt} ortak ${isQuali ? 'sıralama' : 'yarış'} · ${ties} beraberlik
                </div>
              </div>

              <button onclick="window.F1TRApp.openPilotProfile('${h2hP2}')"
                      class="px-3 sm:px-5 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border-b-2 text-center transition"
                      style="border-color:${tm2.color};">
                <div class="flex items-center justify-center gap-1.5">
                  ${window.renderTeamLogoImg(s2.currentTeam, "h-4 w-auto max-w-[20px] object-contain shrink-0")}
                  <span class="font-racing italic font-black text-sm sm:text-lg text-white truncate">${h2hP2}</span>
                </div>
              </button>
            </div>

            <!-- Dominance Split Bar -->
            ${commonCnt > 0 ? `
              <div class="h-1.5 w-full rounded-full overflow-hidden flex bg-white/10">
                <div style="width:${pct1}%;background:${tm1.color};" class="h-full transition-all"></div>
                <div style="width:${pct2}%;background:${tm2.color};" class="h-full transition-all"></div>
              </div>
            ` : ""}
          </div>

          <!-- Symmetric Metric Rows -->
          <div class="pt-2 border-t border-white/[0.08]">
            ${rowsHtml}
          </div>

          ${recentHtml}
        </div>
      </div>
    `;
  }

  function renderMiniLig(container) {
    const tAll = stateData.tournaments || {};
    const t = tAll[miniLigKey] || tAll.miniLig1 || {};

    const fmtSide = (s) => {
      if (!s) return "TBD";
      if (typeof s === "string") return s;
      return `${s.p1 || ""} & ${s.p2 || ""}`;
    };
    const resolveWinnerName = (m) => {
      if (!m || !m.winner) return "TBD";
      if (m.winner === 1 || m.winner === "1") return fmtSide(m.p1 || m.t1);
      if (m.winner === 2 || m.winner === "2") return fmtSide(m.p2 || m.t2);
      return String(m.winner);
    };
    const matchBox = (m, label, extraCls = "") => {
      if (!m) return "";
      const p1 = fmtSide(m.p1 || m.t1);
      const p2 = fmtSide(m.p2 || m.t2);
      const w = m.winner;
      const pole = m.pole || "";
      const w1 = w === 1 || w === "1" || (w && w === p1);
      const w2 = w === 2 || w === "2" || (w && w === p2);
      return `
        <div class="rounded-xl bg-[#0B0E16] border border-white/10 overflow-hidden ${extraCls}">
          <div class="px-2.5 py-1 bg-white/[0.03] border-b border-white/[0.06] flex items-center justify-between text-[9.5px] font-mono text-slate-400">
            <span>${label || m.id || ""}</span>
            ${m.track ? `<span class="text-slate-500">${m.track}</span>` : ""}
          </div>
          <div class="divide-y divide-white/[0.05] text-xs font-mono">
            <div class="px-2.5 py-2 flex items-center justify-between gap-1.5 ${w1 ? 'bg-emerald-500/15 text-white font-bold' : 'text-slate-400'}">
              <span class="truncate ${w2 ? 'line-through opacity-55' : ''}">${p1}</span>
              <span class="flex items-center gap-1 shrink-0">
                ${pole && pole === p1 ? '<span title="Pole" class="px-1 rounded bg-orange-500/20 text-orange-300 text-[9px]">⚡</span>' : ''}
                ${w1 ? '<span class="text-emerald-400 font-bold">✓</span>' : ''}
              </span>
            </div>
            <div class="px-2.5 py-2 flex items-center justify-between gap-1.5 ${w2 ? 'bg-emerald-500/15 text-white font-bold' : 'text-slate-400'}">
              <span class="truncate ${w1 ? 'line-through opacity-55' : ''}">${p2}</span>
              <span class="flex items-center gap-1 shrink-0">
                ${pole && pole === p2 ? '<span title="Pole" class="px-1 rounded bg-orange-500/20 text-orange-300 text-[9px]">⚡</span>' : ''}
                ${w2 ? '<span class="text-emerald-400 font-bold">✓</span>' : ''}
              </span>
            </div>
          </div>
        </div>
      `;
    };

    const allMatches = [];
    ["r16", "qf", "sf"].forEach(k => { if (Array.isArray(t[k])) allMatches.push(...t[k]); });
    ["teamFinal", "final", "grandFinal", "third", "thirdMatch"].forEach(k => { if (t[k]) allMatches.push(t[k]); });
    const poleMatches = allMatches.filter(m => m && m.pole);
    const champName = resolveWinnerName(t.final || t.grandFinal);

    let bodyHtml = "";
    if (miniLigSub === "poles") {
      const poleCounts = {};
      poleMatches.forEach(m => { poleCounts[m.pole] = (poleCounts[m.pole] || 0) + 1; });
      const sortedPoles = Object.entries(poleCounts).sort((a, b) => b[1] - a[1]);
      bodyHtml = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-2">
            <div class="font-racing text-xs font-bold uppercase tracking-widest text-amber-300">⚡ POLE SIRALAMASI</div>
            ${sortedPoles.map(([p, c], i) => `
              <div class="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/[0.07] text-xs font-mono">
                <span class="text-white font-bold">#${i + 1} ${p}</span>
                <span class="px-2 py-0.5 rounded bg-orange-500/20 text-orange-300 font-bold">${c} Pole</span>
              </div>
            `).join("") || `<div class="text-xs text-slate-500">Kayıtlı pole yok.</div>`}
          </div>
          <div class="space-y-2">
            <div class="font-racing text-xs font-bold uppercase tracking-widest text-slate-400">MAÇ BAZLI POLE KAYITLARI (${poleMatches.length}/${allMatches.length})</div>
            <div class="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              ${poleMatches.map(m => `
                <div class="flex items-center justify-between px-3 py-2 rounded-lg bg-black/35 border border-white/[0.06] text-xs font-mono">
                  <span class="text-slate-400">${m.id || "Maç"}: ${m.p1 || m.t1} vs ${m.p2 || m.t2}</span>
                  <span class="text-orange-300 font-bold">⚡ ${m.pole}</span>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      `;
    } else if (miniLigKey === "miniLig1") {
      bodyHtml = `
        <div class="space-y-5 overflow-x-auto pb-2">
          <div class="min-w-[920px] space-y-5">
            <div>
              <div class="text-center font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-2">1. TUR • SON 16 (8 MAÇ)</div>
              <div class="grid grid-cols-8 gap-2">
                ${(t.r16 || []).map((m, i) => matchBox(m, m.id || `M${i + 1}`)).join("")}
              </div>
            </div>
            <div>
              <div class="text-center font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400 mb-2">2. TUR • ÇEYREK FİNAL (4 MAÇ)</div>
              <div class="grid grid-cols-4 gap-4 px-8">
                ${(t.qf || []).map((m, i) => matchBox(m, m.id || `ÇF ${i + 1}`)).join("")}
              </div>
            </div>
            <div>
              <div class="text-center font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-purple-300 mb-2">3. TUR • YARI FİNAL (2 MAÇ)</div>
              <div class="grid grid-cols-2 gap-10 px-24">
                ${(t.sf || []).map((m, i) => matchBox(m, m.id || `YF ${i + 1}`)).join("")}
              </div>
            </div>
            <div class="grid grid-cols-3 gap-6 items-start pt-2">
              <div>${matchBox(t.third, "🥉 3.LÜK MAÇI (1V1)")}</div>
              <div class="space-y-3">
                <div class="text-center font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">FİNAL & ŞAMPİYON</div>
                ${matchBox(t.final, "🏆 BÜYÜK FİNAL (1V1)", "border-amber-400/50 shadow-[0_0_24px_rgba(251,191,36,0.16)]")}
                <div class="p-4 rounded-xl bg-amber-400/10 border border-amber-400/45 text-center">
                  <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300 font-bold">👑 MİNİ LİG 1 ŞAMPİYONU</div>
                  <div class="font-racing italic font-black text-2xl text-white mt-1">${champName}</div>
                </div>
              </div>
              <div class="p-4 rounded-xl bg-black/35 border border-white/10 text-center space-y-1">
                <div class="font-mono text-[10px] font-bold text-orange-300 uppercase">⚡ POLE İSTATİSTİĞİ</div>
                <div class="text-xs text-slate-300">${poleMatches.length} maçta Pole kayıtlı</div>
                <div class="text-[10.5px] text-slate-500">Detay için yukarıdan ⚡ Pole Pozisyonları sekmesine geç</div>
              </div>
            </div>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="space-y-5 overflow-x-auto pb-2">
          <div class="min-w-[780px] space-y-5">
            <div>
              <div class="text-center font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400 mb-2">ÇEYREK FİNAL (2V2 TAKIM)</div>
              <div class="grid grid-cols-4 gap-3">
                ${(t.qf || []).map((m, i) => matchBox(m, m.id || `ÇF ${i + 1}`)).join("")}
              </div>
            </div>
            <div>
              <div class="text-center font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-purple-300 mb-2">YARI FİNAL (2V2 TAKIM)</div>
              <div class="grid grid-cols-2 gap-8 px-16">
                ${(t.sf || []).map((m, i) => matchBox(m, m.id || `YF ${i + 1}`)).join("")}
              </div>
            </div>
            <div class="grid grid-cols-3 gap-5 items-start pt-2">
              <div>${matchBox(t.thirdMatch, "🥉 3.LÜK MAÇI")}</div>
              <div class="space-y-3">
                ${matchBox(t.teamFinal, "🏁 TAKIM FİNALİ (2V2)")}
                ${matchBox(t.grandFinal, "🏆 BÜYÜK FİNAL (1V1)", "border-amber-400/50 shadow-[0_0_24px_rgba(251,191,36,0.16)]")}
                <div class="p-4 rounded-xl bg-amber-400/10 border border-amber-400/45 text-center">
                  <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300 font-bold">👑 MİNİ LİG 2 ŞAMPİYONU</div>
                  <div class="font-racing italic font-black text-2xl text-white mt-1">${champName}</div>
                </div>
              </div>
              <div class="p-4 rounded-xl bg-black/35 border border-white/10 text-center space-y-1">
                <div class="font-mono text-[10px] font-bold text-orange-300 uppercase">⚡ POLE İSTATİSTİĞİ</div>
                <div class="text-xs text-slate-300">${poleMatches.length} maçta Pole kayıtlı</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="space-y-4">
        <div class="panel-obsidian rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex p-1 rounded-xl bg-black/50 border border-white/10">
              <button onclick="window.F1TRApp.setMiniLig('miniLig1')" class="px-3.5 py-1.5 rounded-lg text-xs font-racing font-bold transition ${miniLigKey === 'miniLig1' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'}">🏟️ Mini Lig 1 (1v1)</button>
              <button onclick="window.F1TRApp.setMiniLig('miniLig2')" class="px-3.5 py-1.5 rounded-lg text-xs font-racing font-bold transition ${miniLigKey === 'miniLig2' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'}">🤝 Mini Lig 2 (2v2 → 1v1)</button>
            </div>
            <div class="inline-flex p-1 rounded-xl bg-black/50 border border-white/10">
              <button onclick="window.F1TRApp.setMiniLigSub('bracket')" class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold transition ${miniLigSub === 'bracket' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'}">🌳 Turnuva Ağacı</button>
              <button onclick="window.F1TRApp.setMiniLigSub('poles')" class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold transition ${miniLigSub === 'poles' ? 'bg-orange-500/25 text-orange-300' : 'text-slate-400 hover:text-white'}">⚡ Pole Pozisyonları</button>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="window.F1TRApp.exportNodePng('miniLigExportArea', 'F1TR_${miniLigKey}')" class="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-racing font-bold uppercase tracking-wider">📸 Ağacı PNG İndir</button>
          </div>
        </div>

        <div id="miniLigExportArea" class="panel-obsidian rounded-2xl p-4 sm:p-6 space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div>
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-purple-300">${t.subtitle || "F1TR SİMÜLASYON LİGİ • ELEME TURNUVASI"}</div>
              <h2 class="font-racing italic font-black text-xl sm:text-3xl uppercase text-white mt-0.5">${t.title || (miniLigKey === 'miniLig1' ? 'MİNİ LİG 1 — YUKARIDAN AŞAĞIYA TURNUVA AĞACI' : 'MİNİ LİG 2 — TURNUVA AĞACI')}</h2>
            </div>
            ${window.renderChampBadge(`ŞAMPİYON: ${champName}`, "", "!text-xs !px-3 !py-1.5")}
          </div>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  function renderChampions(container) {
    const champs = stateData.champions || [];

    const wdcMap = {};
    const wccMap = {};
    champs.forEach(c => {
      if (c.driver) {
        if (!wdcMap[c.driver]) wdcMap[c.driver] = [];
        wdcMap[c.driver].push(c.season);
      }
      if (c.team) {
        if (!wccMap[c.team]) wccMap[c.team] = [];
        wccMap[c.team].push(c.season);
      }
    });
    const wdcList = Object.entries(wdcMap).sort((a, b) => b[1].length - a[1].length);
    const wccList = Object.entries(wccMap).sort((a, b) => b[1].length - a[1].length);

    // 1. WDC Champion Cards (Driver's OWN team from roster/driverTeam, NEVER confused with WCC team!)
    const wdcCardsHtml = champs.filter(c => c.driver).map((c) => {
      const idx = champs.indexOf(c);
      const st = window.F1TREngine.computeStandings(stateData, c.season);
      const drv = st.drivers.find(d => d.pilot === c.driver);
      const driverOwnTeam = c.driverTeam
        || (drv && drv.currentTeam)
        || window.F1TREngine.getPilotTeam(stateData, c.season, c.driver, "")
        || "";
      const dtm = driverOwnTeam ? window.getTeamMeta(driverOwnTeam) : null;

      return `
        <div class="panel-obsidian rounded-2xl p-5 space-y-3 border border-white/10 hover:border-amber-400/40 transition relative overflow-hidden"
             style="${dtm ? `background:linear-gradient(105deg, ${dtm.tintStart} 0%, rgba(13,16,23,0.96) 52%, #090B10 100%);` : ''}">
          <div class="flex items-center justify-between gap-2">
            <span class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-amber-300">👑 ${c.season.toUpperCase()} • WDC</span>
            <div class="flex items-center gap-1.5">
              ${window.renderChampBadge("WDC", "", "!text-[9.5px]")}
              <button onclick="window.F1TRApp.editChampionCard(${idx})" title="Düzenle" class="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[10px] text-slate-300">✏️</button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-3 pt-1">
            <div class="flex items-center gap-3 min-w-0">
              ${dtm ? window.renderTeamBadgeSvg(driverOwnTeam, 46) : `<div class="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-lg">👑</div>`}
              <div class="min-w-0">
                <button onclick="window.F1TRApp.openPilotProfile('${c.driver}')" class="font-racing italic font-black text-xl sm:text-2xl text-white hover:text-amber-300 transition text-left truncate block">${c.driver}</button>
                ${dtm ? `<div class="text-xs font-bold mt-0.5" style="color:${dtm.colorLight};">${dtm.displayName}</div>` : `<div class="text-xs text-slate-400 mt-0.5">Eleme Turnuvası</div>`}
              </div>
            </div>
            <div class="text-right font-mono shrink-0">
              <div class="font-racing font-black text-2xl text-amber-300 leading-none">${drv ? drv.points : 0}p</div>
              <div class="text-[10px] text-slate-400 mt-1">${drv ? `${drv.wins}G • ${drv.podiums}P` : "Eleme"}</div>
            </div>
          </div>

          ${c.note ? `<div class="text-xs italic text-slate-300/90 pt-2 border-t border-white/[0.07]">"${c.note}"</div>` : ""}
        </div>
      `;
    }).join("");

    // 2. WCC Champion Cards (Completely separate section for Constructors!)
    const wccCardsHtml = champs.filter(c => c.team).map((c) => {
      const idx = champs.indexOf(c);
      const st = window.F1TREngine.computeStandings(stateData, c.season);
      const teamObj = st.teams.find(t => t.team === c.team);
      const tm = window.getTeamMeta(c.team);
      const fallbackCar = window.getFallbackCarDataUri(c.team);

      return `
        <div class="panel-obsidian rounded-2xl p-5 space-y-3 border transition relative overflow-hidden"
             style="border-color:${tm.color}55;background:linear-gradient(100deg, ${tm.tintStart} 0%, rgba(13,16,23,0.95) 55%, #090B10 100%);">
          <div class="flex items-center justify-between gap-2">
            <span class="font-racing text-xs font-bold uppercase tracking-[0.16em]" style="color:${tm.colorLight};">🏎️ ${c.season.toUpperCase()} • WCC</span>
            <div class="flex items-center gap-1.5">
              ${window.renderChampBadge("WCC", "", "!text-[9.5px]")}
              <button onclick="window.F1TRApp.editChampionCard(${idx})" title="Düzenle" class="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[10px] text-slate-300">✏️</button>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              ${window.renderTeamBadgeSvg(c.team, 48)}
              <div class="min-w-0">
                <div class="font-racing italic font-black text-2xl text-white uppercase leading-none truncate">${tm.displayName}</div>
                <div class="font-mono text-[11px] text-slate-300 mt-1.5">
                  ${teamObj ? `${teamObj.points} PTS • ${teamObj.wins}G • ${teamObj.podiums}P` : "Resmi WCC Şampiyonu"}
                </div>
              </div>
            </div>
            <img src="${tm.carUrl || fallbackCar}" alt="${c.team}" onerror="this.onerror=null;this.src='${fallbackCar}';"
                 class="h-11 sm:h-12 w-auto max-w-[175px] object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)] shrink-0">
          </div>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <div class="space-y-6">
        <div class="panel-obsidian rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">F1TR SİMÜLASYON LİGİ • HALL OF FAME</div>
            <h2 class="font-racing italic font-black text-2xl sm:text-3xl uppercase text-white mt-0.5">RESMİ ŞAMPİYONLAR MÜZESİ</h2>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="window.F1TRApp.setTab('admin')" class="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-racing text-xs font-bold uppercase tracking-wider">+ Şampiyon Yönet</button>
            <button onclick="window.F1TRApp.exportNodePng('championsExportArea', 'F1TR_Sampiyonlar_Muzesi')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-racing text-xs font-bold uppercase tracking-wider">📸 PNG İndir</button>
          </div>
        </div>

        <div id="championsExportArea" class="space-y-6">
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div class="panel-obsidian rounded-2xl p-5 space-y-2.5">
              <div class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-amber-300 mb-2">👑 PİLOTLAR KUPA VİTRİNİ (WDC)</div>
              ${wdcList.map(([driver, sList], i) => `
                <div onclick="window.F1TRApp.openPilotProfile('${driver}')" class="cursor-pointer flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-black/40 hover:bg-white/[0.06] border border-white/[0.06] transition">
                  <div>
                    <div class="font-racing italic font-bold text-base text-white"><span class="text-slate-500 font-mono text-xs mr-2">${String(i + 1).padStart(2, "0")}</span>${driver}</div>
                    <div class="font-mono text-[10.5px] text-slate-400 mt-0.5">${sList.join(" • ")}</div>
                  </div>
                  ${window.renderChampBadge(`${sList.length}×`)}
                </div>
              `).join("")}
            </div>

            <div class="panel-obsidian rounded-2xl p-5 space-y-2.5">
              <div class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-cyan-300 mb-2">🏎️ TAKIMLAR KUPA VİTRİNİ (WCC)</div>
              ${wccList.map(([team, sList], i) => {
                const tm = window.getTeamMeta(team);
                return `
                  <div class="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-black/40 border border-white/[0.06]">
                    <div class="flex items-center gap-3">
                      <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border" style="background-color:${tm.logoBg};border-color:${tm.color}55;">
                        ${window.renderTeamLogoImg(team, "h-4 w-auto max-w-[22px] object-contain shrink-0")}
                      </div>
                      <div>
                        <div class="font-racing italic font-bold text-base text-white"><span class="text-slate-500 font-mono text-xs mr-1.5">${String(i + 1).padStart(2, "0")}</span>${team}</div>
                        <div class="font-mono text-[10.5px] text-slate-400 mt-0.5">${sList.join(" • ")}</div>
                      </div>
                    </div>
                    ${window.renderChampBadge(`${sList.length}×`)}
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="space-y-3">
            <div class="flex items-center gap-2.5">
              <span class="w-1.5 h-6 rounded-full bg-amber-400"></span>
              <h3 class="font-racing italic font-black text-lg sm:text-xl uppercase text-white">PİLOTLAR ŞAMPİYONLARI (WDC)</h3>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${wdcCardsHtml}
            </div>
          </div>

          <div class="space-y-3">
            <div class="flex items-center gap-2.5">
              <span class="w-1.5 h-6 rounded-full bg-cyan-400"></span>
              <h3 class="font-racing italic font-black text-lg sm:text-xl uppercase text-white">TAKIMLAR ŞAMPİYONLARI (WCC)</h3>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              ${wccCardsHtml}
            </div>
          </div>
        </div>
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

  function getGpCountryInfo(name) {
    const low = (name || "").toLocaleLowerCase("tr-TR").replace(/i\u0307/g, "i");
    const map = [
      ["bahreyn", "bh", "Bahreyn"], ["suudi", "sa", "Suudi Arabistan"], ["avustralya", "au", "Avustralya"],
      ["japonya", "jp", "Japonya"], ["çin", "cn", "Çin"], ["miami", "us", "ABD"], ["abd", "us", "ABD"],
      ["imola", "it", "İtalya"], ["monza", "it", "İtalya"], ["monaco", "mc", "Monako"],
      ["kanada", "ca", "Kanada"], ["ispanya", "es", "İspanya"], ["barcelona", "es", "İspanya"],
      ["avusturya", "at", "Avusturya"], ["silverstone", "gb", "Britanya"], ["macaristan", "hu", "Macaristan"],
      ["belçika", "be", "Belçika"], ["azerbaycan", "az", "Azerbaycan"], ["brezilya", "br", "Brezilya"],
      ["katar", "qa", "Katar"], ["abu dhabi", "ae", "BAE"], ["las vegas", "us", "ABD"],
      ["singapur", "sg", "Singapur"], ["hollanda", "nl", "Hollanda"], ["meksika", "mx", "Meksika"]
    ];
    for (const [k, code, country] of map) {
      if (low.includes(k)) return { code, country };
    }
    return { code: "un", country: "GP" };
  }

  function renderGpFlagImg(name, cls = "w-7 h-5 rounded object-cover border border-white/15 shrink-0") {
    const { code, country } = getGpCountryInfo(name);
    if (code === "un") return `<span class="text-base">🏁</span>`;
    return `<img src="https://flagcdn.com/w80/${code}.png" alt="${country}" crossorigin="anonymous" loading="lazy" class="${cls}">`;
  }

  function getChronologicalSeasonRaces(seasonName) {
    const raw = (stateData.races || []).filter(r => r.season === seasonName && r.scoring !== "none");
    if (raw.length <= 1) return raw;
    const first = (raw[0].raceName || "").toLowerCase();
    const last = (raw[raw.length - 1].raceName || "").toLowerCase();
    if (first.includes("bahreyn") || last.includes("abu dhabi")) {
      return raw.slice();
    }
    return raw.slice().reverse();
  }

  function renderWeekly(container) {
    const seasons = window.F1TREngine.getSeasonsList(stateData);
    if (!seasons.includes(weeklySeason) && seasons.length) weeklySeason = seasons[0];

    const races = getChronologicalSeasonRaces(weeklySeason);
    if (!races.length) {
      container.innerHTML = `<div class="panel-obsidian rounded-2xl p-10 text-center text-slate-400">Bu sezonda henüz yarış kaydı yok.</div>`;
      return;
    }

    if (weeklyRaceIdx < 0 || weeklyRaceIdx >= races.length) weeklyRaceIdx = races.length - 1;
    const selectedRace = races[weeklyRaceIdx];

    const sliceCur = races.slice(0, weeklyRaceIdx + 1);
    const slicePrev = weeklyRaceIdx > 0 ? races.slice(0, weeklyRaceIdx) : [];

    const curData = Object.assign({}, stateData, { races: sliceCur });
    const prevData = Object.assign({}, stateData, { races: slicePrev });

    const curSt = window.F1TREngine.computeStandings(curData, weeklySeason);
    const prevSt = slicePrev.length ? window.F1TREngine.computeStandings(prevData, weeklySeason) : { drivers: [], teams: [] };

    const winner = (selectedRace.results && selectedRace.results[0]) ? selectedRace.results[0].pilot : "—";
    const pole = selectedRace.pole || "—";
    const fl = selectedRace.fastestLap || "—";

    const gpCardsHtml = races.map((r, idx) => {
      const active = idx === weeklyRaceIdx;
      const rWin = (r.results && r.results[0]) ? r.results[0].pilot : "—";
      const isSprint = (r.raceName || "").toLowerCase().includes("sprint") || r.scoring === "sprint";
      const info = getGpCountryInfo(r.raceName);
      return `
        <button onclick="window.F1TRApp.setWeeklyRace(${idx})"
                class="text-left min-w-[168px] sm:min-w-[184px] p-3 rounded-xl border transition shrink-0 ${active ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.22)]' : 'bg-black/40 border-white/10 hover:border-white/25'}">
          <div class="flex items-center justify-between gap-2 mb-2">
            ${renderGpFlagImg(r.raceName, "w-7 h-5 rounded object-cover border border-white/15 shrink-0")}
            <div class="flex flex-col items-end gap-0.5">
              <span class="px-2 py-0.5 rounded font-mono text-[9.5px] font-bold ${active ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'}">${String(idx + 1).padStart(2, "0")}. YARIŞ</span>
              ${isSprint ? '<span class="px-1.5 rounded bg-orange-500/25 text-orange-300 font-mono text-[8.5px] font-bold">SPRINT</span>' : ''}
            </div>
          </div>
          <div class="font-racing italic font-black text-sm uppercase text-white truncate">${(r.raceName || "").replace(/\s*GP$/i, "")}</div>
          <div class="flex items-center justify-between gap-1.5 mt-1 font-mono text-[10px]">
            <span class="${active ? 'text-cyan-300 font-bold' : 'text-slate-500'}">${info.country}</span>
            <span class="text-amber-300 truncate">🏆 ${rWin}</span>
          </div>
        </button>
      `;
    }).join("");

    let tableHtml = "";
    if (weeklyViewMode === "wcc") {
      const prevTeamRank = {};
      (prevSt.teams || []).forEach((t, i) => { prevTeamRank[t.team] = i + 1; });
      const onlyThisSt = window.F1TREngine.computeStandings(Object.assign({}, stateData, { races: [selectedRace], rosterPoints: {}, pointAdjustments: [] }), weeklySeason);
      const thisTeamPts = {};
      (onlyThisSt.teams || []).forEach(t => { thisTeamPts[t.team] = t.points; });
      const leaderTeamPts = curSt.teams[0] ? curSt.teams[0].points : 0;

      const tRows = curSt.teams.map((t, idx) => {
        const rank = idx + 1;
        const pRank = prevTeamRank[t.team];
        let deltaHtml = `<span class="text-slate-600">-</span>`;
        if (pRank) {
          const diff = pRank - rank;
          if (diff > 0) deltaHtml = `<span class="text-emerald-400 font-bold">▲${diff}</span>`;
          else if (diff < 0) deltaHtml = `<span class="text-red-400 font-bold">▼${Math.abs(diff)}</span>`;
        }
        const tm = window.getTeamMeta(t.team);
        const tp = thisTeamPts[t.team] || 0;
        return `
          <tr class="career-row">
            <td class="py-3 pl-4 pr-2 font-mono font-bold text-xs ${rank <= 3 ? 'text-amber-300' : 'text-slate-400'}">${String(rank).padStart(2, "0")}</td>
            <td class="py-3 px-2 text-center font-mono text-[11px]">${deltaHtml}</td>
            <td class="py-3 px-2 whitespace-nowrap">
              <div class="flex items-center gap-2.5">
                <span class="w-1 h-5 rounded-full shrink-0" style="background:${tm.color};"></span>
                ${window.renderTeamLogoImg(t.team, "h-4 w-auto max-w-[22px] object-contain shrink-0")}
                <span class="font-racing italic font-bold text-sm text-white uppercase">${tm.displayName}</span>
              </div>
            </td>
            <td class="py-3 px-3 text-center font-mono text-xs ${tp > 0 ? 'text-cyan-300 font-bold' : 'text-slate-500'}">${tp > 0 ? `+${tp}p` : "0p"}</td>
            <td class="hidden sm:table-cell py-3 px-2 text-center font-mono text-xs text-amber-300 font-bold">${t.wins}</td>
            <td class="hidden sm:table-cell py-3 px-2 text-center font-mono text-xs text-cyan-300 font-bold">${t.podiums}</td>
            <td class="py-3 px-3 text-right font-mono text-xs">${idx === 0 ? '<span class="text-amber-300 font-bold">LİDER</span>' : `<span class="text-slate-400">-${leaderTeamPts - t.points}p</span>`}</td>
            <td class="py-3 pl-2 pr-4 text-right font-racing font-black text-base text-white tnum">${t.points}</td>
          </tr>
        `;
      }).join("");

      tableHtml = `
        <table class="w-full border-collapse career-table">
          <thead>
            <tr>
              <th class="text-left pl-4 w-10">#</th>
              <th class="text-center w-10">Δ</th>
              <th class="text-left">TAKIM</th>
              <th class="text-center">BU YARIŞ</th>
              <th class="hidden sm:table-cell text-center">GALİBİYET</th>
              <th class="hidden sm:table-cell text-center">PODYUM</th>
              <th class="text-right pr-3">FARK</th>
              <th class="text-right pr-4">PUAN</th>
            </tr>
          </thead>
          <tbody>${tRows}</tbody>
        </table>
      `;
    } else {
      const prevRankMap = {};
      prevSt.drivers.forEach((d, idx) => { prevRankMap[d.pilot] = idx + 1; });

      const thisRacePtsMap = {};
      const thisRacePosMap = {};
      const onlyThisSt = window.F1TREngine.computeStandings(Object.assign({}, stateData, { races: [selectedRace], rosterPoints: {}, pointAdjustments: [] }), weeklySeason);
      onlyThisSt.drivers.forEach(d => { thisRacePtsMap[d.pilot] = d.points; });
      (selectedRace.results || []).forEach((res, idx) => {
        thisRacePosMap[res.pilot] = res.dnf ? "DNF" : `P${idx + 1}`;
      });
      const leaderPts = curSt.drivers[0] ? curSt.drivers[0].points : 0;

      const dRows = curSt.drivers.map((d, idx) => {
        const rank = idx + 1;
        const prevRank = prevRankMap[d.pilot];
        let deltaHtml = `<span class="text-slate-600">-</span>`;
        if (prevRank) {
          const diff = prevRank - rank;
          if (diff > 0) deltaHtml = `<span class="text-emerald-400 font-bold">▲${diff}</span>`;
          else if (diff < 0) deltaHtml = `<span class="text-red-400 font-bold">▼${Math.abs(diff)}</span>`;
        }
        const tm = window.getTeamMeta(d.currentTeam);
        const thisPos = thisRacePosMap[d.pilot] || "—";
        const thisPts = thisRacePtsMap[d.pilot] || 0;
        const thisRaceHtml = thisPos === "DNF"
          ? `<span class="text-red-400 font-bold">DNF</span>`
          : thisPts > 0
            ? `<span class="text-cyan-300 font-bold">${thisPos} (+${thisPts}p)</span>`
            : `<span class="text-slate-400">${thisPos}</span>`;

        return `
          <tr class="career-row" onclick="window.F1TRApp.openPilotProfile('${d.pilot}')">
            <td class="py-3 pl-4 pr-2 font-mono font-bold text-xs ${rank <= 3 ? 'text-amber-300' : 'text-slate-400'}">${String(rank).padStart(2, "0")}</td>
            <td class="py-3 px-2 text-center font-mono text-[11px]">${deltaHtml}</td>
            <td class="py-3 px-2 whitespace-nowrap">
              <div class="flex items-center gap-2.5">
                <span class="w-1 h-5 rounded-full shrink-0" style="background:${tm.color};"></span>
                ${window.renderTeamLogoImg(d.currentTeam, "h-4 w-auto max-w-[20px] object-contain shrink-0")}
                <span class="font-racing italic font-bold text-sm text-white">${d.pilot}</span>
                ${d.nickname ? `<span class="hidden sm:inline font-mono text-[10px] text-slate-500">[${d.nickname}]</span>` : ""}
              </div>
            </td>
            <td class="py-3 px-3 text-center font-mono text-xs whitespace-nowrap">${thisRaceHtml}</td>
            <td class="hidden sm:table-cell py-3 px-2 text-center font-mono text-xs text-amber-300 font-bold">${d.wins}</td>
            <td class="hidden sm:table-cell py-3 px-2 text-center font-mono text-xs text-cyan-300 font-bold">${d.podiums}</td>
            <td class="hidden md:table-cell py-3 px-2 text-center font-mono text-xs text-slate-300">${d.poles}</td>
            <td class="py-3 px-3 text-right font-mono text-xs whitespace-nowrap">${idx === 0 ? '<span class="text-amber-300 font-bold">LİDER</span>' : `<span class="text-slate-400">-${leaderPts - d.points}p</span>`}</td>
            <td class="py-3 pl-2 pr-4 text-right font-racing font-black text-base text-white tnum">${d.points}</td>
          </tr>
        `;
      }).join("");

      tableHtml = `
        <table class="w-full border-collapse career-table">
          <thead>
            <tr>
              <th class="text-left pl-4 w-10">#</th>
              <th class="text-center w-10">Δ</th>
              <th class="text-left">PİLOT</th>
              <th class="text-center">BU YARIŞ</th>
              <th class="hidden sm:table-cell text-center">GALİBİYET</th>
              <th class="hidden sm:table-cell text-center">PODYUM</th>
              <th class="hidden md:table-cell text-center">POLE</th>
              <th class="text-right pr-3">FARK</th>
              <th class="text-right pr-4">PUAN</th>
            </tr>
          </thead>
          <tbody>${dRows}</tbody>
        </table>
      `;
    }

    container.innerHTML = `
      <div class="space-y-4">
        <div class="panel-obsidian rounded-2xl p-4 space-y-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex flex-wrap items-center gap-2">
              <select onchange="window.F1TRApp.setWeeklySeason(this.value)" class="f1-input !w-auto text-xs font-bold">
                ${seasons.map(s => `<option value="${s}" ${s === weeklySeason ? 'selected' : ''}>${s}</option>`).join("")}
              </select>

              <div class="flex items-center gap-1">
                <button onclick="window.F1TRApp.stepWeeklyRace(-1)" ${weeklyRaceIdx <= 0 ? 'disabled' : ''} class="w-8 h-9 rounded-xl bg-white/[0.07] hover:bg-white/15 disabled:opacity-30 text-xs font-bold text-white">◀</button>
                <select onchange="window.F1TRApp.setWeeklyRace(Number(this.value))" class="f1-input !w-auto text-xs font-mono font-bold text-cyan-200">
                  ${races.map((r, i) => `<option value="${i}" ${i === weeklyRaceIdx ? 'selected' : ''}>${i + 1}. Yarış — ${r.raceName}</option>`).join("")}
                </select>
                <button onclick="window.F1TRApp.stepWeeklyRace(1)" ${weeklyRaceIdx >= races.length - 1 ? 'disabled' : ''} class="w-8 h-9 rounded-xl bg-white/[0.07] hover:bg-white/15 disabled:opacity-30 text-xs font-bold text-white">▶</button>
              </div>

              <div class="inline-flex p-1 rounded-xl bg-black/50 border border-white/10">
                <button onclick="window.F1TRApp.setWeeklyViewMode('wdc')" class="px-3 py-1 rounded-lg text-xs font-racing font-bold transition ${weeklyViewMode === 'wdc' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'}">Pilotlar (WDC)</button>
                <button onclick="window.F1TRApp.setWeeklyViewMode('wcc')" class="px-3 py-1 rounded-lg text-xs font-racing font-bold transition ${weeklyViewMode === 'wcc' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'}">Takımlar (WCC)</button>
              </div>
            </div>

            <button onclick="window.F1TRApp.exportNodePng('weeklyExportArea', 'F1TR_${weeklySeason}_H${weeklyRaceIdx + 1}')" class="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-racing text-xs font-bold uppercase tracking-wider shadow">📸 Anlık Tabloyu PNG İndir</button>
          </div>

          <div class="flex items-center justify-between text-[10px] font-mono">
            <span class="text-cyan-400 font-bold uppercase tracking-[0.16em]">SEZON TAKVİMİ • YARIŞ SEÇ</span>
            <span class="text-slate-400 hidden sm:inline">İstediğin GP kartına tıkla → o yarış sonundaki tabloyu gör</span>
          </div>

          <div class="relative flex items-center gap-1.5">
            <button onclick="const el=document.getElementById('weeklyGpStrip'); if(el) el.scrollBy({left:-320,behavior:'smooth'});"
                    class="hidden sm:flex w-8 h-16 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 items-center justify-center text-slate-200 shrink-0 transition" title="Sola Kaydır">◀</button>
            <div id="weeklyGpStrip" class="flex-1 flex items-stretch gap-2.5 overflow-x-auto gp-strip-scroll pb-2.5">
              ${gpCardsHtml}
            </div>
            <button onclick="const el=document.getElementById('weeklyGpStrip'); if(el) el.scrollBy({left:320,behavior:'smooth'});"
                    class="hidden sm:flex w-8 h-16 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 items-center justify-center text-slate-200 shrink-0 transition" title="Sağa Kaydır">▶</button>
          </div>
        </div>

        <div id="weeklyExportArea" class="career-table-wrap">
          <div class="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3.5">
              ${renderGpFlagImg(selectedRace.raceName, "w-11 h-7 rounded-md object-cover border border-white/20 shadow shrink-0")}
              <div>
                <div class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-400">${weeklySeason.toUpperCase()} • ${weeklyRaceIdx + 1}. YARIŞ SONU ${weeklyViewMode === 'wcc' ? 'TAKIMLAR (WCC)' : 'PİLOTLAR (WDC)'} TABLOSU</div>
                <h2 class="font-racing italic font-black text-xl sm:text-2xl uppercase text-white leading-tight">${(selectedRace.raceName || "").toUpperCase()} SONRASI</h2>
              </div>
            </div>
            <span class="px-3 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/30 font-mono text-xs font-bold text-cyan-300">${weeklyRaceIdx + 1} / ${races.length} Yarış</span>
          </div>

          <div class="px-5 py-3 bg-black/35 border-b border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div class="flex items-center justify-between sm:justify-start gap-2">
              <span class="font-mono text-[10px] uppercase text-amber-300 font-bold">🏆 YARIŞ KAZANANI</span>
              <span class="font-racing italic font-bold text-sm text-white">${winner}</span>
            </div>
            <div class="flex items-center justify-between sm:justify-center gap-2">
              <span class="font-mono text-[10px] uppercase text-orange-300 font-bold">⚡ POLE POZİSYONU</span>
              <span class="font-racing italic font-bold text-sm text-white">${pole}</span>
            </div>
            <div class="flex items-center justify-between sm:justify-end gap-2">
              <span class="font-mono text-[10px] uppercase text-purple-300 font-bold">🟣 EN HIZLI TUR (EHT)</span>
              <span class="font-racing italic font-bold text-sm text-white">${fl}</span>
            </div>
          </div>

          <div class="overflow-x-auto">${tableHtml}</div>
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
              ${isChamp ? window.renderChampBadge("ŞAMP", "", "!text-[9px] !px-2 !py-0.5") : `<span class="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[9.5px] text-slate-300">P${item.rank}</span>`}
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
                    ${overall.titleCount ? window.renderChampBadge(overall.titleCount > 1 ? `${overall.titleCount}× ŞAMPİYON` : "ŞAMPİYON") : ""}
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

  function normalizeTrackKey(raceName) {
    let n = (raceName || "").trim();
    n = n.replace(/\s*sprint$/i, "").trim();
    return n || "Bilinmeyen Pist";
  }

  function renderTrackKings(container) {
    const races = (stateData.races || []).filter(r => r.scoring !== "none");
    const trackMap = {};

    races.forEach(r => {
      const key = normalizeTrackKey(r.raceName);
      if (!trackMap[key]) {
        trackMap[key] = { name: key, raceCount: 0, seasons: new Set(), drivers: {} };
      }
      trackMap[key].raceCount++;
      trackMap[key].seasons.add(r.season);

      const singleSt = window.F1TREngine.computeStandings(Object.assign({}, stateData, { races: [r], rosterPoints: {}, pointAdjustments: [] }), r.season);
      (singleSt.drivers || []).forEach(d => {
        if (!trackMap[key].drivers[d.pilot]) {
          trackMap[key].drivers[d.pilot] = {
            pilot: d.pilot,
            team: d.currentTeam || "",
            points: 0,
            wins: 0,
            podiums: 0,
            races: 0
          };
        }
        const entry = trackMap[key].drivers[d.pilot];
        entry.points += d.points || 0;
        entry.wins += d.wins || 0;
        entry.podiums += d.podiums || 0;
        entry.races += d.races || 0;
        if (d.currentTeam) entry.team = d.currentTeam;
      });
    });

    const tracks = Object.values(trackMap).map(t => {
      const lb = Object.values(t.drivers)
        .filter(d => d.points > 0)
        .sort((a, b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums);
      return {
        name: t.name,
        raceCount: t.raceCount,
        seasons: Array.from(t.seasons),
        king: lb[0] || null,
        top3: lb.slice(0, 3)
      };
    }).filter(t => t.king).sort((a, b) => b.raceCount - a.raceCount || a.name.localeCompare(b.name, "tr"));

    // Overall Track Kings Crown Count (who is King of the most tracks?)
    const crownCounts = {};
    tracks.forEach(t => {
      if (!t.king) return;
      if (!crownCounts[t.king.pilot]) crownCounts[t.king.pilot] = { pilot: t.king.pilot, team: t.king.team, tracks: [] };
      crownCounts[t.king.pilot].tracks.push(t.name.replace(/\s*GP$/i, ""));
    });
    const topCrownHolders = Object.values(crownCounts).sort((a, b) => b.tracks.length - a.tracks.length).slice(0, 5);

    const q = (trackKingsQuery || "").toLocaleLowerCase("tr-TR").trim();
    const visibleTracks = q
      ? tracks.filter(t => t.name.toLocaleLowerCase("tr-TR").includes(q) || t.top3.some(d => d.pilot.toLocaleLowerCase("tr-TR").includes(q)))
      : tracks;

    const cardsHtml = visibleTracks.map(t => {
      const k = t.king;
      const ktm = window.getTeamMeta(k.team);
      const medals = ["🥇", "🥈", "🥉"];

      return `
        <div class="panel-obsidian rounded-2xl p-4 sm:p-5 space-y-3.5 border border-white/10 hover:border-amber-400/45 transition flex flex-col justify-between">
          <div class="space-y-3">
            <!-- Track Header -->
            <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
              <div class="flex items-center gap-2.5 min-w-0">
                ${renderGpFlagImg(t.name, "w-8 h-5 rounded object-cover border border-white/20 shrink-0")}
                <div class="min-w-0">
                  <h3 class="font-racing italic font-black text-base sm:text-lg text-white uppercase truncate">${t.name}</h3>
                  <div class="font-mono text-[10px] text-slate-400">${t.raceCount} Yarış • ${getGpCountryInfo(t.name).country}</div>
                </div>
              </div>
              <span class="px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/40 font-mono text-[9.5px] font-black text-amber-300 shrink-0">👑 KRAL</span>
            </div>

            <!-- #1 Track King Spotlight -->
            <div onclick="window.F1TRApp.openPilotProfile('${k.pilot}')" class="cursor-pointer king-crown-box rounded-xl p-3 flex items-center justify-between gap-2 hover:brightness-110 transition">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border" style="background:${ktm.logoBg};border-color:${ktm.color}66;">
                  ${window.renderTeamLogoImg(k.team, "h-4 w-auto max-w-[22px] object-contain shrink-0")}
                </div>
                <div class="min-w-0">
                  <div class="font-mono text-[9px] font-black uppercase tracking-[0.16em] text-amber-300">👑 PİSTİN KRALI</div>
                  <div class="font-racing italic font-black text-lg text-white truncate">${k.pilot}</div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-racing font-black text-2xl text-amber-300 leading-none tnum">${k.points}<span class="text-xs ml-0.5">p</span></div>
                <div class="font-mono text-[9.5px] text-slate-300 mt-0.5">${k.wins}G • ${k.podiums}P</div>
              </div>
            </div>

            <!-- Top 3 Leaderboard -->
            <div class="space-y-1.5">
              ${t.top3.map((d, idx) => {
                const tm = window.getTeamMeta(d.team);
                return `
                  <div onclick="window.F1TRApp.openPilotProfile('${d.pilot}')" class="cursor-pointer flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/40 hover:bg-white/[0.06] border border-white/[0.05] transition">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="text-xs w-5 text-center shrink-0">${medals[idx]}</span>
                      <span class="w-1 h-4 rounded-full shrink-0" style="background:${tm.color};"></span>
                      <span class="font-racing italic font-bold text-sm ${idx === 0 ? 'text-amber-300' : 'text-white'} truncate">${d.pilot}</span>
                    </div>
                    <div class="font-mono text-xs font-bold shrink-0 tnum ${idx === 0 ? 'text-amber-300' : 'text-slate-300'}">${d.points}p</div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Header -->
        <div class="panel-obsidian rounded-2xl p-5 border-l-4 border-l-amber-400 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">F1TR TÜM ZAMANLAR • PİST BAZLI LİDERLİK</div>
            <h2 class="font-racing italic font-black text-2xl sm:text-3xl uppercase text-white mt-0.5">👑 PİST KRALLARI</h2>
          </div>
          <div class="flex items-center gap-2 w-full sm:w-auto">
            <input type="text" value="${trackKingsQuery}" oninput="window.F1TRApp.setTrackKingsQuery(this.value)"
                   placeholder="Pist veya pilot ara..." class="f1-input text-xs sm:w-56">
          </div>
        </div>

        <!-- En Çok Pist Kralı Olanlar -->
        ${topCrownHolders.length ? `
          <div class="panel-obsidian rounded-2xl p-4 space-y-2.5">
            <div class="font-racing text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">🏆 EN ÇOK PİSTİN KRALI OLAN PİLOTLAR</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              ${topCrownHolders.map((c, i) => `
                <div onclick="window.F1TRApp.openPilotProfile('${c.pilot}')" class="cursor-pointer p-3 rounded-xl bg-black/45 hover:bg-white/[0.06] border ${i === 0 ? 'border-amber-400/50' : 'border-white/10'} transition">
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-racing italic font-bold text-sm text-white truncate">${c.pilot}</span>
                    <span class="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono text-[10px] font-black shrink-0">👑 ${c.tracks.length}</span>
                  </div>
                  <div class="font-mono text-[9.5px] text-slate-400 truncate mt-1" title="${c.tracks.join(', ')}">${c.tracks.join(" • ")}</div>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <!-- Track Cards Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${cardsHtml || `<div class="col-span-full panel-obsidian rounded-2xl p-10 text-center text-slate-400">Eşleşen pist veya pilot bulunamadı.</div>`}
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
    else if (activeTab === "minilig") renderMiniLig(main);
    else if (activeTab === "champions") renderChampions(main);
    else if (activeTab === "trackkings") renderTrackKings(main);
    else if (activeTab === "news") window.F1TRNews.renderView(main, stateData);
    else if (activeTab === "sim") { if (window.F1TRSim) window.F1TRSim.renderView(main, stateData); }
    else if (activeTab === "live") window.F1TRLive.renderView(main, stateData);
    else if (activeTab === "admin") {
      if (!adminUnlocked) {
        openAdmin("season");
        return;
      }
      if (window.F1TRAdmin) window.F1TRAdmin.renderView(main, stateData);
    }
  }

  let cdInterval = null;
  function updateCountdownBanner() {
    const bar = document.getElementById("countdownBanner");
    const titleEl = document.getElementById("cdTitleText");
    const timerEl = document.getElementById("cdTimerText");
    if (!bar || !titleEl || !timerEl) return;
    const cd = stateData.meta && stateData.meta.countdown;
    if (!cd || !cd.enabled || !cd.target) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    titleEl.textContent = cd.title || "SONRAKİ YARIŞ";
    const diff = new Date(cd.target).getTime() - Date.now();
    if (isNaN(diff) || diff <= 0) {
      timerEl.textContent = "YARIŞ BAŞLADI! 🏁";
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    timerEl.innerHTML = [
      { v: String(d).padStart(2, "0"), l: "GÜN" },
      { v: String(h).padStart(2, "0"), l: "SAAT" },
      { v: String(m).padStart(2, "0"), l: "DAK" },
      { v: String(s).padStart(2, "0"), l: "SAN" }
    ].map((u, i) => `
      <div class="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#031618]/85 border border-teal-400/40 shadow-[0_0_16px_rgba(20,184,166,0.18)] text-center min-w-[58px] sm:min-w-[68px]">
        <div class="font-racing font-black text-xl sm:text-3xl ${i === 3 ? 'text-amber-300' : 'text-teal-300'} leading-none tnum">${u.v}</div>
        <div class="font-mono text-[8.5px] sm:text-[9.5px] font-bold tracking-[0.16em] text-slate-300/80 mt-0.5">${u.l}</div>
      </div>
    `).join('<span class="font-racing font-black text-lg sm:text-2xl text-amber-400/75">:</span>');
  }
  if (!cdInterval) cdInterval = setInterval(updateCountdownBanner, 1000);

  function renderAll() {
    updateCountdownBanner();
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
    setWeeklySeason(s) { weeklySeason = s; weeklyRaceIdx = -1; renderCurrentTab(); },
    setWeeklyRace(idx) { weeklyRaceIdx = idx; renderCurrentTab(); },
    stepWeeklyRace(delta) {
      const races = getChronologicalSeasonRaces(weeklySeason);
      const next = weeklyRaceIdx + delta;
      if (next >= 0 && next < races.length) { weeklyRaceIdx = next; renderCurrentTab(); }
    },
    setWeeklyViewMode(m) { weeklyViewMode = m; renderCurrentTab(); },
    setTrackKingsQuery(q) { trackKingsQuery = q; renderCurrentTab(); },
    setH2HMode(m) { h2hMode = m; renderCurrentTab(); },
    setMiniLig(k) { miniLigKey = k; renderCurrentTab(); },
    setMiniLigSub(s) { miniLigSub = s; renderCurrentTab(); },
    exportNodePng(id, filename) {
      const node = document.getElementById(id);
      if (!node || typeof htmlToImage === "undefined") { toast("PNG motoru hazır değil."); return; }
      toast("HD PNG hazırlanıyor...");
      htmlToImage.toPng(node, { pixelRatio: 2, backgroundColor: "#07080C", cacheBust: true }).then(url => {
        const a = document.createElement("a");
        a.download = filename + ".png";
        a.href = url;
        a.click();
        toast("PNG indirildi!");
      }).catch(() => toast("PNG oluşturulurken hata oluştu."));
    },
    addChampionCard() {
      if (!adminUnlocked) { openAdmin("season"); return; }
      const season = prompt("Sezon veya Turnuva adı (örn: Beşinci Sezon):");
      if (!season || !season.trim()) return;
      const driver = prompt("WDC Pilot Şampiyonu (örn: @xyreus1):");
      if (!driver || !driver.trim()) return;
      const team = prompt("WCC Takım Şampiyonu (yoksa boş bırak, örn: Williams):") || "";
      const note = prompt("Alt not / söz (opsiyonel):") || "";
      if (!stateData.champions) stateData.champions = [];
      stateData.champions.push({ season: season.trim(), driver: driver.trim(), team: team.trim(), note: note.trim() });
      saveData();
      renderCurrentTab();
      toast("Yeni şampiyon müzeye eklendi ve Firebase'e kaydedildi!");
    },
    editChampionCard(idx) {
      if (!adminUnlocked) { openAdmin("season"); return; }
      const c = (stateData.champions || [])[idx];
      if (!c) return;
      const driver = prompt("WDC Pilot Şampiyonu:", c.driver);
      if (driver === null) return;
      const team = prompt("WCC Takım Şampiyonu (boş bırakılabilir):", c.team || "");
      if (team === null) return;
      const note = prompt("Alt not / söz:", c.note || "");
      if (note === null) return;
      c.driver = driver.trim();
      c.team = team.trim();
      c.note = note.trim();
      saveData();
      renderCurrentTab();
      toast("Şampiyon kartı güncellendi ve Firebase'e kaydedildi!");
    },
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
        this.closeModal();
        activeTab = "admin";
        renderCurrentTab();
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
    getStateData() { return stateData; },
    refreshView() { renderCurrentTab(); },
    toast,
    commitAdminChange(msg) {
      saveData();
      renderAll();
      if (msg) toast(msg);
    },
    exportStandingsPng
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  window.F1TRApp.init();
});
