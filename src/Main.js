// Leest de 10 nieuwste gesprekken en toont ze in het logboek (test uit stap 2)
function leesMails() {
  const gesprekken = GmailApp.getInboxThreads(0, 10);
  Logger.log('Aantal gesprekken gevonden: ' + gesprekken.length);

  for (const gesprek of gesprekken) {
    const mails = gesprek.getMessages();
    const mail = mails[mails.length - 1];

    Logger.log('-----');
    Logger.log('Van: ' + mail.getFrom());
    Logger.log('Onderwerp: ' + mail.getSubject());
    Logger.log('Ontvangen: ' + mail.getDate());
    Logger.log('Tekst: ' + mail.getPlainBody().substring(0, 100));
  }
}

// Zoekt alle mails in de inbox die nog GEEN label van de bot hebben,
// beoordeelt ze en zet het juiste label erop.
function verwerkNieuweMails() {
  const zoekterm = 'in:inbox -label:phishingbot-veilig -label:phishingbot-twijfel -label:phishingbot-phishing';
  const resultaat = Gmail.Users.Messages.list('me', { q: zoekterm, maxResults: 10 });
  const berichten = resultaat.messages || []; // geen nieuwe mails? dan een lege lijst

  Logger.log('Nieuwe mails gevonden: ' + berichten.length);
  if (berichten.length === 0) return; // niets te doen

  const ids = labelIds();

  for (const bericht of berichten) {
    const mail = GmailApp.getMessageById(bericht.id);
    const sleutel = beoordeelZonderAI(mail);

    zetLabel(bericht.id, ids[sleutel]);
    Logger.log(sleutel + ' -> ' + mail.getSubject());
  }
}

// TIJDELIJK: een simpele regel zonder AI.
// Telt hoeveel verdachte woorden in de mail staan.
function beoordeelZonderAI(mail) {
  const tekst = (mail.getSubject() + ' ' + mail.getPlainBody()).toLowerCase();
  const verdachteWoorden = ['geblokkeerd', 'bevestig uw gegevens', 'wachtwoord', 'dringend', 'binnen 24 uur', 'verdachte activiteit'];

  let aantal = 0;
  for (const woord of verdachteWoorden) {
    if (tekst.includes(woord)) aantal++;
  }

  if (aantal >= 2) return 'PHISHING';
  if (aantal === 1) return 'TWIJFEL';
  return 'VEILIG';
}