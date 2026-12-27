/* ==========================================================================
   F1TR OSM Tarzı Tur Tur Canlı Sıralama & Yarış Simülatörü (v2.92)
   - Sezona özel gerçek takvim (kronolojik)
   - Canlı Q1 -> Q2 -> Q3 sıralama seansı
   - 1-2-3-4... HER TURU tek tek gösteren canlı yarış akışı
   - Gerçek pist tur sayıları, lastik hamurları (S/M/H), pit stoplar, DRS geçişleri, SC & DNF
   - Hız kontrolü: Duraklat/Devam • 1x • 2x • 5x Hızlı Sar • Sonuca Atla
   ========================================================================== */

window.F1TRSim = (function() {
  let simSeason = "Üçüncü Sezon";
  let simTrack = "";
  let simWeather = "dry"; // dry | mixed | wet | chaos

  let simTimer = null;
  let speedMult = 1; // 1 | 2 | 5
  let isPaused = false;
  let simRun = null;

  const ALL_TRACKS = [
    "Bahreyn GP", "Suudi Arabistan GP", "Avustralya GP", "Japonya GP",
    "Çin GP", "Miami GP", "İmola GP", "Monaco GP", "Kanada GP",
    "İspanya GP", "Avusturya GP", "Silverstone GP", "Macaristan GP",
    "Belçika GP", "Monza GP", "Azerbaycan GP", "ABD GP",
    "Brezilya Sao Paulo GP", "Katar GP", "Abu Dhabi GP"
  ];

  const TRACK_LAPS = {
    "bahreyn": 57, "suudi": 50, "avustralya": 58, "japonya": 53,
    "çin": 56, "miami": 57, "imola": 63, "monaco": 78, "kanada": 70,
    "ispanya": 66, "barcelona": 66, "avusturya": 71, "silverstone": 52,
    "macaristan": 70, "belçika": 44, "monza": 53, "azerbaycan": 51,
    "abd": 56, "brezilya": 71, "katar": 57, "abu dhabi": 58
  };

  const GP_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  const DNF_REASONS = [
    "Motor Arızası", "Bariyer Teması", "Vites Kutusu",
    "Start Kazası", "Lastik Patlaması", "Hidrolik Arıza"
  ];

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function stopTimer() {
    if (simTimer) {
      clearTimeout(simTimer);
      simTimer = null;
    }
  }

  function getTrackLapCount(trackName) {
    const low = (trackName || "").toLocaleLowerCase("tr-TR").replace(/i\u0307/g, "i");
    if (low.includes("sprint")) return 19;
    for (const [k, laps] of Object.entries(TRACK_LAPS)) {
      if (low.includes(k)) return laps;
    }
    return 57;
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

  function tireBadge(comp) {
    if (comp === "S") return `<span title="Soft" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-600/25 border border-red-500 text-red-400 font-mono text-[9px] font-black">S</span>`;
    if (comp === "M") return `<span title="Medium" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400/20 border border-amber-400 text-amber-300 font-mono text-[9px] font-black">M</span>`;
    if (comp === "H") return `<span title="Hard" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white/15 border border-slate-300 text-white font-mono text-[9px] font-black">H</span>`;
    if (comp === "I") return `<span title="Intermediate" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/25 border border-emerald-400 text-emerald-300 font-mono text-[9px] font-black">I</span>`;
    return `<span title="Wet" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-cyan-500/25 border border-cyan-400 text-cyan-300 font-mono text-[9px] font-black">W</span>`;
  }

  function buildSimulationFrames(data) {
    const st = window.F1TREngine.computeStandings(data, simSeason === "ALL" ? "ALL" : simSeason);
    let pool = (st.drivers || []).slice(0, 20);
    if (pool.length < 4) {
      pool = (window.F1TREngine.computeStandings(data, "ALL").drivers || []).slice(0, 20);
    }

    const totalLaps = getTrackLapCount(simTrack);
    const isSprint = totalLaps <= 22;
    const chaosMult = simWeather === "chaos" ? 2.1 : simWeather === "wet" ? 1.55 : simWeather === "mixed" ? 1.25 : 1.0;
    const dnfChance = simWeather === "chaos" ? 0.22 : simWeather === "wet" ? 0.14 : simWeather === "mixed" ? 0.09 : 0.05;
    const baseLap = rand(76, 94);

    const startTirePool = simWeather === "wet" ? ["I", "W"] : simWeather === "mixed" ? ["M", "S", "I"] : ["S", "M", "H"];

    const racers = pool.map(d => {
      const skill = d.races > 0 ? Math.max(1, 21 - d.avgFinish) : 8;
      const startTire = startTirePool[Math.floor(Math.random() * startTirePool.length)];
      const pitLap1 = isSprint ? 999 : Math.floor(rand(Math.max(10, totalLaps * 0.24), Math.max(18, totalLaps * 0.44)));
      const pitLap2 = (!isSprint && Math.random() < 0.45) ? Math.floor(rand(totalLaps * 0.58, totalLaps * 0.78)) : 999;

      return {
        pilot: d.pilot,
        team: d.currentTeam || (d.teams && d.teams[d.teams.length - 1]) || "Bağımsız",
        skill,
        q1Time: baseLap + rand(0.4, 2.2) - (skill * 0.045),
        q2Time: baseLap + rand(0.2, 1.8) - (skill * 0.055),
        q3Time: baseLap + rand(0.0, 1.4) - (skill * 0.065),
        grid: 1,
        totalTime: 0,
        tire: startTire,
        pitLap1,
        pitLap2,
        pitted1: false,
        pitted2: false,
        dnf: false,
        dnfLap: 999,
        dnfReason: "",
        bestLap: 9999
      };
    });

    const frames = [];
    const logs = [];

    const pushLog = (tag, text, accent = "text-cyan-300") => {
      logs.unshift({ tag, text, accent });
      if (logs.length > 40) logs.pop();
    };

    // --- PHASE 1: QUALIFYING (Q1 -> Q2 -> Q3) ---
    const q1Order = racers.slice().sort((a, b) => a.q1Time - b.q1Time);
    const q1Elim = q1Order.slice(15);
    pushLog("Q1", `⏱️ Q1 lideri ${q1Order[0].pilot} (${formatLapTime(q1Order[0].q1Time)}). ${q1Elim.length ? `Elenenler: ${q1Elim.map(x => x.pilot).join(", ")}` : ""}`, "text-purple-300");
    frames.push({
      isQuali: true,
      phase: "SIRALAMA • Q1",
      badge: "Q1 BİTTİ",
      progress: 5,
      headline: `⏱️ Q1 tamamlandı! ${q1Order[0].pilot} en hızlı zamanı yaptı.`,
      subline: q1Elim.length ? `Q1'de elenenler: ${q1Elim.map(x => x.pilot).join(", ")}` : "Tüm pilotlar Q2'ye yükseldi.",
      logs: logs.slice(),
      board: q1Order.map((r, i) => ({
        pos: i + 1, pilot: r.pilot, team: r.team, tire: "S",
        info: formatLapTime(r.q1Time),
        tag: i >= 15 ? "ELENDİ" : "Q2",
        tagCls: i >= 15 ? "text-red-400 font-bold" : "text-emerald-400 font-bold"
      }))
    });

    const q2Pool = q1Order.slice(0, 15).sort((a, b) => a.q2Time - b.q2Time);
    const q2Combined = [...q2Pool, ...q1Elim];
    const q2Elim = q2Pool.slice(10);
    pushLog("Q2", `⏱️ Q2 lideri ${q2Pool[0].pilot} (${formatLapTime(q2Pool[0].q2Time)}). ${q2Elim.length ? `Q3'ü kaçıranlar: ${q2Elim.map(x => x.pilot).join(", ")}` : ""}`, "text-purple-300");
    frames.push({
      isQuali: true,
      phase: "SIRALAMA • Q2",
      badge: "Q2 BİTTİ",
      progress: 10,
      headline: `⏱️ Q2'de tempo yükseldi! ${q2Pool[0].pilot} zirvede.`,
      subline: q2Elim.length ? `Q3 kapısından dönenler: ${q2Elim.map(x => x.pilot).join(", ")}` : "İlk 10 pilot Q3'e çıkıyor.",
      logs: logs.slice(),
      board: q2Combined.map((r, i) => ({
        pos: i + 1, pilot: r.pilot, team: r.team, tire: "S",
        info: i < 15 ? formatLapTime(r.q2Time) : "Q1",
        tag: i < 10 ? "Q3" : i < 15 ? "ELENDİ" : "Q1",
        tagCls: i < 10 ? "text-emerald-400 font-bold" : i < 15 ? "text-red-400 font-bold" : "text-slate-500"
      }))
    });

    const q3Pool = q2Pool.slice(0, 10).sort((a, b) => a.q3Time - b.q3Time);
    const finalGrid = [...q3Pool, ...q2Elim, ...q1Elim];
    finalGrid.forEach((r, idx) => { r.grid = idx + 1; });
    const polePilot = finalGrid[0];

    pushLog("Q3 • POLE", `⚡ POLE POZİSYONU ${polePilot.pilot}! (${formatLapTime(polePilot.q3Time)})`, "text-amber-300");
    frames.push({
      isQuali: true,
      phase: "SIRALAMA • Q3",
      badge: "POLE POZİSYONU",
      progress: 15,
      headline: `⚡ POLE POZİSYONU ${polePilot.pilot}! (${formatLapTime(polePilot.q3Time)})`,
      subline: `İlk çizgi: P1 ${finalGrid[0].pilot} — P2 ${finalGrid[1] ? finalGrid[1].pilot : "—"}. Formasyon turu başlıyor!`,
      logs: logs.slice(),
      board: finalGrid.map((r, i) => ({
        pos: i + 1, pilot: r.pilot, team: r.team, tire: r.tire,
        info: i < 10 ? formatLapTime(r.q3Time) : (i < 15 ? "Q2" : "Q1"),
        tag: i === 0 ? "⚡ POLE" : `G:${i + 1}`,
        tagCls: i === 0 ? "text-amber-300 font-black" : "text-slate-400"
      }))
    });

    // --- PHASE 2: LAP BY LAP RACE (TUR 1, 2, 3, ..., totalLaps) ---
    finalGrid.forEach((r, idx) => {
      // Starting grid separation (~0.25s per grid slot)
      r.totalTime = idx * 0.28;
      if (Math.random() < dnfChance) {
        r.dnfLap = Math.floor(rand(2, totalLaps - 2));
        r.dnfReason = DNF_REASONS[Math.floor(Math.random() * DNF_REASONS.length)];
      }
    });

    let scLapsLeft = 0;
    let currentFlPilot = null;
    let currentFlTime = 9999;
    let prevLeader = finalGrid[0].pilot;
    let prevPosMap = {};
    finalGrid.forEach((r, i) => { prevPosMap[r.pilot] = i + 1; });

    for (let lap = 1; lap <= totalLaps; lap++) {
      const lapDnfs = [];
      const lapPits = [];
      let scJustDeployed = false;

      // Advance each car by 1 lap
      finalGrid.forEach(r => {
        if (r.dnf) return;
        if (r.dnfLap === lap) {
          r.dnf = true;
          r.totalTime = 999999 - lap * 100;
          lapDnfs.push(r);
          return;
        }

        // Lap time calculation
        const tirePace = r.tire === "S" ? -0.35 : r.tire === "M" ? -0.1 : r.tire === "H" ? 0.15 : 0.4;
        const skillAdv = -(r.skill * 0.032);
        const startChaos = lap === 1 ? rand(-1.4, 1.8) : rand(-0.65 * chaosMult, 0.72 * chaosMult);
        let lapSec = baseLap + 1.8 + tirePace + skillAdv + startChaos;

        if (scLapsLeft > 0) {
          // Under Safety Car cars bunch up
          lapSec = baseLap + 18.0 + rand(-0.15, 0.15);
        }

        // Pit stop check
        if (!r.pitted1 && lap >= r.pitLap1) {
          r.pitted1 = true;
          lapSec += (scLapsLeft > 0 ? 13.5 : 21.5); // cheaper pit under SC!
          r.tire = simWeather === "wet" ? "I" : (r.tire === "S" ? "M" : "H");
          lapPits.push(r);
        } else if (!r.pitted2 && lap >= r.pitLap2) {
          r.pitted2 = true;
          lapSec += (scLapsLeft > 0 ? 13.5 : 21.5);
          r.tire = simWeather === "wet" ? "I" : "S";
          lapPits.push(r);
        }

        r.totalTime += lapSec;

        // Track fastest lap (only clean green-flag laps, not pit laps)
        if (lap > 2 && scLapsLeft === 0 && !lapPits.includes(r) && lapSec < r.bestLap) {
          r.bestLap = lapSec;
        }
      });

      // Trigger Safety Car on DNF (65% chance or 100% in chaos)
      if (lapDnfs.length > 0 && scLapsLeft === 0 && lap < totalLaps - 3 && (simWeather === "chaos" || Math.random() < 0.65)) {
        scLapsLeft = 3;
        scJustDeployed = true;
      }

      // Sort current lap standings
      const order = finalGrid.slice().sort((a, b) => a.totalTime - b.totalTime);
      const active = order.filter(x => !x.dnf);

      // Compress gaps under SC
      if (scLapsLeft > 0 && active.length > 1) {
        const lTime = active[0].totalTime;
        active.forEach((r, idx) => {
          if (idx > 0) r.totalTime = lTime + idx * 0.45;
        });
      }

      const leader = active[0] || order[0];
      const second = active[1];
      const third = active[2];

      // Check new fastest lap
      let flUpdated = false;
      active.forEach(r => {
        if (r.bestLap < currentFlTime) {
          currentFlTime = r.bestLap;
          if (!currentFlPilot || currentFlPilot.pilot !== r.pilot) {
            currentFlPilot = r;
            flUpdated = true;
          }
        }
      });

      // Build headline & selective commentary log
      let headline = `🏁 TUR ${lap}/${totalLaps} • Lider ${leader.pilot}`;
      let subline = second ? `2. ${second.pilot} (+${(second.totalTime - leader.totalTime).toFixed(1)}s) • 3. ${third ? third.pilot : "—"}` : "";

      if (lap === 1) {
        headline = `🚦 START! Işıklar söndü, ${leader.pilot} ilk turu lider tamamladı!`;
        pushLog(`TUR 1`, `🚦 Start verildi! ${leader.pilot} lider, ${second ? second.pilot : ""} hemen arkasında!`, "text-emerald-400");
      } else if (scJustDeployed) {
        headline = `🟡 GÜVENLİK ARACI! ${lapDnfs[0].pilot} (${lapDnfs[0].dnfReason}) yarış dışı!`;
        subline = `Araçlar Safety Car arkasında toplanıyor, farklar sıfırlandı!`;
        pushLog(`TUR ${lap}`, `🟡 SAFETY CAR! ${lapDnfs[0].pilot} (${lapDnfs[0].dnfReason}) yolda kaldı!`, "text-amber-300");
      } else if (lapDnfs.length > 0) {
        headline = `❌ ${lapDnfs[0].pilot} yarış dışı kaldı (${lapDnfs[0].dnfReason})`;
        pushLog(`TUR ${lap}`, `❌ DNF: ${lapDnfs[0].pilot} (${lapDnfs[0].dnfReason})`, "text-red-400");
      } else if (scLapsLeft === 1) {
        headline = `🟢 GÜVENLİK ARACI BU TUR SONU PİTE GİRİYOR!`;
        subline = `Restart için nefesler tutuldu — ${leader.pilot} tempoyu ayarlıyor.`;
        pushLog(`TUR ${lap}`, `🟢 Safety Car pite dönüyor, yarış yeniden başlıyor!`, "text-emerald-400");
      } else if (leader.pilot !== prevLeader) {
        headline = `🔥 LİDER DEĞİŞTİ! ${leader.pilot} P1'i ${prevLeader}'dan aldı!`;
        pushLog(`TUR ${lap}`, `🔥 LİDERLİK GEÇİŞİ! ${leader.pilot} artık 1. sırada!`, "text-amber-300");
      } else if (lapPits.length > 0 && lapPits.some(p => order.indexOf(p) < 10)) {
        const pNames = lapPits.slice(0, 2).map(x => x.pilot).join(", ");
        headline = `🔧 PİT STOP! ${pNames} yeni lastik için pite girdi.`;
        if (lap % 2 === 0 || lapPits.length >= 2) {
          pushLog(`TUR ${lap}`, `🔧 Pit yolu hareketli: ${pNames} taze lastiğe geçti.`, "text-cyan-300");
        }
      } else if (flUpdated && lap > 8 && lap % 3 === 0) {
        headline = `🟣 MOR SEKTÖR! ${currentFlPilot.pilot} en hızlı turu attı (${formatLapTime(currentFlTime)})`;
        pushLog(`TUR ${lap}`, `🟣 En Hızlı Tur: ${currentFlPilot.pilot} (${formatLapTime(currentFlTime)})`, "text-purple-300");
      } else if (lap === totalLaps - 3) {
        headline = `⚡ SON 3 TUR! ${leader.pilot} ile ${second ? second.pilot : "—"} arasında nefes kesen final!`;
        pushLog(`TUR ${lap}`, `⚡ Son 3 tura girildi! Fark: ${second ? `+${(second.totalTime - leader.totalTime).toFixed(1)}s` : "—"}`, "text-orange-300");
      } else if (lap === totalLaps) {
        headline = `🏁 DAMALI BAYRAK! ${leader.pilot} (${leader.team}) ${simTrack} ZAFERİNİ ALDI!`;
        subline = `Podyum: 🥇 ${leader.pilot} • 🥈 ${second ? second.pilot : "—"} • 🥉 ${third ? third.pilot : "—"}`;
        pushLog(`FİNİŞ`, `🏁 ZAFER ${leader.pilot}'IN! P2: ${second ? second.pilot : "—"}, P3: ${third ? third.pilot : "—"}`, "text-amber-300");
      }

      if (scLapsLeft > 0) scLapsLeft--;
      prevLeader = leader.pilot;

      const isFinal = lap === totalLaps;
      const leaderT = leader.totalTime;
      const board = order.map((r, i) => {
        const pos = i + 1;
        const prevP = prevPosMap[r.pilot] || pos;
        const lapDelta = prevP - pos;
        const gridGain = r.grid - pos;
        let pts = 0;
        if (isFinal && !r.dnf) {
          pts = i < GP_PTS.length ? GP_PTS[i] : 0;
          if (currentFlPilot && r.pilot === currentFlPilot.pilot && i < 10) pts += 1;
        }

        let gapStr = r.dnf ? r.dnfReason : (i === 0 ? "LİDER" : `+${(r.totalTime - leaderT).toFixed(1)}s`);
        let tagStr = r.dnf ? "DNF" : (isFinal ? (pts > 0 ? `+${pts}p` : "0p") : (gridGain > 0 ? `▲${gridGain}` : gridGain < 0 ? `▼${Math.abs(gridGain)}` : "-"));
        let tagCls = r.dnf ? "text-red-400 font-bold" : (isFinal ? (pts > 0 ? "text-amber-300 font-black" : "text-slate-500") : (gridGain > 0 ? "text-emerald-400 font-bold" : gridGain < 0 ? "text-red-400 font-bold" : "text-slate-500"));

        return {
          pos, pilot: r.pilot, team: r.team, tire: r.tire,
          dnf: r.dnf, info: gapStr, tag: tagStr, tagCls,
          justPitted: lapPits.includes(r),
          movedUp: lapDelta > 0
        };
      });

      order.forEach((r, i) => { prevPosMap[r.pilot] = i + 1; });

      frames.push({
        isQuali: false,
        isFinal,
        lap,
        totalLaps,
        scActive: scLapsLeft > 0 || scJustDeployed,
        phase: isFinal ? `TUR ${totalLaps}/${totalLaps} • DAMALI BAYRAK` : `TUR ${lap} / ${totalLaps}`,
        badge: isFinal ? "YARIŞ BİTTİ" : (scLapsLeft > 0 || scJustDeployed ? `🟡 SC • TUR ${lap}/${totalLaps}` : `TUR ${lap} / ${totalLaps}`),
        progress: Math.round(15 + (lap / totalLaps) * 85),
        headline,
        subline,
        logs: logs.slice(),
        board
      });
    }

    return {
      season: simSeason,
      track: simTrack,
      weather: simWeather,
      totalLaps,
      pole: polePilot ? polePilot.pilot : "—",
      fl: currentFlPilot ? currentFlPilot.pilot : "—",
      frames,
      frameIdx: 0,
      done: false
    };
  }

  function scheduleNextFrame() {
    stopTimer();
    if (!simRun || simRun.done || isPaused) return;
    const fr = simRun.frames[simRun.frameIdx];
    // Qualifying sessions pause slightly longer so user can read Q1/Q2/Q3; race laps tick smoothly 1-2-3-4!
    let delay = 1100;
    if (fr && fr.isQuali) {
      delay = speedMult === 5 ? 450 : speedMult === 2 ? 950 : 1700;
    } else {
      delay = speedMult === 5 ? 190 : speedMult === 2 ? 480 : 1050;
    }

    simTimer = setTimeout(() => {
      if (!simRun || isPaused) return;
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

      liveHtml = `
        <div class="space-y-4">
          <!-- Live Lap-by-Lap Console -->
          <div class="panel-obsidian rounded-2xl p-4 sm:p-5 space-y-4 ${fr.isFinal ? 'border-amber-400/50' : fr.scActive ? 'border-amber-400/60' : 'border-emerald-400/35'}">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full ${fr.isFinal ? 'bg-amber-400' : fr.scActive ? 'bg-amber-400 animate-ping' : isPaused ? 'bg-slate-400' : 'bg-emerald-400 animate-pulse'}"></span>
                  <span class="font-mono text-xs font-black uppercase tracking-[0.16em] ${fr.isFinal || fr.scActive ? 'text-amber-300' : 'text-emerald-400'}">${fr.phase}</span>
                  <span class="font-mono text-[10px] text-slate-400">• ${simRun.season === 'ALL' ? 'ALL-STAR' : simRun.season}</span>
                </div>
                <h3 class="font-racing italic font-black text-xl sm:text-2xl uppercase text-white mt-0.5">${simRun.track} <span class="text-xs not-italic font-mono text-slate-400 ml-1">${weatherLabels[simRun.weather]}</span></h3>
              </div>

              <!-- Speed & Playback Controls -->
              <div class="flex flex-wrap items-center gap-1.5">
                ${!simRun.done ? `
                  <button onclick="window.F1TRSim.togglePause()" class="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-mono font-bold transition">${isPaused ? '▶ Devam' : '⏸ Duraklat'}</button>
                  <button onclick="window.F1TRSim.setSpeed(1)" class="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition ${speedMult === 1 ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300 hover:text-white'}">1x</button>
                  <button onclick="window.F1TRSim.setSpeed(2)" class="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition ${speedMult === 2 ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300 hover:text-white'}">2x</button>
                  <button onclick="window.F1TRSim.setSpeed(5)" class="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition ${speedMult === 5 ? 'bg-purple-400 text-slate-950' : 'bg-white/10 text-slate-300 hover:text-white'}">⏩ 5x</button>
                  <button onclick="window.F1TRSim.skipToEnd()" class="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-racing font-bold uppercase">⏭️ Sonuca Atla</button>
                ` : `
                  <button onclick="window.F1TRSim.start()" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-racing font-black uppercase shadow">🔄 Tekrar Simüle Et</button>
                `}
              </div>
            </div>

            <!-- Progress Bar -->
            <div class="space-y-1">
              <div class="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-300 ${fr.isFinal ? 'bg-amber-400' : fr.scActive ? 'bg-amber-400' : 'bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500'}" style="width:${fr.progress}%;"></div>
              </div>
              <div class="flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>Q1 → Q2 → Q3 → TUR 1...${simRun.totalLaps}</span>
                <span class="font-bold text-white">${fr.badge}</span>
              </div>
            </div>

            <!-- Live Headline Banner -->
            <div class="p-3.5 rounded-xl bg-black/50 border ${fr.scActive ? 'border-amber-400/50 bg-amber-400/10' : 'border-white/10'}">
              <div class="font-racing italic font-bold text-base sm:text-lg text-white">${fr.headline}</div>
              ${fr.subline ? `<div class="text-xs text-slate-300 mt-0.5">${fr.subline}</div>` : ""}
            </div>

            <!-- Live Timing Tower + Commentary Feed -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div class="lg:col-span-8 career-table-wrap">
                <div class="overflow-x-auto">
                  <table class="w-full border-collapse career-table">
                    <thead>
                      <tr>
                        <th class="text-left pl-4 w-10">POS</th>
                        <th class="text-left">PİLOT</th>
                        <th class="text-center w-10">LASTİK</th>
                        <th class="text-right pr-3">FARK / SÜRE</th>
                        <th class="text-right pr-4">${fr.isFinal ? 'PUAN' : 'Δ'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${fr.board.map(row => {
                        const tm = window.getTeamMeta(row.team);
                        return `
                          <tr class="career-row ${row.movedUp ? 'bg-emerald-500/[0.06]' : ''}">
                            <td class="py-2 pl-4 font-mono font-bold text-xs ${row.dnf ? 'text-red-400' : row.pos <= 3 ? 'text-amber-300' : 'text-slate-400'}">${row.dnf ? 'DNF' : 'P' + row.pos}</td>
                            <td class="py-2 px-2 whitespace-nowrap">
                              <div class="flex items-center gap-2">
                                <span class="w-1 h-4 rounded-full" style="background:${tm.color};"></span>
                                ${window.renderTeamLogoImg(row.team, "h-3.5 w-auto max-w-[18px] object-contain shrink-0")}
                                <span class="font-racing italic font-bold text-sm text-white">${row.pilot}</span>
                                ${row.justPitted ? '<span class="px-1.5 rounded bg-cyan-500/25 text-cyan-300 font-mono text-[9px] font-bold">PIT</span>' : ''}
                                ${fr.isFinal && simRun.pole === row.pilot ? '<span class="px-1.5 rounded bg-orange-500/20 text-orange-300 font-mono text-[9px] font-bold">POLE</span>' : ''}
                                ${fr.isFinal && simRun.fl === row.pilot ? '<span class="px-1.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[9px] font-bold">EHT</span>' : ''}
                              </div>
                            </td>
                            <td class="py-2 text-center">${row.dnf ? '<span class="text-slate-600">—</span>' : tireBadge(row.tire)}</td>
                            <td class="py-2 pr-3 text-right font-mono text-[11px] text-slate-300 tnum">${row.info}</td>
                            <td class="py-2 pr-4 text-right font-mono text-xs tnum ${row.tagCls}">${row.tag}</td>
                          </tr>
                        `;
                      }).join("")}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- OSM Style Live Event Feed -->
              <div class="lg:col-span-4 panel-obsidian rounded-2xl p-4 space-y-2 max-h-[520px] overflow-y-auto">
                <div class="font-racing text-[11px] font-bold uppercase tracking-[0.16em] text-cyan-400">📡 CANLI YAYIN AKIŞI</div>
                ${fr.logs.map((l, i) => `
                  <div class="p-2.5 rounded-xl border text-xs ${i === 0 ? 'bg-white/[0.07] border-white/20' : 'bg-black/35 border-white/[0.05] opacity-80'}">
                    <span class="font-mono text-[9.5px] font-black uppercase ${l.accent}">${l.tag}</span>
                    <div class="text-slate-100 mt-0.5 leading-snug">${l.text}</div>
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
          <div class="font-racing italic font-black text-xl text-white">TUR TUR CANLI SIRALAMA & YARIŞ SİMÜLATÖRÜ</div>
          <p class="text-xs text-slate-400 max-w-lg mx-auto">Sezonu seçtiğinde o sezonun gerçek takvimi gelir. <b>Yarışı Başlat</b> dediğinde Q1–Q2–Q3 sıralaması biter ve yarış <b>Tur 1, 2, 3, 4...</b> şeklinde tek tek akar. İstediğin an <b>1x / 2x / 5x</b> hızlandırıp yavaşlatabilirsin.</p>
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
      isPaused = false;
      window.F1TRApp.refreshView();
    },
    setTrack(t) { simTrack = t; },
    setWeather(w) { simWeather = w; },
    togglePause() {
      if (!simRun || simRun.done) return;
      isPaused = !isPaused;
      window.F1TRApp.refreshView();
      if (!isPaused) scheduleNextFrame();
    },
    setSpeed(mult) {
      speedMult = mult;
      isPaused = false;
      window.F1TRApp.refreshView();
      if (simRun && !simRun.done) scheduleNextFrame();
    },
    skipToEnd() {
      stopTimer();
      if (!simRun) return;
      isPaused = false;
      simRun.frameIdx = simRun.frames.length - 1;
      simRun.done = true;
      window.F1TRApp.refreshView();
    },
    start() {
      stopTimer();
      isPaused = false;
      simRun = buildSimulationFrames(window.F1TRApp.getStateData());
      window.F1TRApp.refreshView();
      scheduleNextFrame();
    }
  };
})();
