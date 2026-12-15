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
// laat de AI ze beoordelen en zet het juiste label erop.
function verwerkNieuweMails() {
  const zoekterm = 'in:inbox -label:phishingbot-veilig -label:phishingbot-twijfel -label:phishingbot-phishing';
  const resultaat = Gmail.Users.Messages.list('me', { q: zoekterm, maxResults: 10 });
  const berichten = resultaat.messages || []; // geen nieuwe mails? dan een lege lijst

  Logger.log('Nieuwe mails gevonden: ' + berichten.length);
  if (berichten.length === 0) return; // niets te doen

  const ids = labelIds();

  for (const bericht of berichten) {
    const mail = GmailApp.getMessageById(bericht.id);

    try {
      const oordeel = beoordeelMetAI(mail.getFrom(), mail.getSubject(), mail.getPlainBody());
      const sleutel = scoreNaarLabel(oordeel.score);

      zetLabel(bericht.id, ids[sleutel]);
      Logger.log(sleutel + ' (score ' + oordeel.score + ') -> ' + mail.getSubject() + ' | ' + oordeel.reden);
    } catch (fout) {
      // Lukt het niet? Dan krijgt de mail GEEN label en probeert de bot het
      // de volgende minuut opnieuw. Zo gaat er geen mail verloren.
      Logger.log('FOUT bij "' + mail.getSubject() + '": ' + fout.message);
    }
  }
}

// Zet een score (0-100) om naar een label
function scoreNaarLabel(score) {
  if (score >= 70) return 'PHISHING'; // 70-100: rood
  if (score >= 30) return 'TWIJFEL';  // 30-69: oranje
  return 'VEILIG';                    // 0-29: groen
}

// OUD (stap 3): simpele regel zonder AI. Wordt niet meer gebruikt door de bot,
// maar we houden hem bij om later te vergelijken met de AI in het verslag.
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