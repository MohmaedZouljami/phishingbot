// Start de bot: verwerkNieuweMails wordt vanaf nu elke minuut uitgevoerd
function startBot() {
  stopBot(); // eerst oude triggers weg, zodat er nooit twee tegelijk lopen

  ScriptApp.newTrigger('verwerkNieuweMails')
    .timeBased()
    .everyMinutes(1)
    .create();

  Logger.log('Bot gestart: verwerkNieuweMails loopt nu elke minuut.');
}

// Stopt de bot: verwijdert de trigger
function stopBot() {
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction() === 'verwerkNieuweMails') {
      ScriptApp.deleteTrigger(trigger);
    }
  }
  Logger.log('Bot gestopt.');
}