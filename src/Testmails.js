// Hoeveel testmails per minuut in de inbox zetten
const PER_KEER = 4;
// Dezelfde neutrale afzender voor alle testmails (de dataset heeft geen afzender)
const TEST_AFZENDER = 'Afzender <afzender@example.com>';

// START: zet de testmails voor de huidige testronde in de inbox (4 per minuut)
function startImport() {
  stopImport(); // nooit twee import-triggers tegelijk
  ScriptApp.newTrigger('importeerVolgende').timeBased().everyMinutes(1).create();
  Logger.log('Import gestart voor testronde ' + huidigeTestronde() + '.');
  importeerVolgende(); // meteen de eerste 4
}

// Stopt de import-trigger
function stopImport() {
  for (const t of ScriptApp.getProjectTriggers()) {
    if (t.getHandlerFunction() === 'importeerVolgende') ScriptApp.deleteTrigger(t);
  }
}

// Zet de volgende 4 testmails in de inbox
function importeerVolgende() {
  const tab = testmailsTab();
  const rijen = tab.getDataRange().getValues();
  const idKolom = 5 + huidigeTestronde(); // ronde 1 -> kolom F, ronde 2 -> kolom G

  // Titel van de ID-kolom zetten (eenmalig)
  tab.getRange(1, idKolom).setValue('Bericht-ID ronde ' + huidigeTestronde());

  let aantal = 0;
  for (let i = 1; i < rijen.length && aantal < PER_KEER; i++) {
    if (rijen[i][idKolom - 1]) continue; // al geïmporteerd

    const onderwerp = String(rijen[i][2]);
    const tekst = String(rijen[i][3]);
    const id = zetInInbox(onderwerp, tekst);

    tab.getRange(i + 1, idKolom).setValue(id); // ID onthouden
    aantal++;
  }

  Logger.log(aantal + ' testmails in de inbox gezet.');
  if (aantal === 0) {
    stopImport();
    Logger.log('Alle testmails zijn geïmporteerd. Import gestopt.');
  }
}

// Bouwt een echte e-mail op en zet ze in de inbox (zonder te versturen)
function zetInInbox(onderwerp, tekst) {
  const mij = Session.getActiveUser().getEmail();
  const b64 = s => Utilities.base64Encode(s, Utilities.Charset.UTF_8);

  const mail = [
    'From: ' + TEST_AFZENDER,
    'To: ' + mij,
    'Subject: =?UTF-8?B?' + b64(onderwerp) + '?=',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(tekst)
  ].join('\r\n');

  const raw = Utilities.base64EncodeWebSafe(mail, Utilities.Charset.UTF_8);
  const resultaat = Gmail.Users.Messages.insert({ raw: raw, labelIds: ['INBOX', 'UNREAD'] }, 'me');
  return resultaat.id;
}

// Vult in de tab Log de kolom "Verwacht" automatisch in (via het Bericht-ID)
function vulVerwachtIn() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));

  // 1. Lijst maken: Bericht-ID -> phishing/veilig
  const verwachtPerId = {};
  const test = testmailsTab().getDataRange().getValues();
  for (let i = 1; i < test.length; i++) {
    for (let k = 5; k < test[i].length; k++) { // kolom F en verder = Bericht-ID's
      if (test[i][k]) verwachtPerId[test[i][k]] = test[i][4];
    }
  }

  // 2. In de Log elke rij met een gekend ID invullen
  const log = ss.getSheetByName('Log');
  const rijen = log.getDataRange().getValues();
  let ingevuld = 0;
  for (let i = 1; i < rijen.length; i++) {
    const id = rijen[i][2]; // kolom C (3e kolom, telt vanaf 0) = Bericht-ID
    if (verwachtPerId[id] && !rijen[i][KOL.VERWACHT - 1]) {
      log.getRange(i + 1, KOL.VERWACHT).setValue(verwachtPerId[id]);
      ingevuld++;
    }
  }
  Logger.log(ingevuld + ' rijen ingevuld in de kolom Verwacht.');
}

// Wist de Bericht-ID's van de huidige testronde, zodat de import opnieuw kan beginnen
function wisBerichtIds() {
  const tab = testmailsTab();
  const idKolom = 5 + huidigeTestronde(); // ronde 1 -> kolom F
  const aantal = tab.getLastRow() - 1;    // zonder titelrij
  if (aantal > 0) tab.getRange(2, idKolom, aantal, 1).clearContent();
  Logger.log('Bericht-ID\'s van testronde ' + huidigeTestronde() + ' gewist.');
}

// Testmails die door een AI-limiet GEEN label kregen: archiveren en hun ID wissen,
// zodat startImport ze opnieuw in de inbox zet (met een eerlijke reactietijd).
function herstartOnverwerkte() {
  const tab = testmailsTab();
  const idKolom = 5 + huidigeTestronde(); // ronde 2 -> kolom G
  const aantal = tab.getLastRow() - 1;
  const ids = tab.getRange(2, idKolom, aantal, 1).getValues();
  const botLabels = Object.values(labelIds()); // de ID's van Veilig, Twijfel, Phishing

  let opnieuw = 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i][0];
    if (!id) continue;

    const bericht = Gmail.Users.Messages.get('me', id, { format: 'minimal' });
    const heeftLabel = (bericht.labelIds || []).some(l => botLabels.includes(l));
    if (heeftLabel) continue; // al beoordeeld: niets doen

    Gmail.Users.Messages.modify({ removeLabelIds: ['INBOX'] }, 'me', id); // archiveren
    tab.getRange(i + 2, idKolom).clearContent(); // ID wissen
    opnieuw++;
  }
  Logger.log(opnieuw + ' testmails zonder label gearchiveerd. startImport zet ze opnieuw in de inbox.');
}

// Geeft de tab "Testmails" uit de spreadsheet terug
function testmailsTab() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  const tab = ss.getSheetByName('Testmails');
  if (!tab) throw new Error('Tab "Testmails" niet gevonden. Heb je ze hernoemd?');
  return tab;
}