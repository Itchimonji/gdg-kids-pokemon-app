import type { Lang } from '../types';

export interface Translations {
  appName: string;
  pageTitle: string;
  tagline: string;
  languageLabel: string;
  tabFeed: string;
  tabScan: string;
  tabPokedex: string;
  tabAdvent: string;
  tabTree: string;
  soundOn: string;
  soundOff: string;
  speakName: string;
  // Feed View
  buddyStripTitle: string;
  removeBuddyLabel: (name: string) => string;
  showAllBuddies: (count: number) => string;
  showRecentBuddies: string;
  evolvedBannerTitle: string;
  evolvedBannerText: (fromName: string, toName: string) => string;
  evolvingSoon: string;
  levelLabel: string;
  fullnessLabel: string;
  happinessLabel: string;
  xpLabel: string;
  timesFedLabel: string;
  playTogether: string;
  playHint: string;
  fullBellyHint: string;
  petHint: string;
  petLines: string[];
  levelDownBtn: string;
  resetLevelBtn: string;
  levelDownLines: string[];
  levelResetLine: string;
  feedHeading: string;
  idleLines: string[];
  playLines: string[];
  levelUpToast: string;
  // Scanner View
  scanTitle: string;
  scanSubtitle: string;
  geminiReadyBadge: string;
  geminiSetupTitle: string;
  geminiSetupBody: string;
  geminiUnavailableTitle: string;
  geminiUnavailableBody: string;
  startCamera: string;
  stopCamera: string;
  captureScan: string;
  uploadPhoto: string;
  tryDemoScan: string;
  scanningLabel: string;
  cameraHint: string;
  cameraDenied: string;
  readyTitle: string;
  readySubtitle: string;
  foundTitle: string;
  demoBadge: string;
  feedThisPokemon: string;
  scanAnother: string;
  missTitle: string;
  tryAgain: string;
  confidenceLabel: string;
  scanGenericError: string;
  scanNetworkError: string;
  scanProdNetworkError: string;
  scanTimeoutError: string;
  scanBillingError: string;
  scanQuotaError: string;
  scanAuthError: string;
  scanModelError: string;
  scanCaptureError: string;
  scanFileError: string;
  // Pokédex View
  pokedexTitle: string;
  discoveredStat: string;
  totalFeedsStat: string;
  searchPlaceholder: string;
  allGens: string;
  filterAll: string;
  filterDiscovered: string;
  filterFed: string;
  showingCount: (shown: number, total: number) => string;
  loadMore: (remaining: number) => string;
  emptySearch: string;
  discoveredTag: string;
  fedTag: string;
  generationLabel: (gen: number) => string;
  closeLabel: string;
  shinyMode: string;
  shinyLabel: string;
  normalLabel: string;
  shinyBadge: string;
  filterForms: string;
  formsLabel: string;
  normalFormLabel: string;
  typeSearchHint: string;
  voiceSearchLabel: string;
  voiceListening: string;
  voiceNotSupported: string;
  allTypesLabel: string;
  tapToHear: string;
  // Holiday View
  adventTitle: string;
  adventSubtitle: string;
  unlockedCountLabel: (opened: number) => string;
  doorLockedHint: (door: number) => string;
  doorUnlockedBanner: (door: number, treatName: string) => string;
  feedNewTreatBtn: string;
  adventBadgeLabel: string;
  treeTitle: string;
  treeSubtitle: string;
  pickOrnamentHint: string;
  tapTreeHint: string;
  removeOrnamentHint: string;
  lightsOnBtn: string;
  lightsOffBtn: string;
  autoDecorateBtn: string;
  clearTreeBtn: string;
  trashBinLabel: string;
  musicOn: string;
  musicOff: string;
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  en: {
    appName: 'PokéBuddy',
    pageTitle: 'PokéBuddy — Kids Pokémon App',
    tagline: 'Scan, Feed & Collect all 1,025 Pokémon!',
    languageLabel: 'Language',
    tabFeed: 'Feed',
    tabScan: 'Webcam Scan',
    tabPokedex: 'Pokédex',
    tabAdvent: 'Advent Calendar',
    tabTree: 'Christmas Tree',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    speakName: 'Say Name',
    buddyStripTitle: 'Your Buddies',
    removeBuddyLabel: (name) => `Remove ${name} from Your Buddies`,
    showAllBuddies: (count) => `Show all (${count})`,
    showRecentBuddies: 'Show recent',
    evolvedBannerTitle: 'Evolution!',
    evolvedBannerText: (fromName, toName) => `${fromName} evolved into ${toName}!`,
    evolvingSoon: 'Evolving!',
    levelLabel: 'Level',
    fullnessLabel: 'Belly',
    happinessLabel: 'Happy',
    xpLabel: 'XP',
    timesFedLabel: 'Treats eaten',
    playTogether: 'Play Together!',
    playHint: 'Playing uses a little belly energy so you can feed again!',
    fullBellyHint: 'All full! Tap Play Together to run around and get hungry again.',
    petHint: 'Stroke me to pet!',
    petLines: ['Hehe, that tickles!', 'Aww, I love pets!', 'So cozy! More please!'],
    levelDownBtn: 'Level -1',
    resetLevelBtn: 'Reset Level 1',
    levelDownLines: ['Whoa, shrinking back down!', 'Ready to level up all over again!'],
    levelResetLine: 'Fresh start at Level 1!',
    feedHeading: 'Pick a tasty treat to feed',
    idleLines: [
      'Hi friend! What treat do you have?',
      'I am ready for a snack!',
      'Want to play or eat a berry?',
    ],
    playLines: [
      'Wheee! That was super fun!',
      'Yay! Now I am hungry again!',
      'Best playtime ever!',
    ],
    levelUpToast: 'Level Up!',
    scanTitle: 'Magic Gemini Pokémon Scanner',
    scanSubtitle: 'Hold up a Pokémon toy, plushie, card, or drawing to the webcam!',
    geminiReadyBadge: 'Gemini Live Ready',
    geminiSetupTitle: 'Parent Tip: Enable Live Gemini Scanning',
    geminiSetupBody:
      'Copy .env.example to .env, paste a free GEMINI_API_KEY from aistudio.google.com, and restart npm run dev. Until then, tap "Try Demo Scan" to test the scanner!',
    geminiUnavailableTitle: 'Live Scanner Unavailable',
    geminiUnavailableBody:
      'Live Gemini scanning is currently unavailable on the server. Tap "Try Demo Scan" to try the scanner!',
    startCamera: 'Start Webcam',
    stopCamera: 'Stop Webcam',
    captureScan: 'Scan Pokémon!',
    uploadPhoto: 'Upload Photo',
    tryDemoScan: 'Try Demo Scan',
    scanningLabel: 'Gemini is looking closely...',
    cameraHint: 'Point your webcam at any Pokémon plushie, card, toy, or drawing.',
    cameraDenied:
      'Camera permission was blocked. Allow webcam access in your browser, or use Upload Photo!',
    readyTitle: 'Ready to discover!',
    readySubtitle: 'Start the webcam, upload a photo, or click Try Demo Scan to meet a Pokémon!',
    foundTitle: 'I found it!',
    demoBadge: 'Demo Scan',
    feedThisPokemon: 'Feed',
    scanAnother: 'Scan Another',
    missTitle: 'Hmm, not sure yet!',
    tryAgain: 'Try Again',
    confidenceLabel: 'Match',
    scanGenericError: 'Could not identify the image right now.',
    scanNetworkError: 'Network error while asking Gemini. Make sure the local server is running.',
    scanProdNetworkError:
      'Could not reach the scanner right now. Please check your connection and try again.',
    scanTimeoutError: 'Gemini took too long to answer. Please try scanning again!',
    scanBillingError:
      'Google AI Studio reports prepayment credits are depleted (402). Top up credits or use a free-tier project key at aistudio.google.com/projects.',
    scanQuotaError: 'Gemini rate limit or free quota reached (429). Wait a moment and try again.',
    scanAuthError: 'Gemini rejected the API key (401/403). Check GEMINI_API_KEY in .env.',
    scanModelError:
      'Gemini model not found (404). Check GEMINI_MODEL in .env (default: gemini-2.5-flash).',
    scanCaptureError: 'Could not capture a frame from the webcam.',
    scanFileError: 'Could not read that image file.',
    pokedexTitle: 'Complete Pokédex',
    discoveredStat: 'Discovered',
    totalFeedsStat: 'Total Feeds',
    searchPlaceholder: 'Search by name, #, or type (e.g. Sandslash, Ice, 28)...',
    allGens: 'All',
    filterAll: 'All',
    filterDiscovered: 'Discovered',
    filterFed: 'Fed',
    showingCount: (shown, total) => `Showing ${shown} of ${total} Pokémon`,
    loadMore: (remaining) => `Show More (${remaining} left)`,
    emptySearch: 'No Pokémon matched your search. Try a different name or number!',
    discoveredTag: 'Found',
    fedTag: 'Fed',
    generationLabel: (gen) => `Gen ${gen}`,
    closeLabel: 'Close',
    shinyMode: 'Shiny Mode',
    shinyLabel: 'Shiny',
    normalLabel: 'Normal',
    shinyBadge: 'Shiny',
    filterForms: 'Forms',
    formsLabel: 'Forms',
    normalFormLabel: 'Normal',
    typeSearchHint: 'Includes regional & alternate-type forms (Alola, Galar, Hisui, Paldea, Mega).',
    voiceSearchLabel: 'Voice Search',
    voiceListening: 'Listening...',
    voiceNotSupported: 'Voice search unavailable in this browser',
    allTypesLabel: 'All types',
    tapToHear: 'Tap to hear',
    adventTitle: 'Pokémon Advent Calendar',
    adventSubtitle: 'Open a door every day to unlock a new treat in Feed view!',
    unlockedCountLabel: (opened) => `${opened} / 24 treats unlocked`,
    doorLockedHint: (door) => `Door ${door} opens on Dec ${door}!`,
    doorUnlockedBanner: (door, treatName) => `Door ${door}: ${treatName} is now in Feed!`,
    feedNewTreatBtn: 'Go Feed Now',
    adventBadgeLabel: 'Door',
    treeTitle: 'PokéBuddy Christmas Tree',
    treeSubtitle: 'Drag ornaments onto the tree until Jan 6!',
    pickOrnamentHint: 'Drag onto the tree',
    tapTreeHint: 'Drag ornament onto the tree',
    removeOrnamentHint: 'Drag ornament into the bin',
    lightsOnBtn: 'Lights On',
    lightsOffBtn: 'Lights Off',
    autoDecorateBtn: 'Magic Decorate',
    clearTreeBtn: 'Clear',
    trashBinLabel: 'Drop to remove',
    musicOn: 'Music On',
    musicOff: 'Music Off',
  },
  de: {
    appName: 'PokéBuddy',
    pageTitle: 'PokéBuddy — Pokémon-App für Kinder',
    tagline: 'Scannen, Füttern & alle 1.025 Pokémon sammeln!',
    languageLabel: 'Sprache',
    tabFeed: 'Füttern',
    tabScan: 'Kamera-Scan',
    tabPokedex: 'Pokédex',
    tabAdvent: 'Adventskalender',
    tabTree: 'Weihnachtsbaum',
    soundOn: 'Ton an',
    soundOff: 'Stumm',
    speakName: 'Vorlesen',
    buddyStripTitle: 'Deine Freunde',
    removeBuddyLabel: (name) => `${name} aus Deine Freunde entfernen`,
    showAllBuddies: (count) => `Alle anzeigen (${count})`,
    showRecentBuddies: 'Nur neueste',
    evolvedBannerTitle: 'Entwicklung!',
    evolvedBannerText: (fromName, toName) => `${fromName} hat sich zu ${toName} entwickelt!`,
    evolvingSoon: 'Entwickelt sich!',
    levelLabel: 'Level',
    fullnessLabel: 'Bauch',
    happinessLabel: 'Freude',
    xpLabel: 'EP',
    timesFedLabel: 'Leckerchen',
    playTogether: 'Zusammen spielen!',
    playHint: 'Spielen macht wieder hungrig, damit du weiterfüttern kannst!',
    fullBellyHint: 'Ganz satt! Tippe auf Zusammen spielen, um wieder hungrig zu werden.',
    petHint: 'Streichle mich!',
    petLines: ['Hehe, das kitzelt!', 'Mmmh, ich liebe Streicheln!', 'So gemütlich! Noch mehr!'],
    levelDownBtn: 'Level runter',
    resetLevelBtn: 'Auf Level 1',
    levelDownLines: ['Huch, wieder ein Level kleiner!', 'Bereit, noch mal aufzuleveln!'],
    levelResetLine: 'Neustart bei Level 1!',
    feedHeading: 'Such ein leckeres Futter aus',
    idleLines: [
      'Hallo Freund! Was hast du Leckeres?',
      'Ich bin bereit für einen Snack!',
      'Wollen wir spielen oder eine Beere essen?',
    ],
    playLines: [
      'Huiii! Das hat Spaß gemacht!',
      'Juhu! Jetzt habe ich wieder Hunger!',
      'Beste Spielzeit überhaupt!',
    ],
    levelUpToast: 'Level-Up!',
    scanTitle: 'Magischer Gemini Pokémon-Scanner',
    scanSubtitle: 'Halte ein Pokémon-Kuscheltier, eine Karte, Figur oder Zeichnung in die Kamera!',
    geminiReadyBadge: 'Gemini Live bereit',
    geminiSetupTitle: 'Eltern-Tipp: Live-Gemini aktivieren',
    geminiSetupBody:
      'Kopiere .env.example nach .env, füge einen kostenlosen GEMINI_API_KEY von aistudio.google.com ein und starte npm run dev neu. Vorher kannst du „Demo-Scan“ testen!',
    geminiUnavailableTitle: 'Live-Scanner nicht verfügbar',
    geminiUnavailableBody:
      'Der Live-Gemini-Scanner ist auf dem Server gerade nicht verfügbar. Tippe auf „Demo-Scan“, um den Scanner zu testen!',
    startCamera: 'Kamera starten',
    stopCamera: 'Kamera stoppen',
    captureScan: 'Pokémon scannen!',
    uploadPhoto: 'Foto hochladen',
    tryDemoScan: 'Demo-Scan testen',
    scanningLabel: 'Gemini schaut genau hin...',
    cameraHint: 'Zeig ein Pokémon-Kuscheltier, eine Karte, Figur oder Zeichnung in die Kamera.',
    cameraDenied:
      'Kamera-Zugriff wurde blockiert. Erlaube die Kamera im Browser oder nutze „Foto hochladen“!',
    readyTitle: 'Bereit zum Entdecken!',
    readySubtitle: 'Starte die Kamera, lade ein Foto hoch oder teste den Demo-Scan.',
    foundTitle: 'Gefunden!',
    demoBadge: 'Demo-Scan',
    feedThisPokemon: 'Füttern:',
    scanAnother: 'Noch eins scannen',
    missTitle: 'Hmm, noch nicht sicher!',
    tryAgain: 'Nochmal versuchen',
    confidenceLabel: 'Treffer',
    scanGenericError: 'Das Bild konnte gerade nicht erkannt werden.',
    scanNetworkError: 'Netzwerkfehler bei Gemini. Prüfe, ob der lokale Server läuft.',
    scanProdNetworkError:
      'Der Scanner konnte gerade nicht erreicht werden. Prüfe deine Verbindung und versuche es erneut.',
    scanTimeoutError: 'Gemini hat zu lange gebraucht. Bitte versuche es noch einmal!',
    scanBillingError:
      'Google AI Studio meldet: Guthaben aufgebraucht (402). Lade Guthaben auf oder nutze einen Free-Tier-Key unter aistudio.google.com/projects.',
    scanQuotaError: 'Gemini-Limit erreicht (429). Warte kurz und versuche es gleich noch einmal.',
    scanAuthError: 'Gemini hat den API-Key abgelehnt (401/403). Prüfe GEMINI_API_KEY in .env.',
    scanModelError:
      'Gemini-Modell nicht gefunden (404). Prüfe GEMINI_MODEL in .env (Standard: gemini-2.5-flash).',
    scanCaptureError: 'Aus der Kamera konnte kein Bild aufgenommen werden.',
    scanFileError: 'Diese Bilddatei konnte nicht gelesen werden.',
    pokedexTitle: 'Kompletter Pokédex',
    discoveredStat: 'Entdeckt',
    totalFeedsStat: 'Gefüttert',
    searchPlaceholder: 'Suche nach Name, # oder Typ (z.B. Sandamer, Eis, 28)...',
    allGens: 'Alle',
    filterAll: 'Alle',
    filterDiscovered: 'Entdeckt',
    filterFed: 'Gefüttert',
    showingCount: (shown, total) => `${shown} von ${total} Pokémon angezeigt`,
    loadMore: (remaining) => `Mehr zeigen (noch ${remaining})`,
    emptySearch: 'Kein Pokémon gefunden. Versuch einen anderen Namen oder eine Nummer!',
    discoveredTag: 'Gefunden',
    fedTag: 'Gefüttert',
    generationLabel: (gen) => `Gen ${gen}`,
    closeLabel: 'Schließen',
    shinyMode: 'Schillernd (Shiny)',
    shinyLabel: 'Shiny',
    normalLabel: 'Normal',
    shinyBadge: 'Shiny',
    filterForms: 'Formen',
    formsLabel: 'Formen',
    normalFormLabel: 'Normal',
    typeSearchHint: 'Mit Regional- und Alternativ-Typ-Formen (Alola, Galar, Hisui, Paldea, Mega).',
    voiceSearchLabel: 'Sprachsuche',
    voiceListening: 'Höre zu...',
    voiceNotSupported: 'Sprachsuche in diesem Browser nicht verfügbar',
    allTypesLabel: 'Alle Typen',
    tapToHear: 'Tippen zum Anhören',
    adventTitle: 'Pokémon-Adventskalender',
    adventSubtitle: 'Öffne jeden Tag ein Türchen für neues Futter in Füttern!',
    unlockedCountLabel: (opened) => `${opened} / 24 Leckereien freigeschaltet`,
    doorLockedHint: (door) => `Türchen ${door} öffnet sich am ${door}. Dez!`,
    doorUnlockedBanner: (door, treatName) => `Türchen ${door}: ${treatName} ist jetzt in Füttern!`,
    feedNewTreatBtn: 'Jetzt füttern',
    adventBadgeLabel: 'Tür',
    treeTitle: 'PokéBuddy-Weihnachtsbaum',
    treeSubtitle: 'Ziehe Schmuck bis zum 6. Januar auf den Baum!',
    pickOrnamentHint: 'Auf den Baum ziehen',
    tapTreeHint: 'Schmuck auf den Baum ziehen',
    removeOrnamentHint: 'Schmuck in den Mülleimer ziehen',
    lightsOnBtn: 'Lichter an',
    lightsOffBtn: 'Lichter aus',
    autoDecorateBtn: 'Zauber-Schmuck',
    clearTreeBtn: 'Leer',
    trashBinLabel: 'Wegwerfen',
    musicOn: 'Musik an',
    musicOff: 'Musik aus',
  },
};
