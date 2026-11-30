
const JAAR = 2027;

let DATA;
let view = 'stand';

fetch('data.json')
  .then(r => r.json())
  .then(d => {
    DATA = d;
    render();
  })
  .catch(() => {
    document.querySelector('#content').textContent =
      'De gegevens konden niet worden geladen.';
  });

document.querySelectorAll('nav button').forEach(b =>
  b.addEventListener('click', () => {
    view = b.dataset.view;
    document.querySelectorAll('nav button').forEach(x =>
      x.classList.toggle('active', x === b)
    );
    render();
  })
);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function grams(v) {
  if (v === null || v === undefined || v === '' || v === 'NA') {
    return '—';
  }
  let n = Number(v);
  return Number.isFinite(n)
    ? n.toLocaleString('nl-NL') + ' gram'
    : esc(v);
}

function table(headers, rows) {
  return `<div class="table-wrap">
    <table>
      <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

function render() {
  let el = document.querySelector('#content');

  if (view === 'stand') {
    let rows = DATA.stand.map(x =>
      `<tr>
        <td class="rank">${x.plaats}</td>
        <td><b>${esc(x.naam)}</b></td>
        <td class="num">${x.punten ?? '—'}</td>
        <td class="num" style="color:#16803c;font-weight:bold">
          ${esc(x.prijzen ?? '—')}
        </td>
        <td class="num" style="color:#c62828;font-weight:bold">
          ${esc(x.af1 ?? '—')}
        </td>
        <td class="num" style="color:#c62828;font-weight:bold">
          ${esc(x.af2 ?? '—')}
        </td>
        <td class="num">${grams(x.totaalGewicht)}</td>
      </tr>`
    ).join('');

    el.innerHTML = `<div class="panel">
      <h2>Eindstand competitie ${JAAR}</h2>
      <p class="muted">Gerangschikt volgens het tabblad ‘Eindstand’ uit de aangeleverde sheet.</p>
      ${table(
        ['Plaats','Naam','Punten','Prijzen','AF1','AF2','Totaalgewicht'],
        rows
      )}
    </div>`;

  } else if (view === 'wedstrijden') {
    el.innerHTML = DATA.matches.map(m =>
      `<details class="panel">
        <summary>
          <b>${esc(m.titel)}</b>
          <span class="muted"> · ${m.resultaten.length} deelnemers</span>
        </summary>
        <div style="margin-top:12px">
          ${table(
            ['Nr.','Naam','Gewicht','Uitslag'],
            m.resultaten.map(x =>
              `<tr>
                <td>${esc(x.nr)}</td>
                <td>${esc(x.naam)}</td>
                <td class="num">${grams(x.gewicht)}</td>
                <td class="num">${esc(x.uitslag)}</td>
              </tr>`
            ).join('')
          )}
        </div>
      </details>`
    ).join('');

  } else if (view === 'deelnemers') {
    el.innerHTML = `<div class="panel">
      <h2>Zoek een deelnemer</h2>
      <input class="search" id="q" placeholder="Typ een naam…">
      <div id="person"></div>
    </div>`;

    document.querySelector('#q').addEventListener('input', e =>
      person(e.target.value)
    );
    person('');

  } else {
    let rows = DATA.grootsteVis.map(x =>
      `<tr>
        <td class="rank">${esc(x.nr)}</td>
        <td><b>${esc(x.naam)}</b></td>
        <td>${esc(x.datum)}</td>
        <td>${esc(x.water)}</td>
        <td class="num">${esc(x.lengte)}</td>
      </tr>`
    ).join('');

    el.innerHTML = `<div class="panel">
      <h2>Grootste vissen ${JAAR}</h2>
      ${table(['Nr.','Naam','Datum','Viswater','Lengte'], rows)}
    </div>`;
  }
}

function person(q) {
  let box = document.querySelector('#person');
  if (!box) return;

  let names = DATA.deelnemers.filter(n =>
    n.toLowerCase().includes(q.toLowerCase())
  );

  if (!q.trim()) {
    box.innerHTML =
      '<p class="muted">Zoek op naam om de persoonlijke uitslagen te bekijken.</p>';
    return;
  }

  if (!names.length) {
    box.innerHTML = '<p class="empty">Geen deelnemer gevonden.</p>';
    return;
  }

  box.innerHTML = names.map(n => {
    let standing = DATA.stand.find(x => x.naam === n);

    let results = DATA.matches
      .map(m => ({
        titel: m.titel,
        r: m.resultaten.find(x => x.naam === n)
      }))
      .filter(x => x.r);

    let summary = standing
      ? '<p><b>Eindstand:</b> plaats ' + standing.plaats +
        ' · ' + standing.punten + ' punten · ' +
        grams(standing.totaalGewicht) + '</p>'
      : '';

    let resultRows = results.map(x =>
      '<tr><td>' + esc(x.titel) +
      '</td><td class="num">' + grams(x.r.gewicht) +
      '</td><td class="num">' + esc(x.r.uitslag) +
      '</td></tr>'
    ).join('');

    return '<div class="panel"><h2>' + esc(n) + '</h2>' +
      summary +
      table(['Wedstrijd','Gewicht','Uitslag'], resultRows) +
      '</div>';
  }).join('');
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js')
      .then(registration => {
        console.log('HSV-app is geregistreerd:', registration.scope);
      })
      .catch(error => {
        console.error('Registratie mislukt:', error);
      });
  });
}
