/* Pensioencijfer — pensioenbegroting (indicatief). Alles in het geheugen; er wordt niets opgeslagen of verstuurd. */
(function () {
  'use strict';
  var E = PC.euro, P = PC.parseEuro, N = PC.NORMEN;
  var $ = function (s) { return document.querySelector(s); };
  // [sleutel, naam, toelichting, Nibud-index of -1, alleen bij koop]
  var POSTEN = [
    ['wonen', 'Huur of hypotheek (netto)', 'Je grootste vaste last. Is je hypotheek straks afgelost? Vul dan 0 in.', -1],
    ['eigenaar', 'Onderhoud en eigenaarslasten', 'Onderhoud, opstalverzekering en OZB. Alleen bij een koopwoning.', -1, true],
    ['energie', 'Energie en water', 'Vaak hoger: je bent meer thuis.', 0],
    ['lokaal', 'Lokale lasten', 'Afvalstoffenheffing, rioolheffing en waterschap.', 1],
    ['telecom', 'Telefoon, televisie en internet', 'Blijft meestal gelijk.', 2],
    ['zorg', 'Zorgverzekering', 'Zorgkosten nemen vaak toe met de jaren.', 3],
    ['verz', 'Overige verzekeringen en bankkosten', 'Een arbeidsongeschiktheidsverzekering vervalt; een overlijdensrisicoverzekering is soms niet meer nodig.', 4],
    ['vervoer', 'Vervoer', 'Woon-werkverkeer valt weg. Houd je een auto? Tel die kosten mee.', 5],
    ['kleding', 'Kleding, inboedel en onderhoud', 'Werkkleding valt weg.', 6],
    ['zelfzorg', 'Zelfzorg en eigen risico', '', 7],
    ['voeding', 'Voeding', 'Vaker thuis eten; vaker uit eten maakt het duurder.', 8],
    ['verzorging', 'Persoonlijke verzorging, schoonmaak en diversen', '', 9],
    ['sociaal', 'Sociale activiteiten', 'Bezoek, verjaardagen, een uitje.', 10],
    ['abonnementen', 'Abonnementen en contributies', 'Krant, streaming, sport, verenigingen. Veel gepensioneerden besparen hierop.', -1],
    ['vrijetijd', 'Vrije tijd en hobby’s', 'Vaak hoger: je hebt meer tijd.', -1],
    ['vakantie', 'Reizen en vakantie', 'Vaak hoger in de eerste jaren van je pensioen.', -1],
    ['giften', 'Giften en cadeaus', 'Ook voor kinderen en kleinkinderen.', -1],
    ['schulden', 'Schulden en andere verplichtingen', 'Krediet, studieschuld, alimentatie, private lease.', -1],
    ['buffer', 'Sparen voor tegenvallers', 'Een buffer voor onverwachte uitgaven.', -1]
  ];
  var vuil = {};
  function samen() { return $('[name=hh]').value === 'samen'; }
  function koop() { return $('[name=woning]').value === 'koop'; }
  function veld(k) { return $('[name="u-' + k + '"]'); }
  function bouw() {
    $('#beg-posten').innerHTML = POSTEN.map(function (p) {
      return '<div class="beg-rij" data-post="' + p[0] + '"><label for="u-' + p[0] + '">' + p[1] + (p[2] ? '<span class="hint">' + p[2] + '</span>' : '') + '</label><div class="euro"><input id="u-' + p[0] + '" name="u-' + p[0] + '" type="text" inputmode="numeric" data-euro></div></div>';
    }).join('');
    bindEuro($('#beg-posten'));
  }
  function nibud(alles) {
    var k = samen() ? 2 : 1;
    POSTEN.forEach(function (p) { if (p[3] >= 0 && (alles || !vuil[p[0]])) { veld(p[0]).value = PC.getal(N.nibudPosten[p[3]][k]); if (alles) delete vuil[p[0]]; } });
  }
  function reken() {
    var s = samen(), k = s ? 2 : 1;
    document.querySelectorAll('.beg-partner').forEach(function (e) { e.classList.toggle('hidden', !s); });
    document.querySelector('[data-post=eigenaar]').classList.toggle('hidden', !koop());
    function pers(pre) {
      var bruto = P($('[name=' + pre + '-bruto]').value), aow = $('[name=' + pre + '-aow]').value === 'ja';
      var aowB = aow ? (s ? N.aow.samenwonend : N.aow.alleenstaand) : 0;
      return { bruto: bruto + aowB, netto: PC.netto(bruto + aowB, { aowGerechtigd: aow, alleenstaand: !s }) / 12 };
    }
    var a = pers('j'), b = s ? pers('p') : { bruto: 0, netto: 0 };
    var overig = P($('[name=overig]').value), spaar = P($('[name=spaar]').value);
    var ink = a.netto + b.netto + overig + spaar;
    var uit = 0, min = 0, regels = [];
    POSTEN.forEach(function (p) {
      if (p[4] && !koop()) return; var x = P(veld(p[0]).value); uit += x; if (x > 0) regels.push([p[1], x]);
      if (p[3] >= 0) min += N.nibudPosten[p[3]][k];
    });
    var wonen = P(veld('wonen').value) + (koop() ? P(veld('eigenaar').value) : 0) + P(veld('schulden').value);
    var saldo = ink - uit, nu = P($('[name=nu]').value);
    var h = '<div class="amounts"><span>Jouw netto inkomen (pensioen' + ($('[name=j-aow]').value === 'ja' ? ' + AOW' : '') + ', schatting)</span><b>' + E(a.netto) + '</b>' +
      (s ? '<span>Netto inkomen partner (schatting)</span><b>' + E(b.netto) + '</b>' : '') +
      (overig ? '<span>Overige netto inkomsten</span><b>' + E(overig) + '</b>' : '') + (spaar ? '<span>Aanvulling uit spaargeld</span><b>' + E(spaar) + '</b>' : '') +
      '<span><b>Totaal inkomsten</b></span><b>' + E(ink) + '</b><span><b>Totaal uitgaven</b></span><b>− ' + E(uit) + '</b></div>' +
      '<div class="muted" style="margin-top:14px">' + (saldo < 0 ? 'Je komt per maand tekort' : 'Je houdt per maand over') + '</div><div class="big">' + E(Math.abs(saldo)) + '</div>' +
      '<p>' + (saldo < 0 ? 'Je uitgaven zijn hoger dan je inkomen. Kijk waar je kunt aanvullen of besparen.' : saldo < 0.05 * uit ? 'Je komt uit, maar er is weinig ruimte voor tegenvallers.' : 'Je inkomen is hoger dan je uitgaven.') + ' Per jaar: ' + E(Math.abs(saldo) * 12) + '.</p>' +
      '<h3 style="margin-top:14px">Vergelijk met de maatstaven</h3><div class="amounts">' +
      '<span>Minimaal nodig volgens het Nibud (minimum + jouw woonlasten en verplichtingen)</span><b>' + E(min + wonen) + '</b>' +
      '<span>Jouw inkomen ten opzichte van dat minimum</span><b>' + (ink - min - wonen < 0 ? '− ' : '+ ') + E(Math.abs(ink - min - wonen)) + '</b>' +
      (nu ? '<span>Vuistregel: 70% van je huidige bruto inkomen</span><b>' + E(nu * 0.7 / 12) + ' bruto</b><span>Jouw bruto inkomen na pensioen' + (s ? ' (samen)' : '') + '</span><b>' + E((a.bruto + b.bruto) / 12) + ' bruto</b>' : '') + '</div>' +
      '<p class="hint" style="margin-top:10px">Bedragen per maand. Netto inkomen is een schatting met de belastingtarieven van ' + N.jaar + ', inclusief vakantiegeld. Toeslagen tel je zelf mee bij ‘overige netto inkomsten’.</p>';
    $('#beg-uit').innerHTML = h;
    return { regels: regels, html: h };
  }
  function print() {
    var r = reken(), css = document.querySelector('link[href*="site.css"]').href;
    var w = window.open('', '_blank'); if (!w) { alert('Je browser blokkeert pop-ups. Sta pop-ups toe om je begroting te printen.'); return; }
    w.document.open();
    w.document.write('<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Mijn pensioenbegroting</title><link rel="stylesheet" href="' + css + '"><meta name="color-scheme" content="light"><style>:root{color-scheme:light}body{background:#fff!important;color:#010101!important;padding:16mm;max-width:180mm;margin:0 auto;font-family:Roboto,Arial,sans-serif}.out{background:#FFF6CC}@page{size:A4;margin:0}</style></head><body><h1 style="font-size:26pt">Mijn pensioenbegroting</h1><p class="muted">' + PC.datum(new Date()) + ' · ' + (samen() ? 'twee personen' : 'alleenstaand') + ' · ' + (koop() ? 'koopwoning' : 'huurwoning') + ' · bedragen per maand</p>' +
      '<h2 style="font-size:16pt">Uitgaven</h2><div class="amounts">' + r.regels.map(function (x) { return '<span>' + x[0] + '</span><b>' + E(x[1]) + '</b>'; }).join('') + '</div><h2 style="font-size:16pt;margin-top:8mm">Uitkomst</h2><div class="out">' + r.html + '</div>' +
      '<p class="muted" style="font-size:9pt;margin-top:8mm">Indicatie op basis van je eigen invoer; geen advies. Minimumbedragen: ' + N.minimumBesteedbaar.bron + '. Pensioencijfer.nl · Blinqx Verzekering &amp; Hypotheek</p></body></html>');
    w.document.close(); setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 500);
  }
  document.addEventListener('DOMContentLoaded', function () {
    var f = $('#beg-form'); if (!f) return;
    bouw(); nibud(true); reken();
    f.addEventListener('input', function (e) { var m = /^u-(.+)$/.exec(e.target.name || ''); if (m) vuil[m[1]] = true; reken(); });
    f.addEventListener('change', function (e) { if (e.target.name === 'hh') nibud(false); reken(); });
    f.addEventListener('submit', function (e) { e.preventDefault(); });
    $('#beg-nibud').addEventListener('click', function () { nibud(true); reken(); });
    $('#beg-print').addEventListener('click', print);
  });
})();
