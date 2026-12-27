/* ==========================================================================
   F1TR İstatistik & Puanlama Motoru (WDC, WCC, All-Time, H2H, Kariyer)
   4 Sezon + 2 Mini Lig + Yeni Eklenen Sezonlarla %100 Birebir Uyumlu
   ========================================================================== */

window.F1TREngine = (function() {
  const SEASON_ORDER_PRIORITY = [
    "Beşinci Sezon — All-Star",
    "Beşinci Sezon",
    "Dördüncü Sezon",
    "Üçüncü Sezon",
    "İkinci Sezon",
    "Birinci Sezon"
  ];

  function isMainSeason(seasonName) {
    if (!seasonName) return false;
    return !seasonName.toLowerCase().includes("mini lig");
  }

  function getSeasonsList(data) {
    const set = new Set();
    Object.keys(data.rosters || {}).forEach(s => { if (isMainSeason(s)) set.add(s); });
    (data.races || []).forEach(r => { if (isMainSeason(r.season)) set.add(r.season); });
    const list = Array.from(set);
    list.sort((a, b) => {
      const ia = SEASON_ORDER_PRIORITY.indexOf(a);
      const ib = SEASON_ORDER_PRIORITY.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b.localeCompare(a, "tr");
    });
    return list;
  }

  function getSeasonConfig(data, season) {
    const base = data.scoringConfig || {
      f1Points: [25,18,15,12,10,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0],
      sprintPoints: [8,7,6,5,4,3,2,1,0,0],
      fastestLapBonus: 1,
      fastestLapTopN: 10,
      poleBonus: 0,
      dnfGetsPoints: false
    };
    const ov = (base.seasonOverrides && base.seasonOverrides[season]) ? base.seasonOverrides[season] : {};
    return Object.assign({}, base, ov);
  }

  function getPilotTeam(data, season, pilot, entryTeam) {
    if (entryTeam) return entryTeam;
    if (data.rosters && data.rosters[season] && data.rosters[season][pilot]) {
      return data.rosters[season][pilot];
    }
    return "Bağımsız";
  }

  function getChampionMap(data) {
    const map = {};
    const teamMap = {};
    (data.champions || []).forEach(c => {
      if (!map[c.driver]) map[c.driver] = [];
      map[c.driver].push(c);
      if (c.team && isMainSeason(c.season)) {
        if (!teamMap[c.team]) teamMap[c.team] = [];
        teamMap[c.team].push(c);
      }
    });
    return { driverChamps: map, teamChamps: teamMap };
  }

  function computeStandings(data, seasonFilter) {
    const isAllTime = !seasonFilter || seasonFilter === "ALL";
    const races = (data.races || []).filter(r => {
      if (!isMainSeason(r.season)) return false;
      if (r.scoring === "none") return false;
      if (!isAllTime && r.season !== seasonFilter) return false;
      return true;
    });

    const drivers = {};
    const teams = {};
    const { driverChamps } = getChampionMap(data);

    // Ensure roster drivers for a specific season appear even if 0 races yet (e.g. new Season 5!)
    if (!isAllTime && data.rosters && data.rosters[seasonFilter]) {
      Object.entries(data.rosters[seasonFilter]).forEach(([pilot, team]) => {
        if (!drivers[pilot]) {
          drivers[pilot] = {
            pilot, races: 0, wins: 0, podiums: 0, poles: 0, fl: 0, dnfs: 0,
            posSum: 0, posCount: 0, points: 0, bestFinish: 99,
            teams: [team], currentTeam: team, seasonPoints: {}
          };
        }
        if (!teams[team]) {
          teams[team] = { team, wins: 0, podiums: 0, poles: 0, points: 0, drivers: [] };
        }
        if (!teams[team].drivers.includes(pilot)) teams[team].drivers.push(pilot);
      });
    }

    races.forEach(race => {
      const cfg = getSeasonConfig(data, race.season);
      const ptsArr = race.scoring === "sprint" ? cfg.sprintPoints : cfg.f1Points;
      const flBonus = cfg.fastestLapBonus || 0;
      const flTopN = cfg.fastestLapTopN || 10;
      const poleBonus = cfg.poleBonus || 0;

      (race.results || []).forEach((res, idx) => {
        const pilot = res.pilot;
        const pos = idx + 1;
        const dnf = !!res.dnf;
        const team = getPilotTeam(data, race.season, pilot, res.team);

        let pts = (dnf && !cfg.dnfGetsPoints) ? 0 : (ptsArr[idx] || 0);
        const isFL = race.fastestLap && race.fastestLap === pilot;
        const isPole = race.pole && race.pole === pilot;

        if (isFL && !dnf && pos <= flTopN && race.scoring !== "sprint") {
          pts += flBonus;
        }
        if (isPole && poleBonus > 0) {
          pts += poleBonus;
        }

        if (!drivers[pilot]) {
          drivers[pilot] = {
            pilot, races: 0, wins: 0, podiums: 0, poles: 0, fl: 0, dnfs: 0,
            posSum: 0, posCount: 0, points: 0, bestFinish: 99,
            teams: [], currentTeam: team, seasonPoints: {}
          };
        }
        const d = drivers[pilot];
        d.races += 1;
        if (dnf) d.dnfs += 1;
        if (!dnf && pos === 1) d.wins += 1;
        if (!dnf && pos <= 3) d.podiums += 1;
        if (isPole) d.poles += 1;
        if (isFL) d.fl += 1;
        if (!dnf && pos < d.bestFinish) d.bestFinish = pos;
        d.posSum += pos;
        d.posCount += 1;
        d.points += pts;
        d.seasonPoints[race.season] = (d.seasonPoints[race.season] || 0) + pts;
        if (!d.teams.includes(team)) d.teams.push(team);
        d.currentTeam = team;

        if (!teams[team]) {
          teams[team] = { team, wins: 0, podiums: 0, poles: 0, points: 0, drivers: [] };
        }
        const t = teams[team];
        if (!dnf && pos === 1) t.wins += 1;
        if (!dnf && pos <= 3) t.podiums += 1;
        if (isPole) t.poles += 1;
        t.points += pts;
        if (!t.drivers.includes(pilot)) t.drivers.push(pilot);
      });
    });

    // Apply rosterPoints (e.g. @semikonen +16 in Birinci Sezon)
    Object.entries(data.rosterPoints || {}).forEach(([season, map]) => {
      if (!isAllTime && season !== seasonFilter) return;
      Object.entries(map || {}).forEach(([pilot, extra]) => {
        if (!drivers[pilot]) return;
        drivers[pilot].points += extra;
        drivers[pilot].seasonPoints[season] = (drivers[pilot].seasonPoints[season] || 0) + extra;
        const tm = getPilotTeam(data, season, pilot, null);
        if (teams[tm]) teams[tm].points += extra;
      });
    });

    // Apply pointAdjustments
    (data.pointAdjustments || []).forEach(adj => {
      if (!isAllTime && adj.season !== seasonFilter) return;
      if (drivers[adj.pilot]) {
        drivers[adj.pilot].points += (adj.points || 0);
        const tm = getPilotTeam(data, adj.season, adj.pilot, null);
        if (teams[tm]) teams[tm].points += (adj.points || 0);
      }
    });

    // Compute WCC season championships count per team
    const teamTitles = {};
    getSeasonsList(data).forEach(s => {
      const sRaces = (data.races || []).filter(r => r.season === s && r.scoring !== "none");
      if (sRaces.length < 3) return; // only completed/active main seasons with races
      // Compute mini WCC for season s if season has champion in data.champions
      const hasChamp = (data.champions || []).some(c => c.season === s);
      if (!hasChamp) return;
      const tPts = {};
      sRaces.forEach(r => {
        const cfg = getSeasonConfig(data, s);
        const arr = r.scoring === "sprint" ? cfg.sprintPoints : cfg.f1Points;
        (r.results || []).forEach((res, idx) => {
          const tm = getPilotTeam(data, s, res.pilot, res.team);
          let p = (res.dnf && !cfg.dnfGetsPoints) ? 0 : (arr[idx] || 0);
          if (r.fastestLap === res.pilot && !res.dnf && (idx + 1) <= (cfg.fastestLapTopN || 10) && r.scoring !== "sprint") {
            p += (cfg.fastestLapBonus || 0);
          }
          tPts[tm] = (tPts[tm] || 0) + p;
        });
      });
      Object.entries((data.rosterPoints && data.rosterPoints[s]) || {}).forEach(([pil, ex]) => {
        const tm = getPilotTeam(data, s, pil, null);
        tPts[tm] = (tPts[tm] || 0) + ex;
      });
      const winner = Object.entries(tPts).sort((a, b) => b[1] - a[1])[0];
      if (winner) teamTitles[winner[0]] = (teamTitles[winner[0]] || 0) + 1;
    });

    const driverRows = Object.values(drivers).map(d => {
      const titles = driverChamps[d.pilot] || [];
      return Object.assign({}, d, {
        avgFinish: d.posCount ? (d.posSum / d.posCount) : 0,
        titles,
        titleCount: titles.length,
        nickname: (data.nicknames && data.nicknames[d.pilot]) || ""
      });
    }).sort((a, b) =>
      (b.points - a.points) ||
      (b.wins - a.wins) ||
      (b.podiums - a.podiums) ||
      (a.avgFinish - b.avgFinish)
    );

    const teamRows = Object.values(teams).map(t => Object.assign({}, t, {
      wccTitles: teamTitles[t.team] || 0
    })).sort((a, b) => (b.points - a.points) || (b.wins - a.wins) || (b.podiums - a.podiums));

    return {
      raceCount: races.length,
      drivers: driverRows,
      teams: teamRows
    };
  }

  function computeH2H(data, p1, p2, seasonFilter) {
    const isAllTime = !seasonFilter || seasonFilter === "ALL";
    const s = computeStandings(data, seasonFilter);
    const emptyD = (p) => ({ pilot: p, races: 0, wins: 0, podiums: 0, poles: 0, fl: 0, points: 0, avgFinish: 0, bestFinish: 99, dnfs: 0, titleCount: 0, teams: [], currentTeam: "" });
    const d1 = s.drivers.find(d => d.pilot === p1) || emptyD(p1);
    const d2 = s.drivers.find(d => d.pilot === p2) || emptyD(p2);

    let raceW1 = 0, raceW2 = 0, raceCommon = 0;
    let qualiW1 = 0, qualiW2 = 0, qualiCommon = 0;
    const recentRaces = [];
    const recentQualis = [];

    const makeQ = () => ({ starts: 0, poles: 0, frontRow: 0, q3: 0, q2: 0, q1: 0, bestGrid: 99, sumGrid: 0, avgGrid: 0, polePct: 0, q3Pct: 0 });
    const q1Stats = makeQ();
    const q2Stats = makeQ();

    const addQStat = (obj, pos) => {
      obj.starts++;
      obj.sumGrid += pos;
      if (pos < obj.bestGrid) obj.bestGrid = pos;
      if (pos === 1) obj.poles++;
      if (pos <= 2) obj.frontRow++;
      if (pos <= 10) obj.q3++;
      else if (pos <= 15) obj.q2++;
      else obj.q1++;
    };

    (data.races || []).forEach(r => {
      if (!isMainSeason(r.season) || r.scoring === "none") return;
      if (!isAllTime && r.season !== seasonFilter) return;

      const i1 = (r.results || []).findIndex(x => x.pilot === p1);
      const i2 = (r.results || []).findIndex(x => x.pilot === p2);
      if (i1 !== -1 && i2 !== -1) {
        raceCommon++;
        if (i1 < i2) raceW1++; else if (i2 < i1) raceW2++;
        recentRaces.push({
          id: r.id, season: r.season, raceName: r.raceName,
          p1Pos: i1 + 1, p2Pos: i2 + 1,
          p1Dnf: !!r.results[i1].dnf, p2Dnf: !!r.results[i2].dnf
        });
      }

      const q1 = (r.qualifying || []).findIndex(x => x.pilot === p1);
      const q2 = (r.qualifying || []).findIndex(x => x.pilot === p2);
      if (q1 !== -1) addQStat(q1Stats, q1 + 1);
      if (q2 !== -1) addQStat(q2Stats, q2 + 1);

      if (q1 !== -1 && q2 !== -1) {
        qualiCommon++;
        if (q1 < q2) qualiW1++; else if (q2 < q1) qualiW2++;
        recentQualis.push({
          id: r.id, season: r.season, raceName: r.raceName,
          p1Pos: q1 + 1, p2Pos: q2 + 1
        });
      }
    });

    [q1Stats, q2Stats].forEach(q => {
      if (q.starts > 0) {
        q.avgGrid = q.sumGrid / q.starts;
        q.polePct = (q.poles / q.starts) * 100;
        q.q3Pct = (q.q3 / q.starts) * 100;
      }
    });

    return {
      d1, d2,
      raceW1, raceW2, raceCommon, raceH2H1: raceW1, raceH2H2: raceW2, commonRaces: raceCommon,
      qualiW1, qualiW2, qualiCommon, qualiH2H1: qualiW1, qualiH2H2: qualiW2,
      q1Stats, q2Stats,
      recentRaces: recentRaces.slice(0, 8),
      recentQualis: recentQualis.slice(0, 8),
      recentBattles: recentRaces.slice(0, 8)
    };
  }

  function getPilotProfile(data, pilot) {
    const allTime = computeStandings(data, "ALL");
    const rankIdx = allTime.drivers.findIndex(d => d.pilot === pilot);
    const overall = allTime.drivers[rankIdx] || null;
    const seasons = getSeasonsList(data).map(season => {
      const st = computeStandings(data, season);
      const idx = st.drivers.findIndex(d => d.pilot === pilot);
      if (idx === -1) return null;
      return { season, rank: idx + 1, stats: st.drivers[idx] };
    }).filter(Boolean);

    const linkedNews = (data.news || []).filter(n => (n.pilots || []).includes(pilot));
    return { overall, allTimeRank: rankIdx + 1, seasons, linkedNews };
  }

  return {
    isMainSeason,
    getSeasonsList,
    getSeasonConfig,
    getPilotTeam,
    computeStandings,
    computeH2H,
    getPilotProfile
  };
})();
