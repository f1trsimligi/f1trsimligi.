/* ==========================================================================
   F1TR OSM Tarzı Canlı Sıralama & Yarış Simülatörü (v2.9)
   - Sezon seçimine göre o sezonun GERÇEK takvimi (kronolojik)
   - Canlı Sıralama Seansı (Q1 -> Q2 -> Q3) + Canlı Tur Tur Yarış Akışı
   - Hız Kontrolü: 1x (Normal) • 3x (Hızlı Sar) • ⏭️ Sonuca Atla
   ========================================================================== */

window.F1TRSim = (function() {
  let simSeason = "Üçüncü Sezon";
  let simTrack = "";
  let simWeather = "dry"; // dry | mixed | wet | chaos

  // Live playback state (OSM style)
  let simTimer = null;
  let speedMult = 1; // 1 | 3
  let simRun = null; // { season, track, weather, frames: [...], frameIdx, pole, fl, done }

  const ALL_TRACKS = [
    "Bahreyn GP", "Suudi Arabistan GP", "Avustralya GP", "Japonya GP",
    "Çin GP", "Miami GP", "İmola GP", "Monaco GP", "Kanada GP",
    "İspanya GP", "Avusturya GP", "Silverstone GP", "Macaristan GP",
    "Belçika GP", "Monza GP", "Azerbaycan GP", "ABD GP",
    "Brezilya Sao Paulo GP", "Katar GP", "Abu Dhabi GP"
  ];

  const GP_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  const DNF_REASONS = ["Motor Arızası", "Bariyer Teması", "Vites Kutusu", "Start Kazası", "Lastik Patlaması", "Hidrolik Arıza"];

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function stopTimer() {
    if (simTimer) {
      clearTimeout(simTimer);
      simTimer = null;
    }
  }

  function getSeasonCalendar(data, seasonName) {
    if (!seasonName || seasonName === "ALL") return ALL_TRACKS.slice();
    const raw = (data.races || []).filter(r => r.season === seasonName && r.scoring !== "none");
    if (!raw.length) return ALL_TRACKS.slice();
    const first = (raw[0].raceName || "").toLocaleLowerCase("tr-TR");
    const last = (raw[raw.length - 1].raceName || "").toLocaleLowerCase("tr-TR");
    const ordered = (first.includes("bahreyn") || last.includes("abu dhabi")) ? raw.slice() : raw.slice().reverse();
    return ordered.map((r, i) => ({ label: `${i + 1}. ${r.raceName}`, name: r.raceName }));
  }

  function formatLapTime(sec) {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(3).padStart(6, "0");
    return `${m}:${s}`;
  }

  function buildSimulationFrames(data) {
    const st = window.F1TREngine.computeStandings(data, simSeason === "ALL" ? "ALL" : simSeason);
    let pool = (st.drivers || []).slice(0, 20);
    if (pool.length < 4) {
      pool = (window.F1TREngine.computeStandings(data, "ALL").drivers || []).slice(0, 20);
    }

    const chaosMult = simWeather === "chaos" ? 2.3 : simWeather === "wet" ? 1.65 : simWeather === "mixed" ? 1.3 : 1.0;
    const dnfChance = simWeather === "chaos" ? 0.20 : simWeather === "wet" ? 0.13 : simWeather === "mixed" ? 0.08 : 0.05;
    const baseLap = rand(76, 94);

    // Prepare racers
    const racers = pool.map(d => {
      const skill = d.races > 0 ? Math.max(1, 21 - d.avgFinish) : 8;
      return {
        pilot: d.pilot,
        team: d.currentTeam || (d.teams && d.teams[d.teams.length - 1]) || "Bağımsız",
        skill,
        q1Time: baseLap + rand(0.4, 2.2) - (skill * 0.045),
        q2Time: baseLap + rand(0.2, 1.8) - (skill * 0.055),
        q3Time: baseLap + rand(0.0, 1.4) - (skill * 0.065),
        grid: 1,
        score: 0,
        dnf: false,
        dnfLap: 999,
        dnfReason: "",
        pts: 0
      };
    });

    const frames = [];

    // --- PHASE 1: QUALIFYING (Q1 -> Q2 -> Q3) ---
    const q1Order = racers.slice().sort((a, b) => a.q1Time - b.q1Time);
    const q1Elim = q1Order.slice(15);
    frames.push({
      phase: "SIRALAMA • Q1",
      badge: "Q1 BİTTİ",
      progress: 12,
      headline: `⏱️ Q1 tamamlandı! ${q1Order[0].pilot} (${formatLapTime(q1Order[0].q1Time)}) ilk seansı lider kapattı.`,
      log: q1Elim.length
        ? `Q1'de elenenler: ${q1Elim.map(x => x.pilot).join(", ")}`
        : `Tüm pilotlar Q2'ye yükseldi.`,
      board: q1Order.map((r, i) => ({
        pos: i + 1, pilot: r.pilot, team: r.team,
        info: formatLapTime(r.q1Time),
        tag: i >= 15 ? "ELENDİ" : "Q2",
        tagCls: i >= 15 ? "text-red-400" : "text-emerald-400"
      }))
    });

    const q2Pool = q1Order.slice(0, 15).sort((a, b) => a.q2Time - b.q2Time);
    const q2Combined = [...q2Pool, ...q1Elim];
    const q2Elim = q2Pool.slice(10);
    frames.push({
      phase: "SIRALAMA • Q2",
      badge: "Q2 BİTTİ",
      progress: 24,
      headline: `⏱️ Q2'de tempo yükseldi! ${q2Pool[0].pilot} (${formatLapTime(q2Pool[0].q2Time)}) en hızlı turu attı.`,
      log: q2Elim.length
        ? `Q3 kapısından dönenler: ${q2Elim.map(x => x.pilot).join(", ")}`
        : `İlk 10 pilot Q3 mücadelesine çıkıyor.`,
      board: q2Combined.map((r, i) => ({
        pos: i + 1, pilot: r.pilot, team: r.team,
        info: i < 15 ? formatLapTime(r.q2Time) : "Q1",
        tag: i < 10 ? "Q3" : i < 15 ? "ELENDİ" : "Q1",
        tagCls: i < 10 ? "text-emerald-400" : i < 15 ? "text-red-400" : "text-slate-500"
      }))
    });

    const q3Pool = q2Pool.slice(0, 10).sort((a, b) => a.q3Time - b.q3Time);
    const finalGrid = [...q3Pool, ...q2Elim, ...q1Elim];
    finalGrid.forEach((r, idx) => { r.grid = idx + 1; });
    const polePilot = finalGrid[0];

    frames.push({
      phase: "SIRALAMA • Q3",
      badge: "POLE POZİSYONU",
      progress: 35,
      headline: `⚡ POLE POZİSYONU ${polePilot.pilot}! (${formatLapTime(polePilot.q3Time)})`,
      log: `İlk çizgi: P1 ${finalGrid[0].pilot} — P2 ${finalGrid[1] ? finalGrid[1].pilot : "—"}. Araçlar start gridine yerleşiyor!`,
      board: finalGrid.map((r, i) => ({
        pos: i + 1, pilot: r.pilot, team: r.team,
        info: i < 10 ? formatLapTime(r.q3Time) : (i < 15 ? "Q2" : "Q1"),
        tag: i === 0 ? "⚡ POLE" : `G:${i + 1}`,
        tagCls: i === 0 ? "text-amber-300 font-black" : "text-slate-400"
      }))
    });

    // --- PHASE 2: LIVE RACE (Laps 1, 10, 22, 34, 46, 57) ---
    // Initialize race scores from grid
    finalGrid.forEach((r, idx) => {
      r.score = (25 - idx) * 2.2;
      if (Math.random() < dnfChance) {
        r.dnfLap = [10, 22, 34, 46][Math.floor(Math.random() * 4)];
        r.dnfReason = DNF_REASONS[Math.floor(Math.random() * DNF_REASONS.length)];
      }
    });

    const checkpoints = [
      { lap: 1, prog: 48, title: "START & 1. TUR" },
      { lap: 10, prog: 60, title: "TUR 10 • İLK STİNT" },
      { lap: 22, prog: 72, title: "TUR 22 • PİT STOP PENCERESİ" },
      { lap: 34, prog: 83, title: "TUR 34 • ORTA BÖLÜM" },
      { lap: 46, prog: 92, title: "TUR 46 • SON 10 TUR" },
      { lap: 57, prog: 100, title: "TUR 57 • DAMALI BAYRAK" }
    ];

    let flPilot = null;

    checkpoints.forEach((cp, cIdx) => {
      const newDnfs = [];
      finalGrid.forEach(r => {
        if (!r.dnf && r.dnfLap <= cp.lap) {
          r.dnf = true;
          r.score = -999 + (cp.lap * 2);
          newDnfs.push(r);
        } else if (!r.dnf) {
          r.score += (r.skill * 0.35) + rand(-3.6 * chaosMult, 3.8 * chaosMult);
        }
      });

      const curOrder = finalGrid.slice().sort((a, b) => b.score - a.score);
      const leader = curOrder[0];
      const second = curOrder[1];
      const third = curOrder[2];
      const activeFinishers = curOrder.filter(x => !x.dnf);

      let headline = "";
      let log = "";

      if (cp.lap === 1) {
        headline = `🚦 IŞIKLAR SÖNDÜ! ${leader.pilot} ilk virajı lider döndü!`;
        log = `${second ? second.pilot : ""} ve ${third ? third.pilot : ""} hemen arkasında DRS mesafesinde.`;
      } else if (newDnfs.length > 0) {
        headline = `🟡 GÜVENLİK ARACI! ${newDnfs[0].pilot} (${newDnfs[0].dnfReason}) yarış dışı kaldı!`;
        log = `Farklar sıfırlandı! Lider ${leader.pilot} pit duvarıyla strateji konuşuyor.`;
      } else if (cp.lap === 22) {
        headline = `🔧 PİT STOPLAR BAŞLADI! ${leader.pilot} temiz bir pit sonrası liderliğini koruyor.`;
        log = `${second ? second.pilot : ""} undercut deniyor, pistte tempo çok yüksek!`;
      } else if (cp.lap === 46) {
        const flPool = activeFinishers.slice(0, Math.min(10, activeFinishers.length));
        flPilot = flPool[Math.floor(Math.random() * flPool.length)] || leader;
        headline = `🟣 EN HIZLI TUR ${flPilot.pilot}'DAN! Son turlarda nefesler tutuldu.`;
        log = `Liderlik mücadelesi: ${leader.pilot} vs ${second ? second.pilot : "—"}!`;
      } else if (cp.lap === 57) {
        if (!flPilot) flPilot = activeFinishers[0] || leader;
        headline = `🏁 DAMALI BAYRAK! ${leader.pilot} (${leader.team}) ${simTrack} ZAFERİNİ ALDI!`;
        log = `Podyum: 🥇 ${leader.pilot} • 🥈 ${second ? second.pilot : "—"} • 🥉 ${third ? third.pilot : "—"}`;
      } else {
        const bigGain = activeFinishers.slice().sort((a, b) => (b.grid - (curOrder.indexOf(b) + 1)) - (a.grid - (curOrder.indexOf(a) + 1)))[0];
        const gVal = bigGain ? (bigGain.grid - (curOrder.indexOf(bigGain) + 1)) : 0;
        headline = `🔥 ${leader.pilot} liderlikte tempoyu belirledi!`;
        log = gVal >= 2 ? `🚀 ${bigGain.pilot} +${gVal} sıra kazanarak P${curOrder.indexOf(bigGain) + 1} sırasına tırmandı.` : `Orta grupta DRS treni oluştu, geçişler peş peşe geliyor.`;
      }

      // Compute points on final frame
      const isFinal = cp.lap === 57;
      const board = curOrder.map((r, i) => {
        const pos = i + 1;
        const gain = r.grid - pos;
        let pts = 0;
        if (isFinal && !r.dnf) {
          pts = i < GP_PTS.length ? GP_PTS[i] : 0;
          if (flPilot && r.pilot === flPilot.pilot && i < 10) pts += 1;
        }
        return {
          pos,
          pilot: r.pilot,
          team: r.team,
          grid: r.grid,
          gain,
          dnf: r.dnf,
          dnfReason: r.dnfReason,
          pts,
          info: r.dnf ? r.dnfReason : (i === 0 ? "LİDER" : `+${(i * rand(0.6, 1.4)).toFixed(1)}s`),
          tag: r.dnf ? "DNF" : (isFinal ? (pts > 0 ? `+${pts}p` : "0p") : (gain > 0 ? `▲${gain}` : gain < 0 ? `▼${Math.abs(gain)}` : "-")),
          tagCls: r.dnf ? "text-red-400 font-bold" : (isFinal ? (pts > 0 ? "text-amber-300 font-black" : "text-slate-500") : (gain > 0 ? "text-emerald-400 font-bold" : gain < 0 ? "text-red-400 font-bold" : "text-slate-500"))
        };
      });

      frames.push({
        phase: cp.title,
        badge: isFinal ? "YARIŞ BİTTİ" : `TUR ${cp.lap}/57`,
        progress: cp.prog,
        headline,
        log,
        isFinal,
        board
      });
    });

    return {
      season: simSeason,
      track: simTrack,
      weather: simWeather,
      pole: polePilot ? polePilot.pilot : "—",
      fl: flPilot ? flPilot.pilot : "—",
      frames,
      frameIdx: 0,
      done: false
    };
  }

  function scheduleNextFrame() {
    stopTimer();
    if (!simRun || simRun.done) return;
    const delay = speedMult === 3 ? 650 : 1900;
    simTimer = setTimeout(() => {
      if (!simRun) return;
      if (simRun.frameIdx < simRun.frames.length - 1) {
        simRun.frameIdx++;
        if (simRun.frameIdx === simRun.frames.length - 1) simRun.done = true;
        window.F1TRApp.refreshView();
        if (!simRun.done) scheduleNextFrame();
      } else {
        simRun.done = true;
        window.F1TRApp.refreshView();
      }
    }, delay);
  }

  function renderView(container, data) {
    const seasons = window.F1TREngine.getSeasonsList(data);
    if (simSeason !== "ALL" && !seasons.includes(simSeason) && seasons.length) {
      simSeason = seasons[0];
    }

    const cal = getSeasonCalendar(data, simSeason);
    const trackNames = cal.map(c => typeof c === "string" ? c : c.name);
    if (!trackNames.includes(simTrack) && trackNames.length) {
      simTrack = trackNames[0];
    }

    const weatherLabels = {
      dry: "☀️ Güneşli",
      mixed: "⛅ Değişken",
      wet: "🌧️ Yağmurlu",
      chaos: "🟡 Kaos & SC"
    };

    let liveHtml = "";
    if (simRun) {
      const fr = simRun.frames[simRun.frameIdx];
      const historyLogs = simRun.frames.slice(0, simRun.frameIdx + 1).reverse();

      liveHtml = `
        <div class="space-y-4">
          <!-- OSM Style Live Match Header & Speed Controls -->
          <div class="panel-obsidian rounded-2xl p-4 sm:p-5 space-y-4 ${fr.isFinal ? 'border-amber-400/45' : 'border-emerald-400/35'}">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <span class="w-2 h-2 rounded-full ${fr.isFinal ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'}"></span>
                  <span class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] ${fr.isFinal ? 'text-amber-300' : 'text-emerald-400'}">${fr.phase} • ${simRun.season === 'ALL' ? 'ALL-STAR' : simRun.season}</span>
                </div>
                <h3 class="font-racing italic font-black text-xl sm:text-2xl uppercase text-white mt-0.5">${simRun.track} <span class="text-xs not-italic font-mono text-slate-400 ml-1">${weatherLabels[simRun.weather]}</span></h3>
              </div>

              <!-- Speed / Fast-Forward Controls -->
              <div class="flex flex-wrap items-center gap-1.5">
                <button onclick="window.F1TRSim.setSpeed(1)" class="px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition ${speedMult === 1 ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300 hover:text-white'}">▶ 1x</button>
                <button onclick="window.F1TRSim.setSpeed(3)" class="px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition ${speedMult === 3 ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300 hover:text-white'}">⏩ 3x Hızlı Sar</button>
                ${!simRun.done ? `<button onclick="window.F1TRSim.skipToEnd()" class="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-racing font-bold uppercase">⏭️ Sonuca Atla</button>` : `<button onclick="window.F1TRSim.start()" class="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-racing font-bold uppercase">🔄 Tekrar Simüle Et</button>`}
              </div>
            </div>

            <!-- Progress Bar -->
            <div class="space-y-1">
              <div class="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-500 ${fr.isFinal ? 'bg-amber-400' : 'bg-gradient-to-r from-emerald-400 to-cyan-400'}" style="width:${fr.progress}%;"></div>
              </div>
              <div class="flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>Q1 → Q2 → Q3 → START → FİNİŞ</span>
                <span class="font-bold text-white">${fr.badge}</span>
              </div>
            </div>

            <!-- Live Headline Banner -->
            <div class="p-3.5 rounded-xl bg-black/50 border border-white/10">
              <div class="font-racing italic font-bold text-base sm:text-lg text-white">${fr.headline}</div>
              <div class="text-xs text-slate-300 mt-0.5">${fr.log}</div>
            </div>

            <!-- Live Commentary Feed (OSM style) -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <!-- Live Leaderboard -->
              <div class="lg:col-span-8 career-table-wrap">
                <div class="overflow-x-auto">
                  <table class="w-full border-collapse career-table">
                    <thead>
                      <tr>
                        <th class="text-left pl-4 w-10">POS</th>
                        <th class="text-left">PİLOT</th>
                        <th class="text-right pr-3">SÜRE / FARK</th>
                        <th class="text-right pr-4">${fr.isFinal ? 'PUAN' : 'DURUM'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${fr.board.map(row => {
                        const tm = window.getTeamMeta(row.team);
                        return `
                          <tr class="career-row">
                            <td class="py-2 pl-4 font-mono font-bold text-xs ${row.dnf ? 'text-red-400' : row.pos <= 3 ? 'text-amber-300' : 'text-slate-400'}">${row.dnf ? 'DNF' : 'P' + row.pos}</td>
                            <td class="py-2 px-2 whitespace-nowrap">
                              <div class="flex items-center gap-2">
                                <span class="w-1 h-4 rounded-full" style="background:${tm.color};"></span>
                                ${window.renderTeamLogoImg(row.team, "h-3.5 w-auto max-w-[18px] object-contain shrink-0")}
                                <span class="font-racing italic font-bold text-sm text-white">${row.pilot}</span>
                                ${fr.isFinal && simRun.pole === row.pilot ? '<span class="px-1.5 rounded bg-orange-500/20 text-orange-300 font-mono text-[9px] font-bold">POLE</span>' : ''}
                                ${fr.isFinal && simRun.fl === row.pilot ? '<span class="px-1.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[9px] font-bold">EHT</span>' : ''}
                              </div>
                            </td>
                            <td class="py-2 pr-3 text-right font-mono text-[11px] text-slate-400">${row.info}</td>
                            <td class="py-2 pr-4 text-right font-mono text-xs ${row.tagCls}">${row.tag}</td>
                          </tr>
                        `;
                      }).join("")}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- OSM Style Live Event Ticker -->
              <div class="lg:col-span-4 panel-obsidian rounded-2xl p-4 space-y-2.5 max-h-[460px] overflow-y-auto">
                <div class="font-racing text-[11px] font-bold uppercase tracking-[0.16em] text-cyan-400">📡 CANLI YAYIN AKIŞI</div>
                ${historyLogs.map((h, i) => `
                  <div class="p-2.5 rounded-xl border text-xs ${i === 0 ? 'bg-emerald-500/10 border-emerald-400/35' : 'bg-black/35 border-white/[0.06] opacity-80'}">
                    <div class="font-mono text-[9.5px] font-bold text-cyan-300 uppercase">${h.phase}</div>
                    <div class="font-semibold text-white mt-0.5">${h.headline}</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">${h.log}</div>
                  </div>
                `).join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    } else {
      liveHtml = `
        <div class="panel-obsidian rounded-2xl p-10 text-center space-y-2">
          <div class="text-3xl">🏎️</div>
          <div class="font-racing italic font-black text-xl text-white">OSM TARZI CANLI SIRALAMA & YARIŞ SİMÜLATÖRÜ</div>
          <p class="text-xs text-slate-400 max-w-lg mx-auto">Sezonu seçtiğinde sadece o sezonun gerçek takvimindeki pistler gelir. <b>Yarışı Başlat</b> dediğinde önce Q1–Q2–Q3 sıralama seansı, ardından tur tur canlı yarış başlar. İstediğin an <b>3x Hızlı Sar</b> veya <b>Sonuca Atla</b> yapabilirsin.</p>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="space-y-5">
        <div class="panel-obsidian rounded-2xl p-4 sm:p-5 space-y-4 border-emerald-400/25">
          <div>
            <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">F1TR EĞLENCE & CANLI SİMÜLASYON MOTORU</div>
            <h2 class="font-racing italic font-black text-2xl uppercase text-white">🎮 YARIŞ SİMÜLATÖRÜ</h2>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">SEZON / TAKVİM</label>
              <select onchange="window.F1TRSim.setSeason(this.value)" class="f1-input text-xs">
                ${seasons.map(s => `<option value="${s}" ${simSeason === s ? 'selected' : ''}>${s}</option>`).join("")}
                <option value="ALL" ${simSeason === 'ALL' ? 'selected' : ''}>Tüm Zamanlar (All-Star Top 20)</option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">PİST (${cal.length} YARIŞLIK TAKVİM)</label>
              <select onchange="window.F1TRSim.setTrack(this.value)" class="f1-input text-xs">
                ${cal.map(c => {
                  const nm = typeof c === "string" ? c : c.name;
                  const lbl = typeof c === "string" ? c : c.label;
                  return `<option value="${nm}" ${simTrack === nm ? 'selected' : ''}>${lbl}</option>`;
                }).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">HAVA & KAOS</label>
              <select onchange="window.F1TRSim.setWeather(this.value)" class="f1-input text-xs">
                <option value="dry" ${simWeather === 'dry' ? 'selected' : ''}>☀️ Güneşli (Normal)</option>
                <option value="mixed" ${simWeather === 'mixed' ? 'selected' : ''}>⛅ Değişken Hava</option>
                <option value="wet" ${simWeather === 'wet' ? 'selected' : ''}>🌧️ Sağanak Yağmur</option>
                <option value="chaos" ${simWeather === 'chaos' ? 'selected' : ''}>🟡 Kaos & Safety Car</option>
              </select>
            </div>
            <button onclick="window.F1TRSim.start()" class="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-racing text-sm font-black uppercase tracking-wider shadow-lg transition">
              🏁 Yarışı Başlat
            </button>
          </div>
        </div>

        ${liveHtml}
      </div>
    `;
  }

  return {
    renderView,
    setSeason(s) {
      stopTimer();
      simSeason = s;
      simTrack = "";
      simRun = null;
      window.F1TRApp.refreshView();
    },
    setTrack(t) { simTrack = t; },
    setWeather(w) { simWeather = w; },
    setSpeed(mult) {
      speedMult = mult;
      window.F1TRApp.refreshView();
      if (simRun && !simRun.done) scheduleNextFrame();
    },
    skipToEnd() {
      stopTimer();
      if (!simRun) return;
      simRun.frameIdx = simRun.frames.length - 1;
      simRun.done = true;
      window.F1TRApp.refreshView();
    },
    start() {
      stopTimer();
      simRun = buildSimulationFrames(window.F1TRApp.getStateData());
      window.F1TRApp.refreshView();
      scheduleNextFrame();
    }
  };
})();
