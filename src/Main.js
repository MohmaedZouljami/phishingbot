function leesMails() {
  // Haal de 10 nieuwste gesprekken uit de inbox
  const gesprekken = GmailApp.getInboxThreads(0, 10);

  Logger.log('Aantal gesprekken gevonden: ' + gesprekken.length);

  // Ga elk gesprek één voor één af
  for (const gesprek of gesprekken) {
    // Een gesprek kan meerdere mails bevatten; we nemen de laatste
    const mails = gesprek.getMessages();
    const mail = mails[mails.length - 1];

    Logger.log('-----');
    Logger.log('Van: ' + mail.getFrom());
    Logger.log('Onderwerp: ' + mail.getSubject());
    Logger.log('Ontvangen: ' + mail.getDate());
    Logger.log('Tekst: ' + mail.getPlainBody().substring(0, 100));
  }
}