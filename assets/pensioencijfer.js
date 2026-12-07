/* Pensioencijfer — pensioencheck (wizard, resultaat en rapport). Alles in het geheugen; er wordt niets opgeslagen of verstuurd. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var E = PC.euro;

  var S = leeg();
  var HAND = ['start', 'situatie', 'inkomen', 'pensioen', 'vermogen', 'woning', 'wensen', 'controle', 'resultaat'];
  var DEMO = ['start', 'welkom', 'ophalen', 'wensen', 'controle', 'resultaat'], LABELS = ['Extensie', 'DigiD', 'Mijn&shy;pensioen&shy;overzicht.nl', 'Jouw wensen', 'Jouw pensioen&shy;cijfer'];
  var STAPPEN = HAND, stap = 0, sub = 0, opgehaald = false, demoPartner = true, digidApp = true;
  var R = null, perMaand = false;

  function leeg() {
    return { metPartner: false, woning: 'koop', wens: 0.85, jij: { eerder: 0 }, partner: { eerder: 0 }, eigenGeld: '', vermogenPensioen: '', vermogenInzet: '', wensNetto: '', lijfrentes: [], acties: [],
      verplichtingen: [], woningwaarde: '', leningdelen: [{ vorm: 'annuitair' }], huur: '', plan: '', overwogen: [], adres: '', postcode: '' };
  }
  function kopie(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- navigatie ---------- */
  function toon(n) {
    if (typeof n === 'string') { if (STAPPEN.indexOf(n) < 0) STAPPEN = HAND; n = STAPPEN.indexOf(n); }
    stap = n; var naam = STAPPEN[n];
    $$('[data-stap]').forEach(function (el) { el.classList.toggle('hidden', el.getAttribute('data-stap') !== naam); });
    var pr = $('#progress');
    if (STAPPEN === DEMO) {
      var pos = naam === 'ophalen' ? sub : naam === 'wensen' ? 3 : naam === 'controle' || naam === 'resultaat' ? 4 : -1;
      pr.className = pos < 0 ? 'hidden' : '';
      pr.innerHTML = '<ol class="stepper">' + LABELS.map(function (l, i) { return '<li class="' + (i < pos || naam === 'resultaat' ? 'done' : i === pos ? 'cur' : '') + '"' + (i === pos ? ' aria-current="step"' : '') + '><span>' + l + '</span></li>'; }).join('') + '</ol>';
      $('#stap-label').textContent = pos >= 0 && naam !== 'resultaat' ? 'Demo · stap ' + (pos + 1) + ' van 5' : (pos >= 0 ? 'Demo' : '');
      if (naam === 'ophalen') renderOphalen();
    } else {
      pr.className = 'progress' + (n === 0 ? ' hidden' : '');
      pr.innerHTML = STAPPEN.slice(1).map(function (_, i) { return '<div class="' + (i + 1 < n ? 'done' : i + 1 === n ? 'cur' : '') + '"></div>'; }).join('');
      $('#stap-label').textContent = n > 0 && n < 8 ? 'Stap ' + n + ' van 7' : '';
    }
    if (STAPPEN[n] === 'woning') $('#woning-koop').classList.toggle('hidden', S.woning !== 'koop'), $('#woning-huur').classList.toggle('hidden', S.woning !== 'huur');
    if (STAPPEN[n] === 'controle') renderControle();
    if (STAPPEN[n] === 'resultaat') renderResultaat();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    var h = $('[data-stap="' + STAPPEN[n] + '"] h1, [data-stap="' + STAPPEN[n] + '"] h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
  function volgende() { if (!lees(STAPPEN[stap])) return; toon(Math.min(stap + 1, STAPPEN.length - 1)); }
  function vorige() { lees(STAPPEN[stap], true); toon(Math.max(stap - 1, 0)); }

  /* ---------- demo: inloggen, drie vragen en gegevens ophalen (simulatie) ---------- */
  function demoData() { var d = kopie(PC.VOORBEELD); if (!demoPartner) d.metPartner = false; return d; }
  function renderOphalen() {
    $$('[data-sub]').forEach(function (el) { el.classList.toggle('hidden', +el.getAttribute('data-sub') !== sub); });
    var dg = $('#digid-tekst'); if (dg) dg.textContent = digidApp ? 'Je bevestigt het inloggen met de DigiD-app op je telefoon.' : 'Je logt in met je gebruikersnaam, wachtwoord en een sms-code.';
    $('#oph-voor').classList.toggle('hidden', opgehaald); $('#oph-na').classList.toggle('hidden', !opgehaald);
    if (opgehaald) $('#oph-lijst').innerHTML = kv([
      ['Ouderdomspensioen ' + (S.jij.naam || 'jij') + ' (te bereiken, bruto per jaar)', eu(S.jij.pensioen)], ['Opgebouwd tot nu', eu(S.jij.opgebouwd)],
      S.metPartner ? ['Partnerpensioen bij overlijden', eu(S.jij.nabestaanden)] : null,
      ['AOW-datum', PC.datum(PC.aowDatum(PC.parseDatum(S.jij.geboortedatum)))],
      S.metPartner ? ['Ouderdomspensioen partner (te bereiken, bruto per jaar)', eu(S.partner.pensioen)] : null,
      S.metPartner ? ['AOW-datum partner', PC.datum(PC.aowDatum(PC.parseDatum(S.partner.geboortedatum)))] : null]);
  }
  function ophalen() {
    var k = $('#oph-knop'), st = $('#oph-status'); k.disabled = true; st.textContent = 'Bezig met ophalen (demo)…';
    setTimeout(function () { S = demoData(); vulFormulier(); opgehaald = true; k.disabled = false; st.textContent = ''; renderOphalen(); var h = $('#oph-na h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }, 900);
  }
  function drieVragen() {
    var d = $('#dlg-vragen'); $('#vragen-fout').textContent = '';
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function naVragen() {
    var q = ['q-digid', 'q-app', 'q-partner'].map(function (n) { var c = $('[name="' + n + '"]:checked'); return c ? c.value : ''; });
    if (q.indexOf('') > -1) { $('#vragen-fout').textContent = 'Beantwoord alle drie de vragen.'; return; }
    sluit($('#dlg-vragen')); digidApp = q[1] === 'ja'; demoPartner = q[2] === 'ja';
    if (q[0] === 'nee') { STAPPEN = HAND; S = leeg(); S.metPartner = demoPartner; vulFormulier(); toon(1); return; }
    sub = 0; opgehaald = false; toon('ophalen');
  }

  /* ---------- formulier <-> state ---------- */
  function v(name) { var el = $('[name="' + name + '"]'); if (!el) return ''; if (el.type === 'radio') { var c = $('[name="' + name + '"]:checked'); return c ? c.value : ''; } return el.value.trim(); }
  function zet(name, val) {
    var els = $$('[name="' + name + '"]'); if (!els.length) return;
    if (els[0].type === 'radio') els.forEach(function (e) { e.checked = String(e.value) === String(val); });
    else if (els[0].type === 'checkbox') els.forEach(function (e) { e.checked = (val || []).indexOf(e.value) > -1; });
    else { els[0].value = val == null ? '' : (els[0].hasAttribute('data-euro') && val !== '' ? PC.getal(PC.parseEuro(val)) : val); }
  }
  function fout(name, tekst) {
    var el = $('[name="' + name + '"]'); if (!el) return; var f = el.closest('.field') || el.parentNode;
    var e = f.querySelector('.err'); if (!e) { e = document.createElement('div'); e.className = 'err'; f.appendChild(e); }
    e.textContent = tekst; el.setAttribute('aria-invalid', 'true');
  }
  function wisFouten(scope) { $$('.err', scope).forEach(function (e) { e.remove(); }); $$('[aria-invalid]', scope).forEach(function (e) { e.removeAttribute('aria-invalid'); }); }

  function lees(naam, zonderCheck) {
    var sc = $('[data-stap="' + naam + '"]'); if (sc) wisFouten(sc);
    var ok = true;
    function verplicht(n, t) { if (!v(n)) { if (!zonderCheck) fout(n, t || 'Vul dit veld in.'); ok = false; } }
    if (naam === 'situatie') {
      S.metPartner = v('metPartner') === 'ja'; S.woning = v('woning') || 'koop';
      S.jij.naam = v('jij.naam'); S.jij.geboortedatum = v('jij.geboortedatum'); S.partner.geboortedatum = v('partner.geboortedatum'); S.partner.naam = v('partner.naam');
      verplicht('jij.geboortedatum', 'Vul je geboortedatum in.');
      var g = PC.parseDatum(S.jij.geboortedatum);
      if (g && (g.getFullYear() < 1940 || g > new Date())) { if (!zonderCheck) fout('jij.geboortedatum', 'Controleer je geboortedatum.'); ok = false; }
      if (S.metPartner) verplicht('partner.geboortedatum', 'Vul de geboortedatum van je partner in.');
      $$('.alleen-partner').forEach(function (e) { e.classList.toggle('hidden', !S.metPartner); });
    }
    if (naam === 'inkomen') {
      S.jij.inkomen = v('jij.inkomen'); S.partner.inkomen = v('partner.inkomen');
      verplicht('jij.inkomen', 'Vul je bruto jaarinkomen in (0 als je geen inkomen hebt).');
    }
    if (naam === 'pensioen') {
      ['opgebouwd', 'pensioen', 'eerder', 'nabestaanden'].forEach(function (k) { S.jij[k] = v('jij.' + k); S.partner[k] = v('partner.' + k); });
      verplicht('jij.pensioen', 'Vul het te bereiken pensioen in. Dit vind je op mijnpensioenoverzicht.nl.');
    }
    if (naam === 'vermogen') {
      S.eigenGeld = v('eigenGeld'); S.vermogenPensioen = v('vermogenPensioen'); S.vermogenInzet = v('vermogenInzet');
      S.lijfrentes = $$('#lijfrentes .box').map(function (b) {
        return { opgebouwd: $('[data-k="opgebouwd"]', b).value, eind: $('[data-k="eind"]', b).value, datum: $('[data-k="datum"]', b).value };
      });
      S.verplichtingen = $$('#verplichtingen .box').map(function (b) {
        return { soort: $('[data-k="soort"]', b).value, maand: $('[data-k="maand"]', b).value, einddatum: $('[data-k="einddatum"]', b).value };
      });
    }
    if (naam === 'woning') {
      S.woningwaarde = v('woningwaarde'); S.huur = v('huur');
      S.leningdelen = $$('#leningdelen .box').map(function (b) {
        var o = {}; ['schuld', 'rente', 'vorm', 'maand', 'einddatum', 'eindeAftrek', 'eindeRvp'].forEach(function (k) { o[k] = $('[data-k="' + k + '"]', b).value; }); return o;
      });
      if (S.woning === 'koop' && !zonderCheck) {
        $$('#leningdelen .box').forEach(function (b) {
          var s = $('[data-k="schuld"]', b); if (s.value && !$('[data-k="rente"]', b).value) { ok = false; var e = document.createElement('div'); e.className = 'err'; e.textContent = 'Vul de rente in.'; $('[data-k="rente"]', b).parentNode.after(e); }
        });
      }
    }
    if (naam === 'wensen') {
      S.wens = parseFloat(v('wens')) || 0.85; S.plan = v('plan'); S.wensNetto = v('wensNetto');
      S.overwogen = $$('[name="overwogen"]:checked').map(function (e) { return e.value; });
    }
    return ok || zonderCheck;
  }

  function vulFormulier() {
    zet('metPartner', S.metPartner ? 'ja' : 'nee'); zet('woning', S.woning);
    ['naam', 'geboortedatum', 'inkomen', 'opgebouwd', 'pensioen', 'eerder', 'nabestaanden'].forEach(function (k) { zet('jij.' + k, S.jij[k]); zet('partner.' + k, S.partner[k]); });
    zet('eigenGeld', S.eigenGeld); zet('vermogenPensioen', S.vermogenPensioen); zet('vermogenInzet', S.vermogenInzet); zet('wensNetto', S.wensNetto); if (!S.lijfrentes) S.lijfrentes = []; if (!S.acties) S.acties = []; zet('woningwaarde', S.woningwaarde); zet('huur', S.huur);
    zet('wens', String(S.wens)); zet('plan', S.plan); zet('overwogen', S.overwogen);
    $$('.alleen-partner').forEach(function (e) { e.classList.toggle('hidden', !S.metPartner); });
    renderVerplichtingen(); renderLijfrentes(); renderLeningdelen(); updateAOW();
  }

  /* ---------- dynamische lijsten ---------- */
  var SOORTEN = ['Studieschuld', 'Krediet', 'Partneralimentatie', 'Erfpacht', 'Private lease', 'Overige vaste last'];
  function renderVerplichtingen() {
    var w = $('#verplichtingen');
    w.innerHTML = S.verplichtingen.map(function (o, i) {
      return '<div class="box"><div class="box-head"><b>Verplichting ' + (i + 1) + '</b><button type="button" class="x" data-del-v="' + i + '">Verwijderen</button></div>' +
        '<div class="two"><div class="field"><label>Soort</label><select data-k="soort">' + SOORTEN.map(function (s) { return '<option' + (s === o.soort ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Bedrag per maand</label><div class="euro"><input type="text" data-euro data-k="maand" value="' + (o.maand ? PC.getal(PC.parseEuro(o.maand)) : '') + '"></div></div></div>' +
        '<div class="field"><label>Einddatum <span class="hint">(leeg = loopt door)</span></label><input type="date" data-k="einddatum" value="' + (o.einddatum || '') + '"></div></div>';
    }).join('') || '<p class="muted">Je hebt nog geen verplichtingen toegevoegd.</p>';
    bindEuro(w);
  }
  function renderLijfrentes() {
    var w = $('#lijfrentes'); if (!w) return;
    w.innerHTML = S.lijfrentes.map(function (o, i) {
      return '<div class="box"><div class="box-head"><b>Lijfrente of polis ' + (i + 1) + '</b><button type="button" class="x" data-del-r="' + i + '">Verwijderen</button></div>' +
        '<div class="two"><div class="field"><label>Opgebouwd kapitaal nu</label><div class="euro"><input type="text" inputmode="numeric" data-euro data-k="opgebouwd" value="' + (o.opgebouwd ? PC.getal(PC.parseEuro(o.opgebouwd)) : '') + '"></div></div>' +
        '<div class="field"><label>Verwacht eindkapitaal</label><div class="euro"><input type="text" inputmode="numeric" data-euro data-k="eind" value="' + (o.eind ? PC.getal(PC.parseEuro(o.eind)) : '') + '"></div><div class="hint">Leeg = het opgebouwde kapitaal.</div></div></div>' +
        '<div class="field"><label>Datum waarop het kapitaal vrijkomt <span class="hint">(leeg = op je pensioendatum)</span></label><input type="date" data-k="datum" value="' + (o.datum || '') + '"></div></div>';
    }).join('') || '<p class="muted">Je hebt nog geen lijfrente of polis toegevoegd.</p>';
    bindEuro(w);
  }
  function renderLeningdelen() {
    var w = $('#leningdelen');
    w.innerHTML = S.leningdelen.map(function (o, i) {
      return '<div class="box"><div class="box-head"><b>Leningdeel ' + (i + 1) + '</b>' + (S.leningdelen.length > 1 ? '<button type="button" class="x" data-del-l="' + i + '">Verwijderen</button>' : '') + '</div>' +
        '<div class="two"><div class="field"><label>Huidige schuld</label><div class="euro"><input type="text" data-euro data-k="schuld" value="' + (o.schuld ? PC.getal(PC.parseEuro(o.schuld)) : '') + '"></div></div>' +
        '<div class="field"><label>Rente</label><div class="pct"><input type="text" inputmode="decimal" data-k="rente" value="' + (o.rente || '') + '" placeholder="3,80"></div></div></div>' +
        '<div class="two"><div class="field"><label>Hypotheekvorm</label><select data-k="vorm">' +
        [['annuitair', 'Annuïtair'], ['lineair', 'Lineair'], ['aflossingsvrij', 'Aflossingsvrij'], ['overig', 'Spaar/beleggen/overig']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === o.vorm ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Bruto maandbedrag <span class="hint">(leeg = berekenen)</span></label><div class="euro"><input type="text" data-euro data-k="maand" value="' + (o.maand ? PC.getal(PC.parseEuro(o.maand)) : '') + '"></div></div></div>' +
        '<div class="two"><div class="field"><label>Einddatum leningdeel</label><input type="date" data-k="einddatum" value="' + (o.einddatum || '') + '"></div>' +
        '<div class="field"><label>Einde hypotheekrenteaftrek</label><input type="date" data-k="eindeAftrek" value="' + (o.eindeAftrek || '') + '"><div class="hint">Maximaal 30 jaar na de start van je hypotheek.</div></div></div>' +
        '<div class="field half"><label>Einde rentevaste periode <span class="hint">(optioneel)</span></label><input type="date" data-k="eindeRvp" value="' + (o.eindeRvp || '') + '"></div></div>';
    }).join('');
    bindEuro(w);
  }
  function updateAOW() {
    ['jij', 'partner'].forEach(function (p) {
      var el = $('#aow-' + p); if (!el) return; var g = PC.parseDatum(S[p].geboortedatum);
      if (!g) { el.textContent = 'Vul eerst een geboortedatum in.'; return; }
      var d = PC.aowDatum(g), m = PC.aowLeeftijdMaanden(g);
      el.innerHTML = 'AOW-datum: <b>' + PC.datum(d) + '</b> (' + PC.leeftijdTekst({ jaar: Math.floor(m / 12), maanden: m % 12 }) + ')' + (PC.aowDefinitief(g) ? '' : ' — <i>indicatief, nog niet definitief vastgesteld</i>') +
        '. AOW bruto ca. ' + E(S.metPartner ? PC.NORMEN.aow.samenwonend : PC.NORMEN.aow.alleenstaand) + ' per jaar (' + (S.metPartner ? 'samenwonend' : 'alleenstaand') + ', niveau ' + PC.NORMEN.jaar + ').';
    });
  }

  /* ---------- controle ---------- */
  function kv(rows) { return '<table class="kv">' + rows.filter(Boolean).map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>'; }
  function eu(x) { return x === '' || x == null ? '—' : E(PC.parseEuro(x)); }
  function dt(x) { var d = PC.parseDatum(x); return d ? PC.datumKort(d) : '—'; }
  function gegevensHTML(S, h) {
    h = h || 'h3';
    var out = '<' + h + '>Persoonlijke gegevens</' + h + '>' + kv([
      ['<b>' + (S.jij.naam || 'Jij') + '</b>', ''], ['Geboortedatum', PC.datum(PC.parseDatum(S.jij.geboortedatum))], ['Bruto jaarinkomen', eu(S.jij.inkomen)],
      ['Opgebouwd pensioen (bruto/jr)', eu(S.jij.opgebouwd)], ['Te bereiken pensioen op AOW-datum (bruto/jr, excl. AOW)', eu(S.jij.pensioen)],
      ['Eerder stoppen', +S.jij.eerder ? S.jij.eerder + ' jaar voor AOW-leeftijd' : 'Nee, op AOW-leeftijd'],
      S.metPartner ? ['Nabestaandenpensioen voor partner (bruto/jr)', eu(S.jij.nabestaanden)] : null]);
    if (S.metPartner) out += kv([['<b>' + (S.partner.naam || 'Partner') + '</b>', ''], ['Geboortedatum', PC.datum(PC.parseDatum(S.partner.geboortedatum))], ['Bruto jaarinkomen', eu(S.partner.inkomen)],
      ['Te bereiken pensioen (bruto/jr, excl. AOW)', eu(S.partner.pensioen)], ['Eerder stoppen', +S.partner.eerder ? S.partner.eerder + ' jaar eerder' : 'Nee'], ['Nabestaandenpensioen voor jou (bruto/jr)', eu(S.partner.nabestaanden)]]);
    out += '<' + h + '>Vermogen en verplichtingen</' + h + '>' + kv([['Vermogen nu', eu(S.eigenGeld)], S.vermogenPensioen ? ['Verwacht vermogen op pensioendatum', eu(S.vermogenPensioen)] : null, S.vermogenInzet ? ['Deel als aanvulling op je pensioen', eu(S.vermogenInzet)] : null]
      .concat((S.lijfrentes || []).map(function (l, i) { return ['Lijfrente of polis ' + (i + 1), (l.opgebouwd ? eu(l.opgebouwd) + ' nu' : '') + (l.opgebouwd && l.eind ? ' · ' : '') + (l.eind ? eu(l.eind) + ' verwacht' : '') + (l.datum ? ' per ' + dt(l.datum) : '')]; }))
      .concat([S.wensNetto ? ['Gewenst netto inkomen per maand', eu(S.wensNetto)] : null])
      .concat(S.verplichtingen.map(function (o) { return [o.soort, eu(o.maand) + ' p/m' + (o.einddatum ? ' tot ' + dt(o.einddatum) : '')]; })));
    if (S.woning === 'koop') {
      out += '<' + h + '>Hypotheekoverzicht</' + h + '>' + kv([['Woningwaarde', eu(S.woningwaarde)]].concat(S.leningdelen.filter(function (l) { return l.schuld; }).map(function (l, i) {
        return ['Leningdeel ' + (i + 1), eu(l.schuld) + ' · ' + (l.rente || '—') + '% · ' + l.vorm + ' · einde ' + dt(l.einddatum) + (l.eindeAftrek ? ' · renteaftrek tot ' + dt(l.eindeAftrek) : '') + (l.eindeRvp ? ' · rentevast tot ' + dt(l.eindeRvp) : '')];
      })));
    } else out += '<' + h + '>Wonen</' + h + '>' + kv([['Huur per maand', eu(S.huur)]]);
    return out;
  }
  function renderControle() { $('#controle-out').innerHTML = gegevensHTML(S); }

  /* ---------- resultaat ---------- */
  function b(x) { return E(perMaand ? x / 12 : x); }
  function klasse(c) { return c <= 4 ? 'l' : c <= 5 ? 'm' : ''; }
  function oordeel(c) {
    if (c >= 8) return 'Op de belangrijke momenten heb je naar verwachting ruim voldoende inkomen om je levensstijl voort te zetten.';
    if (c >= 6) return 'Op belangrijke momenten hoef je niet direct problemen te verwachten. Er is wel minder ruimte dan nu; let op de aandachtspunten.';
    if (c >= 4) return 'Op een of meer momenten wordt het krap. Het is verstandig om nu al actie te ondernemen, zodat je later niet voor verrassingen staat.';
    return 'Op een of meer momenten heb je naar verwachting onvoldoende inkomen. Bespreek je situatie met een financieel adviseur.';
  }
  function momentHTML(m) {
    var sc = m.s ? '<span class="mscore ' + klasse(m.s.cijfer) + '" title="Cijfer op dit moment">' + m.s.cijfer + '</span>' : (m.waarschuwing ? '<span class="mscore l">!</span>' : '<span class="mscore" style="background:var(--blauw-licht)">i</span>');
    var bar = '';
    if (m.h) {
      var w = Math.max(2, Math.min(100, m.s.ratio / 1.3 * 100)), dl = 1 / 1.3 * 100, cls = m.s.ratio >= 1 ? 'ok' : m.s.ratio >= 0.85 ? 'krap' : 'tekort';
      bar = '<div class="bar" role="img" aria-label="Besteedbaar ' + Math.round(m.s.ratio * 100) + '% van je doel"><i class="' + cls + '" style="width:' + w + '%"></i><span class="doel" style="left:' + dl + '%"></span></div>' +
        '<div class="legend"><span>Besteedbaar na vaste lasten: ' + Math.round(m.s.ratio * 100) + '% van je doel</span><span>| streep = doel</span></div>';
    }
    return '<div class="moment">' + sc + '<div><div class="muted" style="font-size:.9rem">' + PC.datum(m.datum) + ' (' + PC.leeftijdTekst(m.leeftijd) + ')' + (m.scenario ? ' · scenario' : '') + '</div>' +
      '<h3 style="margin:2px 0 6px">' + m.titel + (m.voorlopig ? ' <span class="tag">indicatief</span>' : '') + '</h3><p style="margin:0 0 8px;font-size:.95rem">' + m.tekst + '</p>' +
      '<div class="amounts">' +
      (m.regels ? m.regels.map(function (r) { return '<span>' + r[0] + '</span><b>' + r[1] + '</b>'; }).join('') : m.restschuld ? '<span>Af te lossen</span><b>' + E(m.restschuld) + '</b>' :
        '<span>Te verwachten bruto inkomen' + (m.id === 'vijf' ? ' (jij)' : ' huishouden') + '</span><b>' + b(m.bruto) + '</b><span>Netto (schatting)</span><b>' + b(m.nettoBedrag) + '</b>') +
      (m.h ? '<span>Vaste lasten (netto)</span><b>− ' + b(m.h.lasten) + '</b><span>Besteedbaar</span><b>' + b(m.h.besteedbaar) + '</b>' : '') +
      '</div>' + perPersoon(m) + bar + (m.h ? '<p style="margin:10px 0 0"><button type="button" class="x" data-meer="' + (m.key || '') + '">Meer informatie</button></p>' : '') + '</div></div>';
  }
  function perPersoon(m) {
    if (!m.h || !R) return '';
    var d = [[R.jij.naam || 'Jij', m.h.jij], [(R.partner && R.partner.naam) || 'Partner', m.h.partner]].filter(function (x) { return x[1] && x[1].netto > 0.5; })
      .map(function (x) { return x[0] + ' <b>' + E(x[1].netto / 12) + '</b>'; });
    if (m.h.vermogen > 0.5) d.push('uit eigen vermogen <b>' + E(m.h.vermogen / 12) + '</b>');
    return d.length > 1 ? '<p class="hint" style="margin:8px 0 0">Netto per maand: ' + d.join(' · ') + '</p>' : '';
  }
  /* ---------- meer informatie per moment (dialoog) ---------- */
  var INFO = {};
  function meerInfo(key) {
    var m = INFO[key]; if (!m || !m.h) return;
    var h = m.h, s = m.s, netto = R.doelSoort === 'netto', per = perMaand ? 'per maand' : 'per jaar';
    function rij(l, x, min) { return x > 0.5 ? '<span>' + l + '</span><b>' + (min ? '− ' : '') + b(x) + '</b>' : ''; }
    function pers(naam, p) {
      if (!p) return ''; if (p.fase === 'overleden') return '';
      if (p.fase === 'werk') return rij(naam + ': inkomen uit werk (bruto)', p.bruto);
      if (p.label) return rij(naam + ': ' + p.label, p.bruto);
      return rij(naam + ': pensioen (bruto)', p.pensioen) + rij(naam + ': AOW (bruto)', p.aow) + rij(naam + ': lijfrente (bruto)', p.lijfrente) +
        rij(naam + ': overig, zoals nabestaandenpensioen (bruto)', Math.max(0, p.bruto - (p.pensioen || 0) - (p.aow || 0) - (p.lijfrente || 0)));
    }
    var tekort = s.verschil < 0, v = Math.abs(s.verschil);
    $('#dlg-m-inhoud').innerHTML = '<div class="muted" style="font-size:.9rem">' + PC.datum(m.datum) + ' (' + PC.leeftijdTekst(m.leeftijd) + ')</div><h2 id="dlg-m-titel" style="font-size:24px">' + m.titel + '</h2><p>' + m.tekst + '</p>' +
      '<div class="amounts">' + pers(R.jij.naam || 'Jij', h.jij) + pers((R.partner && R.partner.naam) || 'Partner', h.partner) +
      '<span><b>Bruto inkomen huishouden</b></span><b>' + b(h.bruto) + '</b><span>Belasting en bijdrage Zorgverzekeringswet (schatting)</span><b>− ' + b(h.bruto - (h.netto - h.vermogen)) + '</b>' +
      rij('Aanvulling uit eigen vermogen', h.vermogen) + '<span><b>Netto inkomen</b></span><b>' + b(h.netto) + '</b>' +
      h.lastenRegels.map(function (r) { return rij(r.naam, r.jaar, true); }).join('') + '<span><b>Besteedbaar na vaste lasten</b></span><b>' + b(h.besteedbaar) + '</b>' +
      '<span>Jouw doel (' + (netto ? (s.opgehoogd ? 'netto: vaste lasten plus het Nibud-minimum, hoger dan je wens' : 'gewenst netto inkomen') : 'besteedbaar') + ')</span><b>' + b(s.doel) + '</b></div>' +
      '<div class="notice' + (tekort ? ' afm' : '') + '" style="margin-top:16px"><b>' + (tekort ? 'Tekort' : 'Ruimte') + ': ' + E(v / 12) + ' per maand</b> (' + E(v) + ' per jaar). ' +
      (tekort ? 'Op dit moment kom je naar verwachting onder je doel uit.' : 'Op dit moment zit je naar verwachting op of boven je doel.') + '</div>' +
      '<p class="hint" style="margin-top:12px">Bedragen ' + per + ', in euro\'s van nu. Dit is een indicatie op basis van je eigen gegevens en geen advies.</p>';
    var d = $('#dlg-moment'); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function minTekst(R) {
    if (R.alleenAOW) return '<span class="notice afm" style="display:block;margin-top:12px"><b>Je hebt na je pensioen (vrijwel) alleen AOW.</b> Van alleen AOW kun je niet goed leven: er is weinig ruimte voor meer dan het hoogst noodzakelijke en geen buffer voor tegenvallers. Daarom is je cijfer een 3. Heb je wel pensioen, een lijfrente of spaargeld? Vul die gegevens dan aan.</span>';
    if (!R.opMinimum) return '';
    var mn = PC.NORMEN.minimumBesteedbaar;
    return '<span class="notice" style="display:block;margin-top:12px"><b>Je huidige besteedbare inkomen is lager dan het minimum.</b> Het is daarom geen goede maatstaf voor later. We vergelijken je inkomen na pensioen met het bedrag dat je volgens het Nibud minimaal nodig hebt naast je woonlasten (' + E((R.partner ? mn.samen : mn.alleen) / 12) + ' per maand, ' + mn.bron + '). Het cijfer per moment is dan hoogstens een 6. Heb je (nog) geen inkomen ingevuld? Vul je gegevens aan voor een beter beeld.</span>';
  }
  function nibudHTML(R) {
    var N = PC.NORMEN, k = R.partner ? 2 : 1, tot = N.nibudPosten.reduce(function (t, r) { return t + r[k]; }, 0);
    var m = R.momenten.filter(function (x) { return x.id === 'aow'; })[0]; if (!m || !m.h) return '';
    var lasten = m.h.lasten / 12, nodig = tot + lasten, netto = m.h.netto / 12, v = netto - nodig;
    return '<p>Wat heb je minimaal nodig? Het Nibud maakt elk jaar een begroting voor huishoudens met een minimuminkomen. Hieronder staat het patroon voor ' + (k === 2 ? 'twee personen' : 'een alleenstaande') + ' met AOW, aangevuld met je eigen vaste lasten.</p>' +
      '<div class="amounts">' + N.nibudPosten.map(function (r) { return '<span>' + r[0] + '</span><b>' + E(r[k]) + '</b>'; }).join('') +
      '<span><b>Minimale uitgaven naast je woonlasten</b></span><b>' + E(tot) + '</b>' +
      '<span>Jouw vaste lasten op je AOW-leeftijd (wonen en verplichtingen, netto)</span><b>' + E(lasten) + '</b>' +
      '<span><b>Minimaal benodigd netto inkomen</b></span><b>' + E(nodig) + '</b>' +
      '<span>Jouw netto inkomen op je AOW-leeftijd (schatting)</span><b>' + E(netto) + '</b>' +
      '<span><b>' + (v < 0 ? 'Tekort' : 'Ruimte boven het minimum') + '</b></span><b>' + E(Math.abs(v)) + '</b></div>' +
      '<p class="hint" style="margin-top:10px">Bedragen per maand. Bron: ' + N.minimumBesteedbaar.bron + '. Het Nibud gaat uit van een huurder met een netto inkomen van ' + E(k === 2 ? N.nibudInkomen.samen : N.nibudInkomen.alleen) + ' per maand (AOW, vakantiegeld, zorgtoeslag en huurtoeslag) en ' + E(k === 2 ? N.nibudInkomen.huurSamen : N.nibudInkomen.huurAlleen) + ' huur. Toeslagen rekent deze check niet mee. Heb je een koopwoning? Houd dan ook rekening met onderhoud en eigenaarslasten. Dit is een minimum, geen norm voor wat je prettig vindt.</p>' +
      '<h4 style="margin:14px 0 4px">Drie maatstaven naast elkaar</h4><ul class="checklist"><li><b>Wettelijk sociaal minimum</b> (tot de AOW-leeftijd, bruto per maand, per ' + N.sociaalMinimum.peil + '): ' + E(N.sociaalMinimum.alleen) + ' voor een alleenstaande en ' + E(N.sociaalMinimum.samen) + ' voor een stel. Vanaf de AOW-leeftijd is de AOW het sociaal minimum.</li>' +
      '<li><b>Nibud-minimum</b>: de onvermijdbare uitgaven hierboven, plus je eigen woonlasten.</li>' +
      '<li><b>Je levensstijl vasthouden</b>: een veelgebruikte vuistregel is ongeveer 70% van je laatste bruto inkomen. Kosten voor werk en pensioenopbouw vallen weg; uitgaven aan vrije tijd, energie en zorg kunnen stijgen. Je echte vaste lasten en wensen bepalen wat je nodig hebt.</li></ul>';
  }
  function calcHTML(R) {
    return '<div class="calc-breakdown"><span class="n">' + R.basis + '</span><span><b>Basiscijfer</b> — het laagste cijfer op de momenten na je pensionering</span>' +
      R.correcties.map(function (c) { return '<span class="n">' + (c.d > 0 ? '+' : '−') + Math.abs(c.d) + '</span><span>' + c.t + '</span>'; }).join('') +
      '<span class="n" style="background:var(--geel);color:#000">' + R.cijfer + '</span><span><b>Jouw Pensioencijfer</b>' + (R.begrensd ? ' — we geven nooit lager dan een 3 of hoger dan een 8' : '') + '</span></div>';
  }
  function renderResultaat() {
    var inp = kopie(S); R = PC.bereken(inp);
    $('#res-scale').innerHTML = scaleHTML(R.cijfer);
    $('#res-cijfer').textContent = R.cijfer;
    $('#res-oordeel').innerHTML = oordeel(R.cijfer) + minTekst(R);
    $('#res-calc').innerHTML = calcHTML(R);
    $('#res-nu').innerHTML = '<div class="amounts"><span>Netto inkomen huishouden nu</span><b>' + b(R.nu.netto) + '</b><span>Vaste lasten nu (netto)</span><b>− ' + b(R.nu.lasten) + '</b><span>Besteedbaar nu</span><b>' + b(R.besteedbaarNu) + '</b><span>Jouw doel na pensioen (' + (R.doelSoort === 'netto' ? 'gewenst netto inkomen' : R.opMinimum ? 'Nibud-minimum' : Math.round(R.doelFactor * 100) + '% van besteedbaar') + ')</span><b>' + b(R.doel) + '</b></div>';
    var mn = PC.NORMEN.minimumBesteedbaar, mj = R.partner ? mn.samen : mn.alleen;
    if (R.doelSoort === 'netto') $('#res-nu').innerHTML += '<p class="hint" style="margin-top:10px">Je vaste lasten tellen mee: per moment vergelijken we wat je overhoudt na je vaste lasten. Het doel is nooit lager dan je vaste lasten plus ' + E(mj / 12) + ' per maand (' + mn.bron + ', uitgaven naast de woonlasten).' +
      (R.momenten.concat(R.levens).some(function (m) { return m.s && m.s.opgehoogd; }) ? ' <b>Op een of meer momenten is je gewenste bedrag daarvoor te laag; daar rekenen we met het hogere bedrag.</b>' : '') + '</p>';
    var nb = $('#res-nibud'); if (nb) nb.innerHTML = '<details><summary>Minimaal bestedingspatroon volgens het Nibud</summary>' + nibudHTML(R) + '</details>';
    INFO = {}; R.momenten.forEach(function (m) { m.key = m.id; INFO[m.id] = m; });
    $('#res-momenten').innerHTML = R.momenten.map(momentHTML).join('');
    $('#res-levens').innerHTML = R.levens.length ? '<h2 style="margin-top:28px">En als het tegenzit?</h2>' + R.levens.map(function (l) {
      var ld = l.datum || R.aowJij, mm = { key: l.id, scenario: true, datum: ld, leeftijd: PC.leeftijdOp(R.jij.geb, ld), titel: l.titel, tekst: l.tekst, bruto: l.h.bruto, nettoBedrag: l.h.netto, h: l.h, s: l.s }; INFO[l.id] = mm; return momentHTML(mm);
    }).join('') : '';
    $('#res-tips').innerHTML = R.tips.map(function (t) { return '<details><summary>' + t.k + '</summary><p>' + t.t + '</p></details>'; }).join('');
  }

  /* ---------- rapport (print via window.open) ---------- */
  function rapportHTML(S, R) {
    var css = document.querySelector('link[href*="site.css"]').href;
    var naam = S.jij.naam || 'deelnemer';
    var vandaag = PC.datum(new Date());
    var A = null; try { A = JSON.parse(sessionStorage.getItem('pc-adviseur') || 'null'); } catch (e) { A = null; }
    var merk = A ? (A.logo ? '<img src="' + A.logo + '" alt="' + esc(A.bedrijf) + '" style="max-height:60px;max-width:220px">' : esc(A.bedrijf)) : LOGO + ' PENSIOENCIJFER';
    var door = A ? 'Opgesteld door ' + esc(A.naam) + ', ' + esc(A.bedrijf) : 'Pensioencijfer is een oplossing van Blinqx Verzekering &amp; Hypotheek';
    var overw = ['Sparen of beleggen voor later', 'Jaarruimte benutten (lijfrente)', 'Langer doorwerken of deeltijdpensioen', 'Huis verkopen of kleiner wonen', 'Aflossen op je hypotheek', 'Pensioenkeuzes (hoog-laag, uitruil)'];
    var uitleg = {
      'Sparen of beleggen voor later': 'Het voordeel van sparen en beleggen is dat je flexibel blijft. Je bepaalt zelf wanneer je het geld gebruikt. Beleggen kent risico\'s: de waarde kan dalen.',
      'Jaarruimte benutten (lijfrente)': 'Heb je een pensioentekort? Dan mag je fiscaal voordelig bijsparen binnen je jaarruimte. De inleg is aftrekbaar; over de uitkering betaal je later belasting.',
      'Langer doorwerken of deeltijdpensioen': 'Door later met pensioen te gaan of deels door te werken bouw je langer op. Je pensioen per jaar wordt hoger.',
      'Huis verkopen of kleiner wonen': 'Met de overwaarde van je huis kun je de hypotheek aflossen of je inkomen aanvullen. Kijk goed of dit haalbaar is: de waarde van je huis kan tegenvallen.',
      'Aflossen op je hypotheek': 'Je mag vaak elk jaar een deel boetevrij aflossen. Je maandlasten na pensioen dalen. Houd wel een buffer aan voor onverwachte uitgaven.',
      'Pensioenkeuzes (hoog-laag, uitruil)': 'Bij pensionering kun je vaak kiezen voor een hogere uitkering in de eerste jaren of voor uitruil van partnerpensioen. Deze keuzes zijn meestal definitief.'
    };
    function sec(n, t, body) { return '<section class="pg"><h2><span class="nr">' + n + '</span> ' + t + '</h2>' + body + '</section>'; }
    var momentenR = R.momenten.map(function (m) {
      return '<div class="rm"><div><div class="muted">' + PC.datum(m.datum) + ' (' + PC.leeftijdTekst(m.leeftijd) + ')</div><h3>' + m.titel + (m.s ? ' — cijfer ' + m.s.cijfer : '') + '</h3><p>' + m.tekst + '</p></div>' +
        '<div class="rbox">' + (m.regels ? m.regels.map(function (r) { return r[0] + '<br><b>' + r[1] + '</b>'; }).join('<br>') : m.restschuld ? 'Af te lossen<br><b>' + E(m.restschuld) + '</b>' : 'Te verwachten bruto inkomen<br><b>' + E(m.bruto) + '</b><br>Netto (schatting)<br><b>' + E(m.nettoBedrag) + '</b>' + (m.h ? '<br>Besteedbaar na vaste lasten<br><b>' + E(m.h.besteedbaar) + '</b><br>' + (m.s.verschil < 0 ? 'Tekort' : 'Ruimte') + ' t.o.v. je doel<br><b>' + E(Math.abs(m.s.verschil) / 12) + ' per maand</b>' : '')) + (m.regels ? '' : '<div class="muted" style="font-size:9pt">per jaar</div>') + '</div></div>';
    }).join('');
    var levensR = (R.levens || []).length ? '<h3 style="margin-top:8mm">En als het tegenzit?</h3><p class="muted">Scenario\'s op basis van je eigen gegevens. Ze tellen niet mee in je cijfer, behalve een erg krap inkomen bij overlijden.</p>' + R.levens.map(function (l) {
      return '<div class="rm"><div><h3>' + l.titel + ' — cijfer ' + l.s.cijfer + '</h3><p>' + l.tekst + '</p></div><div class="rbox">Netto inkomen (schatting)<br><b>' + E(l.h.netto) + '</b><br>Besteedbaar na vaste lasten<br><b>' + E(l.h.besteedbaar) + '</b><br>' + (l.s.verschil < 0 ? 'Tekort' : 'Ruimte') + ' t.o.v. het doel<br><b>' + E(Math.abs(l.s.verschil) / 12) + ' per maand</b><div class="muted" style="font-size:9pt">per jaar</div></div></div>';
    }).join('') : '';
    var tijdlijn = R.momenten.map(function (m) { return '<div><b>' + PC.datum(m.datum) + '</b><br>(' + PC.leeftijdTekst(m.leeftijd) + ')<br><span class="muted">' + m.titel + '</span></div>'; }).join('');
    return '<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Jouw pensioen. Nu en later — ' + naam + '</title><link rel="stylesheet" href="' + css + '">' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700;900&display=swap"><meta name="color-scheme" content="light">' +
      '<style>:root{color-scheme:light}body{background:#fff!important;color:#010101!important;font-family:Roboto,Arial,sans-serif;font-size:10.5pt;line-height:1.5}h1,h2,h3{color:#010101;font-weight:900}' +
      '.notice{background:#FFF6CC!important;color:#010101!important;border-left:6px solid #FFD31C;padding:12px 16px}.notice.afm{border-left-color:#E5486B}.card,.card.geel{background:#FFF6CC!important;color:#010101!important;border:0;clip-path:polygon(18px 0,100% 0,100% 100%,0 100%,0 18px);padding:18px}.card *{color:#010101!important}.muted{color:#5F6670!important}' +
      'table{border-collapse:collapse;width:100%}td,th{color:#010101}.amounts b,.kv b{color:#010101}.pg{page-break-after:always;padding:18mm 16mm;min-height:250mm;position:relative}.pg:last-child{page-break-after:auto}' +
      '.cover{background:#FFD31C;color:#000;display:flex;flex-direction:column;justify-content:space-between}.cover h1{font-size:44pt;line-height:1}.nr{display:inline-grid;place-items:center;width:34px;height:34px;background:#FFD31C;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);font-size:14pt}' +
      '.rm{display:grid;grid-template-columns:1.3fr 1fr;gap:18px;margin-bottom:18px;break-inside:avoid}.rbox{background:#FFF5CC;padding:14px}.tl{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;border-top:4px solid #FFD31C;padding-top:10px;font-size:9.5pt}' +
      '.cols{columns:2;column-gap:24px}.cols h3{break-after:avoid}.cols p{break-inside:avoid}.kv td{padding:3px 8px}.scale span.on::before{width:36px;height:36px}.foot{position:absolute;bottom:10mm;left:16mm;right:16mm;font-size:8pt;color:#777}' +
      '.toc li{font-size:16pt;font-weight:700;margin:6px 0}@page{size:A4;margin:0}@media screen{.pg{max-width:210mm;margin:0 auto 20px;box-shadow:0 0 0 1px #ddd}}</style></head><body>' +
      '<section class="pg cover"><div style="display:flex;align-items:center;gap:10px;font-weight:900;font-size:18pt">' + merk + '</div><div><h1>Jouw pensioen.<br>Nu en later</h1><p style="font-size:14pt">Persoonlijk rapport voor ' + naam + ' · ' + vandaag + '</p></div><div style="font-size:9pt">' + door + '</div></section>' +
      '<section class="pg"><h2>Wat lees je in dit rapport</h2><ol class="toc"><li>Samenvatting</li><li>Jouw gegevens</li><li>Belangrijke momenten</li><li>Wat je van plan bent</li><li>Goed om te weten</li><li>Contact</li></ol></section>' +
      sec(1, 'Samenvatting', '<p>De betaalbaarheid van je pensioen scoort een: <b>' + R.cijfer + '</b></p><div class="scale">' + scaleHTML(R.cijfer) + '</div><p class="muted">De score is gebaseerd op de gegevens die je hebt ingevuld in de Pensioencijfer tool en de normen van ' + PC.NORMEN.jaar + '.</p>' +
        '<h3>Jouw Pensioencijfer is een ' + R.cijfer + '</h3><p>' + oordeel(R.cijfer) + '</p>' + minTekst(R) + '<h3>Zo is het cijfer berekend</h3>' + calcHTML(R) +
        '<h3>Belangrijke momenten</h3><div class="tl">' + tijdlijn + '</div>') +
      sec(2, 'Jouw gegevens', gegevensHTML(S, 'h3')) +
      sec(3, 'Belangrijke momenten', '<p class="notice">Bedragen zijn per jaar, in euro\'s van nu. ' + (R.doelSoort === 'netto' ? 'Het doel is je gewenste netto inkomen van ' + E(R.doel / 12) + ' per maand (' + E(R.doel) + ' per jaar). Je vaste lasten tellen mee: het doel is per moment minstens je vaste lasten plus het minimum volgens de ' + PC.NORMEN.minimumBesteedbaar.bron + '.' : R.opMinimum ? 'Het doel is het minimum volgens de ' + PC.NORMEN.minimumBesteedbaar.bron + ': ' + E(R.doel) + ' per jaar naast je woonlasten.' : 'Het doel is ' + Math.round(R.doelFactor * 100) + '% van je huidige besteedbare inkomen (' + E(R.besteedbaarNu) + ' per jaar) = ' + E(R.doel) + ' per jaar.') + '</p>' + momentenR + levensR + '<div style="break-inside:avoid"><h3 style="margin-top:8mm">Minimaal bestedingspatroon volgens het Nibud</h3>' + nibudHTML(R) + '</div>') +
      sec(4, 'Wat je van plan bent', (S.plan ? '<p>In de Pensioencijfer tool gaf je zelf aan dat je van plan bent om:</p><p class="quote">' + esc(S.plan) + '</p>' : '') +
        ((S.acties || []).length ? '<h3>Wat je nu gaat doen</h3><ul class="checklist">' + S.acties.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="cols"><h3>Mogelijkheden die je overweegt</h3>' + (S.overwogen.length ? S.overwogen.map(function (o) { return '<h4>' + o + '</h4><p>' + (uitleg[o] || '') + '</p>'; }).join('') : '<p class="muted">Geen opgegeven.</p>') +
        '<h3>Mogelijkheden die je niet overweegt</h3>' + overw.filter(function (o) { return S.overwogen.indexOf(o) < 0; }).map(function (o) { return '<h4>' + o + '</h4><p>' + uitleg[o] + '</p>'; }).join('') +
        '<h4>Advies vragen</h4><p>Je adviseur kan de mogelijkheden op een rij zetten en je helpen om ze te regelen.</p></div>') +
      sec(5, 'Goed om te weten', '<div class="cols"><h3>Je pensioen is een momentopname</h3><p>De bedragen op mijnpensioenoverzicht.nl gaan uit van doorwerken tot je AOW-leeftijd bij je huidige werkgever. Verandert je baan, salaris of regeling? Dan verandert je pensioen ook.</p>' +
        '<h3>Nieuwe pensioenregels (Wtp)</h3><p>Veel pensioenfondsen stappen over naar de nieuwe pensioenregels. Je pensioen beweegt dan meer mee met de economie. Bedragen kunnen hoger of lager uitvallen.</p>' +
        '<h3>AOW-leeftijd</h3><p>De AOW-leeftijd is gekoppeld aan de levensverwachting en wordt steeds 5 jaar vooruit vastgesteld. Voor jongere generaties is de AOW-datum in dit rapport een schatting.</p>' +
        '<h3>Hypotheek en pensioen</h3><p>Op de einddatum van een aflossingsvrije hypotheek moet je de schuld volledig aflossen. Hypotheekrente is maximaal 30 jaar aftrekbaar. Ga je binnen 10 jaar met pensioen? Dan kijkt een geldverstrekker naar je pensioeninkomen, waardoor je meestal minder kunt lenen.</p>' +
        '<h3>Belasting</h3><p>Vanaf je AOW-leeftijd betaal je geen AOW-premie meer. Je netto inkomen is daardoor relatief hoger dan je bruto bedrag doet vermoeden. De netto bedragen zijn een schatting op basis van de tarieven van ' + PC.NORMEN.jaar + '.</p></div>' +
        '<p class="notice afm">Dit rapport is gebaseerd op de gegevens die je hebt ingevuld. We hebben die gegevens niet gecontroleerd. Dit is geen advies. Houd er rekening mee dat het rapport een momentopname is. Als je financiële situatie verandert, is het belangrijk dat je opnieuw naar je pensioen kijkt.</p>') +
      (A ? sec(6, 'Contact', '<p>Meer uitleg nodig of je rapport bespreken? Neem contact op.</p><div class="card geel"><h3>' + esc(A.naam) + (A.functie ? ' · ' + esc(A.functie) : '') + '</h3><p><b>' + esc(A.bedrijf) + '</b><br>' + esc(A.adres) + ' ' + esc(A.plaats) + '<br>' + (A.tel ? 'T: ' + esc(A.tel) + '<br>' : '') + (A.mail ? 'E: ' + esc(A.mail) + '<br>' : '') + esc(A.web) + '</p></div>') + '<div class="foot">' + esc(A.bedrijf) + ' · ' + vandaag + '</div>' : sec(6, 'Contact', '<p>Meer uitleg nodig? Laat het ons weten.</p><div class="grid g3"><div class="card geel"><h3>Bellen</h3><p>Werkdagen 08:30–17:30<br><b>020 - 758 21 11</b></p></div><div class="card geel"><h3>Mailen</h3><p>Stuur je vraag via<br><b>pensioencijfer.nl/contact</b></p></div><div class="card geel"><h3>Advies</h3><p>Of neem contact op met je financieel adviseur.</p></div></div>' +
        '<div class="foot">Pensioencijfer · Blinqx Verzekering &amp; Hypotheek · Hullenbergweg 109, 1101 CL Amsterdam · ' + vandaag + '</div>')) +
      '</body></html>';
  }
  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var LOGO = '<svg width="30" height="30" viewBox="0 0 100 100" aria-hidden="true"><path d="M25 3h50l25 47-25 47H25L0 50z" fill="#000"/><path d="M44 50l26 24-8 8-30-28z" fill="#FFD31C"/></svg>';

  function openRapport() {
    var w = window.open('', '_blank');
    var html = rapportHTML(kopie(S), R);
    if (!w) { // pop-up geblokkeerd: bied het rapport aan als bestand
      try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'pensioenrapport.html'; document.body.appendChild(a); a.click(); a.remove(); }
      catch (e) { alert('Je browser blokkeert pop-ups. Sta pop-ups toe voor deze site om het rapport te openen.'); }
      return;
    }
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 600);
  }
  /* ---------- vervolgacties vóór het downloaden ---------- */
  function sluit(d) { if (d.close) d.close(); else d.removeAttribute('open'); }
  function vraagActies() {
    var d = $('#dlg-acties'); if (!d) { openRapport(); return; }
    $$('[name="actie"]', d).forEach(function (c) { c.checked = (S.acties || []).indexOf(c.value) > -1; });
    $('#nu-downloaden').disabled = !$$('[name="actie"]:checked', d).length;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function initDialogen() {
    $$('dialog.dlg').forEach(function (d) {
      d.addEventListener('click', function (e) {
        if (e.target === d || e.target.closest('[data-sluit]')) {
          var naar = e.target.closest && e.target.closest('[data-naar-afspraak]');
          sluit(d);
          if (naar) { e.preventDefault(); var a = $('#afspraak'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        }
      });
    });
    var da = $('#dlg-acties'); if (!da) return;
    da.addEventListener('change', function () { $('#nu-downloaden').disabled = !$$('[name="actie"]:checked', da).length; });
    $('#nu-downloaden').addEventListener('click', function () {
      S.acties = $$('[name="actie"]:checked', da).map(function (c) { return c.value; });
      sluit(da); openRapport();
    });
  }
  window.PCRapport = { html: rapportHTML };

  /* ---------- afspraak ---------- */
  function afspraak(e) {
    e.preventDefault();
    var f = e.target, data = new FormData(f);
    var body = 'Ik wil graag een afspraak over mijn Pensioencijfer (' + R.cijfer + ').\n\nVoorkeursdag: ' + data.get('dag') + '\nDagdeel: ' + data.get('deel') + '\nTelefoon: ' + data.get('tel') + '\nOpmerking: ' + data.get('opm') + '\n\n(Voeg zelf het gedownloade rapport toe als bijlage.)';
    location.href = 'mailto:' + encodeURIComponent(data.get('aan') || '') + '?subject=' + encodeURIComponent('Afspraak Pensioencijfer') + '&body=' + encodeURIComponent(body);
  }

  /* ---------- init ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    if (!$('#pc-tool')) return;
    $('#pc-tool').addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]'); if (t) {
        var a = t.getAttribute('data-act');
        if (a === 'volgende') volgende();
        if (a === 'vorige') vorige();
        if (a === 'handmatig') { STAPPEN = HAND; S = leeg(); vulFormulier(); toon(1); }
        if (a === 'voorbeeld') { STAPPEN = HAND; S = kopie(PC.VOORBEELD); S.adres = ''; vulFormulier(); toon(7); }
        if (a === 'bewerk') { STAPPEN = HAND; toon(1); }
        if (a === 'drie-vragen') drieVragen();
        if (a === 'sub-volgende') { if (sub < 2) { sub++; toon('ophalen'); } else if (opgehaald) toon('wensen'); }
        if (a === 'sub-vorige') { if (sub > 0) { sub--; toon('ophalen'); } else toon('welkom'); }
        if (a === 'ophalen') ophalen();
        if (a === 'rapport') vraagActies();
        if (a === 'opnieuw') { STAPPEN = HAND; S = leeg(); vulFormulier(); toon(0); }
        if (a === 'add-v') { lees('vermogen', true); S.verplichtingen.push({ soort: 'Studieschuld' }); renderVerplichtingen(); }
        if (a === 'add-r') { lees('vermogen', true); S.lijfrentes.push({}); renderLijfrentes(); }
        if (a === 'add-l') { lees('woning', true); S.leningdelen.push({ vorm: 'annuitair' }); renderLeningdelen(); }
      }
      var dv = e.target.closest('[data-del-v]'); if (dv) { lees('vermogen', true); S.verplichtingen.splice(+dv.getAttribute('data-del-v'), 1); renderVerplichtingen(); }
      var dr = e.target.closest('[data-del-r]'); if (dr) { lees('vermogen', true); S.lijfrentes.splice(+dr.getAttribute('data-del-r'), 1); renderLijfrentes(); }
      var mi = e.target.closest('[data-meer]'); if (mi) meerInfo(mi.getAttribute('data-meer'));
      var dl = e.target.closest('[data-del-l]'); if (dl) { lees('woning', true); S.leningdelen.splice(+dl.getAttribute('data-del-l'), 1); renderLeningdelen(); }
    });
    $('#pc-tool').addEventListener('change', function (e) {
      if (e.target.name === 'metPartner') { S.metPartner = e.target.value === 'ja'; $$('.alleen-partner').forEach(function (x) { x.classList.toggle('hidden', !S.metPartner); }); updateAOW(); }
      if (e.target.name === 'woning') S.woning = e.target.value;
      if (/geboortedatum/.test(e.target.name)) { lees('situatie', true); updateAOW(); }
    });
    $('#login-form').addEventListener('submit', function (e) {
      e.preventDefault(); wisFouten(e.target);
      var c = v('contract').toUpperCase(), k = v('code').toUpperCase();
      if (c === 'Z01' && k === 'DEMO') { STAPPEN = DEMO; sub = 0; opgehaald = false; S = leeg(); vulFormulier(); toon('welkom'); return; }
      fout('code', 'Deze combinatie is niet bekend. Inloggen werkt alleen met een brief van je pensioenuitvoerder. Probeer de demo: contractnummer Z01, toegangscode DEMO.');
    });
    $('#per').addEventListener('change', function (e) { perMaand = e.target.value === 'maand'; renderResultaat(); });
    $('#afspraak').addEventListener('submit', afspraak);
    initDialogen();
    $('#vragen-verder').addEventListener('click', naVragen);
    var A = null; try { A = JSON.parse(sessionStorage.getItem('pc-adviseur') || 'null'); } catch (e2) { A = null; }
    var ab = $('#adv-banner'); if (ab && A) { ab.innerHTML = '<div class="card plain"><b>Adviseursrapport</b><br>Het rapport komt op naam van ' + esc(A.bedrijf || A.naam) + '. <a href="../voor-pensioenadviseurs/#eigen-rapport">Gegevens wijzigen</a></div>'; }
    vulFormulier();
    if (/[?&]voorbeeld/.test(location.search)) { S = kopie(PC.VOORBEELD); vulFormulier(); toon(8); } else toon(0);
  });
})();
