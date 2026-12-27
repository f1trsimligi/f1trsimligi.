/* ==========================================================================
   F1TR Eğlencelik Yarış Simülatörü (v2.8)
   İstediğin sezondan istediğin pistte canlı olay akışlı yarış simüle et!
   ========================================================================== */

window.F1TRSim = (function() {
  let simSeason = "Dördüncü Sezon";
  let simTrack = "Bahreyn GP";
  let simWeather = "dry"; // dry | mixed | wet | chaos
  let lastResult = null;

  const TRACKS = [
    "Bahreyn GP", "Suudi Arabistan GP", "Avustralya GP", "Japonya GP",
    "Çin GP", "Miami GP", "İmola GP", "Monaco GP", "Kanada GP",
    "İspanya GP", "Avusturya GP", "Silverstone GP", "Macaristan GP",
    "Belçika GP", "Monza GP", "Azerbaycan GP", "ABD GP",
    "Brezilya Sao Paulo GP", "Katar GP", "Abu Dhabi GP"
  ];

  const GP_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function runSimulation(data) {
    const st = window.F1TREngine.computeStandings(data, simSeason === "ALL" ? "ALL" : simSeason);
    let pool = (st.drivers || []).slice(0, 20);
    if (pool.length < 4) {
      pool = (window.F1TREngine.computeStandings(data, "ALL").drivers || []).slice(0, 20);
    }

    const chaosMult = simWeather === "chaos" ? 2.4 : simWeather === "wet" ? 1.7 : simWeather === "mixed" ? 1.3 : 1.0;
    const dnfChance = simWeather === "chaos" ? 0.22 : simWeather === "wet" ? 0.14 : simWeather === "mixed" ? 0.09 : 0.05;

    // Build grid weighted by real F1TR average finish + random pace
    const racers = pool.map(d => {
      const baseSkill = d.races > 0 ? Math.max(1, 21 - d.avgFinish) : 8;
      const qualScore = baseSkill + rand(-6 * chaosMult, 6 * chaosMult);
      const racePace = baseSkill + rand(-7.5 * chaosMult, 7.5 * chaosMult);
      const dnf = Math.random() < dnfChance;
      return {
        pilot: d.pilot,
        nickname: d.nickname || "",
        team: d.currentTeam || (d.teams && d.teams[d.teams.length - 1]) || "Bağımsız",
        qualScore,
        racePace: dnf ? -999 + rand(0, 50) : racePace,
        dnf,
        dnfReason: dnf ? ["Motor Arızası", "Bariyer Teması", "Vites Kutusu", "Start Kazası", "Lastik Patlaması"][Math.floor(Math.random() * 5)] : ""
      };
    });

    // Qualifying order
    const gridOrder = racers.slice().sort((a, b) => b.qualScore - a.qualScore);
    gridOrder.forEach((r, idx) => { r.grid = idx + 1; });
    const polePilot = gridOrder[0];

    // Final race order
    const finishOrder = racers.slice().sort((a, b) => b.racePace - a.racePace);
    const finishers = finishOrder.filter(r => !r.dnf);
    const dnfs = finishOrder.filter(r => r.dnf);

    // Fastest lap among top 10 finishers
    const flPool = finishers.slice(0, Math.min(10, finishers.length));
    const flPilot = flPool.length ? flPool[Math.floor(Math.random() * flPool.length)] : finishers[0];

    // Assign points
    finishOrder.forEach((r, idx) => {
      r.pos = idx + 1;
      r.pts = (!r.dnf && idx < GP_PTS.length) ? GP_PTS[idx] : 0;
      if (flPilot && r.pilot === flPilot.pilot && !r.dnf && idx < 10) r.pts += 1;
      r.gain = r.grid - r.pos;
    });

    // Generate fun race commentary events
    const w = finishOrder[0];
    const p2 = finishOrder[1];
    const p3 = finishOrder[2];
    const bigMover = finishers.slice().sort((a, b) => b.gain - a.gain)[0];

    const events = [
      { lap: "START", icon: "🚦", text: `${polePilot.pilot} pole pozisyonundan harika kalktı! ${simWeather === 'wet' ? 'Yağmur altında ilk virajda sprey görüşü sıfıra indirdi.' : 'İlk virajda tekerlek tekerleğe mücadele!'}` }
    ];
    if (dnfs.length > 0) {
      events.push({ lap: "TUR 14", icon: "🟡", text: `GÜVENLİK ARACI! ${dnfs[0].pilot} (${dnfs[0].dnfReason}) yarış dışı kaldı. Pit yolu karıştı!` });
    } else {
      events.push({ lap: "TUR 18", icon: "🔧", text: `Erken undercut stratejisi! ${p2 ? p2.pilot : w.pilot} taze lastiklerle en hızlı sektörleri mor yaktı.` });
    }
    if (bigMover && bigMover.gain >= 3) {
      events.push({ lap: "TUR 31", icon: "🚀", text: `Günün çıkışı ${bigMover.pilot}'dan! P${bigMover.grid} başladığı yarışta +${bigMover.gain} sıra kazanarak P${bigMover.pos} sırasına tırmandı.` });
    }
    if (flPilot) {
      events.push({ lap: "TUR 44", icon: "🟣", text: `EN HIZLI TUR! ${flPilot.pilot} son bölümde mor sektörlerle +1 ekstra puanı kaptı.` });
    }
    events.push({
      lap: "FİNİŞ", icon: "🏁",
      text: `DAMALI BAYRAK! ${w.pilot} (${w.team}) ${simTrack} zaferini aldı! Podyumu ${p2 ? p2.pilot : '—'} ve ${p3 ? p3.pilot : '—'} tamamladı.`
    });

    lastResult = {
      season: simSeason,
      track: simTrack,
      weather: simWeather,
      pole: polePilot ? polePilot.pilot : "—",
      fl: flPilot ? flPilot.pilot : "—",
      events,
      results: finishOrder
    };
  }

  function renderView(container, data) {
    const seasons = window.F1TREngine.getSeasonsList(data);
    const weatherLabels = {
      dry: "☀️ Güneşli (Normal)",
      mixed: "⛅ Değişken Hava",
      wet: "🌧️ Sağanak Yağmur",
      chaos: "🟡 Kaos & Safety Car"
    };

    const resHtml = lastResult ? `
      <div class="space-y-5">
        <!-- Podyum & Özet Kartı -->
        <div class="panel-obsidian rounded-2xl p-5 space-y-4 border-emerald-400/25">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div>
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-400">🎮 SİMÜLASYON SONUCU (RESMİ TABLOYU ETKİLEMEZ)</div>
              <h3 class="font-racing italic font-black text-2xl uppercase text-white mt-0.5">${lastResult.track} — ${lastResult.season === 'ALL' ? 'ALL-STAR GRİDİ' : lastResult.season}</h3>
            </div>
            <span class="px-3 py-1 rounded-lg bg-white/10 font-mono text-xs text-slate-200">${weatherLabels[lastResult.weather]}</span>
          </div>

          <!-- Top 3 Podium -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${lastResult.results.slice(0, 3).map((r, i) => {
              const tm = window.getTeamMeta(r.team);
              const medal = i === 0 ? "🥇 P1 • KAZANAN" : i === 1 ? "🥈 P2 • İKİNCİ" : "🥉 P3 • ÜÇÜNCÜ";
              const bdr = i === 0 ? "border-amber-400/60" : i === 1 ? "border-slate-300/40" : "border-orange-400/45";
              return `
                <div class="p-4 rounded-xl bg-black/45 border ${bdr} relative overflow-hidden"
                     style="background:linear-gradient(120deg, ${tm.tintStart} 0%, rgba(10,12,18,0.95) 65%);">
                  <div class="font-mono text-[10px] font-bold text-amber-300">${medal}</div>
                  <div class="flex items-center gap-2 mt-1.5">
                    ${window.renderTeamLogoImg(r.team, "h-4 w-auto max-w-[20px] object-contain shrink-0")}
                    <span class="font-racing italic font-black text-lg text-white truncate">${r.pilot}</span>
                  </div>
                  <div class="flex items-center justify-between font-mono text-[11px] text-slate-400 mt-2">
                    <span>Grid: P${r.grid} (${r.gain > 0 ? `+${r.gain}` : r.gain})</span>
                    <span class="text-white font-bold">+${r.pts} PTS</span>
                  </div>
                </div>
              `;
            }).join("")}
          </div>

          <!-- Yarış Akışı (Canlı Olaylar) -->
          <div class="space-y-1.5 pt-2">
            <div class="font-racing text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">📡 YARIŞ ÖZETİ & KRİTİK ANLAR</div>
            ${lastResult.events.map(ev => `
              <div class="flex items-start gap-2.5 px-3 py-2 rounded-xl bg-black/40 border border-white/[0.06] text-xs">
                <span class="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] font-bold text-cyan-300 shrink-0">${ev.lap}</span>
                <span class="text-slate-200">${ev.icon} ${ev.text}</span>
              </div>
            `).join("")}
          </div>
        </div>

        <!-- Tam Sıralama Tablosu -->
        <div class="career-table-wrap">
          <div class="overflow-x-auto">
            <table class="w-full border-collapse career-table">
              <thead>
                <tr>
                  <th class="text-left pl-4 w-10">POS</th>
                  <th class="text-left">PİLOT</th>
                  <th class="text-center">GRİD</th>
                  <th class="text-center">Δ</th>
                  <th class="text-right pr-4">PUAN</th>
                </tr>
              </thead>
              <tbody>
                ${lastResult.results.map(r => {
                  const tm = window.getTeamMeta(r.team);
                  const gainHtml = r.dnf ? `<span class="text-red-400 text-[10px]">${r.dnfReason}</span>`
                    : r.gain > 0 ? `<span class="text-emerald-400 font-bold">▲${r.gain}</span>`
                    : r.gain < 0 ? `<span class="text-red-400 font-bold">▼${Math.abs(r.gain)}</span>`
                    : `<span class="text-slate-600">-</span>`;
                  return `
                    <tr class="career-row">
                      <td class="py-2.5 pl-4 font-mono font-bold text-xs ${r.dnf ? 'text-red-400' : r.pos <= 3 ? 'text-amber-300' : 'text-slate-400'}">${r.dnf ? 'DNF' : 'P' + r.pos}</td>
                      <td class="py-2.5 px-2 whitespace-nowrap">
                        <div class="flex items-center gap-2">
                          <span class="w-1 h-4 rounded-full" style="background:${tm.color};"></span>
                          ${window.renderTeamLogoImg(r.team, "h-3.5 w-auto max-w-[18px] object-contain shrink-0")}
                          <span class="font-racing italic font-bold text-sm text-white">${r.pilot}</span>
                          ${lastResult.pole === r.pilot ? '<span class="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 font-mono text-[9px] font-bold">POLE</span>' : ''}
                          ${lastResult.fl === r.pilot ? '<span class="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[9px] font-bold">EHT</span>' : ''}
                        </div>
                      </td>
                      <td class="py-2.5 px-2 text-center font-mono text-xs text-slate-400">P${r.grid}</td>
                      <td class="py-2.5 px-2 text-center font-mono text-xs">${gainHtml}</td>
                      <td class="py-2.5 pr-4 text-right font-racing font-black text-sm ${r.pts > 0 ? 'text-white' : 'text-slate-600'}">${r.pts > 0 ? `+${r.pts}` : '0'}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    ` : `
      <div class="panel-obsidian rounded-2xl p-10 text-center space-y-2">
        <div class="text-3xl">🏎️</div>
        <div class="font-racing italic font-black text-xl text-white">KENDİ YARIŞINI SİMÜLE ET!</div>
        <p class="text-xs text-slate-400 max-w-md mx-auto">Yukarıdan istediğin sezonu, pisti ve hava durumunu seçip <b>Yarışı Başlat</b> butonuna bas. Pilotların gerçek F1TR performanslarına göre eğlencelik yarış simülasyonu anında başlasın.</p>
      </div>
    `;

    container.innerHTML = `
      <div class="space-y-5">
        <div class="panel-obsidian rounded-2xl p-4 sm:p-5 space-y-4 border-emerald-400/25">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">F1TR EĞLENCE & SİMÜLASYON MOTORU</div>
              <h2 class="font-racing italic font-black text-2xl uppercase text-white">🎮 YARIŞ SİMÜLATÖRÜ</h2>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">SEZON / GRİD</label>
              <select onchange="window.F1TRSim.setSeason(this.value)" class="f1-input text-xs">
                <option value="ALL" ${simSeason === 'ALL' ? 'selected' : ''}>Tüm Zamanlar (All-Star Top 20)</option>
                ${seasons.map(s => `<option value="${s}" ${simSeason === s ? 'selected' : ''}>${s}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">PİST / GP</label>
              <select onchange="window.F1TRSim.setTrack(this.value)" class="f1-input text-xs">
                ${TRACKS.map(t => `<option value="${t}" ${simTrack === t ? 'selected' : ''}>${t}</option>`).join("")}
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

        ${resHtml}
      </div>
    `;
  }

  return {
    renderView,
    setSeason(s) { simSeason = s; },
    setTrack(t) { simTrack = t; },
    setWeather(w) { simWeather = w; },
    start() {
      runSimulation(window.F1TRApp.getStateData());
      window.F1TRApp.refreshView();
      window.F1TRApp.toast(`${simTrack} simülasyonu tamamlandı!`);
    }
  };
})();
