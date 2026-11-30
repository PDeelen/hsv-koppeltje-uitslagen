
const JAAR = 2027;

const SHEET_BASE =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vTh_ocOjdji2dyCCt-i4vZF_INW7xmOToV0HYWTakECOoZwUgCjk8Q3nj3Ey5EposGU7fRONOa2BxHo/pub?gid=';

const CSV_URL = SHEET_BASE + '336202527&single=true&output=csv';

// De 10 wedstrijdtabbladen
const MATCH_CSV_URLS = [
  SHEET_BASE + '336807191&single=true&output=csv',
  SHEET_BASE + '1966453198&single=true&output=csv',
  SHEET_BASE + '2022735774&single=true&output=csv',
  SHEET_BASE + '108931008&single=true&output=csv',
  SHEET_BASE + '669666354&single=true&output=csv',
  SHEET_BASE + '728128729&single=true&output=csv',
  SHEET_BASE + '1936660891&single=true&output=csv',
  SHEET_BASE + '501087412&single=true&output=csv',
  SHEET_BASE + '1907916483&single=true&output=csv',
  SHEET_BASE + '697918582&single=true&output=csv'
];

let DATA;
let view = 'stand';

fetch('data.json')
  .then(r => {
    if (!r.ok) throw new Error('data.json niet gevonden');
    return r.json();
  })
  .then(async d => {
    DATA = d;

    try {
      await laadEindstand();
      console.log('Eindstand geladen vanuit Google Sheets.');
    } catch (error) {
      console.error('Eindstand niet geladen:', error);
      console.log('De bestaande eindstand uit data.json wordt gebruikt.');
    }

    try {
      await laadWedstrijden();
      console.log('Wedstrijden geladen vanuit Google Sheets.');
    } catch (error) {
      console.error('Wedstrijden niet geladen:', error);
    }

    render();
  })
  .catch(() => {
    document.querySelector('#content').textContent =
      'De gegevens konden niet worden geladen.';
  });

// ----------------------------------------
// EINDSTAND LADEN
// ----------------------------------------

async function laadEindstand() {
  const response = await fetch(CSV_URL, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error('Google Sheets kon niet worden geladen');
  }

  const regels = parseCSV(await response.text());

  const headerIndex = regels.findIndex(r =>
    r.some(c => schoon(c) === 'plaats') &&
    r.some(c => schoon(c) === 'naam')
  );

  if (headerIndex === -1) {
    throw new Error('Kolomkoppen niet gevonden');
  }

  const headers = regels[headerIndex].map(schoon);
  const kolom = naam => headers.indexOf(naam);

  const plaatsCol = kolom('plaats');
  const naamCol = kolom('naam');
  const prijzenCol = kolom('prijzen');
  const gewichtCol = kolom('totaal gew.');
  const af1Col = kolom('af 1');
  const af2Col = kolom('af 2');
  const puntenCol = kolom('punten');

  if ([plaatsCol, naamCol, prijzenCol, gewichtCol,
       af1Col, af2Col, puntenCol].some(i => i === -1)) {
    throw new Error('Een of meer benodigde kolommen ontbreken');
  }

  const nieuweStand = regels.slice(headerIndex + 1)
    .filter(r => r[naamCol]?.trim())
    .map(r => ({
      plaats: r[plaatsCol],
      naam: r[naamCol].trim(),
      punten: getal(r[puntenCol]),
      prijzen: r[prijzenCol]?.trim() || '—',
      af1: getal(r[af1Col]),
      af2: getal(r[af2Col]),
      totaalGewicht: gewicht(r[gewichtCol])
    }));

  if (!nieuweStand.length) {
    throw new Error('Geen deelnemers gevonden in Google Sheets');
  }

  DATA.stand = nieuweStand;
}

// ----------------------------------------
// WEDSTRIJDEN LADEN
// ----------------------------------------

async function laadWedstrijden() {
  const wedstrijden = await Promise.all(
    MATCH_CSV_URLS.map(async (url, index) => {
      try {
        return await laadWedstrijd(url, index);
      } catch (error) {
        console.error(
          'Wedstrijd ' + (index + 1) + ' niet geladen:',
          error
        );

        // Gebruik de bestaande gegevens als reserve
        return DATA.matches[index] || {
          titel: 'Wedstrijd ' + (index + 1),
          resultaten: []
        };
      }
    })
  );

  DATA.matches = wedstrijden;
}

async function laadWedstrijd(url, index) {
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error('Google Sheets niet bereikbaar');
  }

  const regels = parseCSV(await response.text());

  const headerIndex = regels.findIndex(r =>
    r.some(c => schoon(c) === 'nr') &&
    r.some(c => schoon(c) === 'naam')
  );

  if (headerIndex === -1) {
    throw new Error('Kolomkoppen niet gevonden');
  }

  const headers = regels[headerIndex].map(schoon);
  const kolom = naam => headers.indexOf(naam);

  const nrCol = kolom('nr');
  const naamCol = kolom('naam');
  const gewichtCol = kolom('gewicht');
  const uitslagCol = kolom('uitslag');

  if ([nrCol, naamCol, gewichtCol, uitslagCol].some(i => i === -1)) {
    throw new Error('Een of meer wedstrijdkolommen ontbreken');
  }

  const resultaten = regels.slice(headerIndex + 1)
    .filter(r => r[naamCol]?.trim())
    .map(r => ({
      nr: r[nrCol],
      naam: r[naamCol].trim(),
      gewicht: gewicht(r[gewichtCol]),
      uitslag: r[uitslagCol]?.trim() || '—'
    }));

  if (!resultaten.length) {
    throw new Error('Geen deelnemers gevonden');
  }

  // De eerste regel bevat de titel van de wedstrijd
  const titelRegel = regels.slice(0, headerIndex)
    .find(r => r.some(c => c.trim() !== ''));

  const titel = titelRegel
    ? titelRegel.find(c => c.trim() !== '').trim()
    : 'Wedstrijd ' + (index + 1);

  return {
    titel: titel.replace(/^['"]+/, ''),
    resultaten
  };
}

// ----------------------------------------
// CSV VERWERKEN
// ----------------------------------------

function schoon(v) {
  return String(v ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase();
}

function parseCSV(csv) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;

  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];

    if (c === '"' && quoted && csv[i + 1] === '"') {
      value += '"';
      i++;
    } else if (c === '"') {
      quoted = !quoted;
    } else if (c === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && csv[i + 1] === '\n') i++;
      row.push(value);

      if (row.some(v => v.trim() !== '')) {
        rows.push(row);
      }

      row = [];
      value = '';
    } else {
      value += c;
    }
  }

  row.push(value);

  if (row.some(v => v.trim() !== '')) {
    rows.push(row);
  }

  return rows;
}

function getal(v) {
  const n = Number(String(v ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function gewicht(v) {
  const n = String(v ?? '').replace(/[^\d-]/g, '');
  return n ? Number(n) : 0;
}

// ----------------------------------------
// NAVIGATIE
// ----------------------------------------

document.querySelectorAll('nav button').forEach(b =>
  b.addEventListener('click', () => {
    view = b.dataset.view;

    document.querySelectorAll('nav button').forEach(x =>
      x.classList.toggle('active', x === b)
    );

    render();
  })
);

// ----------------------------------------
// HULPFUNCTIES
// ----------------------------------------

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

// ----------------------------------------
// SCHERMEN WEERGEVEN
// ----------------------------------------

function render() {
  let el = document.querySelector('#content');

  if (view === 'stand') {
    let rows = DATA.stand.map(x =>
      `<tr>
        <td class="rank">${esc(x.plaats)}</td>
        <td><b>${esc(x.naam)}</b></td>
        <td class="num">${esc(x.punten)}</td>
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
      <p class="muted">Actuele stand uit Google Sheets.</p>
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

// ----------------------------------------
// PERSOONLIJKE UITSLAGEN
// ----------------------------------------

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

// ----------------------------------------
// SERVICE WORKER
// ----------------------------------------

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
