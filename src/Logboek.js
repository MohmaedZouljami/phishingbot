// De kolommen van de spreadsheet
const LOG_KOLOMMEN = [
  'Verwerkt op', 'Testronde', 'Bericht-ID', 'Van', 'Onderwerp', 'Ontvangen op',
  'Reactietijd (s)', 'Score', 'Label', 'Reden AI', 'Fout', 'Model',
  'Verwacht (zelf invullen)'
];

// EENMALIG: maakt de spreadsheet aan en onthoudt waar ze staat
function maakSpreadsheet() {
  const kluis = PropertiesService.getScriptProperties();

  // Bestaat ze al? Dan niet opnieuw maken.
  if (kluis.getProperty('SPREADSHEET_ID')) {
    const bestaand = SpreadsheetApp.openById(kluis.getProperty('SPREADSHEET_ID'));
    Logger.log('Spreadsheet bestaat al: ' + bestaand.getUrl());
    return;
  }

  const ss = SpreadsheetApp.create('Phishingbot - testresultaten');
  const tab = ss.getSheets()[0];
  tab.setName('Log');

  // Titelrij: vet, grijs en vastgezet bovenaan
  tab.appendRow(LOG_KOLOMMEN);
  tab.getRange(1, 1, 1, LOG_KOLOMMEN.length).setFontWeight('bold').setBackground('#eeeeee');
  tab.setFrozenRows(1);

  // In de laatste kolom kun je alleen "phishing" of "veilig" kiezen (geen tikfouten)
  const keuzelijst = SpreadsheetApp.newDataValidation().requireValueInList(['phishing', 'veilig'], true).build();
  tab.getRange(2, LOG_KOLOMMEN.length, 1000, 1).setDataValidation(keuzelijst);

  kluis.setProperty('SPREADSHEET_ID', ss.getId());
  kluis.setProperty('TESTRONDE', '1');
  Logger.log('Spreadsheet gemaakt: ' + ss.getUrl());
}

// Schrijft één resultaat als nieuwe rij in de spreadsheet
function logResultaat(r) {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Geen spreadsheet. Voer eerst maakSpreadsheet() uit.');

  const tab = SpreadsheetApp.openById(id).getSheetByName('Log');
  tab.appendRow([
    new Date(), huidigeTestronde(), r.id, r.van, r.onderwerp, r.ontvangen,
    r.reactietijd, r.score, r.label, r.reden, r.fout, MODEL, ''
  ]);
}

// In welke testronde zitten we? (1 of 2)
function huidigeTestronde() {
  return Number(PropertiesService.getScriptProperties().getProperty('TESTRONDE') || 1);
}