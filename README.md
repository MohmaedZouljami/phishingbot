# Phishingbot: een AI-bot die phishingmails herkent

Een bot in Google Apps Script die elke nieuwe mail in een Gmail-account laat beoordelen door een AI-model en er automatisch een gekleurd label op zet.

| Label | AI-score | Betekenis |
|---|---|---|
| `Phishingbot/Veilig` (groen) | 0 - 29 | veilig |
| `Phishingbot/Twijfel` (oranje) | 30 - 69 | twijfel, zelf nakijken |
| `Phishingbot/Phishing` (rood) | 70 - 100 | phishing |

**Onderzoeksvraag:** Kan een AI-bot inkomende mails automatisch en betrouwbaar labelen als veilig, twijfel of phishing?

Project voor het vak [naam van het vak], Erasmushogeschool Brussel, 2026-2027.
Auteur: Mohamed Zouljami

---

## Hoe werkt het?

```
Nieuwe mail in de inbox
        |   (trigger: elke minuut)
        v
 Main.js      zoekt mails zonder label
        v
 Ai.js        stuurt afzender + onderwerp + tekst naar de AI (Groq)
              en krijgt { score, reden } terug als JSON
        v
 Labels.js    score -> groen / oranje / rood label op de mail
        v
 Logboek.js   schrijft één rij per mail in Google Sheets
        v
 Metingen.js  berekent de meetpunten per testronde
```

Als de AI een fout geeft, krijgt de mail geen label en probeert de bot het een minuut later opnieuw (`try/catch`). Zo gaat er geen mail verloren.

---

## Structuur van de code

| Bestand | Wat doet het? | Belangrijkste functies |
|---|---|---|
| `src/Main.js` | Hoofdlogica van de bot | `verwerkNieuweMails()`, `scoreNaarLabel()` |
| `src/Ai.js` | Praat met de AI (prompt, API-aanroep, herhaalpogingen) | `beoordeelMetAI()`, `testAI()`, `lijstModellen()` |
| `src/Labels.js` | Maakt de gekleurde labels en zet ze op mails | `maakLabels()`, `labelIds()`, `zetLabel()` |
| `src/Trigger.js` | Start en stopt de bot (elke minuut) | `startBot()`, `stopBot()` |
| `src/Logboek.js` | Schrijft resultaten naar Google Sheets | `maakSpreadsheet()`, `logResultaat()` |
| `src/Metingen.js` | Berekent de meetpunten en een verwarringsmatrix | `berekenResultaten()`, `startVolgendeTestronde()` |
| `src/Testmails.js` | Zet testmails uit de dataset in de inbox, zonder ze te versturen | `startImport()`, `vulVerwachtIn()` |
| `src/appsscript.json` | Instellingen: tijdzone, Gmail API | |

---

## Installatie

1. Maak een apart Gmail-account voor het project. Gebruik nooit je eigen account: de bot stuurt de inhoud van mails naar een externe AI.
2. Installeer [Node.js](https://nodejs.org) en [clasp](https://github.com/google/clasp): `npm install -g @google/clasp`
3. Zet de Google Apps Script API aan op [script.google.com/home/usersettings](https://script.google.com/home/usersettings).
4. Voer `clasp login` uit (met het testaccount) en daarna `clasp push`.
5. Maak een gratis API-sleutel op [console.groq.com](https://console.groq.com).
6. Zet de sleutel in Apps Script bij **Paramètres du projet > Propriétés du script** als `GROQ_API_KEY`. De sleutel staat dus nooit in de code of op GitHub.
7. Voer in de editor uit, in deze volgorde:
   - `maakLabels`: maakt de 3 gekleurde labels
   - `maakSpreadsheet`: maakt de spreadsheet voor de resultaten
   - `testAI`: test of de AI werkt
   - `startBot`: de bot loopt nu elke minuut

---

## Testmethode

- **Dataset:** [Phishing Email Detection (Kaggle)](https://www.kaggle.com/datasets/subhajournal/phishingemails), 18.650 Engelstalige mails, gelabeld als *Phishing Email* of *Safe Email*. Gebruikt via de kopie op [Hugging Face](https://huggingface.co/datasets/zefang-liu/phishing-email-dataset) (licentie LGPL-3.0).
- **Steekproef:** mails van 200 tot 3.000 tekens; willekeurig 50 phishing + 50 veilig gekozen met vaste seed `2026`, in willekeurige volgorde.
- **Importeren:** `startImport()` zet de mails met `Gmail.Users.Messages.insert` rechtstreeks in de inbox, 5 per minuut. Er wordt niets echt verstuurd: geen spamfilter, geen risico voor het account.
- **Twee testrondes:** ronde 1 met de eerste prompt; daarna prompt en/of grenzen aangepast (`startVolgendeTestronde()`) en dezelfde 100 mails opnieuw getest in ronde 2.

### Meetpunten

| Meetpunt | Doel |
|---|---|
| Gemiste phishing (phishingmail kreeg groen) | < 5% |
| Valse alarmen (veilige mail kreeg rood) | < 5% |
| Twijfelzone (mail kreeg oranje) | < 10% |
| Reactietijd (ontvangst tot label) | < 5 minuten |
| Betrouwbaarheid (verwerkt zonder fout) | 100% |

`berekenResultaten()` zet deze meetpunten en een verwarringsmatrix in de tab *Resultaten* van de spreadsheet.

---

## Resultaten
| Meetpunt | Doel | Ronde 1 (prompt 1) | Ronde 2 (prompt 2) |
|---|---|---|---|
| Gemiste phishing | < 5% | 22% | 16% |
| Valse alarmen | < 5% | 12% | 6% |
| Twijfelzone | < 10% | 7% | 6% |
| Reactietijd (maximum) | < 300 s | 39 s | 58 s |
| Betrouwbaarheid | 100% | 100% | 100% |
| Volledig juist | | 76% | 83% |

De bot haalt de technische doelen (reactietijd, betrouwbaarheid, twijfelzone), maar het oordeel van de AI is nog niet betrouwbaar genoeg: gemiste phishing en valse alarmen blijven boven 5%. De volledige analyse staat in het verslag.

---

## Beperkingen

- De dataset is Engelstalig; echte phishing in België is vaak Nederlands of Frans.
- De phishingklasse van de dataset bevat vooral reclamespam, minder "echte" phishing (bv. valse bankmails).
- De dataset heeft geen onderwerp en geen afzender: het onderwerp is gemaakt uit de eerste 8 woorden en alle testmails hebben dezelfde neutrale afzender.
- De bot hangt af van een externe AI-dienst. Tijdens het project werd het Google-project voor Gemini geblokkeerd; daarom is overgestapt naar Groq.

---

## Gebruikte technologieën

- **Google Apps Script** (JavaScript V8): GmailApp, SpreadsheetApp, UrlFetchApp, PropertiesService, ScriptApp
- **Gmail API** (geavanceerde service): gekleurde labels, labels per bericht, testmails in de inbox zetten
- **Groq API** (OpenAI-compatibel), model `openai/gpt-oss-20b`, met JSON-antwoord (`response_format: json_object`)
- **clasp**: code beheren in VS Code en pushen naar Apps Script
- **Git en GitHub**: versiebeheer
- **Python (pandas)**: steekproef uit de dataset trekken

---

## Bronnen

- Google. (z.d.). *Apps Script documentation*. https://developers.google.com/apps-script
- Google. (z.d.). *Gmail API reference*. https://developers.google.com/gmail/api/reference/rest
- Google. (z.d.). *clasp: Command Line Apps Script Projects*. GitHub. https://github.com/google/clasp
- Groq. (z.d.). *GroqCloud documentation*. https://console.groq.com/docs
- Cyber Cop. (2023). *Phishing Email Detection* [Dataset]. Kaggle. https://www.kaggle.com/datasets/subhajournal/phishingemails

## Gebruik van AI tijdens het project

Tijdens dit project heb ik Claude als 
hulpmiddel gebruikt. Claude gaf me de links naar de 
nodige bronnen en documentatie, zodat ik die niet 
zelf moest opzoeken. Bij het werken met de API 
heeft Claude me geholpen, en bij sommige fouten 
heeft het me geholpen om ze op te lossen.