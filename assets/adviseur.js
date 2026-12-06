/* Rapport op naam van de adviseur. Gegevens blijven alleen in dit tabblad (sessionStorage) en worden niet verstuurd. */
(function () {
  'use strict';
  var K = 'pc-adviseur', f = document.getElementById('adv-form'); if (!f) return;
  function lees() { try { return JSON.parse(sessionStorage.getItem(K) || 'null'); } catch (e) { return null; } }
  function bewaar(d) { try { sessionStorage.setItem(K, JSON.stringify(d)); return true; } catch (e) { return false; } }
  var logo = '', lp = document.getElementById('a-lp'), pt = document.getElementById('a-pt');
  function preview() {
    lp.innerHTML = logo ? '<img src="' + logo + '" alt="Logo" style="max-width:150px;max-height:54px">' : 'Nog geen logo';
    var n = f.naam.value, b = f.bedrijf.value; pt.textContent = n || b ? 'Rapport wordt opgesteld door ' + [n, b].filter(Boolean).join(', ') : '';
  }
  var d = lees();
  if (d) { ['naam', 'functie', 'bedrijf', 'adres', 'plaats', 'tel', 'mail', 'web'].forEach(function (k) { if (f[k]) f[k].value = d[k] || ''; }); logo = d.logo || ''; }
  preview();
  f.addEventListener('input', preview);
  f.logo.addEventListener('change', function () {
    var file = f.logo.files[0]; if (!file) return;
    if (file.size > 2 * 1024 * 1024) { alert('Het logo is groter dan 2 MB.'); f.logo.value = ''; return; }
    var r = new FileReader(); r.onload = function () { logo = r.result; preview(); }; r.readAsDataURL(file);
  });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = document.getElementById('a-err');
    if (!f.naam.value.trim() || !f.bedrijf.value.trim()) { err.classList.remove('hidden'); return; }
    err.classList.add('hidden');
    var data = { logo: logo }; ['naam', 'functie', 'bedrijf', 'adres', 'plaats', 'tel', 'mail', 'web'].forEach(function (k) { data[k] = f[k].value.trim(); });
    if (!bewaar(data)) { alert('Je browser staat tijdelijke opslag niet toe. Het rapport komt daarom op naam van Pensioencijfer.'); }
    location.href = '../bepaal-je-pensioencijfer/';
  });
  document.getElementById('a-wis').addEventListener('click', function () { try { sessionStorage.removeItem(K); } catch (e) {} f.reset(); logo = ''; preview(); });
})();
