// Het adres van de Gemini API
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

// Haalt de API-sleutel uit het kluisje (Propriétés du script)
function apiSleutel() {
  const sleutel = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!sleutel) throw new Error('Geen GEMINI_API_KEY gevonden in de Propriétés du script.');
  return sleutel;
}

// TEST: toont welke modellen je sleutel kan gebruiken
function lijstModellen() {
  const antwoord = UrlFetchApp.fetch(API_URL, {
    headers: { 'x-goog-api-key': apiSleutel() },
    muteHttpExceptions: true
  });

  Logger.log('Statuscode: ' + antwoord.getResponseCode());

  const data = JSON.parse(antwoord.getContentText());
  if (!data.models) {
    Logger.log(antwoord.getContentText()); // toon de foutmelding
    return;
  }

  for (const model of data.models) {
    if (model.supportedGenerationMethods.includes('generateContent')) {
      Logger.log(model.name);
    }
  }
}