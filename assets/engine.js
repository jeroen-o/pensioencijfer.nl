/* Pensioencijfer.nl — rekenkern (indicatief). Geen opslag, geen externe API's.
   Alle normen staan in NORMEN; controleer ze jaarlijks (Belastingplan, SVB, AFM). */
(function (g) {
  'use strict';

  var NORMEN = {
    jaar: 2026,
    // Box 1 (indicatief 2026) — onder AOW-leeftijd
    schijven: [{ tot: 38883, tarief: 0.3575 }, { tot: 78426, tarief: 0.3756 }, { tot: Infinity, tarief: 0.4950 }],
    // Box 1 — vanaf AOW-leeftijd (geboren na 1-1-1946)
    schijvenAOW: [{ tot: 38883, tarief: 0.1785 }, { tot: 78426, tarief: 0.3756 }, { tot: Infinity, tarief: 0.4950 }],
    ahk: { max: 3115, maxAOW: 1556, afbouwVanaf: 29736, afbouw: 0.06398 },
    // arbeidskorting 2026: per schijf [tot, basisbedrag, percentage over het meerdere]
    arbeidskorting: { max: 5685, schijven: [{ tot: 11965, basis: 0, perc: 0.08324 }, { tot: 25845, basis: 996, perc: 0.31009 }, { tot: 45592, basis: 5300, perc: 0.0195 }, { tot: 132920, basis: 5685, perc: -0.0651 }] },
    ouderenkorting: { max: 2067, grens: 46002, afbouw: 0.15, alleenstaand: 540 },
    // inkomensafhankelijke bijdrage Zvw (laag tarief) over pensioen, AOW en lijfrente; bij loon betaalt de werkgever
    zvw: { perc: 0.0485, max: 79409 },
    // arbeidsongeschiktheid (indicatief): 70% van het loon tot het maximum premieloon; na de loongerelateerde periode kan de uitkering lager worden
    ao: { perc: 0.70, maxLoon: 79409 },
    renteScenario: 0.02, // einde rentevaste periode: scenario met 2 procentpunt hogere rente
    // AOW bruto per jaar incl. vakantiegeld, bedragen SVB per 1 januari 2026: (1.637,57 + 106,55) x 12 en (1.122,12 + 76,10) x 12
    aow: { alleenstaand: 20929, samenwonend: 14379 },
    maxAftrekTarief: 0.3756,
    vroegpensioenKortingPerJaar: 0.065, // actuariële verlaging per jaar eerder (indicatief)
    factorAlleenstaand: 0.73,
    uitkeerJarenVermogen: 23,
    uitkeerJarenLijfrente: 20, // lijfrentekapitaal als belaste uitkering over 20 jaar (indicatief, zonder rendement) // eigen vermogen verspreid over pensioenperiode
    // Nibud minimum-voorbeeldbegroting juli 2025, AOW-huishouden: alle uitgaven behalve huur, incl. lokale lasten zonder kwijtschelding
    // alleenstaande 1.733 - 636 + 56 = 1.153 p/m; twee personen 2.440 - 670 + 76 = 1.846 p/m
    minimumBesteedbaar: { alleen: 13836, samen: 22152, bron: 'Nibud minimum-voorbeeldbegroting juli 2025' },
    // wettelijk sociaal minimum (Toeslagenwet), bruto per maand per 1 juli 2026, van 21 jaar tot de AOW-leeftijd (bron: UWV). Vanaf de AOW-leeftijd is de AOW het sociaal minimum.
    sociaalMinimum: { alleen: 1669.31, samen: 2337.00, woningdeler: 1086.20, peil: '1 juli 2026' },
    // minimaal bestedingspatroon per maand (Nibud, juli 2025, AOW-huishouden; zonder huur): [post, alleenstaande, twee personen]
    nibudPosten: [['Energie en water', 171, 195], ['Lokale lasten (zonder kwijtschelding)', 56, 76], ['Telefoon, televisie en internet', 64, 74], ['Zorgverzekering', 179, 358],
      ['Overige verzekeringen en bankkosten', 18, 29], ['Vervoer', 19, 37], ['Kleding, inboedel en onderhoud', 181, 254], ['Zelfzorg en eigen risico', 41, 77],
      ['Voeding', 264, 481], ['Persoonlijke verzorging, schoonmaak en diversen', 38, 68], ['Sociale participatie', 122, 197]],
    // inkomen in dezelfde Nibud-begroting per maand: AOW, vakantietoeslag, zorgtoeslag en huurtoeslag
    nibudInkomen: { alleen: 2135, samen: 2883, huurAlleen: 636, huurSamen: 670 },
    jaarruimte: { maxGrondslag: 137800, franchise: 19172, perc: 0.30, factorA: 6.27, max: 35589 }
  };

  /* ---------- formattering ---------- */
  var fmtE = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, minimumFractionDigits: 0 });
  var fmtN = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 });
  function euro(v) { return fmtE.format(Math.round(v || 0)).replace(/ /g, ' '); }
  function getal(v) { return fmtN.format(Math.round(v || 0)); }
  function pct(v, d) { return (v * 100).toFixed(d == null ? 0 : d).replace('.', ',') + '%'; }
  function parseEuro(s) {
    if (typeof s === 'number') return s;
    if (!s) return 0;
    s = String(s).replace(/[^\d,.-]/g, '');
    if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/\./g, '');
    var n = parseFloat(s); return isNaN(n) ? 0 : n;
  }
  function parsePct(s) { if (!s) return 0; var n = parseFloat(String(s).replace(',', '.')); return isNaN(n) ? 0 : n / 100; }
  var MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  function datum(d) { return d ? d.getDate() + ' ' + MAANDEN[d.getMonth()] + ' ' + d.getFullYear() : '—'; }
  function datumKort(d) { return d ? d.getDate() + '-' + (d.getMonth() + 1) + '-' + d.getFullYear() : '—'; }
  function parseDatum(s) {
    if (!s) return null; if (s instanceof Date) return s;
    var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = String(s).match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/); if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    return null;
  }
  function plusMaanden(d, m) { var r = new Date(d.getFullYear(), d.getMonth() + m, 1); return r; }
  function leeftijdOp(geb, d) {
    var m = (d.getFullYear() - geb.getFullYear()) * 12 + d.getMonth() - geb.getMonth(); if (d.getDate() < geb.getDate()) m--;
    return { jaar: Math.floor(m / 12), maanden: m % 12, totaalMaanden: m };
  }
  function leeftijdTekst(l) { return l.jaar + ' jaar' + (l.maanden ? ', ' + l.maanden + (l.maanden === 1 ? ' maand' : ' maanden') : ''); }

  /* ---------- AOW ---------- */
  // Indicatief: 67 jaar; geboren vanaf 1-1-1961: 67 jaar en 3 maanden. Voor latere cohorten nog niet definitief.
  function aowLeeftijdMaanden(geb) { return geb < new Date(1961, 0, 1) ? 67 * 12 : 67 * 12 + 3; }
  function aowDatum(geb) {
    // AOW gaat in op de dag dat je de AOW-leeftijd bereikt; uitkering vanaf die dag. Voor het overzicht: eerste van de maand erna.
    var m = aowLeeftijdMaanden(geb);
    var d = new Date(geb.getFullYear(), geb.getMonth() + m, geb.getDate());
    return d;
  }
  // AOW-leeftijd is vastgesteld t/m 2032 (67 jaar en 3 maanden, bron: Rijksoverheid): geboren vóór 1 oktober 1965
  function aowDefinitief(geb) { return geb < new Date(1965, 9, 1); }

  /* ---------- belasting ---------- */
  function heffing(inkomen, aowGerechtigd) {
    var sch = aowGerechtigd ? NORMEN.schijvenAOW : NORMEN.schijven, rest = Math.max(0, inkomen), vorige = 0, t = 0;
    for (var i = 0; i < sch.length; i++) {
      var deel = Math.min(rest, sch[i].tot - vorige); if (deel <= 0) break;
      t += deel * sch[i].tarief; rest -= deel; vorige = sch[i].tot;
    }
    return t;
  }
  function ahk(inkomen, aowGerechtigd) {
    var a = NORMEN.ahk, max = aowGerechtigd ? a.maxAOW : a.max;
    var afb = Math.max(0, inkomen - a.afbouwVanaf) * a.afbouw * (aowGerechtigd ? a.maxAOW / a.max : 1);
    return Math.max(0, max - afb);
  }
  function arbeidskorting(arbeidsinkomen) {
    var sch = NORMEN.arbeidskorting.schijven, vorige = 0; if (arbeidsinkomen <= 0) return 0;
    for (var i = 0; i < sch.length; i++) {
      if (arbeidsinkomen <= sch[i].tot) return Math.max(0, sch[i].basis + (arbeidsinkomen - vorige) * sch[i].perc);
      vorige = sch[i].tot;
    }
    return 0;
  }
  function ouderenkorting(inkomen) {
    var o = NORMEN.ouderenkorting; return Math.max(0, o.max - Math.max(0, inkomen - o.grens) * o.afbouw);
  }
  /** Zvw-bijdrage over inkomen dat geen loon is (pensioen, AOW, lijfrente) */
  function zvw(inkomenZonderLoon) { return Math.max(0, Math.min(inkomenZonderLoon, NORMEN.zvw.max)) * NORMEN.zvw.perc; }
  /** netto jaarinkomen (indicatie). opt.arbeid: true (alles is loon) of het bedrag aan loon; opt.aowGerechtigd; opt.alleenstaand */
  function nettoDetail(bruto, opt) {
    opt = opt || {}; bruto = Math.max(0, bruto || 0);
    var aowG = !!opt.aowGerechtigd, loon = opt.arbeid === true ? bruto : Math.min(bruto, Math.max(0, +opt.arbeid || 0));
    var h = heffing(bruto, aowG);
    var k = ahk(bruto, aowG) + arbeidskorting(loon) * (aowG ? NORMEN.ahk.maxAOW / NORMEN.ahk.max : 1) + (aowG ? ouderenkorting(bruto) + (opt.alleenstaand ? NORMEN.ouderenkorting.alleenstaand : 0) : 0);
    // heffingskortingen zijn niet hoger dan de verschuldigde heffing
    var bel = Math.max(0, h - k), z = opt.geenZvw ? 0 : zvw(bruto - loon);
    return { bruto: bruto, belasting: bel, zvw: z, netto: bruto - bel - z };
  }
  function netto(bruto, opt) { return bruto > 0 ? nettoDetail(bruto, opt).netto : 0; }

  /* ---------- hypotheek ---------- */
  function annuiteit(schuld, rente, maanden) {
    if (!schuld || maanden <= 0) return 0; var r = rente / 12; if (!r) return schuld / maanden;
    return schuld * r / (1 - Math.pow(1 + r, -maanden));
  }

  /* ---------- Pensioencijfer ---------- */
  var SCHAAL = [[1.20, 10], [1.10, 9], [1.00, 8], [0.92, 7], [0.85, 6], [0.78, 5], [0.70, 4], [0.60, 3], [0.50, 2]];
  // we tonen nooit lager dan een 3 en nooit hoger dan een 8
  var CIJFER_MIN = 3, CIJFER_MAX = 8;
  function begrens(c) { return Math.max(CIJFER_MIN, Math.min(CIJFER_MAX, c)); }
  function cijferUitRatio(q) { for (var i = 0; i < SCHAAL.length; i++) if (q >= SCHAAL[i][0]) return begrens(SCHAAL[i][1]); return CIJFER_MIN; }

  function persoonsInkomen(p, d, partnerAanwezig, hh) {
    // bruto en netto jaarinkomen van persoon p op datum d
    if (!p || !p.geb) return { bruto: 0, netto: 0, fase: '-' };
    var aowD = aowDatum(p.geb), stopD = p.stopDatum || aowD;
    if (d < stopD) {
      return { bruto: p.inkomen, netto: netto(p.inkomen, { arbeid: true }), fase: 'werk' };
    }
    var jarenEerder = Math.max(0, (aowD - stopD) / (365.25 * 864e5));
    // eerder stoppen: je bouwt ook minder op (naar rato van de resterende jaren), daarna de verlaging voor eerder ingaan
    var basisP = p.pensioen;
    if (jarenEerder > 0 && p.nu && p.opgebouwd > 0 && p.opgebouwd < p.pensioen && aowD > p.nu) {
      var deel = Math.max(0, Math.min(1, (stopD - p.nu) / (aowD - p.nu)));
      basisP = p.opgebouwd + (p.pensioen - p.opgebouwd) * deel;
    }
    var pens = basisP * Math.pow(1 - NORMEN.vroegpensioenKortingPerJaar, jarenEerder);
    var lijf = (p.polissen || []).reduce(function (t, l) { return t + (!l.datum || d >= l.datum ? l.kapitaal / NORMEN.uitkeerJarenLijfrente : 0); }, 0);
    if (d < aowD) return { bruto: pens + lijf, netto: netto(pens + lijf, {}), fase: 'vroegpensioen', pensioen: pens, aow: 0, lijfrente: lijf };
    var aow = p.aowOverride || (partnerAanwezig ? NORMEN.aow.samenwonend : NORMEN.aow.alleenstaand);
    return { bruto: pens + aow + lijf, netto: netto(pens + aow + lijf, { aowGerechtigd: true, alleenstaand: !partnerAanwezig }), fase: 'pensioen', pensioen: pens, aow: aow, lijfrente: lijf };
  }

  function lastenOp(data, d, opt) {
    // netto vaste lasten per jaar op datum d
    opt = opt || {}; var tot = 0, regels = [];
    (data.verplichtingen || []).forEach(function (v) {
      var eind = parseDatum(v.einddatum); if (eind && d >= eind) return;
      var j = (v.maand || 0) * 12; if (!j) return; tot += j; regels.push({ naam: v.naam, jaar: j });
    });
    (data.leningdelen || []).forEach(function (l) {
      var eind = parseDatum(l.einddatum); if (eind && d >= eind) return;
      var mnd = l.maand || 0; if (!mnd) return;
      var renteJ = (l.schuldOp ? l.schuldOp(d) : l.schuld) * l.rente;
      var aftrekEind = parseDatum(l.eindeAftrek);
      var aftrek = (!aftrekEind || d < aftrekEind) ? renteJ * NORMEN.maxAftrekTarief : 0;
      var j = Math.max(0, mnd * 12 - aftrek); tot += j; regels.push({ naam: 'Hypotheek', jaar: j });
    });
    if (data.huur && !opt.geenHuur) { tot += data.huur * 12; regels.push({ naam: 'Huur', jaar: data.huur * 12 }); }
    return { jaar: tot, regels: regels };
  }

  function bereken(input) {
    var nu = input.peildatum ? parseDatum(input.peildatum) : new Date();
    var p1 = prepPersoon(input.jij), p2 = input.partner && input.metPartner ? prepPersoon(input.partner) : null;
    p1.nu = nu; if (p2) p2.nu = nu;
    var data = {
      verplichtingen: (input.verplichtingen || []).map(function (v) { return { naam: v.soort, maand: parseEuro(v.maand), einddatum: v.einddatum, soort: v.soort }; }),
      leningdelen: (input.woning === 'koop' ? (input.leningdelen || []) : []).map(prepLening),
      huur: input.woning === 'huur' ? parseEuro(input.huur) : 0
    };
    // lijfrentes/polissen: verwacht eindkapitaal (of anders het opgebouwde kapitaal); uitkering is belast in box 1
    var polissen = (input.lijfrentes || []).map(function (l) { return { kapitaal: parseEuro(l.eind) || parseEuro(l.opgebouwd), datum: parseDatum(l.datum) }; }).filter(function (l) { return l.kapitaal > 0; });
    if (!polissen.length && parseEuro(input.kapitaal)) polissen = [{ kapitaal: parseEuro(input.kapitaal), datum: parseDatum(input.kapitaalDatum) }];
    var kapitaal = polissen.reduce(function (t, l) { return t + l.kapitaal; }, 0);
    p1.polissen = polissen;
    // vrij vermogen: het deel dat je inzet als aanvulling wordt over 23 jaar verdeeld (netto)
    var vermogenBasis = parseEuro(input.vermogenPensioen) || parseEuro(input.eigenGeld);
    var inzet = input.vermogenInzet !== undefined && String(input.vermogenInzet).trim() !== '' ? Math.min(parseEuro(input.vermogenInzet), Math.max(vermogenBasis, parseEuro(input.vermogenInzet))) : vermogenBasis;
    var vermogen = vermogenBasis + kapitaal;
    var vermogenJ = inzet / NORMEN.uitkeerJarenVermogen;
    var doelFactor = input.wens || 0.85;
    var doelNetto = parseEuro(input.wensNetto) * 12; // optioneel: gewenst netto inkomen per jaar

    function huishouden(d, opties) {
      opties = opties || {};
      var a = persoonsInkomen(p1, d, !!p2 && !opties.overleden), b = p2 && !opties.overleden ? persoonsInkomen(p2, d, true) : null;
      if (opties.overleden === 'jij') { a = { bruto: 0, netto: 0, fase: 'overleden' }; b = persoonsInkomen(p2, d, false); var nab = parseEuro(input.jij.nabestaanden); var loonB = b.fase === 'werk' ? b.bruto : 0; b.bruto += nab; b.netto = netto(b.bruto, { aowGerechtigd: b.fase === 'pensioen', arbeid: loonB, alleenstaand: true }); }
      if (opties.overleden === 'partner') { a = persoonsInkomen(p1, d, false); var nab2 = parseEuro(input.partner.nabestaanden); var loonA = a.fase === 'werk' ? a.bruto : 0; a.bruto += nab2; a.netto = netto(a.bruto, { aowGerechtigd: a.fase === 'pensioen', arbeid: loonA, alleenstaand: true }); b = null; }
      function aoUitkering(p) { var u = NORMEN.ao.perc * Math.min(p.inkomen, NORMEN.ao.maxLoon); return { bruto: u, netto: netto(u, { geenZvw: true }), fase: 'ao', label: 'uitkering bij arbeidsongeschiktheid (bruto)' }; }
      if (opties.ao === 'jij' && a.fase === 'werk') a = aoUitkering(p1);
      if (opties.ao === 'partner' && b && b.fase === 'werk') b = aoUitkering(p2);
      if (opties.gescheiden && p2) {
        // pensioenverdeling bij scheiding (indicatief): de helft van elkaars ouderdomspensioen; het deel van de partner gaat in op diens AOW-datum
        var half = Object.assign({}, p1, { pensioen: 0.5 * p1.pensioen + (d >= aowDatum(p2.geb) ? 0.5 * p2.pensioen : 0), opgebouwd: 0 });
        a = persoonsInkomen(half, d, false); b = null;
      }
      function werkt(x) { return x.fase === 'werk' || x.fase === 'ao'; }
      var gepensioneerd = !werkt(a) && (!b || !werkt(b));
      var vj = (!werkt(a) || (b && !werkt(b))) ? vermogenJ : 0;
      var nettoTot = a.netto + (b ? b.netto : 0) + vj;
      var lasten = lastenOp(data, d);
      return { jij: a, partner: b, vermogen: vj, netto: nettoTot, bruto: a.bruto + (b ? b.bruto : 0), lasten: lasten.jaar, lastenRegels: lasten.regels, besteedbaar: nettoTot - lasten.jaar, gepensioneerd: gepensioneerd };
    }

    var start = huishouden(nu);
    var B0 = Math.max(1, start.besteedbaar);
    var minimum = p2 ? NORMEN.minimumBesteedbaar.samen : NORMEN.minimumBesteedbaar.alleen;
    // is je huidige besteedbare inkomen (x je wens) lager dan het Nibud-minimum? Dan is dat geen bruikbare maatstaf:
    // we vergelijken met het minimum en het cijfer is dan hoogstens een 6
    var opMinimum = !(doelNetto > 0) && B0 * doelFactor < minimum;
    var doel = doelNetto > 0 ? doelNetto : opMinimum ? minimum : B0 * doelFactor;

    // van alleen AOW kun je niet leven: is er na pensionering vrijwel geen ander inkomen dan AOW (minder dan 10% erbovenop), dan is het cijfer een 3
    function alleenAOW(h) {
      var aow = [h.jij, h.partner].reduce(function (t, x) { return t + (x && x.fase === 'pensioen' ? x.aow || 0 : 0); }, 0);
      return aow > 0 && (h.bruto - aow + h.vermogen) < 0.1 * aow;
    }
    function scoor(h, opt) {
      // na overlijden van een partner heeft de achterblijver minder nodig: doel x 0,73 (gangbare equivalentiefactor paar -> alleenstaande)
      var min1 = opt && opt.alleen ? NORMEN.minimumBesteedbaar.alleen : minimum;
      var d1 = opt && opt.alleen ? doel * NORMEN.factorAlleenstaand : doel, waarde = h.besteedbaar, opgehoogd = false;
      if (doelNetto > 0) {
        // gewenst netto inkomen: de vaste lasten tellen mee. Het doel is minstens de vaste lasten plus het Nibud-minimum;
        // de score vergelijkt wat je overhoudt na vaste lasten met wat je volgens je doel overhoudt.
        var dN = Math.max(d1, h.lasten + min1); opgehoogd = dN > d1 + 0.5; d1 = dN;
        var q1 = h.besteedbaar / Math.max(1, d1 - h.lasten), c1 = cijferUitRatio(q1), om = h.besteedbaar < min1;
        if (om) c1 = Math.min(c1, 4);
        var aa1 = alleenAOW(h); if (aa1) c1 = CIJFER_MIN;
        return { alleenAOW: aa1, cijfer: c1, ratio: q1, onderMinimum: om, doel: d1, waarde: h.netto, verschil: h.netto - d1, opgehoogd: opgehoogd };
      }
      if (opMinimum) d1 = min1;
      var q = waarde / d1, c = cijferUitRatio(q);
      if (opMinimum) c = Math.min(c, 6);
      var onderMin = h.besteedbaar < min1;
      if (onderMin) c = Math.min(c, 4);
      var aa = alleenAOW(h); if (aa) c = CIJFER_MIN;
      return { alleenAOW: aa, cijfer: c, ratio: q, onderMinimum: onderMin, doel: d1, waarde: waarde, verschil: waarde - d1 };
    }

    var momenten = [];
    function onderSM(n) { return ' <b>Let op:</b> je bruto inkomen ligt dan onder het wettelijk sociaal minimum van ' + euro(n) + ' bruto per maand (tot de AOW-leeftijd, peildatum ' + NORMEN.sociaalMinimum.peil + ').'; }
    var aow1 = aowDatum(p1.geb);
    var stop1 = p1.stopDatum || aow1;
    // 5 jaar voor je pensioen (scenario)
    var vijf = plusMaanden(aow1, -60);
    if (vijf > nu) {
      var alt = Object.assign({}, p1, { stopDatum: vijf });
      var r5 = persoonsInkomen(alt, vijf, !!p2);
      momenten.push({ id: 'vijf', datum: vijf, leeftijd: leeftijdOp(p1.geb, vijf), titel: '5 jaar voor je AOW-leeftijd', scenario: true,
        tekst: 'Stop je 5 jaar eerder met werken? Dan gaat je pensioen eerder in en is het lager. Tot je AOW-leeftijd ontvang je nog geen AOW.',
        bruto: r5.bruto, nettoBedrag: r5.netto });
      if (!p2 && r5.bruto / 12 < NORMEN.sociaalMinimum.alleen) momenten[momenten.length - 1].tekst += onderSM(NORMEN.sociaalMinimum.alleen);
    }
    if (stop1 < aow1 && stop1 > nu) {
      var hS = huishouden(stop1), sS = scoor(hS);
      momenten.push({ id: 'stop', datum: stop1, leeftijd: leeftijdOp(p1.geb, stop1), titel: 'Je gewenste pensioendatum', telt: true, h: hS, s: sS,
        tekst: 'Je stopt eerder met werken dan je AOW-leeftijd. Je pensioen is daardoor lager en de AOW start nog niet.' + (hS.bruto / 12 < (p2 ? NORMEN.sociaalMinimum.samen : NORMEN.sociaalMinimum.alleen) ? onderSM(p2 ? NORMEN.sociaalMinimum.samen : NORMEN.sociaalMinimum.alleen) : ''), bruto: hS.bruto, nettoBedrag: hS.netto });
    }
    var hA = huishouden(new Date(Math.max(aow1, nu))), sA = scoor(hA);
    momenten.push({ id: 'aow', datum: aow1, leeftijd: leeftijdOp(p1.geb, aow1), titel: 'Jouw AOW-leeftijd', telt: true, basis: true, h: hA, s: sA,
      tekst: 'Vanaf nu ontvang je AOW en je ouderdomspensioen. Je betaalt minder belasting in de eerste schijf, maar je inkomen is meestal lager dan je salaris.',
      bruto: hA.bruto, nettoBedrag: hA.netto, voorlopig: !aowDefinitief(p1.geb) });
    if (p2) {
      var aow2 = aowDatum(p2.geb), hP = huishouden(new Date(Math.max(aow2, nu))), sP = scoor(hP);
      momenten.push({ id: 'aowp', datum: aow2, leeftijd: leeftijdOp(p1.geb, aow2), titel: 'AOW-leeftijd partner', telt: true, h: hP, s: sP,
        tekst: aow2 > aow1 ? 'Je partner bereikt later de AOW-leeftijd. Tot die tijd heeft je partner nog een ander inkomen, of juist niet.' : 'Je partner bereikt eerder de AOW-leeftijd dan jij.',
        bruto: hP.bruto, nettoBedrag: hP.netto, voorlopig: !aowDefinitief(p2.geb) });
    }
    data.leningdelen.forEach(function (l, i) {
      var ea = parseDatum(l.eindeAftrek), ed = parseDatum(l.einddatum);
      var lost = l.vorm !== 'aflossingsvrij', er = parseDatum(l.eindeRvp);
      if (er && er > nu && (!ed || er < ed) && l.schuld) {
        var mndR = ed ? Math.max(1, Math.round((ed - er) / (30.44 * 864e5))) : 360, dr = NORMEN.renteScenario;
        var extra = l.vorm === 'annuitair' ? annuiteit(l.schuld, l.rente + dr, mndR) - annuiteit(l.schuld, l.rente, mndR) : l.schuld * dr / 12;
        momenten.push({ id: 'rvp' + i, datum: er, leeftijd: leeftijdOp(p1.geb, er), titel: 'Einde rentevaste periode', info: true,
          tekst: 'Je rentevaste periode loopt af. Je krijgt dan een nieuwe rente en je maandlasten kunnen stijgen of dalen. Ligt dit moment vlak voor of na je pensioen? Dan is het extra belangrijk om op tijd te kijken wat je kunt dragen.',
          regels: [['Huidige rente', pct(l.rente, 2)], ['Schuld (nu)', euro(l.schuld)], ['Extra bruto maandlast als de rente dan ' + Math.round(dr * 100) + ' procentpunt hoger is', euro(extra) + ' per maand']], bruto: null, nettoBedrag: null });
      }
      if (ea && ea > nu && !(lost && ed && ed <= ea)) {
        var hE = huishouden(ea), sE = scoor(hE);
        momenten.push({ id: 'aftrek' + i, datum: ea, leeftijd: leeftijdOp(p1.geb, ea), titel: 'Einde hypotheekrenteaftrek', telt: ea >= stop1, h: hE, s: sE,
          tekst: 'Na 30 jaar stopt de hypotheekrenteaftrek. Je netto maandlasten stijgen dan, terwijl je bruto maandbedrag gelijk blijft.', bruto: hE.bruto, nettoBedrag: hE.netto });
      }
      if (lost && ed && ed > nu && l.maand) {
        var hL = huishouden(ed), sL = scoor(hL);
        momenten.push({ id: 'afgelost' + i, datum: ed, leeftijd: leeftijdOp(p1.geb, ed), titel: 'Einde looptijd: hypotheek afgelost', telt: ed >= stop1, h: hL, s: sL,
          tekst: 'Je leningdeel is aan het einde van de looptijd afgelost. Je woonlasten dalen flink.', bruto: hL.bruto, nettoBedrag: hL.netto });
      }
      if (ed && ed > nu && l.vorm === 'aflossingsvrij') {
        momenten.push({ id: 'eind' + i, datum: ed, leeftijd: leeftijdOp(p1.geb, ed), titel: 'Einde looptijd aflossingsvrij leningdeel', waarschuwing: true,
          tekst: 'Op de einddatum moet je ' + euro(l.schuld) + ' aflossen. Heb je dan onvoldoende eigen geld? Dan heb je een nieuwe hypotheek nodig. Of dat lukt, hangt af van je pensioeninkomen en de regels van dat moment.',
          bruto: l.schuld, nettoBedrag: null, restschuld: l.schuld });
      }
    });
    // life event: overlijden (alleen met partner)
    var levens = [];
    if (p2) {
      var dL = new Date(Math.max(aow1, nu));
      var hOj = huishouden(dL, { overleden: 'jij' }), sOj = scoor(hOj, { alleen: true });
      var hOp = huishouden(dL, { overleden: 'partner' }), sOp = scoor(hOp, { alleen: true });
      levens.push({ id: 'ovl-jij', datum: dL, titel: 'Als jij overlijdt (na pensionering)', h: hOj, s: sOj, tekst: 'Je partner houdt het eigen pensioen, krijgt AOW voor een alleenstaande en eventueel nabestaandenpensioen. De vaste lasten blijven meestal gelijk. Voor een alleenstaande rekenen we met 73% van jullie doel.' });
      levens.push({ id: 'ovl-partner', datum: dL, titel: 'Als je partner overlijdt (na pensionering)', h: hOp, s: sOp, tekst: 'Je houdt je eigen pensioen, krijgt AOW voor een alleenstaande en eventueel nabestaandenpensioen. Voor een alleenstaande rekenen we met 73% van jullie doel.' });
      var hG = huishouden(dL, { gescheiden: true }), sG = scoor(hG, { alleen: true });
      levens.push({ id: 'scheiding', datum: dL, titel: 'Als jullie uit elkaar gaan', h: hG, s: sG, tekst: 'Bij een scheiding (huwelijk of geregistreerd partnerschap) wordt het ouderdomspensioen dat tijdens de relatie is opgebouwd in de regel gelijk verdeeld. We rekenen met de helft van elkaars pensioen, AOW voor een alleenstaande en gaan ervan uit dat jij de vaste lasten blijft dragen. Woon je samen zonder huwelijk of partnerschap? Dan is er geen automatische verdeling.' });
    }
    // life event: arbeidsongeschiktheid (alleen zolang je werkt)
    var tAO = ' Je krijgt dan ongeveer 70% van je loon (tot het maximum). Na de eerste periode kan de uitkering lager worden en je bouwt meestal minder pensioen op. Een aanvulling via je werkgever of een eigen verzekering is niet meegerekend.';
    if (p1.inkomen > 0 && nu < stop1) { var hW = huishouden(nu, { ao: 'jij' }); levens.push({ id: 'ao-jij', datum: nu, titel: 'Als jij arbeidsongeschikt raakt', h: hW, s: scoor(hW), tekst: 'Stel dat je nu volledig arbeidsongeschikt raakt.' + tAO }); }
    if (p2 && p2.inkomen > 0 && nu < (p2.stopDatum || aowDatum(p2.geb))) { var hW2 = huishouden(nu, { ao: 'partner' }); levens.push({ id: 'ao-partner', datum: nu, titel: 'Als je partner arbeidsongeschikt raakt', h: hW2, s: scoor(hW2), tekst: 'Stel dat je partner nu volledig arbeidsongeschikt raakt.' + tAO }); }
    momenten.sort(function (a, b) { return a.datum - b.datum; });

    var tellend = momenten.filter(function (m) { return m.telt; });
    var basis = Math.min.apply(null, tellend.map(function (m) { return m.s.cijfer; }));
    var correcties = [];
    var naPensioenSchuld = data.verplichtingen.filter(function (v) {
      var e = parseDatum(v.einddatum); return /studie|krediet|lease/i.test(v.soort) && (!e || e > stop1);
    });
    if (naPensioenSchuld.length) correcties.push({ d: -1, t: 'Je hebt schulden die doorlopen na je pensioendatum (' + naPensioenSchuld.map(function (v) { return v.soort.toLowerCase(); }).join(', ') + ').' });
    var restschuld = data.leningdelen.filter(function (l) { var e = parseDatum(l.einddatum); return l.vorm === 'aflossingsvrij' && e && e > nu; })
      .reduce(function (s, l) { return s + l.schuld; }, 0);
    if (restschuld > vermogen) correcties.push({ d: -1, t: 'Je aflossingsvrije hypotheek (' + euro(restschuld) + ') is hoger dan je eigen geld en verwachte kapitaal (' + euro(vermogen) + ').' });
    if (levens.some(function (l) { return /^ovl/.test(l.id) && l.s.cijfer <= 4; })) correcties.push({ d: -1, t: 'Bij overlijden van jou of je partner wordt het inkomen van de achterblijver erg krap.' });
    if (vermogen >= B0 && !restschuld) correcties.push({ d: +1, t: 'Je hebt een financiële buffer van minstens één jaar besteedbaar inkomen (' + euro(vermogen) + ').' });
    var totaalCorr = correcties.reduce(function (s, c) { return s + c.d; }, 0);
    var cijfer = begrens(basis + totaalCorr);

    return {
      peildatum: nu, cijfer: cijfer, basis: basis, correcties: correcties, momenten: momenten, levens: levens,
      nu: start, alleenAOW: tellend.some(function (m) { return m.s.alleenAOW; }), begrensd: cijfer !== basis + totaalCorr, opMinimum: opMinimum, doel: doel, doelFactor: doelFactor, doelSoort: doelNetto > 0 ? 'netto' : 'besteedbaar', kapitaal: kapitaal, vermogenInzet: inzet, besteedbaarNu: B0, minimum: minimum, vermogen: vermogen,
      jij: p1, partner: p2, aowJij: aow1, tips: tips(input, { basis: basis, momenten: momenten, restschuld: restschuld, vermogen: vermogen, B0: B0, doel: doel, p1: p1, p2: p2, data: data })
    };
  }

  function prepPersoon(p) {
    if (!p) return null;
    var geb = parseDatum(p.geboortedatum);
    var o = { naam: p.naam || '', geb: geb, inkomen: parseEuro(p.inkomen), pensioen: parseEuro(p.pensioen), opgebouwd: parseEuro(p.opgebouwd), aowOverride: 0 };
    var eerder = parseInt(p.eerder || 0, 10) || 0;
    if (geb && eerder > 0) o.stopDatum = plusMaanden(aowDatum(geb), -12 * eerder); else o.stopDatum = null;
    o.eerder = eerder;
    return o;
  }
  function prepLening(l) {
    var o = { schuld: parseEuro(l.schuld), rente: parsePct(l.rente), vorm: l.vorm || 'annuitair', einddatum: l.einddatum, eindeAftrek: l.eindeAftrek, eindeRvp: l.eindeRvp, maand: parseEuro(l.maand) };
    if (!o.maand && o.schuld) {
      var e = parseDatum(o.einddatum), n = e ? Math.max(1, Math.round((e - new Date()) / (30.44 * 864e5))) : 360;
      o.maand = o.vorm === 'aflossingsvrij' ? o.schuld * o.rente / 12 : annuiteit(o.schuld, o.rente, n);
      o.maandBerekend = true;
    }
    return o;
  }

  function tips(input, r) {
    var t = [];
    var aowM = r.momenten.filter(function (m) { return m.id === 'aow'; })[0];
    if (aowM && aowM.s && aowM.s.ratio < 1) {
      var tekortJ = Math.max(0, -aowM.s.verschil);
      t.push({ k: 'Extra sparen of beleggen', t: 'Om je doel op je AOW-leeftijd te halen, kom je ongeveer ' + euro(tekortJ) + ' per jaar netto tekort. Sparen of beleggen voor later geeft je flexibiliteit: je bepaalt zelf wanneer je het geld gebruikt.' });
      t.push({ k: 'Jaarruimte benutten (lijfrente)', t: 'Heb je een pensioengat? Dan heb je mogelijk jaarruimte. Een inleg in een lijfrente of bankspaarproduct is dan aftrekbaar van je inkomen. Bereken je jaarruimte met de tool op deze site.' });
    }
    t.push({ k: 'Langer doorwerken of deeltijdpensioen', t: 'Werk je langer door of ga je deels met pensioen? Dan bouw je langer op en wordt je pensioen hoger. Bij veel regelingen kun je je pensioen ook later laten ingaan.' });
    if (r.restschuld) t.push({ k: 'Aflossen op je hypotheek', t: 'Je mag vaak elk jaar 10% tot 20% van de oorspronkelijke hypotheek boetevrij aflossen. Je maandlasten na pensionering dalen dan. Houd wel genoeg spaargeld achter de hand voor onverwachte uitgaven.' });
    if (r.data.leningdelen.length) t.push({ k: 'Hypotheekvorm aanpassen of kleiner wonen', t: 'Het omzetten van een aflossingsvrij deel naar annuïtair of lineair, of verhuizen naar een goedkopere woning, kan de betaalbaarheid na je pensioen flink verbeteren.' });
    if (r.p2) t.push({ k: 'Nabestaanden goed regelen', t: 'Check in je pensioenregeling of er een partnerpensioen is en hoe hoog dat is. Een overlijdensrisicoverzekering kan een tekort opvangen.' });
    t.push({ k: 'Keuzes bij je pensioenuitvoerder', t: 'Je kunt vaak kiezen voor hoog-laag, uitruil van partnerpensioen of (in sommige regelingen) een bedrag ineens. Deze keuzes zijn meestal definitief: laat je goed informeren.' });
    t.push({ k: 'Advies vragen', t: 'Een financieel adviseur zet de mogelijkheden op een rij en helpt je met het regelen ervan.' });
    return t;
  }

  var VOORBEELD = {
    metPartner: true, woning: 'koop', wens: 0.85,
    jij: { naam: 'Hans Kelder', geboortedatum: '1980-01-01', inkomen: 54432, pensioen: 13500, opgebouwd: 10000, eerder: 0, nabestaanden: 6000 },
    partner: { naam: 'Partner', geboortedatum: '1991-01-01', inkomen: 38000, pensioen: 9000, opgebouwd: 4500, eerder: 0, nabestaanden: 4000 },
    eigenGeld: 5000, vermogenPensioen: '', vermogenInzet: '', wensNetto: '',
    lijfrentes: [{ opgebouwd: 12000, eind: 25000, datum: '2047-01-01' }],
    verplichtingen: [
      { soort: 'Studieschuld', maand: 95, einddatum: '2045-01-01' },
      { soort: 'Krediet', maand: 60, einddatum: '2029-01-01' },
      { soort: 'Partneralimentatie', maand: 500, einddatum: '2030-01-01' },
      { soort: 'Erfpacht', maand: 100, einddatum: '' },
      { soort: 'Private lease', maand: 300, einddatum: '2028-01-01' }
    ],
    woningwaarde: 425000,
    leningdelen: [{ schuld: 200000, rente: '2,00', vorm: 'annuitair', maand: 1050, einddatum: '2053-02-01', eindeAftrek: '2053-02-01', eindeRvp: '2031-02-01' }],
    plan: 'Een bed & breakfast beginnen in Italië',
    overwogen: ['Sparen of beleggen voor later', 'Huis verkopen of kleiner wonen']
  };

  g.PC = { NORMEN: NORMEN, euro: euro, getal: getal, pct: pct, parseEuro: parseEuro, parsePct: parsePct, datum: datum, datumKort: datumKort,
    parseDatum: parseDatum, leeftijdOp: leeftijdOp, leeftijdTekst: leeftijdTekst, aowDatum: aowDatum, aowLeeftijdMaanden: aowLeeftijdMaanden,
    aowDefinitief: aowDefinitief, netto: netto, nettoDetail: nettoDetail, arbeidskorting: arbeidskorting, annuiteit: annuiteit, bereken: bereken, cijferUitRatio: cijferUitRatio, VOORBEELD: VOORBEELD, plusMaanden: plusMaanden };
})(window);

/* ---------- gedeelde UI-helpers ---------- */
(function () {
  'use strict';
  // euro-inputs met duizendtalscheiding
  function bindEuro(root) {
    (root || document).querySelectorAll('input[data-euro]').forEach(function (el) {
      if (el._euro) return; el._euro = true;
      el.setAttribute('inputmode', 'decimal');
      function fmt() { var v = PC.parseEuro(el.value); el.value = el.value.trim() === '' ? '' : PC.getal(v); }
      el.addEventListener('blur', fmt);
      el.addEventListener('input', function () {
        var pos = el.selectionStart, len = el.value.length;
        var digits = el.value.replace(/[^\d]/g, '');
        if (!digits) { el.value = ''; return; }
        el.value = PC.getal(parseInt(digits, 10));
        var np = pos + (el.value.length - len); try { el.setSelectionRange(np, np); } catch (e) {}
      });
      if (el.value) fmt();
    });
  }
  window.bindEuro = bindEuro;
  document.addEventListener('DOMContentLoaded', function () {
    bindEuro();
    var t = document.querySelector('.menu-toggle'), n = document.querySelector('.nav');
    if (t && n) t.addEventListener('click', function () { var o = n.classList.toggle('open'); t.setAttribute('aria-expanded', o); });
    var th = document.querySelector('.theme-btn');
    if (th) th.addEventListener('click', function () {
      var r = document.documentElement, cur = r.getAttribute('data-theme');
      var dark = cur ? cur === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      r.setAttribute('data-theme', dark ? 'light' : 'dark');
    });
    document.querySelectorAll('img[data-optional]').forEach(function (img) {
      img.addEventListener('error', function () { var f = img.closest('figure'); (f || img).style.display = 'none'; });
    });
    // demo-widget op home
    var demo = document.getElementById('demo-score');
    if (demo) {
      var r = PC.bereken(PC.VOORBEELD);
      demo.querySelector('.scale').innerHTML = scaleHTML(r.cijfer);
      demo.querySelector('[data-rows]').innerHTML = r.momenten.filter(function (m) { return m.telt; }).slice(0, 3).map(function (m) {
        return '<div class="row"><span>' + PC.datum(m.datum) + '<br><small>' + m.titel + '</small></span><b>' + PC.euro(m.nettoBedrag) + ' netto/jr</b></div>';
      }).join('');
    }
  });
  function scaleHTML(c) {
    var s = ''; for (var i = 1; i <= 10; i++) s += '<span class="' + (i === c ? 'on' : '') + (i < 6 && i !== c ? ' laag' : '') + '">' + i + '</span>'; return s;
  }
  window.scaleHTML = scaleHTML;
})();
