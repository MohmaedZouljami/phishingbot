// In welke kolom staat wat? (A = 1, B = 2, ...)
const KOL = { TESTRONDE: 2, BERICHT_ID: 3, REACTIETIJD: 7, LABEL: 9, FOUT: 11, VERWACHT: 13 };

// Berekent de meetpunten per testronde en zet ze in de tab "Resultaten".
// Elke mail telt maar één keer, ook als er meerdere pogingen waren.
function berekenResultaten() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  const rijen = ss.getSheetByName('Log').getDataRange().getValues().slice(1); // zonder titelrij

  // 1. Rijen groeperen: per testronde, per mail (Bericht-ID)
  const perRonde = {};
  for (const rij of rijen) {
    const verwacht = String(rij[KOL.VERWACHT - 1]).trim().toLowerCase();
    if (verwacht !== 'phishing' && verwacht !== 'veilig') continue; // geen testmail

    const ronde = rij[KOL.TESTRONDE - 1];
    const id = rij[KOL.BERICHT_ID - 1];
    if (!perRonde[ronde]) perRonde[ronde] = {};
    if (!perRonde[ronde][id]) perRonde[ronde][id] = [];

    perRonde[ronde][id].push({
      verwacht: verwacht,
      label: rij[KOL.LABEL - 1],
      fout: rij[KOL.FOUT - 1],
      reactietijd: Number(rij[KOL.REACTIETIJD - 1])
    });
  }

  // 2. Tab "Resultaten" leegmaken of aanmaken
  const tab = ss.getSheetByName('Resultaten') || ss.insertSheet('Resultaten');
  tab.clear();

  const uit = [];
  for (const ronde of Object.keys(perRonde).sort()) {
    const m = meet(perRonde[ronde]);

    uit.push(['Testronde ' + ronde, '', '', '']);
    uit.push(['Meetpunt', 'Resultaat', 'Doel', 'Gehaald?']);
    uit.push(['Gemiste phishing (phishing kreeg groen)', pct(m.gemist), '< 5%', m.gemist < 0.05 ? 'Ja' : 'Nee']);
    uit.push(['Valse alarmen (veilig kreeg rood)', pct(m.valsAlarm), '< 5%', m.valsAlarm < 0.05 ? 'Ja' : 'Nee']);
    uit.push(['Twijfelzone (oranje)', pct(m.twijfel), '< 10%', m.twijfel < 0.10 ? 'Ja' : 'Nee']);
    uit.push(['Reactietijd gemiddeld (s)', m.gemTijd, '', '']);
    uit.push(['Reactietijd maximum (s)', m.maxTijd, '< 300 s', m.maxTijd < 300 ? 'Ja' : 'Nee']);
    uit.push(['Betrouwbaarheid (mails met label)', pct(m.betrouwbaar), '100%', m.betrouwbaar === 1 ? 'Ja' : 'Nee']);
    uit.push(['Aantal mails (phishing / veilig)', m.nPhishing + ' / ' + m.nVeilig, '', '']);
    uit.push(['Mails zonder label (niet verwerkt)', m.nietVerwerkt, '', '']);
    uit.push(['Mislukte AI-pogingen (totaal)', m.foutPogingen, '', '']);
    uit.push(['', '', '', '']);
    uit.push(['Verwarringsmatrix', 'Label VEILIG', 'Label TWIJFEL', 'Label PHISHING']);
    uit.push(['Echt phishing', m.matrix.phishing.VEILIG, m.matrix.phishing.TWIJFEL, m.matrix.phishing.PHISHING]);
    uit.push(['Echt veilig', m.matrix.veilig.VEILIG, m.matrix.veilig.TWIJFEL, m.matrix.veilig.PHISHING]);
    uit.push(['', '', '', '']);
  }

  if (uit.length === 0) {
    tab.getRange(1, 1).setValue('Nog geen rijen met "Verwacht" ingevuld in de tab Log.');
    return;
  }

  tab.getRange(1, 1, uit.length, 4).setValues(uit);
  tab.autoResizeColumns(1, 4);
  Logger.log('Resultaten berekend voor ' + Object.keys(perRonde).length + ' testronde(s).');
}

// Telt alles voor één testronde. "mails" = { Bericht-ID: [pogingen] }
function meet(mails) {
  const matrix = {
    phishing: { VEILIG: 0, TWIJFEL: 0, PHISHING: 0 },
    veilig:   { VEILIG: 0, TWIJFEL: 0, PHISHING: 0 }
  };
  let nPhishing = 0, nVeilig = 0, nietVerwerkt = 0, foutPogingen = 0;
  const tijden = [];

  for (const id of Object.keys(mails)) {
    const pogingen = mails[id];
    const verwacht = pogingen[0].verwacht;
    if (verwacht === 'phishing') nPhishing++; else nVeilig++;

    foutPogingen += pogingen.filter(p => p.fout).length;

    // De laatste geslaagde poging (met label en zonder fout)
    const geslaagd = pogingen.filter(p => p.label && !p.fout);
    if (geslaagd.length === 0) {
      nietVerwerkt++;
      continue;
    }
    const laatste = geslaagd[geslaagd.length - 1];
    if (matrix[verwacht][laatste.label] !== undefined) matrix[verwacht][laatste.label]++;
    if (laatste.reactietijd > 0) tijden.push(laatste.reactietijd);
  }

  const totaal = nPhishing + nVeilig;
  const deel = (a, b) => (b ? a / b : 0);
  const totaalTwijfel = matrix.phishing.TWIJFEL + matrix.veilig.TWIJFEL;

  return {
    nPhishing: nPhishing,
    nVeilig: nVeilig,
    nietVerwerkt: nietVerwerkt,
    foutPogingen: foutPogingen,
    matrix: matrix,
    gemist: deel(matrix.phishing.VEILIG, nPhishing),
    valsAlarm: deel(matrix.veilig.PHISHING, nVeilig),
    twijfel: deel(totaalTwijfel, totaal),
    betrouwbaar: deel(totaal - nietVerwerkt, totaal),
    gemTijd: tijden.length ? Math.round(tijden.reduce((a, b) => a + b, 0) / tijden.length) : '',
    maxTijd: tijden.length ? Math.max(...tijden) : ''
  };
}

// 0.123 -> "12.3%"
function pct(x) {
  return (Math.round(x * 1000) / 10) + '%';
}

// Gebruik dit NA testronde 1, als je de prompt hebt verbeterd
function startVolgendeTestronde() {
  const kluis = PropertiesService.getScriptProperties();
  const nieuw = huidigeTestronde() + 1;
  kluis.setProperty('TESTRONDE', String(nieuw));
  Logger.log('Nieuwe mails worden nu opgeslagen als testronde ' + nieuw + '.');
}