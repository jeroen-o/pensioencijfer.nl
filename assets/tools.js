/* Pensioencijfer — losse rekentools (indicatief). */
(function () {
  'use strict';
  var E = PC.euro, $ = function (s, r) { return (r || document).querySelector(s); };
  function val(f, n) { var el = f.querySelector('[name="' + n + '"]'); return el ? el.value : ''; }
  function out(f, html) { var o = f.querySelector('.out'); o.innerHTML = html; o.classList.remove('hidden'); }
  function err(f, t) { out(f, '<p class="err" style="margin:0">' + t + '</p>'); }

  var T = {
    aow: function (f) {
      var g = PC.parseDatum(val(f, 'geb')); if (!g) return err(f, 'Vul je geboortedatum in.');
      var d = PC.aowDatum(g), m = PC.aowLeeftijdMaanden(g), nu = new Date(), l = PC.leeftijdOp(nu, d);
      var nog = d > nu ? 'Nog ' + PC.leeftijdTekst(l) + ' te gaan.' : 'Je hebt de AOW-leeftijd al bereikt.';
      var samen = val(f, 'hh') === 'samen';
      out(f, '<div class="muted">Jouw AOW-datum</div><div class="big">' + PC.datum(d) + '</div><p>AOW-leeftijd: ' + PC.leeftijdTekst({ jaar: Math.floor(m / 12), maanden: m % 12 }) + '. ' + nog + '</p>' +
        '<p>AOW bruto ca. <b>' + E(samen ? PC.NORMEN.aow.samenwonend : PC.NORMEN.aow.alleenstaand) + '</b> per jaar (' + (samen ? 'samenwonend, per persoon' : 'alleenstaand') + ', incl. vakantiegeld, niveau ' + PC.NORMEN.jaar + ').</p>' +
        (PC.aowDefinitief(g) ? '' : '<p class="notice">Voor jouw geboortejaar is de AOW-leeftijd nog niet definitief. De overheid stelt die steeds 5 jaar vooruit vast op basis van de levensverwachting. Controleer je AOW-datum op svb.nl.</p>'));
    },
    netto: function (f) {
      var bruto = PC.parseEuro(val(f, 'bruto')), aow = val(f, 'aow') === 'ja', samen = val(f, 'hh') === 'samen';
      if (!bruto && !aow) return err(f, 'Vul je bruto pensioen in.');
      var aowB = aow ? (samen ? PC.NORMEN.aow.samenwonend : PC.NORMEN.aow.alleenstaand) : 0;
      var tot = bruto + aowB, D = PC.nettoDetail(tot, { aowGerechtigd: aow, alleenstaand: !samen }), n = D.netto;
      out(f, '<div class="amounts"><span>Bruto pensioen</span><b>' + E(bruto) + '</b>' + (aow ? '<span>AOW (bruto)</span><b>' + E(aowB) + '</b>' : '') +
        '<span>Totaal bruto per jaar</span><b>' + E(tot) + '</b><span>Belasting en premies (schatting)</span><b>− ' + E(D.belasting) + '</b><span>Bijdrage Zorgverzekeringswet (' + PC.pct(PC.NORMEN.zvw.perc, 2) + ')</span><b>− ' + E(D.zvw) + '</b></div>' +
        '<div class="muted" style="margin-top:12px">Netto per jaar (schatting)</div><div class="big">' + E(n) + '</div><p>Dat is ongeveer <b>' + E(n / 12) + '</b> per maand (incl. vakantiegeld).</p>');
    },
    gat: function (f) {
      var nu = PC.parseEuro(val(f, 'inkomen')), pens = PC.parseEuro(val(f, 'pensioen')), samen = val(f, 'hh') === 'samen', doel = parseFloat(val(f, 'doel')) || 0.7;
      if (!nu) return err(f, 'Vul je huidige bruto jaarinkomen in.');
      var aowB = samen ? PC.NORMEN.aow.samenwonend : PC.NORMEN.aow.alleenstaand;
      var nNu = PC.netto(nu, { arbeid: true }), nPens = PC.netto(pens + aowB, { aowGerechtigd: true, alleenstaand: !samen });
      var doelN = doel === 1 ? nNu : PC.netto(nu * doel, { aowGerechtigd: true, alleenstaand: !samen }); // 70% of 80% van je bruto inkomen, omgerekend naar netto vanaf de AOW-leeftijd
      var r = nPens / nNu, gat = Math.max(0, doelN - nPens);
      out(f, '<div class="amounts"><span>Netto inkomen nu</span><b>' + E(nNu) + '</b><span>Netto inkomen vanaf AOW (pensioen + AOW)</span><b>' + E(nPens) + '</b><span>Jouw doel (netto)</span><b>' + E(doelN) + '</b></div>' +
        '<div class="muted" style="margin-top:12px">' + (gat ? 'Indicatief pensioengat per jaar' : 'Geen pensioengat') + '</div><div class="big">' + (gat ? E(gat) : '✓') + '</div>' +
        '<p>Je netto inkomen na pensioen is ongeveer <b>' + Math.round(r * 100) + '%</b> van je huidige netto inkomen.' + (gat ? ' Dat is ' + E(gat / 12) + ' per maand minder dan je doel.' : '') + '</p>' +
        '<p class="muted" style="font-size:.88rem">Vaste lasten (zoals hypotheek of huur) zijn hier niet meegenomen. Wil je die wel meewegen? <a href="../bepaal-je-pensioencijfer/">Doe de complete pensioencheck</a>.</p>');
    },
    eerder: function (f) {
      var pens = PC.parseEuro(val(f, 'pensioen')), jaren = parseInt(val(f, 'jaren'), 10) || 0, samen = val(f, 'hh') === 'samen';
      if (!pens) return err(f, 'Vul het te bereiken pensioen in.');
      var k = Math.pow(1 - PC.NORMEN.vroegpensioenKortingPerJaar, jaren), p2 = pens * k;
      var aowB = samen ? PC.NORMEN.aow.samenwonend : PC.NORMEN.aow.alleenstaand;
      out(f, '<div class="amounts"><span>Pensioen op AOW-leeftijd</span><b>' + E(pens) + '</b><span>Pensioen als je ' + jaren + ' jaar eerder stopt (levenslang)</span><b>' + E(p2) + '</b><span>Verschil per jaar</span><b>− ' + E(pens - p2) + '</b></div>' +
        '<h3 style="margin-top:14px">Netto per jaar (schatting)</h3><div class="amounts"><span>Tot je AOW-leeftijd (alleen pensioen)</span><b>' + E(PC.netto(p2)) + '</b><span>Vanaf AOW-leeftijd (pensioen + AOW)</span><b>' + E(PC.netto(p2 + aowB, { aowGerechtigd: true, alleenstaand: !samen })) + '</b><span>Ter vergelijking: op AOW-leeftijd stoppen</span><b>' + E(PC.netto(pens + aowB, { aowGerechtigd: true, alleenstaand: !samen })) + '</b></div>' +
        '<p class="notice" style="margin-top:14px">We rekenen met een verlaging van ' + PC.pct(PC.NORMEN.vroegpensioenKortingPerJaar, 1) + ' per jaar eerder. De echte verlaging hangt af van je pensioenregeling. Stop je eerder met werken, dan bouw je ook minder pensioen op; dat effect zit niet in deze berekening. Bij eerder stoppen kun je soms kiezen voor een tijdelijk hogere uitkering tot de AOW (overbrugging). Vraag de exacte bedragen op bij je pensioenuitvoerder.</p>');
    },
    jaarruimte: function (f) {
      var N = PC.NORMEN.jaarruimte, ink = PC.parseEuro(val(f, 'inkomen')), fa = PC.parseEuro(val(f, 'factorA')), eerder = val(f, 'stelsel') === 'premie';
      if (!ink) return err(f, 'Vul je inkomen van vorig jaar in.');
      var grondslag = Math.max(0, Math.min(ink, N.maxGrondslag) - N.franchise);
      var jr = Math.max(0, Math.min(N.max, grondslag * N.perc - (eerder ? fa : fa * N.factorA)));
      out(f, '<div class="amounts"><span>Premiegrondslag</span><b>' + E(grondslag) + '</b><span>' + Math.round(N.perc * 100) + '% van de premiegrondslag</span><b>' + E(grondslag * N.perc) + '</b><span>Af: pensioenopbouw via werkgever</span><b>− ' + E(eerder ? fa : fa * N.factorA) + '</b></div>' +
        '<div class="muted" style="margin-top:12px">Jaarruimte (indicatie)</div><div class="big">' + E(jr) + '</div>' +
        '<p>Inleg binnen je jaarruimte in een lijfrente, bankspaar- of beleggingsrekening voor je pensioen is aftrekbaar van je inkomen. Heb je de afgelopen 10 jaar je jaarruimte niet benut? Dan heb je mogelijk ook <b>reserveringsruimte</b>.</p>');
    }
  };
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('form[data-tool]').forEach(function (f) {
      f.addEventListener('submit', function (e) { e.preventDefault(); T[f.getAttribute('data-tool')](f); });
    });
  });
})();
