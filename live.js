/* ==========================================================================
   F1TR Canlı Yarış — Pit Duvarı (YouTube + Tur Grafiği + Spoiler Senkronu)
   Firebase Realtime DB REST + Yerel Moderatör Paneli + Demo Simülatörü
   ========================================================================== */

window.F1TRLive = (function() {
  const LIVE_STORAGE_KEY = "f1tr_live_state_v2";
  let pollTimer = null;
  let demoTimer = null;
  let delayTimers = [];
  let selectedDriver = "@xyreus1";
  let spoilerDelaySec = 0;
  let pendingQueue = [];

  function defaultLiveState(data) {
    const latestSeason = window.F1TREngine.getSeasonsList(data)[0] || "Dördüncü Sezon";
    const roster = (data.rosters && data.rosters[latestSeason]) ? Object.entries(data.rosters[latestSeason]) : [];
    const order = roster.slice(0, 20).map(([pilot, team], i) => ({
      pilot, team, grid: i + 1, status: "RUN", tyre: i % 3 === 0 ? "S" : (i % 3 === 1 ? "M" : "H")
    }));
    const lapHistory = order.length ? [{ lap: 0, order: order.map(x => x.pilot) }] : [];
    return {
      active: false,
      season: latestSeason,
      raceName: "5. Sezon All-Star — Açılış GP",
      youtubeId: "",
      currentLap: 0,
      totalLaps: 28,
      trackStatus: "GREEN", // GREEN, SC, VSC, RED, FINISH
      order,
      lapHistory,
      updatedAt: Date.now()
    };
  }

  function loadLiveState(data) {
    try {
      const raw = localStorage.getItem(LIVE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.order) && parsed.order.length) return parsed;
      }
    } catch (e) {}
    return defaultLiveState(data);
  }

  function saveLiveState(state, firebaseUrl) {
    state.updatedAt = Date.now();
    try { localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    if (firebaseUrl) {
      const base = firebaseUrl.replace(/\/+$/, "");
      fetch(`${base}/live.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      }).catch(() => {});
    }
  }

  function extractYouTubeId(input) {
    if (!input) return "";
    const s = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    const patterns = [
      /(?:v=|\/live\/|youtu\.be\/|\/embed\/)([a-zA-Z0-9_-]{11})/
    ];
    for (const re of patterns) {
      const m = s.match(re);
      if (m) return m[1];
    }
    return "";
  }

  function renderLapChartSvg(liveState, data) {
    const history = liveState.lapHistory || [];
    if (history.length < 2) {
      return `
        <div class="h-[260px] flex flex-col items-center justify-center text-center px-6 border border-dashed border-white/10 rounded-xl bg-black/25">
          <div class="text-xs font-racing uppercase tracking-[0.2em] text-slate-400">TUR BAZLI KONUM GRAFİĞİ HAZIR</div>
          <p class="text-xs text-slate-500 mt-1.5 max-w-md">Yarış başladığında ve moderatör her turu yayınladığında, 20 pilotun tur tur yükseliş ve düşüş çizgileri burada canlı olarak çizilecek. Hemen denemek için aşağıdaki <b>Demo Simülasyonunu</b> başlatabilirsin.</p>
        </div>
      `;
    }

    const drivers = liveState.order || [];
    const maxPos = Math.max(drivers.length, 20);
    const W = 760, H = 300, padL = 36, padR = 88, padT = 18, padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxIdx = history.length - 1;

    const xOf = idx => padL + (maxIdx === 0 ? 0 : (idx / maxIdx) * plotW);
    const yOf = pos => padT + ((pos - 1) / Math.max(maxPos - 1, 1)) * plotH;

    let gridLines = "";
    [1, 5, 10, 15, 20].filter(p => p <= maxPos).forEach(p => {
      const y = yOf(p).toFixed(1);
      gridLines += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="${p === 10 ? '4 4' : ''}"/>`;
      gridLines += `<text x="${padL - 8}" y="${Number(y) + 3}" text-anchor="end" fill="#64748B" font-size="9.5" font-family="Fira Code, monospace">P${p}</text>`;
    });

    const lapStep = Math.max(1, Math.ceil(history.length / 10));
    history.forEach((h, idx) => {
      if (idx % lapStep === 0 || idx === maxIdx) {
        const x = xOf(idx).toFixed(1);
        gridLines += `<text x="${x}" y="${H - 8}" text-anchor="middle" fill="#64748B" font-size="9.5" font-family="Fira Code, monospace">T${h.lap}</text>`;
      }
    });

    // Draw non-selected lines first, then selected driver on top
    const sortedForDraw = [...drivers].sort((a, b) => (a.pilot === selectedDriver ? 1 : b.pilot === selectedDriver ? -1 : 0));
    let paths = "";
    sortedForDraw.forEach(d => {
      const tm = window.getTeamMeta(d.team);
      const isSel = d.pilot === selectedDriver;
      const pts = [];
      history.forEach((h, idx) => {
        const pIdx = h.order.indexOf(d.pilot);
        if (pIdx !== -1) pts.push([xOf(idx), yOf(pIdx + 1)]);
      });
      if (pts.length < 2) return;
      const dAttr = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(" ");
      const strokeOpacity = isSel ? "1" : "0.28";
      const strokeW = isSel ? "3.2" : "1.4";
      paths += `<path d="${dAttr}" fill="none" stroke="${tm.color}" stroke-width="${strokeW}" stroke-opacity="${strokeOpacity}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer;" onclick="window.F1TRLive.selectDriver('${d.pilot}')"/>`;

      const lastPt = pts[pts.length - 1];
      if (isSel) {
        pts.forEach(pt => {
          paths += `<circle cx="${pt[0].toFixed(1)}" cy="${pt[1].toFixed(1)}" r="3.2" fill="${tm.color}" stroke="#07080C" stroke-width="1.2"/>`;
        });
        const label = (data.nicknames && data.nicknames[d.pilot]) || d.pilot.replace("@", "");
        paths += `<rect x="${(lastPt[0] + 6).toFixed(1)}" y="${(lastPt[1] - 9).toFixed(1)}" width="78" height="18" rx="4" fill="${tm.color}"/>`;
        paths += `<text x="${(lastPt[0] + 11).toFixed(1)}" y="${(lastPt[1] + 3.5).toFixed(1)}" fill="#07080C" font-size="9.5" font-weight="800" font-family="Chakra Petch, sans-serif">${label.slice(0, 10).toUpperCase()}</text>`;
      } else {
        paths += `<circle cx="${lastPt[0].toFixed(1)}" cy="${lastPt[1].toFixed(1)}" r="2" fill="${tm.color}" opacity="0.5"/>`;
      }
    });

    return `
      <div class="w-full overflow-x-auto">
        <svg viewBox="0 0 ${W} ${H}" class="w-full min-w-[560px] h-auto select-none">
          ${gridLines}
          ${paths}
        </svg>
      </div>
    `;
  }

  function renderView(container, data, onExportToRace) {
    const live = loadLiveState(data);
    const ytId = extractYouTubeId(live.youtubeId);
    const statusMap = {
      GREEN: { label: "YEŞİL BAYRAK", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35" },
      SC: { label: "GÜVENLİK ARACI", cls: "bg-amber-400/20 text-amber-300 border-amber-400/45" },
      VSC: { label: "SANAL GÜVENLİK ARACI", cls: "bg-amber-400/15 text-amber-200 border-amber-400/35" },
      RED: { label: "KIRMIZI BAYRAK", cls: "bg-red-600/25 text-red-300 border-red-500/45" },
      FINISH: { label: "DAMALI BAYRAK", cls: "bg-white/15 text-white border-white/30" }
    };
    const st = statusMap[live.trackStatus] || statusMap.GREEN;

    const timingRows = (live.order || []).map((entry, idx) => {
      const pos = idx + 1;
      const diff = (entry.grid || pos) - pos;
      const tm = window.getTeamMeta(entry.team);
      const nick = (data.nicknames && data.nicknames[entry.pilot]) || "";
      const isSel = entry.pilot === selectedDriver;
      const diffHtml = diff > 0
        ? `<span class="text-emerald-400 font-mono text-[10px] font-bold">▲${diff}</span>`
        : diff < 0
          ? `<span class="text-red-400 font-mono text-[10px] font-bold">▼${Math.abs(diff)}</span>`
          : `<span class="text-slate-600 font-mono text-[10px]">—</span>`;
      const tyreColor = entry.tyre === "S" ? "text-red-400 border-red-400/40" : entry.tyre === "M" ? "text-amber-300 border-amber-400/40" : "text-slate-200 border-white/30";
      const statusBadge = entry.status === "PIT"
        ? `<span class="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-bold">PİT</span>`
        : entry.status === "DNF"
          ? `<span class="px-1.5 py-0.5 rounded bg-red-600/25 text-red-300 text-[9px] font-bold">DNF</span>`
          : `<span class="w-5 h-5 rounded-full border ${tyreColor} inline-flex items-center justify-center text-[9.5px] font-mono font-bold">${entry.tyre || "M"}</span>`;

      return `
        <div onclick="window.F1TRLive.selectDriver('${entry.pilot}')"
             class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition ${isSel ? 'bg-white/10 ring-1 ring-white/25' : 'hover:bg-white/[0.04]'} ${entry.status === 'DNF' ? 'opacity-45' : ''}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-5 text-right font-mono text-xs font-bold ${pos <= 3 ? 'text-amber-300' : 'text-slate-400'}">${pos}</span>
            <span class="w-1 h-4 rounded-full shrink-0" style="background:${tm.color}"></span>
            <span class="text-xs font-bold text-slate-100 truncate">${entry.pilot}</span>
            ${nick ? `<span class="text-[9.5px] font-racing uppercase tracking-wider text-slate-500 hidden sm:inline">${nick}</span>` : ""}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${diffHtml}
            ${statusBadge}
          </div>
        </div>
      `;
    }).join("");

    const seasons = window.F1TREngine.getSeasonsList(data);
    const modRows = (live.order || []).map((entry, idx) => `
      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/[0.06]">
        <div class="flex items-center gap-2 min-w-0">
          <span class="font-mono text-[11px] font-bold text-slate-400 w-5">P${idx + 1}</span>
          <span class="text-xs font-semibold text-slate-100 truncate">${entry.pilot}</span>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button onclick="window.F1TRLive.moveDriver(${idx}, -1)" class="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold" title="Yukarı">▲</button>
          <button onclick="window.F1TRLive.moveDriver(${idx}, 1)" class="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold" title="Aşağı">▼</button>
          <button onclick="window.F1TRLive.cycleTyre(${idx})" class="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono font-bold text-amber-300" title="Lastik">${entry.tyre || "M"}</button>
          <button onclick="window.F1TRLive.cycleStatus(${idx})" class="px-1.5 py-0.5 rounded ${entry.status === 'DNF' ? 'bg-red-600/40 text-red-200' : entry.status === 'PIT' ? 'bg-cyan-500/30 text-cyan-200' : 'bg-white/10 text-slate-300'} text-[10px] font-bold">${entry.status}</button>
        </div>
      </div>
    `).join("");

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Top Status Bar -->
        <div class="panel-obsidian rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div class="flex items-center gap-3.5">
            <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-600/20 border border-red-500/40">
              <span class="w-2 h-2 rounded-full bg-red-500 live-dot"></span>
              <span class="font-racing text-[11px] font-bold tracking-[0.16em] text-red-300 uppercase">CANLI PİT DUVARI</span>
            </div>
            <div>
              <h2 class="font-racing text-lg sm:text-xl font-bold uppercase tracking-wide text-white">${live.raceName}</h2>
              <div class="text-xs text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                <span>${live.season}</span>
                <span>•</span>
                <span class="font-mono text-white font-semibold">TUR ${live.currentLap} / ${live.totalLaps}</span>
                <span class="px-2 py-0.5 rounded-full border text-[10px] font-racing font-bold tracking-wider ${st.cls}">${st.label}</span>
              </div>
            </div>
          </div>

          <!-- Spoiler Delay Sync Slider -->
          <div class="flex flex-wrap items-center gap-3 bg-black/35 border border-white/10 rounded-xl px-3.5 py-2.5">
            <div class="text-xs">
              <div class="font-racing text-[10px] uppercase tracking-[0.16em] text-amber-300 font-bold">SPOİLER KİLİDİ (YAYIN SENKRONU)</div>
              <div class="text-[11px] text-slate-400">YouTube gecikmesine göre tabloyu beklet</div>
            </div>
            <div class="flex items-center gap-2">
              <input type="range" min="0" max="20" step="1" value="${spoilerDelaySec}"
                     oninput="window.F1TRLive.setSpoilerDelay(this.value)"
                     class="w-24 accent-red-600 cursor-pointer">
              <span id="liveDelayLabel" class="font-mono text-xs font-bold text-white w-10 text-right">${spoilerDelaySec} sn</span>
            </div>
          </div>
        </div>

        <!-- Main Split: YouTube Stream + Live Timing Tower -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <!-- Left: YouTube Embed & Lap Chart -->
          <div class="lg:col-span-8 space-y-5">
            <div class="panel-obsidian rounded-2xl overflow-hidden">
              <div class="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between">
                <span class="font-racing text-xs font-bold uppercase tracking-[0.16em] text-slate-300">YOUTUBE CANLI YAYIN</span>
                <span class="text-[11px] text-slate-500 font-mono">${ytId ? "BAĞLI • " + ytId : "YAYIN LİNKİ BEKLENİYOR"}</span>
              </div>
              ${ytId ? `
                <div class="relative w-full" style="padding-top:56.25%;">
                  <iframe class="absolute inset-0 w-full h-full"
                          src="https://www.youtube.com/embed/${ytId}?autoplay=0&rel=0"
                          title="F1TR Canlı Yayın" frameborder="0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
                </div>
              ` : `
                <div class="p-8 sm:p-12 text-center bg-black/40">
                  <div class="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-red-600/15 border border-red-500/30 text-red-400 mb-3 text-xl">▶</div>
                  <h3 class="font-racing text-base font-bold uppercase tracking-wider text-white">YouTube Canlı Yayın Ekranı</h3>
                  <p class="text-xs text-slate-400 max-w-md mx-auto mt-1.5">Aşağıdaki <b>Pit Duvarı Moderatör Paneli</b>'nden YouTube canlı yayın linkini veya video ID'sini yapıştırdığın an yayın doğrudan burada açılır.</p>
                </div>
              `}
            </div>

            <!-- Lap-by-Lap Position Chart -->
            <div class="panel-obsidian rounded-2xl p-4 sm:p-5">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 class="font-racing text-sm font-bold uppercase tracking-[0.15em] text-white">CANLI TUR GRAFİĞİ (LAP CHART)</h3>
                  <p class="text-[11px] text-slate-400">İstediğin pilota tıkla — başlangıçtan son tura kadar pistteki tırmanışını anlık izle</p>
                </div>
                <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] font-mono text-slate-300">Seçili: <b class="text-white">${selectedDriver}</b></span>
              </div>
              ${renderLapChartSvg(live, data)}
            </div>
          </div>

          <!-- Right: Live Timing Tower -->
          <div class="lg:col-span-4 panel-obsidian rounded-2xl p-4 flex flex-col">
            <div class="flex items-center justify-between pb-3 mb-2 border-b border-white/[0.07]">
              <div>
                <h3 class="font-racing text-sm font-bold uppercase tracking-[0.16em] text-white">CANLI SIRALAMA</h3>
                <p class="text-[10.5px] text-slate-500">Takip etmek için pilota tıkla</p>
              </div>
              <span class="font-mono text-xs font-bold text-amber-300">TUR ${live.currentLap}/${live.totalLaps}</span>
            </div>
            <div class="space-y-1 overflow-y-auto max-h-[590px] pr-1">
              ${timingRows}
            </div>
          </div>
        </div>

        <!-- Moderator Control Panel (Collapsible) -->
        <details class="panel-obsidian rounded-2xl overflow-hidden" open>
          <summary class="px-5 py-4 cursor-pointer flex flex-wrap items-center justify-between gap-2 bg-white/[0.02] hover:bg-white/[0.04] transition select-none">
            <div class="flex items-center gap-2.5">
              <span class="px-2 py-0.5 rounded bg-red-600/25 border border-red-500/40 text-red-300 font-racing text-[10px] font-bold tracking-widest uppercase">MOD PANELİ</span>
              <span class="font-racing text-sm font-bold uppercase tracking-wider text-white">Canlı Yarış Yönetimi & F1 Manager Tur Kontrolü</span>
            </div>
            <span class="text-xs text-slate-400">Yarış esnasında tur yayınla • Demo test et</span>
          </summary>

          <div class="p-5 border-t border-white/[0.07] space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">YouTube Yayın URL / ID</label>
                <input id="liveYtInput" type="text" value="${live.youtubeId || ''}" placeholder="https://youtube.com/live/..." class="f1-input">
              </div>
              <div>
                <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Yarış Adı</label>
                <input id="liveRaceNameInput" type="text" value="${live.raceName}" class="f1-input">
              </div>
              <div>
                <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Sezon Kadrosu</label>
                <select id="liveSeasonSelect" onchange="window.F1TRLive.loadRosterIntoLive(this.value)" class="f1-input">
                  ${seasons.map(s => `<option value="${s}" ${s === live.season ? 'selected' : ''}>${s}</option>`).join("")}
                </select>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Toplam Tur</label>
                  <input id="liveTotalLapsInput" type="number" min="1" max="100" value="${live.totalLaps}" class="f1-input font-mono">
                </div>
                <div>
                  <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">Bayrak</label>
                  <select id="liveFlagSelect" class="f1-input">
                    <option value="GREEN" ${live.trackStatus==='GREEN'?'selected':''}>Yeşil</option>
                    <option value="SC" ${live.trackStatus==='SC'?'selected':''}>SC</option>
                    <option value="VSC" ${live.trackStatus==='VSC'?'selected':''}>VSC</option>
                    <option value="RED" ${live.trackStatus==='RED'?'selected':''}>Kırmızı</option>
                    <option value="FINISH" ${live.trackStatus==='FINISH'?'selected':''}>Bitiş</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2.5 pt-1">
              <button onclick="window.F1TRLive.applyHeaderSettings()" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition">Ayarları Kaydet</button>
              <button onclick="window.F1TRLive.publishNextLap()" class="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-racing font-bold uppercase tracking-wider text-white shadow-lg transition">✓ Turu Yayınla (Tur ${live.currentLap + 1})</button>
              <button onclick="window.F1TRLive.toggleDemo()" class="px-3.5 py-2 rounded-xl ${demoTimer ? 'bg-amber-400 text-slate-950' : 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30'} text-xs font-bold transition">${demoTimer ? '⏹ Demo Durdur' : '⚡ Demo Yarış Simülasyonu'}</button>
              <button onclick="window.F1TRLive.resetLive()" class="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 transition">Sıfırla</button>
              <button onclick="window.F1TRLive.exportFinalToArchive()" class="ml-auto px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 hover:bg-emerald-500/30 text-xs font-bold text-emerald-200 transition">🏁 Son Turu Sezon Arşivine Aktar</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2">
              ${modRows}
            </div>
          </div>
        </details>
      </div>
    `;
  }

  function refresh() {
    if (window.F1TRApp && window.F1TRApp.getActiveTab() === "live") {
      window.F1TRApp.renderCurrentTab();
    }
  }

  function getAppData() { return window.F1TRApp.getData(); }
  function getFbUrl() { return (getAppData().meta && getAppData().meta.firebaseUrl) || ""; }

  return {
    renderView,
    selectDriver(pilot) {
      selectedDriver = pilot;
      refresh();
    },
    setSpoilerDelay(val) {
      spoilerDelaySec = Number(val) || 0;
      const lbl = document.getElementById("liveDelayLabel");
      if (lbl) lbl.textContent = spoilerDelaySec + " sn";
    },
    applyHeaderSettings() {
      const data = getAppData();
      const live = loadLiveState(data);
      live.youtubeId = (document.getElementById("liveYtInput")?.value || "").trim();
      live.raceName = (document.getElementById("liveRaceNameInput")?.value || live.raceName).trim();
      live.totalLaps = Math.max(1, Number(document.getElementById("liveTotalLapsInput")?.value) || 28);
      live.trackStatus = document.getElementById("liveFlagSelect")?.value || "GREEN";
      saveLiveState(live, getFbUrl());
      window.F1TRApp.toast("Canlı yayın ayarları güncellendi.");
      refresh();
    },
    loadRosterIntoLive(season) {
      const data = getAppData();
      const live = loadLiveState(data);
      const entries = Object.entries((data.rosters && data.rosters[season]) || {});
      live.season = season;
      if (entries.length) {
        live.order = entries.slice(0, 20).map(([pilot, team], i) => ({
          pilot, team, grid: i + 1, status: "RUN", tyre: i % 3 === 0 ? "S" : (i % 3 === 1 ? "M" : "H")
        }));
        live.currentLap = 0;
        live.lapHistory = [{ lap: 0, order: live.order.map(x => x.pilot) }];
      }
      saveLiveState(live, getFbUrl());
      refresh();
    },
    moveDriver(idx, delta) {
      const data = getAppData();
      const live = loadLiveState(data);
      const target = idx + delta;
      if (target < 0 || target >= live.order.length) return;
      const tmp = live.order[idx];
      live.order[idx] = live.order[target];
      live.order[target] = tmp;
      saveLiveState(live, getFbUrl());
      refresh();
    },
    cycleTyre(idx) {
      const data = getAppData();
      const live = loadLiveState(data);
      const seq = ["S", "M", "H", "I", "W"];
      const cur = live.order[idx].tyre || "M";
      live.order[idx].tyre = seq[(seq.indexOf(cur) + 1) % seq.length];
      saveLiveState(live, getFbUrl());
      refresh();
    },
    cycleStatus(idx) {
      const data = getAppData();
      const live = loadLiveState(data);
      const seq = ["RUN", "PIT", "DNF"];
      const cur = live.order[idx].status || "RUN";
      live.order[idx].status = seq[(seq.indexOf(cur) + 1) % seq.length];
      saveLiveState(live, getFbUrl());
      refresh();
    },
    publishNextLap() {
      const data = getAppData();
      const live = loadLiveState(data);
      live.active = true;
      live.currentLap = (live.currentLap || 0) + 1;
      if (!live.lapHistory || !live.lapHistory.length) {
        live.lapHistory = [{ lap: 0, order: live.order.map(x => x.pilot) }];
      }
      live.lapHistory.push({ lap: live.currentLap, order: live.order.map(x => x.pilot) });
      saveLiveState(live, getFbUrl());
      window.F1TRApp.toast(`Tur ${live.currentLap} canlı grafiğe işlendi.`);
      refresh();
    },
    toggleDemo() {
      if (demoTimer) {
        clearInterval(demoTimer);
        demoTimer = null;
        refresh();
        return;
      }
      window.F1TRApp.toast("Demo yarış simülasyonu başladı (her 2 sn bir tur)!");
      demoTimer = setInterval(() => {
        const data = getAppData();
        const live = loadLiveState(data);
        if (live.currentLap >= live.totalLaps) {
          live.trackStatus = "FINISH";
          saveLiveState(live, "");
          clearInterval(demoTimer);
          demoTimer = null;
          refresh();
          return;
        }
        // Perform 2-3 realistic overtakes per lap
        for (let k = 0; k < 3; k++) {
          const i = Math.floor(Math.random() * (live.order.length - 1));
          const tmp = live.order[i];
          live.order[i] = live.order[i + 1];
          live.order[i + 1] = tmp;
        }
        live.active = true;
        live.currentLap += 1;
        live.lapHistory.push({ lap: live.currentLap, order: live.order.map(x => x.pilot) });
        saveLiveState(live, "");
        refresh();
      }, 2000);
      refresh();
    },
    resetLive() {
      if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
      const fresh = defaultLiveState(getAppData());
      saveLiveState(fresh, getFbUrl());
      window.F1TRApp.toast("Canlı yarış sıfırlandı.");
      refresh();
    },
    exportFinalToArchive() {
      const data = getAppData();
      const live = loadLiveState(data);
      const raceObj = {
        id: "race_" + Date.now(),
        season: live.season,
        raceName: live.raceName,
        scoring: "f1",
        pole: (live.lapHistory[0] && live.lapHistory[0].order[0]) || (live.order[0] && live.order[0].pilot) || "",
        fastestLap: (live.order[0] && live.order[0].pilot) || "",
        results: live.order.map(x => ({ pilot: x.pilot, dnf: x.status === "DNF", team: x.team })),
        qualifying: (live.lapHistory[0] ? live.lapHistory[0].order : live.order.map(x => x.pilot)).map(p => ({ pilot: p, dns: false }))
      };
      window.F1TRApp.addRaceRecord(raceObj);
      window.F1TRApp.toast(`${live.raceName} sonucu ${live.season} arşivine aktarıldı!`);
    },
    startFirebasePolling(firebaseUrl) {
      if (pollTimer) clearInterval(pollTimer);
      if (!firebaseUrl) return;
      const base = firebaseUrl.replace(/\/+$/, "");
      pollTimer = setInterval(async () => {
        try {
          const res = await fetch(`${base}/live.json`);
          if (!res.ok) return;
          const remote = await res.json();
          if (!remote || !remote.updatedAt) return;
          const local = loadLiveState(getAppData());
          if (remote.updatedAt > (local.updatedAt || 0)) {
            const applyFn = () => {
              localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(remote));
              refresh();
            };
            if (spoilerDelaySec > 0) {
              delayTimers.push(setTimeout(applyFn, spoilerDelaySec * 1000));
            } else {
              applyFn();
            }
          }
        } catch (e) {}
      }, 3000);
    }
  };
})();
