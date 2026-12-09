// De drie labels van de bot, met hun kleur
const LABELS = {
  VEILIG:   { naam: 'Phishingbot/Veilig',   kleur: '#16a766' }, // groen
  TWIJFEL:  { naam: 'Phishingbot/Twijfel',  kleur: '#ffad47' }, // oranje
  PHISHING: { naam: 'Phishingbot/Phishing', kleur: '#cc3a21' }  // rood
};

function maakLabels() {
  // Welke labels bestaan er al in Gmail?
  const bestaand = Gmail.Users.Labels.list('me').labels.map(l => l.name);

  // Eerst het "ouder"-label, zodat de andere eronder komen
  if (!bestaand.includes('Phishingbot')) {
    Gmail.Users.Labels.create({ name: 'Phishingbot' }, 'me');
    Logger.log('Aangemaakt: Phishingbot');
  }

  // Dan de drie gekleurde labels
  for (const sleutel in LABELS) {
    const label = LABELS[sleutel];

    if (bestaand.includes(label.naam)) {
      Logger.log('Bestaat al: ' + label.naam);
      continue; // sla dit label over
    }

    Gmail.Users.Labels.create({
      name: label.naam,
      labelListVisibility: 'labelShow',
      messageListVisibility: 'show',
      color: { backgroundColor: label.kleur, textColor: '#ffffff' }
    }, 'me');

    Logger.log('Aangemaakt: ' + label.naam);
  }
}