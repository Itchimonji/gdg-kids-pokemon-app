import type { Lang } from '../types';

export interface Translations {
  appName: string;
  pageTitle: string;
  tagline: string;
  languageLabel: string;
  tabFeed: string;
  tabScan: string;
  tabPokedex: string;
  tabQuiz: string;
  tabPlay: string;
  tabAdvent: string;
  tabTree: string;
  tabLabyrinth: string;
  soundOn: string;
  soundOff: string;
  speakName: string;
  // Feed View
  buddyStripTitle: string;
  removeBuddyLabel: (name: string) => string;
  confirmRemoveBuddyTitle: (name: string) => string;
  confirmRemoveBuddyBody: string;
  cancelBtn: string;
  confirmRemoveBtn: string;
  removedBuddyToast: (name: string) => string;
  undoBtn: string;
  treatsFilterAll: string;
  treatsFilterStandard: string;
  treatsFilterAdvent: string;
  dropTreatHint: string;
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
  voiceNoSpeechHint: string;
  voiceDeniedHint: string;
  clearSearchLabel: string;
  clearAllBtn: string;
  showFiltersBtn: string;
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
  // Quiz View
  quizTitle: string;
  quizSubtitle: string;
  quizModeSilhouette: string;
  quizModeType: string;
  quizPoolClassic: string;
  quizPoolAll: string;
  quizStreakLabel: string;
  quizBestLabel: string;
  quizScoreLabel: string;
  quizQuestionSilhouette: string;
  quizQuestionType: string;
  quizCorrectBanner: (name: string) => string;
  quizTryAgainHint: string;
  quizNextBtn: string;
  quizReadAllBtn: string;
  quizStopReadingBtn: string;
  quizHintBtn: string;
  quizHintRevealed: string;
  quizTipLetter: (firstLetter: string, length: number) => string;
  quizTipPeek: string;
  quizTipEliminated: string;
  quizStreakRewardBanner: (buddyName: string, level: number) => string;
  // Scanner extras
  flipCamera: string;
  newInPokedexBadge: string;
  capturedPreviewLabel: string;
  // Pokédex extras
  surpriseBtn: string;
  evolutionChainLabel: string;
  // Backup modal
  backupTitle: string;
  backupSubtitle: string;
  exportBackupBtn: string;
  importBackupBtn: string;
  backupExportedMsg: string;
  backupImportedMsg: string;
  backupInvalidMsg: string;
  // Error boundary
  errorBoundaryTitle: string;
  errorBoundaryBody: string;
  errorBoundaryRetry: string;
  // Labyrinth View
  labyrinthTitle: string;
  labyrinthSubtitle: string;
  labyrinthLevelLabel: (level: number) => string;
  labyrinthUnlockedStat: string;
  labyrinthSolvedStat: string;
  labyrinthStepsLabel: string;
  labyrinthBerriesLabel: string;
  labyrinthHintBtn: string;
  labyrinthRestartBtn: string;
  labyrinthNewMazeBtn: string;
  labyrinthControlsHint: string;
  labyrinthWinTitle: (level: number) => string;
  labyrinthWinReward: (pokemonName: string, xp: number) => string;
  labyrinthNextLevelBtn: (nextLevel: number) => string;
  labyrinthPlayAgainBtn: string;
  labyrinthGoFeedBtn: string;
  labyrinthRunnerLabel: string;
  labyrinthExitLabel: string;
  labyrinthAllRunnersBtn: (count: number) => string;
  labyrinthRunnerDialogTitle: string;
  labyrinthScrollLeft: string;
  labyrinthScrollRight: string;
  labyrinthTrapToast: string;
  labyrinthTrapLegend: string;
  labyrinthSearchPlaceholder: string;
  labyrinthScopeBuddies: string;
  labyrinthScopeAll: string;
  // Cloud Sync, Leaderboard & Seasonal Flags (Redis)
  syncSectionTitle: string;
  syncCreateBtn: string;
  syncNowBtn: string;
  syncCodePlaceholder: string;
  syncLoadBtn: string;
  syncCodeLabel: string;
  syncCreatedMsg: (code: string) => string;
  syncSavedMsg: (code: string) => string;
  syncLoadedMsg: (code: string) => string;
  syncErrorMsg: string;
  syncOfflineHint: string;
  leaderboardTitle: string;
  leaderboardOpenLabel: string;
  leaderboardTrainerLabel: string;
  leaderboardTrainerPlaceholder: string;
  leaderboardTabQuiz: string;
  leaderboardTabLevel: string;
  leaderboardTabSteps: string;
  leaderboardEmpty: string;
  leaderboardOffline: string;
  seasonalFlagTitle: string;
  seasonalFlagAuto: string;
  seasonalFlagUpdated: string;
  syncCopyLinkBtn: string;
  syncCopiedMsg: string;
  syncAutoSavedHint: string;
  loadingViewLabel: string;
  leaderboardTabMemory: string;
  // Play Hub & 6 new activities
  playHubTitle: string;
  playHubSubtitle: string;
  playBackBtn: string;
  playCardMemory: string;
  playCardBadges: string;
  playCardBattle: string;
  playCardStory: string;
  playCardDraw: string;
  playCardGifts: string;
  memoryModeClassic: string;
  memoryModeEvo: string;
  memoryFlipsLabel: string;
  memoryBestLabel: string;
  memoryWinTitle: string;
  memoryPlayAgainBtn: string;
  badgesTitle: string;
  badgesSubtitle: string;
  battleTitle: string;
  battlePickMoveHint: string;
  battleSuperEffective: string;
  battleNotEffective: string;
  battleHitText: string;
  battleWinTitle: (name: string) => string;
  battleNextBtn: string;
  storyTitle: string;
  storyPickBuddies: string;
  storyPickPlace: string;
  storyStartBtn: string;
  storyLoadingLabel: string;
  storyPlaceForest: string;
  storyPlaceBeach: string;
  storyPlaceSnow: string;
  storyPlaceCastle: string;
  storyPlayAgainBtn: string;
  drawTitle: string;
  drawTraceToggle: string;
  drawEraserBtn: string;
  drawClearBtn: string;
  drawJudgeBtn: string;
  drawJudgingLabel: string;
  giftTitle: string;
  giftInboxTitle: string;
  giftSendTitle: string;
  giftEmptyInbox: string;
  giftToCodePlaceholder: string;
  giftKindPokemon: string;
  giftKindTreat: string;
  giftSendBtn: string;
  giftSentMsg: string;
  giftClaimedMsg: (label: string) => string;
  giftNeedSyncHint: string;
  giftFromLabel: (name: string) => string;
  giftOfflineMsg: string;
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
    tabQuiz: 'Poké Quiz',
    tabPlay: 'Play',
    tabAdvent: 'Advent Calendar',
    tabTree: 'Christmas Tree',
    tabLabyrinth: 'Labyrinth',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    speakName: 'Say Name',
    buddyStripTitle: 'Your Buddies',
    removeBuddyLabel: (name) => `Remove ${name} from Your Buddies`,
    confirmRemoveBuddyTitle: (name) => `Remove ${name}?`,
    confirmRemoveBuddyBody: 'Their level and Pokédex progress stay safe.',
    cancelBtn: 'Cancel',
    confirmRemoveBtn: 'Remove',
    removedBuddyToast: (name) => `Removed ${name}`,
    undoBtn: 'Undo',
    treatsFilterAll: 'All',
    treatsFilterStandard: 'Classic',
    treatsFilterAdvent: 'Advent',
    dropTreatHint: 'Drop treat here to feed!',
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
      'Gemini model not found (404). Check GEMINI_MODEL in .env (default: gemini-3.5-flash).',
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
    voiceNoSpeechHint: 'Didn’t hear anything — tap the mic and say a Pokémon name!',
    voiceDeniedHint: 'Microphone permission was blocked in the browser.',
    clearSearchLabel: 'Clear search',
    clearAllBtn: 'Clear all',
    showFiltersBtn: 'Show filters',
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
    quizTitle: 'Poké Quiz',
    quizSubtitle: 'Guess the Pokémon by shadow or type!',
    quizModeSilhouette: 'Shadow',
    quizModeType: 'Type',
    quizPoolClassic: 'Favorites',
    quizPoolAll: 'All 1,025',
    quizStreakLabel: 'Streak',
    quizBestLabel: 'Best',
    quizScoreLabel: 'Solved',
    quizQuestionSilhouette: 'Who’s that Pokémon?',
    quizQuestionType: 'Which type is this Pokémon?',
    quizCorrectBanner: (name) => `Awesome! It’s ${name}!`,
    quizTryAgainHint: 'Almost! Try another one!',
    quizNextBtn: 'Next',
    quizReadAllBtn: 'Read All',
    quizStopReadingBtn: 'Stop',
    quizHintBtn: 'Hint',
    quizHintRevealed: 'Type clue:',
    quizTipLetter: (firstLetter, length) => `Starts with “${firstLetter}” (${length} letters)`,
    quizTipPeek: 'Colors revealed a little!',
    quizTipEliminated: '1 wrong answer removed!',
    quizStreakRewardBanner: (buddyName, level) => `5-Streak Bonus! ${buddyName} reached Level ${level}!`,
    flipCamera: 'Flip Camera',
    newInPokedexBadge: 'New in Pokédex!',
    capturedPreviewLabel: 'Captured photo',
    surpriseBtn: 'Surprise',
    evolutionChainLabel: 'Evolutions',
    backupTitle: 'Progress Backup',
    backupSubtitle: 'Save your Pokémon progress to a file or restore an earlier backup.',
    exportBackupBtn: 'Download Backup',
    importBackupBtn: 'Restore Backup',
    backupExportedMsg: 'Backup downloaded!',
    backupImportedMsg: 'Progress restored!',
    backupInvalidMsg: 'Could not read backup file. Please pick a PokéBuddy JSON file.',
    errorBoundaryTitle: 'Oops! Something went wrong.',
    errorBoundaryBody: 'No worries — your Pokémon are safe! Tap below to try again.',
    errorBoundaryRetry: 'Try Again',
    labyrinthTitle: 'Pokémon Labyrinth',
    labyrinthSubtitle: 'Guide your Pokémon through the maze to the exit!',
    labyrinthLevelLabel: (level) => `Level ${level}`,
    labyrinthUnlockedStat: 'Unlocked',
    labyrinthSolvedStat: 'Solved',
    labyrinthStepsLabel: 'Steps',
    labyrinthBerriesLabel: 'Berries',
    labyrinthHintBtn: 'Show Path',
    labyrinthRestartBtn: 'Restart',
    labyrinthNewMazeBtn: 'New Maze',
    labyrinthControlsHint: 'Arrow keys, swipe, tap path, or D-pad!',
    labyrinthWinTitle: (level) => `Level ${level} Complete!`,
    labyrinthWinReward: (pokemonName, xp) => `${pokemonName} found the exit! +${xp} XP`,
    labyrinthNextLevelBtn: (nextLevel) => `Level ${nextLevel}`,
    labyrinthPlayAgainBtn: 'Play Again',
    labyrinthGoFeedBtn: 'Feed Buddy',
    labyrinthRunnerLabel: 'Runner',
    labyrinthExitLabel: 'Exit',
    labyrinthAllRunnersBtn: (count) => `All (${count})`,
    labyrinthRunnerDialogTitle: 'Pick Your Runner',
    labyrinthScrollLeft: 'Scroll left',
    labyrinthScrollRight: 'Scroll right',
    labyrinthTrapToast: 'Oh no! A trap! Back to start — new maze!',
    labyrinthTrapLegend: 'Watch out for berries on a black podium!',
    labyrinthSearchPlaceholder: 'Search Pokémon by name or #...',
    labyrinthScopeBuddies: 'Buddies',
    labyrinthScopeAll: 'All',
    syncSectionTitle: 'Cloud Sync (Redis)',
    syncCreateBtn: 'Create Sync Code',
    syncNowBtn: 'Sync Now',
    syncCodePlaceholder: 'e.g. PIKA-4821',
    syncLoadBtn: 'Load',
    syncCodeLabel: 'Your Sync Code',
    syncCreatedMsg: (code) => `Sync code ready: ${code}`,
    syncSavedMsg: (code) => `Synced to ${code}!`,
    syncLoadedMsg: (code) => `Loaded progress from ${code}!`,
    syncErrorMsg: 'Could not sync right now. Check the code and connection.',
    syncOfflineHint: 'Redis is not connected — use file backup below.',
    leaderboardTitle: 'Leaderboard',
    leaderboardOpenLabel: 'Leaderboard',
    leaderboardTrainerLabel: 'Trainer Name',
    leaderboardTrainerPlaceholder: 'Your name',
    leaderboardTabQuiz: 'Quiz Streak',
    leaderboardTabLevel: 'Labyrinth Level',
    leaderboardTabSteps: 'Fewest Steps',
    leaderboardEmpty: 'No scores yet — play to take #1!',
    leaderboardOffline: 'Connect Redis to enable shared family & workshop leaderboards.',
    seasonalFlagTitle: 'Live Seasonal Mode',
    seasonalFlagAuto: 'Auto',
    seasonalFlagUpdated: 'Seasonal mode updated!',
    syncCopyLinkBtn: 'Copy Sync Link',
    syncCopiedMsg: 'Sync link copied!',
    syncAutoSavedHint: 'Auto-sync active',
    loadingViewLabel: 'Loading...',
    leaderboardTabMemory: 'Memory Flips',
    playHubTitle: 'Play Hub',
    playHubSubtitle: 'Pick a game or creative adventure!',
    playBackBtn: 'Back',
    playCardMemory: 'Memory',
    playCardBadges: 'Badges',
    playCardBattle: 'Type Arena',
    playCardStory: 'Storytime',
    playCardDraw: 'Draw Studio',
    playCardGifts: 'Gift Box',
    memoryModeClassic: 'Pairs',
    memoryModeEvo: 'Evolutions',
    memoryFlipsLabel: 'Flips',
    memoryBestLabel: 'Best',
    memoryWinTitle: 'You matched them all!',
    memoryPlayAgainBtn: 'Play Again',
    badgesTitle: 'Gym Badges & Stickers',
    badgesSubtitle: 'Collect sparkling badges by playing!',
    battleTitle: 'Type Arena',
    battlePickMoveHint: 'Tap an elemental attack!',
    battleSuperEffective: 'Super effective!',
    battleNotEffective: 'Not very strong!',
    battleHitText: 'Nice hit!',
    battleWinTitle: (name) => `You befriended ${name}!`,
    battleNextBtn: 'Next Opponent',
    storyTitle: 'Gemini Storytime',
    storyPickBuddies: 'Pick 1–2 heroes',
    storyPickPlace: 'Pick a place',
    storyStartBtn: 'Start Story!',
    storyLoadingLabel: 'Writing magic story...',
    storyPlaceForest: 'Forest',
    storyPlaceBeach: 'Beach',
    storyPlaceSnow: 'Snow',
    storyPlaceCastle: 'Castle',
    storyPlayAgainBtn: 'New Story',
    drawTitle: 'Drawing Studio',
    drawTraceToggle: 'Trace Buddy',
    drawEraserBtn: 'Eraser',
    drawClearBtn: 'Clear',
    drawJudgeBtn: 'Magic Check!',
    drawJudgingLabel: 'Gemini is admiring your art...',
    giftTitle: 'Gift Box',
    giftInboxTitle: 'Your Gifts',
    giftSendTitle: 'Send a Gift',
    giftEmptyInbox: 'No gifts waiting yet!',
    giftToCodePlaceholder: 'Friend code (e.g. PIKA-4821)',
    giftKindPokemon: 'Pokémon',
    giftKindTreat: 'Treat',
    giftSendBtn: 'Send Gift',
    giftSentMsg: 'Gift sent!',
    giftClaimedMsg: (label) => `You got ${label}!`,
    giftNeedSyncHint: 'Create a Sync Code first to receive gifts!',
    giftFromLabel: (name) => `From ${name}`,
    giftOfflineMsg: 'Connect Redis to send and receive gifts.',
  },
  de: {
    appName: 'PokéBuddy',
    pageTitle: 'PokéBuddy — Pokémon-App für Kinder',
    tagline: 'Scannen, Füttern & alle 1.025 Pokémon sammeln!',
    languageLabel: 'Sprache',
    tabFeed: 'Füttern',
    tabScan: 'Kamera-Scan',
    tabPokedex: 'Pokédex',
    tabQuiz: 'Poké-Quiz',
    tabPlay: 'Spielen',
    tabAdvent: 'Adventskalender',
    tabTree: 'Weihnachtsbaum',
    tabLabyrinth: 'Labyrinth',
    soundOn: 'Ton an',
    soundOff: 'Stumm',
    speakName: 'Vorlesen',
    buddyStripTitle: 'Deine Freunde',
    removeBuddyLabel: (name) => `${name} aus Deine Freunde entfernen`,
    confirmRemoveBuddyTitle: (name) => `${name} entfernen?`,
    confirmRemoveBuddyBody: 'Level und Pokédex-Fortschritt bleiben gespeichert.',
    cancelBtn: 'Abbrechen',
    confirmRemoveBtn: 'Entfernen',
    removedBuddyToast: (name) => `${name} entfernt`,
    undoBtn: 'Rückgängig',
    treatsFilterAll: 'Alle',
    treatsFilterStandard: 'Standard',
    treatsFilterAdvent: 'Advent',
    dropTreatHint: 'Futter hier fallen lassen!',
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
      'Gemini-Modell nicht gefunden (404). Prüfe GEMINI_MODEL in .env (Standard: gemini-3.5-flash).',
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
    voiceNoSpeechHint: 'Nichts gehört — tippe aufs Mikrofon und sag einen Pokémon-Namen!',
    voiceDeniedHint: 'Mikrofon-Zugriff wurde im Browser blockiert.',
    clearSearchLabel: 'Suche leeren',
    clearAllBtn: 'Alles löschen',
    showFiltersBtn: 'Filter anzeigen',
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
    quizTitle: 'Poké-Quiz',
    quizSubtitle: 'Errate das Pokémon an Schatten oder Typ!',
    quizModeSilhouette: 'Schatten',
    quizModeType: 'Typ',
    quizPoolClassic: 'Bekannte',
    quizPoolAll: 'Alle 1.025',
    quizStreakLabel: 'Serie',
    quizBestLabel: 'Rekord',
    quizScoreLabel: 'Gelöst',
    quizQuestionSilhouette: 'Welches Pokémon ist das?',
    quizQuestionType: 'Welchen Typ hat dieses Pokémon?',
    quizCorrectBanner: (name) => `Super! Das ist ${name}!`,
    quizTryAgainHint: 'Fast! Versuch ein anderes!',
    quizNextBtn: 'Weiter',
    quizReadAllBtn: 'Alles vorlesen',
    quizStopReadingBtn: 'Stopp',
    quizHintBtn: 'Tipp',
    quizHintRevealed: 'Typ-Tipp:',
    quizTipLetter: (firstLetter, length) => `Beginnt mit „${firstLetter}“ (${length} Buchstaben)`,
    quizTipPeek: 'Farben schimmern durch!',
    quizTipEliminated: '1 falsche Antwort entfernt!',
    quizStreakRewardBanner: (buddyName, level) => `5er-Serie! ${buddyName} ist jetzt Level ${level}!`,
    flipCamera: 'Kamera drehen',
    newInPokedexBadge: 'Neu im Pokédex!',
    capturedPreviewLabel: 'Aufgenommenes Foto',
    surpriseBtn: 'Zufall',
    evolutionChainLabel: 'Entwicklungen',
    backupTitle: 'Fortschritt sichern',
    backupSubtitle: 'Speichere deinen Pokémon-Fortschritt als Datei oder lade eine Sicherung.',
    exportBackupBtn: 'Sicherung speichern',
    importBackupBtn: 'Sicherung laden',
    backupExportedMsg: 'Sicherung heruntergeladen!',
    backupImportedMsg: 'Fortschritt wiederhergestellt!',
    backupInvalidMsg: 'Datei ungültig. Bitte wähle eine PokéBuddy-Sicherungsdatei.',
    errorBoundaryTitle: 'Hoppla! Etwas ist schiefgelaufen.',
    errorBoundaryBody: 'Keine Sorge — deine Pokémon sind sicher! Tippe unten zum Neu laden.',
    errorBoundaryRetry: 'Nochmal versuchen',
    labyrinthTitle: 'Pokémon-Labyrinth',
    labyrinthSubtitle: 'Führe dein Pokémon durch das Labyrinth zum Ziel!',
    labyrinthLevelLabel: (level) => `Level ${level}`,
    labyrinthUnlockedStat: 'Freigeschaltet',
    labyrinthSolvedStat: 'Gelöst',
    labyrinthStepsLabel: 'Schritte',
    labyrinthBerriesLabel: 'Beeren',
    labyrinthHintBtn: 'Weg-Tipp',
    labyrinthRestartBtn: 'Neu starten',
    labyrinthNewMazeBtn: 'Neues Labyrinth',
    labyrinthControlsHint: 'Pfeiltasten, Wischen, Tippen oder Steuerkreuz!',
    labyrinthWinTitle: (level) => `Level ${level} geschafft!`,
    labyrinthWinReward: (pokemonName, xp) => `${pokemonName} hat das Ziel gefunden! +${xp} EP`,
    labyrinthNextLevelBtn: (nextLevel) => `Level ${nextLevel}`,
    labyrinthPlayAgainBtn: 'Nochmal',
    labyrinthGoFeedBtn: 'Füttern',
    labyrinthRunnerLabel: 'Läufer',
    labyrinthExitLabel: 'Ziel',
    labyrinthAllRunnersBtn: (count) => `Alle (${count})`,
    labyrinthRunnerDialogTitle: 'Wähle deinen Läufer',
    labyrinthScrollLeft: 'Nach links scrollen',
    labyrinthScrollRight: 'Nach rechts scrollen',
    labyrinthTrapToast: 'Oh nein! Eine Falle! Zurück zum Start — neues Labyrinth!',
    labyrinthTrapLegend: 'Achtung vor Beeren auf einem schwarzen Podest!',
    labyrinthSearchPlaceholder: 'Pokémon suchen (Name oder #)...',
    labyrinthScopeBuddies: 'Freunde',
    labyrinthScopeAll: 'Alle',
    syncSectionTitle: 'Cloud-Sync (Redis)',
    syncCreateBtn: 'Sync-Code erstellen',
    syncNowBtn: 'Jetzt syncen',
    syncCodePlaceholder: 'z.B. PIKA-4821',
    syncLoadBtn: 'Laden',
    syncCodeLabel: 'Dein Sync-Code',
    syncCreatedMsg: (code) => `Sync-Code bereit: ${code}`,
    syncSavedMsg: (code) => `Gespeichert unter ${code}!`,
    syncLoadedMsg: (code) => `Fortschritt von ${code} geladen!`,
    syncErrorMsg: 'Sync gerade nicht möglich. Prüfe Code und Verbindung.',
    syncOfflineHint: 'Redis nicht verbunden — nutze die Datei-Sicherung unten.',
    leaderboardTitle: 'Bestenliste',
    leaderboardOpenLabel: 'Bestenliste',
    leaderboardTrainerLabel: 'Trainer-Name',
    leaderboardTrainerPlaceholder: 'Dein Name',
    leaderboardTabQuiz: 'Quiz-Serie',
    leaderboardTabLevel: 'Labyrinth-Level',
    leaderboardTabSteps: 'Wenigste Schritte',
    leaderboardEmpty: 'Noch keine Rekorde — spiel los für Platz 1!',
    leaderboardOffline: 'Verbinde Redis für gemeinsame Familien- & Workshop-Bestenlisten.',
    seasonalFlagTitle: 'Saison-Modus (Live)',
    seasonalFlagAuto: 'Auto',
    seasonalFlagUpdated: 'Saison-Modus aktualisiert!',
    syncCopyLinkBtn: 'Sync-Link kopieren',
    syncCopiedMsg: 'Sync-Link kopiert!',
    syncAutoSavedHint: 'Auto-Sync aktiv',
    loadingViewLabel: 'Lädt...',
    leaderboardTabMemory: 'Memory-Züge',
    playHubTitle: 'Spiele-Welt',
    playHubSubtitle: 'Such dir ein Spiel oder Abenteuer aus!',
    playBackBtn: 'Zurück',
    playCardMemory: 'Memory',
    playCardBadges: 'Orden',
    playCardBattle: 'Typen-Arena',
    playCardStory: 'Geschichten',
    playCardDraw: 'Mal-Studio',
    playCardGifts: 'Geschenke',
    memoryModeClassic: 'Paare',
    memoryModeEvo: 'Entwicklung',
    memoryFlipsLabel: 'Züge',
    memoryBestLabel: 'Rekord',
    memoryWinTitle: 'Alle Paare gefunden!',
    memoryPlayAgainBtn: 'Nochmal',
    badgesTitle: 'Orden & Sticker-Album',
    badgesSubtitle: 'Sammle funkelnde Orden beim Spielen!',
    battleTitle: 'Typen-Arena',
    battlePickMoveHint: 'Tippe auf eine Attacke!',
    battleSuperEffective: 'Sehr effektiv!',
    battleNotEffective: 'Nicht sehr stark!',
    battleHitText: 'Guter Treffer!',
    battleWinTitle: (name) => `${name} ist jetzt dein Freund!`,
    battleNextBtn: 'Nächster Gegner',
    storyTitle: 'Gemini-Geschichten',
    storyPickBuddies: 'Wähle 1–2 Helden',
    storyPickPlace: 'Wähle einen Ort',
    storyStartBtn: 'Geschichte starten!',
    storyLoadingLabel: 'Erfinde eine Geschichte...',
    storyPlaceForest: 'Wald',
    storyPlaceBeach: 'Strand',
    storyPlaceSnow: 'Schnee',
    storyPlaceCastle: 'Schloss',
    storyPlayAgainBtn: 'Neue Geschichte',
    drawTitle: 'Mal-Studio',
    drawTraceToggle: 'Vorlage',
    drawEraserBtn: 'Radierer',
    drawClearBtn: 'Leer',
    drawJudgeBtn: 'Zauber-Check!',
    drawJudgingLabel: 'Gemini bewundert dein Bild...',
    giftTitle: 'Geschenke-Box',
    giftInboxTitle: 'Deine Geschenke',
    giftSendTitle: 'Geschenk senden',
    giftEmptyInbox: 'Noch keine Geschenke da!',
    giftToCodePlaceholder: 'Freunde-Code (z.B. PIKA-4821)',
    giftKindPokemon: 'Pokémon',
    giftKindTreat: 'Futter',
    giftSendBtn: 'Senden',
    giftSentMsg: 'Geschenk verschickt!',
    giftClaimedMsg: (label) => `Du hast ${label} bekommen!`,
    giftNeedSyncHint: 'Erstelle zuerst einen Sync-Code für Geschenke!',
    giftFromLabel: (name) => `Von ${name}`,
    giftOfflineMsg: 'Verbinde Redis zum Verschenken.',
  },
};
