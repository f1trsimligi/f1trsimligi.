/* ==========================================================================
   F1TR Tam Sayfa Yönetici Paneli (v2.5)
   Sayaç • Haber • Yarış Ekle • Sıralama • Kadro & Sezon • Puan Sistemi • Mini Lig • Şampiyon • Firebase
   ========================================================================== */

window.F1TRAdmin = (function() {
  let raceDraftPilots = []; // [{pilot, dnf}]
  let raceEditId = null;
  let raceSeasonSel = "Dördüncü Sezon";
  let rosterSeasonSel = "Dördüncü Sezon";
  let qualiSeasonSel = "Dördüncü Sezon";
  let qualiRaceId = "";
  let qualiDraft = []; // [pilot, ...]
  let scoringSeasonSel = "DEFAULT";
  let bracketKey = "miniLig1";

  function getAllKnownPilots(data) {
    const set = new Set();
    Object.values(data.rosters || {}).forEach(m => Object.keys(m || {}).forEach(p => set.add(p)));
    (data.races || []).forEach(r => {
      (r.results || []).forEach(x => x && x.pilot && set.add(x.pilot));
      (r.qualifying || []).forEach(x => x && x.pilot && set.add(x.pilot));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function matchLabel(side) {
    if (!side) return "TBD";
    if (typeof side === "string") return side;
    return `${side.p1 || ""} & ${side.p2 || ""}`;
  }

  function renderView(container, data) {
    const seasons = window.F1TREngine.getSeasonsList(data);
    if (!seasons.includes(raceSeasonSel) && seasons[0]) raceSeasonSel = seasons[0];
    if (!seasons.includes(rosterSeasonSel) && seasons[0]) rosterSeasonSel = seasons[0];
    if (!seasons.includes(qualiSeasonSel) && seasons[0]) qualiSeasonSel = seasons[0];

    const allPilots = getAllKnownPilots(data);
    const cd = (data.meta && data.meta.countdown) || { enabled: false, title: "5. SEZON ALL-STAR AÇILIŞI • BAHREYN GP", target: "2027-01-19T21:00" };
    const scoring = (data.scoringConfig && data.scoringConfig[scoringSeasonSel]) || (data.scoringConfig && data.scoringConfig.DEFAULT) || {
      gp: [25,18,15,12,10,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0],
      sprint: [8,7,6,5,4,3,2,1,0,0],
      flBonus: 1, flTopN: 10, poleBonus: 0, dnfGetsPoints: false
    };

    // Quali races for selected season
    const qualiRaces = (data.races || []).filter(r => r.season === qualiSeasonSel);
    if (!qualiRaces.some(r => r.id === qualiRaceId)) {
      qualiRaceId = qualiRaces[0] ? qualiRaces[0].id : "";
      const qr = qualiRaces.find(r => r.id === qualiRaceId);
      qualiDraft = qr ? (qr.qualifying || []).map(x => x.pilot) : [];
    }

    // Roster for selected season
    const rosterObj = (data.rosters && data.rosters[rosterSeasonSel]) || {};
    const rosterEntries = Object.entries(rosterObj);

    // Tournament bracket
    const tAll = data.tournaments || {};
    const tCur = tAll[bracketKey] || {};

    const renderBracketEditBox = (m, label, path) => {
      if (!m) return "";
      const p1 = matchLabel(m.p1 || m.t1);
      const p2 = matchLabel(m.p2 || m.t2);
      const w1 = m.winner === 1 || (m.winner && m.winner === (m.p1 || (m.t1 && m.t1.name)));
      const w2 = m.winner === 2 || (m.winner && m.winner === (m.p2 || (m.t2 && m.t2.name)));
      const pole1 = m.pole && (m.pole === m.p1 || (m.t1 && (m.pole === m.t1.p1 || m.pole === m.t1.p2)));
      const pole2 = m.pole && (m.pole === m.p2 || (m.t2 && (m.pole === m.t2.p1 || m.pole === m.t2.p2)));
      return `
        <div class="p-3 rounded-xl bg-black/45 border border-white/10 space-y-2">
          <div class="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span class="font-bold text-slate-300">${label}</span>
          </div>
          <div class="space-y-1.5">
            <div class="flex items-center gap-1.5">
              <div class="flex-1 px-2.5 py-1.5 rounded-lg bg-white/[0.04] text-xs font-mono text-white truncate">${p1}</div>
              <button onclick="window.F1TRAdmin.setMatchPole('${path}', 1)" title="Pole" class="w-7 h-7 rounded-lg text-xs font-bold transition ${pole1 ? 'bg-orange-500 text-slate-950' : 'bg-white/10 text-slate-400 hover:text-white'}">⚡</button>
              <button onclick="window.F1TRAdmin.setMatchWinner('${path}', 1)" title="Kazanan" class="w-7 h-7 rounded-lg text-xs font-bold transition ${w1 ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-400 hover:text-white'}">✓</button>
            </div>
            <div class="flex items-center gap-1.5">
              <div class="flex-1 px-2.5 py-1.5 rounded-lg bg-white/[0.04] text-xs font-mono text-white truncate">${p2}</div>
              <button onclick="window.F1TRAdmin.setMatchPole('${path}', 2)" title="Pole" class="w-7 h-7 rounded-lg text-xs font-bold transition ${pole2 ? 'bg-orange-500 text-slate-950' : 'bg-white/10 text-slate-400 hover:text-white'}">⚡</button>
              <button onclick="window.F1TRAdmin.setMatchWinner('${path}', 2)" title="Kazanan" class="w-7 h-7 rounded-lg text-xs font-bold transition ${w2 ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-400 hover:text-white'}">✓</button>
            </div>
          </div>
        </div>
      `;
    };

    container.innerHTML = `
      <div class="space-y-6">
        <!-- TOP ADMIN HEADER & QUICK JUMP BAR -->
        <div class="panel-obsidian rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-amber-400/30">
          <div>
            <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">● TAM YETKİLİ YÖNETİM MERKEZİ • FIREBASE CANLI BAĞLI</div>
            <h2 class="font-racing italic font-black text-2xl sm:text-3xl uppercase text-white mt-0.5">F1TR YÖNETİCİ PANELİ</h2>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <a href="#adm-countdown" class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-racing font-bold text-cyan-300">⏱️ Sayaç</a>
            <a href="#adm-news" class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-racing font-bold text-red-300">📰 Haber</a>
            <a href="#adm-race" class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-racing font-bold text-white">🏁 Yarış</a>
            <a href="#adm-roster" class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-racing font-bold text-emerald-300">👥 Kadro</a>
            <a href="#adm-scoring" class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-racing font-bold text-amber-300">⚖️ Puan</a>
            <a href="#adm-quali" class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-racing font-bold text-orange-300">⏱️ Sıralama</a>
            <a href="#adm-bracket" class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] font-racing font-bold text-purple-300">🏟️ Mini Lig</a>
            <button onclick="window.F1TRApp.lockAdmin()" class="px-3 py-1.5 rounded-lg bg-red-600/25 hover:bg-red-600/40 text-[11px] font-racing font-bold text-red-300 ml-1">🔒 Kilitle</button>
          </div>
        </div>

        <!-- 1. CANLI GERİ SAYIM SAYACI YÖNETİMİ -->
        <section id="adm-countdown" class="panel-obsidian rounded-2xl p-5 space-y-4 border-cyan-400/25">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-400">⏱️ CANLI GERİ SAYIM SAYACI (SİTE ÜST BANDI)</div>
              <h3 class="font-racing italic font-black text-xl uppercase text-white">YARIŞ / SEZON AÇILIŞ SAYACI EKLE</h3>
            </div>
            <label class="inline-flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs font-bold">
              <input id="admCdEnabled" type="checkbox" ${cd.enabled ? 'checked' : ''} class="accent-cyan-400 w-4 h-4">
              <span class="${cd.enabled ? 'text-emerald-400' : 'text-slate-400'}">${cd.enabled ? 'Sayaç Yayında (Aktif)' : 'Sayaç Kapalı'}</span>
            </label>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div class="md:col-span-6">
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">SAYAÇ BAŞLIĞI / YARIŞ ADI</label>
              <input id="admCdTitle" type="text" value="${(cd.title || '').replace(/"/g, '&quot;')}" placeholder="Örn: 5. SEZON ALL-STAR AÇILIŞI • BAHREYN GP" class="f1-input text-xs">
            </div>
            <div class="md:col-span-4">
              <label class="block text-[10px] font-racing uppercase tracking-widest text-slate-400 mb-1">HEDEF TARİH & SAAT</label>
              <input id="admCdTarget" type="datetime-local" value="${cd.target || '2027-01-19T21:00'}" class="f1-input font-mono text-xs">
            </div>
            <div class="md:col-span-2">
              <button onclick="window.F1TRAdmin.saveCountdown()" class="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-racing text-xs font-bold uppercase tracking-wider shadow">Sayacı Kaydet</button>
            </div>
          </div>
        </section>

        <!-- 2. HABER & SON DAKİKA YÖNETİMİ -->
        <section id="adm-news" class="panel-obsidian rounded-2xl p-5 space-y-4">
          <div class="font-racing italic font-black text-xl uppercase text-white">📰 HABER & SON DAKİKA YAYINLA</div>
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div class="md:col-span-8">
              <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">MANŞET / BAŞLIK</label>
              <input id="admNewsTitle" type="text" placeholder="Örn: BİR EFSANENİN VEDASI..." class="f1-input text-xs">
            </div>
            <div class="md:col-span-4">
              <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">KATEGORİ</label>
              <select id="admNewsCat" class="f1-input text-xs">
                <option value="SON DAKİKA">SON DAKİKA</option>
                <option value="RÖPORTAJ">RÖPORTAJ</option>
                <option value="ANALİZ">ANALİZ</option>
                <option value="TRANSFER">TRANSFER</option>
                <option value="GAZETE">GAZETE</option>
              </select>
            </div>
            <div class="md:col-span-12">
              <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">KISA ÖZET</label>
              <input id="admNewsSummary" type="text" placeholder="Kartlarda görünecek 1-2 cümlelik özet..." class="f1-input text-xs">
            </div>
            <div class="md:col-span-12">
              <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">HABER / RÖPORTAJ METNİ</label>
              <textarea id="admNewsBody" rows="4" placeholder="Paragrafları boş satırla ayırabilirsin..." class="f1-input text-xs"></textarea>
            </div>
            <div class="md:col-span-6">
              <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">GÖRSEL / GAZETE URL (OPSİYONEL)</label>
              <input id="admNewsImg" type="text" placeholder="https://..." class="f1-input text-xs">
            </div>
            <div class="md:col-span-6">
              <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">İLGİLİ PİLOTLAR (VİRGÜLLE)</label>
              <input id="admNewsPilots" type="text" placeholder="@semikonen, @xyreus1" class="f1-input font-mono text-xs">
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <label class="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input id="admNewsBreak" type="checkbox" checked class="accent-red-600 w-4 h-4">
              En üstteki Son Dakika Şeridine sabitle
            </label>
            <button onclick="window.F1TRAdmin.publishNews()" class="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-racing text-xs font-bold uppercase tracking-wider shadow">✓ Haberi Yayınla</button>
          </div>
          ${(data.news && data.news.length) ? `
            <div class="pt-3 border-t border-white/[0.07] space-y-1.5 max-h-48 overflow-y-auto pr-1">
              <div class="text-[10px] font-mono uppercase text-slate-500">YAYINDAKİ HABERLER (${data.news.length})</div>
              ${data.news.map((n, i) => `
                <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/40 border border-white/[0.06] text-xs">
                  <div class="truncate"><span class="text-red-400 font-bold mr-1.5">[${n.category}]</span><span class="text-white font-semibold">${n.title}</span></div>
                  <button onclick="window.F1TRAdmin.deleteNews(${i})" class="px-2 py-1 rounded bg-red-600/20 hover:bg-red-600/40 text-red-300 text-[10px] font-bold shrink-0">Sil</button>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </section>

        <!-- 3. YENİ YARIŞ SONUCU EKLE + KAYITLI YARIŞLAR -->
        <section id="adm-race" class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div class="lg:col-span-7 panel-obsidian rounded-2xl p-5 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="font-racing italic font-black text-xl uppercase text-white">🏁 YENİ YARIŞ SONUCU EKLE</h3>
              ${raceEditId ? `<span class="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono text-[10px] font-bold">DÜZENLEME MODU</span>` : ""}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">SEZON</label>
                <select id="admRaceSeason" onchange="window.F1TRAdmin.setRaceSeason(this.value)" class="f1-input text-xs">
                  ${seasons.map(s => `<option value="${s}" ${s === raceSeasonSel ? 'selected' : ''}>${s}</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">YARIŞ / PİST ADI</label>
                <input id="admRaceName" type="text" placeholder="Örn: Bahreyn GP" class="f1-input text-xs">
              </div>
              <div>
                <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">PUANLAMA</label>
                <select id="admRaceScoring" class="f1-input text-xs">
                  <option value="gp">Ana Yarış (GP)</option>
                  <option value="sprint">Sprint Yarışı</option>
                  <option value="none">Puansız / Özel</option>
                </select>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">POLE POZİSYONU</label>
                <input id="admRacePole" type="text" placeholder="@pilot..." class="f1-input font-mono text-xs">
              </div>
              <div>
                <label class="block text-[10px] font-racing uppercase text-slate-400 mb-1">EN HIZLI TUR (EHT)</label>
                <input id="admRaceFl" type="text" placeholder="@pilot..." class="f1-input font-mono text-xs">
              </div>
            </div>

            <!-- Hızlı Pilot Butonları -->
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-racing uppercase tracking-wider text-slate-400">HIZLI PİLOT EKLE (P1'DEN SIRAYLA TIKLA)</span>
                <button onclick="window.F1TRAdmin.pasteRaceList()" class="text-[11px] font-bold text-cyan-400 hover:underline">Toplu Liste Yapıştır</button>
              </div>
              <div class="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl bg-black/35 border border-white/[0.06]">
                ${allPilots.map(p => {
                  const used = raceDraftPilots.some(x => x.pilot === p);
                  return `<button onclick="window.F1TRAdmin.addPilotToRace('${p}')" class="px-2.5 py-1 rounded-lg font-mono text-[11px] transition ${used ? 'bg-red-600/25 text-red-300 border border-red-500/40' : 'bg-white/[0.07] hover:bg-white/15 text-slate-200'}">${p}</button>`;
                }).join("")}
              </div>
              <div class="flex gap-2">
                <input id="admCustomRacePilot" type="text" placeholder="Listede olmayan pilot (@isim)..." class="f1-input font-mono text-xs" onkeydown="if(event.key==='Enter') window.F1TRAdmin.addCustomPilotToRace()">
                <button onclick="window.F1TRAdmin.addCustomPilotToRace()" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white shrink-0">Sıraya Ekle</button>
              </div>
            </div>

            <!-- Seçilen Sıralama -->
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-white">Yarış Sıralaması (${raceDraftPilots.length} Pilot)</span>
                <button onclick="window.F1TRAdmin.clearRaceDraft()" class="text-[11px] font-bold text-red-400 hover:underline">Listeyi Temizle</button>
              </div>
              <div class="space-y-1 max-h-56 overflow-y-auto p-2.5 rounded-xl bg-black/45 border border-white/10">
                ${raceDraftPilots.length ? raceDraftPilots.map((item, idx) => `
                  <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] text-xs font-mono">
                    <div class="flex items-center gap-2">
                      <span class="text-amber-300 font-bold w-7">P${idx + 1}</span>
                      <span class="text-white font-semibold">${item.pilot}</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <button onclick="window.F1TRAdmin.toggleRaceDnf(${idx})" class="px-2 py-0.5 rounded text-[10px] font-bold ${item.dnf ? 'bg-red-600 text-white' : 'bg-white/10 text-slate-400'}">DNF</button>
                      <button onclick="window.F1TRAdmin.removeRacePilot(${idx})" class="px-2 py-0.5 rounded bg-white/10 hover:bg-red-600/40 text-slate-300 text-[10px]">✕</button>
                    </div>
                  </div>
                `).join("") : `<div class="text-center py-4 text-xs text-slate-500">Yukarıdan pilot seçerek P1'den itibaren sırala.</div>`}
              </div>
            </div>

            <button onclick="window.F1TRAdmin.saveRaceResult()" class="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-racing text-sm font-bold uppercase tracking-wider shadow-lg">
              ${raceEditId ? "Değişiklikleri Kaydet (Firebase)" : "Yarış Sonucunu Kaydet (Firebase)"}
            </button>
          </div>

          <!-- SAĞ: KAYITLI YARIŞLAR + SEZONLUK KADRO + ŞAMPİYON -->
          <div class="lg:col-span-5 space-y-5">
            <!-- Kayıtlı Yarışları Düzenle / Sil -->
            <div class="panel-obsidian rounded-2xl p-5 space-y-3">
              <div class="font-racing italic font-black text-lg uppercase text-white">KAYITLI YARIŞLARI DÜZENLE / SİL</div>
              <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                ${(data.races || []).slice(0, 30).map(r => `
                  <div class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/40 border border-white/[0.06]">
                    <div class="min-w-0">
                      <div class="text-[9.5px] font-mono text-slate-400 uppercase">${r.season} ${(r.qualifying && r.qualifying.length) ? '<span class="text-emerald-400 ml-1">Q✓</span>' : ''}</div>
                      <div class="font-racing italic font-bold text-sm text-white truncate">${r.raceName}</div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button onclick="window.F1TRAdmin.editRace('${r.id}')" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white">Düzenle</button>
                      <button onclick="window.F1TRAdmin.deleteRace('${r.id}')" class="px-2.5 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-[11px] font-bold text-red-300">Sil</button>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>

            <!-- Sezonluk Takım Kadrosu & Yeni Sezon -->
            <div id="adm-roster" class="panel-obsidian rounded-2xl p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="font-racing italic font-black text-lg uppercase text-white">SEZONLUK TAKIM KADROSU</div>
                <select onchange="window.F1TRAdmin.setRosterSeason(this.value)" class="f1-input !w-auto text-xs">
                  ${seasons.map(s => `<option value="${s}" ${s === rosterSeasonSel ? 'selected' : ''}>${s}</option>`).join("")}
                </select>
              </div>
              <div class="grid grid-cols-12 gap-2">
                <input id="admRosterPilot" type="text" placeholder="@pilot..." class="col-span-5 f1-input font-mono text-xs">
                <select id="admRosterTeam" class="col-span-5 f1-input text-xs">
                  ${window.F1TR_TEAM_LIST.map(t => `<option value="${t}">${t}</option>`).join("")}
                </select>
                <button onclick="window.F1TRAdmin.saveRosterEntry()" class="col-span-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs">+</button>
              </div>
              <div class="space-y-1 max-h-44 overflow-y-auto pr-1">
                ${rosterEntries.map(([p, t]) => {
                  const tm = window.getTeamMeta(t);
                  return `
                    <div class="flex items-center justify-between px-3 py-1.5 rounded-lg bg-black/40 border border-white/[0.06] text-xs font-mono">
                      <div class="flex items-center gap-2">
                        <span class="w-1.5 h-4 rounded-full" style="background:${tm.color};"></span>
                        <span class="text-white font-bold">${p}</span>
                        <span style="color:${tm.colorLight};">${t}</span>
                      </div>
                      <button onclick="window.F1TRAdmin.removeRosterEntry('${p}')" class="text-red-400 hover:text-red-300 font-bold">✕</button>
                    </div>
                  `;
                }).join("")}
              </div>
              <div class="pt-2 border-t border-white/[0.07] flex gap-2">
                <input id="admNewSeasonName" type="text" placeholder="Yeni sezon adı (örn: Beşinci Sezon All-Star)..." class="f1-input text-xs">
                <button onclick="window.F1TRAdmin.createNewSeason()" class="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-racing text-xs font-bold uppercase shrink-0">+ Sezon Aç</button>
              </div>
            </div>
          </div>
        </section>

        <!-- 4. HIZLI SIRALAMA GİRİŞİ (Q1 / Q2 / Q3 & POLE) -->
        <section id="adm-quali" class="panel-obsidian rounded-2xl p-5 space-y-4 border-orange-400/25">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-orange-400">⏱️ HIZLI SIRALAMA GİRİŞİ (Q1 / Q2 / Q3 & POLE)</div>
              <h3 class="font-racing italic font-black text-xl uppercase text-white">TÜM SEZONLARIN SIRALAMA TURLARINI GİR</h3>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <select onchange="window.F1TRAdmin.setQualiSeason(this.value)" class="f1-input !w-auto text-xs">
                ${seasons.map(s => `<option value="${s}" ${s === qualiSeasonSel ? 'selected' : ''}>${s}</option>`).join("")}
              </select>
              <select onchange="window.F1TRAdmin.setQualiRace(this.value)" class="f1-input !w-auto text-xs">
                ${qualiRaces.map(r => `<option value="${r.id}" ${r.id === qualiRaceId ? 'selected' : ''}>${(r.qualifying && r.qualifying.length) ? '✓ ' : ''}${r.raceName}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div class="lg:col-span-6 space-y-2.5">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-racing uppercase text-slate-400">PİLOTLAR (P1 → P20 SIRAYLA TIKLA)</span>
                <button onclick="window.F1TRAdmin.clearQualiDraft()" class="text-red-400 font-bold hover:underline">Temizle</button>
              </div>
              <div class="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-2.5 rounded-xl bg-black/40 border border-white/[0.06]">
                ${allPilots.map(p => {
                  const used = qualiDraft.includes(p);
                  return `<button onclick="window.F1TRAdmin.addPilotToQuali('${p}')" class="px-2.5 py-1 rounded-lg font-mono text-[11px] transition ${used ? 'bg-orange-500/25 text-orange-300 border border-orange-400/40' : 'bg-white/[0.07] hover:bg-white/15 text-slate-200'}">${p}</button>`;
                }).join("")}
              </div>
            </div>
            <div class="lg:col-span-6 space-y-2.5">
              <div class="text-xs font-bold text-white">Sıralama Dizilimi (${qualiDraft.length} Pilot)</div>
              <div class="space-y-1 max-h-48 overflow-y-auto p-2.5 rounded-xl bg-black/45 border border-white/10">
                ${qualiDraft.map((p, idx) => {
                  const seg = idx < 10 ? "Q3" : idx < 15 ? "Q2" : "Q1";
                  const segCls = idx < 10 ? "text-emerald-400" : idx < 15 ? "text-cyan-400" : "text-red-400";
                  return `
                    <div class="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.04] text-xs font-mono">
                      <div><span class="text-amber-300 font-bold mr-2">P${idx + 1}</span><span class="text-white font-semibold">${p}</span> <span class="text-[10px] font-bold ml-1 ${segCls}">${seg}</span></div>
                      <button onclick="window.F1TRAdmin.removeQualiPilot(${idx})" class="text-slate-400 hover:text-red-400">✕</button>
                    </div>
                  `;
                }).join("") || `<div class="text-center py-4 text-xs text-slate-500">Soldan pilotlara tıklayarak P1'den itibaren sırala.</div>`}
              </div>
              <button onclick="window.F1TRAdmin.saveQuali()" class="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-racing text-xs font-bold uppercase tracking-wider">Sıralamayı Kaydet & P1'i Pole Yap</button>
            </div>
          </div>
        </section>

        <!-- 5. PUAN SİSTEMİ & RESMİ PUAN İŞLEMLERİ (+/-) -->
        <section id="adm-scoring" class="panel-obsidian rounded-2xl p-5 space-y-4 border-amber-400/25">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-racing italic font-black text-xl uppercase text-amber-300">⚖️ PUAN SİSTEMİ & RESMİ İŞLEMLER (+/-)</h3>
            <div class="flex flex-wrap gap-1.5">
              <button onclick="window.F1TRAdmin.applyScoringPreset('modern')" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white">F1 Modern (25-1)</button>
              <button onclick="window.F1TRAdmin.applyScoringPreset('top20')" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white">İlk 20 (20-1)</button>
              <button onclick="window.F1TRAdmin.applyScoringPreset('classic')" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white">Klasik (10-1)</button>
            </div>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="lg:col-span-7 space-y-3">
              <div class="text-[10px] font-mono font-bold text-cyan-400 uppercase">ANA YARIŞ (GP) SIRA PUANLARI (P1 – P10)</div>
              <div class="grid grid-cols-5 gap-2">
                ${Array.from({length: 10}, (_, i) => `
                  <div class="p-2 rounded-lg bg-black/40 border border-white/10">
                    <div class="text-[9px] font-mono text-slate-400">P${i + 1}</div>
                    <input id="admGpP${i}" type="number" value="${(scoring.gp && scoring.gp[i]) || 0}" class="w-full bg-transparent text-white font-mono font-bold text-sm focus:outline-none">
                  </div>
                `).join("")}
              </div>
              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[10px] font-mono text-slate-400 mb-1">En Hızlı Tur Bonusu</label>
                  <input id="admFlBonus" type="number" value="${scoring.flBonus ?? 1}" class="f1-input font-mono text-xs">
                </div>
                <div>
                  <label class="block text-[10px] font-mono text-slate-400 mb-1">Pole Pozisyonu Bonusu</label>
                  <input id="admPoleBonus" type="number" value="${scoring.poleBonus ?? 0}" class="f1-input font-mono text-xs">
                </div>
              </div>
              <button onclick="window.F1TRAdmin.saveScoring()" class="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-racing text-xs font-bold uppercase tracking-wider">Puan Sistemini Kaydet & Uygula</button>
            </div>
            <div class="lg:col-span-5 space-y-2.5 p-4 rounded-xl bg-black/35 border border-white/[0.08]">
              <div class="text-xs font-racing font-bold uppercase text-amber-300">RESMİ PUAN EKLE / CEZA DÜŞ (+/-)</div>
              <select id="admAdjSeason" class="f1-input text-xs">
                ${seasons.map(s => `<option value="${s}">${s}</option>`).join("")}
              </select>
              <div class="grid grid-cols-2 gap-2">
                <input id="admAdjTarget" type="text" placeholder="@pilot veya Takım..." class="f1-input font-mono text-xs">
                <input id="admAdjDelta" type="number" placeholder="+10 / -5" class="f1-input font-mono text-xs">
              </div>
              <input id="admAdjNote" type="text" placeholder="Not (Örn: Pist dışı ceza / Ek puan)..." class="f1-input text-xs">
              <button onclick="window.F1TRAdmin.addPointAdjustment()" class="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-racing text-xs font-bold uppercase">Resmi Puan İşlemini Ekle</button>
            </div>
          </div>
        </section>

        <!-- 6. MİNİ LİG TURNUVA AĞACI & POLE YÖNETİMİ -->
        <section id="adm-bracket" class="panel-obsidian rounded-2xl p-5 space-y-4 border-purple-400/25">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-purple-300">🏟️ MİNİ LİG TURNUVA AĞACI & POLE YÖNETİMİ</div>
              <h3 class="font-racing italic font-black text-xl uppercase text-white">TURNUVA EŞLEŞMELERİ & POLE'LERİ YÖNET</h3>
            </div>
            <div class="flex items-center gap-2">
              <button onclick="window.F1TRAdmin.setBracketKey('miniLig1')" class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold ${bracketKey === 'miniLig1' ? 'bg-purple-600 text-white' : 'bg-white/10 text-slate-300'}">Mini Lig 1 (1v1)</button>
              <button onclick="window.F1TRAdmin.setBracketKey('miniLig2')" class="px-3 py-1.5 rounded-lg text-xs font-racing font-bold ${bracketKey === 'miniLig2' ? 'bg-purple-600 text-white' : 'bg-white/10 text-slate-300'}">Mini Lig 2 (2v2 → 1v1)</button>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            ${(tCur.r16 || []).map((m, i) => renderBracketEditBox(m, `Son 16 — M${i+1}`, `r16.${i}`)).join("")}
            ${(tCur.qf || []).map((m, i) => renderBracketEditBox(m, `Çeyrek Final ${i+1}`, `qf.${i}`)).join("")}
            ${(tCur.sf || []).map((m, i) => renderBracketEditBox(m, `Yarı Final ${i+1}`, `sf.${i}`)).join("")}
            ${tCur.teamFinal ? renderBracketEditBox(tCur.teamFinal, "Takım Finali", "teamFinal") : ""}
            ${tCur.final ? renderBracketEditBox(tCur.final, "🏆 BÜYÜK FİNAL", "final") : ""}
            ${tCur.grandFinal ? renderBracketEditBox(tCur.grandFinal, "🏆 BÜYÜK FİNAL", "grandFinal") : ""}
            ${tCur.third ? renderBracketEditBox(tCur.third, "🥉 3.LÜK MAÇI", "third") : ""}
            ${tCur.thirdMatch ? renderBracketEditBox(tCur.thirdMatch, "🥉 3.LÜK MAÇI", "thirdMatch") : ""}
          </div>
        </section>

        <!-- 7. ŞAMPİYON TAÇLANDIR & FIREBASE / SİSTEM -->
        <section id="adm-champions" class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div class="panel-obsidian rounded-2xl p-5 space-y-3.5 border-amber-400/25">
            <div class="flex items-center justify-between gap-2">
              <div class="font-racing italic font-black text-lg uppercase text-amber-300">🏆 ŞAMPİYON TAÇLANDIR</div>
              <button onclick="window.F1TRAdmin.pullSeasonLeaders()" class="px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 font-racing text-xs font-bold transition">Liderleri Çek</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select id="admChampSeason" class="f1-input text-xs">
                ${Array.from(new Set([...seasons, "Mini Lig 1", "Mini Lig 2"])).map(s => `<option value="${s}">${s}</option>`).join("")}
              </select>
              <input id="admChampDriver" type="text" placeholder="WDC Pilot..." class="f1-input font-mono text-xs">
              <input id="admChampTeam" type="text" list="f1trTeamsDatalist" placeholder="WCC Takım..." class="f1-input text-xs">
              <datalist id="f1trTeamsDatalist">
                ${window.F1TR_TEAM_LIST.map(t => `<option value="${t}"></option>`).join("")}
              </datalist>
            </div>
            <input id="admChampNote" type="text" placeholder="Kısa şampiyonluk notu..." class="f1-input text-xs">
            <button onclick="window.F1TRAdmin.saveChampion()" class="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-racing text-sm font-black uppercase tracking-wider shadow">Şampiyonu Kaydet</button>

            <div class="space-y-2 max-h-60 overflow-y-auto pr-1 pt-1">
              ${(data.champions || []).map((c, idx) => `
                <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/[0.08] hover:border-amber-400/35 transition">
                  <div class="min-w-0">
                    <div class="font-racing text-[10px] font-bold uppercase tracking-wider text-amber-300">${c.season}</div>
                    <div class="flex flex-wrap items-center gap-2.5 mt-0.5 font-mono text-xs">
                      <span class="text-white font-bold">👑 ${c.driver}</span>
                      ${c.team ? `<span class="text-cyan-300 font-bold">🏆 ${c.team}</span>` : ""}
                    </div>
                    ${c.note ? `<div class="text-[10.5px] italic text-slate-400 truncate mt-0.5">"${c.note}"</div>` : ""}
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button onclick="window.F1TRAdmin.loadChampionToForm(${idx})" title="Düzenle" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-slate-200">✏️</button>
                    <button onclick="window.F1TRAdmin.deleteChampion(${idx})" title="Sil" class="px-2 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-xs font-bold text-red-400">×</button>
                  </div>
                </div>
              `).join("") || `<div class="text-center py-3 text-xs text-slate-500">Henüz kayıtlı şampiyon yok.</div>`}
            </div>
          </div>
          <div class="panel-obsidian rounded-2xl p-5 space-y-3 border-emerald-400/25">
            <div class="font-racing italic font-black text-lg uppercase text-emerald-300">⚙️ FIREBASE & GÜVENLİK</div>
            <div class="flex flex-wrap gap-2">
              <button onclick="window.F1TRApp.forcePushArchive()" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-racing text-xs font-bold uppercase">🚀 Tüm Arşivi Firebase'e Bas</button>
              <button onclick="window.F1TRApp.changeAdminPass()" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white">🔑 Şifre Değiştir</button>
              <button onclick="window.F1TRApp.downloadDataJson()" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-200">⬇ data.json İndir</button>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  return {
    renderView,
    saveCountdown() {
      const data = window.F1TRApp.getStateData();
      if (!data.meta) data.meta = {};
      data.meta.countdown = {
        enabled: !!document.getElementById("admCdEnabled")?.checked,
        title: (document.getElementById("admCdTitle")?.value || "").trim() || "SONRAKİ YARIŞ",
        target: document.getElementById("admCdTarget")?.value || "2027-01-19T21:00"
      };
      window.F1TRApp.commitAdminChange("Geri sayım sayacı güncellendi ve canlıya alındı!");
    },
    publishNews() {
      const data = window.F1TRApp.getStateData();
      const title = (document.getElementById("admNewsTitle")?.value || "").trim();
      const body = (document.getElementById("admNewsBody")?.value || "").trim();
      if (!title || !body) { window.F1TRApp.toast("Başlık ve metin zorunlu!"); return; }
      const item = {
        id: "news_" + Date.now(),
        title,
        category: document.getElementById("admNewsCat")?.value || "SON DAKİKA",
        summary: (document.getElementById("admNewsSummary")?.value || "").trim() || body.slice(0, 120),
        body,
        image: (document.getElementById("admNewsImg")?.value || "").trim(),
        pilots: (document.getElementById("admNewsPilots")?.value || "").split(",").map(s => s.trim()).filter(Boolean),
        breaking: !!document.getElementById("admNewsBreak")?.checked,
        date: new Date().toLocaleDateString("tr-TR")
      };
      if (!Array.isArray(data.news)) data.news = [];
      data.news.unshift(item);
      window.F1TRApp.commitAdminChange("Haber yayınlandı ve Firebase'e kaydedildi!");
    },
    deleteNews(idx) {
      const data = window.F1TRApp.getStateData();
      if (!confirm("Bu haberi silmek istediğine emin misin?")) return;
      data.news.splice(idx, 1);
      window.F1TRApp.commitAdminChange("Haber silindi.");
    },
    setRaceSeason(s) { raceSeasonSel = s; window.F1TRApp.refreshView(); },
    addPilotToRace(p) {
      if (raceDraftPilots.some(x => x.pilot === p)) return;
      raceDraftPilots.push({ pilot: p, dnf: false });
      window.F1TRApp.refreshView();
    },
    addCustomPilotToRace() {
      const inp = document.getElementById("admCustomRacePilot");
      const v = (inp?.value || "").trim();
      if (!v) return;
      this.addPilotToRace(v.startsWith("@") ? v : "@" + v);
    },
    toggleRaceDnf(idx) { if (raceDraftPilots[idx]) { raceDraftPilots[idx].dnf = !raceDraftPilots[idx].dnf; window.F1TRApp.refreshView(); } },
    removeRacePilot(idx) { raceDraftPilots.splice(idx, 1); window.F1TRApp.refreshView(); },
    clearRaceDraft() { raceDraftPilots = []; raceEditId = null; window.F1TRApp.refreshView(); },
    pasteRaceList() {
      const raw = prompt("Pilotları P1'den itibaren alt alta veya virgülle yapıştır:");
      if (!raw) return;
      const list = raw.split(/[\n,]+/).map(s => s.replace(/^\d+[\.\)\-\s]*/, "").trim()).filter(Boolean);
      raceDraftPilots = list.map(p => ({ pilot: p, dnf: false }));
      window.F1TRApp.refreshView();
    },
    editRace(id) {
      const data = window.F1TRApp.getStateData();
      const r = (data.races || []).find(x => x.id === id);
      if (!r) return;
      raceEditId = id;
      raceSeasonSel = r.season;
      raceDraftPilots = (r.results || []).map(x => ({ pilot: x.pilot, dnf: !!x.dnf }));
      window.F1TRApp.refreshView();
      setTimeout(() => {
        if (document.getElementById("admRaceName")) document.getElementById("admRaceName").value = r.raceName || "";
        if (document.getElementById("admRacePole")) document.getElementById("admRacePole").value = r.pole || "";
        if (document.getElementById("admRaceFl")) document.getElementById("admRaceFl").value = r.fastestLap || "";
        if (document.getElementById("admRaceScoring")) document.getElementById("admRaceScoring").value = r.scoring || "gp";
      }, 30);
    },
    deleteRace(id) {
      const data = window.F1TRApp.getStateData();
      if (!confirm("Bu yarışı kalıcı olarak silmek istiyor musun?")) return;
      data.races = (data.races || []).filter(r => r.id !== id);
      window.F1TRApp.commitAdminChange("Yarış silindi ve Firebase güncellendi.");
    },
    saveRaceResult() {
      const data = window.F1TRApp.getStateData();
      const raceName = (document.getElementById("admRaceName")?.value || "").trim();
      if (!raceName || !raceDraftPilots.length) { window.F1TRApp.toast("Yarış adı ve en az 1 pilot gerekli!"); return; }
      const obj = {
        id: raceEditId || ("race_" + Date.now()),
        season: document.getElementById("admRaceSeason")?.value || raceSeasonSel,
        raceName,
        scoring: document.getElementById("admRaceScoring")?.value || "gp",
        pole: (document.getElementById("admRacePole")?.value || "").trim(),
        fastestLap: (document.getElementById("admRaceFl")?.value || "").trim(),
        results: raceDraftPilots.map(x => ({ pilot: x.pilot, dnf: !!x.dnf })),
        qualifying: []
      };
      if (raceEditId) {
        const idx = (data.races || []).findIndex(r => r.id === raceEditId);
        if (idx !== -1) {
          obj.qualifying = data.races[idx].qualifying || [];
          data.races[idx] = obj;
        }
      } else {
        data.races.unshift(obj);
      }
      raceEditId = null;
      raceDraftPilots = [];
      window.F1TRApp.commitAdminChange("Yarış sonucu kaydedildi ve canlı siteye işlendi!");
    },
    setRosterSeason(s) { rosterSeasonSel = s; window.F1TRApp.refreshView(); },
    saveRosterEntry() {
      const data = window.F1TRApp.getStateData();
      const p = (document.getElementById("admRosterPilot")?.value || "").trim();
      const t = document.getElementById("admRosterTeam")?.value || "Williams";
      if (!p) return;
      if (!data.rosters[rosterSeasonSel]) data.rosters[rosterSeasonSel] = {};
      data.rosters[rosterSeasonSel][p] = t;
      window.F1TRApp.commitAdminChange(`${p} → ${t} kadroya eklendi!`);
    },
    removeRosterEntry(p) {
      const data = window.F1TRApp.getStateData();
      if (data.rosters[rosterSeasonSel]) delete data.rosters[rosterSeasonSel][p];
      window.F1TRApp.commitAdminChange(`${p} kadrodan çıkarıldı.`);
    },
    createNewSeason() {
      const data = window.F1TRApp.getStateData();
      const name = (document.getElementById("admNewSeasonName")?.value || "").trim();
      if (!name) return;
      if (!data.rosters[name]) data.rosters[name] = {};
      rosterSeasonSel = name;
      raceSeasonSel = name;
      window.F1TRApp.commitAdminChange(`"${name}" sezonu oluşturuldu!`);
    },
    setQualiSeason(s) { qualiSeasonSel = s; qualiRaceId = ""; window.F1TRApp.refreshView(); },
    setQualiRace(id) {
      qualiRaceId = id;
      const data = window.F1TRApp.getStateData();
      const r = (data.races || []).find(x => x.id === id);
      qualiDraft = r ? (r.qualifying || []).map(x => x.pilot) : [];
      window.F1TRApp.refreshView();
    },
    addPilotToQuali(p) { if (!qualiDraft.includes(p)) { qualiDraft.push(p); window.F1TRApp.refreshView(); } },
    removeQualiPilot(idx) { qualiDraft.splice(idx, 1); window.F1TRApp.refreshView(); },
    clearQualiDraft() { qualiDraft = []; window.F1TRApp.refreshView(); },
    saveQuali() {
      const data = window.F1TRApp.getStateData();
      const r = (data.races || []).find(x => x.id === qualiRaceId);
      if (!r) { window.F1TRApp.toast("Önce bir yarış seç!"); return; }
      r.qualifying = qualiDraft.map(p => ({ pilot: p }));
      if (qualiDraft[0]) r.pole = qualiDraft[0];
      window.F1TRApp.commitAdminChange("Sıralama turları ve Pole kaydedildi!");
    },
    applyScoringPreset(type) {
      const presets = {
        modern: [25,18,15,12,10,8,6,4,2,1],
        top20: [20,19,18,17,16,15,14,13,12,11],
        classic: [10,8,6,5,4,3,2,1,0,0]
      };
      (presets[type] || presets.modern).forEach((v, i) => {
        const el = document.getElementById("admGpP" + i);
        if (el) el.value = v;
      });
    },
    saveScoring() {
      const data = window.F1TRApp.getStateData();
      if (!data.scoringConfig) data.scoringConfig = {};
      const gp = Array.from({length: 10}, (_, i) => Number(document.getElementById("admGpP" + i)?.value || 0));
      data.scoringConfig.DEFAULT = Object.assign(data.scoringConfig.DEFAULT || {}, {
        gp,
        flBonus: Number(document.getElementById("admFlBonus")?.value || 0),
        poleBonus: Number(document.getElementById("admPoleBonus")?.value || 0)
      });
      window.F1TRApp.commitAdminChange("Puan sistemi kaydedildi ve uygulandı!");
    },
    addPointAdjustment() {
      const data = window.F1TRApp.getStateData();
      const target = (document.getElementById("admAdjTarget")?.value || "").trim();
      const delta = Number(document.getElementById("admAdjDelta")?.value || 0);
      if (!target || !delta) { window.F1TRApp.toast("Pilot/Takım ve puan farkı gir!"); return; }
      if (!Array.isArray(data.pointAdjustments)) data.pointAdjustments = [];
      data.pointAdjustments.push({
        season: document.getElementById("admAdjSeason")?.value || raceSeasonSel,
        target, delta,
        note: (document.getElementById("admAdjNote")?.value || "").trim()
      });
      window.F1TRApp.commitAdminChange(`${target} için ${delta > 0 ? '+' : ''}${delta} puan işlendi!`);
    },
    setBracketKey(k) { bracketKey = k; window.F1TRApp.refreshView(); },
    setMatchWinner(path, sideNum) {
      const data = window.F1TRApp.getStateData();
      const t = data.tournaments && data.tournaments[bracketKey];
      if (!t) return;
      const parts = path.split(".");
      const m = parts.length === 2 ? t[parts[0]][Number(parts[1])] : t[parts[0]];
      if (!m) return;
      m.winner = sideNum;
      window.F1TRApp.commitAdminChange("Turnuva maç sonucu kaydedildi!");
    },
    setMatchPole(path, sideNum) {
      const data = window.F1TRApp.getStateData();
      const t = data.tournaments && data.tournaments[bracketKey];
      if (!t) return;
      const parts = path.split(".");
      const m = parts.length === 2 ? t[parts[0]][Number(parts[1])] : t[parts[0]];
      if (!m) return;
      const side = sideNum === 1 ? (m.p1 || (m.t1 && m.t1.p1)) : (m.p2 || (m.t2 && m.t2.p1));
      m.pole = (m.pole === side) ? "" : side;
      window.F1TRApp.commitAdminChange("Turnuva Pole kaydı güncellendi!");
    },
    pullSeasonLeaders() {
      const data = window.F1TRApp.getStateData();
      const s = document.getElementById("admChampSeason")?.value;
      if (!s) return;
      const st = window.F1TREngine.computeStandings(data, s);
      const topD = st.drivers && st.drivers[0] ? st.drivers[0].pilot : "";
      const topT = st.teams && st.teams[0] ? st.teams[0].team : "";
      if (document.getElementById("admChampDriver")) document.getElementById("admChampDriver").value = topD;
      if (document.getElementById("admChampTeam")) document.getElementById("admChampTeam").value = topT;
      window.F1TRApp.toast(topD ? `${s} liderleri çekildi: ${topD} / ${topT}` : `${s} için puan verisi bulunamadı.`);
    },
    saveChampion() {
      const data = window.F1TRApp.getStateData();
      const season = (document.getElementById("admChampSeason")?.value || "").trim();
      const driver = (document.getElementById("admChampDriver")?.value || "").trim();
      const team = (document.getElementById("admChampTeam")?.value || "").trim();
      const note = (document.getElementById("admChampNote")?.value || "").trim();
      if (!season || !driver) { window.F1TRApp.toast("Sezon ve WDC Pilot adı zorunlu!"); return; }
      if (!Array.isArray(data.champions)) data.champions = [];
      const existingIdx = data.champions.findIndex(c => c.season === season);
      if (existingIdx !== -1) {
        data.champions[existingIdx] = { season, driver, team, note };
      } else {
        data.champions.push({ season, driver, team, note });
      }
      window.F1TRApp.commitAdminChange(`${season} şampiyonu kaydedildi ve Firebase'e işlendi!`);
    },
    loadChampionToForm(idx) {
      const data = window.F1TRApp.getStateData();
      const c = (data.champions || [])[idx];
      if (!c) return;
      const sEl = document.getElementById("admChampSeason");
      if (sEl) {
        if (!Array.from(sEl.options).some(o => o.value === c.season)) {
          const opt = document.createElement("option");
          opt.value = c.season; opt.textContent = c.season;
          sEl.appendChild(opt);
        }
        sEl.value = c.season;
      }
      if (document.getElementById("admChampDriver")) document.getElementById("admChampDriver").value = c.driver || "";
      if (document.getElementById("admChampTeam")) document.getElementById("admChampTeam").value = c.team || "";
      if (document.getElementById("admChampNote")) document.getElementById("admChampNote").value = c.note || "";
      window.F1TRApp.toast(`${c.season} düzenleme için forma yüklendi.`);
    },
    deleteChampion(idx) {
      const data = window.F1TRApp.getStateData();
      const c = (data.champions || [])[idx];
      if (!c || !confirm(`${c.season} şampiyon kaydını silmek istiyor musun?`)) return;
      data.champions.splice(idx, 1);
      window.F1TRApp.commitAdminChange(`${c.season} şampiyon kaydı silindi.`);
    }
  };
})();
