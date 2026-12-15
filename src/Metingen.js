// In welke kolom staat wat? (A = 1, B = 2, ...)
const KOL = { TESTRONDE: 2, REACTIETIJD: 7, LABEL: 9, FOUT: 11, VERWACHT: 13 };

// Berekent de 5 meetpunten per testronde en zet ze in de tab "Resultaten"
function berekenResultaten() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  const rijen = ss.getSheetByName('Log').getDataRange().getValues().slice(1); // zonder titelrij

  // Rijen groeperen per testronde (alleen rijen waar "Verwacht" is ingevuld)
  const perRonde = {};
  for (const rij of rijen) {
    const verwacht = String(rij[KOL.VERWACHT - 1]).trim().toLowerCase();
    if (verwacht !== 'phishing' && verwacht !== 'veilig') continue;

    const ronde = rij[KOL.TESTRONDE - 1];
    if (!perRonde[ronde]) perRonde[ronde] = [];
    perRonde[ronde].push({
      verwacht: verwacht,
      label: rij[KOL.LABEL - 1],
      fout: rij[KOL.FOUT - 1],
      reactietijd: Number(rij[KOL.REACTIETIJD - 1])
    });
  }

  // Tab "Resultaten" leegmaken of aanmaken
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
    uit.push(['Betrouwbaarheid (zonder fout)', pct(m.betrouwbaar), '100%', m.betrouwbaar === 1 ? 'Ja' : 'Nee']);
    uit.push(['Aantal mails (phishing / veilig)', m.nPhishing + ' / ' + m.nVeilig, '', '']);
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

// Telt alles voor één testronde
function meet(lijst) {
  const matrix = {
    phishing: { VEILIG: 0, TWIJFEL: 0, PHISHING: 0 },
    veilig:   { VEILIG: 0, TWIJFEL: 0, PHISHING: 0 }
  };
  let fouten = 0;
  const tijden = [];

  for (const x of lijst) {
    if (matrix[x.verwacht][x.label] !== undefined) matrix[x.verwacht][x.label]++;
    if (x.fout) fouten++;
    if (x.reactietijd > 0) tijden.push(x.reactietijd);
  }

  const nPhishing = lijst.filter(x => x.verwacht === 'phishing').length;
  const nVeilig = lijst.length - nPhishing;
  const deel = (a, b) => (b ? a / b : 0);

  return {
    nPhishing: nPhishing,
    nVeilig: nVeilig,
    matrix: matrix,
    gemist: deel(matrix.phishing.VEILIG, nPhishing),
    valsAlarm: deel(matrix.veilig.PHISHING, nVeilig),
    twijfel: deel(matrix.phishing.TWIJFEL + matrix.veilig.TWIJFEL, lijst.length),
    betrouwbaar: deel(lijst.length - fouten, lijst.length),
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