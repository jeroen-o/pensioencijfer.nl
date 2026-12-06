# Pensioencijfer.nl

Statische website (GitHub Pages) voor Pensioencijfer, een oplossing van Blinqx Verzekering & Hypotheek.
Geen build-stap, geen externe API's en geen opslag: de pensioencheck rekent volledig in de browser.

Live: https://pensioencijfer.nl/

## Pagina's
- `/` home
- `/bepaal-je-pensioencijfer/` pensioencheck (wizard → cijfer 1–10 → rapport via `window.open` + print)
- `/tools/` AOW-datum, netto pensioen, pensioengat, eerder stoppen, jaarruimte
- `/voor-deelnemers/`, `/voor-adviseurs/`, `/voor-pensioenuitvoerders/` (+ `/use-cases/`)
- `/demo/`, `/in-de-pers/`, `/contact/`, `/voorbeeldrapport/`, `/privacy-en-disclaimer/`

## Rekenkern
`assets/engine.js` → object `NORMEN` (belasting 2026, AOW-bedragen, jaarruimte, vroegpensioenkorting).
Deze waarden zijn **indicatief** en moeten jaarlijks gecontroleerd worden.

Demo-login: contractnummer `Z01`, toegangscode `DEMO`. Voorbeeldresultaat: `/bepaal-je-pensioencijfer/?voorbeeld`.

## Foto's KPS Hackathon
Plaats `assets/img/kps-1.jpg`, `kps-2.jpg`, `kps-3.jpg`; ze verschijnen dan automatisch op `/in-de-pers/`.
