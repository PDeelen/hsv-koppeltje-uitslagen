
const JAAR = 2027;

const BASIS_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTh_ocOjdji2dyCCt-i4vZF_INW7xmOToV0HYWTakECOoZwUgCjk8Q3nj3Ey5EposGU7fRONOa2BxHo/pub?gid=';
const TABBLADEN_URL = 'https://script.google.com/macros/s/AKfycbx7AGPcaSvd3Pc5vPwTyMOloZ_nCAm5nG3h9MomgcC4VNoDBGq_P2JhMgpAx2lR6idutg/exec';
const EINDSTAND_ID = '336202527';
const GROOTSTE_VIS_ID = '1907916483';
// Na-competitie
const NA_BASIS_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQdUVlSqBlW7sTMUJa5Z78pPG9o-DnwJS-7zBXpiU7pOJSbWIfHES7bbs-iL_GSt560M-jXc1rZvcOe/pub?gid=';


const NA_TABBLADEN_URL = 'https://script.google.com/macros/s/AKfycbwEhmEJVThg25pr2lPCD0v8Vx4foRR-6dWrweFcbH5hRNzeWKadCQOB3rLxAs5XlEYCfA/exec';


const NA_EINDSTAND_ID = '336202527';

const NA_WEDSTRIJD_IDS = [
  '2095814548',
  '336807191',
  '1665807037',
  '1966453198',
  '2022735774'
];
// Zondagwedstrijden
const ZONDAG_BASIS_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ3SEPT_ejEiowZAeFyHYar7g_pbyDZ-gug-048ZwtdJ8xS3XT4_j3vrjvL52uq86SYEwb-cHKjNkF1/pub?gid=';

const ZONDAG_TABBLADEN_URL = 'https://script.google.com/macros/s/AKfycbzwD3no3B97CDJDyM-U-k5Togk26-uJ4O4DqGA2ny40VkUNKbNaO-6i6A7vfSd8x2uasg/exec';

const ZONDAG_WEDSTRIJDEN = [
  '232265178',  // Leo Pennings
  '175515133',  // Cor de Bruijn
  '1211923427', // Driek van den Hurk
  '242924955',  // Jan van den Hurk
  '550303958',  // Koningsvissen
  '1018933745', // Marathon
  '2113081104'  // Koppelwedstrijd
];
const WEDSTRIJD_IDS = [
  '2095814548',
  '336807191',
  '1966453198',
  '2022735774',
  '108931008',
  '669666354',
  '728128729',
  '1936660891',
  '1665807037',
  '501087412'
];

const csvUrl = id =>
  `${BASIS_URL}${id}&single=true&output=csv`;

let DATA;
const opgeslagenView = sessionStorage.getItem('hsv-view');

let view = [
  'home',
  'stand',
  'wedstrijden',
  'zondag',
  'nacompetitie',
  'deelnemers',
  'vissen'
].includes(opgeslagenView) ? opgeslagenView : 'home';

fetch('data.json', { cache: 'no-store' })
  .then(r => {
    if (!r.ok) throw new Error('data.json niet gevonden');
    return r.json();
  })
.then(async d => {
    DATA = d;

    // Eerst direct de opgeslagen gegevens tonen
    render();

    requestAnimationFrame(() => {
      herstelNavigatie();
    });

    // Daarna actuele gegevens ophalen
    await Promise.all([
      laadEindstand(),
      laadWedstrijden(),
      laadGrootsteVis(),
      laadZondagWedstrijden(),
      laadNaCompetitie(),
      laadNaEindstand()
    ]);

try {
  await laadTabbladNamen();
  console.log('Tabbladnamen geladen.');
} catch (error) {
  console.error(error);
}

// Actuele gegevens tonen zonder het zoekveld te vernieuwen
const zoekveld = document.querySelector('#q');

if (view === 'deelnemers' && zoekveld) {
  person(zoekveld.value);
} else {
  render();
}

requestAnimationFrame(() => {
  herstelNavigatie();
});
  toonWedstrijdMeldingen();
  })
  .catch(error => {
    console.error('Gegevens konden niet worden geladen:', error);
    document.querySelector('#content').textContent =
      'De gegevens konden niet worden geladen.';
  });

async function haalCSV(id) {
  const response = await fetch(csvUrl(id), {
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`Google Sheets tabblad ${id} kon niet worden geladen`);
  }

  return parseCSV(await response.text());
}

async function laadEindstand() {
  try {
    const regels = await haalCSV(EINDSTAND_ID);

    const headerIndex = regels.findIndex(r =>
      r.some(c => c.trim().toLowerCase() === 'plaats') &&
      r.some(c => c.trim().toLowerCase() === 'naam')
    );

    if (headerIndex === -1) {
      throw new Error('Kolomkoppen van de eindstand niet gevonden');
    }

    const headers = regels[headerIndex].map(h =>
      h.trim().toLowerCase()
    );

    const plaatsCol = headers.indexOf('plaats');
    const naamCol = headers.indexOf('naam');
    const prijzenCol = headers.indexOf('prijzen');
    const gewichtCol = headers.indexOf('totaal gew.');
    const af1Col = headers.indexOf('af 1');
    const af2Col = headers.indexOf('af 2');
    const puntenCol = headers.indexOf('punten');

    if ([plaatsCol, naamCol, prijzenCol, gewichtCol,
         af1Col, af2Col, puntenCol].some(i => i === -1)) {
      throw new Error('Een of meer kolommen van de eindstand ontbreken');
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
      throw new Error('Geen deelnemers gevonden in de eindstand');
    }

    DATA.stand = nieuweStand;
    console.log('Eindstand geladen.');

  } catch (error) {
    console.error('Eindstand niet geladen:', error);
    console.log('De bestaande eindstand uit data.json wordt gebruikt.');
  }
}

async function laadWedstrijden() {
  const resultaten = await Promise.allSettled(
    WEDSTRIJD_IDS.map((id, index) =>
      laadWedstrijd(id, index)
    )
  );

  resultaten.forEach((resultaat, index) => {
    if (resultaat.status === 'rejected') {
      console.error(
        `Wedstrijd ${index + 1} kon niet worden geladen:`,
        resultaat.reason
      );
    }
  });

  console.log('Wedstrijden verwerkt.');
}

// Eindstand Na-competitie
async function laadNaEindstand() {
  try {
    const url = `${NA_BASIS_URL}${NA_EINDSTAND_ID}&single=true&output=csv`;
    const response = await fetch(url, { cache: 'no-store' });

    if (!response.ok) {
      throw new Error('Na-eindstand kon niet worden geladen');
    }

    const regels = parseCSV(await response.text());

    const headerIndex = regels.findIndex(r => {
      const h = r.map(c => c.trim().toLowerCase());
      return h.includes('plaats') &&
        h.includes('naam') &&
        h.includes('punten') &&
        h.includes('totaal gew.');
    });

    if (headerIndex === -1) {
      throw new Error('Kolomkoppen Na-eindstand niet gevonden');
    }

    const headers = regels[headerIndex].map(h =>
      h.trim().toLowerCase()
    );

    const kolom = naam => headers.indexOf(naam);

    const plaatsCol = kolom('plaats');
    const naamCol = kolom('naam');
    const totaalCol = kolom('totaal');
    const prijzenCol = kolom('prijzen');
    const gewichtCol = kolom('totaal gew.');
    const af1Col = kolom('af 1');
    const puntenCol = kolom('punten');

    DATA.naStand = regels.slice(headerIndex + 1)
      .filter(r => r[naamCol]?.trim())
      .map(r => ({
        plaats: r[plaatsCol],
        naam: r[naamCol].trim(),
        rondes: ['1','2','3','4','5'].map(n =>
          r[kolom(n)] || '—'
        ),
        totaal: r[totaalCol] || '—',
        prijzen: r[prijzenCol] || '—',
        gewicht: gewicht(r[gewichtCol]),
        af1: r[af1Col] || '—',
        punten: r[puntenCol] || '—'
      }));

    console.log('Na-eindstand geladen.');

  } catch (error) {
    console.error('Na-eindstand niet geladen:', error);
  }
}
// Na-competitie
async function laadNaCompetitie() {
  DATA.naMatches = [];

  const resultaten = await Promise.allSettled(
    NA_WEDSTRIJD_IDS.map((id, index) =>
      laadNaWedstrijd(id, index)
    )
  );

  resultaten.forEach((resultaat, index) => {
    if (resultaat.status === 'rejected') {
      console.error(
        `Na-competitiewedstrijd ${index + 1} niet geladen:`,
        resultaat.reason
      );
    } else {
      DATA.naMatches[index] = resultaat.value;
    }
  });

  try {
    await laadNaTabbladNamen();
    console.log('Na-competitie tabbladnamen geladen.');
  } catch (error) {
    console.error('Na-competitie tabbladnamen niet geladen:', error);
  }
}

async function laadNaWedstrijd(id, index) {
  const url = `${NA_BASIS_URL}${id}&single=true&output=csv`;
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Na-competitietabblad ${id} kon niet worden geladen`);
  }

  const regels = parseCSV(await response.text());

  const headerIndex = regels.findIndex(r => {
    const h = r.map(c => c.trim().toLowerCase());
    return h.includes('nr') &&
      h.includes('naam') &&
      h.includes('gewicht') &&
      h.includes('uitslag');
  });

  if (headerIndex === -1) {
    throw new Error('Kolomkoppen van de wedstrijd niet gevonden');
  }

  const headers = regels[headerIndex].map(h =>
    h.trim().toLowerCase()
  );

  const nrCol = headers.findIndex(h => h === 'nr' || h === 'nr.');
  const naamCol = headers.indexOf('naam');
  const gewichtCol = headers.indexOf('gewicht');
  const uitslagCol = headers.indexOf('uitslag');

  const titel = regels
    .slice(0, headerIndex)
    .flat()
    .find(v => v.trim())?.trim() || `Na-competitie ${index + 1}`;

const wedstrijdResultaten = regels
  .slice(headerIndex + 1)
  .filter(r => r[naamCol]?.trim())
  .map(r => {
    const bronGewicht = String(r[gewichtCol] ?? '').trim();

    return {
      nr: r[nrCol] || '',
      naam: r[naamCol].trim(),
      aanwezig: bronGewicht !== '' && !/^(n|na)$/i.test(bronGewicht),
      nietDeelgenomen: /^(n|na)$/i.test(bronGewicht),
      gewichtBron: bronGewicht,
      gewicht: gewicht(r[gewichtCol]),
      uitslag: r[uitslagCol]?.trim() || '—'
    };
  });

  return {
    titel,
    resultaten: wedstrijdResultaten
  };
}



function laadNaTabbladNamen() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');

    window.hsvOntvangNaTabbladen = tabs => {
      const namen = new Map(
        tabs.map(tab => [String(tab.gid), tab.name])
      );

      let aangepast = 0;

      DATA.naMatches.forEach((wedstrijd, index) => {
        if (!wedstrijd) return;

        const id = String(NA_WEDSTRIJD_IDS[index]);
        const naam = namen.get(id);

        if (naam) {
          wedstrijd.titel = naam.trim();

          const match = wedstrijd.titel.match(
            /^(\d+)\s+(.+?)\s+(\d{1,2}-\d{1,2}-\d{4})$/
          );

          if (match) {
            wedstrijd.datum = match[3];
            wedstrijd.datumISO = match[3].split('-').reverse().join('-');
          }

          aangepast++;
        }
      });

      console.log(
        'Na-competitie: bijgewerkte namen:',
        aangepast
      );

      delete window.hsvOntvangNaTabbladen;
      script.remove();
      resolve();
    };

    script.onerror = () => {
      delete window.hsvOntvangNaTabbladen;
      script.remove();
      reject(new Error('Na-tabbladnamen niet opgehaald'));
    };

script.src = NA_TABBLADEN_URL +
      '?callback=hsvOntvangNaTabbladen&t=' + Date.now();

console.log('Na-competitie JSONP URL:', script.src);

    document.head.appendChild(script);
  });
}


const ZONDAG_TITELS = [
  'Leo Pennings',
  'Cor de Bruijn',
  'Driek van den Hurk',
  'Jan van den Hurk',
  'Koningsvissen',
  'Marathon',
  'Koppelwedstrijd'
];


async function laadZondagWedstrijden() {
  DATA.zondag = [];

  const resultaten = await Promise.allSettled(
    ZONDAG_WEDSTRIJDEN.map((id, index) =>
      laadZondagWedstrijd(id, index)
    )
  );

  resultaten.forEach((resultaat, index) => {
    if (resultaat.status === 'rejected') {
      console.error(
        `Zondagwedstrijd ${ZONDAG_TITELS[index]} niet geladen:`,
        resultaat.reason
      );
    } else {
      DATA.zondag[index] = resultaat.value;
    }
  });

  console.log('Zondagwedstrijden verwerkt.');

  await laadZondagTabbladNamen();
}


function laadZondagTabbladNamen() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');

    window.hsvOntvangZondagTabbladen = tabs => {
      const namen = new Map(
        tabs.map(tab => [String(tab.gid), tab.name])
      );

      let aangepast = 0;

      DATA.zondag.forEach((wedstrijd, index) => {
        if (!wedstrijd) return;

        const id = String(ZONDAG_WEDSTRIJDEN[index]);
        const naam = namen.get(id);

        if (naam) {
          const titel = naam.trim();

          const match = titel.match(
            /^(\d+)\s+(.+?)\s+(\d{1,2}-\d{1,2}-\d{4})$/
          );

          if (match) {
            wedstrijd.titel = match[2].trim();
            wedstrijd.datum = match[3];
            wedstrijd.datumISO = match[3].split('-').reverse().join('-');
          }

          aangepast++;
        }
      });

      console.log(
        'Zondagwedstrijden: bijgewerkte datums:',
        aangepast
      );

      delete window.hsvOntvangZondagTabbladen;
      script.remove();
      resolve();
    };

    script.onerror = () => {
      delete window.hsvOntvangZondagTabbladen;
      script.remove();
      reject(new Error('Zondag-tabbladnamen niet opgehaald'));
    };

    script.src = ZONDAG_TABBLADEN_URL +
      '?callback=hsvOntvangZondagTabbladen&t=' + Date.now();

    document.head.appendChild(script);
  });
}

function laadZondagTabbladNamen() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');

    window.hsvOntvangZondagTabbladen = tabs => {
      const namen = new Map(
        tabs.map(tab => [String(tab.gid), tab.name])
      );

      let aangepast = 0;

      DATA.zondag.forEach((wedstrijd, index) => {
        if (!wedstrijd) return;

        const id = String(ZONDAG_WEDSTRIJDEN[index]);
        const naam = namen.get(id);

        if (naam) {
          const titel = naam.trim();

          const match = titel.match(
            /^(\d+)\s+(.+?)\s+(\d{1,2}-\d{1,2}-\d{4})$/
          );

          if (match) {
            wedstrijd.titel = match[2].trim();
            wedstrijd.datum = match[3];
            wedstrijd.datumISO = match[3].split('-').reverse().join('-');
          }

          aangepast++;
        }
      });

      console.log(
        'Zondagwedstrijden: bijgewerkte datums:',
        aangepast
      );

      delete window.hsvOntvangZondagTabbladen;
      script.remove();
      resolve();
    };

    script.onerror = () => {
      delete window.hsvOntvangZondagTabbladen;
      script.remove();
      reject(new Error('Zondag-tabbladnamen niet opgehaald'));
    };

    script.src = ZONDAG_TABBLADEN_URL +
      '?callback=hsvOntvangZondagTabbladen&t=' + Date.now();

    document.head.appendChild(script);
  });
}



async function laadZondagWedstrijd(id, index) {
  const url = `${ZONDAG_BASIS_URL}${id}&single=true&output=csv`;

  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Tabblad ${id} kon niet worden geladen`);
  }

  const regels = parseCSV(await response.text());

  const headerIndex = regels.findIndex(r => {
    const h = r.map(c => c.trim().toLowerCase());
    return h.includes('naam') &&
      h.includes('gewicht') &&
      h.includes('plaats');
  });

  if (headerIndex === -1) {
    throw new Error('Kolomkoppen niet gevonden');
  }

  const headers = regels[headerIndex].map(h =>
    h.trim().toLowerCase()
  );

  const aantalCol = headers.findIndex(h =>
    h === 'a' || h === 'aantal'
  );
  const naamCol = headers.indexOf('naam');
  const nrCol = headers.findIndex(h =>
    h === 'nr' || h === 'nr.'
  );
  const gewichtCol = headers.indexOf('gewicht');
  const totaalCol = headers.indexOf('totaal');
  const plaatsCol = headers.indexOf('plaats');

  const gegevens = regels.slice(headerIndex + 1);

  if (index === 6) {
    const koppels = [];

    for (let i = 0; i < gegevens.length; i++) {
      const r = gegevens[i];

      if (!r[aantalCol]?.trim() || !r[naamCol]?.trim()) {
        continue;
      }

      const tweede = gegevens[i + 1];
      const heeftTweedeVisser =
        tweede &&
        !tweede[aantalCol]?.trim() &&
        tweede[naamCol]?.trim();

      koppels.push({
        aantal: r[aantalCol],
        naam1: r[naamCol].trim(),
        naam2: heeftTweedeVisser ? tweede[naamCol].trim() : '',
        nr1: r[nrCol] || '',
        nr2: heeftTweedeVisser ? tweede[nrCol] || '' : '',
        gewicht1: gewicht(r[gewichtCol]),
        gewicht2: heeftTweedeVisser
          ? gewicht(tweede[gewichtCol])
          : 0,
        totaal: gewicht(r[totaalCol]),
        plaats: r[plaatsCol] || ''
      });

      if (heeftTweedeVisser) i++;
    }

    return {
      titel: ZONDAG_TITELS[index],
      koppels
    };
  }

  const resultaten = gegevens
    .filter(r => r[naamCol]?.trim())
    .map(r => ({
      aantal: r[aantalCol] || '',
      naam: r[naamCol].trim(),
      nr: r[nrCol] || '',
      gewicht: gewicht(r[gewichtCol]),
      plaats: r[plaatsCol] || ''
    }));

  return {
    titel: ZONDAG_TITELS[index],
    resultaten
  };
}

async function laadWedstrijd(id, index) {
  const regels = await haalCSV(id);

  const headerIndex = regels.findIndex(r => {
    const h = r.map(c => c.trim().toLowerCase());
    return h.includes('nr') &&
      h.includes('naam') &&
      h.includes('gewicht') &&
      h.includes('uitslag');
  });

  if (headerIndex === -1) {
    throw new Error('Kolomkoppen niet gevonden');
  }

  const headers = regels[headerIndex].map(h =>
    h.trim().toLowerCase()
  );

  const nrCol = headers.indexOf('nr');
  const naamCol = headers.indexOf('naam');
  const lotingCol = headers.indexOf('loting');
  const gewichtCol = headers.indexOf('gewicht');
  const uitslagCol = headers.indexOf('uitslag');

  const titel = regels
    .slice(0, headerIndex)
    .flat()
    .find(v => v.trim())?.trim() || `Wedstrijd ${index + 1}`;

const wedstrijdResultaten = regels
  .slice(headerIndex + 1)
  .filter(r => r[naamCol]?.trim())
  .map(r => ({
    nr: r[nrCol],
    naam: r[naamCol].trim(),
    loting: r[lotingCol] || '',
    aanwezig: !/^(|n|na)$/i.test(String(r[gewichtCol] ?? '').trim()),
    gewicht: gewicht(r[gewichtCol]),
    uitslag: r[uitslagCol]?.trim() || '—'
  }));

  if (!DATA.matches) DATA.matches = [];

  DATA.matches[index] = {
    titel,
    resultaten: wedstrijdResultaten
  };
}


function laadTabbladNamen() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');

    window.hsvOntvangTabbladen = tabs => {
      const namen = new Map(
        tabs.map(tab => [String(tab.gid), tab.name])
      );

      DATA.matches.forEach((wedstrijd, index) => {
        const naam = namen.get(WEDSTRIJD_IDS[index]);

        if (naam) {
          wedstrijd.titel = naam.trim();

          const match = wedstrijd.titel.match(
            /^(\d+)\s+(.+?)\s+(\d{1,2}-\d{1,2}-\d{4})$/
          );

          if (match) {
            wedstrijd.datum = match[3];
            wedstrijd.datumISO = match[3].split('-').reverse().join('-');
          }
        }
      });

      delete window.hsvOntvangTabbladen;
      script.remove();
      resolve();
    };

    script.onerror = () => {
      delete window.hsvOntvangTabbladen;
      script.remove();
      reject(new Error('Tabbladnamen konden niet worden opgehaald'));
    };

    script.src = TABBLADEN_URL +
      '?callback=hsvOntvangTabbladen&t=' + Date.now();

    document.head.appendChild(script);
  });
}


async function laadGrootsteVis() {
  try {
    const regels = await haalCSV(GROOTSTE_VIS_ID);

    const headerIndex = regels.findIndex(r => {
      const h = r.map(c => c.trim().toLowerCase());
      return h.includes('naam') &&
        h.includes('datum') &&
        h.includes('viswater') &&
        h.includes('lengte');
    });

    if (headerIndex === -1) {
      throw new Error('Kolomkoppen van Grootste vis niet gevonden');
    }

    const headers = regels[headerIndex].map(h =>
      h.trim().toLowerCase()
    );

    const nrCol = headers.findIndex(h => h === 'nr' || h === 'nr.');
    const naamCol = headers.indexOf('naam');
    const datumCol = headers.indexOf('datum');
    const waterCol = headers.indexOf('viswater');
    const lengteCol = headers.indexOf('lengte');

    DATA.grootsteVis = regels.slice(headerIndex + 1)
      .filter(r => r[naamCol]?.trim())
      .map(r => ({
        nr: r[nrCol],
        naam: r[naamCol].trim(),
        datum: r[datumCol]?.trim() || '',
        water: r[waterCol]?.trim() || '',
        lengte: r[lengteCol]?.trim() || ''
      }));

    console.log('Grootste vis geladen.');

  } catch (error) {
    console.error('Grootste vis niet geladen:', error);
    console.log('De bestaande gegevens uit data.json worden gebruikt.');
  }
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
      if (row.some(v => v.trim() !== '')) rows.push(row);
      row = [];
      value = '';
    } else {
      value += c;
    }
  }

  row.push(value);
  if (row.some(v => v.trim() !== '')) rows.push(row);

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

document.querySelectorAll('#tabs button').forEach(b =>
  b.addEventListener('click', () => {
    view = b.dataset.view;

render();

requestAnimationFrame(() => {
  herstelNavigatie();
});
  })
);
function herstelNavigatie() {
  const tabs = document.querySelector('#tabs');

  if (!tabs) return;

  tabs.querySelectorAll('button').forEach(b => {
    b.classList.toggle('active', b.dataset.view === view);
  });

  const actieveKnop = tabs.querySelector(
    `button[data-view="${view}"]`
  );

  if (actieveKnop) {
    actieveKnop.scrollIntoView({
      behavior: 'instant',
      block: 'nearest',
      inline: 'center'
    });
  }
}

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
  const naamKolom = headers.findIndex(h =>
    ['naam', 'koppel'].includes(String(h).toLowerCase())
  );

  const centeredRows = rows.replace(
    /<tr\b[^>]*>[\s\S]*?<\/tr>/gi,
    rij => {
      let celIndex = 0;

      return rij.replace(/<td\b([^>]*)>/gi, (match, attrs) => {
        const isNaam = celIndex === naamKolom;
        celIndex++;

        const uitlijning = isNaam ? 'left' : 'center';
        const styleMatch = attrs.match(/\sstyle=(["'])(.*?)\1/i);

        if (styleMatch) {
          attrs = attrs.replace(
            styleMatch[0],
            ` style="${styleMatch[2]}; text-align: ${uitlijning} !important;"`
          );
        } else {
          attrs += ` style="text-align: ${uitlijning} !important;"`;
        }

        return `<td${attrs}>`;
      });
    }
  );

  return `<div class="table-wrap">
    <table>
      <thead>
        <tr>${headers.map(h =>
          `<th style="text-align:center !important;">${h}</th>`
        ).join('')}</tr>
      </thead>
      <tbody>${centeredRows}</tbody>
    </table>
  </div>`;
}


function render() {
  sessionStorage.setItem('hsv-view', view);
  if (view !== 'home' && history.state?.hsvView !== true) {
  history.pushState({ hsvView: true }, '', location.href);
}

  const el = document.querySelector('#content');
  
  document.body.classList.toggle('home-view', view === 'home');

  if (view === 'home') {

    el.innerHTML = `
      <section class="home-dashboard">

        <h2 class="section-title">Bekijk de uitslagen</h2>

        <div class="dashboard-grid">
          <button class="dashboard-tile" data-view="stand">
            <span class="tile-icon">
  <svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4" /></svg>
</span>
            <strong>Eindstand Competitie</strong>
            <small>Bekijk het klassement</small>
          </button>

          <button class="dashboard-tile" data-view="wedstrijden">
            <span class="tile-icon">
  <svg viewBox="0 0 24 24"><path d="M3 21 21 3M7 17l-3 3m8-11 3 3m-7-7 3 3M14 4l6 6M3 21h4" /></svg>
</span>
            <strong>Uitslagen Competitie</strong>
            <small>Alle competitie-uitslagen</small>
          </button>

          <button class="dashboard-tile" data-view="zondag">
            <span class="tile-icon">
  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
</span>
            <strong>Zondagwedstrijden</strong>
            <small>Bekijk alle uitslagen</small>
          </button>

          <button class="dashboard-tile" data-view="nacompetitie">
            <span class="tile-icon">
  <svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Zm4 9v7m-4 0h8M8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4"/></svg>
</span>
            <strong>Na-competitie</strong>
            <small>Uitslagen en eindstand</small>
          </button>

          <button class="dashboard-tile" data-view="deelnemers">
            <span class="tile-icon">
  <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5v1"/></svg>
</span>
            <strong>Deelnemers</strong>
            <small>Zoek een visser</small>
          </button>

          <button class="dashboard-tile" data-view="vissen">
            <span class="tile-icon">
  <svg viewBox="0 0 24 24"><path d="M3 12s4-6 11-6c3 0 5 2 7 6-2 4-4 6-7 6-7 0-11-6-11-6Z"/><path d="M3 12 1 8v8l2-4Zm11-2h.01"/></svg>
</span>
            <strong>Grootste vis</strong>
            <small>Bekijk de vangsten</small>
          </button>
        </div>

        <div id="recent-results"></div>

      </section>
    `;
toonRecenteWedstrijden();
// Navigatie van de zes starttegels
el.querySelectorAll('.dashboard-tile').forEach(button => {
  button.addEventListener('click', () => {
    view = button.dataset.view;
    render();
    herstelNavigatie();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

  } else if (view === 'stand') {
    const rows = DATA.stand.map(x =>
      `<tr>
        <td class="rank">${esc(x.plaats)}</td>
        <td style="white-space:nowrap">
  <button class="stand-naam-link" data-name="${esc(x.naam)}"><button class="stand-naam-link" data-name="${esc(x.naam)}">
    ${esc(x.naam)}
  </button>
</td>
        <td class="num">${esc(x.punten)}</td>
        <td style="text-align:center;color:#16803c;font-weight:bold">
          ${esc(x.prijzen ?? '—')}
        </td>
        <td style="text-align:center;color:#c62828;font-weight:bold">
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
      <p class="muted">Actuele stand.</p>
      ${table(
        ['Plaats','Naam','Punten','Prijzen','AF1','AF2','Totaalgewicht'],
        rows
      )}
    </div>`;
        el.querySelectorAll('.stand-naam-link').forEach(button => {
      button.addEventListener('click', () => {
        window.hsvGekozenDeelnemer = button.dataset.name;

        history.pushState(
          { hsvView: true, hsvPage: 'persoon' },
          '',
          location.href
        );

        view = 'persoon';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

  } else if (view === 'wedstrijden') {
    el.innerHTML = (DATA.matches || []).map(m =>
      `<details class="panel">
        <summary>
          <b>${esc(m.titel)}</b>
          <span class="muted"> · ${m.resultaten.filter(x => x.aanwezig !== false).length} deelnemers</span>
        </summary>
        <div style="margin-top:12px">
          ${table(
            ['Nr.','Naam','Gewicht','Uitslag'],
            m.resultaten.map(x =>
              `<tr>
                <td>${esc(x.nr)}</td>
                <td>${esc(x.naam)}</td>
                <td class="num">${x.aanwezig ? grams(x.gewicht) : 'Na'}</td>
                <td class="num">${esc(x.uitslag)}</td>
              </tr>`
            ).join('')
          )}
        </div>
      </details>`
    ).join('');

  } else if (view === 'zondag') {
    el.innerHTML = (DATA.zondag || []).filter(Boolean).map(m => {
      let rows;

if (m.koppels) {
  rows = m.koppels.map(x =>
    `<tr>
      <td>${esc(x.plaats)}</td>
      <td><b>${esc(x.naam1)} / ${esc(x.naam2)}</b></td>
      <td>${grams(x.gewicht1)}</td>
      <td>${grams(x.gewicht2)}</td>
      <td><b>${grams(x.totaal)}</b></td>
    </tr>`
  ).join('');

  return `<details class="panel">
    <summary>
      <b>${esc(m.titel)}</b>
      <span class="muted"> · ${m.koppels.length} koppels</span>
    </summary>
    <div style="margin-top:12px">
      ${table(
        ['Plaats','Koppel','Gewicht visser 1','Gewicht visser 2','Totaal'],
        rows
      )}
    </div>
  </details>`;
}

      rows = m.resultaten
  .filter(x => x.aanwezig !== false)
  .map(x =>
        `<tr>
          <td>${esc(x.aantal)}</td>
          <td><b>${esc(x.naam)}</b></td>
          <td>${esc(x.nr)}</td>
          <td class="num">${grams(x.gewicht)}</td>
          <td>${esc(x.plaats)}</td>
        </tr>`
      ).join('');

      return `<details class="panel">
        <summary>
          <b>${esc(m.titel)}</b>
          <span class="muted"> · ${m.resultaten.length} deelnemers</span>
        </summary>
        <div style="margin-top:12px">
          ${table(
            ['Aantal','Naam','Nr.','Gewicht','Plaats'],
            rows
          )}
        </div>
      </details>`;
    }).join('') || '<p class="empty">Geen zondaguitslagen beschikbaar.</p>';
  } else if (view === 'nacompetitie') {
    const wedstrijden = (DATA.naMatches || []).filter(Boolean);

const standRows = (DATA.naStand || []).map(x =>
  `<tr>
    <td class="rank">${esc(x.plaats)}</td>
    <td>
  <button class="stand-naam-link" data-name="${esc(x.naam)}">
    ${esc(x.naam)}
  </button>
</td>
    <td class="num">${esc(x.punten)}</td>
    <td style="text-align:center;color:#16803c;font-weight:bold">
      ${esc(x.prijzen)}
    </td>
    <td style="text-align:center;color:#c62828;font-weight:bold">
      ${esc(x.af1)}
    </td>
    <td class="num">${grams(x.gewicht)}</td>
  </tr>`
).join('');

    el.innerHTML = `
      <div class="panel">
        <h2>Eindstand Na-competitie ${JAAR}</h2>
        ${table(
          ['Plaats','Naam','Punten','Prijzen','AF1','Totaalgewicht'],
          standRows
        )}
      </div>

      ${wedstrijden.map(wedstrijd => {
const rows = wedstrijd.resultaten
  .filter(r => String(r.gewichtBron ?? '').trim() !== '')
  .map(r =>
          `<tr>
            <td>${esc(r.nr)}</td>
            <td><b>${esc(r.naam)}</b></td>
            <td class="num">${r.nietDeelgenomen ? 'Na' : grams(r.gewicht)}</td>
            <td>${esc(r.uitslag)}</td>
          </tr>`
        ).join('');

        return `<details class="panel">
          <summary>
  <b>${esc(wedstrijd.titel)}</b>
  <span class="muted"> · ${wedstrijd.resultaten.filter(r => r.aanwezig).length} deelnemers</span>
</summary>
          <div style="margin-top:12px">
            ${table(['Nr.','Naam','Gewicht','Uitslag'], rows)}
          </div>
        </details>`;
      }).join('') || '<p class="empty">Geen na-competitie-uitslagen beschikbaar.</p>'}
    `;
        el.querySelectorAll('.stand-naam-link').forEach(button => {
      button.addEventListener('click', () => {
        window.hsvGekozenDeelnemer = button.dataset.name;

        history.pushState(
          { hsvView: true, hsvPage: 'persoon' },
          '',
          location.href
        );

        view = 'persoon';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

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

  } else if (view === 'persoon') {
    const naam = window.hsvGekozenDeelnemer || '';
    const zoekNaam = naam.trim().toLowerCase();

    const competitieResults = [];
    const naCompetitieResults = [];

    (DATA.matches || []).forEach(m => {
      const r = (m.resultaten || []).find(x =>
        x.naam.trim().toLowerCase() === zoekNaam && x.aanwezig !== false
      );

      if (r) competitieResults.push({
        titel: m.titel,
        gewicht: r.gewicht,
        uitslag: Number(r.uitslag)
      });
    });

    (DATA.naMatches || []).forEach(m => {
      const r = (m.resultaten || []).find(x =>
        x.naam.trim().toLowerCase() === zoekNaam && x.aanwezig !== false
      );

      if (r) naCompetitieResults.push({
        titel: m.titel,
        gewicht: r.gewicht,
        uitslag: Number(r.uitslag)
      });
    });
    const zondagResults = [];

(DATA.zondag || []).filter(Boolean).forEach(m => {
  if (m.koppels) {
    m.koppels.forEach(k => {
      const naam1 = String(k.naam1 || '').trim();
      const naam2 = String(k.naam2 || '').trim();

      if (naam1.toLowerCase() === zoekNaam) {
        zondagResults.push({
          titel: m.titel,
          gewicht: k.gewicht1,
          uitslag: k.plaats,
          koppelgenoot: naam2,
          totaal: k.totaal
        });
      } else if (naam2.toLowerCase() === zoekNaam) {
        zondagResults.push({
          titel: m.titel,
          gewicht: k.gewicht2,
          uitslag: k.plaats,
          koppelgenoot: naam1,
          totaal: k.totaal
        });
      }
    });
  } else {
    (m.resultaten || []).forEach(r => {
      if (
        String(r.naam || '').trim().toLowerCase() === zoekNaam &&
        r.aanwezig !== false
      ) {
        zondagResults.push({
          titel: m.titel,
          gewicht: r.gewicht,
          uitslag: r.plaats,
          koppelgenoot: '',
          totaal: r.gewicht
        });
      }
    });
  }
});


function maakOnderdeel(titel, resultaten) {
  if (!resultaten.length) return '';

  const totaalGewicht = resultaten.reduce(
    (totaal, r) => totaal + (Number(r.gewicht) || 0), 0
  );

  const overwinningen = resultaten.filter(
    r => r.uitslag === 1
  ).length;

  const podiumplaatsen = resultaten.filter(
    r => r.uitslag >= 1 && r.uitslag <= 3
  ).length;

  const eindstand = titel.startsWith('Na-')
    ? DATA.naStand
    : DATA.stand;

  const deelnemer = (eindstand || []).find(
    x => x.naam.trim().toLowerCase() ===
      window.hsvGekozenDeelnemer.trim().toLowerCase()
  );

  const leider = (eindstand || []).find(
    x => Number(x.plaats) === 1
  );

  let positieTekst = 'Nog geen eindstand beschikbaar';

  if (deelnemer && leider) {
    const achterstand = Number(deelnemer.punten) - Number(leider.punten);

    positieTekst = Number(deelnemer.plaats) === 1
      ? 'Je staat aan de leiding!'
      : `Je staat ${deelnemer.plaats}e – nog ${achterstand} punten achter de leider.`;
  }

  const rows = resultaten.map(r => `
    <tr>
      <td>${esc(r.titel)}</td>
      <td class="num">${grams(r.gewicht)}</td>
      <td class="num">${esc(r.uitslag)}</td>
    </tr>
  `).join('');

  return `
    <div class="profile-section">
      <h3 class="profile-section-title">${titel}</h3>

      <div class="profile-stats">
        <div class="profile-stat">
          <b>${resultaten.length}</b>
          <span>Wedstrijden</span>
        </div>
        <div class="profile-stat">
          <b>${overwinningen}</b>
          <span>Overwinningen</span>
        </div>
        <div class="profile-stat">
          <b style="color:#198754">${esc(deelnemer?.prijzen ?? '—')}</b>
          <span>Prijzengeld</span>
        </div>
        <div class="profile-stat">
          <b>${grams(totaalGewicht)}</b>
          <span>Totaalgewicht</span>
        </div>
      </div>

      <div class="profile-best">
        <strong>★ Eindstand:</strong>
        <span style="color: ${deelnemer && leider && Number(deelnemer.plaats) === 1 ? '#198754' : '#dc3545'}; font-weight: 700;">
          ${esc(positieTekst)}
        </span>
      </div>

      <h4>Wedstrijdresultaten</h4>
      ${table(['Wedstrijd','Gewicht','Plaats'], rows)}
    </div>
  `;
}

function maakZondagOnderdeel(resultaten) {
  if (!resultaten.length) return '';

  const totaalGewicht = resultaten.reduce(
    (totaal, r) => totaal + (Number(r.gewicht) || 0), 0
  );

  const overwinningen = resultaten.filter(
    r => Number(r.uitslag) === 1
  ).length;
const prijzengeld = resultaten.reduce((totaal, r) => {
  const plaats = Number(r.uitslag);

  const bedragen = {
    1: 40,
    2: 30,
    3: 20,
    4: 10
  };

  return totaal + (bedragen[plaats] || 0);
}, 0);

  const rows = resultaten.map(r => `
    <tr>
      <td>${esc(r.titel)}</td>
      <td>${esc(r.koppelgenoot || '—')}</td>
      <td class="num">${grams(r.gewicht)}</td>
      <td class="num">${esc(r.uitslag || '—')}</td>
      <td class="num">${r.koppelgenoot ? grams(r.totaal) : '—'}</td>
    </tr>
  `).join('');

  return `
    <div class="profile-section">
      <h3 class="profile-section-title">Zondagwedstrijden</h3>
      <div class="profile-stats">
        <div class="profile-stat">
          <b>${resultaten.length}</b>
          <span>Wedstrijden</span>
        </div>
        <div class="profile-stat">
          <b>${overwinningen}</b>
          <span>Overwinningen</span>
        </div>
<div class="profile-stat">
  <b style="color:#198754">
    ${prijzengeld.toLocaleString('nl-NL', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0
    })}
  </b>
  <span>Prijzengeld</span>
</div>
        <div class="profile-stat">
          <b>${grams(totaalGewicht)}</b>
          <span>Persoonlijk gewicht</span>
        </div>
      </div>
      <h4>Wedstrijdresultaten</h4>
      ${table(['Wedstrijd','Koppelgenoot','Eigen gewicht','Plaats','Koppeltotaal'], rows)}
    </div>
  `;
}
    
el.innerHTML = `
  <div class="panel">
    <h2>${esc(naam)}</h2>
    ${maakOnderdeel('Competitie 2027', competitieResults)}
    ${maakOnderdeel('Na-competitie 2027', naCompetitieResults)}
    ${maakZondagOnderdeel(zondagResults)}
    ${!competitieResults.length && !naCompetitieResults.length && !zondagResults.length
      ? '<p class="empty">Nog geen wedstrijdresultaten gevonden.</p>'
      : ''}
  </div>
`;

  } else {
    const rows = (DATA.grootsteVis || []).map(x =>

      `<tr>
        <td class="rank">${esc(x.nr)}</td>
        <td><b>${esc(x.naam)}</b></td>
        <td>${esc(x.datum)}</td>
        <td>${esc(x.water)}</td>
        <td>${esc(x.lengte)}</td>
      </tr>`
    ).join('');

    el.innerHTML = `<div class="panel">
      <h2>Grootste vissen ${JAAR}</h2>
      ${table(['Nr.','Naam','Datum','Viswater','Lengte'], rows)}
    </div>`;
  }

if (view !== 'home') {
  const homeButton = document.createElement('button');
  homeButton.className = 'home-back-button';
  homeButton.innerHTML = view === 'persoon'
  ? '<span class="home-icon">⌂</span> Terug naar deelnemers'
  : '<span class="home-icon">⌂</span> Terug naar overzicht';

  homeButton.addEventListener('click', () => {
    if (history.state?.hsvView === true) {
      history.back();
    } else {
      view = 'home';
      render();
      herstelNavigatie();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  el.prepend(homeButton);
}
}



function toonRecenteWedstrijden() {
  const box = document.querySelector('#recent-results');
  if (!box) return;

  const wedstrijden = [
    ...(DATA.matches || []).map(w => ({
      ...w,
      view: 'wedstrijden'
    })),
    ...(DATA.naMatches || []).map(w => ({
      ...w,
      view: 'nacompetitie'
    })),
    ...(DATA.zondag || []).filter(Boolean).map(w => ({
      ...w,
      view: 'zondag',
      resultaten: w.koppels
        ? w.koppels.map(k => ({
            naam: k.naam2
              ? `${k.naam1} / ${k.naam2}`
              : k.naam1,
            gewicht: k.totaal
          }))
        : w.resultaten
    }))
  ];

  const recent = wedstrijden
    .filter(w => w.datumISO && w.resultaten && w.resultaten.length)
    .sort((a, b) => b.datumISO.localeCompare(a.datumISO))
    .slice(0, 3);

  if (!recent.length) {
    box.innerHTML = `
      <h2 class="section-title">Recente uitslagen</h2>
      <p class="empty">Er zijn nog geen recente uitslagen beschikbaar.</p>
    `;
    return;
  }

  box.innerHTML = `
    <h2 class="section-title">Recente uitslagen</h2>
    <div class="recent-grid">
      ${recent.map(w => {
        const top3 = [...w.resultaten]
          .filter(r => Number.isFinite(Number(r.gewicht)))
          .sort((a, b) => Number(b.gewicht) - Number(a.gewicht))
          .slice(0, 3);

        return `
          <div class="panel recent-card">
            <div class="recent-date">${esc(w.datum || '')}</div>
            <h3>${esc(w.titel)}</h3>
            ${top3.map((r, index) => `
              <div class="recent-result-row">
                <span class="recent-rank">${index + 1}</span>
                <strong>${esc(r.naam)}</strong>
                <span>${grams(r.gewicht)}</span>
              </div>
            `).join('')}

            <button class="recent-button"
              data-view="${w.view}"
              data-title="${esc(w.titel)}">
              Bekijk wedstrijd →
            </button>
          </div>
        `;
      }).join('')}
    </div>
  `;

  box.querySelectorAll('.recent-button').forEach(button => {
    button.addEventListener('click', () => {
      const titel = button.dataset.title;
      view = button.dataset.view;

      render();
      herstelNavigatie();

      const details = [...document.querySelectorAll('#content details')]
        .find(d =>
          d.querySelector('summary b')?.textContent.trim() === titel
        );

      if (details) {
        details.open = true;
        details.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  });
}


  


function person(q) {
  const box = document.querySelector('#person');
  if (!box) return;

  // Namen verzamelen uit competitie en na-competitie
  const alleNamen = new Set(DATA.deelnemers || []);

  (DATA.matches || []).forEach(m =>
    (m.resultaten || []).forEach(r => alleNamen.add(r.naam))
  );

  (DATA.naMatches || []).forEach(m =>
    (m.resultaten || []).forEach(r => alleNamen.add(r.naam))
  );
  // Namen verzamelen uit zondagwedstrijden
(DATA.zondag || []).forEach(m => {
  if (m.koppels) {
    m.koppels.forEach(k => {
      if (k.naam1) alleNamen.add(k.naam1);
      if (k.naam2) alleNamen.add(k.naam2);
    });
  } else {
    (m.resultaten || []).forEach(r => {
      if (r.naam && r.aanwezig !== false) {
        alleNamen.add(r.naam);
      }
    });
  }
});

  if (!q.trim()) {
    box.innerHTML =
      '<p class="muted">Zoek op naam om de persoonlijke uitslagen te bekijken.</p>';
    return;
  }

  const names = [...alleNamen]
    .filter(n => n && String(n).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'nl'));

  if (!names.length) {
    box.innerHTML = '<p class="empty">Geen deelnemer gevonden.</p>';
    return;
  }

  box.innerHTML = names.map(n => `
    <button class="participant-link" data-name="${esc(n)}">
      ${esc(n)} <span>Bekijk persoonlijke resultaten →</span>
    </button>
  `).join('');

  box.querySelectorAll('.participant-link').forEach(button => {
button.addEventListener('click', () => {
  window.hsvGekozenDeelnemer = button.dataset.name;

  history.pushState(
    { hsvView: true, hsvPage: 'persoon' },
    '',
    location.href
  );

  view = 'persoon';
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
  });
}



// ========================================
// MELDINGEN HSV 'T KOPPELTJE
// ========================================

function formatDatumNL(datum) {
  if (!datum) return "";

  const delen = datum.split("-");
  if (delen.length !== 3) return datum;

  return delen[2] + "-" + delen[1] + "-" + delen[0];
}
function toonWedstrijdMeldingen() {
  if (!DATA || DATA.meldingenActief !== true) return;

  const vandaag = new Date();
  vandaag.setHours(0, 0, 0, 0);

  const gelezen = JSON.parse(
    localStorage.getItem('hsv-meldingen-gelezen') || '[]'
  );

  const meldingen = (DATA.meldingen || []).filter(m => {
    if (!m.actief || !m.id || !m.datum) return false;

    const datum = new Date(m.datum + 'T00:00:00');

    return !isNaN(datum) &&
      datum >= vandaag &&
      !gelezen.includes(m.id);
  });

  if (!meldingen.length) return;

  const overlay = document.createElement('div');

  overlay.id = 'hsv-meldingen-popup';

  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.75);
    z-index: 99999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  `;

  overlay.innerHTML = `
    <div style="
      background: white;
      color: #202d3c;
      width: 100%;
      max-width: 480px;
      max-height: 85vh;
      overflow-y: auto;
      border-radius: 14px;
      padding: 24px;
      box-sizing: border-box;
      box-shadow: 0 10px 40px rgba(0,0,0,0.3);
    ">
      <h2 style="margin-top:0;color:#124f75">
        Wedstrijdmededelingen
      </h2>

      ${meldingen.map(m => `
        <div style="
          border-bottom: 1px solid #d0e4f5;
          padding: 12px 0;
        ">
          <h3 style="margin:0 0 8px">
            ${esc(m.titel)}
          </h3>
<p style="margin:0;line-height:1.5">
  ${esc(m.bericht)}
</p>

<p style="
  margin:12px 0 0;
  color:#637987;
  font-size:14px;
">
  Wedstrijddatum: ${esc(formatDatumNL(m.datum))}
</p>
        </div>
      `).join('')}

      <button id="hsv-meldingen-gelezen" style="
        width:100%;
        margin-top:20px;
        padding:14px;
        border:0;
        border-radius:8px;
        background:#124f75;
        color:white;
        font-size:16px;
        font-weight:bold;
        cursor:pointer;
      ">
        Gelezen
      </button>
    </div>
  `;

  document.body.appendChild(overlay);

  document.querySelector('#hsv-meldingen-gelezen')
    .addEventListener('click', () => {

      const nieuweGelezen = [
        ...gelezen,
        ...meldingen.map(m => m.id)
      ];

      localStorage.setItem(
        'hsv-meldingen-gelezen',
        JSON.stringify([...new Set(nieuweGelezen)])
      );

      overlay.remove();
    });
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./service-worker.js', {
        updateViaCache: 'none'
      });

      await registration.update();

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;

        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('Nieuwe versie van de HSV-app is beschikbaar.');
            }
          });
        }
      });

      console.log('HSV-app is geregistreerd:', registration.scope);

    } catch (error) {
      console.error('Registratie mislukt:', error);
    }
  });
}

window.addEventListener('popstate', () => {
  if (view === 'persoon') {
    view = 'deelnemers';
  } else if (view !== 'home') {
    view = 'home';
  }

  render();
  herstelNavigatie();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
