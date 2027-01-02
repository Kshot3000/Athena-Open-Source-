import { RegExp } from "./kept-pattern.mjs";
import { later, readSoon } from "./later.mjs";
import { getUpdateCapability } from "./update-bridge.js";
import { deviceStorage, onSaving } from "./device-storage.mjs";
import { createNoRoom, unkept } from "./no-room.mjs";
import { manualDialog } from "./manual-tools.mjs";
import { mountPhotos, photoAccess } from "./photo-view.mjs";
import { parseScreenRequest, screenBlind, screenFile, SCREEN_ELSEWHERE } from "./screen-source.mjs";
import { PHOTO_TOKENS, isWhole, needsWords, photoBlind, photoFrom, readPhoto, wholePhoto, withPhoto, wordsFor } from "./photo-ask.mjs";
import { micMotion, meter } from "./portrait-audio.mjs";
import { availableTools } from "./tool-library.mjs";
import { createDesk, createPacks, mountPacks, packReady, sizeText } from "./packs.mjs";
import { mountModels } from "./models-page.mjs";
import { researchFeed, pcState, pcVolume, openSettingsPage, nowFeed, lawFeed, lawKeyCall, readWebPage, jobReadyNotice, watchNotice, readSiteMap, readSitePage, siteCall, connectionCall, addonFetch, homeCall, calendarCall, mailCall, searchKeyCall, nativeAvailable, modelForPlatform, getQwenStatus, startQwen, stopQwen, cancelQwen, chatWithQwenStream, sharedFolders, shareFolder, writableFolders, shareFolderForWriting, unshareFolders, pcFolders, allowPcFolders, agentInvoke, prepareRecentMessages, validateRequest, runModelAction, recapConversation, scheduleReminderNotices, setReminderNoticesEnabled, historyTokenBudget, prepareQwen, listPcModels, addHubModel, hubSizes, removeHubModel, searchHub, choosePcModelFile, forgetPcModelFile, onlineVisits, clearOnlineVisits, stayOffline, forgetNative, openWebPage, setTextSize } from "./model-bridge.js";
import { createAccess, parseAccessRequest } from "./access.mjs";
import { createBackup, parseBackupRequest } from "./locked-backup.mjs";
import { OWNER, who } from "./who.mjs";
import { LANGUAGES, LOCALE, createLanguagePage, createTongues, inLanguage, inTongue, language, languageOf, openByName, ownWords as findingWords, quoted as asQuoted, readyAnswer, replyLanguage, setWords, startLanguage } from "./language.mjs";
import { BRAIN_ASKED, CHILD_ANSWER, CHILD_SCREENS, closeForChild, createProfiles, parseProfileRequest } from "./profiles-view.mjs";
import { KEPT, beginForgetting, countKept, finishForgetting, onlineAnswer, parseForgetKind, parsePrivacyRequest } from "./privacy.mjs";
import { createPrivacy } from "./privacy-view.mjs";
import { RECAP_RESERVE_TOKENS, recapPlan, applyRecap, validRecap, recapNotice } from "./conversation-recap.mjs";
import { observeAthenaClip, loadVoiceSettings, playClip, saveVoiceSettings, speechText, stopClip } from "./voice.mjs";
import { REASONING_LABELS, forgetReasoningPick, loadReasoningSettings, reasoningPicked, saveReasoningSettings } from "./reasoning.mjs";
import { saidLast } from "./jokes.mjs";
import { addsToTalk, asksForAView, asksForIdeas, asksForWords, asksOwnLife, dressingFor, justTalking, leansBack, onlyDoubts, onlyTold, thinkingFor, withAddedNote, withLossNote, withTalkNote } from "./just-talk.mjs";
import { progressFor } from "./chat-progress.mjs";
import { loadToolPermissions, saveToolPermissions } from "./tool-layer.mjs";
import { drawPermissions } from "./permission-rows.mjs";
import { activeModelIdFor, catalogView, bestBrain, isUncensored, withOwnModel, withPhoneChoices, BIG_MODEL_ID, BRAINS, OWN_MODEL_ID, OWN_MODEL_NAME, LITE_MODEL_ID, PC_MODEL_IDS, PRODUCT_MODEL_ID } from "./model-catalog.mjs";
import { planModelAction } from "./model-manage.mjs";
import { findConversationMatches } from "./conversation-search.mjs";
import { parseWorldRequest, sourcesAllowed } from "./world-brief.mjs";
import { createOlympus } from "./olympus.mjs";
import { SAYINGS, dayWords } from "./find-things.mjs";
import { orbsOf } from "./light-trails.mjs";
import { GRAPHICS, GRAPHICS_KEY, heroFrameRate, paceViews, strongCard, viewFrameRate } from "./pace.mjs";
import { PC_ONLY_WORDS, TOO_HEAVY, TOO_HEAVY_WORDS } from "./light.mjs";
import { BESIDE, DRAWER, frameViews } from "./view-frame.mjs";
import { createFlight } from "./flight.mjs";
import { createEar } from "./voice-capture.mjs";
import { VOICE_IN_MEASUREMENTS, voiceInEngineChoice, voiceInPresenceActivity, voiceInSessionPlan, voiceInTranscript, voiceInTransition } from "./voice-in.mjs";
import { approvalAnswer, createHandsFree, isStop, saveWakeWord, wakeWordOn, withoutName } from "./hands-free.mjs";
import { createGrowingPlan, learnPace, nextSpeechChunk, speechBargeIn, speechChunkPlan, speechListenLabel, speechPlace, speechStreamPresenceActivity, speechStreamTransition } from "./speech-stream.mjs";
import { createReadAlong, lettersBefore } from "./read-along.mjs";
import { visionCommentPlan, visionFrameCheck, visionLookPlan, visionLookPresenceActivity, visionLookTransition } from "./vision-look.mjs";
import { gateToolCall } from "./tool-layer.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { MEMORY_LIMITS, notesBack, looksSecret, normaliseNote, loadMemory, saveMemory, parseMemoryCommand, planForget, planForgetAll, recallReply, memoryPromptNotes, nearestNote, noteFromChat, planForgetLast, planForgetNotes, NOTHING_TO_KEEP } from "./athena-memory.mjs";
import { createMeaning } from "./meaning.mjs";
import { EARLIER_RESERVE_TOKENS, chatsMentioning, earlierStatements, loadEarlierSettings, pickEarlier, steadyEarlier, promptBytes, saveEarlierSettings, statementDate, usedEarlier } from "./earlier-chats.mjs";
import { createMemoryView } from "./memory-view.mjs";
import { noteFollow } from "./note-asks.mjs";
import { keepsOffer, saysYes, yesMeansKeep } from "./note-say.mjs";
import { findNotes, noteMeant, noteNews, notesWith, planNoteChange, replaceNote } from "./note-find.mjs";
import { createMemoryShare } from "./memory-share-panel.mjs";
import { asksPcBrain, pcBrainAnswer } from "./pc-brain.mjs";
import { proposeMemory, PROPOSAL_LABELS } from "./memory-proposals.mjs";
import { toldBesides } from "./memory-proposals.mjs";
import { loadConversations, saveConversations, savedHistoryBlocker, keepConversationsEnabled, setKeepConversations } from "./conversation-store.mjs";
import { conversationTitle, givenTitle, chatName } from "./chat-title.mjs";
import { greetingPlan, ownerNameFromNotes, loadLastSeen, saveLastSeen, momentLabel } from "./athena-greeting.mjs";
import { splitAsks } from "./two-asks.mjs";
import { timersApart } from "./timer-words.mjs";
import { timesApart } from "./times-apart.mjs";
import { afterRoutine, changeRoutine, endRoutine, missingThing, parseRoutineCommand, repeatThat, planRoutine, pickRoutine, routineListReply, routineLine, routineNotices, whenWords, whatWords, nextTimes, retime, loadRoutines, saveRoutines } from "./routines.mjs";
import { datesHeard, isClock, isDay } from "./reminder-times.mjs";
import { createRoutineRunner } from "./routine-runner.mjs";
import { isPrivate, openFollowUps, briefPlan, remindersToday, dayKey, loadBriefDay, saveBriefDay, loadDismissed, saveDismissed } from "./athena-brief.mjs";
import { noticeSchedule, noticeHint, whenLabel, loadNoticeSetting, saveNoticeSetting } from "./reminder-notices.mjs";
import { asksWhatToDo, dueReply, dueRows, followLists, followWords, missReply, missedReply, nearItem, parseDoneAsk, parseDueAsk, remindersReply, whenOfThing } from "./reminder-day.mjs";
import { newWords, parseMendAsk, planOff } from "./reminder-mend.mjs";
import { briefingApart, parseBriefingAsk, planBriefing } from "./briefing-talk.mjs";
import { SNOOZE_MS, TOLD_FOR_MS, afterReply, newDue, parseMoveRequest, planMove, refuseWords, toldText } from "./reminder-moves.mjs";
import { createReminders } from "./reminders-view.mjs";
import { aboutTimer, asksTimeLeft, isKind, parseReminderCommand, planReminder, planCancel, planCancelAll, listReply, kindReply, takeDue, deliveryReply, reminderGreeting, dueLabel, loadReminders, saveReminders } from "./athena-reminders.mjs";
import { resolvePresence, presenceChanged } from "./athena-presence.mjs";
import { HOME_SKY_KEY, createSkiesPage, skyNamed } from "./skies.mjs";
import { HERS, createVoicesPage, voiceOf } from "./her-voices.mjs";
import { readVoiceStatus, voiceEngineFor, voiceSilenceReason, createNeuralPlayer, mouthOpenness } from "./neural-voice.mjs";
import { renderMarkdown, tickTask } from "./markdown.mjs";
import { withThings } from "./things-later.mjs";
import { createDraft } from "./draft-view.mjs";
import { between, warmUp } from "./warm-up.mjs";
import { notAgain } from "./not-again.mjs";
import { asKin, namesOnce } from "./names-once.mjs";
import { namedNote, outdatedNote, saysWho, stillSo, promisedNote } from "./note-truth.mjs";
import { forPicked, newText, readAsk, withPicked } from "./selected.mjs";
import { createAskPart, inQuotes } from "./ask-part.mjs";
import { createOwnWindow } from "./own-window.mjs";
import { createAnswerReady } from "./answer-ready.mjs";
import { answerPlace, keepEarlier, onlyTheAnswer, parseTurnBack, roomFor, turnTo, waysAgain, workedOn } from "./answer-takes.mjs";
import { createQuickAsk, createQuickView, keyWords, parseAnywhereRequest } from "./quick-ask.mjs";
import { createDictation, parseDictateRequest } from "./dictate.mjs";
import { createStay, createStayView, parseStayRequest, stayAnswer } from "./stay.mjs";
import { EDIT_LABELS, beginEdit, editInvolvesCommand, editRetitlesTitle, editableUserIndex, planEditSend } from "./message-edit.mjs";
import { openPicture, otherFile } from "./document-source.mjs";
import { DOCUMENT_ACCEPT, DOCUMENT_LIMITS, readDocument } from "./document-text.mjs";
import { sourceNames } from "./source-names.mjs";
import { sourcesRow, stepWords, webSources, withSources } from "./web-sources.mjs";
import { dressSign, signUrl, stepSign } from "./signs.mjs";
import { describeDocument, documentBudget, nameEnds, documentCard, documentForModel, documentSource, pickPassages, readInParts, readyWords } from "./document-passages.mjs";
import { describeAgentStep, AGENT_TOOL_NAMES, NO_INTERNET, needsInternet, searchHits, agentWindow, canContinueAgent, permissionIdFor, planAgentToolCall, planUndoTidy, prepareAgentStep, runAgentTool } from "./agent-tools.mjs";
import { countReply, doneText, fileThing, findReply, folderChoice, foundCard, parsePcRequest, pcCall, phoneFiles, planPcStep, SHOWN, whereReply } from "./pc-work.mjs";
import { VIEWS, openView } from "./view-tool.mjs";
import { packReply, packsFor, parsePackRequest, shortTitle } from "./pack-ask.mjs";
import { mountAgreement } from "./agreement.mjs";
import { mountFirstRun, whileArriving, isHello, readPc } from "./first-run.mjs";
import { createFirstScene } from "./first-scene.mjs";
import { checkPc } from "./model-bridge.js";
import { linkTimes, mergeRecordings, recordingCard } from "./recording-moments.mjs";
import { replyStats, formatReplyStats } from "./reply-stats.mjs";
import { takesQuickLane, quickLaneStops, loadQuickReplies, saveQuickReplies, quickRepliesHint } from "./quick-lane.mjs";
import { phoneToolIntent } from "./phone-speed.mjs";
import { declinedReply, loadTasks, parseTaskCommand, planForgetTask, planTaskRun, planTeach, saveTasks, stepStopped, stoppedReply, taskListReply, taskReply, taskWindow, unknownTaskReply } from "./taught-tasks.mjs";
import { parsePulseRequest } from "./pulse-rank.mjs";
import { createPageOpener } from "./open-page.mjs";
import { GO_ON, stoppedAnswer, withCutEnd } from "./go-on.mjs";
import { asTyped, wellSpelled } from "./typing.mjs";
import { asSaid } from "./spoken.mjs";
import { plainOrder } from "./run-up.mjs";
import { unknownPlace, whereTo, withoutFillers, withoutRunUp } from "./where-to.mjs";
import { onlyEcho, putHeard } from "./misheard.mjs";
import { parseAppRequest, parsePageRequest, videoSearch } from "./app-asks.mjs";
import { careAbroad, tongueOf } from "./care-abroad.mjs";
import { careAnswer, careNeeded, stillAboutCare, withCareHint } from "./care.mjs";
import { SKY_PLACE_KEY, keptSkyPlace, parseSkyAsk, placeFromZone, skyReminder } from "./sky-math.mjs";
import { parseSkyTalk } from "./sky-words.mjs";
import { parseStationAsk } from "./station-ask.mjs";
import { followTeam, gameLast, parseNowRequest, weatherLast, weatherStays } from "./now-ask.mjs";
import { followWeather } from "./weather-ask.mjs";
import { MONEY, followMoney, homeMoney, moneyLast } from "./money-abroad.mjs";
import { NOW_PLACE_KEY, admitNowPlace, placeLabel } from "./now-feeds.mjs";
import { parseMarketsRequest } from "./markets-ask.mjs";
import { sceneOf } from "./answer-scene.mjs";
import { parseOddsRequest, sumAnswer } from "./odds-ask.mjs";
import { createTones } from "./tones.mjs";
import { createBell, parseStopwatchAsk, planWatch, splitPaused, withPaused } from "./clocks.mjs";
import { createClocks } from "./clocks-view.mjs";
import { remindOffer, takesOffer } from "./remind-offer.mjs";
import { offHere, whenHere } from "./routine-words.mjs";
import { parseMoleculeRequest } from "./molecule-source.mjs";
import { plainView } from "./everyday-asks.mjs";
import { quickNext, rightedAsk, steadOf, turnedTo, weekdayOfThat } from "./quick-next.mjs";
import { plainWish } from "./plain-wish.mjs";
import { thatSaid } from "./that-said.mjs";
import { boardNext, bodyNext, crosswordNext, guessNext, jigsawNext, physicsNext, pressNext, repsNext, skyNext, tunerNext, wallcalNext, watchNext, worldNext } from "./press-next.mjs";
import { parseToldAsk, planTold, toldDays } from "./told.mjs";
import { parseMusicKind, parseMusicRequest } from "./music-source.mjs";
import { parseMusicStop } from "./music-until.mjs";
import { parseMusicTalk, parseMusicWanted, takesYouTube } from "./music-talk.mjs";
import { createMusic } from "./music-view.mjs";
import { parseGraphRequest } from "./graph-things.mjs";
import { readMath } from "./graph-source.mjs";
import { parseChessAsk } from "./chess-review.mjs";
import { chessTalk } from "./chess-source.mjs";
import { parseHandsRequest } from "./hand-source.mjs";
import { createHands } from "./hand-view.mjs";
import { parseSolarRequest } from "./solar-source.mjs";
import { parseUniverseRequest } from "./universe-source.mjs";
import { parsePlacesRequest } from "./places-source.mjs";
import { STOPS, parseBodyRequest } from "./body-source.mjs";
import { parseWaterRequest } from "./water-source.mjs";
import { parsePhysicsRequest } from "./physics-source.mjs";
import { parsePlayRequest, tuneById } from "./instrument-source.mjs";
import { parseWikiRequest } from "./wiki-source.mjs";
import { parseDrawRequest } from "./draw-ask.mjs";
import { parseMapRequest } from "./map-source.mjs";
import { createMap } from "./map-view.mjs";
import { parseRoomRequest } from "./room-source.mjs";
import { olympusState } from "./olympus-state.mjs";
import { plainTrouble, saidByHer, troubleNext } from "./trouble.mjs";
import { asksToMove } from "./picture-source.mjs";
import { KINDS as STUDIO_KINDS, herself, parseStudioRequest } from "./studio-source.mjs";
import { createStudio } from "./studio-view.mjs";
import { parseMeetingRequest } from "./meeting-source.mjs";
import { tellMeeting } from "./meeting-told.mjs";
import { createMeeting } from "./meeting-view.mjs";
import { namedIn, packSound, parseTranslateRequest } from "./translate-source.mjs";
import { clockWords, dayName, dayStart, eventNotices, eventWords, findEvents, fixedReason, freeReply, lookReply, movedTo, nextReply, parseCalendarFollow, parseCalendarRequest, timeWords, within } from "./calendar-source.mjs";
import { about as aboutEvents, aboutReply, edgeReply, hourReply, nextAbout, nextOfAll, lastTimeReply, parseCalendarAsk, parseLastTime, slotsReply, startsAt } from "./calendar-talk.mjs";
import { completeEntry, entryBefore, isPronoun, lacksHour, madeWith, parseEntryAsk } from "./calendar-add.mjs";
import { BACK_LABEL, asksBack, difference, restored } from "./take-back.mjs";
import { changeSteps, changedTime, completeChange, parseChangeAsk, toClear } from "./calendar-change.mjs";
import { createCalendarBook } from "./calendar-book.mjs";
import { LIST_REFUSED, SHOPPING, TODO, answerList, createLists, listGreeting, listsForModel, listSteps, nameFor, packedToo, parseListAsk, parseListRequest, refusal } from "./lists.mjs";
import { askForChange, askForRecipe, asksForRecipe, changesRecipe, dishOf, parseCookRequest, recipeAmong, onlyIngredients, recipeSays, soundAmounts } from "./cook.mjs";
import { createCookView, kitchenLine } from "./cook-view.mjs";
import { ONLINE, PAPER_WAY, askFirst, askForList, fromPaper, linesOf, readBefore, recipeNeeds } from "./list-from-answer.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "./track.mjs";
import { hideSecret, parseQrRequest, qrAnswer } from "./qr-source.mjs";
import { cardAnswer, parseCardRequest } from "./cards-source.mjs";
import { paperFor } from "./paper-size.mjs";
import { parseSongRequest, parseSongbookRequest, songbookAnswer } from "./songbook-source.mjs";
import { codeAnswer, parseCodeRequest } from "./code-read.mjs";
import { guessAnswer, parseGuessRequest } from "./guess-source.mjs";
import { parseSudokuRequest, sudokuAnswer } from "./sudoku-source.mjs";
import { crosswordAnswer, parseCrosswordRequest } from "./crossword-source.mjs";
import { createScores, toyOf } from "./scores-game.mjs";
import { createResume } from "./resume-store.mjs";
import { parseResumeRequest, resumeAnswer } from "./resume-source.mjs";
import { answerResumeTalk, askResume, parseResumeTalk, tellResume, tellsResume } from "./resume-talk.mjs";
import { createInvoices } from "./invoice-store.mjs";
import { answerInvoice, parseInvoiceRequest } from "./invoice-source.mjs";
import { createFlash } from "./flash-store.mjs";
import { answerFlash, parseFlashRequest } from "./flash-talk.mjs";
import { readyName } from "./flash-ready.mjs";
import { answerScore, parseScoreRequest } from "./scores-source.mjs";
import { createWheel } from "./wheel-logic.mjs";
import { parseCardNext, startsOver, parsePosterNext, parseQrNext, qrLook } from "./page-next.mjs";
import { booksNext, graphNext, lessonNext, marketsNext, moleculeNext, parseSudokuNext, priceNext, solarNext } from "./view-next.mjs";
import { hearWheel, offWheel, parseWheelRequest, swapOnWheel, wheelAnswer, wheelTold } from "./wheel-source.mjs";
import { parseRepsRequest, repsAnswer } from "./reps-source.mjs";
import { parseTunerRequest, tunerAnswer } from "./tuner-source.mjs";
import { parseRecorderRequest, recorderAnswer } from "./recorder-source.mjs";
import { answerRecorderTalk, justRecorded, parseRecorderTalk, savedWords } from "./recorder-talk.mjs";
import { createRecordings, createSounds } from "./recorder-store.mjs";
import { metronomeAnswer, parseMetronomeRequest } from "./metronome-source.mjs";
import { kidsAnswer, parseKidsRequest } from "./kids-source.mjs";
import { codingAnswer, parseCodingRequest } from "./coding-source.mjs";
import { isBook } from "./book-file.mjs";
import { askBook, bookAnswer, parseBookRequest } from "./book-source.mjs";
import { createBookFiles, createShelf } from "./book-shelf.mjs";
import { createKeptWork, createWorkFiles } from "./kept-work.mjs";
import { createBooks } from "./book-view.mjs";
import { createCatalog } from "./library-catalog.mjs";
import { libraryAnswer, mayNameBook, parseLibraryRequest, readFamous } from "./library-source.mjs";
import { parseSolitaireRequest, solitaireAnswer } from "./solitaire-source.mjs";
import { answerFamily, parseFamilyRequest } from "./family-source.mjs";
import { createFamily, familyDays } from "./family-tree.mjs";
import { jigsawAnswer, parseJigsawRequest } from "./jigsaw-source.mjs";
import { collageAnswer, parseCollageRequest } from "./collage-source.mjs";
import { parsePosterRequest, posterAnswer } from "./poster-source.mjs";
import { parseWallcalRequest, wallcalAnswer } from "./wallcal-source.mjs";
import { parseRoomTalk, parseRoomplanRequest, roomplanAnswer } from "./roomplan-source.mjs";
import { beatAnswer, parseBeatRequest } from "./beats-source.mjs";
import { createHabits } from "./habits-logic.mjs";
import { answerHabit, parseHabitRequest } from "./habits-source.mjs";
import { bellRule, createBills } from "./bills-logic.mjs";
import { answerBill, parseBillRequest } from "./bills-talk.mjs";
import { billsDue, unknownBill } from "./bills-source.mjs";
import { asksHowLong, howLong, lastScript, parsePrompterRequest, prompterAnswer } from "./prompter-source.mjs";
import { parsePracticeRequest, practiceAnswer } from "./practice-source.mjs";
import { parseProgramsRequest, programsAnswer } from "./programs-source.mjs";
import { movieAnswer, movieNext, parseMovieRequest } from "./movie-source.mjs";
import { readSong } from "./practice-sound.mjs";
import { createStudio as createPieceStudio } from "./music-render.mjs";
import { PIECES, notesOf, pieceById } from "./music-pieces.mjs";
import { pieceWav } from "./movie-logic.mjs";
import { nearAnswer, parseNearRequest } from "./near-source.mjs";
import { parseSheetRequest, sheetAnswer } from "./sheet-source.mjs";
import { sheetKind } from "./sheet-logic.mjs";
import { parseWriterRequest, writerAnswer } from "./writer-source.mjs";
import { parsePasswordRequest, passwordAnswer } from "./password-source.mjs";
import { parseWordRequest, wordAnswer } from "./words-ask.mjs";
import { parseTextWork } from "./text-work.mjs";
import { createBook } from "./words-book.mjs";
import { createWordSounds } from "./words-sound.mjs";
import { formsOf, moreAnswer, wordAloud } from "./words-more.mjs";
import { meansThatPdf, parsePdfRequest, pdfAnswer, pdfFollow, pdfPagesIn } from "./pdf-source.mjs";
import { cutAnswer, parseCutRequest } from "./cut-source.mjs";
import { collageNext, pagesNext, photoNext, scanExtra, scanLook } from "./paper-talk.mjs";
import { parseTextRequest, textAnswer } from "./text-source.mjs";
import { fixAnswer, parseFixRequest } from "./fix-source.mjs";
import { faceAnswer, parseFaceRequest } from "./face-source.mjs";
import { createTextReader, readScale } from "./text-reader.mjs";
import { parseScanRequest, scanAnswer } from "./scan-source.mjs";
import { LIMITS as MAIL_LIMITS, headLine, holdsSecret, ownWords, peopleNamed as mailPeople } from "./mail-source.mjs";
import { CANNOT_WORDS, addressInNotes, inSpan, lettersFrom, lettersWords, parseMailRequest, sendsLetter, signsLetter, sinceText, spanOf, whichShown } from "./mail-talk.mjs";
import { createMailView } from "./mail-view.mjs";
import { dueNow, loadLessons, parseLessonRequest } from "./lessons-source.mjs";
import { HINT_TOKENS, keepsDrawing, parseDiagramRequest, withDiagramHint } from "./diagram-source.mjs";
import { createDiagrams } from "./diagram-view.mjs";
import { finishedReply, gaps, loadJobs, parseJobRequest, saveJobs, statusReply } from "./jobs.mjs";
import { SITE_STORAGE_KEY, decodeSites, encodeSites, parseSiteRequest } from "./site-rules.mjs";
import { answerName, documentFrom, oneMore, onlyTheText, sheetFrom, thenDocument, titleFrom, wantsDocument, wantsSheet } from "./answer-document.mjs";
import { helpsFirst, withFirstHelp } from "./first-help.mjs";
import { fittingMeals, tableRules, withNoteDiet } from "./note-diet.mjs";
import {longAgo,withLongAgo} from "./long-ago.mjs";
import {justTells,plainReply,withoutNote} from "./plain-reply.mjs";
import { withAcheTalk } from "./aches.mjs";
import { withAgain } from "./say-again.mjs";
import { withFaith } from "./faith-note.mjs";
import { firstAidSteps } from "./first-aid.mjs";
import { answersHerself, withEverydayHelp, withDiet, withFixTalk } from "./everyday-help.mjs";
import { withCarried } from "./carried.mjs";
import { followOn } from "./follow-on.mjs";
import { stems } from "./list-words.mjs";
import { beforeBooked, beforeDate, beforeDue, beforeEvent, remindersAlong, thenSaid } from "./before-due.mjs";
import { dayOf } from "./date-sums.mjs";
import { beforeThing } from "./before-thing.mjs";
import { remindAbout } from "./remind-about.mjs";
import { createRecall, recallInto } from "./ask-again.mjs";
import { asksForServings, scaleRecipe } from "./recipe-scale.mjs";
import { parseThisPc, stateReply, volumeReply } from "./this-pc.mjs";
import { PACES, PACE_NAMES, answerSetting, nextPace, paceAt, paceReply, parseSettingAsk } from "./settings-asks.mjs";
import { PHONE_VOLUME, parseSayAloud, parseVoiceAsk } from "./voice-asks.mjs";
import { goesOn, mayGist, mayShare, sharePlan } from "./spoken-share.mjs";
import { GROUPS, TRY, groupOf } from "./groups.mjs";
import { listNode, printPages, printSheet } from "./print-sheet.mjs";
import { copyAnswer, createWays, letterFrom, listPlan, sign, waysFor, waysForChat } from "./answer-keep.mjs";
import { chatDocument, chatNode, inOrder } from "./chat-paper.mjs";
import { byDay, litPieces, newestWords, plainLine, usedLast, watchEdges, whenFull, whenShort } from "./chat-days.mjs";
import { watchMenu } from "./menu-fits.mjs";
import { createHints } from "./hints.mjs";
import { tabForKey } from "./tab-keys.mjs";
import { brainGone, createSelfWake, wakeWords } from "./self-wake.mjs";
import { farFromHome, farNext, howFar, parseFarRequest, wayFromHome, wayIn, withWayHint } from "./how-far.mjs";
import { isOwnSum, withSumHint } from "./own-sum.mjs";
import { takeFileTurn, watchFileButtons } from "./file-turn.mjs";
import { completeOpen, leftOpen, openQuestion, opensTimer } from "./timer-ask.mjs";
import { answerInTongue, reminderInTongue, undoInTongue } from "./reminder-tongues.mjs";
import { dueWords, reminderWords } from "./due-words.mjs";
import { openReminder } from "./remind-ask.mjs";
import { reminderSteps } from "./reminder-steps.mjs";
import { answerTicks, parseTickAsk } from "./tick-ask.mjs";
import { createSearchGate, pageClosed, webSearchUrl } from "./search-service.mjs";
import { createSearchKey } from "./search-key.mjs";
import { parsePastAsk, pastReply } from "./past-asks.mjs";
import { newestReminder, claimReaders, untrueDone, whatIsTrue, withoutAside, withoutSaveLine } from "./true-done.mjs";
import { aboutTheText, askWhatAbout } from "./write-about.mjs";
import { asksForText, storyInParts, withWriteHint } from "./write-it.mjs";
import { openLists, wantsBoxes, withBoxHint } from "./list-repair.mjs";
import { withGreetings } from "./greetings.mjs";
import { createSiteRunner, siteReply } from "./site-runner.mjs";
import { WORKSHOP_STORAGE_KEY, decodeWorkshop, encodeWorkshop, kindOfBlock, parseWorkshopRequest } from "./workshop.mjs";
import { createTester } from "./workshop-sandbox.mjs";
import { createWorkshop, workshopReply } from "./workshop-runner.mjs";
import { CONNECT_STORAGE_KEY, decodeChoices, encodeChoices, parseConnectionRequest } from "./connections.mjs";
import { connectionReply, createConnectionRunner } from "./connection-runner.mjs";
import { createHome } from "./home-control.mjs";
import { parseHomeRequest } from "./home.mjs";
import { parseScreenName } from "./screen-names.mjs";
import { dressPages } from "./dress.mjs";
import { helpReply, parseHelpRequest } from "./what-can-you-do.mjs";
import { createTour, parseTourRequest } from "./tour.mjs";
import { createDrop, kindOf } from "./drop.mjs";
import { BUILTIN_SKILLS, parseSkillRequest, readCustomSkills, skillForModel, skillNow } from "./skill-library.mjs";
import { ADDON_STORAGE_KEY, decodeAddons, encodeAddons, parseAddonRequest, skillDraft } from "./addons.mjs";
import { createAddons } from "./addon-runner.mjs";
import { busyHelpers, teamOf } from "./job-team.mjs";
import { createJobRunner } from "./job-runner.mjs";
import { READ_LIMITS, parseSiteRead, readSite, readWords, siteDocument } from "./site-read.mjs";
import { loadWatches, newsWords, parseWatchRequest, saveWatches, siteOf } from "./watch-source.mjs";
import { createWatchRunner } from "./watch-runner.mjs";
import { goBack, topDialog } from "./phone-back.mjs";
import { typeAtOnce } from "./type-at-once.mjs";
import { pageKeys } from "./page-keys.mjs";

const $ = id => document.getElementById(id);
const body = document.body;
const el = {
  portrait: $("hero-portrait"),
  panel: $("workspace-menu"), sidebarModel: $("sidebar-model"),
  composerModel: $("composer-model"), prompt: $("prompt"), send: $("send-button"),
  cancel: $("cancel-chat"), clear: $("clear-prompt"), form: $("composer"),
  workspace: $("workspace-body"), messages: $("messages"), threads: $("threads"),
  jumpLatest: $("jump-latest"), backdrop: $("menu-backdrop"), main: $("olympus"),
  historyCount: $("history-count"),
  dialog: $("about-dialog"), aboutModel: $("about-model"), menu: $("mobile-menu"),
  find: $("find-conversations"), searchDialog: $("search-dialog"), searchQuery: $("search-query"),
  searchStatus: $("search-status"), searchResults: $("search-results"),
};
// Messages kept from before Athena became the only persona may still carry
// mode "aegis"; they keep his mark.
const portraits = Object.freeze({
  athena: { image:"./assets/goddess/athena-launch.webp?v=235de49a", placeholder:"Ask Athena", glyph:"Α" },
  aegis: { glyph:"⛨" },
});
// LANG-1: from here on every text the page shows is translated as it is drawn.
await startLanguage();
// SAY-ABROAD-1: "setz Milch auf die Einkaufsliste" in English, for the tools that read it; "" in English and for everything else.
let abroad=null;if(language!=="en")import("./say-abroad.mjs").then(read=>{abroad=read;},()=>{});
const sayings=new Map(),inEnglish=content=>{if(!abroad||typeof content!=="string")return "";if(!sayings.has(content)){if(sayings.size>200)sayings.clear();sayings.set(content,abroad.inEnglish(content,language));}return sayings.get(content);},wentOn=new Map(),inAsked=content=>inEnglish(content)||wentOn.get(content)||content;
// PROFILE-1: a child is using her; see profiles-view.mjs.
const childHere = who.active.child;
const platform = /Android/i.test(navigator.userAgent) ? "android" : "windows";
// LIGHT-1: phones draw every view the simple way.
if(platform==="android")document.documentElement.dataset.light="on";
const mayMove=()=>document.documentElement.dataset.motion==="running"&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
// On the chat already, whatever she shows there stays.
// A page opened from the Settings tab leads back to Settings, and its button says so.
frameViews(document,()=>{if($("olympus").dataset.group)olympus.open("chat");},view=>olympus.showView(view?.id),()=>$("olympus").dataset.group==="settings"?"Back to Settings":"",
  createFlight(document,{orb:()=>$("oly-core"),pictures:mayMove,may:()=>mayMove()&&document.documentElement.dataset.light!=="on"}));
const mobileLayout = matchMedia(DRAWER);
const KEEP_ASKED="athena.chats.keepAsked.v1";
// PRIVACY-1: "Delete everything" finishes here, before anything is read back.
try{finishForgetting(deviceStorage(),sessionStorage);}catch{/* Nothing was being deleted. */}
// ATHENA-ALIVE-1: the whole memory load result is kept, not just the
// notes - a load problem (notes screened out or unreadable on disk)
// is surfaced at startup below, never silently forgotten.
const initialMemory=loadMemory(deviceStorage(),screenInput);
// ATHENA-PROACTIVE-1: owner-set reminders, re-screened on load like notes.
const initialReminders=loadReminders(deviceStorage(),screenInput);
// ROUTINE-1: what she does by herself at a set time, checked again on load.
const initialRoutines=loadRoutines();
// TEACH-ONCE-APP-1: tasks the owner taught her, checked again on load.
const initialTasks=loadTasks();
const state = {
  mode:"athena",
  model:{model:modelForPlatform(platform),platform,state:"preview",local_only:true,description:"Looking for her brain…"},
  loading:false,startingModel:false,pendingSend:false,busy:false,threads:[],selectedId:"",seq:0,requestSeq:0,poll:0,lastStatusAt:0,
  progress:null,progressTimer:0,progressFrame:0,shared:[],writeShared:[],pcFolders:[],approval:null,agentCancelled:false,recapping:null,
  aegisBlock:0,aegisReason:"",turnError:"",voiceError:"",hearingError:"",activeTool:null,looking:null,lookedUp:false,
  // APP-CHAT-EDIT-1: the owner's newest message being edited, or null.
  editing:null,
  voice:loadVoiceSettings(),speaking:null,voiceIn:"off",visionLook:"off",
  // HANDS-FREE-1: the owner's wake word setting, and whether it works now.
  wake:wakeWordOn(deviceStorage()),wakeReady:false,
  speechStream:"idle",speechPlan:null,speechIndex:0,speechMessage:null,speechWaits:false,speechLeft:0,
  reasoning:loadReasoningSettings(deviceStorage(),platform==="android"?"phone":"bundled"),
  // QUICK-REPLY-1: the owner's switch, who gives quick replies now, and
  // the brain that has already been made ready.
  quickReplies:loadQuickReplies(deviceStorage()),quickHelper:"off",preparedFor:"",
  toolPermissions:loadToolPermissions(),
  registry:null,
  // APP-PC-MODELS-1: which PC models are on this PC (native report).
  pcModels:[],pc:null,
  // ATHENA-ALIVE-1: owner-asked memory notes, kept-conversation opt-in,
  // and when the app was last open (read once, before this launch
  // overwrites it, so the greeting can say "welcome back" truthfully).
  memory:initialMemory.notes,
  // ATHENA-MEANING-1: what the owner said in chats, ready to be recalled.
  earlier:loadEarlierSettings(),statements:[],
  // ATHENA-ALIVE-1 slice 2: notes the owner turned down this session,
  // so the same proposal is not offered twice. Never persisted.
  declinedProposals:new Set(),
  reminders:initialReminders.reminders,
  tasks:initialTasks.tasks,
  routines:initialRoutines.routines,
  reminderNotices:loadNoticeSetting(),noticesScheduled:null,noticesPermission:null,noticesClosed:false,
  keepConversations:keepConversationsEnabled(),keepAsked:(()=>{try{return deviceStorage()?.getItem(KEEP_ASKED)==="1";}catch{return false;}})(),dropped:null,
  historyProblem:null,
  // Chats too large to save at all, and the ones the owner chose to
  // keep in memory only so the rest can save. Session-only: the
  // exclusion is never stored, so next launch asks again.
  unsavableChatIds:[],memoryOnlyChatIds:new Set(),
  lastSeenAt:loadLastSeen(),
  // ATHENA-PROACTIVE-2: the day of the last daily brief (read once, before
  // this launch records today) and follow-ups the owner dismissed.
  lastBriefDay:loadBriefDay(),followUpsDismissed:loadDismissed(),
  // ATHENA-VOICE-1: her own neural voice, when the native side has it.
  // ATHENA-HEARS-1: whether this device can turn speech into words.
  hearing:{available:false,reason:"Checking for speech recognition on this device…"},
  neuralVoice:{available:false,checking:true,reason:"Checking for Athena's Kokoro voice… She stays silent until it is ready."},neuralFailed:false
};
// Kyle's rule (2026-12-12): Kokoro-82M is the only thing that
// reads Athena's text, PC and phone. No Kokoro means
// silence with the reason shown — never another voice.
const voiceAvailable=()=>state.neuralVoice.available;
// VOICE-WARM-1: her voice is loaded before the first answer that is read aloud,
// so that answer does not wait for it. Asked once; native does nothing after that.
let voiceWarm=false;
function warmVoice(){
  if(voiceWarm||!voiceAvailable()||!nativeAvailable())return;
  voiceWarm=true;
  void globalThis.__TAURI__.core.invoke("athena_voice_warm",{...inVoice()}).catch(()=>{voiceWarm=false;});
}
/** HER-VOICES-1: the voice she speaks in, for the native side. Isabella needs no name there. */
const inVoice=()=>state.voice.who===HERS?{}:{voice:state.voice.who};
let neuralPlayer=null;
const tongues=createTongues((name,args)=>globalThis.__TAURI__.core.invoke(name,args));
// SAY-IN-1: words of another language in an answer of hers, said in that language by the same player.
const saidInTongue=new Map();
const hearWords=audio=>tongues.hear(audio,packSound);
/** VOICE-ASKS-1: the answer that is read at another speed this once: { of, rate }. */
let onceAt=null;
const player=()=>neuralPlayer??=createNeuralPlayer({learn:learnPace,invoke:(command,words)=>{
  const pace=onceAt?.of===state.speechMessage?onceAt.rate:PACES[paceAt(state.voice.rate)],lang=saidInTongue.get(words.text);
  return lang?nativeInvoke("athena_speak_in",{text:words.text,lang,pace,...inVoice()}):tongues.speak(command,{...words,pace,...inVoice()});
}});
// ATHENA-MEANING-1: recall by meaning, read by a small model in the app.
const meaning=createMeaning((c,a)=>globalThis.__TAURI__.core.invoke(c,a),{busy:()=>state.busy});
// ASK-PAPER-1: the same for the passages of a long document in the chat. Only the one in use, and only in memory.
const paperMeaning=createMeaning((c,a)=>globalThis.__TAURI__.core.invoke(c,a),{busy:()=>state.busy});let paperRead=null;
function learnPaper(doc){if(paperRead===doc)return;paperRead=doc;if(!meaning.available||!doc||doc.kind==="sheet"||!readInParts(doc)){void paperMeaning.learn([]);return;}
  void paperMeaning.check().then(there=>{if(there&&paperRead===doc)void paperMeaning.learn(doc.passages.slice(0,MOST_PASSAGES).map(({text})=>text));});}
const MOST_PASSAGES=1200;
let meaningTimer=0;
function syncMeaning(delay=1200){
  clearTimeout(meaningTimer);
  meaningTimer=setTimeout(()=>{
    state.statements=state.earlier.on?earlierStatements(state.threads,screenInput,{aside:state.earlier.aside}):[];
    // TOLD-LIFE-1: what was said is found by its words also where the file for meaning is missing.
    if(meaning.available)void meaning.learn([...state.memory,...state.statements].map(n=>n.text));
  },delay);
}
/** Put aside the chats that mention something she was told to forget. */
function forgetInChats(ids){
  const known=ids.filter(id=>!state.earlier.aside.has(id));
  if(!known.length)return 0;
  known.forEach(id=>state.earlier.aside.add(id));
  state.statements=state.statements.filter(s=>!state.earlier.aside.has(s.threadId));
  saveEarlier();syncMeaning();
  return known.length;
}
/** The chats that are set aside, as they were before a note was forgotten. */
function setAside(ids){
  if(ids.length===state.earlier.aside.size)return;
  state.earlier.aside=new Set(ids);saveEarlier();syncMeaning(0);
}
function saveEarlier(){
  // Ids of chats that no longer exist mean nothing; but an unread store may still hold them.
  if(!state.historyProblem)state.earlier.aside=new Set([...state.earlier.aside].filter(id=>state.threads.some(t=>t.id===id)));
  if(!saveEarlierSettings(state.earlier))info("This device would not save that choice. It lasts until the app closes.");
}
// FAST-START-1: the code of a page is read when the page is first needed (later.mjs), not while the
// home screen is still dark.
const pageTrouble = () => info("This page could not be opened. Close Athena and open her again.");
const pageLater = (load, make, asleep) => later(load, make, asleep, pageTrouble);
// ATHENA-WORLD-1: the World globe. She opens it herself when asked what is
// going on in the world, and speaks only through her own Kokoro voice.
/** Where the owner is, as far as she knows: the place kept for the weather, else (`guess`) the city of the device's time zone. */
function homeTown(){
  let kept=null;try{kept=admitNowPlace(JSON.parse(deviceStorage()?.getItem(NOW_PLACE_KEY)));}catch{/* None kept. */}
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone,city=placeFromZone(zone);
  // A zone the app has no city for comes back as Athens.
  return kept??(city.name==="Athens"&&zone!=="Europe/Athens"?null:{...city,guess:true});
}
const world=pageLater(()=>import("./world-view.mjs"),({createWorld})=>createWorld($("world"), {
  page: url => openPage(url),
  invoke: (name, args) => nativeAvailable()
    ? globalThis.__TAURI__.core.invoke(name, args)
    : Promise.reject(new Error("Live sources need the installed app.")),
  permissions: () => state.toolPermissions,
  storage: deviceStorage,
  screen: screenInput,
  // "Planes near me": the place kept for the weather, else the city of the device's time zone.
  home: homeTown,
  motion: () => !reduceMotion.matches && document.documentElement.dataset.motion !== "paused",
  fahrenheit: () => /-(?:US|LR|BS|KY|PW|FM|MH|PR|GU|VI)\b/.test(navigator.language),
  voice: {
    available: voiceAvailable,
    level: () => neuralPlayer?.level() ?? 0,
    stop: () => neuralPlayer?.stop(),
    speak: async text => {
      const plan = speechChunkPlan({ text, gatePassed: true, persona: "athena" });
      if (!plan.speakable) return false;
      stopSpeech(); stopMic(); stopClip();
      try {
        for (let i = 0; i < plan.chunks.length; i++) {
          worldSaying = plan.chunks.slice(Math.max(0, i - 1), i + 2).map(chunk => chunk.text).join(" ");
          if (!await player().speakChunk(plan.chunks, i)) return false;
        }
        return true;
      } finally { worldSaying = ""; }
    },
  },
  canAsk: () => state.model.state === "ready" && !state.busy,
  turn: () => syncEar(),
  // `text` carries what is on the globe, for the model; the chat shows the question.
  ask: async (text, shown) => {
    const thread = current(), before = thread?.messages.length ?? 0;
    if (!thread) return null;
    if (state.editing) cancelEdit(false);
    // A tool approval is shown in the chat, so the globe steps aside for it.
    const watch = setInterval(() => { if (state.approval && world.isOpen) world.close(); }, 300);
    const draft = el.prompt.value;
    // WORLD-TALK-1: "set a timer for 5 minutes" is for the timer, also when World's field heard it. What no
    // tool takes goes to her model with what is on the globe.
    el.prompt.value = shown; worldFacts = { shown, text };
    worldAsking = true;
    try {
      await sendMessage({ keepDraft: draft });
      // Weather and prices are looked up after the message is sent: wait for the answer, not for "Looking that up…".
      for (let i = 0; i < 100 && LOOKING.test(thread.messages.at(-1)?.content ?? ""); i++) await new Promise(done => setTimeout(done, 200));
    } finally { worldAsking = false; worldFacts = null; clearInterval(watch); }
    const last = thread.messages.at(-1);
    return thread.messages.length > before && last?.role === "assistant" ? speechText(last.content).text : null;
  },
  record: text => {
    // A briefing fills the reply that announced it. One started from the
    // World view itself is written as a full exchange, because the model's
    // history is read in question and answer pairs.
    if (worldReply && worldReply.thread.messages.includes(worldReply.message)) Object.assign(worldReply.message, { content: text, ts: new Date() });
    else {
      const thread = current();
      if (!thread || state.busy) return;
      thread.messages.push({ role: "user", content: "Brief me on the world.", mode: "athena", ts: new Date() },
        { role: "assistant", content: text, mode: "athena", ts: new Date(), source: "world" });
      if (thread.title === "New conversation") thread.title = "Brief me on the world";
    }
    worldReply = null;
    persistConversations(); renderAll(); scrollToLatest();
  },
}),{talking:false,follow:()=>null,allowed:()=>sourcesAllowed(state.toolPermissions["web-fetch"],deviceStorage)});
let worldReply = null, worldFacts = null, worldAsking = false, worldSaying = "";
$("nav-world").addEventListener("click", () => { closeMenu(); void world.open(); });
const hero = $("hero");
let heroVisible = false;
// Sound-reactive motion is local and separate from speech recognition.
const micButton=$("mic-motion");
const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
let hearing=false, clipPlaying=false;
const mic=micMotion({
  request:constraints=>navigator.mediaDevices.getUserMedia(constraints),
  context:()=>new AudioContext(), frame:fn=>requestAnimationFrame(fn), cancel:id=>cancelAnimationFrame(id),
  update(mode,level,note){
    const on=mode!=="off";
    const label=!on?"Mic motion":mode==="pending"?"Cancel mic":mode==="hearing"?"Hearing · Stop":"Mic on · Stop";
    const words=micButton.querySelector(".sidebar-link-label");
    if(setWords(words,label)){
      micButton.setAttribute("aria-pressed",String(on));
    }
    hero.dataset.hearing=String(level);
    if(!voiceLevelFrame){
      hero.dataset.voiceDriven=String(on);
      body.style.setProperty("--athena-voice",String(level));
    }
    syncOlympus();
    if(hearing!==(mode==="hearing")){ hearing=mode==="hearing"; syncPresence(); }
    if(note) info(note);
  }
});
function stopMic(){ if(mic.active)mic.stop(); }
micButton.addEventListener("click",()=>{
  if(mic.active)return stopMic();
  stopTalking();
  if(state.busy||state.speaking||clipPlaying)return info("Wait for Athena to finish before turning on mic motion.");
  if(reduceMotion.matches||document.documentElement.dataset.motion!=="running")return info("Enable motion to use microphone reactions.");
  if(!navigator.mediaDevices?.getUserMedia)return info("Microphone access is unavailable in this build.");
  $("mic-confirm").showModal();
});
$("mic-cancel").addEventListener("click",()=>$("mic-confirm").close());
$("mic-start").addEventListener("click",()=>{
  if(!$("mic-confirm").open)return;
  $("mic-confirm").close();
  if(state.busy||state.speaking||clipPlaying||document.hidden||reduceMotion.matches||
    !document.hasFocus()||document.documentElement.dataset.motion!=="running"){
    info("Return to Athena with motion enabled to use mic motion.");return;
  }
  void mic.start();
});
window.addEventListener("pagehide",()=>{stopMic();stopTalking();ear.close();});
// On a PC her wake word keeps working behind other windows. A phone lets the
// microphone go, and takes it back when the app returns.
const heardInBackground=()=>state.wake&&state.wakeReady&&platform!=="android";
document.addEventListener("visibilitychange",()=>{
  if(document.hidden&&!heardInBackground())stopTalking();
  syncEar();
});
reduceMotion.addEventListener("change",stopMic);
new MutationObserver(()=>{
  if(document.hidden||!document.hasFocus()||document.documentElement.dataset.motion!=="running")stopMic();
}).observe(hero,{attributes:true,attributeFilter:["data-live"]});

let presence = null; // ATHENA-ALIVE-2: last stamped presence (syncPresence)
function syncHeroMotion() {
  if(state.busy||body.classList.contains("menu-open"))stopMic();
  // PHONE-SPEED-1: while the phone model generates, ambient motion
  // holds still so the CPU belongs to inference (functional only;
  // the design itself is untouched and resumes with the answer).
  hero.dataset.live = String(heroVisible && !document.hidden && document.hasFocus() &&
    !(platform==="android"&&state.busy) &&
    !document.querySelector("dialog[open]"));
}
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  syncHeroMotion();
}).observe(hero);
new MutationObserver(syncHeroMotion).observe(body, {
  subtree: true, attributes: true, attributeFilter: ["open", "class"],
});
window.addEventListener("focus", syncHeroMotion);
window.addEventListener("blur", syncHeroMotion);
document.addEventListener("visibilitychange", syncHeroMotion);


const current = () => state.threads.find(t=>t.id===state.selectedId);
const identity = () => Date.now().toString(36) + "-" + (++state.seq);
let syncOlympus=()=>{},quickAsk={waits:false,sync(){},front(){}},dictation={listening:false},kitchen=null,stay={hidden:false,resting:false,quiet:false,gone:null,wake(){},up(){},tell(){}};
// What the line under the Ask bar says now, as it was written here. In another
// language the page shows its translation, so the line itself cannot be asked.
// HINT-OLD-1: a line about one moment ("Wait for the current step to finish.") leaves once it
// could be read, and the answer to the next question takes an older line away. What tells of
// something that still goes on ("Listening…", "Saving is paused") stays.
let hintNow = "", hintAt = 0, askedAt = 0;
const MOMENT = /^(?:A file window is already open|Wait for |Send or clear |Queued message cancelled|Stopped\. |She is still (?:answering|writing)|She is (?:writing down|taking notes)|Finish (?:that|or cancel)|The (?:microphone is in use|translator is using)|That (?:chat is no longer|file has moved|is as many)|There is nothing in this chat|I could not find an app|This (?:tool|control) is unavailable|This device did not allow copying|This file was moved|I can take PDF|Microphone off|Okay\.|Athena (?:no longer has|can now read)|Load her brain first\. Your message|.+ is (?:no longer part of this chat|off\. She answers as usual again)\.)/;
const info = said => {
  const message = plainTrouble(said); // TROUBLE-PLAIN-1
  hintNow = message; hintAt = Date.now(); $("composer-hint").textContent = message; syncOlympus();
  if (MOMENT.test(message)) setTimeout(() => { if (hintNow === message) info(""); }, 6000 + message.length * 50);
};
watchFileButtons(document,info);
// Good news needs no lasting place: it leaves after a moment, unless
// something else was said there meanwhile.
const infoBriefly = message => { info(message); const line = hintNow; setTimeout(() => { if (hintNow === line) info(""); }, 8000); };
// `awake` is for an ask whose answer needs a page itself (`pageLater`); it is false when the owner
// wrote something else or went to another chat meanwhile.
// Her checked answers (first aid, crises, sums and the rest) are 45 files. They are read as soon as
// the home screen stands there, and no question goes on without them: `sendMessage` waits.
const answers = { here: null, coming: null };
const readAnswers = () => answers.coming ??= Promise.all([import("./quick-answers.mjs"), readMath()]).then(([read]) => { answers.here = read; if (current()?.messages.some(m => m.source === "sayin" || !m.source && m.role === "assistant" && /^\*\*[^*\n]+\*\*$/.test(m.content))) renderMessages(); return read; }).catch(error => { answers.coming = null; throw error; });
// MEALS-1: with "my wife hates mushrooms" in her notes, three dishes from a table are the wrong answer.
const parsePieRequest = said => answers.here?.parsePieRequest(said) ?? null;
const parseQuickRequest = (...asked) => { const own = answers.here?.parseQuickRequest(...asked) ?? null; return own?.meal && answers.here.foodNoted(state.memory.map(n => String(n?.text ?? ""))) ? null : own; };
// SAY-LATER-1: a hundred phrases in twelve languages wait until the home screen is there.
const foreignWord = said => answers.here?.foreignWord(said) ?? null, parseSayInRequest = (...asked) => answers.here?.parseSayInRequest(...asked) ?? null, translatesText = said => answers.here?.translatesText(said) ?? false, sayingAloud = (...asked) => answers.here.sayingAloud(...asked), sayingIn = (...asked) => answers.here?.sayingIn(...asked) ?? null, withSayIn = (messages, ...asked) => answers.here?.withSayIn(messages, ...asked) ?? messages;
const parseRealBill = (...asked) => answers.here?.parseRealBill(...asked) ?? null;
const parseWorkoutFollow = (...asked) => answers.here?.parseWorkoutFollow(...asked) ?? null, parseWorkoutRequest = said => answers.here?.parseWorkoutRequest(said) ?? null, workoutAnswer = wish => answers.here.workoutAnswer(wish);
const parseLawRequest = (...asked) => answers.here?.parseLawRequest(...asked) ?? null, topicOf = said => answers.here?.topicOf(said) ?? null;
const askFamily = (...asked) => answers.here?.askFamily(...asked) ?? null;
const askedBefore = said => answers.here?.askedBefore(said) ?? "";
// The steps through her own screens and through Windows are only read out in a chat: they come with the answers.
const parseOwnHowTo = said => answers.here?.parseOwnHowTo(said,{phone:platform==="android",fresh:!current()?.messages.length||!!firstRun?.needed()}) ?? null, parseTalkAsk = said => answers.here?.parseTalkAsk(said) ?? null, parseToolAsk = said => answers.here?.parseToolAsk(said,toolsHere()) ?? null, parseHowTo = said => answers.here?.parseHowTo(said) ?? null, parseOrder = said => answers.here?.parseOrder(said) ?? null, parseSettingsPage = said => answers.here?.parseSettingsPage(said) ?? null, opensThat = said => answers.here?.opensThat(said) ?? false;
let waking = false;
async function haveAnswers(draft) {
  if (waking) return false;
  waking = true;
  try { await readAnswers(); } catch { info("Athena could not read her answers. Close her and open her again."); return false; } finally { waking = false; }
  return el.prompt.value === draft;
}
async function awake(view, thread, draft = el.prompt.value) {
  if (waking) return false;
  waking = true;
  try { await view.ready(); } catch { pageTrouble(); return false; } finally { waking = false; }
  return current() === thread && el.prompt.value === draft;
}
// REFUSED-LINE-1: why something could not be done ("That time has already passed.") is about the
// words that were refused. It leaves when the next message goes out, unless that one is refused too.
let refusedLine = "";
// The line that names the Replay button belongs to the chat it was said in: it
// goes when that chat leaves the screen, where no such button is (REPLAY-LINE-2).
let replayLine = "", readAlong = null, bookAlong = null;
const leftChat = () => { if (replayLine && hintNow === replayLine) { replayLine = ""; info(""); } };
// CHAT-READ-1: an answer is read from its first line. The view follows it only
// until the question reaches the top; from there the owner scrolls.
const endOfChat = () => Math.max(0,el.workspace.scrollHeight-el.workspace.clientHeight);
// How far to scroll for a question to stand at the top. The first one of a chat already does.
const topFor = asked => asked===el.messages.firstElementChild?0:asked.getBoundingClientRect().top-el.workspace.getBoundingClientRect().top+el.workspace.scrollTop-20;
function latestTop(){
  // An empty chat has nothing to measure, and measuring lays the whole screen out.
  if(!el.messages.childElementCount)return 0;
  const asked=[...el.messages.querySelectorAll(".message-user")].at(-1);
  if(!asked)return endOfChat();
  return Math.max(0,Math.min(endOfChat(),topFor(asked)));
}
const nearLatest = () => el.workspace.scrollTop>=latestTop()-32;
let scrolledIn=null;
// When her brain last had something to do (BRAIN-REST-1).
let brainUsed=Date.now();
// STILL-ANSWER-1: a question she writes an answer to goes to the top at once,
// with empty room below it. The answer grows into that room, so no line moves
// while it is being read. The room is as large as it has to be, and no larger.
let writtenTo=null,spare=0;
function keepRoom(){
  const thread=current(),asked=thread?.messages.findLast(m=>m.role==="user");
  if(state.progress&&state.progress.threadId===thread?.id)writtenTo=asked;
  const node=asked&&asked===writtenTo?[...el.messages.querySelectorAll(".message-user")].at(-1):null;
  let need=0;
  if(node){
    need=Math.max(0,Math.ceil(el.workspace.clientHeight-(el.workspace.scrollHeight-spare-topFor(node))));
  }
  if(need===spare)return;
  spare=need;el.messages.style.paddingBottom=spare?`${spare}px`:"";
}
function updateLatestControl(){
  el.jumpLatest.hidden=!el.messages.children.length||endOfChat()-el.workspace.scrollTop<=32;
}
function scrollToLatest(){
  keepRoom();
  // Never back up in the conversation he is reading.
  const top=latestTop();
  if(scrolledIn!==state.selectedId||el.workspace.scrollTop<top) el.workspace.scrollTop=top;
  scrolledIn=state.selectedId;
  showSecond();
  updateLatestControl();
  settleLatest(el.workspace.scrollTop);
}
// SECOND-WORD-1: "I put 2L milk on your shopping list" comes as a message of its own under her answer. On a
// small phone it stood under the edge. It comes into sight once, as far as her answer's first line stays there.
let secondShown="";
function showSecond(){
  const messages=current()?.messages??[],[before,last]=messages.slice(-2),key=`${state.selectedId} ${messages.length}`;
  if(!last||last.role==="user"||before.role==="user"||state.progress||key===secondShown)return;
  secondShown=key;
  const [answer,second]=[...el.messages.querySelectorAll(".message")].slice(-2),box=el.workspace.getBoundingClientRect();if(!second)return;
  const under=Math.min(second.getBoundingClientRect().bottom+12-box.bottom,answer.getBoundingClientRect().top-12-box.top);
  if(under>0)el.workspace.scrollTop+=under;
}
// SCROLL-SETTLE-1: messages out of sight have a guessed height until they are painted, so the end of the
// chat can move once more: on a phone with timers running the newest answer stayed under the edge.
let settling=0;
function settleLatest(at){
  cancelAnimationFrame(settling);
  settling=requestAnimationFrame(()=>{settling=requestAnimationFrame(()=>{
    settling=0;const top=latestTop();
    if(el.workspace.scrollTop<at-1||top<=el.workspace.scrollTop+1)return;
    el.workspace.scrollTop=top;updateLatestControl();
  });});
}
/** What rang stands under the last answer, and that one may be long: it comes into sight by itself. */
function showRung(){
  scrollToLatest();
  const last=[...el.messages.querySelectorAll(".message")].at(-1),under=last?last.getBoundingClientRect().bottom+24-el.workspace.getBoundingClientRect().bottom:0;
  if(under>0){el.workspace.scrollTop+=under;updateLatestControl();}
}

// The owner asked for a chat, so a full-screen view steps aside for it.
const toChat=()=>olympus.open("chat");
const CHATS_SHOWN=60;
// CHATS-STAY-1: the list is asked for with every message, and a row that says the same is kept.
const threadRows=new WeakMap();
function threadRow(t){
  // Until her first answer names it, a chat goes by what the owner asked.
  const name=t.title==="New conversation"?chatName(t.title,t.messages):t.title,chosen=state.selectedId===t.id;
  // An empty conversation is the home screen, not a chat to go back to.
  const empty=!t.messages.length,says=JSON.stringify([name,t.title,chosen,empty,!!t.pinned]),held=threadRows.get(t);
  if(held?.says===says)return held.row;
  const button=document.createElement("button");
  button.type="button";
  button.className="thread" + (chosen?" selected":"");
  button.setAttribute("aria-current",chosen?"page":"false");
  button.hidden=empty;
  const symbol=document.createElement("span");
  symbol.textContent="✧";symbol.setAttribute("aria-hidden","true");
  const label=document.createElement("span");
  label.className="thread-title";label.textContent=name;
  button.append(symbol,label);
  button.addEventListener("click",()=>{
    if(state.busy||state.pendingSend){info("Wait for the current response before changing chats.");return;}
    toChat();selectConversation(t);
  });
  const row=document.createElement("div");row.className="thread-row";row.dataset.chat=t.id;row.hidden=empty;row.append(button);
  if(t.pinned){const pin=sign(document,"pin");pin.classList.add("thread-pin");row.dataset.pinned="true";row.append(pin);}
  row.append(chatMore(t,row));
  threadRows.set(t,{says,row});
  return row;
}
function renderThreads(){
  // The list is looked at with every message; a name being typed stays.
  if(naming&&state.threads.includes(naming.thread)&&el.threads.contains(naming.field))return;
  state.threads=inOrder(state.threads);
  // A chat that began with "hi" takes the name of what it turned out to be about.
  const open=current();
  if(open&&open.title!=="New conversation"&&!state.busy)open.title=chatName(open.title,open.messages);
  setWords(el.historyCount,state.threads.length + (state.threads.length===1?" chat":" chats"));
  // A long history is drawn a piece at a time; Find reaches all of it.
  const shown=Math.max(state.chatsShown??CHATS_SHOWN,state.threads.findIndex(t=>t.id===state.selectedId)+1);
  const list=state.threads.slice(0,shown).map(threadRow);
  if(state.threads.length>shown){
    const more=document.createElement("button");more.type="button";more.className="thread thread-more";more.textContent="Show older chats";
    more.addEventListener("click",()=>{const first=shown;state.chatsShown=shown+100;renderThreads();el.threads.children[first]?.querySelector("button")?.focus();});
    list.push(more);
  }
  if(state.dropped)list.splice(state.dropped.index,0,droppedRow("div"));
  // Only what is new, gone or in another place moves; the row the keyboard is on stays.
  const stay=new Set(list);
  for(const node of [...el.threads.children])if(!stay.has(node))node.remove();
  list.forEach((node,at)=>{if(el.threads.children[at]!==node)el.threads.insertBefore(node,el.threads.children[at]??null);});
  // Whoever has a chat worth keeping is asked once whether to keep them.
  $("keep-ask").hidden=childHere||state.keepConversations||state.keepAsked||!state.threads.some(t=>t.messages.length>1);
}
// TIDY-CHATS-1: one chat can go without all of them. It leaves this device at
// once; Undo lasts a few seconds and brings it back from memory only.
const UNDO_MS=12000;
function deleteButton(t,list){
  const button=document.createElement("button");
  button.type="button";button.className="thread-delete";button.textContent="×";button.title="Delete this chat";
  button.setAttribute("aria-label",`Delete chat: ${t.title}`);
  button.addEventListener("click",()=>{if(deleteConversation(t))list().querySelector(".thread-undo")?.focus();});
  return button;
}
// CHAT-ROW-1: the "…" of a chat, also by the right mouse button, F2 and Delete.
let naming=null;
const chatWays=createWays($("chat-ways"));
function chatMore(t,row){
  const more=document.createElement("button");
  more.type="button";more.className="thread-more-ways";more.append(sign(document,"more"));more.title="Rename, print and more";
  more.setAttribute("aria-label",`More for chat: ${t.title}`);more.setAttribute("aria-haspopup","menu");more.setAttribute("aria-expanded","false");
  const show=()=>chatWays.show(more,waysForChat({pinned:t.pinned,pc:platform!=="android",child:childHere}),way=>useChat(way,t));
  more.addEventListener("click",show);
  row.addEventListener("contextmenu",event=>{if(!event.target.closest("input")){event.preventDefault();show();}});
  row.addEventListener("keydown",event=>{
    if(event.target.closest("input"))return;
    if(event.key==="F2"){event.preventDefault();nameChat(t);}
    else if(event.key==="Delete"&&!childHere){event.preventDefault();useChat("bin",t);}
  });
  return more;
}
const rowOf=t=>[...el.threads.children].find(row=>row.dataset.chat===t.id)??null;
function useChat(way,t){
  if(way==="edit")return nameChat(t);
  if(way==="bin"){if(deleteConversation(t))el.threads.querySelector(".thread-undo")?.focus();return;}
  if(way==="pin"||way==="unpin"){
    if(way==="pin")t.pinned=true;else delete t.pinned;
    chatsChanged();persistConversations();rowOf(t)?.querySelector(".thread").focus({preventScroll:true});rowOf(t)?.scrollIntoView({block:"nearest"});return;
  }
  const said=t.messages.filter(m=>m.content),title=t.title==="New conversation"?chatName(t.title,t.messages):t.title;
  if(!said.length){info("There is nothing in this chat yet.");return;}
  if(way==="print"){requestAnimationFrame(()=>printSheet(title,chatNode(document,said,answer=>renderMarkdown(document,answer),inLanguage("Sources"))));return;}
  if(!studio.take(chatDocument(said,title,inLanguage("Sources")),title))infoBriefly("She is making something in the Studio. Let her finish, or press Stop there.");
}
/** The name in the list becomes a field: Enter keeps it, Esc leaves it as it was. */
function nameChat(t){
  const row=rowOf(t);if(!row||row.hidden)return false;
  const field=document.createElement("input"),before=t.title==="New conversation"?chatName(t.title,t.messages):t.title;
  field.className="thread-name";field.maxLength=80;field.value=before;field.setAttribute("aria-label","Name of this chat");
  naming={thread:t,field};
  const done=keep=>{
    if(naming?.field!==field)return;
    naming=null;const name=givenTitle(field.value),back=document.activeElement===field;
    if(keep&&name&&name!==before){t.title=name;persistConversations();}
    chatsChanged();if(back)rowOf(t)?.querySelector(".thread").focus({preventScroll:true});
  };
  field.addEventListener("keydown",event=>{
    if(event.key==="Enter"&&!event.isComposing){event.preventDefault();done(true);}
    else if(event.key==="Escape"){event.preventDefault();event.stopPropagation();done(false);}
  });
  field.addEventListener("blur",()=>done(true));
  // This row is a field now, so the list makes a new one afterwards.
  threadRows.delete(t);row.replaceChildren(field);row.scrollIntoView({block:"nearest"});field.focus({preventScroll:true});field.select();return true;
}
function droppedRow(tag){
  const row=document.createElement(tag),undo=document.createElement("button");
  row.className="thread-gone";row.append(Object.assign(document.createElement("span"),{textContent:"Chat deleted"}));
  undo.type="button";undo.className="thread-undo";undo.textContent="Undo";undo.addEventListener("click",restoreConversation);
  row.append(undo);return row;
}
function chatsChanged(){renderThreads();if(el.searchDialog.open)renderSearch();}
function deleteConversation(t){
  if(state.busy||state.pendingSend){info("She is still answering. Press Stop first.");return false;}
  const index=state.threads.indexOf(t);if(index<0)return false;
  const open=state.selectedId===t.id,draft=el.prompt.value;
  if(open){stopSpeech();if(state.editing)cancelEdit(false);t.draft=draft;}
  clearTimeout(state.dropped?.timer);
  state.threads.splice(index,1);
  state.dropped={thread:t,index,open,aside:state.earlier.aside.has(t.id),memoryOnly:state.memoryOnlyChatIds.delete(t.id),timer:setTimeout(()=>{state.dropped=null;chatsChanged();},UNDO_MS)};
  state.unsavableChatIds=(state.unsavableChatIds??[]).filter(id=>id!==t.id);
  state.statements=state.statements.filter(s=>s.threadId!==t.id);
  saveEarlier();syncMeaning();
  // Without a chat open the page has nothing to write into.
  if(open){state.selectedId=null;el.prompt.value="";newConversation(false);if(!state.threads.some(x=>x.messages.length))olympus.home();}
  infoBriefly(persistConversations()||"Chat deleted.");
  chatsChanged();
  return true;
}
function restoreConversation(){
  const dropped=state.dropped;if(!dropped||state.busy||state.pendingSend)return;
  clearTimeout(dropped.timer);state.dropped=null;
  state.threads.splice(Math.min(dropped.index+(dropped.open?1:0),state.threads.length),0,dropped.thread);
  if(dropped.aside)state.earlier.aside.add(dropped.thread.id);
  if(dropped.memoryOnly)state.memoryOnlyChatIds.add(dropped.thread.id);
  saveEarlier();syncMeaning();infoBriefly(persistConversations()||"The chat is back.");
  if(dropped.open&&!current()?.messages.length&&!el.prompt.value)selectConversation(dropped.thread);
  chatsChanged();
}

function openSearchResult({thread,messageIndex}){
  if(state.busy||state.pendingSend){el.searchStatus.textContent="Wait for the pending message first.";return;}
  el.searchDialog.close();
  toChat();if(current()!==thread) selectConversation(thread);
  olympus.showTalk();
  if(!el.searchQuery.value.trim()){
    $("conversation").focus({preventScroll:true});
    updateLatestControl();
    return;
  }
  toMessage(messageIndex);
}
/** Goes to one message of the open chat, and lets it glow once. */
function toMessage(index){
  const message=index===null?null:el.messages.children[index];
  if(message){
    message.tabIndex=-1;
    message.focus({preventScroll:true});
    message.scrollIntoView({block:"center",inline:"nearest"});
    glowOnce(message);
  }else{
    el.workspace.scrollTop=0;
    $("conversation").focus({preventScroll:true});
  }
  updateLatestControl();
}
let glowing=0;
function glowOnce(node){
  // One thing glows at a time.
  clearTimeout(glowing);for(const lit of document.querySelectorAll("[data-found]"))delete lit.dataset.found;
  node.dataset.found="";glowing=setTimeout(()=>{delete node.dataset.found;},2400);
}
function renderSearch(){
  const query=el.searchQuery.value.trim(),now=Date.now();
  // CHATS-BY-DAY-1: an empty chat is the home screen, not a chat to go back to.
  const {results,truncated}=query?findConversationMatches(state.threads,query):
    {results:state.threads.filter(thread=>thread.messages.length).map(thread=>({thread,messageIndex:null}))};
  el.searchResults.replaceChildren();
  el.searchResults.hidden=results.length===0;
  el.searchResults.dataset.sorted=query?"found":"days";
  el.searchStatus.textContent=!query?(state.keepConversations?(state.historyProblem?"Saving paused":"Kept on this device"):"Chats clear when the app closes"):
    truncated?`Showing the first ${results.length} matches. Refine your search to see fewer.`:
    results.length?results.length+(results.length===1?" match":" matches"):"No chat has these words.";
  const told=new Set();
  // What was looked for is lit where it stands, as in Find.
  const lit=(node,text)=>{for(const piece of litPieces(text,query)){if(piece.found){const mark=document.createElement("mark");mark.textContent=piece.text;node.append(mark);}else node.append(piece.text);}};
  const row=result=>{
    const t=result.thread,first=!told.has(t);told.add(t);
    const item=document.createElement("li");
    const button=document.createElement("button");
    button.type="button";
    button.className="search-result";
    const title=document.createElement("strong");
    lit(title,t.title==="New conversation"?chatName(t.title,t.messages):t.title);title.translate=false;
    button.append(title);
    // A match says when it was written, a chat when it was used last.
    const at=result.messageIndex===null?usedLast(t):+new Date(t.messages[result.messageIndex].ts)||0;
    if(at){const when=document.createElement("time");when.className="chat-when";when.dateTime=new Date(at).toISOString();when.textContent=whenShort(at,now,LOCALE);when.title=whenFull(at,LOCALE);when.translate=false;button.append(when);}
    if(!query&&t===current())button.setAttribute("aria-current","true");
    const message=result.preview?t.messages[result.messageIndex]:null;
    const said=message?{by:message.role==="user"?"You":message.mode==="aegis"?"Aegis":"Athena",words:plainLine(result.preview,220)}:query?null:newestWords(t);
    if(said){
      const words=document.createElement("span"),by=document.createElement("b"),what=document.createElement("span");
      words.className="chat-words";by.textContent=said.by;lit(what,said.words);what.translate=false;
      words.append(by,what);button.append(words);
    }
    button.addEventListener("click",()=>openSearchResult(result));
    item.append(button);
    if(!childHere&&t.messages.length&&first)item.append(deleteButton(t,()=>el.searchResults));
    return item;
  };
  if(query)for(const result of results)el.searchResults.append(row(result));
  else for(const {name,chats} of byDay(results.map(result=>result.thread),now)){
    const day=document.createElement("li"),words=document.createElement("h3");
    day.className="chat-day";words.textContent=name;day.append(words);el.searchResults.append(day);
    for(const thread of chats)el.searchResults.append(row({thread,messageIndex:null}));
  }
  if(state.dropped){el.searchResults.hidden=false;el.searchResults.prepend(droppedRow("li"));}
  // Beside "3 matches" it would seem to delete those.
  $("delete-chats").hidden=!!query||childHere||!state.threads.some(t=>t.messages.length);
}
function openSearch(query=""){
  // World and the other views stand beside the tabs; only a window on top is in the way.
  if(state.busy||document.querySelector("dialog:modal")) return;
  closeMenu(true);
  el.searchQuery.value=typeof query==="string"?query:"";
  renderSearch();
  el.searchDialog.showModal();
  el.searchQuery.focus();
}

// SMOOTH-CHAT-1: a message that stays the same stays on screen. Rebuilding
// every one for each new question stopped the page for longer the longer the
// chat was. What is written is kept as well: its formulas and coloured code are
// drawn once, and the result of code run in it does not disappear.
const timeOfDay=new Intl.DateTimeFormat(language==="en"?undefined:LOCALE,{hour:"numeric",minute:"2-digit"});
const standing=new WeakMap(),written=new WeakMap();   // message → its article; message → its text
/** SAY-ABROAD-1: an answer of her tools, kept as they wrote it and given in the owner's language. */
const herWords=m=>language==="en"||!m.source||m.role==="user"?m.content:readyAnswer(m.content);
/** SKY-CARD-1: what was asked for this answer, and the lines before it, as planetAnswer wants them. */
const askedFor=m=>{const all=state.threads.find(t=>t.messages.includes(m))?.messages,at=all?.indexOf(m),ask=all?.[at-1];return ask?.role==="user"&&typeof ask.content==="string"?{text:ask.content,earlier:askedUpTo(all,at-1).reverse(),at:Number.isFinite(+new Date(m.ts))?new Date(m.ts):new Date()}:null;};
function messageText(m){
  const kept=written.get(m);
  if(kept?.content===m.content)return kept.text;
  const text=document.createElement("div");text.className="message-content";
  // LANG-1: ready-made answers may be translated; what a model or a person wrote never is.
  if(m.source&&m.role!=="user")text.dataset.local="true";
  // APP-CHAT-MD-1: answers are formatted from Markdown with
  // createElement/textContent only (ui/markdown.mjs); user text stays
  // literal. Nothing is ever interpreted as HTML.
  // A text she changed is the owner's own: it is shown as it will stand there.
  if(m.role==="user"||m.plain) text.textContent=m.content;
  else{text.classList.add("md");text.append(renderMarkdown(document,herWords(m),{onCopy:copyText,onRun:runBlock,onLink:openPage,onTick:(n,done)=>tickIn(m,n,done)}));}
  // What stands on a list is the owner's: "2 pounds of ground beef" came out as "2 pounds von ground beef".
  if(m.source==="list"&&language!=="en")for(const item of text.querySelectorAll("li"))item.translate=false;
  if(m.role!=="user"&&!m.plain)withThings(things=>{things.dressAnswer(text,m.source,inLanguage,{asked:()=>askedFor(m),care:m.care,day:()=>{const up=nowSeen.get(m)?.data?.items?.[0]?.day,hour=new Date(m.ts).getHours();return typeof up==="boolean"?up:!(hour<6||hour>19);},south:()=>keptSkyPlace(deviceStorage).lat<0,face:name=>toyOf(scores.players,name),ask:askNow,opened:name=>READY_TOOLS.find(tool=>tool.name===name)?.target??""});
    // CARD-ARRIVE-1: one that has just come. What to do in an emergency stands there at once.
    if((m.source?m.source!=="care":text.querySelector(".can-list"))&&Date.now()-+new Date(m.ts)<4000)things.arrive(text,m,mayMove);});
  if(m.role==="user"&&Date.now()-+new Date(m.ts)<1200)withThings(things=>things.arrive(text,m,mayMove));
  if(m.source==="mail"&&m.role!=="user")withThings(things=>{const about=mailAbout.get(m);things.dressLetters(text,m.content,about,head=>{if(about.account===mail.account?.id)void mail.show(head);else void mail.open();});});
  // Not kept: a text whose times get linked afterwards, and one that is translated on screen.
  if(!m.source&&!m.recordings?.length)written.set(m,{content:m.content,text});
  return text;
}
// TICK-1: a box ticked in her answer is ticked in what is kept of it, so it is
// still ticked tomorrow, on paper and when she is asked what is left.
function tickIn(m,n,done){
  const thread=state.threads.find(t=>t.messages.includes(m)),content=thread&&tickTask(m.content,n,done);
  if(!content)return false;
  m.content=content;
  // The box already shows it, so what stands on screen stays.
  const text=written.get(m)?.text,node=standing.get(m)?.node,key=node&&messageKey(thread,m);
  if(text)written.set(m,{content,text});
  if(key)standing.set(m,{key,node});
  if(done)tones.play("keep");
  persistConversations();
  return true;
}
/** An order for a reminder that did not come from the Ask bar: one that repeats, or one for a single time. */
function carryOut(order,said,thread,options){
  const routine=parseRoutineCommand(order);
  if(routine)handleRoutineCommand(routine,said,thread,options);
  else handleReminderCommand(parseReminderCommand(order,new Date()),said,thread,options);
}
/** The reminder that fits what the owner just told her, while her own answer to it is the last one. */
function offerUnder(thread,m=thread?.messages.at(-1)){
  const asked=thread?.messages.at(-2);
  return m&&m===thread.messages.at(-1)&&m.role==="assistant"&&m.mode==="athena"&&!m.source&&asked?.role==="user"&&!asked.photo&&!asked.about?remindOffer(asked.content):null;
}
/** What a plain message shows, in one line, or "" when it has parts that can change by themselves. */
function messageKey(thread,m){
  if(m===thread.messages.at(-1)||m===thread.messages[editableUserIndex(thread.messages)]||state.editing?.message===m)return "";
  if(m.photo||m.steps?.length||m.recordings?.length||m.found?.length||m.job||m.documents?.length||m.recalled?.length||m.memoryProposal||m.source)return "";
  return JSON.stringify([m.content,m.ts,m.mode,m.quick,m.stats,answerPlace(m),state.speaking===m||state.speechMessage===m?state.speechStream+(state.speaking===m)+(state.speechLeft>0):""]);
}
function messageNode(thread,m){
  const key=messageKey(thread,m),kept=key&&standing.get(m);
  if(kept?.key===key)return kept.node;
  const node=document.createElement("article");
  node.className="message message-" + (m.role==="user"?"user":m.mode);
  if(state.editing?.message===m)node.classList.add("message-editing");
  const avatar=document.createElement("span");
  avatar.className="message-avatar";avatar.setAttribute("aria-hidden","true");
  avatar.textContent=m.role==="user"?"U":portraits[m.mode]?.glyph||"Α";
  const right=document.createElement("div");right.className="message-body";
  const heading=document.createElement("div");heading.className="message-heading";
  const name=document.createElement("strong");
  name.textContent=m.role==="user"?"You":m.mode==="aegis"?"Aegis":"Athena";
  const time=document.createElement("small");
  time.textContent=timeOfDay.format(m.ts);
  heading.append(name,time);
  // Answers of the app itself do not come from her model, and say so.
  for(const {words,target} of sourceNames(m)){
    const opens=READY_TOOLS.some(tool=>tool.target===target),tag=document.createElement(opens?"button":"span");
    tag.className="message-source";tag.textContent=words;
    if(opens){tag.type="button";tag.title="Open this screen";tag.addEventListener("click",()=>m.list&&lists.open(m.list)?listsView.open(m.list):openAppTarget(target));}
    heading.append(tag);
  }
  const text=messageText(m);
  right.append(heading);
  if(m.about){const quoted=document.createElement("blockquote");quoted.className="message-about";quoted.translate=false;quoted.textContent=m.about.text.slice(0,600);right.append(quoted);}
  if(m.photo){
    const image=document.createElement("img");image.src=m.photo.url;image.className="message-photo";image.alt="Your photo: "+m.photo.name;
    right.append(image);
  }
  if(m.steps?.length) right.append(renderSteps(m.steps,true));
  right.append(text);
  // JARVIS-WATCH-CHAT-1: the lines she read, on the recording's timeline.
  if(m.recordings?.length){
    const cards=m.recordings.map(recording=>({recording,...recordingCard(document,recording,m.content,m.recordings)}));
    linkTimes(document,text,cards);right.append(...cards.map(c=>c.card));
  }
  // PC-WORK-1: the files she found, each with an Open button.
  if(m.found?.length)right.append(foundCard(document,m.found,openFound,{all:m.foundAll,opened:()=>{m.foundAll=true;}}));
  if(m.job&&jobRunner.jobs.some(job=>job.id===m.job)){
    const read=document.createElement("button");read.type="button";read.className="message-action";read.textContent=jobRunner.jobs.find(job=>job.id===m.job).state==="done"?"Open the report":"Open Long jobs";
    read.addEventListener("click",()=>jobsView.open(m.job));right.append(read);
  }
  if(m.watch&&watchRunner.watches.some(watch=>watch.id===m.watch)){
    const read=document.createElement("button");read.type="button";read.className="message-action";read.textContent=watchRunner.watches.find(watch=>watch.id===m.watch).events.length?"See what is new":"Open Page watch";
    read.addEventListener("click",()=>watchView.open(m.watch));right.append(read);
  }
  // DOCS-READ-1: the passages she was given, under the answer.
  for(const source of m.documents??[]){const card=documentCard(document,source,m.content);right.append(card);watchEdges(card.querySelector(".doc-passages"));}
  if(m.recalled?.length)right.append(recalledRow(m.recalled));
  if(m.web?.length)right.append(sourcesRow(document,m.web,openPage));
  if(m.cut&&thread.messages.at(-1)===m) right.append(cutRow(m));
  if(m.role!=="user") right.append(messageActions(thread,m));
  else{
    const edit=userMessageActions(thread,m);if(edit)right.append(edit);
  }
  node.append(avatar,right);
  if(m.role==="user"&&m.memoryProposal&&m.memoryProposal.state!=="dismissed") node.append(memoryProposalRow(m));
  if(key)standing.set(m,{key,node});else standing.delete(m);
  return node;
}
const NEWEST=6;
/** Put these on screen in this order and touch only what is new or gone. */
function showMessages(nodes){
  const stay=new Set(nodes);
  for(const old of [...el.messages.children])if(!stay.has(old))old.remove();
  nodes.forEach((node,at)=>{if(el.messages.children[at]!==node)el.messages.insertBefore(node,el.messages.children[at]??null);});
  // SMOOTH-CHAT-3: a style rule that counts from the end costs the whole chat, so the older ones are marked here.
  nodes.forEach((node,at)=>{const older=at<nodes.length-NEWEST;if(node.hasAttribute("data-older")!==older)node.toggleAttribute("data-older",older);});
}
function renderMessages(){
  if(hintNow&&hintAt<askedAt&&!talking()&&current()?.messages.at(-1)?.ts>=askedAt)info("");
  const thread=current();
  if(!thread){el.messages.replaceChildren();return;}
  if(!thread.messages.length&&!state.progress&&!el.messages.childElementCount&&!spare){
    el.workspace.classList.remove("has-messages");el.jumpLatest.hidden=true;readAlong?.sync();bookAlong?.sync();return;
  }
  const scrollTop=el.workspace.scrollTop;
  showMessages(thread.messages.map(m=>messageNode(thread,m)));
  // APP-CHAT-UX-1 + APP-STREAM-1: while a reply is generating, the
  // conversation shows a live placeholder — staged status + elapsed
  // clock — and, once the native Aegis stream gate releases text,
  // the answer as it forms. Only gate-released text ever arrives here
  // (src-tauri/src/stream_gate.rs), so the PR #25 property holds:
  // ungated text is never rendered. The final screened answer
  // replaces the draft when chatWithQwenStream resolves.
  if(state.progress&&state.progress.threadId===thread.id){
    const p=progressFor(Date.now()-state.progress.startedAt,state.progress.phase,state.progress.step);
    const node=document.createElement("article");
    node.className="message message-"+state.progress.mode+" message-pending";
    const avatar=document.createElement("span");
    avatar.className="message-avatar";avatar.setAttribute("aria-hidden","true");
    avatar.textContent=portraits[state.progress.mode]?.glyph||"Α";
    const right=document.createElement("div");right.className="message-body";
    const heading=document.createElement("div");heading.className="message-heading";
    const name=document.createElement("strong");
    name.textContent=state.progress.mode==="aegis"?"Aegis":"Athena";
    const clock=document.createElement("small");
    clock.id="chat-progress-elapsed";clock.textContent=p.elapsed;
    heading.append(name,clock);
    // What she is writing stays on screen when the rest is drawn again.
    const text=state.progress.draft&&state.progress.writing?.text||document.createElement("div");
    text.className="message-content progress-content";text.id="chat-progress-content";
    if(state.progress.steps?.length) right.append(renderSteps(state.progress.steps,false));
    if(state.progress.draft){
      node.classList.add("message-streaming");
      fillStreamingDraft(text);
      right.prepend(heading);right.append(text);node.append(avatar,right);el.messages.append(node);
      el.workspace.classList.add("has-messages");
      keepRoom();
      el.workspace.scrollTop=scrollTop;
      updateLatestControl();
      readAlong?.sync();bookAlong?.sync();
      return;
    }
    const light=document.createElement("span");
    light.className="stream-light";light.setAttribute("aria-hidden","true");
    const label=document.createElement("span");
    label.id="chat-progress-label";label.className="thinking-words";label.textContent=state.progress.waits||p.label;
    text.append(light,label);
    right.prepend(heading);right.append(text);node.append(avatar,right);el.messages.append(node);
  }
  el.workspace.classList.toggle("has-messages",thread.messages.length>0||!!state.progress);
  keepRoom();
  el.workspace.scrollTop=scrollTop;
  updateLatestControl();
  // READ-ALONG-1: what is lit goes with the answer when the chat is drawn again.
  readAlong?.sync();bookAlong?.sync();
}
function renderPanel(){
  const {model,mode,busy,startingModel}=state;
  const loading=startingModel||model.state==="starting";
  const activity=busy?"thinking":loading?"loading":"idle";
  el.panel.dataset.persona=mode;
  el.panel.dataset.modelState=model.state;
  el.panel.dataset.activity=activity;
  const nameEl=$("sidebar-model-name");
  const modelName=model.model||modelForPlatform(platform)||"Qwen";
  if(nameEl&&nameEl.textContent!==modelName) nameEl.textContent=modelName;
  if($("model-now").textContent!==modelName) $("model-now").textContent=modelName;
  const loadWord=model.state==="ready"?"Ready":loading?"Loading…":
    model.state==="error"?"Unavailable":model.state==="disconnected"?"Disconnected":"Not loaded";
  const blockLine=(model.model===modelForPlatform(platform)?"Default":"Selected")+" · "+loadWord;
  setWords(el.sidebarModel,blockLine);
  body.classList.toggle("aegis-blocked",!!state.aegisBlock);
  olympus.refresh();
  syncPresence();
}
function tickProgress(){
  if(!state.progress)return;
  const p=progressFor(Date.now()-state.progress.startedAt,state.progress.phase,state.progress.step);
  const label=document.getElementById("chat-progress-label");
  const clock=document.getElementById("chat-progress-elapsed");
  if(label)label.textContent=state.progress.waits||p.label;
  const light=label?.previousElementSibling;
  if(light){light.toggleAttribute("data-share",p.share!=null);light.style.setProperty("--share",p.share??0);}
  if(clock)clock.textContent=p.elapsed;
  olympus.progress(state.progress.draft?null:p.share);
}
function startProgress(thread,mode){
  stopProgress();
  state.progress={threadId:thread.id,mode,phase:"thinking",startedAt:Date.now()};
  state.progressTimer=setInterval(tickProgress,500);
}
function stopProgress(){
  if(state.progressTimer)clearInterval(state.progressTimer);
  if(state.progressFrame)cancelAnimationFrame(state.progressFrame);
  state.progressTimer=0;state.progressFrame=0;state.progress=null;olympus.progress(null);
  brainUsed=Date.now();
}
// APP-STREAM-1: the streaming draft, formatted like a finished answer
// (draft-view.mjs builds only what changed).
function fillStreamingDraft(text){
  const p=state.progress;
  if(p.writing?.text!==text)p.writing=createDraft(document,text);
  text.classList.add("md");
  p.writing.show(openLists(p.draft,p));
  // FOOD-3D-1: the flour and the eggs come with their lines, not all at once at the end.
  withThings(things=>things.dressFood(text,p.recipe?1:3));
}
function onStreamEvent(thread,id,event){
  if(id!==state.requestSeq||!state.progress)return;
  if(event.kind==="reasoning"){state.progress.reasoning=true;return;}
  if(event.kind==="progress"){state.progress.step=event;tickProgress();return;}
  if(event.kind==="reset"){state.progress.draft=state.progress.raw="";dropEarly(early);beginEarly(early);}
  // SOUND-AMOUNTS-1: a recipe is shown, and read aloud, without salt or pepper by the cup from its first letter on.
  else if(event.kind==="delta"){if(state.progress.recipe){state.progress.raw=(state.progress.raw??"")+event.text;state.progress.draft=soundAmounts(state.progress.raw,{done:false});}else if(state.progress.smooth){state.progress.raw=(state.progress.raw??"")+event.text;state.progress.draft=state.progress.smooth(state.progress.raw,false);}else state.progress.draft+=event.text;olympus.beat();readEarly();}
  // No frame is drawn while this window is minimized; the bar needs none.
  quickAsk.sync();
  if(state.progressFrame)return;
  // Coalesce token bursts into one paint per frame.
  state.progressFrame=requestAnimationFrame(()=>{
    state.progressFrame=0;
    if(!state.progress||current()!==thread)return;
    // Measured before anything changes: nothing has to be laid out again for it.
    const followLatest=nearLatest();
    syncOlympus();
    const text=document.getElementById("chat-progress-content");
    if(text&&state.progress.draft&&text.closest(".message-streaming")){fillStreamingDraft(text);keepRoom();readAlong?.sync();bookAlong?.sync();}
    else renderMessages();
    if(followLatest) scrollToLatest();
  });
}
// APP-AGENT-1: what Athena did on the way to an answer, shown as it
// happens. Each step names the real tool call and its real outcome; an
// "ask" step carries the owner's Allow / Don't allow choice.
const STEP_STATES=Object.freeze({running:"Working",ask:"Needs your approval",done:"Done",failed:"Failed",denied:"Aegis denied",refused:"Refused",declined:"Not allowed",skipped:"Did not run"});
function renderSteps(steps,finished){
  const box=document.createElement(finished?"details":"div");
  box.className="agent-steps";
  if(finished){
    // What she did, by name. A step that did not work says so here too.
    const sum=document.createElement("summary"),said=stepWords(steps);
    for(const {label,state:how,went} of said.shown){
      const one=document.createElement("span");one.className="agent-step-name";one.textContent=label;one.style.setProperty("--icon",signUrl(stepSign(label)));sum.append(one);
      if(!went){const not=document.createElement("small");not.className="agent-step-not";not.dataset.state=how;not.textContent=STEP_STATES[how]||how;sum.append(not);}
    }
    if(said.more){const rest=document.createElement("small");rest.textContent=`and ${said.more} more`;sum.append(rest);}
    box.append(sum);
  }
  const list=document.createElement("ol");
  for(const step of steps){
    const li=document.createElement("li");li.className="agent-step";li.dataset.state=step.state;
    const thing=document.createElement("span");thing.className="agent-step-thing";thing.append(dressSign(document.createElement("i"),stepSign(step.label)));
    const label=document.createElement("span");label.className="agent-step-label";label.textContent=step.label;
    const badge=document.createElement("small");badge.className="agent-step-state";badge.textContent=STEP_STATES[step.state]||step.state;
    li.append(thing,label,badge);
    if(step.summary&&step.state!=="ask"){const note=document.createElement("small");note.className="agent-step-note";note.textContent=step.summary;li.append(note);}
    if(step.state==="ask"&&state.approval?.step===step){
      // TOOLS-11: the full thing being approved (complete write
      // content, complete URL, weather place + coordinates), held
      // only on this transient approval - never a persisted step.
      if(state.approval.preview){
        const note=document.createElement("small");note.className="agent-step-note";note.textContent=state.approval.preview.title;li.append(note);
        const pre=document.createElement("pre");pre.className="agent-step-preview";pre.textContent=state.approval.preview.body;li.append(pre);
      }
      const row=document.createElement("div");row.className="agent-step-ask";
      const allow=document.createElement("button");allow.type="button";allow.className="message-action agent-allow";allow.textContent="Allow once";
      const deny=document.createElement("button");deny.type="button";deny.className="message-action";deny.textContent="Don't allow";
      allow.addEventListener("click",()=>resolveApproval(true));
      deny.addEventListener("click",()=>resolveApproval(false));
      row.append(allow,deny);li.append(row);
    }
    list.append(li);
  }
  box.append(list);
  return box;
}
function askApproval(step,preview=null){
  return new Promise(resolve=>{state.approval={step,preview,resolve};renderMessages();scrollToLatest();syncOlympus();});
}
function resolveApproval(ok){
  const pending=state.approval;if(!pending)return;
  state.approval=null;pending.resolve(ok);syncOlympus();
}
function setActivity(text,waits=""){
  body.dataset.athenaActivity=text?"working":"idle";
  if(state.progress){state.progress.waits=waits;tickProgress();}
}
async function refreshShared(){
  state.shared=await sharedFolders();
  state.writeShared=await writableFolders();
  state.pcFolders=await pcFolders();
  renderShared();
}
function renderShared(){
  const box=$("shared-folders");if(!box)return;
  const native=nativeAvailable()&&platform==="windows";
  $("share-folder").hidden=!native;
  $("share-folder-writing").hidden=!native;
  olympus.refresh();
  box.replaceChildren();
  box.hidden=!(state.shared.length||state.writeShared.length);
  if(box.hidden)return;
  if(state.shared.length){
    const label=document.createElement("span");label.textContent=state.pcFolders.length?"Athena can use:":"Athena can read:";
    box.append(label);
    for(const f of state.shared){const chip=document.createElement("span");chip.className="shared-chip";chip.textContent=f.name;const works=state.pcFolders.some(p=>p.path===f.path);chip.title=f.path+(works?" (she can find, tidy and open files here, and asks first)":" (read-only)");box.append(chip);}
  }
  if(state.writeShared.length){
    const label=document.createElement("span");label.textContent="Athena can create text files in:";
    box.append(label);
    for(const f of state.writeShared){const chip=document.createElement("span");chip.className="shared-chip";chip.textContent=f.name+" (new text files)";chip.title=f.path+" (new text files only, each approved by you)";box.append(chip);}
  }
  const stop=document.createElement("button");stop.type="button";stop.className="clear-button shared-stop";stop.textContent="Stop sharing";
  stop.disabled=state.busy;
  stop.addEventListener("click",async()=>{try{state.shared=await unshareFolders();state.writeShared=[];state.pcFolders=[];info("Athena no longer has any shared folders.");}catch(error){info(plainTrouble(error));}renderShared();});
  box.append(stop);
}
// LINK-OPEN-1: every address in the app opens through this one window.
// Kshot 2026-12-22: "built by my github and X account", at the foot of the menu.
// A child reads the names; pages on the internet stay closed there.
for(const link of document.querySelectorAll(".oly-made [data-page]"))if(childHere)link.disabled=true;else link.addEventListener("click",()=>openPage(link.dataset.page));
const openPage=createPageOpener({dialog:$("open-page"),copy:copyText,canOpen:()=>onPc(),open:openWebPage});
async function copyText(text,button){
  try{
    await navigator.clipboard.writeText(text);
    if(button){const label=button.textContent;button.textContent="Copied";setTimeout(()=>{button.textContent=label;},1400);}
    else infoBriefly("Copied to the clipboard.");
  }catch{info("This device did not allow copying to the clipboard.");}
}
// ANSWER-ROOM-1: the answer stopped at the length limit, not because she was done.
function cutRow(m){
  const row=document.createElement("p"),more=document.createElement("button");row.className="message-actions";
  more.type="button";more.className="message-action";more.textContent="Go on";
  more.disabled=state.busy||state.model.state!=="ready";
  more.addEventListener("click",()=>{
    if(state.busy||state.model.state!=="ready")return;
    const keepDraft=el.prompt.value;
    el.prompt.value=GO_ON;
    void sendMessage({keepDraft});
  });
  const why=document.createElement("span");why.className="reply-stats";why.textContent=m.stopped?"You stopped her here.":"She reached the length limit for one answer.";
  row.append(more,why);
  return row;
}
// Only rendered (post-Aegis-gate) text is ever offered to the
// speech engine; withheld drafts never become messages.
function listenButton(m){
  const listen=document.createElement("button");
  listen.type="button";listen.className="message-listen";
  const speaking=state.speaking===m;
  const listenLabel=speechListenLabel({speaking,streamState:state.speechStream,isStreamMessage:state.speechMessage===m,left:state.speechLeft>0});
  // The sign is drawn beside the word, so the word itself can be translated.
  listen.append(sign(document,listenLabel.sign),listenLabel.label);
  listen.setAttribute("aria-label",listenLabel.ariaLabel);
  if(listenLabel.interrupted)listen.dataset.speechInterrupted="true";
  listen.addEventListener("click",()=>toggleSpeak(m));
  return listen;
}
// Copy says so on its own button, and takes its sign back after it.
async function copyFrom(m,button){
  try{
    await copyAnswer(answers.here?.toTake(m,current()?.messages)??m.content);
    if(!button){infoBriefly("Copied to the clipboard.");return;}
    button.replaceChildren(sign(document,"done"),"Copied");setTimeout(()=>button.replaceChildren(sign(document,"copy"),"Copy"),1400);
  }catch{info("This device did not allow copying to the clipboard.");}
}
// ANSWER-KEEP-1: the answer as a document, a sheet, a page or a letter.
const answerWays=createWays($("answer-ways")),againWays=createWays($("again-ways"));
/** An answer as it goes on paper: with the pages it came from at the end. */
const onPaper=m=>m.web?.length?withSources(onlyTheText(herWords(m)),m.web,inLanguage("Sources")):herWords(m);
function useAnswer(way,thread,m){
  const at=thread.messages.indexOf(m);if(at<0)return;
  const ask=thread.messages.slice(0,at).findLast(x=>x.role==="user")?.content??"",title=answerName(thread.messages,at);
  if(way==="print"){printAnswer(thread,at,title);return;}
  if(way==="mail"){void mail.letter(letterFrom(m.content,title));return;}
  if(way==="list"){listOfAnswer(m.content,title);return;}
  const made=way==="sheet"?sheetFrom(m.content,title):documentFrom(onPaper(m),title);
  if(!made||!studio.take(made,ask))infoBriefly("She is making something in the Studio. Let her finish, or press Stop there.");
}
// TICK-1: the lines of an answer as a list with stars to cross off.
function listOfAnswer(answer,title){
  const {name,list,things}=listPlan(answer,title,lists.find),why=refusal([name,...things],screenInput);
  if(why){info(LIST_REFUSED[why]);return;}
  const put=list?lists.add(list,things):lists.start(name,things);
  if(!put.list){info("That is as many lists as she can keep. Delete one first.");return;}
  listsView.open(put.list,put.full?"This list is full.":put.added.length?"Put on this list from her answer.":"Those were already on it.");
}
// ANOTHER-WAY-1: the other answers to this question, one press away.
function turnAnswer(m,to){
  if(state.speechMessage===m||state.speaking===m)stopSpeech();
  if(!turnTo(m,to))return false;
  persistConversations();renderMessages();return true;
}
function answerPager(thread,m){
  const {at,of}=answerPlace(m);if(of<2)return null;
  const box=document.createElement("span"),place=document.createElement("span");
  box.className="message-takes";box.setAttribute("role","group");box.setAttribute("aria-label","Answers to this question");
  place.textContent=`${at+1} of ${of}`;
  const [before,after]=[["back","The answer before this one",at-1],["next","The answer after this one",at+1]].map(([way,name,to])=>{
    const go=document.createElement("button");go.type="button";go.className="message-action";go.dataset.turn=way;go.append(sign(document,way));
    go.setAttribute("aria-label",name);go.title=name;go.disabled=state.busy||to<0||to>=of;
    go.addEventListener("click",()=>{
      if(!turnAnswer(m,to))return;
      // The arrows are new ones now. The keyboard stays on the same one, or on the other at the end.
      const bar=el.messages.querySelectorAll(".message")[thread.messages.indexOf(m)];
      (bar?.querySelector(`[data-turn=${way}]:not(:disabled)`)??bar?.querySelector("[data-turn]:not(:disabled)"))?.focus({preventScroll:true});
    });
    return go;
  });
  box.append(before,place,after);return box;
}
// Listen, Copy and Save or send for every answer; Try again for the newest one,
// which asks Qwen the same message again. The answer it had stays one press away.
function messageActions(thread,m){
  const bar=document.createElement("div");bar.className="message-actions";
  if(state.speaking===m)bar.dataset.speaking="true";
  bar.append(listenButton(m));
  // READ-ON-1: beside Read on, the whole answer from its start is still one press.
  if(state.speechLeft>0&&state.speechStream==="interrupted"&&state.speechMessage===m){
    const replay=document.createElement("button");
    replay.type="button";replay.className="message-action message-replay";replay.append(sign(document,"again"),"Replay");
    replay.setAttribute("aria-label","Replay this message from the start");
    replay.addEventListener("click",()=>startSpeechStream(m));
    bar.append(replay);
  }
  const copy=document.createElement("button");
  copy.type="button";copy.className="message-action";copy.append(sign(document,"copy"),"Copy");
  copy.setAttribute("aria-label","Copy this answer");
  copy.addEventListener("click",()=>copyFrom(m,copy));
  bar.append(copy);
  // Asked again at the press: a box may have been ticked since.
  const ways=()=>m.cut?[]:waysFor(m.content,{pc:platform!=="android",child:childHere,app:!!m.source});
  if(ways().length){
    const keep=document.createElement("button");
    keep.type="button";keep.className="message-action message-keep";keep.append(sign(document,"save"),"Save or send");
    keep.setAttribute("aria-haspopup","menu");keep.setAttribute("aria-expanded","false");
    keep.addEventListener("click",()=>answerWays.show(keep,ways(),way=>useAnswer(way,thread,m)));
    bar.append(keep);
  }
  const rang=m.source==="reminder"||m.source==="routine"?reminderAbout.get(m):null;
  if(rang?.mine?.text&&rang.told.includes(rang.mine)&&Date.now()-m.ts<TOLD_FOR_MS){
    const snooze=document.createElement("button");
    snooze.type="button";snooze.className="message-action message-action-next";snooze.textContent="Snooze 10 minutes";snooze.disabled=state.busy||!!state.pendingSend;
    // Only this one, when several came due together.
    snooze.addEventListener("click",()=>handleMoveRequest({action:"snooze",it:true,when:{by:SNOOZE_MS}},"Snooze for 10 minutes",thread,{keepDraft:el.prompt.value},{kind:"told",told:[rang.mine],together:rang.told}));
    bar.prepend(snooze);
  }
  // REMIND-ASK-1: a time she asked for, which one she should cancel, or a cancelled one back, with one press.
  if(rang&&thread.messages.at(-1)===m)for(const step of reminderSteps(rang,openReminders(),new Date()).reverse()){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent=step.label??step.thing;go.disabled=state.busy||!!state.pendingSend;
    if(step.thing)go.translate=false;
    go.addEventListener("click",()=>{
      const options={keepDraft:el.prompt.value};
      if(step.off)handleMend(step.off,step.said,thread,options);
      else if(step.move)handleMoveRequest(step.move,step.said,thread,options);
      else if(step.once)handleRoutineCommand({action:"once",id:step.once},step.said,thread,options);
      else carryOut(step.order,step.said,thread,options);
    });
    bar.prepend(go);
  }
  // REMIND-OFFER-1: "I need to water the plants every Sunday". Her model answered, and one press sets the reminder.
  const offer=offerUnder(thread,m);
  if(offer){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent="Remind me";go.disabled=state.busy||!!state.pendingSend;
    go.addEventListener("click",()=>carryOut(offer,"Remind me",thread,{keepDraft:el.prompt.value}));
    bar.prepend(go);
  }
  // SAY-IN-1: the words of another language, in her voice where she speaks it.
  const saying=sayingOf(thread,m);
  if(saying&&tongueVoices?.includes(saying.code))for(const [label,pace] of [["Slower",.75],["Hear it",1]]){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent=label;
    go.setAttribute("aria-label",pace===1?"Hear it":"Hear it slower");
    go.addEventListener("click",()=>void hearSaying(saying,pace));
    bar.prepend(go);
  }
  // OWN-HOWTO-1: "Show me" lights up the place her answer speaks of.
  const place=thread.messages.at(-1)===m&&shownFor.get(m);
  if(place&&placeOf(place)){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent="Show me";
    go.addEventListener("click",()=>showPlace(place));
    bar.prepend(go);
  }
  const brains=thread.messages.at(-1)===m&&modelsFor.get(m);
  if(brains){
    const pack=packAsk&&knownPacks.find(pack=>pack.kind==="model"&&(pack.model??pack.id)===brains.get),steps=[["Open Models",()=>void openModels()]];
    if(pack)steps.push([`Download · ${sizeText(packsFor(pack,knownPacks).reduce((sum,part)=>sum+part.total-part.done,0))}`,()=>void packAsk(`download ${shortTitle(pack)}`,{keepDraft:el.prompt.value})]);
    // HUB-MODELS-1: her answer names the words; the search leaves this PC only when this is pressed.
    if(brains.find!==null&&modelsPage?.hub)steps.push(["Search Hugging Face",()=>void openModels().then(()=>{modelsPage.hub.focus();if(brains.find)void modelsPage.hub.search(brains.find);})]);
    for(const [label,act] of steps){
      const go=document.createElement("button");
      go.type="button";go.className="message-action message-action-next";go.textContent=label;
      go.addEventListener("click",act);
      bar.prepend(go);
    }
  }
  const page=thread.messages.at(-1)===m&&!childHere&&settingsFor.get(m);
  if(page){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent="Open it in Windows Settings";
    go.addEventListener("click",async()=>{const wrong=await openSettings(page);if(wrong)answerLocally(thread,"Open it",wrong,"pc",{keepDraft:el.prompt.value});});
    bar.prepend(go);
  }
  // A tidy is taken back with one press, and so is a "not now" to the folders. The plan is shown first, as always.
  const redo=thread.messages.at(-1)===m&&(m.tidied?["Undo that tidy",{action:"undo"}]:m.askAgain&&["Try again",m.askAgain.request,m.askAgain.content]);
  if(redo){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent=redo[0];go.disabled=state.busy||!!state.pendingSend;
    go.addEventListener("click",()=>void handlePcRequest(redo[1],redo[2]??redo[0],thread,el.prompt.value));
    bar.prepend(go);
  }
  // LIST-TALK-1: her question about a list is answered with one press as well.
  if(m.source==="list"&&thread.messages.at(-1)===m)for(const step of listSteps(m,lists).reverse()){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent=step.label??step.thing;go.disabled=state.busy||!!state.pendingSend;
    if(step.thing)go.translate=false;
    go.addEventListener("click",()=>handleListRequest(step.ask,step.said,thread,{keepDraft:el.prompt.value}));
    bar.prepend(go);
  }
  // CAL-TALK-3: when it should be, which one she means, or all of them off.
  if(m.source==="calendar"&&thread.messages.at(-1)===m)for(const step of changeSteps(calendarOpen.get(m),new Date()).reverse()){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent=step.label??step.thing;go.disabled=state.busy||!!state.pendingSend;
    if(step.thing)go.translate=false;
    go.addEventListener("click",()=>handleCalendarRequest(step.request,step.label??step.thing,thread,{keepDraft:el.prompt.value}));
    bar.prepend(go);
  }
  // CAL-TALK-2: what she just put on, moved or took off is taken back with one press.
  const back=thread.messages.at(-1)===m&&calendarBacks.get(m);
  if(back){
    const go=document.createElement("button");
    go.type="button";go.className="message-action message-action-next";go.textContent=back.many?"Put them back":BACK_LABEL[back.kind];go.disabled=state.busy||!!state.pendingSend;
    go.addEventListener("click",()=>handleCalendarRequest({do:"back",back},back.many?"Put them back":BACK_LABEL[back.kind],thread,{keepDraft:el.prompt.value}));
    bar.prepend(go);
  }
  // A recipe is one press away from the shopping list.
  if(!m.source&&!m.cut&&thread.messages.at(-1)===m&&recipeNeeds(m.content).length>2){
    const shop=document.createElement("button");
    shop.type="button";shop.className="message-action message-action-next";shop.textContent="Put on shopping list";shop.disabled=state.busy||!!state.pendingSend;
    shop.addEventListener("click",()=>handleListRequest({do:"take",which:"ingredients",list:SHOPPING},"Put that on my shopping list",thread,{keepDraft:el.prompt.value}));
    bar.prepend(shop);
  }
  const recipe=!m.cut&&(!m.source||m.source==="exact")&&thread.messages.at(-1)===m&&!childHere?recipeUnder(thread,m):null;
  if(recipe){
    const cook=document.createElement("button");
    cook.type="button";cook.className="message-action message-action-next";cook.textContent="Cook with me";
    cook.addEventListener("click",()=>kitchen.open(recipe));
    bar.prepend(cook);
  }
  // App-answered replies (memory, reminders) are not Qwen's to redo:
  // asking again would repeat the command, not produce a new answer.
  if(!m.source&&thread.messages.at(-1)===m&&!lookedUp.has(m)&&thread.messages.at(-2)?.role==="user"){
    const again=document.createElement("button");
    again.type="button";again.className="message-action";again.append(sign(document,"again"),"Try again");
    again.setAttribute("aria-label","Try again: a new answer to the same message");
    again.disabled=state.busy||state.model.state!=="ready";
    const others=waysAgain(m,{room:historyTokenBudget(state.model.context_tokens),thinks:platform!=="android"&&state.reasoning.level!=="high"});
    if(others.length>1){again.setAttribute("aria-haspopup","menu");again.setAttribute("aria-expanded","false");}
    again.addEventListener("click",()=>others.length>1?againWays.show(again,others,way=>regenerate(thread,way)):regenerate(thread));
    bar.append(again);
  }
  const pager=answerPager(thread,m);if(pager)bar.append(pager);
  // QUICK-REPLY-1: say which model gave a quick reply.
  if(m.quick){
    const tag=document.createElement("span");tag.className="reply-stats reply-quick";
    tag.textContent="Quick reply · "+m.quick;tag.title="Answered at once, without thinking first. Try again asks her full brain.";
    bar.append(tag);
  }
  // PERF-STATS-1: speed and context use, from the runtime's timings.
  if(m.stats){
    const f=formatReplyStats(m.stats);
    const line=document.createElement("span");line.className="reply-stats reply-speed";
    line.textContent=f.text;line.title=f.title;
    // A chat that fills up is worth knowing without pointing at it.
    if(f.usedPercent>=80){line.dataset.full="true";line.textContent=`This chat is ${f.usedPercent}% full`;}
    bar.append(line);
  }
  return bar;
}
// ATHENA-ALIVE-1 slice 2: a proposed note under the owner's message.
// Nothing is stored until Remember is pressed, and that press goes
// through planRemember (Aegis screen, secret refusal, limits) exactly
// like a typed "remember that".
// ATHENA-MEANING-1: what she looked back at for this answer. Each line
// opens the chat it came from.
function recalledRow(recalled){
  const row=document.createElement("div");row.className="recalled";
  const title=document.createElement("span");title.textContent="From your earlier chats";row.append(title);
  for(const s of recalled){
    const button=document.createElement("button");button.type="button";
    const when=document.createElement("small");when.textContent=statementDate(s.ts)+" · ";
    const words=document.createElement("span");words.className="recalled-words";words.append(when,s.text);button.append(words);
    button.addEventListener("click",()=>{
      const thread=state.threads.find(t=>t.id===s.threadId);
      if(!thread){info("That chat is no longer on this device.");return;}
      if(state.busy||state.pendingSend){info("Wait for the current response before changing chats.");return;}
      openSearchResult({thread,messageIndex:Math.max(0,thread.messages.indexOf(s.message))});
    });
    row.append(button);
  }
  return row;
}
function memoryProposalRow(m){
  const p=m.memoryProposal;
  const row=document.createElement("div");row.className="memory-proposal";
  row.dataset.state=p.state;
  if(p.state!=="open"){
    const done=document.createElement("span");done.className="memory-proposal-result";
    done.textContent=p.state==="kept"?PROPOSAL_LABELS.kept+" · "+p.note:p.reply;
    row.append(done);return row;
  }
  const ask=document.createElement("span");ask.className="memory-proposal-ask";
  ask.textContent=PROPOSAL_LABELS.ask;
  const note=document.createElement("q");note.className="memory-proposal-note";note.textContent=p.note;
  const keep=document.createElement("button");keep.type="button";keep.className="message-action memory-proposal-keep";
  keep.textContent=PROPOSAL_LABELS.keep;keep.setAttribute("aria-label","Remember: "+p.note);
  keep.addEventListener("click",()=>{
    const plan=planTold(state.memory,p.note,{findings:screenInput(p.note),old:p.old});
    state.memory=plan.notes;
    if(plan.ok){p.state="kept";persistMemory();}
    else{p.state="refused";p.reply=plan.reply;}
    renderAll();
  });
  const dismiss=document.createElement("button");dismiss.type="button";dismiss.className="message-action";
  dismiss.textContent=PROPOSAL_LABELS.dismiss;
  dismiss.addEventListener("click",()=>{p.state="dismissed";state.declinedProposals.add(p.note);renderMessages();});
  row.append(ask,note,keep,dismiss);
  return row;
}
// APP-CHAT-EDIT-1: Edit on the owner's newest message puts its text in
// the composer; Ask then replaces that message and its answer. Cancel
// (or Esc, or leaving the chat) puts everything back as it was.
function userMessageActions(thread,m){
  const editing=state.editing?.message===m;
  if(!editing&&thread.messages[editableUserIndex(thread.messages)]!==m)return null;
  const bar=document.createElement("div");bar.className="message-actions message-actions-user";
  const button=document.createElement("button");
  button.type="button";button.className="message-action";
  if(editing){
    button.textContent=EDIT_LABELS.cancel;button.setAttribute("aria-label",EDIT_LABELS.cancelAria);
    button.addEventListener("click",()=>cancelEdit(true));
  }else{
    button.append(sign(document,"edit"),EDIT_LABELS.edit);button.setAttribute("aria-label",EDIT_LABELS.editAria);
    button.disabled=state.busy;
    button.addEventListener("click",()=>startEdit(thread));
  }
  bar.append(button);
  return bar;
}
function startEdit(thread){
  if(state.busy||current()!==thread)return;
  if(state.pendingSend)cancelQueuedAsk();
  if(state.editing)cancelEdit(false);
  const edit=beginEdit(thread,el.prompt.value);
  if(!edit)return;
  state.editing=edit;
  el.prompt.value=edit.original;
  el.prompt.placeholder=EDIT_LABELS.promptHint;
  renderMessages();renderComposer();
  el.prompt.focus({preventScroll:true});
  el.prompt.setSelectionRange(el.prompt.value.length,el.prompt.value.length);
  info(EDIT_LABELS.started);
}
function cancelEdit(announce){
  const edit=state.editing;if(!edit)return;
  state.editing=null;
  el.prompt.value=edit.stash;
  el.prompt.placeholder=portraits[state.mode]?.placeholder||"";
  renderMessages();renderComposer();
  if(announce){infoBriefly(EDIT_LABELS.cancelled);el.prompt.focus({preventScroll:true});}
}
const notForList=text=>parseCalendarAsk(text,new Date(),book.events())||parseChangeAsk(text,new Date(),book.events(),calendarLately())||parseEntryAsk(text,new Date())||parseCalendarRequest(text)||parseReminderCommand(text,new Date())||parseMemoryCommand(text)||parseTaskCommand(text,state.tasks)||(/\b(?:min|sec|hour)/i.test(text)&&parseMoveRequest(text,new Date(),null,openReminders())?.kind==="timer");
const listOrMove=text=>parseBriefingAsk(text,new Date(),briefingHere())||parseMendAsk(text,new Date(),mendHere())||parseListAsk(text,current()?.messages.at(-1),lists,{taken:notForList})||parseMoveRequest(text,new Date(),reminderLately(),openReminders())||(stopwatchAsk(text)?{action:"stopwatch"}:null)||timersApart(text)||timesApart(text,new Date())||toOpenAsk(text)||parseDueAsk(text,new Date())||doneSaid(text);
// Her own question ("When should I remind you?") is answered without the model, and so is one that makes her ask.
const toOpenAsk=text=>{const open=reminderLately()?.open;return open&&completeOpen(open,text)||leftOpen(text);};
const isLocalCommandText=raw=>{const text=plainOrder(asTyped(inEnglish(raw)||raw));return Boolean(parseMemoryCommand(text)||parseRoutineCommand(text)||listOrMove(text)||parseReminderCommand(text,new Date())||parseTaskCommand(text,state.tasks)||reminderInTongue(raw,new Date(),language));};
// Only a plain composer Ask (or the queued composer draft it becomes)
// may trigger the owner tool shortcuts; programmatic plain sends — the
// Obelisk and voice transcripts — always go to Qwen as written.
let composerSend=false;
function sendComposerMessage(){composerSend=true;void sendMessage();}
// SEEN-AT-ONCE-1: some fifty readers look at a question before it stands in the chat, a third of a second on a slow
// phone. So what was sent is drawn first, and read in the turn after that picture. "Stop" never waits.
let sentSoon=null;
// "Pin this chat" is done and never stands in it.
const ABOUT_CHAT=/^\W*(?:please )?(?:re-?name|call|pin|unpin|un-?pin|delete|remove|erase)\b.{0,80}\b(?:chat|conversation)\b/i;
function sendSoon(){
  if(sentSoon)return;
  const draft=el.prompt.value,words=draft.trim();
  if(!words||state.busy||state.pendingSend||speakingAloud()||isStop(words)||ABOUT_CHAT.test(words)||document.hidden){sendComposerMessage();return;}
  const shown=$("olympus").dataset.view==="chat"&&el.messages.childElementCount?seenAtOnce(words):null;
  el.form.dataset.sent=shown?"gone":"going";
  sentSoon=()=>{
    sentSoon=null;clearTimeout(late);
    // What was typed since then stays in the box.
    const rest=el.prompt.value.startsWith(draft)?el.prompt.value.slice(draft.length):"";if(rest)el.prompt.value=draft;
    composerSend=true;const sending=sendMessage();
    delete el.form.dataset.sent;if(rest&&!el.prompt.value){el.prompt.value=rest;syncComposerDraft();renderComposer();}
    void sending.finally(()=>shown?.remove());
  };
  const late=setTimeout(()=>sentSoon?.(),120);requestAnimationFrame(()=>setTimeout(()=>sentSoon?.()));
}
/** The owner's words as they will stand in the chat. The next drawing of the chat puts the real ones there. */
function seenAtOnce(words){
  // No .message and not the last child (its `order` puts it below): what counts or ends the chat must not see it.
  const node=document.createElement("p");node.className="sent-soon";node.setAttribute("aria-hidden","true");node.textContent=words;
  el.messages.insertBefore(node,el.messages.lastElementChild);node.scrollIntoView({block:"nearest"});return node;
}
function submitPrompt(){
  const edit=state.editing;
  if(!edit){sendSoon();return;}
  if(state.busy)return;
  const t=current();
  const plan=planEditSend(edit,t,el.prompt.value);
  if(!plan.ok){
    if(plan.reason==="empty"){
      info("Write the edited message before pressing Ask, or press Esc to cancel the edit.");return;
    }
    if(plan.reason==="stale"){
      const editedText=el.prompt.value;
      cancelEdit(false);
      el.prompt.value=editedText;t.draft=editedText;renderComposer();
      info("That message changed before the edit was sent. Nothing was replaced; your edited words are kept as a draft.");
    }
    return;
  }
  // An edit never runs or replaces a memory/reminder command: the
  // command would execute from an edit, and the old command's store
  // effect would survive while the transcript claimed it was replaced.
  if(editInvolvesCommand(edit,plan.content,isLocalCommandText)){
    info("Edits can't start or replace a memory, reminder or task command. Cancel the edit and send it as a new message instead.");return;
  }
  if(state.model.state!=="ready"){
    info("Load her brain first. Your message and its answer are unchanged.");return;
  }
  if(plan.removed.some(m=>m===state.speechMessage||m===state.speaking))stopSpeech();
  const retitle=editRetitlesTitle(edit,t,conversationTitle);
  state.editing=null;
  el.prompt.placeholder=portraits[state.mode]?.placeholder||"";
  // The old pair stays in the transcript until the new answer lands
  // (replaceTail): a close or background-kill mid-generation can then
  // never persist a transcript whose old answer is already gone.
  void sendMessage({replaceTail:{index:edit.index,count:plan.removed.length},keepDraft:edit.stash,failureDraft:plan.content,retitle});
}
function regenerate(thread,way="again"){
  if(state.busy||state.model.state!=="ready"||current()!==thread)return;
  const last=thread.messages.at(-1),ask=thread.messages.at(-2);
  if(last?.role==="user"||ask?.role!=="user")return;
  // The button already hides Try again for app-answered replies;
  // the function refuses them too, so no caller can redo a store
  // record (memory/reminder) as if it were a model answer. Every
  // refusal runs before an open edit is ended, so a refused
  // regenerate never costs the owner an edit in progress.
  if(last?.source)return;
  if(state.editing)cancelEdit(false);
  if(state.speechMessage===last||state.speaking===last)stopSpeech();
  const removed=thread.messages.splice(-2,2);
  const keepDraft=el.prompt.value;
  el.prompt.value=ask.content;
  void sendMessage({restoreOnFailure:removed,keepDraft,...(way==="think"?{reasoning:"high"}:way!=="again"?{reshape:way}:{})});
}
const modelLoading=()=>state.model.state==="starting"||state.startingModel;
// WAKE-SELF-1: her own brain can be woken from here. A server the owner runs cannot.
const canWake=()=>nativeAvailable()&&state.model.runtime_source!=="local_server";
// OPEN-CALM-1: from the first picture until it is known whether she starts by herself, the
// screen says that she is waking up. PC test, 2026-12-23: for half a second at every start it
// said "Asleep" and that Qwen was not running, and then that she was waking up.
let opening=nativeAvailable();
const openingUp=()=>opening&&!modelLoading()&&(state.model.state==="preview"||state.model.state==="not_installed")&&state.model.runtime_source!=="local_server"&&!firstRun?.needed();
// A queued Ask belongs to one exact draft in one conversation. Inputs,
// shortcuts and tool insertions can all change the composer during load.
function queuedDraftMatches(){
  return state.pendingSend && state.pendingSend.thread===current() &&
    state.pendingSend.draft===el.prompt.value && !state.editing;
}
// DOCS-READ-1 and PHOTO-SEE-1: one document or photo per conversation. It is
// held in memory with the conversation and is never written to the kept ones.
function renderAttached(){
  const box=$("attached-document"),t=current(),photo=t?.photo,doc=t?.document??photo,reading=state.readingDocument;
  $("attach-document").disabled=$("attach-photo").disabled=state.busy||!!reading;
  $("attach-photo").hidden=!state.model.vision;
  $("look-screen").hidden=!state.model.vision||!onPc();
  $("look-screen").disabled=$("attach-photo").disabled;
  box.hidden=!doc&&reading?.thread!==t;
  const label=reading&&reading.thread===t?reading.site?reading.page?`${reading.page===1?"One page":`${reading.page} pages`} read: ${reading.name}`:`Reading ${reading.name}…`:reading.scan?`Reading scanned page ${reading.page} of ${reading.total}: ${reading.name}`:`Reading ${reading.name}…${reading.page?` page ${reading.page} of ${reading.total}`:""}`:doc?doc.name:"";
  // One thing to ask at once, until the first question after it was added.
  const ask=doc&&!state.busy&&t.messages.length===doc.since?doc===photo?"What is in this photo?":"Summarize this for me":"";
  const shown=label&&`${label}/${state.busy}/${ask}`;
  if((state.attachedShown??"")===shown)return;
  state.attachedShown=shown;
  box.replaceChildren();
  if(!label)return;
  // ATTACHED-1: what is short of room gives up the middle of a file's name, never its end.
  const name=document.createElement("strong"),[start,end]=label===doc?.name?nameEnds(label):[label,""];name.textContent=start;name.title=label;
  if(end){const tail=document.createElement("i");name.translate=false;name.textContent="";const head=document.createElement("i");head.textContent=start;tail.textContent=end;name.append(head,tail);}
  if(label!==doc?.name)box.dataset.reading="";else delete box.dataset.reading;
  if(photo&&doc===photo)box.append(photoThumb(photo));
  else box.append(doc?.kind==="site"||reading?.site?sign(document,"link"):fileThing(document,(doc??reading).name));
  box.append(name);
  // Scanned pages take a few seconds each. What was read until then is kept.
  if(reading?.scan&&reading.thread===t){
    const stop=document.createElement("button");stop.type="button";stop.className="oly-button attached-ask";stop.textContent="Stop reading";stop.disabled=reading.scan.signal.aborted;
    stop.addEventListener("click",()=>{reading.scan.abort();stop.disabled=true;});box.append(stop);
  }
  if(!doc||reading&&reading.thread===t)return;
  const detail=document.createElement("span");detail.className="attached-kind";detail.textContent=doc===photo?"She answers from this photo":describeDocument(doc);
  const remove=document.createElement("button");remove.type="button";remove.className="oly-round";remove.textContent="×";
  remove.setAttribute("aria-label","Stop asking about "+doc.name);remove.disabled=state.busy;
  remove.addEventListener("click",()=>{delete t.document;delete t.photo;renderComposer();el.prompt.focus();info(doc.name+" is no longer part of this chat.");});
  box.append(detail);
  if(ask){const first=document.createElement("button");first.type="button";first.className="oly-button attached-ask";first.textContent=ask;first.addEventListener("click",()=>askNow(first.textContent));box.append(first);
    if(sheetHere(t)){const open=document.createElement("button");open.type="button";open.className="oly-button attached-ask";open.textContent="Open in Spreadsheets";open.addEventListener("click",()=>openSheetHere(t));box.append(open);}}
  box.append(remove);
}
// SKILL-CHIP-1: the way of working this chat has on, held with the conversation like
// a document. It goes to the model only; the owner's message stays as they wrote it.
const SKILL_KEY="athena.custom-skills.v1";
const allSkills=()=>{try{return[...BUILTIN_SKILLS,...readCustomSkills(deviceStorage().getItem(SKILL_KEY))];}catch{return BUILTIN_SKILLS;}};
function renderSkill(){
  const box=$("attached-skill"),skill=current()?.skill,shown=skill?`${skill.name}/${state.busy}`:"";
  if((state.skillShown??"")===shown)return;
  state.skillShown=shown;box.hidden=!skill;box.replaceChildren();
  if(!skill)return;
  const name=document.createElement("strong"),detail=document.createElement("span"),remove=document.createElement("button");
  name.textContent=skill.name;detail.textContent="She works this way in this chat";
  remove.type="button";remove.className="oly-round";remove.textContent="×";remove.disabled=state.busy;
  remove.setAttribute("aria-label","Stop using "+skill.name);
  remove.addEventListener("click",()=>{dropSkill();el.prompt.focus();});
  box.append(name,detail,remove);
}
// ASK-PART-1: words marked in an answer, for the next question.
function renderPart(){
  const box=$("attached-part"),part=current()?.about,words=part?.part?part.text:"",shown=words&&`${words}/${state.busy}`;
  if((state.partShown??"")===shown)return;
  state.partShown=shown;box.hidden=!words;box.replaceChildren();
  if(!words)return;
  const quote=document.createElement("q"),remove=document.createElement("button");
  quote.translate=false;quote.textContent=inQuotes(words,asQuoted);
  remove.type="button";remove.className="oly-round";remove.textContent="×";remove.disabled=state.busy;
  remove.setAttribute("aria-label","Ask without these words");
  remove.addEventListener("click",()=>{delete current().about;renderComposer();el.prompt.focus();});
  box.append(quote,remove);
}
/** Returns why the skill was not taken, or "". */
function takeSkill({name,instructions}){
  const t=current();
  if(!t||answering())return "Wait for the current step to finish, then choose the skill.";
  if(screenInput(instructions).length)return "Aegis did not take this skill. Its text tries to change how Athena stays safe.";
  t.skill={name,instructions};renderComposer();
  return "";
}
function dropSkill(){
  const t=current(),name=t?.skill?.name;
  if(!name)return "";
  delete t.skill;renderComposer();info(name+" is off. She answers as usual again.");
  return name;
}
function handleSkillRequest(request,content,t,options={}){
  const off=request.do==="stop"&&t.skill?.name;
  if(request.do==="stop"&&!off)return false;
  const refused=request.do==="use"?takeSkill(request.skill):"";
  if(off)dropSkill();
  answerLocally(t,content,refused||(off?`${off} is off. I answer as usual again.`:`${request.skill.name} is on for this chat. What should I look at?`),"skill",options);
  return true;
}
function photoThumb(photo){
  const image=document.createElement("img");image.src=photo.url;image.alt="";image.className="photo-thumb";
  return image;
}
// PHOTO-SEE-1. Returns why the photo was not taken, or "".
function attachPhoto(photo){
  const t=current();
  if(!t||!state.model.vision)return photoBlind(state.model);
  if(answering()||state.readingDocument)return "Wait for the current step to finish, then add the photo.";
  photo.since=t.messages.length;delete t.document;t.photo=photo;renderComposer();el.prompt.focus();
  info("Ask anything about this photo. It stays on your own devices.");
  return "";
}
// A question typed right after the photo waits for it, see sendMessage: without
// it she would answer that there is no photo. A brain that is still loading
// cannot say yet whether it sees, so the photo waits for that too.
let photoComing=null;
// ASK-PAPER-1: the writing of a very long screenshot. Without it she still has the picture.
async function readWriting(photo,file){
  const reader=createTextReader(),late=setTimeout(()=>reader.end(),60_000);let picture=null;
  try{
    picture=await openPicture(file);const scale=readScale(picture.width,picture.height);
    photo.words=(await reader.read(await createImageBitmap(picture,{resizeWidth:Math.max(1,Math.round(picture.width*scale)),resizeHeight:Math.max(1,Math.round(picture.height*scale)),resizeQuality:"high"}))).text;
  }catch{/* She answers from the picture alone. */}
  finally{clearTimeout(late);reader.end();picture?.close();}
}
async function attachPhotoFile(file){
  if(!file)return;
  const t=current(),mine={thread:t,refusal:""};
  mine.done=(async()=>{
    try{
      photoAccess(file,state.toolPermissions);
      const photo=await readPhoto(file);
      for(const end=Date.now()+90_000;modelLoading()&&Date.now()<end;)await new Promise(done=>setTimeout(done,250));
      if(current()!==t)return;
      mine.refusal=attachPhoto(photo);
      if(!mine.refusal&&needsWords(photo.width,photo.height)){mine.reads=true;info("This picture is very long, so she reads its writing first.");await readWriting(photo,file);if(current()===t&&t.photo===photo)info("Ask anything about this photo. It stays on your own devices.");}
    }catch(error){mine.refusal=plainTrouble(error);}
    finally{if(photoComing===mine)photoComing=null;}
    if(mine.refusal)info(mine.refusal);
  })();
  photoComing=mine;
  await mine.done;
}
// SCREEN-SEE-1: one look at the owner's screen, only from their own words or
// the button. The picture is treated as any other photo from here on, so
// words on the screen cannot open a tool. True when it is in the conversation.
let looking=false;
async function lookAtScreen(onlyWindow=false){
  const t=current(),draft=el.prompt.value;
  if(!t||looking)return false;
  if(!onPc()){info(SCREEN_ELSEWHERE);return false;}
  if(state.model.state!=="ready"){info("She can look as soon as she is awake. Ask again then.");return false;}
  if(!state.model.vision){info(photoBlind(state.model));return false;}
  looking=true;
  try{
    const look=await globalThis.__TAURI__.core.invoke("look_at_screen",{onlyWindow});
    const photo=await readPhoto(screenFile(look));
    // The owner moved on while she looked; the picture is dropped.
    if(current()!==t||el.prompt.value!==draft)return false;
    const refusal=attachPhoto(photo);
    info(refusal||(look.covered?"She looked once. This Windows cannot leave Athena's own window out, so move it aside if it covers something."
      :"She looked once. The picture stays on your own devices."));
    return !refusal;
  }catch(error){info(plainTrouble(error));return false;}
  finally{looking=false;}
}
const pdfHeld=new WeakMap();
/** The PDF in this chat, as the file that was chosen, unless it was taken out again. */
const pdfHere=t=>{const held=!childHere&&t?pdfHeld.get(t):null;return held&&t.document===held.doc&&!t.photo?held.file:null;};
// WRITER-1: the Word file in this chat, so that "let me edit it" opens that one.
const wordHeld=new WeakMap();
const wordHere=t=>{const held=t?wordHeld.get(t):null;return held&&t.document===held.doc&&!t.photo?held.file:null;};
// TABLE-ASK-1: an Excel or CSV file in this chat is asked about like any other, and its sums are worked out over every row (table-file.mjs).
const sheetHeld=new WeakMap(),tableLately=new WeakMap();let tableFile=null;
const sheetHere=t=>{const held=!childHere&&t?sheetHeld.get(t):null;return held&&t.document===held.doc&&!t.photo?held.file:null;};
const placeHere=()=>{const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;return{language,region:navigator.language,zone,currency:homeMoney(zone)};};
function openSheetHere(t){const file=sheetHere(t);if(file)void sheetView.take(file);return Boolean(file);}
async function attachDocument(file){
  if(!file)return;
  if(isBook(file.name)&&!childHere){void books.take(file);return;}
  // FILES-AS-THEY-ARE-1: a photo or a song chosen here goes where a dropped one goes.
  const kind=kindOf(file);if(kind==="photo"){void attachPhotoFile(file);return;}if(kind==="song"&&!childHere){music.open();music.choose([file]);return;}
  if(answering()||state.readingDocument){info("Wait for the current step to finish, then add the document.");return;}
  const t=current();if(!t)return;
  const verdict=gateToolCall("file-read",{path:file.name},state.toolPermissions);
  if(verdict.decision==="deny"){info("Aegis did not open this file. Its name looks like a credential, or file reading is off in Tool permissions.");return;}
  // PDF-SMALLER-1: the file itself, for "make this PDF smaller". Also one she can't read, such as a scan.
  const held=/\.pdf$/i.test(file.name)?{file,doc:t.document,since:t.messages.length}:null;if(held)pdfHeld.set(t,held);else pdfHeld.delete(t);
  const reading=state.readingDocument={thread:t,name:file.name,page:0,total:0};
  renderComposer();
  try{
    if(file.size>DOCUMENT_LIMITS.bytes)throw new Error("This file is over 25 MB. Choose a smaller one, or save the pages you need as a new file.");
    const table=sheetKind(file.name);if(table)tableFile??=await import("./table-file.mjs");
    const scan=new AbortController(),doc=table?await tableFile.readTableFile(file.name,new Uint8Array(await file.arrayBuffer()),placeHere()):await readDocument(file.name,new Uint8Array(await file.arrayBuffer()),{onPage:(page,total)=>{reading.page=page;reading.total=total;renderAttached();},
      scans:createTextReader,signal:scan.signal,onScan:(page,total)=>{Object.assign(reading,{scan,page,total});renderAttached();}});
    // ASK-PAPER-1: the payments of a statement that is a PDF are added up too.
    if(held){tableFile??=await import("./table-file.mjs");tableFile.withStatement(doc,placeHere());}
    doc.since=t.messages.length;t.document=doc;delete t.photo;if(held)held.doc=doc;if(/\.docx$/i.test(file.name))wordHeld.set(t,{file,doc});if(table)sheetHeld.set(t,{file,doc});learnPaper(doc);
    info(`Ask anything about ${doc.name}. It stays on your own devices.`+(doc.cut?" It is so long that I read only its first part.":"")+(doc.scanned?.length?" Its scanned pages were read from pictures, so check names and amounts that matter.":"")+(doc.unread.length?` She found no readable text on ${doc.unread.length} of its ${doc.total} pages.`:""));
  }catch(error){
    info(["NotFoundError","NotReadableError"].includes(error?.name)?"This file was moved or changed. Choose it again.":(plainTrouble(error))+(t.document?` ${t.document.name} is still attached.`:""));
  }finally{state.readingDocument=null;renderComposer();}
  if(current()===t)el.prompt.focus();
}
// TYPE-AHEAD-1: the box stays open while she answers. What is sent meanwhile
// waits for its turn, and "stop" is meant for the answer under way.
let turnWatch=0;
function waitTurn(content,draft){
  if(isStop(content)){el.prompt.value="";syncComposerDraft();renderComposer();el.cancel.click();return;}
  // ANSWER-HER-1: "yes" and "no" are the answer to what she asks. Going on to something else is a no.
  const asked=!!state.approval,reply=asked?approvalAnswer(content):null;
  if(reply!==null){el.prompt.value="";syncComposerDraft();renderComposer();resolveApproval(reply);return;}
  // PC-REAL-2: a question about the plan on the card leaves the card where it is.
  const about=asked&&language==="en"&&answers.here?.planAsked(content,state.approval.preview?.look);
  if(about){el.prompt.value="";syncComposerDraft();state.approval.said=about;renderComposer();syncOlympus();return;}
  state.pendingSend={thread:current(),draft};renderComposer();
  if(asked)resolveApproval(false);
  info(asked?"She leaves that undone. Your message is next.":"Your message goes out when she has finished. Press Stop to send it now, or Esc to keep it here.");
  clearInterval(turnWatch);
  turnWatch=setInterval(()=>{
    if(state.busy&&state.pendingSend)return;
    clearInterval(turnWatch);flushPendingSend();
  },150);
}
// A question that did not get its answer goes back into the box, above
// whatever was typed there meanwhile.
function giveBack(t,text){
  const typed=el.prompt.value;
  t.draft=typed.trim()&&typed.trim()!==text.trim()?`${text}\n${typed}`:text;
  if(current()===t)el.prompt.value=t.draft;
}
function cancelQueuedAsk(){
  state.pendingSend=false;
  info("Queued message cancelled. Choose Ask when your draft is ready.");
}
let tallFrom=0;
function renderComposer(){
  if(state.pendingSend&&!queuedDraftMatches())cancelQueuedAsk();
  // APP-LOAD-FAST-1: Ask works while she loads (the message waits).
  // Match the Enter path. Local commands need neither a model nor a
  // queue, and an edit always reaches submitPrompt, which explains a
  // refusal instead of leaving a silently dead button.
  const draft=asTyped(inEnglish(el.prompt.value.trim())||el.prompt.value.trim());
  const canAsk=state.editing||state.model.state==="ready"||modelLoading()||canWake()||
    (draft && (parseRoutineCommand(draft)||listOrMove(draft)||parseReminderCommand(draft,new Date())||parseMemoryCommand(draft)||
      (parseTaskCommand(draft,state.tasks)?.action??"run")!=="run"||
      (!state.editing&&(matchOwnerTool(draft)||parseAppRequest(draft)||parsePageRequest(draft)||parseToldAsk(draft,()=>toldFacts(current()))||parseSayInRequest(draft)||parseWordRequest(draft)||parseTextWork(el.prompt.value,textHere(current()))||parseQuickRequest(draft)||helloTo(draft,current())||parseWorldRequest(plainView(draft))||parseOddsRequest(draft)||parseNowRequest(plainView(draft))))));
  el.send.disabled=state.busy||!draft||!canAsk;
  el.send.hidden=state.busy||!!state.pendingSend;
  el.cancel.hidden=!state.busy&&!state.pendingSend;
  el.cancel.textContent=state.pendingSend&&!state.busy?"Cancel":"Stop";
  // DRAFT-BACK-1: what was cleared can come back, until something else is cleared.
  const clearedHere=!el.prompt.value&&!!el.clear.kept;el.clear.disabled=!el.prompt.value&&!clearedHere;
  if(clearedHere!==!!el.clear.back){el.clear.back=clearedHere;el.clear.querySelector("strong").textContent=clearedHere?"Bring the draft back":"Clear draft";}
  if(el.prompt.value.length<tallFrom&&!el.prompt.value.includes("\n")){tallFrom=0;delete $("composer").dataset.tall;}
  $("document-open").disabled=state.busy;
  renderAttached();renderSkill();renderPart();
  $("skill-open").disabled=state.busy;
  $("voice-in").disabled=state.busy&&state.voiceIn==="off";
  el.find.disabled=state.busy||!!state.pendingSend;
  syncOlympus();
}
function renderPersona(){
  const p=portraits[state.mode];
  el.portrait.src=p.image;
  el.prompt.placeholder=state.editing?EDIT_LABELS.promptHint:p.placeholder;
  // APP-AEGIS-NO-TAB-1: Athena is the only persona a conversation can
  // be in. Aegis has no mode and no tab — he surfaces only on security
  // events (the Obelisk verdict plate, a blocked-message verdict).
  // Historical messages stamped mode "aegis" still render under his
  // name in renderMessages; nothing new can be stamped that way.
  body.classList.add("mode-athena");
  syncHeroMotion();
  renderComposer();
}
let firstRun=null;
// AGREEMENT-1: asked once, before anything else. A child's grown-up has agreed. The browser proofs (webdriver) are no person.
const agreement=mountAgreement($("agreement"),{needed:!childHere&&!navigator.webdriver});
const aboutView=pageLater(()=>import("./about-view.mjs"),({createAboutView})=>createAboutView(el.dialog,{phone:platform==="android",model:()=>state.model,starting:()=>Boolean(state.startingModel),
  version:async()=>(await getUpdateCapability()).current_version,ready:()=>$("nav-diagnostics").click(),agreement:()=>agreement.open()}),{draw(){}});
function renderStatus(){
  firstRun?.woke();
  renderGreeting();
  const m=state.model,ready=m.state==="ready",starting=state.startingModel||m.state==="starting",preview=m.state==="preview";
  el.aboutModel.textContent=m.model;
  // PC-BRAIN-1: said wherever her model is named.
  el.composerModel.textContent=m.model+" · "+(m.brain_on?`on ${m.brain_on}`:ready?"on-device ready":"on-device not ready")
    +(state.reasoning.level!=="default"?" · reasoning "+REASONING_LABELS[state.reasoning.level]:"");
  aboutView.draw();
  renderPanel();
  renderComposer();
}
function renderVoice(){
  const supported=voiceAvailable(),on=state.voice.autoSpeak;
  $("voice-state").textContent=!supported?"Unavailable":on?"On":"Off";
  $("nav-voice").classList.toggle("selected",on&&supported);
  $("nav-voice").setAttribute("aria-pressed",String(on));
  renderPlaybackControl();
  // One of Kokoro's voices or silence, with the native reason she cannot speak.
  const line=$("nav-voice").querySelector(".ability-line");
  setWords(line,supported?"Read her answers aloud":plainTrouble(voiceSilenceReason({status:state.neuralVoice,persona:"athena"})));
  $("voice-pace").hidden=!supported;setWords($("pace-now"),PACE_NAMES[paceAt(state.voice.rate)]);
  $("nav-voices").hidden=!supported;$("voice-now").textContent=voiceOf(state.voice.who).name;
}
// APP-FACE-1 slice 2: the composer Voice-in control, wired to the
// voice-in.mjs decision layer (slice 1). The button is the owner's
// start/stop: the microphone is never on before this click, and the
// session state + the goddess presence it feeds are stamped on the
// button and the composer form. NO capture or recogniser is bound
// yet — the engine is chosen only by ADDON-VOICE-EVAL-1 verdicts
// (Hermes' measurements), so with no passing verdict the toggle
// refuses to start and says why instead of pretending to listen.
// One place to stop her voice. Whether answers are read aloud is set in the menu.
function renderPlaybackControl(){
  const button=$("read-aloud");
  button.hidden=state.speechStream!=="speaking"||!el.cancel.hidden;
}
function renderVoiceIn(){
  const button=$("voice-in");
  button.hidden=!(state.hearing?.available&&voiceInEngineChoice(VOICE_IN_MEASUREMENTS).engine);
  $("nav-wake").hidden=button.hidden;
  $("nav-wake").setAttribute("aria-pressed",String(state.wake));
  $("wake-state").textContent=!state.wake?"Off":state.wakeReady?"On":"Not listening";
  renderPlaybackControl();
  button.dataset.voiceInState=state.voiceIn;
  button.setAttribute("aria-pressed",String(state.voiceIn!=="off"));
  button.textContent=talking()?"End talk":"Talk";
  el.form.dataset.voiceIn=state.voiceIn;
  el.form.dataset.goddessPresence=voiceInPresenceActivity(state.voiceIn);
  syncPresence();kitchen?.sync();
}
function toggleVoiceIn(){
  if(!talking()){
    if(meeting.listening){info("She is taking notes with the microphone. Pause or finish the notes first.");return;}
    if(translator.listening){info("The translator is using the microphone. Stop it first.");return;}
    if(dictation.listening){info("She is writing down what you say. Finish that first.");return;}
    const choice=voiceInEngineChoice(VOICE_IN_MEASUREMENTS);
    if(!choice.engine||!state.hearing.available){
      info((choice.engine?state.hearing.reason:choice.reason)+" Mic motion reacts to sound without transcribing it.");
      renderVoiceIn();return;
    }
    if(!navigator.mediaDevices?.getUserMedia){info("Microphone access is unavailable in this build.");return;}
    // APP-FACE-2 slice 2 barge-in hook: the owner starting to speak
    // while Athena is speaking interrupts her first (see
    // interruptSpeech) — she never talks over the owner.
    if(state.speechStream==="speaking"&&state.speechMessage) interruptSpeech("barge_in");
    stopMic();
    voiceSession++;wokenByName=false;
    state.aegisBlock=0;state.turnError="";state.hearingError="";
    // Loading her hearing now keeps the first answer quick. She answers aloud, so her voice too.
    void tongues.warm().catch(()=>{});warmVoice();
    state.voiceIn=voiceInSessionPlan({ownerStarted:true}).state;
    info("Go ahead. Your voice stays on this device and isn't saved.");
    renderVoiceIn();
  }else{
    stopTalking();
    infoBriefly("Microphone off.");
  }
}
// ATHENA-HEARS-1: one press starts a spoken conversation and one press ends
// it. HANDS-FREE-1: so does her name, once the owner has switched that on, and
// in a conversation the owner can talk over her.
const talking=()=>!["off","blocked","error"].includes(state.voiceIn);
const ear=createEar({
  speech(){
    if(ear.mode!=="turn")return handsFree.speech();
    brainBack();state.voiceIn=voiceInTransition(state.voiceIn,"vad_speech");renderVoiceIn();
  },
  timeout(){
    state.voiceIn=voiceInTransition(state.voiceIn,"session_timeout");
    info(state.wake&&state.wakeReady?"Say “Athena” when you need me.":"Microphone off. Nobody spoke for a while.");renderVoiceIn();
  },
  failed:message=>failHearing(message),
  sound:audio=>handsFree.sound(audio),
  early:audio=>handsFree.early(audio),
  // In the owner's own turn the ear has already closed.
  utterance:audio=>void(ear.active?handsFree.utterance(audio):hearUtterance(audio)),
});
const speakingAloud=()=>state.speechStream==="speaking"||!!worldSaying;
const nativeInvoke=(name,args)=>globalThis.__TAURI__.core.invoke(name,args);
let wokenByName=false,floorSession=0,spokenAsk=null,overHer=false;
// An ask that was done without a line in the chat, such as "go home". Its words are not put back in the Ask bar.
let acted=false;
const handsFree=createHandsFree({
  listen:audio=>state.wakeReady?nativeInvoke("athena_wake_hear",audio):null,
  restart:()=>state.wakeReady?nativeInvoke("athena_wake_start"):null,
  transcribe:hearWords,
  keepLast:ms=>ear.keepLast(ms),echo:()=>ear.ignoreThisLoud(),
  saying:()=>worldSaying||(state.speechStream==="speaking"&&state.speechPlan
    ?state.speechPlan.chunks.slice(Math.max(0,state.speechIndex-1),state.speechIndex+2).map(chunk=>chunk.text).join(" "):""),
  ending:()=>!worldSaying&&!!state.speechPlan&&!state.speechPlan.open&&state.speechIndex>=state.speechPlan.chunks.length-1,
  soften:on=>neuralPlayer?.soften(on),
  floor(){
    stay.wake();
    overHer=state.speechStream==="speaking"&&!!state.speechMessage;
    if(!talking()){
      voiceSession++;wokenByName=true;
      state.aegisBlock=0;state.turnError="";state.hearingError="";state.voiceError="";
      state.voiceIn=voiceInSessionPlan({ownerStarted:true}).state;
    }
    floorSession=voiceSession;
    if(state.voiceIn==="listening"){brainBack();state.voiceIn=voiceInTransition(state.voiceIn,"vad_speech");}
    if(state.speechStream==="speaking"&&state.speechMessage)interruptSpeech("barge_in");
    if(world.talking)world.hush();
    stopMic();stopClip();
    info("Listening…");renderVoiceIn();
  },
  words:text=>void takeFloorWords(text),
  lost(message){if(floorSession===voiceSession&&talking())failHearing(message);},
});
// Words said to her by name, or over her voice.
async function takeFloorWords(text){
  if(floorSession!==voiceSession||state.voiceIn!=="hearing")return;
  ear.close();
  state.voiceIn=voiceInTransition(state.voiceIn,"vad_utterance_end");
  const again=note=>{state.voiceIn=voiceInTransition(state.voiceIn,"stt_final_pass");info(note);renderVoiceIn();};
  // "That's enough" after her "Shall I go on?" ends the answer, not the conversation.
  if(answersHer(state.speechMessage,text)){state.voiceIn=voiceInTransition(state.voiceIn,"stt_final_pass");renderVoiceIn();return;}
  if(isStop(text))bell.stop();
  if(isStop(text)&&!stopwatchAsk(text)&&!world.isOpen&&!kitchen?.takesStop(text)&&!metronomeView.takesStop(text)&&!beatsView.takesStop(text)&&!prompterView.takesStop(text)&&!practiceView.takesStop(text)&&!workoutView.takesStop(text)&&!takesBack(text,true)){
    if(state.busy||state.pendingSend)el.cancel.click();else endSpokenTurn();
    return;
  }
  if(!text){
    tones.play("wake");
    return again("Go ahead. Your voice stays on this device and isn't saved.");
  }
  // A voice, perhaps not the owner's, never answers an approval.
  if(state.approval)return again("Answer the request on the screen first. It can't be approved by voice.");
  // "Slower" and "go on" are for her voice: what she is writing goes on, and so does the conversation.
  if(toHerVoice(text,overHer)){state.voiceIn=voiceInTransition(state.voiceIn,"stt_final_pass");renderVoiceIn();return;}
  if(state.busy||state.pendingSend){
    // A new question replaces the one she is still working on.
    const session=voiceSession;
    renderVoiceIn();
    await stopAnswering();
    if(session!==voiceSession)return;
    if(state.busy)return again("She is still finishing the last request. Try again in a moment.");
  }
  receiveVoiceTranscript(text,true);
}
// "Stop" quiets her. A conversation begun with her name ends there too.
function endSpokenTurn(){
  if(wokenByName||state.wake)stopTalking();
  else{state.voiceIn=voiceInTransition(state.voiceIn,"stt_final_pass");renderVoiceIn();}
  info(talking()?"Go ahead.":"Okay.");
}
async function toggleWake(){
  // On, but it could not listen: try again.
  if(state.wake&&!state.wakeReady)return startWake(true);
  state.wake=!state.wake;
  saveWakeWord(state.wake,deviceStorage());
  if(state.wake)return startWake(true);
  state.wakeReady=false;
  if(!talking())ear.close();
  infoBriefly("The microphone no longer listens for her name.");renderVoiceIn();
}
async function startWake(announce=false){
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("Microphone access is unavailable in this build.");
    await nativeInvoke("athena_wake_start");
    if(!state.wake)return;
    state.wakeReady=true;
    // Her hearing is loaded now, so the first answer is quick.
    void tongues.warm().catch(()=>{});warmVoice();
    if(announce)info(platform==="android"?"Say “Athena” any time this app is open. Your voice never leaves this device."
      :"Say “Athena” any time, even from another window. Your voice never leaves this device.");
  }catch(error){state.wakeReady=false;info(plainTrouble(error));}
  renderVoiceIn();
}
function failHearing(message){
  ear.close();
  // Trying again by itself could ask for the microphone over and over.
  state.wakeReady=false;
  state.voiceIn=talking()?voiceInTransition(state.voiceIn,"stt_error"):"error";
  state.hearingError=message;
  info(message);renderVoiceIn();
}
async function hearUtterance(audio){
  const session=voiceSession;
  state.voiceIn=voiceInTransition(state.voiceIn,"vad_utterance_end");
  renderVoiceIn();
  let text;
  try{text=await hearWords(audio);}
  catch(error){if(session===voiceSession)failHearing(String(error?.message??error));return;}
  // Stopped while the words were being worked out: they are dropped.
  if(session!==voiceSession||state.voiceIn!=="transcribing")return;
  text=withoutName(text);
  // In the kitchen "be quiet" ends her reading along and "stop" a ringing timer: the microphone stays open for "next".
  // "That's enough" after her "Shall I go on?" ends the answer, not the conversation.
  if(answersHer(state.speechMessage,text)){state.voiceIn=voiceInTransition(state.voiceIn,"stt_final_pass");renderVoiceIn();return;}
  if(isStop(text))bell.stop();
  if(isStop(text)&&!stopwatchAsk(text)&&!world.isOpen&&!kitchen?.takesStop(text)&&!metronomeView.takesStop(text)&&!beatsView.takesStop(text)&&!prompterView.takesStop(text)&&!practiceView.takesStop(text)&&!workoutView.takesStop(text)&&!takesBack(text,true)){stopTalking();infoBriefly("Okay.");return;}
  receiveVoiceTranscript(text,true);
}
let voiceSession=0;
function stopTalking(){
  if(!talking())return;
  voiceSession++;wokenByName=false;
  ear.close();handsFree.start(null);
  state.voiceIn=voiceInTransition(state.voiceIn,"owner_stop");
  renderVoiceIn();
}
// How the microphone should be open right now, or null for closed.
function earMode(){
  // Her recorded lines are short and can hold her own name.
  if(clipPlaying||state.voiceIn==="transcribing"||mic.active||meeting.listening||translator.listening||dictation.listening||tunerView.listening||recorder.listening)return null;
  const byName=state.wake&&state.wakeReady&&!(document.hidden&&platform==="android")?"name":null;
  if(!talking())return byName;
  if(speakingAloud())return "over";
  return state.busy||state.pendingSend||world.talking?byName:"turn";
}
function syncEar(){
  // The owner is mid-sentence.
  if(handsFree.busy&&ear.active)return;
  if(talking()&&(state.aegisBlock||state.turnError)&&state.voiceIn!=="transcribing")return stopTalking();
  const mode=earMode();
  if(mode===ear.mode)return;
  if(!mode)ear.close();
  if(state.voiceIn==="hearing")state.voiceIn="listening";
  handsFree.start(mode);
  if(mode)void ear.open(mode,wokenByName?{quietMs:9000}:{});
}
// The transcript entry point the capture layer calls. Partials preview in the hint only; a final is
// screened by Aegis (screenInput) and enters exactly as typed input
// (prompt + sendMessage) only when the screen passes it; a flagged
// final blocks the session and is never submitted or echoed back.
function receiveVoiceTranscript(text,isFinal){
  const echo=isFinal&&onlyEcho(text);
  // MISHEARD-1: "lit $126 four ways" is "split". What was typed never comes through here.
  // HEARD-MEDICINE-1: "Zertec" is Zyrtec, and only then her checked answers about it are found.
  if(language==="en"){text=echo?"":isFinal?putHeard(withoutFillers(text)):withoutFillers(text);if(isFinal)text=answers.here?.putMedicines(text)??text;}else if(echo)text="";
  const plan=voiceInTranscript({text,final:isFinal,findings:screenInput(text)});
  if(plan.action==="preview"){info(`Listening… ${plan.text}`);return plan;}
  if(plan.action==="discard"){
    if(state.voiceIn==="transcribing")state.voiceIn=voiceInTransition(state.voiceIn,"stt_final_pass");
    if(echo)info("That came through as one word over and over. Please say it once more.");
    renderVoiceIn();
    return plan;
  }
  if(plan.action==="block"){
    state.voiceIn=state.voiceIn==="transcribing"
      ?voiceInTransition(state.voiceIn,"stt_final_blocked"):"blocked";
    state.aegisBlock=Date.now();
    state.aegisReason=`Aegis blocked those words (${plan.ruleIds.join(", ")}). It was not sent.`;
    if(state.voice.autoSpeak)playClip("aegisBlocked");
    renderPanel();
    info(plan.reason);
    renderVoiceIn();
    return plan;
  }
  // A voice final is a new message; while an edit is open it would
  // have to overwrite the edit text and strand the pre-edit stash,
  // so it is refused plainly and the edit is left exactly as it was.
  if(state.editing)stopTalking();
  if(state.editing){info("Finish or cancel the edit before sending a voice message.");return plan;}
  if(state.voiceIn==="transcribing")
    state.voiceIn=voiceInTransition(state.voiceIn,"stt_final_pass");
  // While World is open, spoken words steer it: "fly to Japan".
  // WHERE-TO-1: "open my calendar" and "go home" leave the globe; it looked for a town called Chess.
  const from=world.isOpen&&language==="en"?whereTo(plan.text,{bare:true}):null;
  if(from&&!from.town&&!from.soft&&from.name!=="the world"){
    world.close();
    if(from.do==="leave"){infoBriefly("Okay.");renderVoiceIn();return plan;}
  }
  if(world.isOpen){world.hear(plan.text);renderVoiceIn();return plan;}
  // COOK-1: in the kitchen they are about the cooking.
  const away=language==="en"&&kitchen?.isOpen?whereTo(plan.text):null,leaves=away&&away.do!=="leave"&&!away.town&&!away.soft&&!/list|Lists|Reminders|Cook/.test(away.name??"");
  if(!leaves&&kitchen?.hear(plan.text)){renderVoiceIn();return plan;}
  // METRONOME-1: "faster" and "stop" while it beats. Anything else goes the usual way.
  if(metronomeView.hear(plan.text)){renderVoiceIn();return plan;}
  if(wheelView.hear(plan.text)){renderVoiceIn();return plan;}
  if(beatsView.hear(plan.text)){renderVoiceIn();return plan;}
  if(prompterView.hear(plan.text)){renderVoiceIn();return plan;}
  if(practiceView.hear(plan.text)){renderVoiceIn();return plan;}
  // WORKOUT-PARTS-1: "pause" and "skip" with both hands on the floor.
  if(workoutView.hear(plan.text)){renderVoiceIn();return plan;}
  if(roomplanView.hear(plan.text)){renderVoiceIn();return plan;}
  // Words typed but not sent are kept, whatever happens to the spoken ones.
  const typed=el.prompt.value,before=current()?.messages.length;
  el.prompt.value=spokenAsk=quickAsk.spoken?.(plan.text)??plan.text;
  renderComposer();
  acted=false;
  const asked=current(),went=()=>acted||state.busy||state.pendingSend||current()!==asked||asked?.messages.length!==before;
  let over=false;const done=()=>{over=true;};
  sendMessage(typed.trim()?{keepDraft:typed}:{}).then(done,done);
  // FAST-START-1: a page may have to be read first, so she looks again until it went or was turned down.
  const look=tries=>{
    if(went())return;
    if(!over){if(tries<9)queueMicrotask(()=>look(tries+1));else setTimeout(look,20,tries);return;}
    // Not accepted, and the notice says why. Leave it ready to send. What was typed meanwhile stays.
    if(el.prompt.value===spokenAsk)el.prompt.value=typed.trim()?typed+"\n"+plan.text:plan.text;
    stopTalking();renderComposer();
  };
  look(0);
  renderVoiceIn();
  return plan;
}
// APP-FACE-3 slice 2: the composer Look control, wired to the
// vision-look.mjs decision layer (slice 1). The button is the
// owner's invocation: the camera never runs before this click,
// one snapshot only. NO capture or vision runtime is bound in
// this UI yet — the bundled model's on-device vision path is
// device work (APP-FACE-5 / MOBILE-LAUNCH-2 measurements), so
// visionRuntimeAvailable() honestly reports none bound and the
// plan refuses with its reason instead of capturing a frame
// nothing can analyse or pretending Athena saw anything. The
// owner's current draft is the look prompt: it is Aegis
// input-screened first, and a flagged prompt blocks the look
// before any availability question is even asked.
const VISION_LOOK_LABELS = Object.freeze({
  off: "Off", capturing: "Looking", analysing: "Looking",
  done: "Seen", blocked: "Blocked", error: "Unavailable",
});
function visionRuntimeAvailable(){return false;}
function renderVisionLook(){
  const button=$("vision-look");
  button.hidden=!visionRuntimeAvailable();
  $("open-photos").hidden=!button.hidden;
  button.dataset.visionLookState=state.visionLook;
  button.setAttribute("aria-pressed",String(state.visionLook!=="off"));
  $("vision-look-state").textContent=VISION_LOOK_LABELS[state.visionLook];
  el.form.dataset.visionLook=state.visionLook;
  el.form.dataset.goddessPresence=visionLookPresenceActivity(state.visionLook);
  syncPresence();
}
function invokeVisionLook(){
  if(state.visionLook==="capturing"||state.visionLook==="analysing"){
    state.visionLook=visionLookTransition(state.visionLook,"owner_cancel");
    info("Look cancelled — the frame is discarded, nothing was stored or uploaded.");
    renderVisionLook();
    return;
  }
  const draft=el.prompt.value.trim();
  const plan=visionLookPlan({ownerInvoked:true,
    visionAvailable:visionRuntimeAvailable(),
    promptFindings:draft?screenInput(draft):[]});
  state.visionLook=plan.state;
  info(plan.reason);
  renderVisionLook();
}
// The frame/comment entry point the capture layer will call once
// a vision runtime is bound. Frame metadata is validated by the
// layer (never image bytes here): an invalid frame blocks the
// look. The model's comment is shown only with a passing Aegis
// output-gate verdict on its exact text — the caller passes
// gatePassed from the same gate that judges chat answers; a
// withheld or unjudged comment ends the look with nothing shown.
function receiveVisionComment(frame,commentText,gatePassed){
  if(state.visionLook==="capturing"){
    const check=visionFrameCheck(frame);
    if(!check.ok){
      state.visionLook=visionLookTransition(state.visionLook,"frame_blocked");
      info(check.reason);
      renderVisionLook();
      return check;
    }
    state.visionLook=visionLookTransition(state.visionLook,"frame_captured");
  }
  const plan=visionCommentPlan({text:commentText,gatePassed});
  if(!plan.show){
    state.visionLook=state.visionLook==="analysing"
      ?visionLookTransition(state.visionLook,"frame_blocked"):"blocked";
    info(plan.reason);
    renderVisionLook();
    return plan;
  }
  if(state.visionLook==="analysing")
    state.visionLook=visionLookTransition(state.visionLook,"comment_ready");
  info(plan.text);
  renderVisionLook();
  return plan;
}
// APP-FACE-2 slice 2: Athena's answer speech, wired to the
// speech-stream.mjs decision layer (slice 1). Both entry points —
// the per-message Listen button and auto-speak — go through
// startSpeechStream, so an answer is spoken sentence-chunk by
// sentence-chunk from ONE plan, and only gate-passed text is
// speakable: a message exists in the thread only because the Aegis
// output gate passed its exact text (withheld drafts never become
// messages), which is the gatePassed this plan requires. Aegis
// messages are never read aloud (toggleSpeak below says why): the
// stream layer plans Athena's answers only and refuses the aegis
// persona, Aegis is never auto-spoken, and his only voice is the
// pre-rendered cast verdict clip.
function renderSpeechStream(){
  if(state.speechStream!=="speaking")access.captionDone();
  if(state.speechStream!=="speaking" && !clipPlaying && voiceLevelFrame)clearVoiceLevel();
  renderPlaybackControl();
  el.messages.dataset.speechStream=state.speechStream;
  el.messages.dataset.goddessPresence=speechStreamPresenceActivity(state.speechStream);
  syncPresence();
  readAlong?.sync();bookAlong?.sync();
}
// ATHENA-ALIVE-2: her stage follows the ONE presence state folded
// from the real signals (ui/athena-presence.mjs). Called by every
// renderer whose state feeds it; a no-op when nothing changed.
function syncPresence(){
  syncEar();
  const next=resolvePresence({
    busy:state.busy, speechStream:clipPlaying?"speaking":state.speechWaits&&state.speechStream==="speaking"?"idle":state.speechStream,
    voiceIn:hearing?"hearing":ear.mode==="turn"||["hearing","transcribing"].includes(state.voiceIn)?state.voiceIn:"off",
    visionLook:state.visionLook, aegisBlocked:!!state.aegisBlock,
    composing:document.activeElement===el.prompt&&!!el.prompt.value.trim(),
  });
  if(!presenceChanged(presence,next)){syncOlympus();return;}
  presence=next;
  hero.dataset.presence=next.activity;
  hero.dataset.attentive=String(next.attentive);
  body.dataset.athenaPresence=next.activity;
  syncOlympus();
}
// Kokoro unavailable or failed: the stream ends through the
// machine's playback_error (speaking -> error, and error -> start
// stays open for the next Listen), every speaking field clears so
// nothing claims to be speaking, and the reason is shown. Silence
// is the only fallback.
function failSpeechStream(reason){
  neuralPlayer?.stop();
  if(state.speechStream==="speaking") state.speechStream=speechStreamTransition(state.speechStream,"playback_error");
  state.speaking=null;state.speechPlan=null;state.speechIndex=0;state.speechMessage=null;
  state.voiceError=reason;
  info(reason);
  renderSpeechStream();renderMessages();
}
function speakNextChunk(){
  const m=state.speechMessage;
  if(!m||state.speechStream!=="speaking")return;
  const chunk=nextSpeechChunk(state.speechPlan,state.speechIndex),waits=!chunk&&!!state.speechPlan.open;
  // SPEAK-EARLY-1: she has said all that is written. The next words wake this again.
  if(waits!==!!state.speechWaits){state.speechWaits=waits;renderSpeechStream();}
  if(waits)return;
  if(!chunk&&state.speechPlan.more){
    // SPOKEN-SHARE-1: she has asked "Shall I go on?" and keeps her place.
    const left=state.speechPlan.more,short=!!state.speechPlan.short;
    state.speechStream=speechStreamTransition(state.speechStream,"barge_in");
    state.speaking=null;state.speechPlan=null;state.speechIndex=0;state.speechLeft=left;
    shared={of:m,at:Date.now(),short};held={length:current()?.messages.length,at:Date.now()};
    renderSpeechStream();renderMessages();
    return;
  }
  if(!chunk){
    state.speechStream=speechStreamTransition(state.speechStream,"queue_end");
    state.speaking=null;state.speechPlan=null;state.speechIndex=0;state.speechMessage=null;onceAt=null;
    const next=afterSpeech;afterSpeech=null;
    if(next?.of===m&&startSpeechStream(next.say))return;
    renderSpeechStream();renderMessages();
    return;
  }
  if(voiceEngineFor({status:state.neuralVoice,persona:"athena",failed:state.neuralFailed})!=="neural"){
    failSpeechStream(voiceSilenceReason({status:state.neuralVoice,persona:"athena",failed:state.neuralFailed}));
    return;
  }
  // ATHENA-VOICE-1: her Kokoro voice, from the frozen post-gate plan
  // only. The player's ordered producer synthesises this chunk
  // first, then keeps decoded chunks buffered ahead of playback.
  // A rapid stop and replay can reuse the same message. Only the plan
  // that owns this chunk may advance or fail the current playback.
  access.caption(chunk.text);
  const owner=state.speechPlan;
  player().speakChunk(state.speechPlan.chunks,chunk.index).then(played=>{
    if(state.speechPlan!==owner||state.speechStream!=="speaking")return;
    if(played){state.speechIndex+=1;speakNextChunk();}
    else{state.neuralFailed=true;failSpeechStream(voiceSilenceReason({status:state.neuralVoice,persona:"athena",failed:true}));}
  }).catch(()=>{
    if(state.speechPlan!==owner||state.speechStream!=="speaking")return;
    state.neuralFailed=true;
    failSpeechStream(voiceSilenceReason({status:state.neuralVoice,persona:"athena",failed:true}));
  });
  trackVoiceLevel();
}
/** What she says once an answer has been read to its end. */
let voiceAsked=null,afterSpeech=null;
// SAY-IN-1: what the owner asked before the question at `at`, newest first: "and in French?" goes with it.
/** With the translator just opened for Spanish, "how do I say good night" is about Spanish. */
const translatorTongue=last=>{const named=last?.source==="translate"&&/ for (.+) and (.+?)\. /.exec(last.content)?.slice(1).find(name=>name!=="English");return named?[`how do you say hello in ${named}`]:[];};
const askedUpTo=(messages,at=messages.length)=>messages.slice(Math.max(0,at-24),at).filter(m=>m.role==="user"&&typeof m.content==="string").map(m=>m.content).slice(-8).reverse();
let tongueVoices=null,tonguesAsked=0;
const tongueHere=()=>{const last=current()?.messages.at(-1);return {speaks:tongueVoices??[],last:last&&!["translate","sayin"].includes(last.source)?last.content:"",shown:!!current()?.photo};};
/** The languages she can say aloud here. Asked again now and then while there are none: her voice may still be on its way. */
function learnTongues(){
  if(!nativeAvailable()||tongueVoices?.length||Date.now()-tonguesAsked<20_000)return null;
  tonguesAsked=Date.now();
  return Promise.resolve(nativeInvoke("athena_languages")).then(can=>{tongueVoices=can?.speaks??[];if(tongueVoices.length)renderMessages();},()=>{});
}
/** The words of another language in an answer: {words, code}, or null. */
function sayingOf(thread,m){
  if(m.role!=="assistant"||m.cut||m.source&&m.source!=="sayin")return null;
  const at=thread?.messages.indexOf(m)??-1,ask=at>0?thread.messages[at-1]:null;
  if(ask?.role!=="user"||typeof ask.content!=="string"||ask.content.length>320)return null;
  const saying=sayingIn(m.content,ask.content,askedUpTo(thread.messages,at-1),m.source==="sayin");
  if(saying)void learnTongues();
  return saying;
}
/** Read aloud, an answer of the app is said in the language it is about, and never with English sounds. */
function sayingPlan(m){
  // WORDS-MORE-1: "KEEN-wah" is for the eye; aloud she says the word itself.
  if(m.source==="words"||m.source==="exact"){const aloud=wordAloud(m.content);return aloud===m.content?null:speechChunkPlan({text:aloud,gatePassed:true,persona:"athena"});}
  const saying=!m.source||m.source==="sayin"?sayingOf(state.threads.find(t=>t.messages.includes(m)),m):null;if(!saying)return null;
  // Of her model's answers, only one that is those words and nothing more.
  if(!m.source&&(m.content.replaceAll("*","").trim()!==saying.words||!tongueVoices?.includes(saying.code)))return null;
  const parts=sayingAloud(saying,tongueVoices??[]);if(parts.length>1)saidInTongue.set(parts[1],saying.code);
  return Object.freeze({speakable:true,chunks:Object.freeze(parts.map((text,index)=>Object.freeze({index,text,final:index===parts.length-1}))),truncated:false,before:"",refused:null,reason:"The app's own answer, in two languages."});
}
async function hearSaying(saying,pace=1){
  if(mustBeQuiet()){info("The microphone is in use. Stop that first, then press it again.");return;}
  stopMic();
  try{await sayInTongue([saying.words],saying.code,pace);}catch{info("Her voice stopped working, so go by the spelling.");}
}
function startSpeechStream(m,growing=null,from=0){
  // A reminder that came due while she was closed is ready before her voice
  // is: it waits for that answer instead of failing on it.
  if(state.neuralVoice.checking&&voiceAsked){void voiceAsked.then(()=>{if(!speakingAloud()&&!mustBeQuiet())startSpeechStream(m);});return false;}
  stopMic();stopClip();
  // Listening to a different answer while one is speaking stops
  // the current stream first (the machine has no speaking->start).
  if(state.speechStream==="speaking"&&state.speechMessage!==m) stopSpeech();
  const replay=state.speechStream==="interrupted"&&state.speechMessage===m;
  if(state.speechStream==="interrupted"&&!replay){
    // A different message was chosen: dismiss the interrupted
    // partial (the machine's only exit besides replay), then start.
    state.speechStream=speechStreamTransition(state.speechStream,"owner_dismiss");
    state.speechMessage=null;
  }
  // READ-ON-1: `from` letters of it were heard before she was stopped; she goes on after them.
  let plan=growing??sayingPlan(m)??speechChunkPlan({text:herWords(m),gatePassed:true,persona:"athena",from});
  // SPOKEN-SHORT-1: what the app answers itself is said as its gist. That there is more, she says once in a chat.
  const way=!growing&&!from&&!replay?comesInParts(m):"";if(way){const chat=current(),brief=appSaid.has(m)||m.source==="exact"?answers.here?.shortPlan(m.content,!saidMore.has(chat)):null;if(brief)saidMore.add(chat);plan=brief??(way==="parts"?sharePlan(plan):null)??plan;}
  if(!plan.speakable){info(plan.reason);return false;}
  state.neuralFailed=false;state.voiceError="";
  state.speechPlan=plan;state.speechIndex=0;state.speechMessage=m;state.speaking=m;state.speechWaits=false;state.speechLeft=0;
  if(replayLine){leftChat();replayLine="";}
  state.speechStream=speechStreamTransition(state.speechStream,replay?"owner_replay":"start");
  renderSpeechStream();renderMessages();
  speakNextChunk();
  // Unavailable Kokoro already ended the stream (with its reason
  // shown) inside speakNextChunk; say so instead of claiming speech.
  return state.speechStream==="speaking";
}
// SPEAK-EARLY-1: she starts to speak after her first sentence, while the rest
// is still being written. `early` is the answer of this turn: the plan that
// grows with it, and the message it will be. Its text is what the gate has
// already released (stream_gate.rs), put through the same corrections as the
// finished answer, so a claim the app would take back is not said aloud.
const EARLY_CHARS=45,EARLY_EVERY=90,EARLY_AHEAD=2;
// "I have not set a reminder." in front of an answer is taken out again once
// the answer behind it is long enough (withoutAside).
const EARLY_ASIDE=/^\s*I (?:have|haven|did|do)\b/i,ASIDE_CHARS=110;
let early=null;
// READ-ALONG-1: the passage she is saying is lit where it stands in the chat, and
// the chat moves along with her voice (ui/read-along.mjs). While she still
// writes, the answer stands in its draft; afterwards in its own message.
readAlong=createReadAlong({scroller:el.workspace,speaking:()=>state.speechStream==="speaking",still:()=>reduceMotion.matches||document.documentElement.dataset.motion!=="running",telling(){
  const m=state.speechMessage;
  if(state.speechStream!=="speaking"||!m||!state.speechPlan||$("olympus").dataset.view!=="chat")return null;
  const draft=early?.message===m&&state.progress?.draft?document.getElementById("chat-progress-content"):null;
  const root=draft??written.get(m)?.text;
  // Lit when it is heard, not while its sound is still being made.
  return root?{root,plan:state.speechPlan,place:neuralPlayer?.place()??null,grows:!!draft}:null;
}});
/** Whether answers of this turn are read aloud by the chat itself. */
const answersAloud=mode=>!worldAsking&&(state.voice.autoSpeak&&mode==="athena"||talking()&&voiceAvailable());
function readEarly(){
  const e=early,draft=state.progress?.draft??"",now=performance.now();
  if(!e||e.over||e.id!==state.requestSeq||draft.length<(EARLY_ASIDE.test(draft)?ASIDE_CHARS:EARLY_CHARS)||now-e.looked<EARLY_EVERY)return;
  e.looked=now;
  // Stopped by the owner, or her voice failed: this answer is not read on.
  if(e.message&&(state.speechMessage!==e.message||state.speechStream!=="speaking")){e.over=true;return;}
  if(!e.message&&(speakingAloud()||world.isOpen||state.neuralVoice.checking||!answersAloud(e.mode)))return;
  const ahead=e.message?e.growing.plan.chunks.length-state.speechIndex-(state.speechWaits?0:1):0;
  if(ahead>=EARLY_AHEAD)return;
  const text=withoutSaveLine(withoutAside(draft,e.question),e.question);
  if(untrueDone(text,e.calls,asksForText(e.question))||!e.growing.feed(text,ahead,!!state.speechWaits))return;
  if(e.message){e.message.content=text;return readOn();}
  e.message={role:"assistant",content:text,mode:e.mode,ts:new Date()};
  if(!startSpeechStream(e.message,e.growing.plan)){e.over=true;e.message=null;}
}
/** Nothing of this answer has been read yet. */
function beginEarly(e){if(e)Object.assign(e,{growing:createGrowingPlan(),message:null,looked:0,over:false,goOn:false});}
/** Her plan has grown: go on if she was waiting for it, or have it ready in time. */
function readOn(){if(state.speechWaits)speakNextChunk();else neuralPlayer?.more();}
/** The answer is finished. False when it still has to be read from its start. */
function finishEarly(e,reply){
  if(!e?.message||state.speechStream==="error")return false;
  // READ-ALONG-1: what she began to read is this answer now. Stop, Replay and
  // Read on stand under it, and it is lit where it is written.
  const hers=state.speechMessage===e.message;
  if(hers){state.speechMessage=reply;if(state.speaking===e.message)state.speaking=reply;e.message=reply;renderMessages();}
  if(hers&&e.goOn&&state.speechStream==="interrupted"){startSpeechStream(reply,null,state.speechLeft);return true;}
  if(!hers||state.speechStream!=="speaking")return true;
  const made=e.growing.plan.chunks.length;
  if(!e.growing.finish(reply.content)){stopSpeech();return false;}
  // What is planned already may be sound by now; only what came with the end can still be held back.
  const part=comesInParts(reply)==="parts"?sharePlan(e.growing.plan,made):null;
  if(part){e.growing.plan.chunks.splice(made,Infinity,...part.chunks.slice(made));e.growing.plan.more=part.more;}
  readOn();return true;
}
/** What she began to read is not the answer: stop, or with `gently` end after the words already planned. */
function dropEarly(e,gently=false){
  if(!e)return;
  e.over=true;e.growing.close();
  if(!e.message||state.speechMessage!==e.message||state.speechStream!=="speaking")return;
  if(!gently)stopSpeech();else if(state.speechWaits)speakNextChunk();
}
// The barge-in / owner-stop decision: synthesis stops now, the
// partial answer is marked interrupted, the unspoken queue is
// discarded, and nothing resumes silently — Listen on the same
// message is an explicit owner replay that starts the answer over
// (startSpeechStream's owner_replay path). Playback state is
// cleared either way, so the goddess presence never claims
// speaking once playback has stopped.
/** What stood in the chat when she was stopped, and when. */
let held=null;
// VOICE-ASKS-1: "slower", "wait", "go on", "turn it down", said or typed while she reads
// an answer or just after she was stopped. They are done where she is, without a
// line in the chat, and she goes on with the sentence she was in. `over` when the
// words were heard over her voice, which has stopped her already. False when
// they are about something else, so they go the usual way.
const NOW_HELD=120_000;
// SPOKEN-SHARE-1: in a spoken conversation a long answer stops once, and she asks whether to go on
// (spoken-share.mjs). `shared`: the answer she asked about, and when.
let shared=null;
const saidMore=new WeakSet;
function comesInParts(m){
  if(!talking()||mustBeQuiet()||language!=="en")return "";
  const messages=current()?.messages??[],at=messages.indexOf(m);
  const asked=(at<0?messages:messages.slice(0,at)).findLast(each=>each.role==="user")?.content;
  if(!asked||m.mode!=="athena"||messages.slice(at<0?messages.length:at+1).length)return "";
  // HEAVY-ALOUD-1: "gist": only its own short form, never cut in two.
  return mayShare(asked,m.content)?"parts":mayGist(asked,m.content)?"gist":"";
}
/** "Yes" and "no" to her "Shall I go on?". */
function answersHer(m,content){
  if(!m||shared?.of!==m||state.speechStream!=="interrupted"||current()?.messages.at(-1)!==m||Date.now()-shared.at>NOW_HELD)return false;
  // After the short form the last thing she said was a question of its own: "yes" is its answer.
  const said=shared.short?answers.here?.wantsRest(content)?"on":null:goesOn(content);
  if(said==="on"){shared=null;info("");startSpeechStream(m,null,state.speechLeft);}
  else if(said==="off"){shared=null;stopSpeech();state.speechLeft=0;info("");renderMessages();}
  return !!said;
}
function toHerVoice(content,over=false){
  const m=state.speechMessage,reads=state.speechStream==="speaking",still=state.speechStream==="interrupted",writes=!!early?.message&&early.message===m&&state.busy;
  if(!m||!reads&&!still||topDialog(document)||!writes&&!current()?.messages.includes(m))return false;
  if(answersHer(m,content))return true;
  const ask=parseVoiceAsk(content);
  if(!ask)return false;
  const goOn=()=>{
    if(!over)return;
    // Stopped while she writes: what is written so far is only a part of it.
    if(writes)early.goOn=true;else startSpeechStream(m,null,state.speechLeft);
  };
  if(ask.does==="wait"){
    if(reads)interruptSpeech("barge_in");
    if(writes)early.goOn=false;
    infoBriefly("I wait. Say or type “go on”, and I read on.");
    return true;
  }
  if(ask.does==="on"){
    if(reads)return ask.sure;
    // "Continue", typed long after or under something newer, asks for more of the story.
    if(!writes&&!ask.sure&&(current().messages.at(-1)!==m&&current().messages.length!==held?.length||Date.now()-(held?.at??0)>NOW_HELD))return false;
    if(writes){early.goOn=true;info("I read on as soon as it is written.");}
    else{info("");startSpeechStream(m,null,state.speechLeft);}
    return true;
  }
  if(!reads&&!over)return false;
  if(ask.does==="pace"){
    const next=nextPace(state.voice.rate,ask.to);
    setPace(next.rate);goOn();infoBriefly(paceReply(next,ask.to));
    return true;
  }
  // While music plays, "turn it down" is for the music.
  if(music.player.playing||platform!=="android"&&!onPc())return false;
  if(platform==="android"){goOn();infoBriefly(PHONE_VOLUME);return true;}
  goOn();
  void pcVolume({by:16*ask.to}).then(volumeReply,error=>plainTrouble(error)).then(infoBriefly);
  return true;
}
/** The same words in a quiet moment: a setting, as "speak slower" is. */
function voiceSetting(said){
  const ask=parseVoiceAsk(said),last=current()?.messages.at(-1)?.source;
  if(ask?.does==="pace"&&(state.voice.autoSpeak||talking()||state.speechStream==="interrupted"))return {set:"pace",to:ask.to};
  return ask?.does==="volume"&&!music.player.playing&&last!=="home"?{set:"volume",to:ask.to}:null;
}
function interruptSpeech(event){
  const m=state.speechMessage;
  // What a view or the home screen said has no answer in the chat to press Replay under.
  const canReplay=event==="barge_in"&&$("olympus").dataset.view==="chat"&&!!current()?.messages.includes(m);
  // READ-ON-1: past her first sentence, she can go on from the one she was in.
  const place=neuralPlayer?.place(),passage=state.speechPlan?.chunks[place?.index??state.speechIndex];
  const within=place&&passage?lettersBefore(passage.text,{samples:place.sound.getChannelData(0),rate:place.sound.sampleRate},place.seconds):0;
  const left=event==="barge_in"&&state.speechPlan?speechPlace(state.speechPlan,place?.index??state.speechIndex)+within:0;
  const decision=speechBargeIn({spokenChunks:state.speechIndex,totalChunks:state.speechPlan?state.speechPlan.chunks.length:0,canReplay,canReadOn:left>0});
  replayLine=canReplay?decision.reason:"";
  neuralPlayer?.stop();
  state.speaking=null;state.speechPlan=null;state.speechIndex=0;state.speechLeft=left;
  state.speechStream=speechStreamTransition(state.speechStream,event);
  if(event!=="barge_in"){state.speechMessage=null;}
  held=event==="barge_in"?{length:current()?.messages.length,at:Date.now()}:null;
  infoBriefly(decision.reason);
  renderSpeechStream();renderMessages();
  return m;
}
function toggleSpeak(m){
  if(state.speaking===m){
    if(state.speechStream==="speaking"&&state.speechMessage===m){interruptSpeech("barge_in");return;}
    neuralPlayer?.stop();state.speaking=null;renderMessages();return;
  }
  if(m.mode!=="athena"){
    // Aegis (or any non-Athena mode) has no text-reading voice:
    // silent, with the reason shown, and any live Athena speech
    // is left exactly as it was.
    info(voiceSilenceReason({status:state.neuralVoice,persona:m.mode}));
    return;
  }
  // READ-ON-1: after a stop, this button goes on from the passage she was in.
  if(state.speechLeft>0&&state.speechStream==="interrupted"&&state.speechMessage===m){startSpeechStream(m,null,state.speechLeft);return;}
  startSpeechStream(m);
}
// One signal drives lips, crown, filaments, halo and all six stars.
// Clip playback and the live Kokoro queue never share a stale meter.
let voiceLevelFrame=0, clipMeter=null;
// The one loudness reading of whatever is really playing, 0 in silence.
const playingSound=()=>state.speechStream==="speaking"&&neuralPlayer?neuralPlayer.sound():clipMeter?.();
function clearVoiceLevel(){
  cancelAnimationFrame(voiceLevelFrame);
  voiceLevelFrame=0;
  hero.dataset.voiceDriven="false";
  hero.dataset.brightness="0";
  body.style.setProperty("--athena-voice","0");
}
function trackVoiceLevel(){
  if(voiceLevelFrame)return;
  stopMic();
  const step=()=>{
    const live=state.speechStream==="speaking" && neuralPlayer;
    if(!live&&!clipMeter){clearVoiceLevel();return;}
    const audible=hero.dataset.live==="true" && !reduceMotion.matches &&
      document.documentElement.dataset.motion==="running" && !state.aegisBlock;
    const sound=audible?(live?neuralPlayer.sound():clipMeter()):null;
    if(hero.dataset.voiceDriven!==String(audible))hero.dataset.voiceDriven=String(audible);
    hero.dataset.brightness=String(sound?.bright??0);
    body.style.setProperty("--athena-voice",mouthOpenness(sound?.rms??0).toFixed(3));
    voiceLevelFrame=requestAnimationFrame(step);
  };
  voiceLevelFrame=requestAnimationFrame(step);
}

observeAthenaClip(audio=>{
  if(!globalThis.AudioContext||reduceMotion.matches)return;
  let context,finished=false;
  try{
    context=new AudioContext();
    const analyser=context.createAnalyser();
    const read=meter(analyser);
    analyser.connect(context.destination);
    context.createMediaElementSource(audio).connect(analyser);
    const finish=()=>{
      if(finished)return;
      finished=true;
      if(clipMeter===read){
        clipMeter=null; clipPlaying=false;
        if(state.speechStream!=="speaking")clearVoiceLevel();
        syncPresence();
      }
      if(context.state!=="closed")void context.close().catch(()=>{});
    };
    audio.addEventListener("playing",()=>{
      if(finished)return;
      clipMeter=read;clipPlaying=true;syncPresence();trackVoiceLevel();
    },{once:true});
    for(const event of ["pause","ended","error"])audio.addEventListener(event,finish,{once:true});
    void context.resume().catch(finish);
    return finish;
  }catch{ void context?.close().catch(()=>{}); }
});
function stopSpeech(){
  stopClip();neuralPlayer?.stop();state.speaking=null;onceAt=null;
  // Keep the speech-stream state honest when a new send silences
  // playback: a speaking stream is owner-stopped, an interrupted
  // partial is dismissed — never left claiming a live state.
  if(state.speechStream==="speaking") state.speechStream=speechStreamTransition(state.speechStream,"owner_stop");
  else if(state.speechStream==="interrupted") state.speechStream=speechStreamTransition(state.speechStream,"owner_dismiss");
  state.speechPlan=null;state.speechIndex=0;state.speechMessage=null;state.speechWaits=false;
  renderSpeechStream();
}
function renderReasoning(){
  $("reasoning-select").value=state.reasoning.level;
}
function renderToolPermissions(){
  // The flags gateToolCall consults; permission-rows.mjs draws them and says what each one means.
  const box=$("tool-permissions");
  if(box)drawPermissions(box,{permissions:state.toolPermissions,windows:platform==="windows",offline:privacy.offline,
    choose:(id,permission)=>{state.toolPermissions=saveToolPermissions({...state.toolPermissions,[id]:permission});}});
}
async function runModelActionFromUi(action,targetId){
  // HARNESS-GAP-MODELS-3 execution: the bridge re-plans the action
  // against the CURRENT registry/status before invoking anything, so
  // this handler passes live state, never the rendered row. A refusal
  // is reported with its reason; an execution refreshes the status.
  if(state.busy){const notice="She is still answering. Press Stop before you change her brain.";info(notice);return notice;}
  // The Studio, a long job or the Workshop would lose the step she is on.
  if(jobThinking||state.recapping){const notice="She is working on something. Let her finish, or stop it, before changing models.";info(notice);return notice;}
  if(state.startingModel){const notice="Her brain is already loading.";info(notice);return notice;}
  const activeModelId=activeModelIdFor(state.registry,state.model.model);
  let plan;
  // A big brain takes a while to load; a question asked meanwhile waits for it.
  const running=runModelAction(state.registry,{platform,statusModelName:state.model.model,activeModelId,action,targetId});
  if(action==="select"){state.startingModel=true;state.preparedFor="";clearTimeout(state.poll);renderStatus();}
  try{plan=await running;}
  catch(error){const notice=plainTrouble(error);info(notice);return notice;}
  finally{if(action==="select"){state.startingModel=false;renderStatus();void refreshStatus(true);}}
  if(!plan.ok){info(plan.reason);renderModels();return plan.reason;}
  if(plan.action==="select"&&plan.result) state.model=plan.result;
  if(plan.action==="select"&&state.model.state==="not_installed"&&state.model.description) info(state.model.description);
  void refreshStatus(true);
  renderModels();
}
// MODEL-CHOICE-1: the Models page. ui/models-page.mjs draws it; every button
// still goes through runModelActionFromUi, which decides again at that moment.
let modelsPage=null,packDesk=null,freshBrain=null;
const MODELS_HINT=$("model-catalog-hint").textContent;
function renderModels(){
  modelsPage?.draw();
  const on=state.model.brain_on,hint=on?`She is thinking on ${on}. Your words go only there, encrypted, over your own Wi-Fi.`:MODELS_HINT;
  if(state.modelsOn!==(on??"")){state.modelsOn=on??"";$("model-catalog-hint").textContent=hint;}
}
/** What the page draws from: this device's brains, what is here, and the one in use. */
function readBrains(){
  const phone=platform==="android",model=state.model;
  let activeId=null,ids=PC_MODEL_IDS;
  try{
    activeId=activeModelIdFor(state.registry,model.model);
    // What a phone app can run is fixed when the app is built.
    if(phone)ids=state.pcModels.length?state.pcModels.map(m=>m.id):catalogView(state.registry,{platform,activeModelId:activeId,statusModelName:model.model}).filter(row=>row.isActive||row.actions.select.allowed).map(row=>row.id);
  }catch{/* The shipped list cannot be read; the page still shows what is on this device. */}
  if(!phone)ids=[...ids,...state.pcModels.filter(m=>m.hub).map(m=>m.id)];
  return {ids,phone,packs:packDesk?.packs??[],pcModels:state.pcModels,pc:state.pc,fresh:freshBrain,
    model:{id:model.brain_on?null:activeId,on:model.brain_on??"",state:model.state==="ready"?"ready":modelLoading()?"waking":"off"}};
}
/** The registry the gates read, with the owner's own file in it once they picked one. */
async function readPcModels(read=listPcModels){
  try{state.pcModels=await read();}catch(error){if(read!==listPcModels)info(plainTrouble(error));else state.pcModels=[];}
  state.registry=platform==="android"?withPhoneChoices(state.registry,state.pcModels):withOwnModel(state.registry,state.pcModels);
  renderModels();
}
async function getBrain(row,ids){
  if(!await packDesk.run(...ids))return;
  if(row.here){infoBriefly(`${row.name} can see photos now.`);return;}
  freshBrain=row.id;renderModels();infoBriefly(`${row.name} is here. Press Use to think with it.`);
}
/** HUB-MODELS-1: a found model goes on the list first, then comes like any other; what goes wrong there is said on its card. */
const addedBrains=()=>state.pcModels.filter(m=>m.hub).map(m=>({id:m.id,name:m.hub.name}));
async function getHubBrain(hit,quant,known){
  const id=await addHubModel(hit,quant);known(id);
  await Promise.all([readPcModels(),packDesk.refresh()]);
  void getBrain({id,name:hit.name},[id,`vision-${id}`].filter(id=>packDesk.find(id)));
}
async function dropHubBrain(id){
  try{await removeHubModel(id);if(freshBrain===id)freshBrain=null;}catch(error){info(plainTrouble(error));}
  await Promise.all([packDesk.refresh(),readPcModels()]);
}
function mountModelsPage(){
  const native=nativeAvailable(),pc=platform==="windows"&&native;
  modelsPage=mountModels($("model-catalog"),{desk:packDesk,more:$("model-hub"),place:platform==="android"?"phone":"PC",host:{
    read:readBrains,get:(row,ids)=>void getBrain(row,ids),
    use:id=>void runModelActionFromUi("select",id),off:()=>void runModelActionFromUi("unload",activeModelIdFor(state.registry,state.model.model)),
    on:canWake()?()=>{const woken=startModel();renderModels();void woken.then(renderModels);}:null,
    choose:pc?()=>void readPcModels(()=>choosePcModelFile(OWN_MODEL_ID)):null,
    forget:id=>void readPcModels(()=>forgetPcModelFile(id)),drop:id=>void dropHubBrain(id),
    hub:pc&&packDesk?{search:searchHub,sizes:hubSizes,add:getHubBrain}:null,
  }});
  renderModels();
}
let packAsk=null;
async function loadRegistry(){
  // The snapshot ships as a same-origin app asset; any failure leaves
  // state.registry null and renderModels keeps its honest note.
  try{
    const response=await fetch("./model-registry.json");
    if(!response.ok) return;
    state.registry=await response.json();
  }catch{ /* preview hosts without the asset keep the loading note */ }
  await readPcModels();
}
// ATHENA-ALIVE-1: her greeting, the Memory panel, and persistence.
function renderGreeting(){
  // The chat used last, not the one that is kept at the top of the list.
  const kept=state.threads.filter(t=>t.messages.length&&t!==current()&&!isPrivate(t)).reduce((last,t)=>!last||usedLast(t)>usedLast(last)?t:last,null);
  const now=new Date(),review=lessons.due(),followUps=openFollowUps(state.threads,now,{excludeId:state.selectedId,dismissed:state.followUpsDismissed});
  const facts={now,open:!!followUps.length,lastSeenAt:state.lastSeenAt,lastTitle:kept?.title??null,
    memoryCount:state.memory.length,modelState:state.startingModel||openingUp()?"starting":firstRun?.needed()&&state.model.state!=="ready"?firstRun.arriving()?.running?"arriving":"missing":state.model.state,
    ownerName:ownerNameFromNotes(state.memory)??(who.active.id===OWNER?null:who.active.name)},plan=greetingPlan(facts);
  $("athena-greeting-line").textContent=plan.line;
  const brief=briefPlan({now,agenda:[childHere?"":agendaToday(now),listGreeting(lists)].filter(Boolean).join(" "),lastBriefDay:state.lastBriefDay,reminders:state.reminders,review,followUps});
  // The daily brief already names today's reminders; do not say it twice.
  const reminders=brief.daily&&remindersToday(state.reminders,now).length?"":reminderGreeting(state.reminders,now);
  const detail=$("athena-greeting-detail"),said=plan=>[plan.detail,reminders].filter(Boolean).join(" ");
  // While she wakes the line has the room of the one that comes after it, so
  // nothing under it moves when she is awake. That lasts until a chat is open.
  if(facts.modelState==="starting"&&!current()?.messages.length){
    const next=inLanguage(said(greetingPlan({...facts,modelState:"ready"})));
    if(detail.dataset.next!==next){detail.dataset.next=next;detail.style.minHeight="";detail.textContent=next;detail.style.minHeight=`${detail.offsetHeight}px`;}
  }else if(current()?.messages.length&&detail.dataset.next!==undefined){delete detail.dataset.next;detail.style.minHeight="";}
  detail.textContent=said(plan);
  renderBrief(brief,review);
  $("lessons-due").textContent=review?`${review} to review`:"";
}
// ATHENA-PROACTIVE-2: her daily brief, and one button for what is still open:
// the last question she asked, or else what there is to review. It stands
// where the suggestion stands, so the orb keeps its size.
let nextKey="";
function renderBrief(brief,review=0){
  $("athena-brief").hidden=!brief.lines.length;
  $("athena-brief-heading").textContent=brief.heading;
  $("athena-brief-lines").textContent=brief.lines.join(" ");
  const box=$("athena-follow-ups"),open=brief.followUps[0],key=open?`${open.key} ${open.title}`:review?`review ${review}`:"";
  if(key===nextKey)return;
  nextKey=key;box.hidden=!key;box.replaceChildren();
  if(!key)return;
  const go=document.createElement("button");go.type="button";
  if(!open){
    go.textContent=review===1?"Review a question from your lessons":`Review ${review} questions from your lessons`;
    go.addEventListener("click",()=>lessons.open({action:"review"}));
    box.append(go);return;
  }
  go.textContent=`Pick up “${open.title}”`;go.title=open.question;
  go.addEventListener("click",()=>{
    if(state.busy||state.pendingSend){info("Wait for the current response before changing chats.");return;}
    const t=state.threads.find(x=>x.id===open.threadId);if(t)selectConversation(t);
  });
  const dismiss=document.createElement("button");dismiss.type="button";dismiss.textContent="×";dismiss.title="Dismiss";
  dismiss.setAttribute("aria-label","Dismiss the follow-up for: "+open.title);
  dismiss.addEventListener("click",()=>{
    state.followUpsDismissed.add(open.key);
    if(!saveDismissed(state.followUpsDismissed))info("This device would not save that. The follow-up returns next launch.");
    renderGreeting();
  });
  box.append(go,dismiss);
}
const memoryView=createMemoryView($,{notes:()=>state.memory,locale:LOCALE,
  forget(note){
    const was=state.memory,aside=[...state.earlier.aside];
    state.memory=was.filter(n=>n!==note);forgetInChats(chatsMentioning(state.threads,note.text));persistMemory();
    return ()=>{state.memory=notesBack(was.filter(n=>n===note||state.memory.includes(n)),state.memory);setAside(aside);persistMemory();};
  },
  change(note,words){
    const plan=replaceNote(state.memory,note,words,{findings:screenInput(words)});
    if(plan.ok&&plan.reason!=="same"){state.memory=plan.notes;persistMemory();}
    return plan;
  },
  forgetAll(){state.memory=planForgetAll(state.memory).notes;forgetInChats(state.threads.map(t=>t.id));persistMemory();},
  // The words go into the Ask bar for the owner to finish. A message already begun there is never replaced.
  start(words){
    $("memory-dialog").close();toChat();
    if(el.prompt.value.trim())infoBriefly("Send or clear your message first.");
    // She knows the command in English; what follows it is the owner's, in any language.
    else{el.prompt.value=language==="en"?words:"Remember that ";scheduleDraftSave();renderComposer();}
    el.prompt.focus();
  }});
function renderMemory(){
  $("memory-count").textContent=String(state.memory.length);$("memory-count").hidden=!state.memory.length;
  memoryView.draw();
  reminders.draw();
  const waiting=state.reminders.length+state.routines.length;
  $("reminder-count").textContent=String(waiting);$("reminder-count").hidden=!waiting;
  $("history-heading").textContent="Recent chats";
  el.threads.setAttribute("aria-label",state.keepConversations?"Chats on this device":"Temporary chats");
  $("storage-disclosure").textContent=state.keepConversations
    ?"Saved on this device":"They go when Athena closes";
  $("chats-kept").setAttribute("aria-pressed",String(state.keepConversations));
  $("keep-conversations").checked=state.keepConversations;
  $("memory-keep-hint").textContent=state.keepConversations
    ?"On: chats are kept on this device. Turning this off erases them."
    :"Off: chats are cleared when the app closes.";
  $("about-chat-storage").textContent=state.keepConversations?"Saved on this device":"They go when Athena closes";
  $("earlier-chats").checked=state.earlier.on;
  $("earlier-chats-hint").textContent=!state.earlier.on?"Off: Athena uses only your notes and the chat that is open."
    :!meaning.available?"On: she finds plain facts you told her in other chats by their words. This copy of Athena does not have the file that finds them by meaning."
    :state.keepConversations?"On: she finds things you told her in any chat kept on this device, and shows you which."
    :"On: she finds things you told her in the chats you have open now. Keep your chats to let her look further back.";
  if(state.keepConversations&&state.historyProblem){
    // Only a storage failure can read differently next launch; damaged
    // or newer data pauses until it is erased, and say so plainly.
    const p=state.historyProblem;
    $("storage-disclosure").textContent=p==="existing"
      ?"Saving paused. Saved chats from before were found."
      :p==="unavailable"?"Saving paused. Saved chats could not be read this time."
      :"Saving paused. Some saved chats could not be read.";
    $("memory-keep-hint").textContent=p==="existing"
      ?"Saving is paused, so nothing is overwritten. Open Athena again to load your chats. Turning this off erases saved chats."
      :p==="unavailable"?"Saving paused to protect existing chats. Reopen the app to retry. Turning this off erases saved chats."
      :"Saving stays paused to protect existing chats; reopening cannot repair them. Turning this off erases saved chats and lets saving start again.";
    $("about-chat-storage").textContent="Saving paused";
  }
  renderUnsavableChat();
  renderNoticeHint();
  olympus.refresh();
}
function persistMemory(){
  // MEMORY-SHARE-1: what was forgotten is noted first, so a connected
  // device forgets it too instead of handing it back.
  share.notesChanged();
  if(!saveMemory(state.memory)) info("Memory changes are temporary. Previously saved notes may return when you reopen Athena.");
  renderMemory();renderGreeting();olympus.refresh();syncMeaning();
}
// MEMORY-SHARE-1: the owner's own devices, holding the same notes.
const share=createMemoryShare({
  root:$("memory-share"),native:nativeAvailable,screen:screenInput,
  invoke:(command,args)=>globalThis.__TAURI__.core.invoke(command,args),
  listen:(event,handler)=>globalThis.__TAURI__.event.listen(event,handler),
  notes:()=>state.memory,lists:()=>lists,
  receive:notes=>{state.memory=notes;const saved=saveMemory(notes);renderMemory();renderGreeting();syncMeaning();return saved;},
  notify:text=>{if(!state.busy&&!state.pendingSend)info(text);},
  phone:platform==="android",thinksOn:()=>state.model.brain_on??null,brainChanged:()=>void refreshStatus(true),
});
// REMINDERS-1: the window that shows them and makes one from a line and a time.
let stopped=[];
const reminders=createReminders($("reminders"),{
  now:()=>new Date(),reminders:()=>state.reminders,
  routines:()=>state.routines.map(routine=>({id:routine.id,when:whenHere(routine)+offHere(routine),what:whatWords(routine)})),
  add(command){
    const now=new Date(),reach=reminderReach();
    const plan=command.action==="set"?planReminder(state.reminders,command,{findings:screenInput(command.text),now,whenClosed:reach})
      :planRoutine(state.routines,command,{now,reach});
    if(plan.ok&&command.action==="set"){state.reminders=plan.reminders;void persistReminders();}
    else if(plan.ok){state.routines=plan.routines;void persistRoutines();}
    return plan.reply?{...plan,reply:readyAnswer(plan.reply)}:plan;
  },
  cancel(reminder){state.reminders=state.reminders.filter(r=>r!==reminder);void persistReminders();},
  stop(id){stopped=state.routines.filter(routine=>routine.id===id);dropRoutines(stopped);},
  // REMIND-LOOK-1: one cancelled by a slip comes back, unless its time has passed meanwhile.
  restore(reminder){
    if(Date.parse(reminder.due)<=Date.now())return false;
    if(!state.reminders.some(r=>r.id===reminder.id))state.reminders=[...state.reminders,reminder].sort((a,b)=>Date.parse(a.due)-Date.parse(b.due));
    void persistReminders();return true;
  },
  resume(id){const back=stopped.filter(r=>r.id===id&&!state.routines.some(held=>held.id===id));state.routines=[...state.routines,...back];void persistRoutines();return true;},
});
$("nav-reminders").addEventListener("click",()=>{closeMenu();reminders.open();});
function persistReminders(){
  if(!saveReminders(state.reminders)) info("Reminder changes are temporary. Previously saved reminders may return when you reopen Athena.");
  ringOnTime();clocks.draw();
  const synced=syncReminderNotices();
  renderMemory();renderGreeting();
  return synced;
}
// ATHENA-NOTICE-1: hand the native side the schedule of open reminders
// while the switch is on; an empty list cancels any pending notice.
function syncReminderNotices(){
  if(!nativeAvailable())return Promise.resolve();
  const notices=noticeSchedule(state.reminders,{enabled:state.reminderNotices,now:new Date()}).map(one=>/^(?:your (?:.+ )?(?:timer|alarm)|wake up)$/i.test(one.text)?{...one,text:inLanguage(one.text)}:one);
  // One-time reminders always have their place; the soonest of the rest fill
  // the 96 the native side holds.
  if(state.reminderNotices)notices.push(...[...routineNotices(state.routines,new Date()),...(childHere?[]:eventNotices(book.events(),{now:new Date(),lead:book.settings.lead}))]
    .sort((a,b)=>a.dueMs-b.dueMs).slice(0,Math.max(0,96-notices.length)));
  // The opt-in is recorded natively first: the schedule command alone
  // never turns notices on.
  return setReminderNoticesEnabled(state.reminderNotices)
    .then(()=>scheduleReminderNotices(notices))
    .then(outcome=>{state.noticesScheduled=state.reminderNotices&&outcome?outcome.scheduled:null;state.noticesPermission=state.reminderNotices&&outcome?outcome.permission:null;state.noticesClosed=!!(state.reminderNotices&&outcome?.whenClosed);renderNoticeHint();})
    .catch(()=>{state.noticesScheduled=null;state.noticesPermission=null;state.noticesClosed=false;if(state.reminderNotices)info("Athena could not schedule system notifications. Reminders still appear in the chat.");});
}
// How a reminder reaches the owner is said with the first one after she opens,
// and again only when that changes.
let reachSaid="";
const reachOnce=(text,reach)=>{const known=reach===reachSaid;reachSaid=reach;return known?text.replace(reach,"").replace(/ {2,}/g," ").trim():text;};
/** The device has answered since: put right what she said about it. */
function reachChanged(message,reach){
  const now=reminderReach();if(now===reach)return;
  reachSaid=now;const was=inLanguage(reach),next=inLanguage(now);message.content=message.content.includes(was)?message.content.replace(was,next):`${message.content} ${next}`;persistConversations();renderAll();
}
const reminderReach=()=>whenLabel({enabled:state.reminderNotices,permission:state.noticesPermission,whenClosed:state.noticesClosed});
function renderNoticeHint(){
  $("reminder-notices").checked=state.reminderNotices;
  $("reminder-notices").disabled=!nativeAvailable();
  $("reminder-notices-hint").textContent=noticeHint({enabled:state.reminderNotices,native:nativeAvailable(),scheduled:state.noticesScheduled,permission:state.noticesPermission,whenClosed:state.noticesClosed});
}
// COMPOSER-DRAFT-PERSIST-1: the composer is the live draft. Every code
// path that changes it (typing, suggestions, dialogs, the clear button)
// ends at the textarea, so the thread's draft is synced from it while
// typing (debounced) and again at the close/background save triggers —
// a reload or a crash then restores what was actually on screen. While
// an edit is open the textarea holds the edited message, not the draft
// (the draft is the edit's stash), so an edit never syncs.
function syncComposerDraft(){
  const t=current();
  if(t&&!state.editing)t.draft=el.prompt.value;
}
let draftSaveTimer=null;
function scheduleDraftSave(){
  syncComposerDraft();
  if(draftSaveTimer)clearTimeout(draftSaveTimer);
  draftSaveTimer=setTimeout(()=>{draftSaveTimer=null;persistConversations();},500);
}
/** Chats whose owner has been told that their oldest messages are no longer saved (KEEP-WHOLE-1). */
const toldShortened=new Set();
function persistConversations(completed=false){
  // A background/close event may fire during a turn or edit. Keep the last
  // committed history until the reply passes the output gate.
  if(!state.keepConversations||(state.busy&&!completed))return;
  // Do not overwrite an unreadable or newer store on visibilitychange.
  if(state.historyProblem)return;
  const result=saveConversations(state.threads,undefined,Date.now(),state.memoryOnlyChatIds);
  state.unsavableChatIds=result.problem==="oversized"?result.oversizedIds||[]:[];
  // A store that stopped being readable mid-session arms the same
  // pause as boot, so no later save can overwrite it either.
  if(result.problem&&result.problem!=="oversized")state.historyProblem=result.problem;
  // Return the notice as well as showing it: a caller that writes its
  // own final notice must fold this in, not erase it.
  const notice=result.problem==="oversized"
    ?"Saving paused: a chat is too large to save. Previously saved chats are unchanged. Open Memory to keep that chat in memory only."
    :result.problem?"Saving paused to protect saved chats that could not be read."
    :!result.saved?"This device would not save the chat. It lasts until the app closes."
    :result.omitted&&!state.toldOmitted?`Kept the newest ${result.kept} chats on this device; ${result.omitted} older ones were left out to stay within storage limits.`
    // KEEP-WHOLE-1: the chat on screen is kept without its oldest messages. Said once for each chat.
    :(result.shortenedIds||[]).includes(state.selectedId)&&!toldShortened.has(state.selectedId)?"This chat is too long to keep whole. Its oldest messages stay on screen until Athena closes, and are not saved after that."
    :null;
  // Once is enough: it is not news after every answer.
  if(result.omitted&&result.saved)state.toldOmitted=true;
  if((result.shortenedIds||[]).includes(state.selectedId))toldShortened.add(state.selectedId);
  if(notice)info(notice);
  return notice;
}
function blockingChat(){
  return (state.unsavableChatIds||[]).map(id=>state.threads.find(t=>t.id===id)).find(Boolean)||null;
}
function renderUnsavableChat(){
  const hint=$("unsavable-chat-hint"),button=$("unsavable-chat-memory-only");
  // Recovery applies only to the unsavable-chat case: a damaged or
  // newer store keeps its own pause and offers no way around it.
  const chat=state.keepConversations&&!state.historyProblem?blockingChat():null;
  const memoryOnly=state.keepConversations&&!state.historyProblem?state.memoryOnlyChatIds.size:0;
  button.hidden=!chat;
  hint.hidden=!chat&&!memoryOnly;
  hint.textContent=chat
    ?`Saving paused: “${chat.title}” is too large to save on this device. Previously saved chats are unchanged. Keep it in memory only to save the other chats; it will be cleared when the app closes.`
    :memoryOnly?memoryOnly===1?"One chat isn't saved and is gone when Athena closes.":`${memoryOnly} chats aren't saved and are gone when Athena closes.`:"";
}
function keepBlockingChatInMemoryOnly(){
  if(!state.keepConversations||state.historyProblem)return;
  const chat=blockingChat();
  if(!chat)return;
  state.memoryOnlyChatIds.add(chat.id);
  state.unsavableChatIds=state.unsavableChatIds.filter(id=>id!==chat.id);
  // Resume saving the rest at once; a second unsavable chat re-refuses
  // and is named next, and a busy turn saves when it completes.
  const notice=state.busy?null:persistConversations();
  if(!notice)info("That chat isn't saved and is gone when Athena closes.");
  renderMemory();
}
// A memory command is answered by the app's memory store, never sent to
// Qwen, so it works even before the model has loaded.
// A refused request must never become a chat title, search result, saved
// conversation or input to the next model turn. Leave it editable only.
function rejectLocalCommand(plan,t,options){
  if(options.restoreOnFailure)t.messages.push(...options.restoreOnFailure);
  if(options.failureDraft!==undefined)el.prompt.value=options.failureDraft;
  else if(options.keepDraft!==undefined)el.prompt.value=options.keepDraft;
  t.draft=el.prompt.value;
  if(plan.reason==="aegis"||plan.reason==="secret"){
    stopSpeech();
    state.aegisBlock=Date.now();state.aegisReason=plan.reply;
    if(state.voice.autoSpeak)playClip("aegisBlocked");
  }
  renderAll();
  info(plan.reply);refusedLine=plan.reply;
}
// NOTE-WORDS-1: the note her last answer says she kept, so that "forget that"
// right after it removes that note and no other.
const noteKept=new WeakMap();
// UNDO-1: how to take back what a page just did, kept with her answer about it. `run` does it and says so, `then` gives the new answer what the next sentence leans on.
const stepBack=new WeakMap(),keepStep=(t,run,then=null)=>{stepBack.set(t.messages.at(-1),{run,then,before:stepBack.get(t.messages.at(-3))});};
async function takeStepBack(step,asked,t,options){
  const source=t.messages.at(-1).source,words=await step.run();answerLocally(t,asked,words||"Taken back.",source,options);
  const m=t.messages.at(-1);step.then?.(m);if(step.before)stepBack.set(m,step.before);
}
/** START-OVER-1: empties the page. @returns {{say, back}|null} null when there is nothing on it */
async function startOver(source,t,draft){
  if(source==="cards"&&await awake(cardsView,t,draft)){const back=cardsView.again();return back&&{say:"Here is an empty card.",back};}
  if(source==="poster"&&posterView.begun){const say=await posterView.change({over:true});return say&&{say,back:()=>posterView.change({undo:true})};}
  if(source==="wheel"&&wheel.items.length){const was=[...wheel.items];wheelView.set([]);return {say:"The wheel is empty now.",back:()=>{wheelView.set(was);return "The wheel is as it was before.";}};}
  if(source==="beats"&&await awake(beatsView,t,draft))return beatsView.empty()?{say:"Every square is empty now."}:{};
  if(source==="roomplan"&&await awake(roomplanView,t,draft))return roomplanView.empty()?{say:"The room is empty now.",back:()=>{roomplanView.undo();roomplanView.open();return "";},after:m=>roomLately.set(m,{kind:""})}:{};
  return null;
}
/** "No wait, keep it", said when a note is gone. */
const NOTE_KEEP=/^(?:(?:no|oops|oh|wait|sorry|actually)[,.! ]+)*(?:(?:keep|leave) (?:that(?: one)?|it)|don'?t (?:delete|forget|remove|lose) (?:that(?: one)?|it))(?: please)?[.! ]*$/i;
const noteBefore=new WeakMap(),NOTE_BACK=/^(?:(?:no|oops|wait|sorry|actually|ok|okay|please)[,.! ]+)*(?:undo(?: (?:that|it|this))?|(?:take|put|bring|get) (?:that|it|this|the note) back|never ?mind(?: that)?|scratch that|i (?:still )?need (?:that|it)(?: back)?)(?: please)?[.! ]*$/i;
// KEEP-YES-1: the offer under the owner's last message, while her answer to it is the last one.
const KEEP_ASK="Shall I keep that? Say yes, or press Remember under your message.";
const offeredNote=t=>{const [asked,answer]=(t?.messages??[]).slice(-2);return asked?.role==="user"&&answer?.role==="assistant"&&asked.memoryProposal?.state==="open"?{proposal:asked.memoryProposal,asked:yesMeansKeep(answer.content,inLanguage(KEEP_ASK))}:null;};
const justKept=t=>noteKept.get(t?.messages.at(-1));
// NOTE-FIND-1: the one note her last answer shows. "Change it to ..." and "forget
// that note" mean this one; a bare "forget it" does not, as she was only asked to look.
const noteShown=new WeakMap();
// NOTE-SAY-1: she has just asked whether all the notes may go, so "yes" is the answer to that.
const notesAsked=new WeakSet();
const justShown=t=>noteShown.get(t?.messages.at(-1))??justKept(t);
// NOTES-REAL-1: what her last answer about notes left open: a note being written line by line, an offer to change one, the notes of a list.
const notesLeft=new WeakMap();
function notesHere(){
  const last=current()?.messages.at(-1),hers=last?.role==="assistant"&&last.source==="memory"?last:null,left=notesLeft.get(last),one=justShown(current()),text=hers?.content??"";
  const ids=left?.ids??(one?[one]:state.memory.filter(n=>text.includes(n.text.replace(/\.$/,""))).sort((a,b)=>text.indexOf(a.text.replace(/\.$/,""))-text.indexOf(b.text.replace(/\.$/,""))).map(n=>n.id));
  // "On the fridge. You told me that today": only the end of the note stands in her answer.
  const spot=!ids.length&&/\bYou told me\b/.test(text)?text.replace(/\*\*/g,"").split(/\.(?:\s|$)/)[0].toLowerCase():"",told=spot.length>3?state.memory.findLast(n=>n.text.toLowerCase().includes(spot)):null;if(told)ids.push(told.id);
  return {notes:state.memory,seen:hers||one?{...left,ids,kept:!!justKept(current())||noteBefore.has(last)}:null,findings:screenInput,fresh:!current()?.messages.length};
}
function handleMemoryCommand(command,content,t,options={},score=null){
  const mode="athena";
  let reply,kept,shown,asks,left;const before={notes:state.memory,aside:[...state.earlier?.aside??[]]};
  if(command.action==="undo"){
    const was=noteBefore.get(t.messages.at(-1)),now=new Set(was.notes),gone=state.memory.filter(n=>!now.has(n)),back=was.notes.filter(n=>!state.memory.includes(n)),quoted=list=>list.length>3?`${list.length} notes`:list.map(n=>`“${n.text.replace(/\.$/,"")}”`).join(" and ");
    state.memory=notesBack(was.notes,state.memory);setAside(was.aside);
    reply=back.length&&gone.length?`It says again: ${quoted(back)}.`:back.length?`I have it back: ${quoted(back)}.`:`Taken out again: ${quoted(gone)}.`;
  }else if(command.action==="real"){
    // NOTES-REAL-1: worked out in notes-real.mjs.
    if(command.refused)return rejectLocalCommand(command.refused,t,options);
    reply=command.reply;shown=command.shown;left=command.seen;if(command.notes)state.memory=command.notes;if(command.draft)options={...options,keepDraft:command.draft};
    for(const text of command.gone??[])forgetInChats(chatsMentioning(state.threads,text));if(command.gone)left={gone:command.gone,ids:[]};
  }else if(command.action==="find"){
    const found=findNotes(state.memory,command,{score,said:state.statements});
    reply=found.reply;shown=found.only;
  }else if(command.action==="change"||command.action==="add"){
    const plan=planNoteChange(state.memory,command,{just:justShown(t),findings:screenInput});
    if(!plan.ok)return rejectLocalCommand(plan,t,options);
    if(!plan.unchanged)state.memory=plan.notes;
    reply=plan.reply;shown=plan.id;
    // Her old words wait in the Ask bar for the owner to put right.
    if(plan.draft)options={...options,keepDraft:plan.draft};
  }else if(command.action==="remember"){
    // "Remember that." alone keeps what the owner said just before.
    // NOTE-SAY-1: "save that as a note" may mean her answer, which can be too long for one.
    const meant=command.from&&command.from!=="last"?noteMeant(t.messages,command.from,isLocalCommandText):null;
    if(meant?.draft){reply=meant.reply;options={...options,keepDraft:meant.draft};}
    else{
      const note=command.from==="last"?noteFromChat(t.messages,isLocalCommandText):command.from?meant?.note??state.memory.find(n=>n.id===justKept(t))?.text:command.note;
      if(!note)return rejectLocalCommand(NOTHING_TO_KEEP,t,options);
      // NOTE-TRUTH-1: "she's allergic to cats" says who, and "I don't work nights anymore" takes the old note's place.
      const own=t.messages.filter(m=>m.role==="user").map(m=>m.content),clear=command.from&&!["last","said"].includes(command.from)?note:namedNote(note,command.from==="last"?own.slice(0,-1):own),newer=outdatedNote(clear,state.memory);
      const plan=planTold(state.memory,newer?.note??clear,{findings:screenInput(clear),old:newer?.old});
      // A full memory is an answer like any other; only what Aegis refuses stays out of the chat.
      if(!plan.ok&&plan.reason!=="full")return rejectLocalCommand(plan,t,options);
      state.memory=plan.notes;reply=plan.reply;
      if(plan.reason==="stored")kept=plan.notes.at(-1).id;
      if(command.started&&kept){reply=command.started;left={open:kept};}
    }
  }else if(command.action==="forget_notes"){
    const plan=planForgetNotes(state.memory,command.sure);state.memory=plan.notes;reply=plan.reply;asks=plan.ask;
  }else if(command.action==="forget_last"){
    const plan=planForgetLast(state.memory,command.just?(command.loose?justKept(t):justShown(t))??"":undefined);
    if(!plan.ok)return rejectLocalCommand(plan,t,options);
    state.memory=plan.notes;reply=plan.reply;if(plan.removed)forgetInChats(chatsMentioning(state.threads,plan.removed.text));
  }else if(command.action==="forget"){
    const plan=planForget(state.memory,command.query,command.note||stems(command.query).length>1?notesWith:null);state.memory=plan.notes;reply=plan.reply;
    if(plan.reason!=="ambiguous"){
      const chats=forgetInChats(chatsMentioning(state.threads,command.query));
      if(chats)reply=(plan.ok?plan.reply+" You":"Forgotten. You")+` also said it in ${chats===1?"a chat":chats+" chats"}, and I will not bring anything up from there again.`;
      else if(!plan.ok){
        const near=nearestNote([...state.memory,...state.statements],score);
        if(near)reply+=` The closest thing you told me is: “${near.text}” To remove it, say forget and then its own words.`;
      }
    }
  }else if(command.action==="forget_all"){
    const plan=planForgetAll(state.memory),held=state.memory.length;state.memory=plan.notes;reply=plan.reply;if(held)reply+=" Say “undo that” now if you want them back.";
    if(forgetInChats(state.threads.map(t=>t.id)))reply+=" I will not bring up anything from your chats so far either.";
  }else reply=recallReply(state.memory,{shared:share.connected(),told:toldBesides(state.memory,()=>stillSo(toldFacts(t)))});
  state.aegisBlock=0;
  t.messages.push({role:"user",content,mode,ts:new Date()});
  const message={role:"assistant",content:reply,mode,ts:new Date(),source:"memory"};
  t.messages.push(message);if(kept)noteKept.set(message,kept);if(before.notes!==state.memory&&(before.notes.length!==state.memory.length||before.notes.some((n,i)=>n!==state.memory[i])))noteBefore.set(message,before);if(shown)noteShown.set(message,shown);if(left)notesLeft.set(message,left);if(asks)notesAsked.add(message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistMemory();persistConversations();
  if(state.voice.autoSpeak||talking()) startSpeechStream(message);
  renderAll();scrollToLatest();
}
// RELIABLE-1: the time, dates, sums and conversions have one right answer,
// so the app works them out (quick-answers.mjs) and Qwen is never asked.
// What was asked last, also after "another one" or "roll again".
/** What "how many words is that" can be about: her last answer, or the document in the chat. */
const textHere=t=>({last:()=>{const m=(t?.messages??[]).findLast(m=>m.role==="assistant");return m&&!m.cut?m.content:"";},document:()=>{const doc=t?.document;return doc?{text:doc.parts.map(part=>[part.heading,part.text].filter(Boolean).join("\n")).join("\n"),whole:!doc.partial&&!doc.unread.length}:null;}});
// "What games can we play", in a talk about a birthday party, is not about her own games.
const partyGames=said=>/\bgames?\b/i.test(said)&&askedEarlier(current()).some(line=>/\bparty\b/i.test(line));
const askedEarlier=t=>(t?.messages??[]).filter(m=>m.role==="user").slice(-4).map(m=>inAsked(m.content));
// ALLERGY-NET-1: an allergy named earlier in this chat, or kept in one of her notes, goes along with a question about food.
const allergyKnown=t=>[...(t?.messages??[]).filter(m=>m.role==="user"&&typeof m.content==="string").slice(-12).map(m=>({text:m.content,from:"chat"})),...(state.memory??[]).map(n=>({text:String(n?.text??""),from:"note"}))].filter(k=>/allerg|night ?shifts?|\bnights\b/i.test(k.text)).concat(stillSo(toldFacts(t)).filter(k=>k.text.length<160&&/night ?shifts?|\b(?:work|working) nights\b/i.test(k.text)).map(k=>({text:k.text,from:"chat"})));
// TOLD-ME-1: her notes, what the owner said in this chat and in earlier ones, and the birthdays on the calendar.
// TOLD-SUMS-1: what was asked in this chat, each with what the app itself answered. Her model's figures are not built on.
const toldPairs=t=>(t?.messages??[]).slice(-16).flatMap((m,i,all)=>m.role==="user"&&typeof m.content==="string"?[[inAsked(m.content),all[i+1]?.role==="assistant"&&all[i+1].source?all[i+1].content:""]]:[]);
/** COME-BACK-1: the exchanges of this chat, oldest first; one without a source was talk with her model. */
const appSaid=new WeakSet(),lookedUp=new WeakSet(),trailHere=()=>(current()?.messages??[]).slice(-36).flatMap((m,i,all)=>m.role==="assistant"&&all[i-1]?.role==="user"&&typeof all[i-1].content==="string"?[{ask:inAsked(all[i-1].content),answer:m.content,source:m.source||(appSaid.has(m)?"app":"")}]:[]);
const toldSum=(said,late=false)=>{const now=new Date(),answer=answers.here?.toldSum(said,toldPairs(current()),ask=>parseQuickRequest(ask,now)?.answer??null,{late,now})??(late?answers.here?.loneSum(said):null);return answer?{answer}:null;};
// What the calendar or a bill already took is not told a second time.
const toldDate=(said,late=false)=>answers.here?.toldDate(said,toldPairs(current()).filter(([,answer])=>!answer||/Shall I put (?:it|them) on your calendar\?$/.test(answer)).map(([ask])=>ask),new Date(),{late,lastAsk:toldPairs(current()).at(-1)?.[0],lastAnswer:toldPairs(current()).at(-1)?.[1]??""})??null;
// SPOKEN-2: "uh huh" after something she told is a nod.
const nodTo=(said,t)=>{const last=t?.messages.at(-1),answer=last?.role==="assistant"&&!last.care?answers.here?.nodSaid(said,last.content,askedEarlier(t)):"";return answer?{answer,source:""}:null;};
// HELLO-1: "hi", "how are you", "I'm home", "bye": her own words, no model.
// A newcomer's first hello, before she has a brain, is told who she is and how far it is (WHILE-ARRIVING-1).
const helloTo=(words,t)=>{if(state.model.state!=="ready"&&isHello(words)&&!t?.messages?.some(m=>m.role==="assistant")&&firstRun?.needed()&&state.model.runtime_source!=="local_server")return null;const all=(t?.messages??[]).filter(m=>typeof m.content==="string"),answer=t?.document||t?.photo||state.mode==="aegis"?"":answers.here?.helloSaid(words,{heavy:!!all.at(-1)?.care,name:childHere?"":ownerNameFromNotes(state.memory)??"",said:all.filter(m=>m.role==="user").map(m=>m.content),hers:all.filter(m=>m.role==="assistant").map(m=>m.content),tongue:language});return answer?{answer,source:""}:null;};
// WHO-IS-HE-1: "his name is biscuit" is told about the dog of the line before.
const whoSaid=(content,t)=>{const all=t?.messages??[],last=all.at(-1);return saysWho(content,all.filter(m=>m.role==="user"&&typeof m.content==="string").slice(-6).map(m=>m.content),last?.role==="assistant"?last.content:"");};
const toldFacts=t=>[...state.memory.map(n=>({text:n.text,ts:n.ts})),
  ...(t&&!state.earlier.aside.has(t.id)?t.messages:[]).filter(m=>m.role==="user"&&m.mode!=="aegis"&&typeof m.content==="string"&&m.content.length<=600&&!screenInput(m.content).length&&!looksSecret(m.content)).map(m=>({text:whoSaid(m.content,{messages:t.messages.slice(0,t.messages.indexOf(m)).slice(-12)})||m.content,ts:m.ts})),
  ...state.statements.filter(s=>s.threadId!==t?.id).map(s=>({text:s.text,ts:s.ts})),
  ...(childHere?[]:book.events()).filter(e=>/\S (?:birthday|anniversary)$/i.test(e.title)).map(e=>({text:e.title,ts:0,date:new Date(e.start)})),...(childHere?[]:familyDays(family))];
const withSayInNote=(messages,question,before)=>withSayIn(messages,question,[...translatorTongue(before.at(-1)),...askedUpTo(before)]);
const askedLast=t=>askedBefore((t?.messages??[]).filter(m=>m.role==="user").slice(-60).map(m=>m.content));
// MONEY-ABROAD-1: "and in yen?" goes with the sum before it.
const weatherAsked=t=>weatherLast((t?.messages??[]).filter(m=>m.role==="user").slice(-12).map(m=>plainView(asTyped(inAsked(m.content)))));
// NOW-WORDS-1: "what channel is it on?" goes with the game before it.
const gameAsked=t=>gameLast((t?.messages??[]).filter(m=>m.role==="user").slice(-4).map(m=>plainView(asTyped(m.content))));
const moneyAsked=t=>moneyLast((t?.messages??[]).filter(m=>m.role==="user").slice(-12).map(m=>inAsked(m.content)));
function handleQuickRequest({answer,source="exact",urgent=false},content,t,options={}){
  const mode="athena",message={role:"assistant",content:answer,mode,ts:new Date(),...(source?{source}:{})},asked={role:"user",content,mode,ts:new Date()};
  if(!source)appSaid.add(message);
  state.aegisBlock=0;
  // "My son is allergic to eggs" is worth keeping whoever answers, but nothing is offered under an emergency.
  const proposal=urgent||translatesText(content)?null:proposeMemory(wellSpelled(whoSaid(content,t)||content),state.memory,{findings:screenInput(content),declined:state.declinedProposals,mode});
  if(proposal)asked.memoryProposal={...proposal,state:"open"};
  t.messages.push(asked,message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();
  if(state.voice.autoSpeak||talking()) startSpeechStream(message);
  renderAll();scrollToLatest();
}
// ATHENA-PROACTIVE-1: reminder commands are answered by the app's own
// reminder store with the exact time it understood, never by Qwen.
function handleReminderCommand(command,content,t,options={}){
  const mode="athena",now=new Date(),reach=reminderReach();
  let reply,about=null;
  if(command.action==="set"){
    const plan=planReminder(state.reminders,command,{findings:screenInput(command.text),now,whenClosed:reach});
    if(!plan.ok){
      // REMIND-ASK-1: only the time or the thing is missing, so she asks for it.
      const open=["empty","no_time","event","past","which_day"].includes(plan.reason)?command.open??openReminder(command):null;if(open&&command.own)Object.assign(open,{own:true,code:command.code});
      if(!open)return rejectLocalCommand(plan,t,options);
      return sayReminder(answerReminder(content,openQuestion(open),{kind:"open",open},t,options));
    }
    state.reminders=plan.reminders;reply=reachOnce(plan.reply,reach);about={kind:"set",ids:[plan.reminder.id]};
  }else if(command.action==="cancel"&&command.kind&&!command.query&&Date.now()-rangAt<180_000&&reminderLately(t)?.told?.some(r=>isKind(r,command.kind))){
    // "Stop the timer" as it rings is about that one, never about another that still runs.
    reply=`The ${command.kind} is off.`;
  }else if(command.action==="cancel"){
    let plan=planCancel(openReminders(now),command.query,now,command.kind);
    // Several fit: she names them, and one press or "the first one" picks.
    if(plan.reason==="ambiguous")plan=planMove(openReminders(now),{action:"drop",kind:command.kind||"reminder",query:command.query},now,reminderLately(t));
    keepOpen(plan.reminders);reply=plan.reply;about=plan.about??(plan.removed?{kind:"dropped",rows:[plan.removed]}:null);
    const say=plan.reason==="not_found"?state.routines.filter(r=>r.kind==="say"&&isKind(r,command.kind)):[],picked=say.length?pickRoutine(say,{query:command.query,only:"say"}):{},repeating=picked.routine;
    if(say.length&&!command.query)reply=picked.reply;
    if(repeating){dropRoutines([repeating]);about={kind:"dropped",rows:[],routines:[repeating]};reply=`Cancelled. I will no longer remind you ${whenWords(repeating)}: ${repeating.text}.`;}
  }else if(command.action==="cancel_all"){
    const plan=planCancelAll(openReminders(now),command.kind),repeating=state.routines.filter(r=>r.kind==="say"&&isKind(r,command.kind));keepOpen(plan.reminders);reply=plan.reply;
    if(plan.removed.length||repeating.length)about={kind:"dropped",rows:plan.removed,routines:repeating};
    if(repeating.length){
      reply=`${plan.reply.startsWith("Cancelled")?plan.reply+" ":""}I will no longer repeat ${repeating.map(whatWords).join("; ")}.`;
      dropRoutines(repeating);
    }
  }else if(command.about){
    ({reply,about}=afterReply(state.reminders,state.routines.filter(r=>r.kind==="say").map(r=>({text:r.text,when:whenWords(r)})),command.about,now));
  }else{
    // TIMER-STATUS-1: asked after her timers or alarms, she answers about those only.
    const open=openReminders(now),asked=command.kind?kindReply(open,command.kind,command.query,now):null;
    const repeating=state.routines.filter(r=>r.kind==="say"&&isKind(r,command.kind));
    // CLOCKS-1: "when is my next reminder" is one answer, whether it comes once or again and again.
    const next=command.next&&nextOf(open,repeating,command.kind,now);
    if(next){const message=answerReminder(content,next.reply,next.reminder?{kind:"listed",ids:[next.reminder.id]}:null,t,options);if(next.routine)routineAbout.set(message,next.routine.id);sayReminder(message);return;}
    reply=asked?(asked.ids.length||!repeating.length?asked.reply:""):open.length||!repeating.length?listReply(open,now):"";
    // "Delete that one" said next means one of these.
    const listed=asked?asked.ids:open.map(r=>r.id);
    if(listed.length)about={kind:"listed",ids:listed};
    if(repeating.length)reply+=`${reply?"\n\n":""}These repeat:\n${repeating.map(r=>`- ${routineLine(r)}`).join("\n")}`;
  }
  const message=answerReminder(content,reply,about,t,options);
  // The first one may bring up the phone's own question about notices: put
  // right what she said once it is answered.
  void persistReminders().then(()=>{
    if(command.action==="set")reachChanged(message,reach);
  });
  sayReminder(message);
}
/** Puts an answer about reminders in the chat; `about` is what "it" means next. */
function answerReminder(content,reply,about,t,options){
  const now=new Date(),message={role:"assistant",content:reminderWords(reply,language,inLanguage),mode:"athena",ts:now,source:"reminder"};
  state.aegisBlock=0;
  t.messages.push({role:"user",content,mode:"athena",ts:now},message);
  if(about)reminderAbout.set(message,about);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  return message;
}
function sayReminder(message){
  persistConversations();
  if(state.voice.autoSpeak||talking()) startSpeechStream(message);
  renderAll();scrollToLatest();
}
// REMIND-MOVE-1: another time for a reminder that is already there. "It" and
// "10 more minutes" are read only right after an answer about one.
const reminderAbout=new WeakMap();
/** What just came due in this chat, also after a restart, when only her words are left. */
function toldJust(t){
  const at=t?.messages.findLastIndex(m=>m.source==="reminder"&&toldText(m.content))??-1,message=t?.messages[at];
  if(!message||Date.now()-message.ts>TOLD_FOR_MS)return [];
  return reminderAbout.get(message)?.told??t.messages.filter(m=>m.source==="reminder"&&+m.ts===+message.ts&&toldText(m.content)).map(m=>({text:toldText(m.content),due:m.ts.toISOString(),set:m.ts.toISOString()}));
}
function reminderLately(t=current()){
  // After a word of her own brain about the same thing, "it" is still the reminder. What she asked and nobody answered is not.
  const last=t?.messages.at(-1);if(last?.source!=="reminder"){const held=last&&!last.source?answers.here?.spokenOf(t):null,was=held?.source==="reminder"?reminderAbout.get(held):null;return was&&["set","moved","paused","dropped","timers","listed","when"].includes(was.kind)?was:null;}
  return reminderAbout.get(last)??(toldText(last.content)?{kind:"told",told:toldJust(t)}:null);
}
/** QUICK-NEXT-1: the last question the app answered itself, whole: "and Christmas" is kept as "how many days until Christmas". */
let wholeAsk=null;
function quickHere(){
  const messages=current()?.messages??[],last=messages.at(-1),asked=messages.at(-2);if(last?.role!=="assistant"||asked?.role!=="user"||!["exact","words","sayin","chance",undefined].includes(last.source))return null;
  const ask=wholeAsk?.said===asked.content?wholeAsk.ask:inAsked(asked.content);return {ask,answer:last.content,wants:wholeAsk?.said===asked.content?wholeAsk.wants:"",word:parseWordRequest(ask)?.word??/\bspell (?:the word )?([\p{L}'-]+)[?.!]*$/iu.exec(ask)?.[1]??""};
}
const answeredHere=ask=>parseQuickRequest(ask,new Date(),"",[])?.answer??!!(parseWordRequest(ask)||parseSayInRequest(ask));
/** FOLLOW-ON-1: what a short second sentence can lean on. After a calendar answer "it" is the entry. */
function followHere(){
  const lately=reminderLately(),open=openReminders(),ids=lately?.told?[]:lately?.ids??[];
  return {open,lately,just:ids.length===1?open.find(r=>r.id===ids[0])??null:null,routine:!!routineLately(),again:routineLately()?.kind==="say"?routineLately():null,notes:childHere?[]:state.memory};
}
const entryOf=message=>message&&calendarAbout.has(message)?book.own.find(e=>e.id===calendarAbout.get(message))??null:null;
/** MOMENT-TALK-1: what the talk is on, also when her own brain said a word in between. */
function momentHere(){
  const t=current(),held=answers.here.spokenOf(t),timed=answers.here.nearTo(t,["reminder"]),now=reminderLately(t),sheet=studio.work;
  return {source:held?.source??"",answer:held?.content??t.messages.at(-1)?.content??"",asks:t.messages.filter(m=>m.role==="user").slice(-6).map(m=>String(m.content)),
    lately:now??(held?.source==="reminder"?reminderAbout.get(held)??null:null),open:openReminders(),timerNear:!!timed&&/\btimer\b/i.test(timed.message.content),alarms:state.routines.filter(r=>r.kind==="say"&&isKind(r,"alarm")),
    entry:entryOf(held),entryNear:entryOf(answers.here.nearTo(t,["calendar"])?.message)??entryOf(t.messages.slice(-6).findLast(m=>calendarAbout.has(m))),list:held?.source==="list"&&held.list&&lists.nameOf(held.list)?{name:lists.nameOf(held.list),things:lists.things(held.list).map(each=>each.text)}:null,lists:lists.names(),
    events:childHere?[]:book.events(dayStart(new Date()),dayStart(new Date(),2)).map(e=>({title:e.title,start:new Date(e.start),allDay:!!e.allDay,place:e.place??""})),bills:bills.list.map(each=>each.name),playing:!!music.player.song,spent:held?.source==="track"?track.of("money").slice(-12):[],recipe:!!recipeAmong(t.messages.slice(-8)),
    budget:!!sheet&&/budget/i.test(`${sheet.title??""} ${sheet.name??""}`),budgeted:track.limits.length>0,scoring:scores.fresh,onWheel:childHere?[]:wheel.left,note:held?.source==="memory"?state.memory.at(-1)?.text??"":"",joke:t.messages.slice(-5).some(m=>m.role==="user"&&/\bjokes?\b/i.test(m.content)),
    knows:place=>!!parseQuickRequest(`what time is it in ${place}`,new Date(),"",[])?.answer,homeLinked:home.status.linked,turns:t.messages.slice(-16).map(m=>({who:m.role,text:String(m.content)})),told:t.messages.filter(m=>m.role==="user").slice(-40).map(m=>String(m.content)),memory:state.memory.map(m=>String(m.text??"")),
    phrases:t.messages.flatMap((m,at)=>m.source==="sayin"&&at?[{ask:String(t.messages[at-1].content),answer:String(m.content)}]:[]),onCalendar:word=>!childHere&&book.events(dayStart(new Date()),dayStart(new Date(),370)).some(e=>e.title.toLowerCase().includes(word))};
}
/** DAY-TALK-1: every reader gets the sentence as the tools know it, and the chat keeps it as it was said. */
function keepsSaid(t,read,said){
  const own=t.messages,end=()=>{delete own.push;};
  Object.defineProperty(own,"push",{configurable:true,value(...rows){const row=rows.find(each=>each.role==="user"&&each.content===read);if(row){row.content=said;end();}return Array.prototype.push.apply(own,rows);}});
  setTimeout(end,2e4);
}
/** What followOn and timerReal found: reminders that go, an answer, or one to set. `about` is what "it" means next. */
function tellFollow(found,content,t,options){
  if(found.drop)handleMoveRequest({action:"drop",among:found.drop,choice:"all"},content,t,options);
  else if(found.say||found.reply)sayReminder(answerReminder(content,found.say??found.reply,found.about===undefined?reminderLately(t):found.about,t,options));
  else handleReminderCommand(found,content,t,options);
}
/** TIMER-REAL-1: what runs, what rang in this chat, the alarms that repeat, and the minutes her last answer named. */
function clocksHere(){
  const messages=current()?.messages??[],last=messages.at(-1);
  return {...followHere(),alarms:state.routines.filter(r=>r.kind==="say"&&isKind(r,"alarm")),answer:last?.role==="assistant"?last.content:"",recipe:recipeAmong(messages.slice(-12)),told:messages.filter(m=>m.source==="reminder"&&toldText(m.content)).map(m=>({text:toldText(m.content),ts:m.ts})),watch:stopwatch};
}
/** KITCHEN-REAL-1: the question before, her answer to it, and the recipe in this chat. */
function stoveHere(){
  const messages=current()?.messages??[],last=messages.at(-1),reads=list=>list.findLast(m=>m.role==="assistant"&&/^Step \d/.test(m.content));
  return {asked:last?.role==="assistant"?messages.at(-2)?.content??"":"",answer:last?.role==="assistant"?last.content:"",step:reads(messages.slice(-5))?.content,recipe:recipeAmong(messages.slice(-12))??(reads(messages.slice(-5))?recipeAmong(messages.slice(-40)):null),ask:words=>parseQuickRequest(words,new Date(),"",[])?.answer};
}
/** The one reminder her last answer was about, set or just told. */
function justSpoken(){
  const lately=reminderLately(),one=lately?.told??lately?.ids?.map(id=>state.reminders.find(r=>r.id===id)).filter(Boolean)??[];
  return one.length===1?one[0]:null;
}
/** Puts what came due in the chat; several at once are one "snooze". */
function tellReminders(t,said,ts){
  const told=said.map(({text,due,set})=>({text,due:due??ts.toISOString(),set:set??ts.toISOString()}));
  const messages=said.map(({content},index)=>{const message={role:"assistant",content,mode:"athena",ts,source:"reminder"};reminderAbout.set(message,{kind:"told",told,mine:told[index]});return message;});
  t.messages.push(...messages);
  if(t.title==="New conversation")t.title="Reminder";
  return messages;
}
/** The next that comes, of one kind or of all but the timers. */
function nextOf(open,repeating,kind,now){
  const once=open.filter(r=>isKind(r,kind)&&(kind||!isKind(r,"timer"))).map(reminder=>({reminder,due:new Date(reminder.due),text:reminder.text})),again=repeating.map(routine=>({routine,due:nextTimes(routine,now,1)[0],text:routine.text})).filter(each=>each.due);
  const [next]=[...once,...again].sort((a,b)=>+new Date(a.due)-+new Date(b.due));
  return next&&{...next,reply:`Your next ${kind||"reminder"} is ${dueLabel(new Date(next.due),now)}: ${next.text}.${next.routine?` It comes ${whenWords(next.routine)}.`:""}`};
}
/** REMIND-MEND-1: what "it" means and which ones she holds, for "make it say call dad" and "skip it tomorrow". */
function mendHere(){
  const routine=routineLately();
  // After a calendar answer "it" may be the entry.
  return {open:openReminders(),repeats:state.routines.filter(r=>r.kind==="say"),routine:routine?.kind==="say"?routine:null,lately:calendarLately()?null:reminderLately()};
}
/** Her answer about one that repeats: "it" means that one next, and "undo" brings back `was`. */
function tellRoutine(content,reply,{about=null,routine=null,was=null},t,options){
  const message=answerReminder(content,reply,about,t,options);
  if(routine)routineAbout.set(message,routine.id);
  if(was)routineWas.set(message,{routine:was});
  sayReminder(message);
}
function handleMend(command,content,t,options={}){
  if(command.action==="reword"){
    if(command.id)rewordRoutine(state.routines.find(r=>r.id===command.id),command,content,t,options);
    else handleMoveRequest(command,content,t,options);
    return;
  }
  const now=new Date(),plan=planOff(state.routines,openReminders(now),command,now);
  // One that comes a single time on that very day is cancelled, and can be put back.
  if(plan.once){handleMoveRequest({action:"drop",among:plan.once.map(r=>r.id),...(command.all?{choice:"all"}:{})},content,t,options);return;}
  if(plan.ok){state.routines=plan.routines;void persistRoutines();}
  tellRoutine(content,plan.reply,plan,t,options);
}
/** BRIEFING-TALK-1: what she does by herself, and which one "it" is. */
const briefingHere=()=>({routines:state.routines,routine:routineLately(),lately:reminderLately(),speaking:speakingAloud()});
function handleBriefing(wish,content,t,options={}){
  const plan=planBriefing(state.routines,wish,new Date(),{running:routineRunner.running});
  if(plan.command)return handleRoutineCommand(plan.command,content,t,options);
  if(plan.mend)return handleMend(plan.mend,content,t,options);
  if(plan.ok&&childHere&&plan.routine.steps.some(step=>closedToChild(step.ask)))return answerLocally(t,content,CHILD_ANSWER,"profile",options);
  if(plan.reason==="aegis"||plan.reason==="secret")return rejectLocalCommand(plan,t,options);
  if(plan.ok){state.routines=plan.routines;void persistRoutines();}
  tellRoutine(content,plan.reply,plan,t,options);
}
/** Other words for one that repeats. A habit's reminder keeps the habit's name, by which the habit finds it. */
function rewordRoutine(routine,command,content,t,options){
  if(!routine)return tellRoutine(content,"That one is gone already.",{},t,options);
  if(bellIsHabit(routine))return tellRoutine(content,`That reminder belongs to your habit “${routine.text}”. Give the habit another name under Habits, and the reminder goes along.`,{routine},t,options);
  if(!command.text&&!command.swap)return tellRoutine(content,`It says “${routine.text}” and comes ${whenWords(routine)}. Say “make it say ...” for other words, or “make it 5pm” for another time.`,{routine},t,options);
  // "Take my vitamins at 9": a clock is its new time, any other day stays in the words.
  const now=new Date(),clocked=command.when&&isClock(command.when.to)&&routine.times.length===1,words=newWords(routine.text,command.when&&!clocked?{...command,text:`${command.text} ${command.when.to}`}:command),refused=refuseWords(words);
  if(refused)return ["aegis","secret"].includes(refused.reason)?rejectLocalCommand(refused,t,options):tellRoutine(content,refused.reply,{routine},t,options);
  const due=clocked?newDue({text:routine.text,due:nextTimes(routine,now,1)[0]},command.when,now).due:null;
  const plan=changeRoutine(state.routines,routine,{text:words,...(due?{times:[due.getHours()*60+due.getMinutes()]}:{})},now);
  if(plan.ok){state.routines=plan.routines;void persistRoutines();}
  tellRoutine(content,plan.reply,{routine:plan.routine,was:plan.ok?routine:null},t,options);
}
function handleMoveRequest(command,content,t,options={},lately=reminderLately(t)){
  const now=new Date(),known=command.action==="snooze"&&!command.it&&!lately?.told?{...lately,told:toldJust(t)}:lately;
  const plan=planMove(openReminders(now),command,now,known);
  if(command.action==="reword"&&["aegis","secret"].includes(plan.reason))return rejectLocalCommand(plan,t,options);
  let {reply,about}=plan,moved=null;
  if(plan.ok){
    keepOpen(plan.reminders);
    if(plan.routines?.length){state.routines=[...state.routines,...plan.routines];void persistRoutines();}
    for(const one of plan.used??[])for(const list of [known.told,known.together??[]]){const at=list.indexOf(one);if(at>=0)list.splice(at,1);}
  }else if(plan.reason==="not_found"){
    // One that repeats keeps its days and gets another time of day.
    const say=state.routines.filter(r=>r.kind==="say"&&isKind(r,command.kind)),picked=say.length?pickRoutine(say,{query:command.query,only:"say"}):{},routine=picked.routine;
    if(command.action==="reword"&&(routine||picked.reply&&command.query)){
      if(routine)rewordRoutine(routine,command,content,t,options);else tellRoutine(content,picked.reply,{},t,options);
      return;
    }
    if(routine){
      const got=command.when&&routine.times.length===1?newDue({text:routine.text,due:nextTimes(routine,now,1)[0]},command.when,now):{},same=got.due&&command.when.to&&isDay(command.when.to);
      if(!got.due||same)reply=`That one repeats ${whenWords(routine)}. ${routine.times.length>1?"Cancel it and tell me the new times.":"Tell me another time of day for it."}`;
      else{const next=retime(state.routines,routine,got.due.getHours()*60+got.due.getMinutes(),now);state.routines=next.routines;void persistRoutines();reply=`Moved. I will remind you ${whenWords(next.routine)}: ${routine.text}.`;moved=routine.id;}
    }else if(say.length&&!command.query)reply=picked.reply;
  }
  const message=answerReminder(content,reply,about,t,options);
  if(plan.routines?.length===1)routineAbout.set(message,plan.routines[0].id);else if(moved)routineAbout.set(message,moved);
  if(plan.ok)void persistReminders();
  sayReminder(message);
}
// TEACH-ONCE-APP-1: teaching, listing and forgetting are answered by the app
// from its own record of what ran. Only a run reaches sendMessage's model path.
function handleTaskCommand(command,content,t,options={}){
  const now=new Date();
  let reply;
  if(command.action==="teach"){
    const last=t.messages.findLast(m=>m.role==="assistant"&&(!m.source||m.did));
    const plan=planTeach(state.tasks,command.name,last?.did,now);
    if(!plan.ok)return rejectLocalCommand(plan,t,options);
    state.tasks=plan.tasks;reply=plan.reply;
  }else if(command.action==="forget"){
    const plan=planForgetTask(state.tasks,command.task);state.tasks=plan.tasks;reply=plan.reply;
  }else reply=command.action==="show"?taskReply(command.task)
    :command.action==="unknown"?unknownTaskReply(state.tasks,command.name):taskListReply(state.tasks);
  state.aegisBlock=0;
  t.messages.push({role:"user",content,mode:"athena",ts:now});
  const message={role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"task"};
  t.messages.push(message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  // Asking to see tasks never rewrites the store, so one that could not be read stays as it is.
  const saved=!["teach","forget"].includes(command.action)||saveTasks(state.tasks);
  persistConversations();olympus.refresh();
  if(state.voice.autoSpeak||talking()) startSpeechStream(message);
  renderAll();scrollToLatest();
  if(!saved)info("This device would not save the task. It lasts until the app closes.");
}
// Runs a taught task inside a turn. Returns the results for her answer, or
// the words she ends on when the owner says no or a step goes differently.
async function runTaughtTask(task,id,steps,recordings,documents,web){
  const live=()=>{
    if(id!==state.requestSeq)return false;
    if(state.agentCancelled)throw new Error("Generation cancelled");
    return true;
  };
  const run=planTaskRun(task,state.toolPermissions);
  state.progress.steps=steps;
  steps.push(...task.steps.map((step,index)=>({label:run.ok?run.plans[index].plan.label:describeAgentStep(step.name,step.args),state:"skipped"})));
  if(!run.ok){
    steps[run.index].state=run.denied?"denied":"refused";steps[run.index].summary=run.reason;
    return {reply:stoppedReply(task,run.index,run.reason)};
  }
  const card={label:`Run “${task.name}”`,state:"ask"};
  state.progress.steps=[card];setActivity("Waiting for your approval","Waiting for your approval");
  const approved=await askApproval(card,run.preview);
  if(!live())return null;
  if(!approved){steps.length=0;steps.push({...card,state:"declined"});return {reply:declinedReply(task)};}
  state.progress.steps=steps;
  const exchanges=[];
  for(const [index,{call,plan}] of run.plans.entries()){
    const entry=steps[index];
    entry.state="running";setActivity(entry.label);renderMessages();
    state.activeTool={...call,task:task.name};syncOlympus();
    const outcome=await runAgentTool(agentInvoke,plan,true,state.toolPermissions,"",task.ask);
    state.activeTool=null;
    if(!live())return null;
    const stopped=stepStopped(outcome);
    entry.state=stopped?"failed":"done";
    entry.summary=stopped?outcome.text:outcome.summary;syncOlympus();
    if(stopped)return {reply:stoppedReply(task,index,outcome.text)};
    if(outcome.recording)recordings.push(outcome.recording);
    if(outcome.document)documents.push(outcome.document);
    if(outcome.web)web.push(...outcome.web);
    exchanges.push({call,text:outcome.text});
  }
  renderMessages();scrollToLatest();
  return {exchanges};
}
// The same run, started from its orb. The owner's unsent draft is kept.
function startTaughtTask(task){
  if(answering())return"Stop the current answer before running a task.";
  if(state.editing)return"Finish or cancel your edit first.";
  if(state.model.state!=="ready")return"Wake her up first. She needs her brain to answer from the results.";
  const kept=el.prompt.value,ask=`run ${task.name}`;
  el.prompt.value=ask;
  void sendMessage({keepDraft:kept}).finally(()=>{
    if(el.prompt.value===ask){el.prompt.value=kept;syncComposerDraft();renderComposer();}
  });
  // The run speaks for itself; on a phone the item card would cover it.
  queueMicrotask(()=>document.querySelector("#olympus .oly-close-card")?.click());
  return"";
}
async function handleWorldRequest(request,content,t,draft=""){
  if(!await awake(world,t))return;
  state.aegisBlock=0;stopSpeech();
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()});
  const message={role:"assistant",content:request.action==="open"?"World view is open.":request.action==="command"?"I'm showing you in World view.":"I'm opening World view to check the live sources.",mode:"athena",ts:new Date(),source:"world"};
  t.messages.push(message);if(request.action==="command")viewLately.set(message,{text:request.text,place:request.place});
  worldReply=request.action!=="brief"?null:{thread:t,message};
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=draft;t.draft=draft;
  persistConversations();renderAll();scrollToLatest();
  void (request.action==="open"?world.open():request.action==="command"?world.show(request.text,words=>{
    // The answer stays in the chat, where the question was asked.
    if(!t.messages.includes(message))return;
    Object.assign(message,{content:words,ts:new Date()});persistConversations();renderAll();
  }):world.brief(request.country));
}
/** WORLD-TALK-1: the next sentence about the globe, said in the chat: World opens again as it was left. */
function followOnGlobe(show,content,t,draft=""){
  stopSpeech();
  const message={role:"assistant",content:"I'm showing you in World view.",mode:"athena",ts:new Date(),source:"world"};
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  el.prompt.value=draft;t.draft=draft;
  persistConversations();renderAll();scrollToLatest();
  void show(words=>{if(!t.messages.includes(message))return;Object.assign(message,{content:words,ts:new Date()});persistConversations();renderAll();});
}
// Her first unprompted act: when a reminder comes due she speaks up in
// the open conversation. Only while the app is open; one that fell due
// while it was closed is delivered on the next launch and says so. A
// reply in progress is never interrupted; the next check picks it up.
/** News nobody just asked for is written, not said, while others are talking. */
const mustBeQuiet=()=>meeting.listening||translator.listening||dictation.listening||tunerView.listening||recorder.listening;
const openedAt=new Date(),toldEarly=new Set();
// A timer of less than a minute that rang after the kitchen was closed. The bell
// alone doesn't say what is ready, so it stands in the chat like a reminder.
const rung=[];
function tellRung(){
  const t=current();if(state.busy||!rung.length||!t)return;
  const [first]=tellReminders(t,rung.splice(0),new Date());persistConversations();
  if(state.voice.autoSpeak&&first&&!mustBeQuiet())startSpeechStream(first);
  renderAll();showRung();
}
// TIMER-SECONDS-1: a timer of 20 seconds rings after 20, not at the next look up to 15 seconds later.
let ringAt=0;
function ringOnTime(){
  clearTimeout(ringAt);
  const next=Math.min(...state.reminders.map(r=>Date.parse(r.due)-Date.now()).filter(left=>left>0));
  if(next<=20000)ringAt=setTimeout(deliverDueReminders,next+30);
}
function deliverDueReminders(){
  // A kitchen timer rings in the kitchen, not in the chat.
  kitchen?.due();
  ringOnTime();
  if(state.busy){
    // A long answer must not hold back a timer: a line now, the message after it.
    for(const reminder of takeDue(state.reminders,new Date()).due)if(!toldEarly.has(reminder.id)){ringFor([reminder]);toldEarly.add(reminder.id);info(`Reminder: ${reminder.text}.`);}
    return;
  }
  tellRung();
  if(!state.reminders.length)return;
  const now=new Date();
  const {due,waiting}=takeDue(state.reminders,now);
  if(!due.length)return;
  const t=current();if(!t)return;
  const rings=ringFor(due);
  const [first]=tellReminders(t,due.map(reminder=>({...reminder,content:deliveryReply(reminder,now,openedAt)})),now);
  state.reminders=waiting;
  persistReminders();persistConversations();
  // One stroke of the bell first, then her words.
  const say=()=>{if(state.voice.autoSpeak&&first&&!state.busy&&!mustBeQuiet()&&t===current()&&t.messages.at(-1)===first)startSpeechStream(first);};
  if(rings)setTimeout(say,1200);else say();
  renderAll();showRung();
}
// CLOCKS-1: a paused timer is kept apart from the reminders until it goes on. It
// and the stopwatch end with the app: neither has a time at which to call.
let pausedTimers=[],stopwatch=null,rangAt=0;const justRung=[];
const openReminders=(now=new Date())=>withPaused(state.reminders,pausedTimers,now);
function keepOpen(list){({reminders:state.reminders,paused:pausedTimers}=splitPaused(list));}
const stopwatchAsk=text=>parseStopwatchAsk(text,stopwatch,current()?.messages.at(-1)?.source==="clock");
function handleStopwatch(what,content,t,options={}){
  const {watch,reply}=planWatch(stopwatch,what,new Date());stopwatch=watch;clocks.draw();
  answerLocally(t,content,reply,"clock",options);
}
/** The two signs on a clock. Her words in the chat stay as they are. */
function pressClock(clock,action){
  if(clock.state==="done"){bell.stop();justRung.splice(0);return;}
  if(clock.kind==="watch"){const now=new Date();stopwatch=action==="stop"?null:planWatch(stopwatch,action==="go"?"go":"stop",now).watch;return;}
  const plan=planMove(openReminders(),{action:{stop:"drop",go:"resume",pause:"pause"}[action],kind:"timer",it:true},new Date(),{kind:"listed",ids:[clock.id]});
  if(plan.ok){keepOpen(plan.reminders);void persistReminders();}
}
const clocks=createClocks($("running-clocks"),{
  now:()=>Date.now(),timers:()=>state.reminders.filter(r=>isKind(r,"timer")&&Date.parse(r.due)>Date.now()),held:()=>pausedTimers,rung:()=>justRung,watch:()=>stopwatch,
  pause:clock=>pressClock(clock,"pause"),go:clock=>pressClock(clock,"go"),stop:clock=>pressClock(clock,"stop"),home:()=>el.prompt,
});
// A timer or an alarm somebody set rings, whether she reads aloud or not, until something is touched.
const bell=createBell({strike:()=>tones.play("bell",{asked:true}),still:()=>state.speechStream==="speaking"||mustBeQuiet(),away:()=>unseen()});
for(const touch of ["pointerdown","keydown"])document.addEventListener(touch,()=>bell.stop(),{capture:true,passive:true});
clocks.draw();
/** Says that these have come due, before any words: the bell for a timer or an alarm, one soft tone for the rest. */
function ringFor(due){
  const fresh=due.filter(r=>!toldEarly.has(r.id)),kind=["alarm","timer"].find(name=>fresh.some(r=>isKind(r,name)));
  justRung.push(...fresh.filter(r=>isKind(r,"timer")).map(({id,text})=>({id,text})));clocks.draw();
  if(kind){rangAt=Date.now();bell.ring(kind);}else if(fresh.length&&!state.voice.autoSpeak)tones.play("answer");
  return !!kind;
}
// ROUTINE-1: "every weekday at 7:30 tell me the weather, my calendar and the
// news". Kept and read by the app itself; docs/ROUTINES.md.
function persistRoutines(){
  if(!saveRoutines(state.routines))info("Routine changes are temporary. Previously saved routines may return when you reopen Athena.");
  renderMemory();
  return syncReminderNotices();
}
function dropRoutines(gone){
  if(gone.includes(routineRunner.running))routineRunner.stop();
  state.routines=state.routines.filter(routine=>!gone.includes(routine));
  void persistRoutines();
}
/** The routine her last words were about, while she still has it: "only till sunday" and "cancel that" mean this one. */
const routineAbout=new WeakMap();
/** REPEAT-1: what her last answer changed, for "undo": { routine } as it was, or the one-time { reminder } it replaced. */
const routineWas=new WeakMap();
const routineLately=()=>{const last=current()?.messages.at(-1),id=last&&routineAbout.get(last);return id?state.routines.find(each=>each.id===id)??null:null;};
function handleRoutineCommand(command,content,t,options={}){
  let reply,made=false,start=null,reaches=false,about=null,was=null,offer=null;const reach=reminderReach(),now=new Date();
  // REPEAT-1: cancelled ones come back with "undo", as a cancelled reminder does.
  const gone=(routines,said)=>{dropRoutines(routines);sayReminder(answerReminder(content,said,routines.length?{kind:"dropped",rows:[],routines}:null,t,options));};
  const goneWords=routine=>`Cancelled. I will no longer ${routine.kind==="say"?"remind you":"do this"} ${whenWords(routine)}: ${whatWords(routine)}.`;
  if(command.action==="add"){
    if(childHere&&command.steps?.some(step=>closedToChild(step.ask))){answerLocally(t,content,CHILD_ANSWER,"profile",options);return;}
    const plan=planRoutine(state.routines,command,{now,reach});
    // REPEAT-1: "remind me every month to pay the rent". Only the day is missing, so she asks for it.
    if(plan.reason==="which_day")return sayReminder(answerReminder(content,plan.reply,{kind:"open",open:command.open},t,options));
    if(plan.reason==="empty"){const {question,open}=missingThing(asTyped(content),command);return sayReminder(answerReminder(content,question,{kind:"open",open},t,options));}
    if(!plan.ok&&(plan.reason==="aegis"||plan.reason==="secret"))return rejectLocalCommand(plan,t,options);
    reaches=plan.reply.includes(reach);reply=reaches?reachOnce(plan.reply,reach):plan.reply;made=plan.ok;state.routines=plan.routines;about=plan.routine;
    // "Make that every day": the one-time reminder becomes the repeating one.
    const single=plan.ok&&command.instead?state.reminders.find(r=>r.id===command.instead):null;
    if(single){state.reminders=state.reminders.filter(r=>r!==single);was={reminder:single};void persistReminders();}
    if(plan.ok&&command.unsure)offer={kind:"repeats",id:plan.routine.id};
  }else if(command.action==="end"){
    const held=state.routines.find(each=>each.id===command.id)??routineLately(),plan=endRoutine(state.routines,held,command,now);
    if(plan.ok)was={routine:held};
    reply=plan.reply;made=plan.ok;state.routines=plan.routines;about=plan.routine;
  }else if(command.action==="change"){
    const routine=state.routines.find(each=>each.id===command.id)??routineLately(),plan=changeRoutine(state.routines,routine,command,now);
    if(plan.ok)was={routine};
    reply=plan.reply;made=plan.ok;state.routines=plan.routines;about=plan.routine;
  }else if(command.action==="back"){
    // The one-time reminder it replaced, or the routine as it was before the last change.
    const {routine,reminder}=routineWas.get(t.messages.at(-1)),held=routineLately();
    if(routine){state.routines=state.routines.map(each=>each===held?routine:each);about=routine;made=true;reply=`As it was: ${whenWords(routine)}, ${whatWords(routine)}.`;}
    else{
      dropRoutines([held]);const back=Date.parse(reminder.due)>+now;
      if(back){state.reminders=[...state.reminders,reminder].sort((a,b)=>Date.parse(a.due)-Date.parse(b.due));void persistReminders();}
      return sayReminder(answerReminder(content,back?`It is a single reminder again, ${dueLabel(new Date(reminder.due),now)}: ${reminder.text}.`:`It no longer repeats: ${whatWords(held)}.`,back?{kind:"set",ids:[reminder.id]}:{kind:"dropped",rows:[],routines:[held]},t,options));
    }
  }else if(command.action==="once"){
    // "Just once": the next time it would have come, and then never again.
    const routine=state.routines.find(each=>each.id===command.id),due=routine&&nextTimes(routine,now,1)[0];
    if(!due)return sayReminder(answerReminder(content,"That one is gone already.",null,t,options));
    const single={action:"set",text:routine.text,due,reason:"ok"},plan=planReminder(state.reminders,single,{findings:[],now,whenClosed:reach});
    if(!plan.ok)return sayReminder(answerReminder(content,`${plan.reply} It stays ${whenWords(routine)}.`,null,t,options));
    dropRoutines([routine]);
    return handleReminderCommand(single,content,t,options);
  }else if(command.action==="drop"||command.action==="cancel"&&!command.query&&routineLately())return gone([routineLately()],goneWords(routineLately()));   // "cancel the routine", said of the one she just set, ended another
  else if(command.action==="list")reply=routineListReply(state.routines);
  else if(command.action==="cancel_all"){
    if(state.routines.length)return gone([...state.routines],`Cancelled all your routines (${state.routines.length}).`);
    reply="You have no routines to cancel.";
  }else{
    const {routine,reply:which}=command.id?{routine:state.routines.find(each=>each.id===command.id)}:pickRoutine(state.routines,command);
    if(!routine&&command.only==="say"){
      const plan=planCancel(state.reminders,command.query,now);
      if(plan.ok){state.reminders=plan.reminders;void persistReminders();return sayReminder(answerReminder(content,plan.reply,{kind:"dropped",rows:[plan.removed]},t,options));}
      reply=plan.reason==="ambiguous"?plan.reply:"I hold no reminder like that.";
    }else if(!routine)reply=which;
    else if(command.action==="cancel")return gone([routine],goneWords(routine));
    else if(routine.kind==="say")reply=`That one is a reminder, ${whenWords(routine)}: ${routine.text}.`;
    else{start=routine;reply=`Here is your routine: ${whatWords(routine)}.`;}
  }
  state.aegisBlock=0;
  const message={role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"routine"};
  if(about)routineAbout.set(message,about.id);
  if(was)routineWas.set(message,was);
  if(offer)reminderAbout.set(message,offer);
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  if(made)void persistRoutines().then(()=>{if(reaches)reachChanged(message,reach);});
  persistConversations();
  if(!start&&(state.voice.autoSpeak||talking()))startSpeechStream(message);
  renderAll();scrollToLatest();
  if(start)void routineRunner.run(start);
}
/** ROUTINE-REAL-1: what she does by herself, the way people talk about it. */
let routineWords=null;
const routineTalks=()=>routineWords??=answers.here?.routineTalking({routines:()=>state.routines,save:routines=>{state.routines=routines;void persistRoutines();},about:routineAbout,lately:()=>reminderLately(),was:message=>message?routineWas.get(message)??null:null,
  answer:(content,reply,more,t,options)=>tellRoutine(content,reply,more,t,options),command:handleRoutineCommand,mend:handleMend,brief:handleBriefing,closed:steps=>childHere&&steps.some(step=>closedToChild(step.ask)),childAnswer:(content,t,options)=>answerLocally(t,content,CHILD_ANSWER,"profile",options),
  gone:(routines,words,content,t,options)=>{dropRoutines(routines);sayReminder(answerReminder(content,words,{kind:"dropped",rows:[],routines},t,options));},undo:(content,t,options)=>handleMoveRequest({action:"back"},content,t,options),refuse:(plan,t,options)=>rejectLocalCommand(plan,t,options),reach:reminderReach,android:platform==="android"})??null;
// The owner comes first: a routine waits while they type, talk or use a
// screen. A view that only shows something may be put away once nobody has
// touched it for ten minutes.
const ROUTINE_CHAT="Your routines",AMBIENT=["world","now","sky","solar","places","body","molecules","graphs","pulse"];
let lastTouch=Date.now();
for(const kind of ["pointerdown","keydown","wheel"])addEventListener(kind,()=>{lastTouch=Date.now();},{capture:true,passive:true});
const openDialogs=()=>[...document.querySelectorAll("dialog[open]")];
const askedIn=chat=>chat.messages.filter(m=>m.role==="user").length;
const LOOKING=/^(?:Looking that up…|One moment(?:…|, I am [^.]{1,40}\.))$/;
const routineRunner=createRoutineRunner({
  now:()=>new Date(),wait:ms=>new Promise(done=>setTimeout(done,ms)),
  routines:()=>state.routines,
  save:routines=>{state.routines=routines;void persistRoutines();},
  canTell:()=>!state.busy&&!!current(),
  canStart:()=>{
    if(stay.resting){stay.wake();return false;}
    const still=Date.now()-lastTouch,open=openDialogs();
    return (!document.hidden||stay.hidden)&&!answering()&&!state.editing&&!state.approval&&!state.readingDocument&&!talking()&&!speakingAloud()&&!modelLoading()&&!meeting.live&&!mustBeQuiet()&&
      still>8000&&(!open.length||still>600000&&open.every(dialog=>AMBIENT.includes(dialog.id)));
  },
  tell(text,ids){
    const [message]=tellReminders(current(),[{content:text,text:toldText(text)}],new Date());
    // "Not on sundays" and "stop that", said now, mean the one that just came.
    if(ids.length===1)routineAbout.set(message,ids[0]);
    persistConversations();
    if(state.voice.autoSpeak&&!mustBeQuiet())startSpeechStream(message);
    renderAll();showRung();
  },
  begin(asked){
    state.agentCancelled=false;
    if(asked)return current();
    for(const dialog of openDialogs())dialog.close();
    // One chat for them all, so a daily routine never pushes out older chats.
    const kept=state.threads.find(thread=>thread.title===ROUTINE_CHAT);
    if(kept){if(kept!==current())selectConversation(kept);}
    else{if(current()?.messages.length!==0)newConversation(false);current().title=ROUTINE_CHAT;}
    return current();
  },
  async open(chat,text){
    chat.messages.push({role:"assistant",content:text,mode:"athena",ts:new Date(),source:"routine"});
    persistConversations();renderAll();scrollToLatest();olympus.showTalk();
    if(state.voice.autoSpeak)await speakInView(text);
  },
  asked:askedIn,
  async ask(chat,text){
    const kept=el.prompt.value,before=askedIn(chat);
    el.prompt.value=text;
    try{await sendMessage({keepDraft:kept});}
    finally{if(el.prompt.value===text){el.prompt.value=kept;syncComposerDraft();renderComposer();}}
    if(askedIn(chat)<=before)return false;
    // The words are the routine's, so the chat does not claim they were typed now.
    const words=chat.messages.findLast(m=>m.role==="user");
    if(words.content===text){words.source="routine";persistConversations();renderAll();}
    return true;
  },
  working:()=>!!answering()||speakingAloud()||!!state.looking||!!worldReply||LOOKING.test(current()?.messages.at(-1)?.content??""),
  deciding:()=>!!state.approval,
  answer:chat=>chat.messages.at(-1)?.content??"",
  spoke:()=>state.voice.autoSpeak,
  mine:(chat,count)=>current()===chat&&askedIn(chat)===count&&!state.agentCancelled&&!state.editing&&!talking()&&openDialogs().every(dialog=>dialog.id==="world"||dialog.classList.contains("pulse")),
  clear(){for(const dialog of openDialogs())dialog.close();},
  failed(chat,step){
    chat.messages.push({role:"assistant",content:`I could not do this part: ${step.label}.${state.model.state==="ready"?"":" My brain is not awake."}`,mode:"athena",ts:new Date(),source:"routine"});
    persistConversations();renderAll();scrollToLatest();
  },
});
// Speech and drafts for the full-screen views. Resolves "done" when she
// finished, "stopped" when the owner stopped her, "silent" when Kokoro
// could not speak it.
// SHOW-VIEW-2: a view her brain opens while she answers. The view would say its own description
// ("This is Mars, 147 million km from Earth…") and her answer to the question ("how cold is Mars")
// was never read. What the view starts to say is held until it is open: when it is only the
// description that was handed to her brain, the view stays quiet and she reads her own answer.
// A tour says more than that, and the view speaks it as before.
let herView=null;
function openViewForHer(args,hosts){
  const mine=herView={held:[],answer:null,quiet:false};
  let opened;
  try{opened=openView(args,hosts);}catch(error){herView=null;for(const {done} of mine.held)done("silent");throw error;}
  mine.answer=opened.answer??"";
  for(const {text,done} of mine.held.splice(0)){
    if(text===mine.answer){mine.quiet=true;done("silent");}else void speakInView(text).then(done);
  }
  return opened;
}
const speakInView=text=>{
  if(herView&&state.busy){
    if(herView.answer===null)return new Promise(done=>herView.held.push({text,done}));
    if(text===herView.answer){herView.quiet=true;return Promise.resolve("silent");}
  }
  if(state.busy&&platform==="android"||!voiceAvailable())return Promise.resolve("silent");
  const m={role:"assistant",content:text,mode:"athena",ts:new Date()};
  if(!startSpeechStream(m))return Promise.resolve("silent");
  return new Promise(done=>{
    const check=()=>{
      if(state.speechMessage===m&&state.speechStream==="speaking"){setTimeout(check,80);return;}
      done(state.speechStream==="done"?"done":state.speechStream==="error"?"silent":"stopped");
    };
    check();
  });
};
const draftFromView=text=>{
  el.prompt.value=text;scheduleDraftSave();renderComposer();syncOlympus();
  el.prompt.focus();
};
const voiceInView=()=>state.speechStream==="speaking"&&neuralPlayer?mouthOpenness(neuralPlayer.sound().rms):0;
// LAST30-APP-1: "what's been happening with X in the last 30 days"
// opens the view and searches. The answer that stays in the chat is the
// view's own count and headlines, not the model's.
const pulse=pageLater(()=>import("./pulse-view.mjs"),({createPulse})=>createPulse($("pulse"),{
  phone:platform==="android"||mobileLayout.matches,
  native:nativeAvailable,
  permission:()=>state.toolPermissions["web-fetch"],
  feed:(source,topic)=>researchFeed(source,topic),elsewhere:id=>$(id).click(),
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,
  voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  modelReady:()=>state.model.state==="ready"&&!state.busy&&!state.pendingSend,
  ask:async prompt=>{
    if(state.busy||state.pendingSend||state.model.state!=="ready")return null;
    const id=++state.requestSeq;
    state.busy=true;pulseAsking=true;syncMotion();renderComposer();
    try{
      await freeModel();
      const answer=await chatWithQwenStream("athena",[{role:"user",content:prompt}],state.reasoning.level);
      return id===state.requestSeq?answer.content:null;
    }finally{
      pulseAsking=false;state.busy=false;syncMotion();renderAll();
      deliverDueReminders();
    }
  },
  stopAsking:()=>{if(pulseAsking)void cancelQwen().catch(()=>{});},
  page:url=>openPage(url),
  draft:draftFromView,
}));
let pulseAsking=false;
$("nav-pulse").addEventListener("click",()=>{closeMenu();pulse.open();});
async function handlePulseRequest(topic,content,t,options={}){
  const findings=screenInput(content);
  if(findings.length)return false;
  if(!await awake(pulse,t))return true;
  const now=new Date(),message={role:"assistant",content:"",mode:"athena",ts:now,source:"last30"};
  const outcome=pulse.open(topic,{done:summary=>{
    message.content=summary;message.ts=new Date();
    persistConversations();renderAll();
  }});
  message.content=outcome==="searching"?`Looking up the last 30 days on ${topic}…`
    :outcome==="asked"?`I opened Last 30 days for ${topic}. Press Search there to look it up on 8 public sites.`
    :`I opened Last 30 days, but nothing was searched for ${topic}. The view says why.`;
  t.messages.push({role:"user",content,mode:"athena",ts:now},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// LONG-JOBS-1: "research this and have it ready tonight". She plans it, the
// owner approves the searches once, and she works between their chats. The
// report itself is put together from what she really read (ui/jobs.mjs).
let jobThinking=null;
const storedJobs=loadJobs();
// SEARCH-REFUSED-1: one gate, so a refused search is not asked again elsewhere.
// SEARCH-KEY-1: with a key of the owner's own the search goes to that service first (ui/search-key.mjs).
const searchGate=createSearchGate(undefined,words=>searchKeyCall("search",{query:words}));
const searchKeyBox=createSearchKey($("search-key-settings"),{call:searchKeyCall,gate:searchGate});
if(nativeAvailable())void searchKeyBox.start();else searchKeyBox.render();
new MutationObserver(()=>{if(!$("settings-permissions").hidden){renderToolPermissions();void searchKeyBox.opened();}}).observe($("settings-permissions"),{attributes:true,attributeFilter:["hidden"]});
const webFetch=args=>searchGate.fetch(args.url,()=>agentInvoke("tool_web_fetch",args));
const jobHost={
  idle:()=>state.model.state==="ready"&&!state.busy&&!state.pendingSend&&!state.recapping&&!jobThinking,
  waiting:()=>state.model.state!=="ready"?"Waiting for her to wake up":"Waiting while she talks with you",
  ask:(prompt,{level,long=false,cool=false,onEvent=()=>{}})=>{
    const turn=chatWithQwenStream("athena",[{role:"user",content:prompt}],level,onEvent,long?{long}:cool?{edit:true}:{continuity:{moment:momentLabel(new Date())}}).then(answer=>answer.content);
    const settled=turn.catch(()=>{}).then(()=>{if(jobThinking===settled)jobThinking=null;});
    jobThinking=settled;
    return turn;
  },
  cancelAsk:()=>{if(jobThinking)void cancelQwen().catch(()=>{});},
  fetchText:async url=>(await webFetch({url})).text,
  readPage:readWebPage,hits:searchHits,
  permission:()=>state.toolPermissions["web-fetch"],permissions:()=>state.toolPermissions,rests:()=>searchGate.until,
  // Bytes of reading she has room for beside the question and her prompt.
  room:()=>Math.min(9000,Math.max(3000,(historyTokenBudget(state.model.context_tokens)-250)*3)),
  save:jobs=>{if(!saveJobs(jobs))info("This device would not save the long job. It lasts until the app closes.");},
  changed:()=>{jobsView.render();olympus.refresh();olympus.sync();},
  finished:async(job,news)=>{
    // Never into the middle of an answer or an edit.
    while(state.busy||state.pendingSend||state.editing)await new Promise(done=>setTimeout(done,500));
    const t=current();if(!t)return;
    const message={role:"assistant",content:finishedReply(job,inLanguage,news),mode:"athena",ts:new Date(),source:"job",job:job.id};
    t.messages.push(message);
    if(t.title==="New conversation")t.title=conversationTitle(job.topic);
    persistConversations();renderAll();scrollToLatest();
    if(!jobsView.isOpen&&!mustBeQuiet()&&(state.voice.autoSpeak||talking()))startSpeechStream(message);
    if(nativeAvailable())void jobReadyNotice(job.topic,!gaps(job).missing).catch(()=>{});
  },
  wait:ms=>new Promise(done=>setTimeout(done,ms)),now:()=>new Date(),id:identity,
};
const jobRunner=createJobRunner(jobHost,storedJobs.jobs);
const jobsView=pageLater(()=>import("./jobs-view.mjs"),({createJobsView})=>createJobsView($("jobs"),{
  runner:()=>jobRunner,problem:()=>storedJobs.problem,
  modelReady:()=>state.model.state==="ready",
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  when:date=>new Intl.DateTimeFormat(undefined,{weekday:"short",hour:"numeric",minute:"2-digit"}).format(date),
  copy:copyText,page:url=>openPage(url),
  attach:doc=>{const t=current();if(!t)return;t.document=doc;renderComposer();info("Ask anything about this report.");el.prompt.focus();},
  canSpeak:voiceAvailable,speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  saveWord:saveReport,
}),{edited:()=>null,redraw(){}});
/** The report as a Word file, through the save window. */
async function saveReport(name,text){
  const {makeFile}=await import("./studio-files.mjs"),made=documentFrom(text,name);
  if(!made)throw new Error("There is nothing to save yet.");
  return saveMadeFile(`${name}.docx`,await makeFile({...made,kind:"document"},"docx"));
}
// JOB-TALK-1: what is said about a long job before, during and after it.
let jobWords=null;
const jobTalks=()=>jobWords??=answers.here?.jobTalking({answerLocally,runner:jobRunner,view:jobsView,phone:platform==="android",finish:finishLater,voice:voiceAvailable,aloud:message=>startSpeechStream(message),
  begin:async(topic,deep,content,t,options)=>{if(await awake(jobsView,t))handleJobRequest({action:"start",topic,deep},content,t,options);return true;},
  copy:text=>navigator.clipboard.writeText(text),word:saveReport,mail:(text,title)=>{void mail.letter(letterFrom(text,title));return !!mail.account;},print:(t,title)=>printAnswer(t,t.messages.length-1,title),
  when:date=>new Intl.DateTimeFormat(LOCALE,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(date)})??null;
$("nav-jobs").addEventListener("click",()=>{closeMenu();jobsView.open();});
function handleJobRequest(request,content,t,options={}){
  let topic=request.topic,reply,about="";
  if(request.action==="start"){
    // "Research this" means what the owner last asked about.
    topic||=t.messages.findLast(m=>m.role==="user"&&!parseJobRequest(m.content))?.content.slice(0,300)??"";
    if(screenInput(content).length)return false;
    if(!topic){reply="Tell me what to look into, and I will draw up a plan for you to approve.";}
  }
  if(!reply){
    if(request.action==="status")reply=statusReply(jobRunner.jobs);
    else if(request.action==="open"){jobsView.open();reply="Your long jobs are open.";}
    else{
      const made=jobsView.begin(topic,{deeper:request.deep===true});
      if(made.ok){about=made.job.id;jobsView.open(about);}
      reply=!made.ok?made.reason:language==="en"&&answers.here?answers.here.planBegun(topic):`I'm drawing up a plan for ${topic}, with a helper for each question. Check it in Long jobs and press Start. Nothing is sent until you do.`;
    }
  }
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()});
  const message={role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"job",...(about&&{job:about})};
  t.messages.push(message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  if(state.voice.autoSpeak||talking())startSpeechStream(message);
  return true;
}
// PAGE-WATCH-1: "keep an eye on this page". She looks at it by the clock while
// the app runs, compares it by fixed rules, and says so when there is news.
const storedWatches=loadWatches();
const watchRunner=createWatchRunner({
  readPage:readWebPage,permissions:()=>state.toolPermissions,now:()=>new Date(),id:identity,
  save:watches=>{if(!saveWatches(watches))info("This device would not save the watched pages. They last until the app closes.");},
  changed:()=>watchView?.render(),
  news:async(watch,news)=>{
    if(nativeAvailable())void watchNotice(siteOf(watch.address),watch.kind).catch(()=>{});
    if(watchView.isOpen)return;
    // Never into the middle of an answer or an edit.
    while(state.busy||state.pendingSend||state.editing)await new Promise(done=>setTimeout(done,500));
    const t=current();if(!t)return;
    const message={role:"assistant",content:newsWords(watch,news),mode:"athena",ts:new Date(),source:"watch",watch:watch.id};
    t.messages.push(message);persistConversations();renderAll();scrollToLatest();
    if(!mustBeQuiet()&&(state.voice.autoSpeak||talking()))startSpeechStream(message);
  },
},storedWatches.watches);
const watchView=pageLater(()=>import("./watch-view.mjs"),({createWatchView})=>createWatchView($("watch"),{runner:()=>watchRunner,problem:()=>storedWatches.problem,page:url=>openPage(url),
  when:date=>new Intl.DateTimeFormat(LOCALE,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(date)}));
$("nav-watch").addEventListener("click",()=>{closeMenu();watchView.open();});
if(!childHere)setInterval(()=>void watchRunner.tick(),30000);
function handleWatchRequest(wish,content,t,options={}){
  answerLocally(t,content,wish.action==="open"?"Page watch is open. Paste the address of a page, and I will tell you when it changes."
    :`I will read the page on ${siteOf(wish.address)} once. Then choose what to wait for and press Watch it.`,"watch",options);
  watchView.open();
  if(wish.action==="watch")void watchView.begin(wish.address,wish);
}
// SITE-READ-1: "read the whole website example.com". Its pages stay beside the
// chat like an attached document, so her answers come from their own words.
async function handleSiteRead(wish,content,t,options={}){
  const name=siteOf(wish.address);
  if(state.readingDocument){answerLocally(t,content,"I am still reading something else. Ask me again when that is done.","siteread",options);return;}
  if(state.toolPermissions["web-fetch"]==="deny"||!nativeAvailable()){answerLocally(t,content,nativeAvailable()?"Web access is set to Deny in Tool permissions. Turn it on first.":"I can only read websites in the Athena app.","siteread",options);return;}
  answerLocally(t,content,`I am reading ${name}, up to ${READ_LIMITS.pages} pages. You can stop me beside the Ask bar.`,"siteread",options);
  const scan=new AbortController(),reading=state.readingDocument={thread:t,name,page:0,total:0,scan,site:true},stop={get stopped(){return scan.signal.aborted;}};
  renderComposer();let got;
  try{
    got=await readSite(wish,{site:readSiteMap,page:readSitePage,permissions:()=>state.toolPermissions,wait:ms=>new Promise(done=>setTimeout(done,ms)),
      progress:count=>{reading.page=count;renderAttached();}},stop);
  }catch(error){got={pages:[],more:0,reason:plainTrouble(error)};}
  finally{state.readingDocument=null;renderComposer();}
  // Never into the middle of an answer or an edit. A chat deleted meanwhile keeps nothing.
  while(state.busy||state.pendingSend||state.editing)await new Promise(done=>setTimeout(done,500));
  if(!state.threads.includes(t))return;
  const message={role:"assistant",content:readWords(wish.address,got,stop.stopped),mode:"athena",ts:new Date(),source:"siteread"};
  t.messages.push(message);
  if(got.pages.length){const doc=siteDocument(wish.address,got.pages);void readyWords();doc.since=t.messages.length;delete t.photo;t.document=doc;}
  persistConversations();renderAll();
  if(current()!==t)return;
  scrollToLatest();
  if(got.pages.length&&wish.question&&!stop.stopped&&!el.prompt.value.trim()){askNow(wish.question);return;}
  if(!mustBeQuiet()&&(state.voice.autoSpeak||talking()))startSpeechStream(message);
}
// SITE-USE-1: she uses a real website in a window of her own. The step she
// proposes is settled in site-rules.mjs; sending and buying need a yes here.
let storedSites=[];try{storedSites=decodeSites(deviceStorage()?.getItem(SITE_STORAGE_KEY));}catch{}
const siteRunner=createSiteRunner({
  idle:jobHost.idle,waiting:jobHost.waiting,ask:jobHost.ask,cancelAsk:jobHost.cancelAsk,wait:jobHost.wait,room:jobHost.room,now:jobHost.now,id:identity,
  permission:()=>state.toolPermissions["web-fetch"],
  language:()=>navigator.language,open:url=>siteCall("open",{url}),look:()=>siteCall("look"),act:act=>siteCall("act",{act}),close:()=>{void siteCall("close",{forget:false}).catch(()=>{});},
  search:words=>jobRunner.find(words),
  save:tasks=>{try{deviceStorage()?.setItem(SITE_STORAGE_KEY,encodeSites(tasks));}catch{info("This device would not save the website task. It lasts until the app closes.");}},
  changed:()=>{sitesView.render();olympus.sync();},
  needs:task=>{sitesView.open(task.id);},
  finished:async task=>{
    while(state.busy||state.pendingSend||state.editing)await new Promise(done=>setTimeout(done,500));
    const t=current();if(!t)return;
    const message={role:"assistant",content:siteReply(task),mode:"athena",ts:new Date(),source:"site"};
    t.messages.push(message);if(t.title==="New conversation")t.title=conversationTitle(task.task);
    persistConversations();renderAll();scrollToLatest();
    if(!mustBeQuiet()&&(state.voice.autoSpeak||talking()))startSpeechStream(message);
  },
},storedSites);
const sitesView=pageLater(()=>import("./sites-view.mjs"),({createSitesView})=>createSitesView($("sites"),{
  runner:()=>siteRunner,available:()=>nativeAvailable()&&platform!=="android",copy:copyText,
  show:()=>{void siteCall("show").catch(()=>{});},forget:()=>siteCall("close",{forget:true}),
}));
// WORKSHOP-1: she writes a small app or script, runs it in a sandbox with no
// internet and no files, and fixes what breaks (docs/WORKSHOP.md).
let storedShop=[];try{storedShop=decodeWorkshop(deviceStorage()?.getItem(WORKSHOP_STORAGE_KEY));}catch{}
const workshop=createWorkshop({
  idle:jobHost.idle,waiting:jobHost.waiting,cancelAsk:jobHost.cancelAsk,wait:jobHost.wait,now:jobHost.now,id:identity,tester:createTester(),
  ask:(prompt,{onText})=>{let text="";return jobHost.ask(prompt,{level:"off",long:true,onEvent:event=>{if(event.kind==="delta")text+=event.text;else if(event.kind==="reset")text="";else return;onText(text);}});},
  // Bytes of code that fit beside the request and room for the answer.
  room:()=>{const all=state.model.context_tokens||4096;return Math.min(36000,(all-Math.min(4096,Math.max(768,all*3/8))-764)*3);},
  save:projects=>{try{deviceStorage()?.setItem(WORKSHOP_STORAGE_KEY,encodeWorkshop(projects));}catch{info("This device would not save what she built. Save it as a file to keep it.");}},
  changed:()=>{workshopView.render();olympus.sync();},typed:project=>workshopView.typed(project),
  finished:async(project,change)=>{
    while(state.busy||state.pendingSend||state.editing)await new Promise(done=>setTimeout(done,500));
    const t=current();if(!t)return;
    const message={role:"assistant",content:workshopReply(project,change),mode:"athena",ts:new Date(),source:"workshop"};
    t.messages.push(message);if(t.title==="New conversation")t.title=conversationTitle(project.name);
    persistConversations();renderAll();scrollToLatest();
    if(!workshopView.isOpen&&!mustBeQuiet()&&(state.voice.autoSpeak||talking()))startSpeechStream(message);
  },
},storedShop);
const workshopView=pageLater(()=>import("./workshop-view.mjs"),({createWorkshopView})=>createWorkshopView($("workshop"),{shop:()=>workshop,available:()=>state.model.state==="ready",save:saveMadeFile}),{shown:null});
$("nav-workshop").addEventListener("click",()=>{closeMenu();workshopView.open();});
/** A code block in an answer gets a Run button when the Workshop can run it. */
function runBlock(code,lang){
  const kind=kindOfBlock(lang,code);
  return kind&&!childHere?()=>{const asked=current()?.messages.findLast(message=>message.role==="user")?.content??"";workshopView.open(workshop.adopt(kind,code,asked).id);}:null;
}
function handleWorkshopRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  if(request.action==="open")workshopView.open();else workshopView.begin(request.kind,request.ask);
  const message={role:"assistant",content:request.action==="open"?"The Workshop is open.":"I am building it in the Workshop. I will try it out and fix what breaks before I call it done.",mode:"athena",ts:new Date(),source:"workshop"};
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  if(state.voice.autoSpeak||talking())startSpeechStream(message);
  return true;
}
// CONNECT-1: other tools through MCP. The programs, addresses and keys stay on
// the native side; what may happen without a yes is settled in connections.mjs.
let linkChoices={};try{linkChoices=decodeChoices(deviceStorage()?.getItem(CONNECT_STORAGE_KEY));}catch{}
const linkRunner=createConnectionRunner({
  idle:jobHost.idle,waiting:jobHost.waiting,ask:(prompt,level)=>jobHost.ask(prompt,level),cancelAsk:jobHost.cancelAsk,wait:jobHost.wait,room:jobHost.room,id:identity,
  native:(what,args)=>connectionCall(what,args),today:()=>new Intl.DateTimeFormat("en",{dateStyle:"full"}).format(new Date())+`, ${new Date().toLocaleDateString("sv")}`,
  choices:()=>linkChoices,keepChoices:next=>{linkChoices=next;try{deviceStorage()?.setItem(CONNECT_STORAGE_KEY,encodeChoices(next));}catch{info("This device would not save that choice. It lasts until the app closes.");}},
  changed:()=>{linksView.render();olympus.sync();},needs:task=>{linksView.open(task.connection);},
  finished:async task=>{
    while(state.busy||state.pendingSend||state.editing)await new Promise(done=>setTimeout(done,500));
    const t=current();if(!t)return;
    const name=linkRunner.find(task.connection)?.name??"that connection",message={role:"assistant",content:connectionReply(task,name),mode:"athena",ts:new Date(),source:"connection",connection:name};
    t.messages.push(message);if(t.title==="New conversation")t.title=conversationTitle(task.task);
    persistConversations();renderAll();scrollToLatest();
    if(!mustBeQuiet()&&(state.voice.autoSpeak||talking()))startSpeechStream(message);
  },
});
const linksView=pageLater(()=>import("./connections-view.mjs"),({createConnectionsView})=>createConnectionsView($("links"),{runner:()=>linkRunner,available:nativeAvailable,programs:()=>platform!=="android",ready:()=>state.model.state==="ready"}));
$("nav-links").addEventListener("click",()=>{closeMenu();linksView.open();});
if(nativeAvailable())void linkRunner.refresh().catch(()=>{});
function handleConnectionRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  const refused=request.action==="open"?"":linkRunner.start(request.connection,request.task);
  if(request.action==="open")linksView.open();
  const name=linkRunner.find(request.connection)?.name,message={role:"assistant",content:refused||(name?`I am on it in ${name}. I will ask before I change anything there.`:"Your connections are open."),mode:"athena",ts:new Date(),source:"connection",connection:name};
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// HOME-1: lights, heating and locks through the owner's own Home Assistant.
const home=createHome({native:homeCall,wait:jobHost.wait,changed:()=>homeView.render(),needs:()=>{if(!homeView.isOpen)homeView.open();}});
const homeView=pageLater(()=>import("./home-view.mjs"),({createHomeView})=>createHomeView($("home"),{home:()=>home,available:nativeAvailable}));
$("nav-home").addEventListener("click",()=>{closeMenu();homeView.open();});
if(nativeAvailable()&&!childHere)void home.start().catch(()=>{});
const homeRequest=text=>parseHomeRequest(text,home.things,home.status.linked);
function handleHomeRequest(request,content,t,options={}){
  return homeAnswer(content,t,options,()=>home.carryOut(request),request.action==="open"?"Your home is open.":request.action==="link"?"I am not linked to your home yet. I opened Home, where you can link your Home Assistant.":"");
}
/** Says she is at it, then what came of it. With words of its own it only opens the page. */
function homeAnswer(content,t,options,work,opens=""){
  const message={role:"assistant",content:opens||"One moment…",mode:"athena",ts:new Date(),source:"home"};
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  const speak=()=>{if(state.voice.autoSpeak||talking())startSpeechStream(message);};
  if(opens){homeView.open();speak();return true;}
  void work().then(answer=>{message.content=answer;message.ts=new Date();persistConversations();renderAll();scrollToLatest();speak();});
  return true;
}
// ADDON-1: screens and skills other people made. A screen runs in the
// Workshop's closed box; what it may ask for is settled in addon-runner.mjs.
let storedAddons=[];try{storedAddons=decodeAddons(deviceStorage()?.getItem(ADDON_STORAGE_KEY));}catch{}
const addons=createAddons({
  idle:jobHost.idle,waiting:jobHost.waiting,ask:jobHost.ask,cancelAsk:jobHost.cancelAsk,wait:jobHost.wait,fetch:addonFetch,
  bundled:async file=>{const found=await fetch(`./addons/${file}`);if(!found.ok)throw new Error("That add-on is not in this copy of Athena.");return found.text();},
  reserved:()=>READY_TOOLS.map(tool=>tool.name),
  save:list=>{try{deviceStorage()?.setItem(ADDON_STORAGE_KEY,encodeAddons(list));}catch{throw new Error("This device has no room to keep that.");}},
  changed:()=>{syncAddonButtons();addonsView.render();olympus.refresh();olympus.sync();},
},storedAddons);
const addonsView=pageLater(()=>import("./addons-view.mjs"),({createAddonsView})=>createAddonsView($("addons"),{addons:()=>addons,save:saveMadeFile,useSkill:useAddonSkill}));
$("nav-addons").addEventListener("click",()=>{closeMenu();addonsView.open();});
/** Every added screen has its own light in the Constellation, opened by a button like the others. */
const addonButton=id=>`nav-addon-${id}`;
function syncAddonButtons(){
  const wanted=new Set(addons.installed.map(addon=>addonButton(addon.id)));
  for(const node of document.querySelectorAll('[id^="nav-addon-"]'))if(!wanted.has(node.id))node.remove();
  for(const addon of addons.installed){
    if($(addonButton(addon.id)))continue;
    const node=document.createElement("button"),glyph=document.createElement("span");
    node.type="button";node.id=addonButton(addon.id);node.className="ability";node.setAttribute("aria-haspopup","dialog");node.setAttribute("aria-controls","addons");
    glyph.className="oly-sign";glyph.style.setProperty("--icon","url(./assets/signs/addons.webp)");glyph.setAttribute("aria-hidden","true");
    const copy=document.createElement("span"),name=document.createElement("strong"),line=document.createElement("span");
    copy.className="ability-copy";line.className="ability-line";name.textContent=addon.name;line.textContent=addon.about??"";copy.append(name,line);
    node.append(glyph,copy);node.addEventListener("click",()=>{closeMenu();addonsView.open(addon.id);});
    $("nav-addons").after(node);
  }
}
/** Puts a skill in the Ask bar, in full, so the owner sees what is sent. */
function useAddonSkill(addon,text){
  if(state.busy||state.pendingSend||state.editing)return"Stop the current answer first.";
  el.prompt.value=skillDraft(addon,text);scheduleDraftSave();renderComposer();
  if(text)void sendMessage();else{info(`${addon.name} is in the Ask bar. Add your text below it and send.`);el.prompt.focus();}
  return"";
}
function handleAddonRequest(request,content,t,options={}){
  const addon=addons.find(request.id);
  if(request.action==="use"){el.prompt.value="";const refused=useAddonSkill(addon,request.text);if(refused)info(refused);return true;}
  addonsView.open(addon?.id);
  const message={role:"assistant",content:addon?`${addon.name} ${/[^s]s$/.test(addon.name)?"are":"is"} open.`:"Your add-ons are open.",mode:"athena",ts:new Date(),source:"addon"};
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
$("nav-sites").hidden=platform==="android";
if(platform==="android")for(const id of TOO_HEAVY)$(id).hidden=true;
$("nav-sites").addEventListener("click",()=>{closeMenu();sitesView.open();});
function handleSiteRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  if(platform==="android"){answerLocally(t,content,"That needs a website, and on a phone I can't work on one for you. Athena on your PC can, while you watch.","site",options);return true;}
  if(request.action==="open")sitesView.open();else sitesView.begin(request.task,request.sites);
  const message={role:"assistant",content:request.action==="open"?"Your website tasks are open.":"I set it up in Websites. Check it and press Start. I will stop for your yes before anything is sent, booked or bought.",mode:"athena",ts:new Date(),source:"site"};
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// SKY-APP-1: "what's in the sky tonight" opens the sky and she talks
// through it. Everything is worked out here, with no network and no model.
const sky=pageLater(()=>import("./sky-view.mjs"),({createSky})=>createSky($("sky"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  draft:draftFromView,
  // STATION-PASS-1: the one thing in this sky that comes from the internet.
  station:childHere||!nativeAvailable()?null:{
    allowed:()=>sourcesAllowed(state.toolPermissions["web-fetch"],deviceStorage),
    orbit:()=>state.toolPermissions["web-fetch"]==="deny"?Promise.reject(new Error(WEB_DENIED)):nativeInvoke("world_feed",{id:"stations"}),
    place:async town=>skyPlaceOf(await(await import("./now-view.mjs")).createLookups({feed:nowFeed}).place(town)),
    home:()=>{const kept=homeTown();return kept&&!kept.guess?skyPlaceOf(kept):null;},
  },
}),{home:()=>keptSkyPlace(deviceStorage),forgetPlace(){}});
const WEB_DENIED="Web access is set to Deny in Tool permissions. Turn it on first.";
/** A place of the weather's kind, as the Night sky wants it. */
const skyPlaceOf=place=>({name:placeLabel(place),lat:place.lat,lon:place.lon,zone:place.zone||Intl.DateTimeFormat().resolvedOptions().timeZone});
$("nav-sky").addEventListener("click",()=>{closeMenu();sky.open();});
// What her last words about the sky were about, for "what about tomorrow at 10".
const skyAbout=new WeakMap();
async function handleSkyRequest(request,content,t,options={}){
  if(!await awake(sky,t))return;
  const now=new Date(),reply=sky.open(request,{tell:true})+(request.more??"");
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"sky"});
  skyAbout.set(t.messages.at(-1),request);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
/** STATION-PASS-1: "when can I see the space station". Its orbit is fetched, the passes are worked out here. */
async function handleStationRequest(request,content,t,options={}){
  const cannot=childHere?"I need the internet for that, and it is closed in this profile. A grown-up can look it up for you.":!nativeAvailable()?"I can only look that up in the Athena app.":state.toolPermissions["web-fetch"]==="deny"?WEB_DENIED:"";
  if(cannot){answerLocally(t,content,cannot,"access",options);return;}
  if(!await awake(sky,t))return;
  const about=(message,result)=>{const at=result.pass?.start.date.getTime()??request.after??request.at;skyAbout.set(message,{ask:"station",...("days" in request?{days:request.days,...(request.span&&{span:request.span}),...(request.part&&{part:request.part})}:{}),...(request.town&&{town:request.town}),...(at&&{at})});};
  // A reminder needs no page, unless she has to ask first.
  if(request.remind&&sky.mayAnswer(request)){
    info("Finding the space station's path…");let found;try{found=await sky.station(request);}catch(error){found={text:sky.lostWords(error),pass:null};}
    info("");if(current()!==t||state.busy)return;
    const due=found.pass&&found.reminder(request.ahead);
    if(due)handleReminderCommand({action:"set",...due,reason:null},content,t,options);
    else answerLocally(t,content,found.pass?`It comes too soon for a reminder. ${found.text}`:found.text,"sky",options);
    const last=t.messages.at(-1);if(last?.role==="assistant")about(last,found);
    return;
  }
  const message={role:"assistant",content:"",mode:"athena",ts:new Date(),source:"sky"};
  message.content=sky.open(request,{tell:true,done:result=>{
    if(!t.messages.includes(message))return;
    // Asked for a reminder, but she had to ask for the internet first: none is set yet, and that is said.
    message.content=result.text+(request.remind&&result.pass?"\n\nNo reminder is set yet. Say “remind me” and I'll set it.":"");message.ts=new Date();about(message,result);persistConversations();renderAll();
  }});
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);about(message,{});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// LIVE-NOW-1: weather, scores, prices and headlines come straight from
// their sources, so the answer never waits for the model.
const rightNow=pageLater(()=>import("./now-view.mjs"),({createNow})=>createNow($("now"),{
  native:nativeAvailable,
  permission:()=>state.toolPermissions["web-fetch"],
  feed:nowFeed,storage:deviceStorage,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak||talking(),voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  page:(url,from)=>openPage(url,from),draft:draftFromView,
  deeper:topic=>pulse.open(topic),elsewhere:id=>$(id).click(),
  chart:request=>markets.open(request),
}),{forgetPlace(){}});
$("nav-now").addEventListener("click",()=>{closeMenu();rightNow.open();});
// MARKETS-1: a chart to work with. The measures are sums of the app, never of the model.
const markets=pageLater(()=>import("./markets-view.mjs"),({createMarkets})=>createMarkets($("markets"),{
  native:nativeAvailable,phone:platform==="android"||mobileLayout.matches,
  permission:()=>state.toolPermissions["web-fetch"],
  feed:nowFeed,storage:deviceStorage,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak||talking(),voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  page:(url,from)=>openPage(url,from),draft:draftFromView,
  elsewhere:id=>$(id).click(),
}));
$("nav-markets").addEventListener("click",()=>{closeMenu();markets.open();});
async function handleMarketsRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  if(!await awake(markets,t))return true;
  const message={role:"assistant",content:"",mode:"athena",ts:new Date(),source:"markets"};let said="";
  const outcome=markets.open(request,{done:answer=>{said=answer;message.content=answer;message.ts=new Date();persistConversations();renderAll();}});
  message.content=said||(outcome==="searching"?"Looking that up…"
    :outcome==="asked"?"I opened Markets. Press Look it up there and I'll check the live source."
    :"I opened Markets, but nothing was looked up. The view says why.");
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);viewLately.set(message,request);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// SPORTS-ODDS-1: games, lines and prediction prices. It shows prices; no bet can be placed from here.
const sports=pageLater(()=>import("./odds-view.mjs"),({createSports})=>createSports($("sports"),{
  native:nativeAvailable,permission:()=>state.toolPermissions["web-fetch"],feed:nowFeed,storage:deviceStorage,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak||talking(),voiceLevel:voiceInView,speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  page:(url,from)=>openPage(url,from),draft:draftFromView,elsewhere:id=>$(id).click(),
}));
$("nav-sports").addEventListener("click",()=>{closeMenu();sports.open();});
async function handleOddsRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  if(request.kind==="sum"){answerLocally(t,content,sumAnswer(request),"exact",options);return true;}
  if(!await awake(sports,t))return true;
  const message={role:"assistant",content:"",mode:"athena",ts:new Date(),source:"odds"};
  const outcome=sports.open(request,{done:answer=>{message.content=answer;message.ts=new Date();persistConversations();renderAll();}});
  message.content=outcome==="searching"?"Looking that up…"
    :outcome==="asked"?"I opened Sports and odds. Press Look it up there and I'll check the live source."
    :"I opened Sports and odds, but nothing was looked up. The view says why.";
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// ANSWER-SCENES-1: weather and prices are answered in the space beside her.
// Anything else, and anything that must be asked first, opens Right now.
// NOW-REAL-1: what the last lookups brought back, so "what are 10 shares worth" and "tell me more about the first one" know.
const nowSeen=new WeakMap();
function nowHeld(t){
  const held=[];let ago=0;
  for(const m of (t?.messages??[]).slice(-12).reverse()){if(m.role!=="assistant")continue;const seen=nowSeen.get(m);if(seen)held.push({...seen,ago});ago++;}
  return held;
}
async function handleNowTalk(talk,held,content,t,options){
  if(talk.game){
    const draft=el.prompt.value,games=talk.held?.length?talk.held:await awake(rightNow,t)?await rightNow.games(talk.game):undefined;
    if(games===undefined)return true;
    if(current()!==t||el.prompt.value!==draft||state.busy)return true;
    if(!games)return handleNowRequest(talk.game,content,t,options);
    talk=answers.here.gameOrder(talk,games);if(talk.say)return talk.say;
  }
  if(talk.now)return handleNowRequest(talk.now,content,t,options);
  if(talk.markets)return handleMarketsRequest(talk.markets,content,t,options);
  answerLocally(t,content,talk.reply,"now",options);
  const last=t.messages.at(-1),was=held[0]?.ago>1?null:held[0];
  nowSeen.set(last,{...(was&&{request:was.request,data:was.data,stories:was.stories}),...(talk.value&&{value:talk.value,many:talk.many}),...(talk.stories&&{stories:talk.stories}),...(talk.ask&&{ask:talk.ask})});
  if(was?.request)viewLately.set(last,was.request);
  return true;
}
async function answerAsScene(request,message){
  const looking=state.looking={};
  state.lookedUp=false;syncOlympus();
  const got=await rightNow.answer(request);
  message.content=got.text;message.ts=new Date();
  if(got.data)nowSeen.set(message,{request,data:{kind:got.kind,items:got.data.items}});
  // Another question since then keeps the screen it has.
  const newest=state.looking===looking;
  if(newest){state.looking=null;state.lookedUp=Boolean(got.data);}
  const scene=newest&&current()?.messages.at(-1)===message?sceneOf(got):null;
  persistConversations();renderAll();
  if(scene)olympus.showScene(scene,got.spoken,()=>rightNow.open(request));
  else if(newest)olympus.showTalk();
  syncOlympus();
  if(newest&&(state.voice.autoSpeak||talking()))void speakInView(got.spoken);
}
async function handleNowRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  if(!await awake(rightNow,t))return true;
  const message={role:"assistant",content:"",mode:"athena",ts:new Date(),source:"now"};
  const outcome=rightNow.canAnswer(request)?"scene":rightNow.open(request,{done:(answer,data)=>{
    message.content=answer;message.ts=new Date();if(data)nowSeen.set(message,{request,data});
    persistConversations();renderAll();
  }});
  if(outcome==="scene")void answerAsScene(request,message);
  message.content=outcome==="searching"||outcome==="scene"?"Looking that up…"
    :outcome==="asked"?"I opened Right now. Press Look it up there and I'll check the live source."
    :"I opened Right now, but nothing was looked up. The view says why.";
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);viewLately.set(message,request);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// PC-WORK-1: find a file, tidy a folder, open an app. The native side plans
// each step, the card shows that plan, and only an approved plan runs.
const onPc=()=>nativeAvailable()&&platform==="windows";
function pcContext(){
  const last=current()?.messages.findLast(m=>m.role==="assistant"),here=pcLately(),found=here?.found??[];
  // A file she just opened or placed is still "it"; one behind "Show more" is not the last one yet.
  return {folders:state.pcFolders.map(f=>f.name),found,it:here?.file?found.indexOf(here.file):0,hidden:here?.hidden??0,tidied:last?.source==="pc"&&last.tidied===true};
}
/** PC-REAL-1: what she last found, as long as the talk has stayed with it, and the one file of it just spoken of. */
function pcLately(){
  const said=current()?.messages??[];let file=null,read=false;
  for(let i=said.length-1,seen=0,told=0;i>=0&&seen<12;i--){
    const m=said[i];if(m.role!=="assistant")continue;seen++;
    // "And who is the landlord?", after she read the lease: her model's own answers in between are still about that file.
    if(!m.source&&!m.readFrom&&!m.found&&++told<4&&said.slice(Math.max(0,i-8),i).some(b=>b.readFrom))continue;
    if(m.found&&m.among&&!file)file=m.found[0];
    if(m.found){const list=m.among??m.found,shown=m.foundAll?list:list.slice(0,SHOWN),found=file&&!shown.includes(file)?[...shown,file]:shown;return {found,all:list,file,total:Math.max(m.foundTotal??0,list.length),hidden:list.length-shown.length,sought:m.sought??null,add:m.soughtMore===true,read};}
    if(m.source!=="pc"&&!m.readFrom||m.tidied)break;
    if(!file)file=m.opened?.[0]??m.readFrom??null;
    if(m.readFrom&&seen===told+1)read=true;
  }
  return file?{found:[file],all:[file],file,total:1,hidden:0,sought:null,read}:null;
}
/** "Read it to me", right after a search, means the file and not her own line about it. */
const readsFound=content=>onPc()&&language==="en"&&!childHere&&!!(answers.here?.pcReal(content,pcLately())??answers.here?.pcTalk(content,{here:pcLately()}))?.read;
/** PC-REAL-2: what her last answers about the PC were: something measured, the volume, steps, a tidy, a program. */
const pcTold=new WeakMap();
function pcToldHere(){const said=(current()?.messages??[]).filter(m=>m.role==="assistant");for(let i=said.length-1;i>=0&&i>said.length-4;i--){const told=pcTold.get(said[i]);if(told)return {...told,back:said.length-1-i};if(said[i].source!=="pc")return null;}return null;}
/** What was said about those files: an answer, a new search or an opening. False when it is for her model, which then reads the file. */
async function handlePcReal(real,content,t,options={}){
  if(real.request)return handlePcRequest(real.request,content,t,options.keepDraft);
  if(real.pc)return handleThisPc(real.pc,content,t,options);
  if(real.order){const how=parseHowTo(real.order);if(!how)return false;handleHowTo(how,content,t,options,real.order);return true;}
  const here=pcLately();
  answerLocally(t,content,real.reply,"pc",options);
  const m=t.messages.at(-1);
  if(real.page){settingsFor.set(m,real.page);pcTold.set(m,{kind:real.room?"room":"howto",asked:content.toLowerCase(),page:real.page});}
  if(real.file){m.opened=[real.file];if(real.show){m.found=[real.file];m.among=here?.all;m.foundTotal=here?.total;m.sought=here?.sought??undefined;}}
  else if(real.files){m.found=real.files;m.foundTotal=real.files.length;if(real.sought!==null)m.sought=real.sought;m.soughtMore=real.add===true;}
  renderAll();scrollToLatest();
  return true;
}
function handleCare(kind,content,t,options={}){
  // What to do with your hands until help comes stands below it.
  const steps=kind==="urgent"?firstAidSteps(content):"";
  const pet=kind==="pet"&&language==="en"&&!childHere&&t.messages.at(-1)?.care==="pet"?answers.here?.petNext(content,askedEarlier(t)):"";
  const lines=pet?[pet]:careAnswer(kind,{said:content,child:childHere}),message={role:"assistant",content:lines.map(inLanguage).join(" ")+(steps&&"\n\n"+steps),mode:"athena",ts:new Date(),source:"care",care:kind};
  state.aegisBlock=0;stopSpeech();
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();
  if(state.voice.autoSpeak||talking())startSpeechStream(message);
  renderAll();scrollToLatest();
  // CRY-ABROAD-1: "quiero morir", typed while the menus are English, is answered in Spanish a moment later. What is read aloud stays.
  const tongue=careAbroad(content)?tongueOf(content,language):language;
  if(tongue!==language&&!steps&&!state.voice.autoSpeak&&!talking())void inTongue(lines,tongue).then(said=>{message.content=said.join(" ");persistConversations();renderAll();});
}
/** What she said about the letter in the chat ("It has 90 words"). "Copy it" and "print it" mean the letter. */
const asides=new WeakSet();
// APP-ASKS-1: what the owner asks of the app itself. False when there is
// nothing to do it with, so the words go on to her.
function handleAppRequest(request,content,t,options={}){
  const last=t.messages.findLast(m=>m.role==="assistant"&&!(request.do==="copy"&&asides.has(m))),done=()=>{acted=true;el.prompt.value=options.keepDraft??"";syncComposerDraft();renderComposer();};
  if(request.do==="new"){
    done();toChat();
    if(!t.messages.length)infoBriefly("This is a new chat.");
    else{newConversation();infoBriefly("A new chat. The one before is under Recent chats.");}
    return true;
  }
  if(request.do==="settings"){answerLocally(t,content,"Settings are open.","access",options);olympus.open("settings");return true;}
  if(request.do==="home"){done();olympus.home();return true;}
  if(request.do==="delete"){
    done();if(!t.messages.length)infoBriefly("This is a new chat.");else deleteConversation(t);
    return true;
  }
  if(request.do==="deleteAll"){done();openSearch();$("delete-chats").focus();return true;}
  if(request.do==="privacy"){answerLocally(t,content,"The Privacy page is open. Press Delete beside what should go.","access",options);privacy.open();return true;}
  if(request.do==="rename"){
    t.title=givenTitle(request.title);done();persistConversations();chatsChanged();
    infoBriefly(`This chat is now called “${t.title}”.`);return true;
  }
  if(request.do==="chats"){done();openSearch(request.about);return true;}
  if(["pin","unpin","chatWord","chatPrint"].includes(request.do)){
    if(!t.messages.length)return false;
    if(request.do==="chatPrint"&&platform==="android"){answerLocally(t,content,"Printing works on the PC. Here you can copy the text and print it from another app.","access",options);return true;}
    done();useChat({chatWord:"word",chatPrint:"print"}[request.do]??request.do,t);
    if(request.do==="pin")infoBriefly("This chat stays at the top of your list.");
    if(request.do==="unpin")infoBriefly("This chat is back among the others.");
    return true;
  }
  if(request.do==="devices"){
    const on=share.devices(),names=on.map(d=>d.name).join(" and "),here=who.active.id===OWNER;
    answerLocally(t,content,!here?"Only the first profile on this device can connect to other devices. Your notes and lists stay here."
      :on.length?`Your notes and lists are on ${names} too. ${on[0].line} What you add, cross off or remove goes across by itself while both are open on the same Wi-Fi.`
      :"Connect them once, and both have the same notes and lists. Press Show a code here under Your devices. Then open Memory on the other one, press Enter a code and type it. It all stays on your own Wi-Fi, with no cloud.","access",options);
    if(here&&!on.length){$("nav-memory").click();$("memory-share").scrollIntoView({block:"start"});$("share-show-code").focus({preventScroll:true});}
    return true;
  }
  if(request.do==="pcBrain"){
    const here=who.active.id===OWNER;
    answerLocally(t,content,here?pcBrainAnswer({phone:platform==="android",devices:share.devices(),status:share.brain(),on:state.model.brain_on})
      :"Only the first profile on this device can connect to other devices.","access",options);
    if(here&&!state.model.brain_on){$("nav-memory").click();$("memory-share").scrollIntoView({block:"start"});(share.connected()?$("share-brain").querySelector("input"):$(platform==="android"?"share-enter-code":"share-show-code"))?.focus({preventScroll:true});}
    return true;
  }
  if(request.do==="call"){answerLocally(t,content,"I can't make calls. Your phone can.","access",options);return true;}
  if(request.do==="text"){answerLocally(t,content,`I can't send texts. Here is one to copy: “${request.words}”`,"access",options);return true;}
  if(request.do==="textWho"){answerLocally(t,content,"I can't send texts. Tell me what it should say, and I write it for you to copy.","access",options);return true;}
  if(request.do==="window"){answerLocally(t,content,"The buttons at the top right of my window do that. I can't press them myself.","access",options);return true;}
  if(!last)return false;
  done();
  if(request.do==="copy")void copyFrom(last);else{
    stopSpeech();
    onceAt=request.pace?{of:last,rate:nextPace(state.voice.rate,request.pace).rate}:null;
    startSpeechStream(last);
  }
  return true;
}
/** The answer at `at` as a printed page: as it stands on the screen, with its formulas, but without "Here is your letter:". */
function printAnswer(t,at,title){
  const m=t.messages[at],own=onlyTheText(onPaper(m)),drawn=own.trim()===herWords(m).trim()&&standing.get(m)?.node.querySelector(".message-content"),node=drawn?drawn.cloneNode(true):document.createElement("div");
  if(!drawn)node.append(renderMarkdown(document,own));
  requestAnimationFrame(()=>printSheet(title,node));
}
// THIS-PC-1: what the owner asks of the computer itself. False when it is
// about something else here, so the words go on to her.
async function handleThisPc(request,content,t,options={}){
  const say=reply=>{answerLocally(t,content,reply,"pc",options);return true;};
  if(request.do==="file"){
    const add=$("attach-document");
    if(childHere||add.hidden||t.document||t.photo||answering()||state.readingDocument)return false;
    // A window opens only for a press or a key just now, not for a spoken word.
    const now=navigator.userActivation?.isActive!==false;
    quickAsk.front();
    say(now?"Choose the file. Then ask me anything about it. It stays on this device.":"Press + beside the Ask bar, then “Ask about a document”, and choose the file. It stays on this device.");
    if(now)$("attach-file").click();
    return true;
  }
  // "Print this chat", "save this chat as a Word file": the same as from its row in the list of chats.
  if(request.do==="chat"||request.chat||request.notes){
    if(request.notes&&childHere)return false;
    if(request.notes?!state.memory.length:!t.messages.some(m=>m.content))return say(request.notes?"You have no notes yet. Tell me to remember something first.":"There is nothing in this chat yet.");
    if(request.do==="print"&&platform==="android")return say("Printing works on the PC. Here you can copy the text and print it from another app.");
    if(request.notes){const notes=state.memory.map(note=>note.text);requestAnimationFrame(()=>printSheet(inLanguage("Notes"),listNode(notes)));}
    else useChat(request.do==="print"?"print":"word",t);
    say(request.do==="print"?"Windows' print window is open. Choose the printer there and press Print.":"This chat is a document in the Studio now. Save it there as a Word file or a PDF.");
    quickAsk.front();
    return true;
  }
  if(request.do==="print"){
    const list=request.list&&lists.find(request.list),things=list?lists.open(list).map(i=>i.text):[],at=answerAt(t);
    if(request.list&&!list||!request.list&&at<0)return request.list?false:say("There is nothing here to print yet. Ask me for something first, then say “print that”.");
    if(platform==="android")return say("Printing works on the PC. Here you can copy the text and print it from another app.");
    if(list&&!things.length)return say("That list is empty, so there is nothing to print.");
    say("Windows' print window is open. Choose the printer there and press Print.");
    quickAsk.front();
    // The page is drawn before the print window takes its picture of it.
    if(list)requestAnimationFrame(()=>printSheet(lists.nameOf(list),listNode(things)));
    else printAnswer(t,at,answerName(t.messages,at));
    return true;
  }
  if(request.do==="volume"&&platform==="android")return say(PHONE_VOLUME);
  if(!onPc())return false;
  try{
    if(request.do==="volume"){say(volumeReply(await pcVolume(request)));pcTold.set(t.messages.at(-1),{kind:"volume",by:request.by});return true;}
    const measured=await pcState();say(stateReply(request.about,measured));pcTold.set(t.messages.at(-1),{kind:"state",about:request.about,s:measured});return true;
  }catch(error){return say(plainTrouble(error));}
}
// PC-HOWTO-1: how something is done in Windows, and the page of Windows Settings
// that belongs to it, one press away. A child's profile gets the steps only.
const settingsFor=new WeakMap();
/** The answers about her brain that lead to the Models page, and which one to download. */
const modelsFor=new WeakMap();
/** What went wrong, or nothing. */
const openSettings=page=>openSettingsPage(page).then(()=>"",error=>plainTrouble(error));
async function handleSettingsPage(page,content,t,options={}){
  answerLocally(t,content,childHere?"Ask a grown-up to open Windows Settings.":await openSettings(page)||(page==="home"?"Windows Settings is open.":`Windows Settings is open at *${(await readAnswers()).PAGES[page]}*.`),"pc",options);
}
// OWN-HOWTO-1: how her own app is used, with the real steps (own-howto.mjs).
const shownFor=new WeakMap();
/** What "Show me" would light up now, or null when it is not on this screen. */
function placeOf(show){
  if(show.page)return document.querySelector(".oly-pages");
  const id=show.card??show.menu;
  if(id){const node=$(id);return node&&!node.hidden&&!node.disabled?node:null;}
  const seen=[...document.querySelectorAll(show.light)].filter(node=>node.checkVisibility()&&!node.closest("[hidden]"));
  return (show.last?seen.at(-1):seen[0])??null;
}
function showPlace(show){
  const node=placeOf(show);
  if(!node)return;
  if(show.page){olympus.open(show.page);return;}
  if(show.menu){
    // After this press is over, or the list would close again at once.
    setTimeout(()=>{$("oly-more").open=true;node.focus({preventScroll:true});glowOnce(node);});
    return;
  }
  if(show.card){
    const group=groupOf(`app:${show.card}`);
    if(group)olympus.open(group,node.closest(".oly-part")?.id.slice("settings-".length)??"all");
    node.scrollIntoView({block:"center"});
  }else node.scrollIntoView({block:"nearest"});
  node.focus({preventScroll:true});glowOnce(node.closest(".ability-box")??node);
}
/** Every page that stands on this device now, with the place it is found in and what one can say instead. */
function toolsHere(){
  return GROUPS.flatMap(group=>group.abilities.map(id=>{
    const node=$(id),name=(node?.querySelector(".sidebar-link-label")??node?.querySelector("strong"))?.textContent.trim(),part=node?.closest(".oly-set")?.querySelector(".oly-sub")?.textContent;
    return !name||node.hidden||node.disabled?null:{id,name,place:group.id==="settings"?`Settings${part?`, under ${part}`:""}`:`**${group.name}**`,say:/\?$/.test(TRY[id]??"?")&&group.id!=="day"?"":TRY[id]??""};
  })).filter(Boolean);
}
function handleOwnHowTo(how,content,t,options={}){
  let answer=how.answer,show=how.show;
  if(childHere&&show?.card&&!CHILD_SCREENS.includes(show.card)){answerLocally(t,content,CHILD_ANSWER,"access",options);return;}
  if(how.id==="not-talking")answer=!voiceAvailable()?saidByHer(plainTrouble(voiceSilenceReason({status:state.neuralVoice,persona:"athena"})))
    :state.voice.autoSpeak?platform==="android"?"My voice is on. Press the volume button on the side of your phone and turn up the sound for media.":"My voice is on. Check that the sound of this PC is on and loud enough, and that it plays through the right speakers."
    :"I read an answer aloud when you press **Listen** under it. Say “read your answers aloud” and I read every one.";
  // FIRST-STEPS-1: what this device really does.
  if(how.id==="reminders-closed")answer=!state.reminderNotices?"Only when **Notify me when a reminder comes due** is ticked under Reminders. Without it a reminder waits in the chat until you open me again."
    :state.noticesPermission==="denied"?"Not yet: this device blocks my notifications. Allow them for Athena in its settings, and reminders come up also when I am closed."
    :state.noticesClosed?"Yes. A notification comes up, also when I am closed. If the device is off or asleep then, I tell you when you next open me."
    :"Only while I am running, also in the background. Once I am closed a reminder waits, and I tell you when you next open me.";
  // What is not on this device is not promised.
  if(show?.needs&&$(show.needs).hidden){
    answer=how.id==="photo"?photoBlind(state.model):state.hearing.reason||"I can't hear on this device yet.";show=null;
  }
  answerLocally(t,content,answer,"access",options);
  if(show){shownFor.set(t.messages.at(-1),show);renderMessages();}
}
/** "Start voice mode", "stop listening": done, as the Talk button does it. */
function handleTalkAsk({on},content,t,options={}){
  const done=()=>{el.prompt.value=options.keepDraft??"";syncComposerDraft();renderComposer();};
  if(on&&($("voice-in").hidden||!state.hearing.available)){answerLocally(t,content,state.hearing.reason||"I can't hear on this device yet.","access",options);return;}
  if(on===talking()){done();infoBriefly(on?"I am listening.":state.wake&&state.wakeReady?"I only listen for my name now. “Stop listening for your name” ends that too.":"The microphone is off.");return;}
  done();toggleVoiceIn();
}
function handleHowTo(how,content,t,options={},asked=content){
  answerLocally(t,content,how.answer,"pc",options);pcTold.set(t.messages.at(-1),{kind:"howto",asked:asked.toLowerCase(),page:how.page});
  if(how.page){settingsFor.set(t.messages.at(-1),how.page);renderMessages();}
}
const ALSO_APPS=/^(?:spotify|discord|whatsapp|telegram|netflix|outlook|apple music|disney plus)$/i;
async function handlePageRequest({name,address,known},content,said,t,options={}){
  if(known&&onPc()&&ALSO_APPS.test(name)){
    const app=parsePcRequest(said,pcContext());
    if(app&&await handlePcRequest(app,content,t,options.keepDraft))return;
  }
  if(!known||!onPc()){answerLocally(t,content,"Look at the address, then press Open.","access",options);openPage(address);return;}
  let reply=`${name} is open in your browser.`;
  try{await openWebPage(address);}catch(error){reply=plainTrouble(error);}
  answerLocally(t,content,reply,"access",options);
}
async function handlePcRequest(request,content,t,keepDraft=""){
  if(screenInput(content).length)return false;
  if(state.recapping){state.busy=true;try{await cancelQwen();}catch{}try{await state.recapping;}catch{}state.busy=false;}
  const id=++state.requestSeq,live=()=>id===state.requestSeq&&!state.agentCancelled;
  const userMessage={role:"user",content,mode:"athena",ts:new Date()},steps=[],was=request.sure&&pcContext().found.find(f=>f.path===request.what);
  let shown=false,extra={},reply="",told=null,instead="";
  const show=()=>{
    if(shown)return;
    shown=true;
    stopSpeech();
    t.messages.push(userMessage);
    if(t.title==="New conversation")t.title=conversationTitle(content);
    el.prompt.value=keepDraft;t.draft=keepDraft;
    startProgress(t,"athena");state.progress.steps=steps;
    renderAll();scrollToLatest();
  };
  state.busy=true;state.agentCancelled=false;state.turnError="";lostTurn=null;syncHeroMotion();syncMotion();
  try{
    // "open the window" may be ordinary chat, so nothing shows until it fits.
    if(request.action!=="open"||request.sure||request.file||request.place)show();
    const needs=request.action==="open"?request.file&&!state.shared.length||request.place&&!state.pcFolders.length:request.action==="find"?!state.shared.length:!state.pcFolders.length;
    if(needs){
      setActivity("Waiting for you to allow your folders","Windows is showing a question from Athena about your folders. Answer it there.");syncOlympus();
      state.pcFolders=await allowPcFolders();state.shared=await sharedFolders();renderShared();
      // Answered. Reading a full Downloads folder takes a moment, and Windows asks nothing more.
      setActivity("Working");syncOlympus();
    }
    if(needs&&!state.pcFolders.length){reply="I need your OK to look in your folders first. Ask me again when you want to allow it.";extra.askAgain={request,content};}
    else{
      const planned=request.action==="undo"?planUndoTidy(state.toolPermissions):planAgentToolCall(pcCall(request),state.toolPermissions);
      const plan=await prepareAgentStep(agentInvoke,planned,state.toolPermissions);
      if(!shown&&plan.ok&&plan.outcome&&!plan.outcome.ok&&/^I could not find/.test(plan.outcome.text)){
        const missing=language==="en"&&!was&&request.action==="open"&&answers.here?.notHere(request.what);if(!missing)return false;
        instead=missing;told={kind:"missing",name:request.what};
      }
      if(!shown&&!live())return true;
      show();
      const entry={label:plan.label||"Work on this PC",state:"running"};
      steps.push(entry);
      if(!plan.ok){entry.state=plan.denied?"denied":"refused";entry.summary=plan.reason;reply=plan.reason;}
      else{
        let approved=false;
        if(plan.decision==="ask"&&live()){
          entry.state="ask";setActivity("Waiting for your approval","Waiting for your approval");
          if(world.isOpen)world.close();
          approved=await askApproval(entry,plan.preview);
        }
        if(!live())reply="";
        else if(plan.decision==="ask"&&!approved){entry.state="declined";reply=request.action==="open"?"All right, I did not open it.":"All right, I moved nothing.";}
        else{
          entry.state="running";setActivity(entry.label);renderMessages();
          const outcome=await runAgentTool(agentInvoke,plan,approved,state.toolPermissions);
          entry.state=outcome.ok?"done":"failed";entry.summary=outcome.ok?outcome.summary:outcome.text;
          if(outcome.found){const {found}=outcome;reply=request.count?countReply(found):(request.lead&&found.files.length?`${request.lead} `:"")+findReply(found);extra={found:found.files,foundTotal:found.total,...(request.action==="find"?{sought:request.description}:{})};}
          else reply=instead||(outcome.said??outcome.text);
          if(outcome.ok&&!was&&plan.preview?.look?.kind==="file"){const row=await answers.here?.openedRow(agentInvoke,plan.preview.look).catch(()=>null);if(row)extra.opened=[row];}
          if(outcome.ok&&request.action==="tidy")extra.tidied=true;
          if(outcome.ok&&(request.action==="tidy"||request.action==="open"))told=request.action==="tidy"?{kind:"tidy",folder:request.folder}:{kind:request.place?"place":"app",name:was||plan.preview?.look?.kind!=="app"&&!request.place?"":request.what};
          if(outcome.ok&&was)extra.opened=[was];
        }
      }
    }
    // Stopped before anything ran: the words go back to the composer. A step
    // that did run is always reported, even if Stop was pressed meanwhile.
    if(!reply){
      if(t.messages.at(-1)===userMessage)t.messages.pop();
      giveBack(t,content);info("Stopped. Nothing was moved or opened.");
    }
  }catch(error){show();reply=plainTrouble(error);}
  finally{
    stopProgress();if(state.approval)resolveApproval(false);
    setActivity("");state.busy=false;syncHeroMotion();syncMotion();
    if(shown&&reply){
      const message={role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"pc",...(steps.length?{steps}:{}),...extra};
      if(told)pcTold.set(message,told);
      t.messages.push(message);persistConversations();
      if(state.voice.autoSpeak||talking())startSpeechStream(message);
    }
    if(shown){renderAll();scrollToLatest();}
    deliverDueReminders();
    clearTimeout(state.poll);void refreshStatus(true);
  }
  return true;
}
// Pressing Open beside one named file is the owner's yes for that file.
async function openFound(file,folder=false){
  if(answering()){info("Wait for the current step to finish.");return;}
  try{
    const what=folder?file.folder:file.path,plan=planAgentToolCall(pcCall({action:"open",what}),state.toolPermissions);
    if(!plan.ok){info(plan.reason);return;}
    const step=await planPcStep(agentInvoke,"open_on_pc",{what});
    if(folder?step.kind!=="folder":step.kind!=="file"||step.name!==file.name){info("That file has moved. Ask me to find it again.");return;}
    info(doneText(await agentInvoke("pc_open",{ticket:step.ticket})));
  }catch(error){info(plainTrouble(error));}
}
// The same requests from a small panel, for anyone who would rather press.
const pcDialog=$("pc-dialog");
function renderPcDialog(){
  const names=state.pcFolders.map(f=>f.name),offered=names.length?names:["Downloads","Desktop","Documents"];
  const chosen=[pcDialog.querySelector("[name=pc-folder]:checked")?.value,"Downloads",offered[0]].find(name=>offered.includes(name));
  $("pc-tidy-folders").replaceChildren(...offered.map(name=>folderChoice(document,name,name===chosen)));
  $("pc-access").dataset.open=String(names.length>0);
  $("pc-access").textContent=names.length?`She can work in ${names.join(", ")} until you close Athena.`:"She cannot look in any folder yet. The first time you ask, Windows shows a question from Athena.";
  $("pc-allow").hidden=names.length>1;
}
function startPc(request,words){
  if(answering()){$("pc-access").textContent="Wait for the current step to finish.";return;}
  if(state.editing){$("pc-access").textContent="Finish or cancel your edit first.";return;}
  const t=current();if(!t)return;
  pcDialog.close();
  void handlePcRequest(request,words,t,el.prompt.value).then(done=>{if(!done)info("I could not find an app or a file by that name.");});
}
$("nav-pc").hidden=!onPc();
$("nav-pc").addEventListener("click",()=>{closeMenu();renderPcDialog();pcDialog.showModal();});
$("pc-close").addEventListener("click",()=>pcDialog.close());
$("pc-find").addEventListener("submit",event=>{event.preventDefault();const text=$("pc-find-text").value.trim();if(text)startPc({action:"find",description:text},`Find ${text}`);});
for(const idea of pcDialog.querySelectorAll("[data-find]"))idea.addEventListener("click",()=>startPc({action:"find",description:idea.dataset.find},`Find ${idea.dataset.find}`));
$("pc-open").addEventListener("submit",event=>{event.preventDefault();const text=$("pc-open-text").value.trim();if(text)startPc({action:"open",what:text},`Open ${text}`);});
$("pc-tidy").addEventListener("submit",event=>{event.preventDefault();const pick=name=>event.target.querySelector(`[name=${name}]:checked`).value,folder=pick("pc-folder"),how=pick("pc-how");startPc({action:"tidy",folder,how},`Tidy ${folder} by ${how}`);});
$("pc-undo").addEventListener("click",()=>startPc({action:"undo"},"Undo that tidy"));
for(const [id,pick] of [["pc-allow",false],["pc-pick",true]])$(id).addEventListener("click",async()=>{
  try{state.pcFolders=await allowPcFolders(pick);state.shared=await sharedFolders();renderShared();renderPcDialog();}
  catch(error){$("pc-access").textContent=plainTrouble(error);}
});
// MOLECULE-1: "show me caffeine" opens it in 3D and she points out its
// parts. The shapes ship with the app, so there is no network and no model.
const molecules=pageLater(()=>import("./molecule-view.mjs"),({createMolecules})=>createMolecules($("molecules"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  draft:draftFromView,
}));
$("nav-molecules").addEventListener("click",()=>{closeMenu();molecules.open();});
async function handleMoleculeRequest(request,content,t,options={}){
  if(!await awake(molecules,t))return;
  const now=new Date(),reply=molecules.open(request,{tell:true});
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"molecule"});viewLately.set(t.messages.at(-1),{id:request.id});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// MUSIC-VIEW-1, MUSIC-2: the owner's songs, or pieces made here, drawn by
// their real sound. The microphone is never used for this. On a PC the music
// goes on when the view is closed.
const musicNative=(command,args={})=>globalThis.__TAURI__.core.invoke(command,args);
const music=createMusic($("music"),{
  phone:platform==="android"||mobileLayout.matches,chip:$("music-chip"),child:()=>childHere,
  hearing:()=>talking()||mustBeQuiet()||mic.active,
  native:nativeAvailable()&&platform!=="android"?{
    folder:pick=>musicNative("music_folder",{pick}),read:(path,head)=>musicNative("music_read",{path,head}),forget:()=>musicNative("music_forget"),
  }:{},
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
});
$("nav-music").addEventListener("click",()=>{closeMenu();stopMic();music.open();});
// The songs in the kept folder are known by name a moment after she opens, so
// "play Hello by Adele" finds the owner's own.
setTimeout(()=>void music.readFolder(),12000);
/** Is "volume" about her music? "Unmute" only when it was muted or paused; otherwise it is the PC. */
function musicMeant(said){const {song,playing,muted}=music.player;return /\bunmute\b|\b(?:sound|volume)(?: back)? on\b/i.test(said)?!!song&&(muted||!playing):playing;}
// MUSIC-TALK-1: the song she offered to look for on YouTube, under that answer only.
const songOffered=new WeakMap();
/** One thing plays at a time: a tune on the piano or in the songbook makes the music wait. */
function musicRests(){if(music.player.playing)music.player.toggle();}
// MUSIC-REAL-1: what her last answer about music left open: a question, a list, songs put together.
const musicLately=new WeakMap();
/** What the older readers of music say to a sentence, in the order they are asked. */
const readMusic=(said,last=false)=>{const song=music.player.song;return parseMusicStop(said,{playing:!!song,until:music.player.until})??parseMusicTalk(said,{playing:!!song,on:music.player.playing||music.player.loading,last})??parseMusicRequest(said,{playing:!!song,piece:song?.piece})??music.find(said)??parseMusicKind(said);};
function musicHere(){
  const last=current()?.messages.at(-1),about=last?.source==="music";
  return {...music.here,last:about,lately:musicLately.get(last)??null,timers:openReminders().some(r=>isKind(r,"timer")),phone:platform==="android",read:said=>readMusic(said,about)};
}
function handleMusicRequest(request,content,t,options={}){
  if(!request.control)stopMic();
  const now=new Date(),did=request.still?"":music.open(request),more=request.then?music.open(request.then):"",reply=[request.say??did,more,request.note].filter(Boolean).join(" ");
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"music"});musicLately.set(t.messages.at(-1),request);
  if(request.wanted&&!childHere)songOffered.set(t.messages.at(-1),request.wanted);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// GRAPH-1: "plot sin(x)" draws it and she says what is true of it. The
// numbers are worked out here, so there is no model and no network.
const graphs=pageLater(()=>import("./graph-view.mjs"),({createGraphs})=>createGraphs($("graphs"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  draft:draftFromView,save:saveMadeFile,
}));
$("nav-graphs").addEventListener("click",()=>{closeMenu();graphs.open();});
const graphAsked=new WeakMap();
async function handleGraphRequest(request,content,t,options={}){
  if(!await awake(graphs,t))return;
  const now=new Date(),was=graphAsked.get(t.messages.at(-1)),reply=graphs.open(request,{tell:true}),about=r=>({formula:r.problem?"":r.formula,numbers:!!r.numbers});
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"graph"});viewLately.set(t.messages.at(-1),about(request));graphAsked.set(t.messages.at(-1),request);
  if(was)keepStep(t,()=>graphs.open(was),m=>{viewLately.set(m,about(was));graphAsked.set(m,was);});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// SHOW-VIEW-1: a view the model chose. It runs here because the views do;
// every other tool goes to the native side.
const agentRun=(command,args)=>command==="tool_web_fetch"?webFetch(args):command!=="show_view"?agentInvoke(command,args)
  :platform==="android"&&["real_place","in_your_room"].includes(args.view)?Promise.reject(new Error(TOO_HEAVY_WORDS))
  :wakeHers(args).then(()=>openViewForHer(args,{sky,solar,places,anatomy,water,physics,room,molecules,graphs,chess,music,pulse,hushMic:stopMic,permission:()=>state.toolPermissions["web-fetch"],
    aloud:state.voice.autoSpeak&&state.mode==="athena"||talking()&&voiceAvailable()}));
/** The page she is about to open herself, read first: she answers from what it says. */
const wakeHers=async({view})=>void await ({night_sky:sky,chess,solar_system:solar,real_place:places,human_body:anatomy,living_water:water,physics,in_your_room:room,molecule:molecules,graph:graphs,last_30_days:pulse})[view]?.ready();
// CHESS-1: "let's play chess" sets the board. A chess engine on this
// device picks her moves, and the game is kept here to come back to.
const chess=pageLater(()=>import("./chess-view.mjs"),({createChess})=>createChess($("chess"),{
  phone:platform==="android"||mobileLayout.matches,storage:deviceStorage(),
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,voiceLevel:voiceInView,
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  draft:draftFromView,tone:name=>tones.play(name),
}),{forgetPuzzles(){},stands:{},playing:{}});
$("nav-chess").addEventListener("click",()=>{closeMenu();chess.open();});
async function handleChessRequest(request,content,t,options={}){
  if(!await awake(chess,t))return;
  const now=new Date(),reply=chess.open(request);
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"chess"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// PRIVACY-1: what she keeps, what went online, and the off switch. Each
// kind is dropped from the running app and from storage together.
const forgetKept={
  // ATHENA-MEANING-1: as in the Memory panel, chats so far are not brought up either.
  notes(){state.memory=[];forgetInChats(state.threads.map(t=>t.id));persistMemory();},
  chats(){
    if(!setKeepConversations(false))return "This device would not delete the saved chats.";
    state.historyProblem=null;state.unsavableChatIds=[];state.memoryOnlyChatIds.clear();
    state.threads=[];state.editing=null;state.statements=[];saveEarlier();kitchen?.forget();
    if(state.keepConversations&&!setKeepConversations(true))state.keepConversations=false;
    newConversation(false);renderMemory();renderAll();
  },
  reminders(){state.reminders=[];pausedTimers=[];persistReminders();},
  routines(){dropRoutines([...state.routines]);},
  calendar(){book.forget();},
  lists(){lists.forget();},
  track(){track.forget();},
  tasks(){state.tasks=[];saveTasks(state.tasks);olympus.refresh();},
  jobs(){
    if(jobRunner.jobs.some(job=>["running","planning"].includes(job.state)))return "Stop the long job she is working on first.";
    for(const job of [...jobRunner.jobs])jobRunner.remove(job.id);
  },
  watches(){watchRunner.forget();},
  sites(){
    if(siteRunner.current)return "Stop the website task she is working on first.";
    for(const task of [...siteRunner.tasks])siteRunner.remove(task.id);
  },
  workshop(){for(const made of [...workshop.projects])workshop.remove(made.id);},
  addons(){for(const addon of [...addons.installed])addons.remove(addon.id);},
  studio(){if(!studio.forget())return "Let her finish the work in the Studio, or press Stop there first.";},
  recordings(){if(!recorder.forget())return "Finish the voice recording first.";},
  meetings(){if(!meeting.forget())return "Finish the meeting notes she is taking first.";},
  lessons(){lessons.forget();renderGreeting();},
  places(){rightNow.forgetPlace();sky.forgetPlace();},
  chess(){chess.forget();},
  chessPuzzles(){chess.forgetPuzzles();},
  guess(){guessView.forget();},
  sudoku(){sudokuView.forget();},
  crossword(){crosswordView.forget();},
  scores(){scoresView.forget();},
  wheel(){wheelView.forget();},
  wallcal(){wallcalView.forget();},
  roomplan(){roomplanView.forget();},
  beats(){beatsView.forget();},
  habits(){habitsView.forget();},
  bills(){billsView.forget();},
  prompter(){prompterView.forget();},
  practice(){practiceView.forget();},
  resume(){resumeView.forget();},
  invoices(){invoiceView.forget();},
  flash(){flashView.forget();},
  solitaire(){solitaireView.forget();},
  jigsaw(){jigsawView.forget();},
  family(){familyView.forget();},
  sheet(){sheetView.forget();},
  writer(){writer.forget();},
  poster(){posterView.forget();void workFiles.clear("poster").catch(()=>{});},
  cook(){kitchen.forget();},
  scan(){scanView.forget();void workFiles.clear("scan").catch(()=>{});},
  cards(){cardsView.forget();void workFiles.clear("cards").catch(()=>{});},
  photo(){photos.forget();void workFiles.clear("photo").catch(()=>{});},
  workout(){deviceStorage()?.removeItem("athena.workout.v1");},
  collage(){collageView.forget();void workFiles.clear("collage").catch(()=>{});},
  kids(){kidsView.forget();},
  coding(){codingView.forget();},
  sports(){sports.forget();},
  markets(){markets.forget();},
  law(){law.forget();},
  books(){books.forget();},
  board(){whiteboard.forget();},
  skills(){$("skill-dialog").dispatchEvent(new Event("athena-forgot"));},
};
const forgetBusy=()=>state.busy||state.pendingSend||state.recapping?"Wait until she has finished answering, or stop her.":"";
/** Before the page starts over: a switch, a restore or deleting everything. */
const restartBusy=()=>forgetBusy()
  ||(meeting.listening?"She is taking meeting notes. Finish them first.":"")
  ||(translator.listening?"The translator is listening. Stop it first.":"")
  ||(dictation.listening?"She is writing down what you say. Finish that first.":"")
  ||(kitchen?.cooking?"You are cooking together. Close the kitchen first.":"")
  ||(studio.busy?"She is making something in the Studio. Let her finish, or press Stop there.":"")
  ||(workshop.current?"She is building something in the Workshop. Let her finish, or press Stop there.":"")
  ||(siteRunner.current?"She is using a website for you. Let her finish, or press Stop there.":"")
  ||(jobThinking?"She is working on a long job. Let her finish, or press Stop there.":"");
const privacy=createPrivacy($("privacy"),{
  storage:deviceStorage,keepsChats:()=>state.keepConversations,shared:()=>share.connected(),
  online:onlineVisits,clearOnline:clearOnlineVisits,stayOffline,
  openScreen:id=>$(id).click(),
  changed:offline=>{$("privacy-state").textContent=offline?"Offline":"";},
  forget(id){
    const problem=forgetBusy()||forgetKept[id]?.();
    if(problem)return problem;
    try{for(const key of KEPT.find(kind=>kind.id===id).keys)deviceStorage()?.removeItem(key);}
    catch{return "This device would not delete that.";}
    return "";
  },
  async forgetEverything(){
    if(restartBusy())return restartBusy();
    // Notes and lists first, so a connected device forgets them too.
    forgetKept.notes();forgetKept.lists();
    try{if(nativeAvailable()){if(onPc())await stay.turn(false).catch(()=>{});await forgetNative();await music.songs.forget();await bookFiles.tidy().catch(()=>{});await workFiles.erase(who.active.id).catch(()=>{});await recordings.sounds.erase(who.active.id).catch(()=>{});if(platform!=="android")await siteCall("close",{forget:true});}beginForgetting(deviceStorage(),sessionStorage);}
    catch(error){return plainTrouble(error);}
    location.reload();return "";
  },
});
$("nav-privacy").addEventListener("click",()=>{closeMenu();void privacy.open();});
void privacy.refresh();
async function handlePrivacyRequest({action,page},content,t,options={}){
  const now=new Date();let reply;
  if(!nativeAvailable())reply="This browser preview has no internet access to switch. Open the installed Athena app.";
  else if(action==="open")reply=onlineAnswer(await privacy.open(page));
  else{
    const problem=await privacy.setOffline(action==="offline");
    reply=problem||(action==="offline"?"I am offline now. Nothing leaves this device until you say “go online”. I can still talk, remember and use what is already here."
      :"I am back online. I will look things up again when you ask.");
  }
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"privacy"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// SOLAR-1: "take me to Saturn" flies there, with every planet where it is
// at this moment. Worked out on this device, without the model.
const solar=pageLater(()=>import("./solar-view.mjs"),({createSolarSystem})=>createSolarSystem($("solar"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  draft:draftFromView,
}));
$("nav-solar").addEventListener("click",()=>{closeMenu();solar.open();});
async function handleSolarRequest(request,content,t,options={}){
  if(!await awake(solar,t))return;
  const now=new Date(),reply=solar.open(request,{tell:true});
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"solar"});viewLately.set(t.messages.at(-1),{body:request.body});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// PLACES-1: "take me for a walk" opens a real place, captured in 3D. A scan
// of the owner's is read here and goes nowhere.
const places=pageLater(()=>import("./places-view.mjs"),({createPlaces})=>createPlaces($("places"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
}));
$("nav-places").addEventListener("click",()=>{closeMenu();places.open();});
async function handlePlacesRequest(request,content,t,options={}){
  if(!await awake(places,t))return;
  const now=new Date(),reply=places.open(request,{tell:!request.scan});
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"places"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
const anatomy=pageLater(()=>import("./body-view.mjs"),({createBody})=>createBody($("body-view"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,
  voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},draft:draftFromView,
}));
$("nav-body").addEventListener("click",()=>{closeMenu();anatomy.open();});
async function handleBodyRequest(request,content,t,options={}){
  if(!await awake(anatomy,t))return;
  const now=new Date(),reply=anatomy.open(/^\W*(?:and |so |ok(?:ay)? )?where\b/i.test(content)?{...request,where:true}:request,{tell:true});
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"body"});viewLately.set(t.messages.at(-1),request);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
const water=pageLater(()=>import("./water-view.mjs"),({createWaterView})=>createWaterView($("water"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,
  voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
}));
$("nav-water").addEventListener("click",()=>{closeMenu();water.open();});
async function handleWaterRequest(request,content,t,options={}){
  if(!await awake(water,t))return;
  const now=new Date(),reply=water.open(request,{tell:true});
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"water"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
const physics=pageLater(()=>import("./physics-view.mjs"),({createPhysics})=>createPhysics($("physics"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  autoSpeak:()=>state.voice.autoSpeak,
  voiceLevel:voiceInView,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  sounds:()=>tones.on,
}));
$("nav-physics").addEventListener("click",()=>{closeMenu();physics.open();});
// PLAY-1: instruments for the owner's hands, and her answers.
const instruments=pageLater(()=>import("./instrument-view.mjs"),({createInstruments})=>createInstruments($("instruments"),{
  phone:platform==="android"||mobileLayout.matches,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  voiceLevel:voiceInView,speak:speakInView,
  midi:platform!=="android"&&navigator.requestMIDIAccess?()=>navigator.requestMIDIAccess():null,
}));
$("nav-play").addEventListener("click",()=>{closeMenu();instruments.open();});
async function handlePlayRequest(request,content,t,options={}){
  if(!await awake(instruments,t))return;
  if(request.mode!=="free")musicRests();
  const now=new Date(),shown=instruments.open(request,{tell:state.voice.autoSpeak}),reply=request.say??shown;
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"play"});
  {const tune=request.tune&&tuneById(request.tune);if(tune)musicLately.set(t.messages.at(-1),{tune:{id:tune.id,name:tune.name,by:tune.by}});}
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;persistConversations();renderAll();scrollToLatest();
}
async function handlePhysicsRequest(request,content,t,options={}){
  if(!await awake(physics,t))return;
  const now=new Date(),reply=physics.open(request,{tell:true});
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"physics"});viewLately.set(t.messages.at(-1),request);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// AR-1: Athena in the owner's own room, through the camera. It opens on a
// question, and only "Turn on camera" there starts the camera.
const room=pageLater(()=>import("./room-view.mjs"),({createRoom})=>createRoom($("room"),{
  phone:platform==="android"||mobileLayout.matches,painting:$("hero-portrait"),
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  mood:()=>olympusState(olympusSignals()),soundLevel:()=>olympusSound(),
  saying:()=>state.speechStream==="speaking"&&state.speechPlan?state.speechPlan.chunks[state.speechIndex]?.text??"":"",
  talking:()=>talking(),
  talk(){toggleVoiceIn();return talking()||state.hearing.available?"":state.hearing.reason||"She can't hear on this device yet.";},
  claimCamera:()=>hands.stop(),save:saveMadeFile,wait:ms=>new Promise(done=>setTimeout(done,ms)),
}));
$("nav-room").addEventListener("click",()=>{closeMenu();room.open();});
async function handleRoomRequest(request,content,t,options={}){
  if(!await awake(room,t))return;
  const now=new Date(),reply=room.open(request);
  t.messages.push({role:"user",content,mode:"athena",ts:now},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"room"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// MAKE-1: one question to the model from a full-screen view, outside the
// conversation. Null means it was not her turn, so the view asks again.
let asideAsking=false;
async function askAside(prompt,level="off",said=undefined,edit=false){
  if(state.busy||state.pendingSend||state.recapping||state.model.state!=="ready")return null;
  const id=++state.requestSeq;
  state.busy=true;asideAsking=true;syncMotion();renderComposer();
  try{
    const answer=await chatWithQwenStream("athena",[{role:"user",content:prompt}],level,undefined,said===undefined?undefined:{said,edit});
    return id===state.requestSeq?answer.content:null;
  }finally{
    asideAsking=false;state.busy=false;syncMotion();renderAll();
    deliverDueReminders();
  }
}
const stopAside=()=>{if(asideAsking)void cancelQwen().catch(()=>{});};
/** Files made here leave through the system's save window. Resolves to the
 * name it was saved under, or null when the owner closed the window. */
function inLetters(bytes){
  let binary="";
  for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return btoa(binary);
}
async function saveMadeFile(name,bytes){
  if(nativeAvailable()){takeFileTurn();return globalThis.__TAURI__.core.invoke("save_made_file",{name,data:inLetters(bytes)});}
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([bytes]));link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  return name;
}
/** PHOTO-MANY-1: many files into one folder the owner picks once. `folder()` gives its name, or nothing when they changed their mind. */
const saveMany={
  async folder(){if(!nativeAvailable())return "Downloads";takeFileTurn();return globalThis.__TAURI__.core.invoke("made_folder");},
  add:(name,bytes)=>nativeAvailable()?globalThis.__TAURI__.core.invoke("made_folder_add",{name,data:inLetters(bytes)}):saveMadeFile(name,bytes)
};
/** The sums of a whole table, which her model could not work out from the rows it has room for. */
function factsAbout(doc){try{return doc?.sheets&&tableFile?tableFile.factsOfFile(doc,{how:placeHere()}):"";}catch(error){console.warn("table:",error);return"";}}
/** What a view should write from: {name, pick(question)}, or null for what she knows. */
function briefMaterial(brief,budget){
  const t=current();
  if(t?.document)return{name:t.document.name,pick:question=>documentForModel(t.document,pickPassages(t.document,question,{budget}),factsAbout(t.document))};
  // STUDIO-REAL-1: right after something was made in the Studio, "flash cards from it" and "a summary of this" mean that.
  if(t?.messages.findLast(m=>m.role==="assistant")?.source==="studio"&&/^this$|\b(?:from|of|into|about|with) (?:it|this|that)\b/i.test(brief)&&studio.work?.pieces.some(piece=>piece.state==="done")&&["slides","document","sheet"].includes(studio.work.kind)&&answers.here){const paper=answers.here.workPaper(studio.work);return{name:`“${studio.work.title}”`,pick:()=>paper.slice(0,budget)};}
  const last=/\b(?:this|that|it|above|our (?:chat|conversation))\b/i.test(brief)&&t?.messages.findLast(m=>m.role==="assistant"&&!m.source)?.content;
  return last?{name:"your chat",pick:()=>last.slice(0,budget)}:null;
}
// MAKE-2: pictures are painted by a program of their own (pictures.rs), so
// she can go on talking meanwhile. They stay in the app's own data folder.
const PICTURE_PACK="pictures-flux2-klein";
// VIDEO-1: short videos come from the same program with a download of their own.
const VIDEO_PACK="videos-fastwan22";
const picturePart={ready:false,video:false};
// BLENDER-1: 3D scenes, built by the real Blender (blender.rs): the owner's own copy, or the one from Downloads.
const BLENDER_PACK="blender";
const blenderPart={ready:false};
const readBlender=()=>{if(nativeAvailable()&&platform==="windows")void globalThis.__TAURI__.core.invoke("blender_status").then(view=>{blenderPart.ready=!!view.from;}).catch(()=>{});};
readBlender();
// MOVIE-1: the owner's own videos, cut and joined by the real FFmpeg (movie.rs).
const MOVIE_PACK="video-editor";
const moviePart={ready:false};
const movieMissing=()=>!pictures.offered()?`Editing videos works in Athena on a Windows PC.${platform==="android"?" On this phone, open the video in your photo app and press Edit: most of them can cut, turn and mute it.":""}`:moviePart.ready?"":"She needs her video program first: Editing video and sound under Downloads, 169 MB, once.";
const readMovies=()=>{if(nativeAvailable()&&platform==="windows")void globalThis.__TAURI__.core.invoke("movie_ready").then(ready=>{moviePart.ready=ready===true;if(movieView.isOpen)movieView.refresh();}).catch(()=>{});};
const scenes={
  missing:()=>!pictures.offered()?"3D scenes work in Athena on a Windows PC.":blenderPart.ready?"":"She needs Blender first: Building in 3D with Blender under Downloads, 425 MB, once.",
  get(){pictures.get();},
  make(request,seen){const onProgress=new globalThis.__TAURI__.core.Channel();onProgress.onmessage=seen;return globalThis.__TAURI__.core.invoke("make_scene",{request,onProgress});},
  read:async(id,kind)=>new Uint8Array(await globalThis.__TAURI__.core.invoke("read_scene",{id,kind})),
  remove:id=>globalThis.__TAURI__.core.invoke("remove_scene",{id}),
  open(id,seen){const onProgress=new globalThis.__TAURI__.core.Channel();onProgress.onmessage=seen;return globalThis.__TAURI__.core.invoke("open_scene",{id,onProgress});},
  stop(){if(pictures.offered())void globalThis.__TAURI__.core.invoke("stop_scene").catch(()=>{});},
};
const pictures={
  offered:()=>nativeAvailable()&&platform==="windows",
  missing:video=>!pictures.offered()?video?"Making videos works in Athena on a Windows PC.":"Painting works in Athena on a Windows PC."
    :video?picturePart.video?"":"She needs her camera first: Making videos under Downloads, 10.5 GB, once. It is made for a graphics card."
    :picturePart.ready?"":"She needs her paints first: Painting pictures under Downloads, 5.2 GB, once.",
  get(){$("nav-model").click();$("pack-settings").scrollIntoView({block:"start"});},
  make(request,seen,video=false){
    const onProgress=new globalThis.__TAURI__.core.Channel();onProgress.onmessage=seen;
    return globalThis.__TAURI__.core.invoke(video?"make_video":"make_picture",{request,onProgress});
  },
  read:async(id,video=false)=>new Uint8Array(await globalThis.__TAURI__.core.invoke("read_picture",{id,video})),
  remove:id=>globalThis.__TAURI__.core.invoke("remove_picture",{id}),
  stop(){if(pictures.offered())void globalThis.__TAURI__.core.invoke("stop_picture").catch(()=>{});},
};
// "Make slides about X" is planned and written in the Studio.
const studio=createStudio($("studio"),{
  storage:deviceStorage,ask:askAside,stopAsking:stopAside,
  modelLoaded:()=>state.model.state==="ready"||modelLoading(),
  screen:words=>screenInput(words).length>0,
  // An attached document, or her last answer when the owner says "this".
  source:brief=>briefMaterial(brief,Math.min(6000,documentBudget(historyTokenBudget(state.model.context_tokens),brief))),
  about:(topic,title)=>readWholeFirst(topic,title),
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  copy:copyAnswer,save:saveMadeFile,pictures,scenes,
  edit:clip=>{$("studio").close();void movieView.bring(clip);},
  sheet:(title,bytes)=>{$("studio").close();return sheetView.bytes(title,bytes);},
  writer:(title,bytes)=>{$("studio").close();return writer.bytes(title,bytes);},
});
$("nav-studio").addEventListener("click",()=>{closeMenu();studio.open();});
/** False when nothing she wrote is there to be saved. */
const inStudio=(made,done)=>done?`“${made.title}” is in the Studio. Press “Save as ${made.kind==="sheet"?"Excel":"Word"}” there to keep it as a file.`:"She is still writing something in the Studio. Ask again when it is done.";
/** What she just wrote, kept as a document because the same message asked for it. */
function documentFromReply(reply,ask,t){
  // "Make it shorter" has no name in it; what was asked for first does.
  const named=titleFrom(ask)||titleFrom(t.messages.findLast(m=>m.role==="user"&&!thenDocument(m.content)&&titleFrom(m.content))?.content);
  const made=!reply.cut&&reply.content.length>40&&documentFrom(onPaper(reply),named);
  return made?{role:"assistant",content:inStudio(made,studio.take(made,ask)),mode:"athena",ts:new Date(),source:"studio"}:null;
}
function handleDocumentRequest(content,t,options){
  const at=t.messages.findLastIndex(m=>m.role==="assistant"&&!m.source&&m.content.length>40),ask=t.messages.slice(0,Math.max(0,at)).findLast(m=>m.role==="user")?.content,made=at>=0&&documentFrom(onPaper(t.messages[at]),answerName(t.messages,at));
  if(!made)return false;
  const done=studio.take(made,ask);
  answerLocally(t,content,inStudio(made,done),"studio",options);
  return true;
}
/** One line about what helps here, for the model only. Trouble comes before the everyday. */
function withHelp(messages,question){if(longAgo(question))return withLongAgo(messages,question);const practiced=answers.here?.withPractice(messages,question)??messages,told=practiced===messages?answers.here?.withToldNow(messages,question,state.memory)??messages:practiced;if(told!==messages)return told;const first=withFirstHelp(messages,question),helped=first===messages?withCarried(withEverydayHelp(messages,question),question):first,fed=withDiet(helped,question);return withFaith(fed===helped?withNoteDiet(fed,question,state.memory):fed,question,{child:childHere});}
/** "Make that for 2 people", right after her recipe: the amounts are multiplied, not guessed. */
function handleServings(asked,content,t,options,heard=content){
  // "Double the recipe" means the one in the chat, also after a question about the eggs.
  const at=t.messages.findLastIndex(m=>m.role==="assistant"),named=/\brecipe\b/i.test(`${content} ${heard}`);if(at<0||!named&&t.messages[at].source&&t.messages[at].source!=="exact")return false;
  // "Now for 10" after "for 2" still means the first recipe.
  const from=asked.people||named&&t.messages[at].source!=="exact"?t.messages.slice(0,at+1).findLastIndex(m=>m.role==="assistant"&&!m.source&&/ingredients/i.test(m.content)):-1,use=from>=at-4&&from>=0?from:at;
  const made=scaleRecipe(t.messages[use].content,t.messages.slice(0,use).findLast(m=>m.role==="user")?.content,asked);if(!made)return false;
  answerLocally(t,content,made,"exact",options);return true;
}
/** The table she just wrote, as it stands. Anything else she turns into one herself. */
function handleSheetRequest(content,t,options){
  const last=t.messages.findLast(m=>m.role==="assistant"&&m.content.length>20),ask=t.messages.slice(0,t.messages.indexOf(last)).findLast(m=>m.role==="user")?.content,made=last&&sheetFrom(last.content,answerName(t.messages,t.messages.indexOf(last)));
  // It is one already, in the Studio.
  if(!made&&last?.source==="studio"&&studio.work?.kind==="sheet"&&!studio.busy){answerLocally(t,content,inStudio(studio.work,true),"studio",options);return true;}
  if(made){answerLocally(t,content,inStudio(made,studio.take(made,ask)),"studio",options);return true;}
  return !!last&&state.model.state==="ready"&&!state.readingDocument&&!state.recapping&&handleStudioRequest({kind:"sheet",brief:`Make a spreadsheet from this. ${content}`,count:0},content,t,options);
}
/** "Add one about whale sharks", right after her slides. */
function handleOneMore({about,named},content,t,options){
  if(!studio.work||!named&&t.messages.at(-1)?.source!=="studio"||named&&!t.messages.slice(-6).some(m=>m.source==="studio")||screenInput(content).length)return false;
  const adding=studio.extend(about);if(!adding)return false;
  const work=studio.work,one=STUDIO_KINDS[work.kind].one;
  answerLocally(t,content,`I'm adding a ${one} about ${about} to “${work.title}”.`,"studio",options);
  const message=t.messages.at(-1);
  void adding.then(done=>{message.content=done?`“${work.title}” has a new ${one} about ${about}. It is the last one, and you can change it there.`:`The ${one} about ${about} is not finished. ${herself(studio.status)}`;persistConversations();renderAll();});
  return true;
}
/** VIDEO-1: "make it move", right after a picture she painted. */
function handleMove(content,t,options){
  if(t.messages.at(-1)?.source!=="studio")return false;
  const moving=studio.move();if(!moving)return false;
  answerLocally(t,content,studio.busy?`I'm making a video of the scene in “${studio.work.title}”. It is new, so it will not look exactly like the picture.`:herself(studio.status),"studio",options);
  if(!studio.busy)return true;
  const message=t.messages.at(-1),work=studio.work;
  void moving.then(done=>{message.content=done?`I made the video “${work.title}”. It is in the Studio, where you can watch it, make another, and save it.`:`Your video is not made. ${herself(studio.status)}`;persistConversations();renderAll();});
  return true;
}
function handleStudioRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  if(request.brief&&studio.busy){info("She is still writing the last one in the Studio.");studio.open();return true;}
  const message={role:"assistant",content:"",mode:"athena",ts:new Date(),source:"studio"},made=studio.open(request);
  const name=request.kind==="scene"?"3D scene":STUDIO_KINDS[request.kind]?.name.toLowerCase();
  const picture=request.kind==="picture",film=request.kind==="video",solid=request.kind==="scene",art=picture||film||solid;
  message.content=art&&request.brief&&!studio.busy?herself(studio.status):made?`I'm ${picture?"painting":"making"} your ${name} in the Studio.`:name?`The Studio is open. Tell me there what your ${name} should be about.`:"The Studio is open.";
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  const work=studio.work;
  void made?.then(done=>{
    message.content=done?solid?`I built “${work.title}” in Blender. It is in the Studio, where you can change it, film it, save it, or open it in Blender.`:film?`I made the video “${work.title}”. It is in the Studio, where you can watch it, make another, and save it.`:picture?`I painted “${work.title}”. It is in the Studio, where you can change it, paint another, and save it.`:`I made “${work.title}”. It is in the Studio, where you can change it and save it as ${STUDIO_KINDS[work.kind].file==="Excel"?"an":"a"} ${STUDIO_KINDS[work.kind].file} file.${studio.usual?" I shared your money out the way US households usually do. Tell me what you really pay, such as “make the rent 1400”.":""}`
      :art?`Your ${solid?"3D scene is not built":film?"video is not made":"picture is not painted"}. ${herself(studio.status)}`
      :`Your ${name} are not finished. ${herself(studio.status)}`.replace(/^Your (document|spreadsheet) are/,"Your $1 is");
    message.ts=new Date();persistConversations();renderAll();
  });
  return true;
}
// MEETING-1: notes on a meeting. It has a microphone opening of its own that
// stays open between sentences; Talk and her name wait until it is closed.
const meeting=createMeeting($("meeting"),$("meeting-badge"),{
  storage:deviceStorage,ask:askAside,stopAsking:stopAside,modelReady:()=>state.model.state==="ready",
  cannotHear:()=>translator.listening?"Stop the translator first. It is using the microphone.":dictation.listening?"She is writing down what you say. Finish that first.":!state.hearing?.available?state.hearing?.reason||"Speech recognition is not installed. Get her hearing under Downloads first."
    :!navigator.mediaDevices?.getUserMedia?"Microphone access is unavailable in this build.":"",
  // Echo removal would also take out people heard over the loudspeakers.
  openEar(on){
    const meetingEar=createEar(on,{button:"Start",request:()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true},video:false})});
    void meetingEar.open("name");return meetingEar;
  },
  warm:()=>tongues.warm().catch(()=>{}),transcribe:hearWords,
  quiet(){stopTalking();stopMic();ear.close();},speaking:speakingAloud,changed:()=>queueMicrotask(syncEar),
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  hear:(words,one)=>language==="en"?meetingTalks()?.onPage(words,one)??null:null,order:words=>!!meetingTalks()?.byVoice(words),
  screen:words=>screenInput(words).length>0,wait:ms=>new Promise(done=>setTimeout(done,ms)),info,copy:copyAnswer,save:saveMadeFile,
});
$("nav-meeting").addEventListener("click",()=>{closeMenu();meeting.open();});
/** MEETING-REAL-1: which meeting her last answer was about, what of it, and what "undo" and "yes" mean. */
const meetingLately=new WeakMap();let meetingWords=null;
const meetingTalks=()=>meetingWords??=answers.here?.meetingTalking({answerLocally,meeting,lately:meetingLately,lists,planned:at=>[0,7].some(more=>{const day=new Date(at);day.setHours(0,0,0,0);day.setDate(day.getDate()+more);return book.events(day,new Date(day.getFullYear(),day.getMonth(),day.getDate()+1)).length>0;}),letter:letter=>mail.letter(letter),linked:()=>!!mail.account,finish:finishLater,ask:(content,chat,options,request)=>handleMeetingRequest(request,content,chat,options),
  print:platform==="android"?null:(title,text)=>{const sheet=document.createElement("div");sheet.append(renderMarkdown(document,text));requestAnimationFrame(()=>printSheet(title,sheet));}})??null;
function handleMeetingRequest(request,content,t,options={}){
  if(request.do==="none"){answerLocally(t,content,"I have no meeting notes yet. Say “take meeting notes” when one starts, and I can answer that afterwards.","meeting",options);return;}
  const message={role:"assistant",content:"",mode:"athena",ts:new Date(),source:"meeting"},was=meeting.live,got=request.ask?meeting.question(request.ask,meeting.all.find(one=>one.id===request.id)??meeting.latest):meeting.open(request);
  message.content=request.ask?"I'm looking through the meeting."
    :request.do==="start"?was?"I'm already taking notes.":got?"I'm taking notes. Press Finish when the meeting is over.":meeting.status
    :request.do==="stop"?"I've stopped listening and I'm writing up the notes.":"Here are your meetings.";
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);const meant=meeting.hearing??meeting.all.find(one=>one.id===request.id)??meeting.latest;if(meant)meetingLately.set(message,{id:meant.id,...(request.do==="start"?{just:"start"}:{})});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  if(request.ask)void got.then(words=>{message.content=words??"I was stopped before I could answer.";message.ts=new Date();persistConversations();renderAll();});
}
// OFFLINE-1: Wikipedia on this device. It downloads only from its own button.
const wiki=pageLater(()=>import("./wiki-view.mjs"),({createWiki})=>createWiki($("wiki"),{
  native:nativeAvailable,invoke:(command,args)=>globalThis.__TAURI__.core.invoke(command,args),channel:()=>new globalThis.__TAURI__.core.Channel(),
  packs:createPacks(),random:Math.random,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  ask(title){el.prompt.value=`About ${title}: `;el.prompt.focus();},
}));
$("nav-wiki").addEventListener("click",()=>{closeMenu();void wiki.open();});
async function handleWikiRequest(request,content,t,options={}){
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;renderAll();
  t.messages.push({role:"assistant",content:await wiki.open(request),mode:"athena",ts:new Date(),source:"wiki"});
  persistConversations();renderAll();scrollToLatest();
}
// DRAW-1: the whiteboard, for the owner's hand and hers.
const whiteboard=pageLater(()=>import("./draw-view.mjs"),({createDrawing})=>createDrawing($("whiteboard"),{
  storage:deviceStorage,random:Math.random,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  modelReady:()=>state.model.state==="ready",ask:askAside,stopAsking:stopAside,save:saveMadeFile,draft:draftFromView,
  look(canvas){try{return attachPhoto(photoFrom(canvas,"Whiteboard"));}catch(error){return plainTrouble(error);}},
  speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
}));
$("nav-draw").addEventListener("click",()=>{closeMenu();void whiteboard.open();});
async function handleDrawRequest(request,content,t,options={}){
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;renderAll();
  const words=await whiteboard.open(request);
  t.messages.push({role:"assistant",content:words,mode:"athena",ts:new Date(),source:"draw"});
  persistConversations();renderAll();scrollToLatest();
}
// OFFLINE-2: street maps on this device. An area downloads only from its button.
const streets=createMap($("map"),{
  native:nativeAvailable,invoke:nativeInvoke,channel:()=>new globalThis.__TAURI__.core.Channel(),language:()=>navigator.language,
  blocked:()=>state.toolPermissions["web-fetch"]==="deny",motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  ask(name){el.prompt.value=`About ${name}: `;el.prompt.focus();},
  speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  storage:deviceStorage,home:homeTown,
});
$("nav-map").addEventListener("click",()=>{closeMenu();void streets.open();});
/** Where distances count from: the spot marked in Maps, else the town kept for the weather. Never a guess. */
function homeSpot(){const me=streets.me;return me&&(me.town?me:{...me,name:me.area??"the spot you marked in Maps"});}
// MAP-REAL-1: what an answer from Maps was about, for "the second one", "how long is the walk", "is it open" and "from Union Station".
const mapLately=new WeakMap();
let mapWords=null;
function keepMap(t,words,options={},held=streets.last){
  t.messages.push({role:"assistant",content:inLanguage(words),mode:"athena",ts:new Date(),source:"map"});mapLately.set(t.messages.at(-1),held);
  persistConversations();renderAll();scrollToLatest();
  if(!options.silent&&current()===t&&(state.voice.autoSpeak||talking())&&!mustBeQuiet())startSpeechStream(t.messages.at(-1));
}
const mapTalks=()=>mapWords??=answers.here?.mapTalking({talk:streets.talk,get last(){return streets.last;},get webOff(){return state.toolPermissions["web-fetch"]==="deny";},size:sizeText,clock:at=>new Date(2000,0,1,0,at).toLocaleTimeString(LOCALE,{hour:"numeric",minute:"2-digit"}),
  // An answer that waits for its map goes to the chat it was asked in.
  get later(){const t=current();return words=>{if(state.threads.includes(t))keepMap(t,words);};}})??null;
async function handleMapRequest(request,content,t,options={}){
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;renderAll();
  // Asked before its map was here, the answer comes once it is, unless the chat is gone by then.
  let words=await streets.open(request,words=>{if(state.threads.includes(t))keepMap(t,words,options);});const held=streets.last;
  if(request.along||request.address)words=await mapTalks()?.beside(request,words,held)??words;
  keepMap(t,language==="en"&&!childHere?mapTalks()?.spoken(words)??words:words,options,held);
}
// TEACHER-1: "teach me about black holes" becomes a lesson she remembers. It
// is written between chats, like a long job, so she can always be interrupted.
// What is due for review is told on the home screen, so it is read from what is kept while the page was never opened.
let keptLessons=null;
const lessons=pageLater(()=>import("./lessons-view.mjs"),({createLessons})=>createLessons($("lessons"),{
  storage:deviceStorage,now:()=>new Date(),screen:words=>screenInput(words).length>0,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  changed:()=>renderGreeting(),
  // COURSES-1: a course opens the screen that shows its subject, runs its code in the Workshop and says its phrases.
  has:id=>!!$(id)&&!$(id).hidden,elsewhere:id=>$(id).click(),copy:copyText,run:runBlock,downloads:()=>openDownloads(),
  languages:()=>nativeAvailable()?nativeInvoke("athena_languages"):null,sayIn:sayInTongue,
  model:{translated:()=>language!=="en",idle:jobHost.idle,waiting:jobHost.waiting,ask:jobHost.ask,cancelAsk:jobHost.cancelAsk,wait:jobHost.wait,now:jobHost.now,id:identity,material:lessonMaterial,about:(topic,title)=>readWholeFirst(topic,title)},
}),{due:()=>dueNow(keptLessons??=loadLessons(),new Date()).length,asked:()=>"",stands:null,forget(){keptLessons=null;}});
$("nav-lessons").addEventListener("click",()=>{closeMenu();lessons.open();});
/** An attached document, or her last answer when the owner says "this". */
function lessonMaterial(brief){return briefMaterial(brief,Math.min(3500,documentBudget(historyTokenBudget(state.model.context_tokens),brief)));}
async function handleLessonRequest(request,content,t,options={}){
  if(screenInput(content).length||request.pointing&&!lessonMaterial(request.brief))return false;
  if(!await awake(lessons,t))return true;
  const reply=lessons.open(request);
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"lesson"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// TRANSLATE-1: Athena between two people who speak different languages. She
// says each line in her own voice, through a player of its own.
let translateLang="en",translateStop=0,translatePace=1;
const translatePlayer=createNeuralPlayer({invoke:(_,{text})=>nativeInvoke("athena_speak_in",{text,lang:translateLang,...(translatePace!==1&&{pace:translatePace}),...inVoice()})});
let languagePlaying=false;
function mixSpeech(){
  music.player.duck(languagePlaying||state.speechStream==="speaking"||clipPlaying);
}
function stopLanguage(){
  translateStop++;
  translatePlayer.stop();
  languagePlaying=false;
  mixSpeech();
}
async function sayInTongue(words,lang,pace=1){
  if(!words.length){stopLanguage();return;}
  const mine=++translateStop;
  translatePlayer.stop();
  languagePlaying=true;
  mixSpeech();
  try{
    if(state.speechStream==="speaking")stopSpeech();
    const chunks=words.map((text,index)=>({text,index}));translateLang=lang;translatePace=pace;
    for(let i=0;i<chunks.length&&mine===translateStop;i++)if(!await translatePlayer.speakChunk(chunks,i))return;
  }finally{
    // A cancelled phrase must not raise the music over its replacement.
    if(mine===translateStop){languagePlaying=false;mixSpeech();}
  }
}
const translator=pageLater(()=>import("./translate-view.mjs"),({createTranslator})=>createTranslator($("translate"),{
  storage:deviceStorage,phone:platform==="android"||mobileLayout.matches,ask:askAside,stopAsking:stopAside,modelReady:()=>state.model.state==="ready",
  languages:()=>nativeInvoke("athena_languages"),hear:bytes=>nativeInvoke("athena_hear_in",bytes),warm:async on=>nativeAvailable()&&nativeInvoke("athena_languages_warm",{on}).catch(()=>{}),
  cannotListen:()=>meeting.live?"Finish the meeting notes first. They are using the microphone.":dictation.listening?"She is writing down what you say. Finish that first.":!navigator.mediaDevices?.getUserMedia?"Microphone access is unavailable in this build.":"",
  openEar(on){const translateEar=createEar(on,{button:"Start listening"});void translateEar.open("name");return translateEar;},
  quiet(){stopTalking();stopMic();ear.close();if(state.speechStream==="speaking")stopSpeech();},changed:()=>queueMicrotask(syncEar),
  speak:sayInTongue,hush:stopLanguage,voiceLevel:()=>mouthOpenness(translatePlayer.sound().rms),
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  downloads:openDownloads,
  screen:words=>screenInput(words).length>0,wait:ms=>new Promise(done=>setTimeout(done,ms)),save:saveMadeFile,
}));
$("nav-translate").addEventListener("click",()=>{closeMenu();translator.open();});
async function handleTranslateRequest(request,content,t,options={}){
  if(!await awake(translator,t))return;
  const [mine,theirs]=translator.open(request);
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},{role:"assistant",content:`The translator is open for ${mine} and ${theirs}. Press Start listening, then just talk.`,mode:"athena",ts:new Date(),source:"translate"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// CALENDAR-1: her own calendar and the ones the owner links. Her own changes
// when asked to add; removing, moving, and anything in a linked calendar waits
// for a press on the card that shows it.
let calendarWaiting=null;const calendarTold=new Set();
const book=createCalendarBook({storage:deviceStorage,now:()=>new Date(),id:()=>crypto.randomUUID(),native:nativeAvailable,call:calendarCall,
  along(event,to){const got=remindersAlong(state.reminders,event,to,new Date());if(!got)return "";state.reminders=got.reminders;void persistReminders();return got.say;},
  changed(){calendar.render();if(wallcalView.isOpen)wallcalView.refresh();clearTimeout(calendarSettle);calendarSettle=setTimeout(()=>{void syncReminderNotices();renderGreeting();},400);}});
let calendarSettle=0;
const calendar=pageLater(()=>import("./calendar-view.mjs"),({createCalendarView})=>createCalendarView($("calendar"),{book:()=>book,now:()=>new Date(),native:nativeAvailable,
  answered(done){const waiting=calendarWaiting;calendarWaiting=null;if(waiting)finishLater(waiting,done??"I left your calendar as it was.");}}),{tick(){}});
$("nav-calendar").addEventListener("click",()=>{closeMenu();calendar.open();});
function agendaToday(now){
  const found=book.events(dayStart(now),dayStart(now,1)).filter(e=>e.allDay||e.end>now),shown=found.slice(0,4).map(e=>e.allDay?e.title:`${e.title} at ${clockWords(e.start)}`);
  return found.length?`On your calendar: ${shown.join("; ")}${found.length>4?`; and ${found.length-4} more`:""}.`:"";
}
// LISTS-1: shopping, to-dos and any list of the owner's own. The app keeps them
// and answers at once; her model only reads one, when the question is about it.
const lists=createLists({storage:deviceStorage,changed(){share.listsChanged();remindersFollow();listsView.render();clearTimeout(listsSettle);listsSettle=setTimeout(renderGreeting,400);}});
let listsSettle=0;
// REMIND-DONE-1: crossed off a list, here or on a connected phone, its reminder no longer rings.
let followed=null;
const listItems=()=>lists.names().flatMap(each=>lists.things(each.id));
const remindersFollow=followLists({items:listItems,reminders:()=>state.reminders,keep(next,change){
  state.reminders=next;followed=change;void persistReminders();
  // After the list has said its own word.
  setTimeout(()=>listsView.tell(followWords(change,new Date()).trim()),0);
}});
const listsView=pageLater(()=>import("./lists-view.mjs"),({createListsView})=>createListsView($("lists"),{book:()=>lists,screen:screenInput,tone:name=>tones.play(name),motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  copy:text=>navigator.clipboard.writeText(text).then(()=>true,()=>false)}));
$("nav-lists").addEventListener("click",()=>{closeMenu();listsView.open();});
// COOK-1: a recipe, one step at a time. docs/COOK.md.
let kitchenLight=null;
/** Read once: a chat is drawn again and again. */
const recipesRead=new WeakMap();
function recipeUnder(t,m){
  const known=recipesRead.get(m);if(known?.content===m.content)return known.recipe;
  const recipe=recipeAmong(t.messages.slice(0,t.messages.indexOf(m)+1),{only:true});
  recipesRead.set(m,{content:m.content,recipe});return recipe;
}
/** "Add eggs to my shopping list" is no question about the sauce. */
// "And eggs" goes on after a list. "How much milk do I need" is about the pan, also right after one.
const kitchenErrand=text=>{const said=asTyped(text);return !!current()&&!!(parseListRequest(said,lists)||["add","undo"].includes(parseListAsk(said,current().messages.at(-1),lists)?.do)||parseReminderCommand(said,new Date()));};
// KEEP-WORK-1: what is being made stays when the phone closes an app that was put away.
const workFiles=createWorkFiles(who.active.id),unfinished=(tool,key)=>createKeptWork({storage:deviceStorage(),files:workFiles,tool,key});
kitchen=createCookView($("cook"),{
  work:unfinished("cook","athena.cook.v1"),
  now:()=>Date.now(),
  ask:(prompt,said)=>askAside(prompt,"off",said),leave:stopAside,
  speak:text=>speakInView(inLanguage(text)),hush:()=>{if(state.speechStream==="speaking")stopSpeech();},speaking:()=>state.speechStream==="speaking",
  voice:voiceAvailable,aloud:()=>state.voice.autoSpeak||talking(),
  canTalk:()=>!$("voice-in").hidden,ear:()=>talking()&&!state.busy?state.voiceIn:"",
  talk(){const on=talking();toggleVoiceIn();return !on&&!talking()?$("composer-hint").textContent:"";},
  recent(){
    const found=[];let looked=0;
    for(const t of [current(),...state.threads.filter(t=>t!==current())])for(let at=(t?.messages.length??0)-1;at>=0&&found.length<5&&looked<600;at--){
      const m=t.messages[at];if(m.role!=="assistant"||m.source||!/ingredients/i.test(m.content))continue;looked++;
      const known=recipesRead.get(m),recipe=known?.content===m.content?known.recipe:recipeAmong([t.messages[at-1]??{role:"user",content:""},m],{only:true});
      if(recipe&&!found.some(one=>one.title===recipe.title))found.push(recipe);
    }
    return found;
  },
  async write(dish){
    if(state.model.state!=="ready")return "She is still waking up. Try again in a moment.";
    if(state.busy||state.pendingSend||state.editing||!current())return "She is busy with something else. Try again in a moment.";
    const typed=el.prompt.value;el.prompt.value=`Cook with me: ${dish}`;
    await sendMessage({keepDraft:typed,cook:dish});
    return recipeUnder(current(),current().messages.at(-1)??{})?"":"She could not write that recipe. Try another name for it.";
  },
  errands:kitchenErrand,
  // KITCHEN-KNOWS-1: a sum, a swap or first aid the app knows exactly is not left to her model in the kitchen either.
  sure:text=>parseQuickRequest(asTyped(text),new Date(),"",[],allergyKnown(current())),
  async errand(text){
    const t=current();if(state.busy||state.pendingSend||state.editing)return "She is busy with something else. Try again in a moment.";
    const typed=el.prompt.value,count=t.messages.length;el.prompt.value=text;
    await sendMessage({keepDraft:typed});
    const last=t.messages.length>count?t.messages.at(-1):null;
    // What she knows by herself ("we're out of eggs" right after a recipe: what to take instead) bears no source, and is an answer all the same.
    return last?.source||last&&(lookedUp.has(last)||appSaid.has(last))?kitchenLine({answer:last.content,urgent:true}):"That did not work. Try it in the chat.";
  },
  remind(text,due){
    const plan=planReminder(state.reminders,{text,due},{findings:screenInput(text),now:new Date(),whenClosed:""});if(!plan.ok)return null;
    state.reminders=plan.reminders;void persistReminders();return plan.reminder.id;
  },
  reminded:id=>state.reminders.some(each=>each.id===id),
  forget(id){state.reminders=state.reminders.filter(each=>each.id!==id);void persistReminders();},
  bell:()=>{if(!mustBeQuiet())tones.play("bell",{asked:true});},tick:()=>tones.play("keep"),rang(text,done){info(done);rung.push({text,content:done});tellRung();},
  awake(on){
    if(on)void navigator.wakeLock?.request("screen").then(got=>{if(kitchen.isOpen)kitchenLight=got;else void got.release();},()=>{});
    else{void kitchenLight?.release();kitchenLight=null;}
  },
});
// The screen may go dark again once the window was away.
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&kitchen.isOpen)kitchen.light();});
$("nav-cook").addEventListener("click",()=>{closeMenu();kitchen.open();});
/** What to write it in, when that is not English. */
const ownTongue=words=>LANGUAGES.find(each=>each.code===replyLanguage(words))?.name??"";
/** Opens the kitchen and returns true, or says what her model has to write first: `{ ask }`. */
function handleCookRequest(request,content,t,options={}){
  const dish=options.cook??request.dish??"",photo=t.photo&&!t.photo.message;
  if(photo&&!dish)return {ask:"Write out the recipe in this picture, with its amounts."};
  const page=!dish&&t.document?recipeAmong([{role:"user",content:t.document.parts.map(part=>[part.heading,part.text].filter(Boolean).join("\n")).join("\n").slice(0,40000)}]):null;
  const recipe=recipeAmong(t.messages,{dish,only:!!request.loose})??page;
  if(request.loose&&!recipe)return null;
  // "How do I make lasagna", answered in two sentences, is not enough to cook from.
  const last=t.messages[answerAt(t)-1],named=dish||(!recipe&&last?dishOf(last.content):"");
  if(!recipe&&named)return {ask:`Give me a recipe for ${named}`};
  answerLocally(t,content,recipe?"Let's cook. First get everything ready, then say “next” or press Next step.":"What are we cooking?","cook",options);
  kitchen.open(recipe??undefined);
  return true;
}
// TRACK-1: spending, water, weight, a journal. The app writes them down and
// answers from them; her model has nowhere to keep such a thing.
const track=createTrack({storage:deviceStorage,changed(){trackView.render();},pounds:/^en-(?:US|LR)$|^my\b/i.test(navigator.language)});
const trackView=pageLater(()=>import("./track-view.mjs"),({createTrackView})=>createTrackView($("track"),{book:()=>track,screen:screenInput,save:saveMadeFile,locale:LOCALE}));
$("nav-track").addEventListener("click",()=>{closeMenu();trackView.open();});
let readingCode=false;
const pictureOfScreen=async()=>screenFile(await globalThis.__TAURI__.core.invoke("look_at_screen",{onlyWindow:false}));
// QR-CODE-1: a code for the wifi, a link or a contact, drawn here and kept nowhere.
// READ-CODE-1: the other half reads one. A child only makes them, for a code can lead anywhere.
const qrView=pageLater(()=>import("./qr-view.mjs"),({createQrView})=>createQrView($("qr"),{save:saveMadeFile,print:platform==="android"?null:(title,node)=>requestAnimationFrame(()=>printSheet(title,node)),
  reads:childHere?null:{locale:LOCALE,phone:platform==="android",openPage:onPc()?openPage:null,copy:copyText,claimCamera:()=>hands.stop(),
    screen:onPc()?pictureOfScreen:null,
    // The number goes into the Ask bar: whether it is looked up, and with it the internet used, is the owner's press.
    look(number){if(el.prompt.value.trim()){info("Send or clear what is in the Ask bar first.");return;}toChat();el.prompt.value=`look up ${number}`;el.prompt.dispatchEvent(new Event("input",{bubbles:true}));el.prompt.focus();}}}));
$("nav-qr").addEventListener("click",()=>{closeMenu();qrView.open();});
// COLLAGE-1: the owner's photos in one picture, put together here. Nothing of it is stored or sent.
const collageView=pageLater(()=>import("./collage-view.mjs"),({createCollageView})=>createCollageView($("collage"),{work:unfinished("collage","athena.collage.v1"),save:saveMadeFile,translate:inLanguage,phone:platform==="android"}),{count:0,look:{}});
$("nav-collage").addEventListener("click",()=>{closeMenu();collageView.open();});
// POSTER-1: posters, flyers and signs. Nothing of them is stored or sent.
const posterView=pageLater(()=>import("./poster-view.mjs"),({createPosterView})=>createPosterView($("poster"),{work:unfinished("poster","athena.poster.v1"),save:saveMadeFile,translate:inLanguage,paper:paperFor(navigator.language),phone:platform==="android"}),{begun:false});
$("nav-poster").addEventListener("click",()=>{closeMenu();void posterView.open();});
// NEAR-SHARE-1: files between the owner's devices on the same Wi-Fi. Open only while its page is.
const nearView=pageLater(()=>import("./near-view.mjs"),({createNearView})=>createNearView($("near"),{invoke:nativeAvailable()?nativeInvoke:null,listen:async(name,then)=>globalThis.__TAURI__.event?.listen(name,then),copy:copyAnswer,translate:inLanguage,phone:platform==="android"}));
$("nav-near").addEventListener("click",()=>{closeMenu();void nearView.open();});
// WALL-CAL-1: a calendar on paper. It reads whole days of the calendar, birthdays she was told, and those in the family tree; only the days written on it are kept.
const wallcalView=pageLater(()=>import("./wallcal-view.mjs"),({createWallcalView})=>createWallcalView($("wallcal"),{storage:deviceStorage(),save:saveMadeFile,translate:inLanguage,locale:LOCALE,region:navigator.language,paper:paperFor(navigator.language),phone:platform==="android",
  known:(from,to)=>({events:book.events(from,to).filter(e=>e.allDay),told:state.memory.flatMap(note=>toldDays(note)),people:family.tree?.people??[]})}));
$("nav-wallcal").addEventListener("click",()=>{closeMenu();wallcalView.open();});
// ROOM-PLAN-1: a room to scale with its furniture. The rooms are kept on this device; the look in 3D loads when it is asked for.
const roomplanView=pageLater(()=>import("./roomplan-view.mjs"),({createRoomplanView})=>createRoomplanView($("roomplan"),{storage:deviceStorage(),save:saveMadeFile,translate:inLanguage,locale:LOCALE,region:navigator.language,phone:platform==="android",motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches}));
$("nav-roomplan").addEventListener("click",()=>{closeMenu();roomplanView.open();});
// HABITS-1: what somebody wants to keep up. A habit's reminder is an ordinary repeating one with the habit's name: it goes
// along when the habit is renamed, given other days or deleted, and comes back with "Undo".
const habitBells=new Map(),bellOf=name=>state.routines.find(r=>r.kind==="say"&&!r.every&&r.text===name)??null;
const habits=createHabits({storage:deviceStorage(),changed(before,after){
  let moved=false;
  for(const was of before){
    const bell=bellOf(was.name),is=after.find(({id})=>id===was.id); if(!bell||is&&is.name===was.name&&is.days.join()===was.days.join())continue;
    if(!is)habitBells.set(was.id,bell); moved=true;
    state.routines=is?state.routines.map(r=>r===bell?{...bell,text:is.name,days:[...is.days]}:r):state.routines.filter(r=>r!==bell);
  }
  for(const {id} of after){const bell=habitBells.get(id);if(!bell||before.some(was=>was.id===id))continue;habitBells.delete(id);if(!state.routines.some(r=>r.id===bell.id)){state.routines=[...state.routines,bell];moved=true;}}
  if(moved)void persistRoutines();
}});
function bellIsHabit(routine){return habits.list.some(habit=>bellOf(habit.name)===routine);}
const habitsView=pageLater(()=>import("./habits-view.mjs"),({createHabitsView})=>createHabitsView($("habits"),{habits,tone:name=>tones.play(name),translate:inLanguage,locale:LOCALE,reminder:habit=>bellOf(habit.name)?.times[0]??null,
  remind(habit,minutes){
    const old=bellOf(habit.name),others=state.routines.filter(r=>r!==old);
    if(minutes===null){if(old)dropRoutines([old]);return null;}
    const plan=planRoutine(others,{action:"add",kind:"say",text:habit.name,days:[...habit.days],times:[minutes]},{now:new Date(),reach:reminderReach()});
    if(!plan.ok)return plan.reply;
    state.routines=plan.routines;void persistRoutines();return null;
  }}),{forget:()=>habits.forget()});
$("nav-habits").addEventListener("click",()=>{closeMenu();habitsView.open();});
// BILLS-1: what has to be paid again and again. Notes only: nothing here pays anything. A bill's reminder is an ordinary
// repeating one the bill knows by its id; it goes along when the bill changes, goes with it, and comes back with "Undo".
const billBells=new Map(),bellOfBill=bill=>bill.bell?state.routines.find(r=>r.id===bill.bell)??null:null,billText=(name,early)=>inLanguage(early?`${name} is due tomorrow`:`${name} is due today`);
const billRule=(bill,early)=>bellRule(bill,early,bills.today()),earlyOf=(bill,bell)=>JSON.stringify(bell.every)===JSON.stringify(billRule(bill,1).every)?1:0;
const bills=createBills({storage:deviceStorage(),money:homeMoney(Intl.DateTimeFormat().resolvedOptions().timeZone),changed(before,after){
  let moved=false;
  for(const was of before){
    const bell=bellOfBill(was),is=after.find(({id})=>id===was.id);if(!bell||is&&is.name===was.name&&is.every===was.every&&is.first===was.first)continue;
    if(!is)billBells.set(was.id,bell);moved=true;
    if(is){const early=earlyOf(was,bell);state.routines=state.routines.map(r=>r===bell?{...bell,text:billText(is.name,early),...billRule(is,early)}:r);}else state.routines=state.routines.filter(r=>r!==bell);
  }
  for(const {id} of after){const bell=billBells.get(id);if(!bell||before.some(was=>was.id===id))continue;billBells.delete(id);if(!state.routines.some(r=>r.id===bell.id)){state.routines=[...state.routines,bell];moved=true;}}
  if(moved)void persistRoutines();
}});
const billsView=pageLater(()=>import("./bills-view.mjs"),({createBillsView})=>createBillsView($("bills"),{bills,tone:name=>tones.play(name),translate:inLanguage,locale:LOCALE,bell(bill){const bell=bellOfBill(bill);return bell?earlyOf(bill,bell):null;},ring:ringBill}),{forget:()=>bills.forget()});
/** Sets a bill's reminder, `early` 0 or 1 days before it is due, or takes it away with null. Tells what went wrong, or null. */
function ringBill(bill,early){
    const old=bellOfBill(bill),others=state.routines.filter(r=>r!==old);
    if(early===null){if(old)dropRoutines([old]);bills.ring(bill.id,"");return null;}
    const {from,every}=billRule(bill,early),plan=planRoutine(others,{action:"add",kind:"say",text:billText(bill.name,early),days:[0,1,2,3,4,5,6],times:[540],every,from},{now:new Date(),reach:reminderReach()});
    if(!plan.ok)return plan.reply;
    state.routines=plan.routines;bills.ring(bill.id,plan.routine.id);void persistRoutines();return null;
}
/** BILLS-WORDS-1: what her last answer about bills was about, for "I paid it", "the 5th" and "undo that". */
const billsLately=new WeakMap();
$("nav-bills").addEventListener("click",()=>{closeMenu();billsView.open();});
// BEAT-MAKER-1: a beat made of squares. On a phone it ends when the app is put away, because Android stops its clock there.
const beatsView=pageLater(()=>import("./beats-view.mjs"),({createBeatsView})=>createBeatsView($("beats"),{storage:deviceStorage(),save:saveMadeFile,translate:inLanguage,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,behind:()=>platform!=="android",quiet(){if(state.speechStream==="speaking")stopSpeech();if(music.player.playing)music.player.toggle();}}));
$("nav-beats").addEventListener("click",()=>{closeMenu();beatsView.open();});
// SLOW-SONG-1: a song of the owner's, or one of the old pieces she plays, slower and in another key.
const practicePiece=async id=>{const studio=createPieceStudio();try{const {left,right,rate}=await studio.render(pieceById(id).play());return{rate,channels:[left,right]};}finally{studio.close();}};
/** The song that is playing now, if it can be practised: not rain, and not what she makes up as she goes. */
const songOnNow=()=>{const song=music.player.song;if(song?.file)return{load:async()=>({name:song.name,song:await readSong(new Blob([await song.file.arrayBuffer()]))})};const piece=song?.piece&&pieceById(song.piece);return piece?.play&&!piece.own?{load:async()=>({name:piece.name,song:await practicePiece(piece.id)})}:null;};
const practiceView=pageLater(()=>import("./practice-view.mjs"),({createPracticeView})=>createPracticeView($("practice"),{storage:deviceStorage(),save:saveMadeFile,translate:inLanguage,example:async()=>({name:pieceById("elise").name,song:await practicePiece("elise")}),motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,behind:()=>platform!=="android",quiet(){if(state.speechStream==="speaking")stopSpeech();if(music.player.playing)music.player.toggle();}}));
$("nav-practice").addEventListener("click",()=>{closeMenu();practiceView.open();});
// PROGRAMS-1: Krita, Kdenlive and others, from their makers through Windows' own installer (programs.rs).
const programsView=pageLater(()=>import("./programs-view.mjs"),({createProgramsView})=>createProgramsView($("programs"),{
  translate:inLanguage,offline:()=>privacy.offline,
  call(command,args={},seen){if(!seen)return nativeInvoke(command,args);const onProgress=new globalThis.__TAURI__.core.Channel();onProgress.onmessage=seen;return nativeInvoke(command,{...args,onProgress});},
}));
$("nav-programs").hidden=!pictures.offered();
$("nav-programs").addEventListener("click",()=>{closeMenu();programsView.open();});
// MOVIE-1: cut and join the owner's videos, with music and her voice.
const movieView=pageLater(()=>import("./movie-view.mjs"),({createMovieView})=>createMovieView($("movie"),{motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  translate:inLanguage,offered:()=>pictures.offered(),get(){pictures.get();},
  missing:()=>movieMissing(),
  call(command,args={},seen){
    if(!seen)return nativeInvoke(command,args);
    const onProgress=new globalThis.__TAURI__.core.Channel();onProgress.onmessage=seen;return nativeInvoke(command,{...args,onProgress});
  },
  async speak(text){if(!voiceAvailable())throw new Error("Her voice is not on this device yet. It is under Downloads.");return tongues.speak("athena_speak",{text,pace:PACES[paceAt(state.voice.rate)],...inVoice()});},
  pieces:PIECES.map(({id,name})=>({id,name})),
  // Her own moods come out a little different every time, as in Music.
  piece:async id=>{const band=createPieceStudio();try{const {left,right,rate}=await band.render(notesOf(pieceById(id),1+Math.floor(Math.random()*1e6)));return pieceWav([left,right],rate);}finally{band.close();}},
  quiet(){if(state.speechStream==="speaking")stopSpeech();if(music.player.playing)music.player.toggle();},
}),{count:0});
readMovies();
// A film that was not saved does not stay on the drive.
if(pictures.offered())void nativeInvoke("clear_movie").catch(()=>{});
$("nav-movie").hidden=!pictures.offered();
$("nav-movie").addEventListener("click",()=>{closeMenu();movieView.open();});
// SPREADSHEET-1: Excel and CSV files, opened, changed and saved here. The one that is open is kept on this device.
const sheetView=pageLater(()=>import("./sheet-view.mjs"),({createSheetView})=>createSheetView($("sheet"),{storage:deviceStorage(),save:saveMadeFile,copy:copyAnswer,print:platform==="android"?null:(title,node)=>requestAnimationFrame(()=>printSheet(title,node)),translate:inLanguage,ask:childHere?null:file=>{toChat();void attachDocument(file);},
  how:{language,region:navigator.language,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,currency:homeMoney(Intl.DateTimeFormat().resolvedOptions().timeZone)}}),{get busy(){return Boolean(deviceStorage()?.getItem("athena.sheet.v1"));}});
$("nav-sheet").addEventListener("click",()=>{closeMenu();void sheetView.open();});
// WRITER-1: Word files, opened as pages, changed and saved here. The one that is open is kept on this device.
const writer=pageLater(()=>import("./writer-view.mjs"),({createWriterView})=>createWriterView($("writer"),{storage:deviceStorage(),scans:createTextReader,save:saveMadeFile,translate:inLanguage,locale:LOCALE,paper:paperFor(navigator.language),
  ask:(prompt,said)=>askAside(prompt,"off",said,true),stop:stopAside,openPage:!childHere&&onPc()?openPage:null,print:platform==="android"?null:(pages,size)=>requestAnimationFrame(()=>printPages(pages,size))}));
$("nav-writer").addEventListener("click",()=>{closeMenu();void writer.open();});
// CARDS-1: a greeting card, painted here. Nothing of it is stored or sent.
const cardsView=pageLater(()=>import("./cards-view.mjs"),({createCardsView})=>createCardsView($("cards"),{work:unfinished("cards","athena.cards.v1"),save:saveMadeFile,language,translate:inLanguage,paper:paperFor(navigator.language)}));
$("nav-cards").addEventListener("click",()=>{closeMenu();cardsView.open();});
// SHEET-MUSIC-1: old songs as notes, played on the recordings of the instruments. Nothing of it is stored or sent.
const songbookView=pageLater(()=>import("./songbook-view.mjs"),({createSongbookView})=>createSongbookView($("songbook"),{save:saveMadeFile,paper:paperFor(navigator.language),voiceLevel:voiceInView,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches}));
$("nav-songbook").addEventListener("click",()=>{closeMenu();songbookView.open();});
// STRONG-PASSWORD-1: a new password, drawn here. It never enters a chat, the storage or the net.
const passwordView=pageLater(()=>import("./password-view.mjs"),({createPasswordView})=>createPasswordView($("password"),{locale:LOCALE,copy:text=>navigator.clipboard.writeText(text).then(()=>true,()=>false),wifi:password=>qrView.open({kind:"wifi",fields:{password}})}));
$("nav-password").addEventListener("click",()=>{closeMenu();passwordView.open();});
// DICTIONARY-1: what a word means, from a book of words on this device. A word that is not in it goes to her model.
const wordBook=createBook(),wordSounds=createWordSounds();
const wordsView=pageLater(()=>import("./words-view.mjs"),({createWordsView})=>createWordsView($("words"),{book:wordBook,sounds:wordSounds,forms:formsOf,now:()=>new Date(),speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},ask(word){el.prompt.value=`What does “${word}” mean?`;el.prompt.focus();}}),{stands:null,isOpen:false});
$("nav-words").addEventListener("click",()=>{closeMenu();void wordsView.open();});
// GUESS-WORD-1: a hidden word and six tries. A try is looked up in the same book; a child has no way from here into it.
const guessView=pageLater(()=>import("./guess-view.mjs"),({createGuessView})=>createGuessView($("guess"),{storage:deviceStorage(),book:wordBook,now:()=>new Date(),copy:text=>navigator.clipboard.writeText(text).then(()=>true,()=>false),look:childHere?null:word=>void wordsView.open(word)}),{letters:5,word:""});
$("nav-guess").addEventListener("click",()=>{closeMenu();guessView.open();});
// SUDOKU-1: puzzles made here that never need a guess, and hints that say why.
const sudokuView=pageLater(()=>import("./sudoku-view.mjs"),({createSudokuView})=>createSudokuView($("sudoku"),{storage:deviceStorage(),tone:name=>tones.play(name)}),{level:undefined});
$("nav-sudoku").addEventListener("click",()=>{closeMenu();sudokuView.open();});
// CROSSWORD-1: crosswords made here from words and clues of her own, and the same one for everybody each day.
const crosswordView=pageLater(()=>import("./crossword-view.mjs"),({createCrosswordView})=>createCrosswordView($("crossword"),{storage:deviceStorage(),tone:name=>tones.play(name),own:language,translate:inLanguage,
  // CROSS-OWN-1: about a subject her model writes the words; a child has no way from here into the book of words.
  ask:(prompt,said)=>askAside(prompt,"off",said,true),stop:stopAside,about:readFirst,look:childHere?null:word=>wordBook.find(word),print:platform==="android"?null:(title,node)=>requestAnimationFrame(()=>printSheet(title,node))}),{kind:"today",about:""});
$("nav-crossword").addEventListener("click",()=>{closeMenu();crosswordView.open();});
// SCORES-1: the score of the game on the table, written by saying it or on the page.
const scores=createScores({storage:deviceStorage()}),listedNames=names=>new Intl.ListFormat(LOCALE).format(names);
const scoresView=pageLater(()=>import("./scores-view.mjs"),({createScoresView})=>createScoresView($("scores"),{scores,tone:name=>tones.play(name),translate:inLanguage,listed:listedNames}),{forget:()=>scores.forget()});
$("nav-scores").addEventListener("click",()=>{closeMenu();scoresView.open();});
// WHEEL-1: names or choices on a wheel. Where it stops is said aloud only to somebody who talks with her.
const wheel=createWheel({storage:deviceStorage()});
const wheelView=pageLater(()=>import("./wheel-view.mjs"),({createWheelView})=>createWheelView($("wheel"),{wheel,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,tone:name=>tones.play(name),translate:inLanguage,listed:listedNames,
  quiet(){if(state.speechStream==="speaking")stopSpeech();},speak:text=>(state.voice.autoSpeak||talking())&&!mustBeQuiet()?speakInView(text):null}),{forget:()=>wheel.forget()});
$("nav-wheel").addEventListener("click",()=>{closeMenu();wheelView.open();});
// RESUME-1: the owner's resume, kept on this device. Her editor words a part of it better when asked to.
const resume=createResume({storage:deviceStorage()});
const resumeView=pageLater(()=>import("./resume-view.mjs"),({createResumeView})=>createResumeView($("resume"),{resume,save:saveMadeFile,translate:inLanguage,paper:paperFor(navigator.language),ownerName:()=>ownerNameFromNotes(state.memory)??"",ask:(prompt,said)=>askAside(prompt,"off",said,true),stop:stopAside}),{forget:()=>resume.forget(),pages:0});
$("nav-resume").addEventListener("click",()=>{closeMenu();resumeView.open();});
// INVOICE-1: invoices and estimates, kept on this device. She fills in what the sentence said, by fixed rules.
const invoices=createInvoices({storage:deviceStorage(),money:homeMoney(Intl.DateTimeFormat().resolvedOptions().timeZone)});
const invoiceLately=new WeakMap();
const invoiceView=pageLater(()=>import("./invoice-view.mjs"),({createInvoiceView})=>createInvoiceView($("invoice"),{invoices,save:saveMadeFile,translate:inLanguage,locale:LOCALE,paper:paperFor(navigator.language),moneys:MONEY.map(({code})=>code),ownerName:()=>ownerNameFromNotes(state.memory)??""}),{forget:()=>invoices.forget()});
$("nav-invoice").addEventListener("click",()=>{closeMenu();invoiceView.open();});
// FLASH-CARDS-1: cards to learn from, and the day each one comes back. Her model writes them when asked to.
const flash=createFlash({storage:deviceStorage()});
/** READ-FIRST-1: what Wikipedia says about a subject, before her model writes about it. Not on the web in a child's profile, and only where the owner lets her search without asking. */
const topicSource=()=>import("./topic-source.mjs").then(({createTopicSource})=>createTopicSource({invoke:nativeInvoke,allowed:url=>!childHere&&nativeAvailable()&&gateToolCall("web-fetch",{url},state.toolPermissions).decision==="allow",fetchText:jobHost.fetchText}));
const readFirst=topic=>topicSource().then(source=>source.find(topic)),readWholeFirst=(topic,title)=>topicSource().then(source=>source.whole(topic,{title,budget:Math.min(2600,documentBudget(historyTokenBudget(state.model.context_tokens),topic||title))}));
const flashView=pageLater(()=>import("./flash-view.mjs"),({createFlashView})=>createFlashView($("flash"),{flash,own:language,now:()=>new Date(),translate:inLanguage,tone:name=>tones.play(name),ask:(prompt,said)=>askAside(prompt,"off",said,true),stop:stopAside,about:readFirst,
  speaks:()=>nativeAvailable()?nativeInvoke("athena_languages").then(can=>can?.speaks):null,say:sayInTongue,hush:stopLanguage}),{forget:()=>flash.forget(),stands:null});
/** FLASH-TALK-1: what her last answer about flash cards was about. */
const flashLately=new WeakMap();
/** What the code and the password on the page were asked to be, by her answer. Never the secrets themselves. */
/** What a view showed, by her answer: { formula }, { body }, { id } or the prices asked for. */
const viewLately=new WeakMap(),farLately=new WeakMap(),qrLately=new WeakMap(),passwordLately=new WeakMap();
$("nav-flash").addEventListener("click",()=>{closeMenu();flashView.open();});
// SOLITAIRE-1: deals that can all be won, and hints that lie on a way to win.
const solitaireView=pageLater(()=>import("./solitaire-view.mjs"),({createSolitaireView})=>createSolitaireView($("solitaire"),{storage:deviceStorage(),tone:name=>tones.play(name)}));
$("nav-solitaire").addEventListener("click",()=>{closeMenu();solitaireView.open();});
// JIGSAW-1: a photo of the owner, or a picture of hers, cut into pieces that fit.
const jigsawView=pageLater(()=>import("./jigsaw-view.mjs"),({createJigsawView})=>createJigsawView($("jigsaw"),{storage:deviceStorage(),tone:name=>tones.play(name)}),{count:0,sizes:[]});
$("nav-jigsaw").addEventListener("click",()=>{closeMenu();jigsawView.open();});
// FAMILY-TREE-1: the owner's family, kept here only. The chat reads it and adds to it.
const family=createFamily({storage:deviceStorage()});
const familyLately=new WeakMap();
const roomLately=new WeakMap();
/** What her last answer about the resume was, for "cashier" or "undo that". */
const resumeLately=new WeakMap();
const familyView=pageLater(()=>import("./family-view.mjs"),({createFamilyView})=>createFamilyView($("family"),{family,save:saveMadeFile,locale:LOCALE,translate:inLanguage,paper:paperFor(navigator.language),ownerName:()=>ownerNameFromNotes(state.memory)??""}),{forget:()=>family.forget()});
$("nav-family").addEventListener("click",()=>{closeMenu();familyView.open();});
// WORKOUT-1: workouts she leads, shown by an athlete of marble. Only "Write it down" keeps anything, in Keep track.
const workoutView=pageLater(()=>import("./workout-view.mjs"),({createWorkoutView})=>createWorkoutView($("workout"),{work:unfinished("workout","athena.workout.v1"),ear:()=>talking(),motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},tone:name=>tones.play(name),
  log:childHere?null:minutes=>track.add([{kind:"exercise",value:minutes,unit:"min",text:"workout",at:Date.now()}]).length>0&&track.saved}),{chosen:{kind:"strong",minutes:7,parts:[],without:[]},done:null});
$("nav-workout").addEventListener("click",()=>{closeMenu();workoutView.open();});
// REP-COUNT-1: counts what the camera sees somebody do. The picture never leaves the page.
const repsView=pageLater(()=>import("./reps-view.mjs"),({createRepsView})=>createRepsView($("reps"),{motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},tone:name=>tones.play(name),claimCamera:()=>hands.stop(),
  log:childHere?null:(minutes,words)=>track.add([{kind:"exercise",value:minutes,unit:"min",text:words,at:Date.now()}]).length>0&&track.saved}),{state:null});
$("nav-reps").addEventListener("click",()=>{closeMenu();repsView.open();});
// TUNER-1: she listens to one string at a time and says which way to turn. The sound is measured here and never kept.
const tunerView=pageLater(()=>import("./tuner-view.mjs"),({createTunerView})=>createTunerView($("tuner"),{motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  cannotHear:()=>meeting.live?"Finish the meeting notes first. They are using the microphone.":translator.listening?"Stop the translator first. It is using the microphone.":dictation.listening?"She is writing down what you say. Finish that first.":!navigator.mediaDevices?.getUserMedia?"Microphone access is unavailable in this build.":"",
  quiet(){stopTalking();stopMic();ear.close();if(state.speechStream==="speaking")stopSpeech();},changed:()=>queueMicrotask(syncEar)}));
$("nav-tuner").addEventListener("click",()=>{closeMenu();tunerView.open();});
// VOICE-NOTES-1: a recording with its words, both kept on this device. The microphone is open only while the page is.
const recordings=createRecordings({storage:deviceStorage(),sounds:createSounds(who.active.id)});
const recorder=pageLater(()=>import("./recorder-view.mjs"),({createRecorderView})=>createRecorderView($("recorder"),{recordings,
  saved:()=>{if(!mustBeQuiet())tones.play("keep");},
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  transcribe:hearWords,warm:()=>tongues.warm().catch(()=>{}),
  hearing:()=>state.hearing?.available?"":"To write down what is said she needs her hearing, under Downloads. Recording works without it.",
  cannotHear:()=>meeting.live?"Finish the meeting notes first. They are using the microphone.":translator.listening?"Stop the translator first. It is using the microphone.":dictation.listening?"She is writing down what you say. Finish that first.":!navigator.mediaDevices?.getUserMedia?"Microphone access is unavailable in this build.":"",
  // "I'm recording" stands in the chat, and the microphone was not there.
  deaf(words){const last=current()?.messages.at(-1);if(last?.source!=="recorder"||Date.now()-new Date(last.ts)>60_000)return;last.content=inLanguage(words);persistConversations();renderAll();},
  quiet(){stopTalking();stopMic();ear.close();if(state.speechStream==="speaking")stopSpeech();},changed:()=>queueMicrotask(syncEar),behind:()=>platform!=="android",copy:words=>navigator.clipboard.writeText(words),save:saveMadeFile}),{forget(){recordings.forget();return true;}});
$("nav-recorder").addEventListener("click",()=>{closeMenu();recorder.open();});
// RECORDING-TALK-1: "delete it" and "the one before" are about the recording she spoke of last.
const recorderLately=new WeakMap();
async function handleRecorderTalk(wish,content,t,options={}){
  const lately=recorderLately.get(t.messages.at(-1))??null;
  if(recorder.listening&&!["stop","pause","go"].includes(wish.do)){answerLocally(t,content,"Finish the voice recording first.","recorder",options);return true;}
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;renderComposer();
  const told=await answerRecorderTalk(wish,recordings,{lately,hearing:state.hearing?.available?"":"To write down what is said I need my hearing, under Downloads. Recording works without it."});
  if(told.document){told.document.since=-1;delete t.photo;t.document=told.document;return false;}
  answerLocally(t,content,told.text,"recorder",{...options,keepDraft:current()===t?el.prompt.value:t.draft,silent:options.silent||!!told.open||!!told.save});
  const message=t.messages.at(-1);recorderLately.set(message,told.lately);
  if(told.act==="stop"){const many=recordings.all().length;await recorder.stop();if(recordings.all().length<many){message.content=inLanguage("That was too short to keep.");recorderLately.delete(message);persistConversations();renderAll();}}else if(told.act==="pause")recorder.hold(false);else if(told.act==="go")recorder.hold(true);else if(told.act==="quiet"&&recorder.isOpen)recorder.quiet();
  if(told.open)recorder.open(told.open);else recorder.refresh();
  // What is deleted stands beside no chat any more.
  if(told.gone)for(const each of state.threads)if(told.gone.includes(each.document?.of)){delete each.document;renderComposer();}
  if(told.save){
    let words;try{words=savedWords(told.save,await recorder.save(told.save.id,told.save.kind));}catch(error){words=plainTrouble(error)||"The file could not be made.";}
    if(t.messages.includes(message)){message.content=inLanguage(words);persistConversations();renderAll();if((state.voice.autoSpeak||talking())&&!mustBeQuiet()&&current()===t)startSpeechStream(message);}
  }
  return true;
}
// METRONOME-1: a steady beat to practice to. On a phone it ends when the app is put away, because Android stops its clock there.
const metronomeView=pageLater(()=>import("./metronome-view.mjs"),({createMetronomeView})=>createMetronomeView($("metronome"),{motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,behind:()=>platform!=="android",quiet(){if(state.speechStream==="speaking")stopSpeech();}}),{bpm:100});
$("nav-metronome").addEventListener("click",()=>{closeMenu();metronomeView.open();});
// KIDS-1: letters, numbers, shapes, colors and drawing for children, spoken by her.
const kidsView=pageLater(()=>import("./kids-view.mjs"),({createKidsView})=>createKidsView($("kids"),{storage:deviceStorage(),language,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},tone:name=>tones.play(name),save:childHere?null:saveMadeFile}),{stands:null});
$("nav-kids").addEventListener("click",()=>{closeMenu();kidsView.open();});
// CODE-BLOCKS-1: children learn to code. Blocks bring a light to its gate, or make it draw.
const codingView=pageLater(()=>import("./coding-view.mjs"),({createCodingView})=>createCodingView($("coding"),{storage:deviceStorage(),language,translate:inLanguage,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},tone:name=>tones.play(name),save:childHere?null:saveMadeFile}));
$("nav-coding").addEventListener("click",()=>{closeMenu();void codingView.open();});
// BOOKS-1: ebooks, opened by foliate-js and drawn anew, and her voice to read them.
const bookFiles=createBookFiles(who.active.id);
const freeBooks=createCatalog();
const books=createBooks($("books"),{
  // LIBRARY-1: the list is here. Only a book that is pressed goes over the internet.
  library:childHere?null:{all:freeBooks.all,stop:()=>void nativeInvoke("library_stop").catch(()=>{}),async get(id,told){
    const progress=new globalThis.__TAURI__.core.Channel();progress.onmessage=({done,total})=>told(total>done?`${Math.round(done/total*100)}%`:`${(done/1e6).toFixed(1)} MB`);
    const file=await nativeInvoke("library_book",{id,onProgress:progress});return file instanceof ArrayBuffer?file:new Uint8Array(file).buffer;
  }},
  shelf:createShelf({storage:deviceStorage(),files:bookFiles}),own:!childHere,motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  classic:async id=>{const got=await fetch(`./vendor/books/${id}.epub`);if(!got.ok)throw new Error("This book is missing from this copy of Athena.");return got.arrayBuffer();},
  speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  quiet:()=>new Promise(done=>{const look=()=>speakingAloud()?setTimeout(look,150):done();setTimeout(look,150);}),
  ask:childHere?null:file=>{toChat();void attachDocument(file);},page:childHere?null:openPage,
});
bookAlong=createReadAlong({name:"read-along-book",scroller:books.scroller,speaking:()=>state.speechStream==="speaking",still:()=>reduceMotion.matches||document.documentElement.dataset.motion!=="running",heard:books.heard,telling(){
  const here=state.speechStream==="speaking"&&state.speechPlan?books.telling():null;
  return here?{...here,plan:state.speechPlan,place:neuralPlayer?.place()??null,grows:false}:null;
}});
$("nav-books").addEventListener("click",()=>{closeMenu();void books.library();});
// What no list names any more, such as after "delete everything", goes from the disk too.
setTimeout(()=>void books.tidy().catch(()=>{}),8000);
async function handleWordRequest(request,content,t,options={}){
  // WORDS-MORE-1: rhymes, syllables, plurals and the like. A child may ask those, but has no Dictionary page.
  if(!["meaning","like","against"].includes(request.want)){
    const more=await moreAnswer(request,wordBook,wordSounds,{child:childHere}).catch(()=>null);if(!more)return false;
    wordsView.hold(more.word??"");answerLocally(t,content,more.reply,childHere?"exact":"words",options);return true;
  }
  if(childHere)return false;
  let found=null;try{found=await wordBook.find(request.word);}catch{/* the file did not load: her model answers */}
  const reply=wordAnswer(request,found);if(!reply)return false;
  wordsView.hold(found.word);answerLocally(t,content,reply,"words",options);return true;
}
// LAW-1: the law in plain words. Only the search words on the page go out, never the question.
const documentPlain=doc=>doc.parts.map(part=>[part.heading,part.text].filter(Boolean).join("\n")).join("\n\n");
/** The words of a file somebody chose. */
const wordsOfFile=async file=>{if(file.size>DOCUMENT_LIMITS.bytes)throw new Error("This file is over 25 MB.");return documentPlain(await readDocument(file.name,new Uint8Array(await file.arrayBuffer()),{scans:createTextReader}));};
const law=pageLater(()=>import("./law-view.mjs"),({createLaw})=>createLaw($("law"),{
  storage:deviceStorage,native:nativeAvailable,permission:()=>state.toolPermissions["web-fetch"],feed:lawFeed,key:lawKeyCall,now:()=>new Date(),
  search:async words=>{const url=webSearchUrl(words);return searchHits((await webFetch({url})).text,url);},readPage:readWebPage,
  ask:askAside,stopAsking:stopAside,modelReady:()=>state.model.state==="ready",wait:ms=>new Promise(done=>setTimeout(done,ms)),
  speak:speakInView,autoSpeak:()=>state.voice.autoSpeak||talking(),hush:()=>{if(state.speechStream==="speaking")stopSpeech();},page:openPage,copy:copyText,
  read:wordsOfFile,
  saveWord:async(name,text)=>{const {makeFile}=await import("./studio-files.mjs"),made=documentFrom(text,name);if(!made)throw new Error("There is nothing to save yet.");return saveMadeFile(`${name}.docx`,await makeFile({...made,kind:"document"},"docx"));},
}));
$("nav-law").addEventListener("click",()=>{closeMenu();law.open();});
// PROMPTER-1: talking with her ends when the words begin to roll, or she would answer the speech. Her name still reaches her.
const promptable=file=>{const t=current();return lastScript(t?.messages,t?.document?documentPlain(t.document):"",file);};
const prompterView=pageLater(()=>import("./prompter-view.mjs"),({createPrompterView})=>createPrompterView($("prompter"),{storage:deviceStorage(),translate:inLanguage,last:()=>lastScript(current()?.messages),read:wordsOfFile,quiet(){stopTalking();stopMic();if(state.speechStream==="speaking")stopSpeech();}}),{rolling:false});
$("nav-prompter").addEventListener("click",()=>{closeMenu();prompterView.open();});
// LAW-TALK-1: what her last words about the law were about.
const lawAbout=new WeakMap();
async function handleLawRequest(request,content,t,options={}){
  if(screenInput(content).length)return false;
  if(!await awake(law,t))return true;
  const message={role:"assistant",content:"",mode:"athena",ts:new Date(),source:"law"};
  if(request.do==="contract"&&t.document)Object.assign(request,{text:documentPlain(t.document),name:t.document.name});
  message.content=law.open(request,{done:answer=>{message.content=answer;message.ts=new Date();persistConversations();renderAll();}});
  lawAbout.set(message,{topic:request.topic??topicOf(request.question??"")?.id??"",question:request.question??"",note:request.note,letter:request.letter});
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  return true;
}
// PDF-PAGES-1: files are opened, changed and signed in memory, and leave through the save window.
const pdfView=pageLater(()=>import("./pdf-view.mjs"),({createPdfView})=>createPdfView($("pdf"),{save:saveMadeFile,saveMany,word:file=>void writer.take(file),locale:LOCALE}),{takes:()=>true,pages:[],at:-1,state:{},isOpen:false});
$("nav-pdf").addEventListener("click",()=>{closeMenu();pdfView.open();});
// SCAN-PAPER-1: papers in front of the camera, or photos of them, become one clean PDF.
const scanView=pageLater(()=>import("./scan-view.mjs"),({createScanView})=>createScanView($("scan"),{work:unfinished("scan","athena.scan.v1"),save:saveMadeFile,phone:platform==="android",claimCamera:()=>hands.stop(),ask:file=>{toChat();void attachDocument(file);}}),{count:0,at:-1});
$("nav-scan").addEventListener("click",()=>{closeMenu();scanView.open();});
/** What her last answer wrote down or looked up, which is what "make that 15" means. */
const trackAbout=new WeakMap(),trackLately=()=>trackAbout.get(current()?.messages.at(-1))??null;
function handleTrackRequest(request,content,t,options={}){
  // "How much did we spend", with a receipt beside the Ask bar, is about the receipt.
  if(["ask","left","compare","usual","biggest","top","told"].includes(request.do)&&(t.document||t.photo&&!t.photo.message))return false;
  const now=new Date(),got=request.do==="told"?request.told:answerTrack(request,track,{now,screen:screenInput,lately:trackLately()});
  if(!got)return false;
  if(got.refused){rejectLocalCommand({reason:got.refused,reply:got.reply},t,options);return true;}
  state.aegisBlock=0;
  const message={role:"assistant",content:request.note?`${got.reply} ${request.note}`:got.reply,mode:"athena",ts:new Date(),source:"track"};
  if(got.lately)trackAbout.set(message,request.also?{...got.lately,...request.also}:got.lately);
  t.messages.push({role:"user",content,mode:"athena",ts:now},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();
  if(state.voice.autoSpeak||talking())startSpeechStream(message);
  renderAll();scrollToLatest();
  if(got.open)trackView.open(got.open);
  return true;
}
/** TRACK-REAL-1: the log, what was said before in this chat, and whether that was free talk. */
function logHere(raw){
  const messages=current()?.messages??[],last=messages.at(-1),hers=last?.role==="assistant"?last:null;
  return {book:track,lately:trackLately(),asks:messages.filter(m=>m.role==="user").slice(-12).map(m=>m.content),answer:hers?.content??"",source:hers?.source??"",talk:!!hers&&!hers.source,notes:state.memory.map(n=>n.text),raw};
}
/** COUNT-UP-1: what takes more than one step to count up, such as "gas and coffee since Christmas". */
const figuresTold=said=>{const told=answers.here?.logFigures(said,track,new Date(),{lately:trackLately()});return told?{do:"told",told}:null;};
/** The list her last answer was about, so "and eggs" goes on it. */
function listLately(){const last=current()?.messages.at(-1);return last?.source==="list"&&last.list&&lists.nameOf(last.list)?last.list:null;}
const answerAt=t=>t.messages.findLastIndex(m=>m.role==="assistant"&&!asides.has(m)&&!["list","reminder","memory","pc","cook","track"].includes(m.source));
/** "Add the ingredients", said a few sentences after the recipe: what it needs, or "". */
function dishNeeds(request,t){
  if(request.do!=="take"||request.which!=="ingredients"||request.about||/ingredients|zutaten|ingr[eé]di/i.test(t.messages[answerAt(t)]?.content??""))return "";
  const dish=recipeAmong(t.messages.slice(-30));return dish?`Ingredients:\n${dish.needs.map(need=>`- ${need}`).join("\n")}`:"";
}
/** LISTS-3: what her model has to write before the app can put it on a list, or null. */
function herFirst(request,t){
  if(request.do!=="take")return null;
  // A photo that was just added is what "these" means.
  const photo=t.photo&&!t.photo.message,at=answerAt(t),answer=t.messages[at]?.content??"",paper=request.from&&(t.photo??t.document);
  if(!photo&&!paper&&dishNeeds(request,t))return null;
  // What she read a moment ago is on the screen; only what she hasn't read yet she looks at again.
  const read=paper&&at>=paper.since?{question:t.messages[at-1]?.content,answer,food:request.food}:null,shop=request.list===SHOPPING;
  if(read&&shop&&readBefore(read).length)return null;
  if(read)request={...request,had:fromPaper(answer,{shop,food:request.food}).items};
  const ask=request.from?paper?shop?PAPER_WAY:"List every thing on it: only the names, and how many where it says so. No prices, totals or shop names.":"":photo?request.ask??"List what is in this photo.":askFirst(request,{answer,shopping:request.list===SHOPPING,todo:request.list===TODO});
  if(!ask)return null;
  const name=request.list?lists.nameOf(request.list):request.name||nameFor(ask)||"List";
  return {...request,which:"asked",ask,heading:request.list===SHOPPING?"Shopping list":name,...(request.list?{}:{name})};
}
/** What her answer held goes on the list, as a message of the app's own. */
function listFromAnswer(request,reply){
  const got=reply.cut?{reply:"That answer was cut off, so I put nothing on a list yet. Say “put that on my shopping list” if it is enough."}:answerList(request,lists,{screen:screenInput,answer:reply.content,question:request.ask});
  return got&&{role:"assistant",content:got.reply,mode:"athena",ts:new Date(),source:"list",...(got.list?{list:got.list}:{})};
}
function handleListRequest(request,content,t,options={}){
  const now=new Date(),at=answerAt(t);
  followed=null;
  // "Add the ingredients to my shopping list", two questions after the recipe.
  const needs=dishNeeds(request,t);
  const got=answerList(request,lists,{screen:screenInput,answer:needs||t.messages[at]?.content,question:t.messages[at-1]?.content,photos:!!state.model.vision,
    remind(set){const plan=planReminder(state.reminders,set,{findings:screenInput(set.text),now,whenClosed:""});if(!plan.ok)return plan.reply;state.reminders=plan.reminders;void persistReminders();return `I will remind you ${dueLabel(set.due,now)}.`;},
    also(){const due=remindersToday(dayRows({from:dayStart(now),to:dayStart(now,1)},now),now).slice(0,5).map(r=>`${r.text}, ${dueLabel(r.due,now)}`);return [due.length&&`I will also remind you: ${due.join("; ")}.`,childHere?"":agendaToday(now)].filter(Boolean).join(" ");}});
  if(!got)return false;
  if(got.refused){rejectLocalCommand({reason:got.refused,reply:got.reply},t,options);return true;}
  state.aegisBlock=0;
  // "Email Ann my shopping list": with an email account linked it lies in a letter to her, and goes out when Send is pressed.
  const letter=request.mail&&got.list&&mail.account&&nativeAvailable()?{subject:lists.nameOf(got.list),text:lists.open(got.list).map(i=>`- ${i.text}`).join("\n"),to:request.to??""}:null;
  if(letter?.text){answerLocally(t,content,"It is in a letter now. Look it over: nothing is sent until you press Send.","list",options);void mail.letter(letter);return true;}
  const message={role:"assistant",content:got.reply+(followed?followWords(followed,now):""),mode:"athena",ts:new Date(),source:"list",...(got.list?{list:got.list}:{}),...(got.asking?{asking:got.asking}:{}),...(got.list?{named:got.named??[]}:{}),...(got.back?{back:true}:{})};
  t.messages.push({role:"user",content,mode:"athena",ts:now},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();
  if(state.voice.autoSpeak||talking()||request.loud&&voiceAvailable())startSpeechStream(message);
  renderAll();scrollToLatest();
  if(got.open)listsView.open(got.list);
  return true;
}
/** TICK-2: tick what was said, and answer from the list. An earlier chat's list is named, with a way there. */
function tellTicks({head,reply,ticks,list,chat},content,t,options={}){
  const asked=list.message,now=new Date();
  for(const [n,done] of ticks)asked.content=tickTask(asked.content,n,done)??asked.content;
  if(ticks.length){written.delete(asked);standing.delete(asked);if(ticks.some(([,done])=>done))tones.play("keep");}
  const message={role:"assistant",content:[head.map(inLanguage).join(" "),reply].filter(Boolean).join("\n\n"),mode:"athena",ts:now,source:"ticks",...(chat===t?{}:{recalled:[{ts:asked.ts,text:chat.title,threadId:chat.id,message:asked}]})};
  t.messages.push({role:"user",content,mode:"athena",ts:now},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;state.aegisBlock=0;
  finishLater(message,message.content);
}
function finishLater(message,reply){
  message.content=reply;persistConversations();
  if(state.voice.autoSpeak||talking())startSpeechStream(message);
  renderAll();scrollToLatest();
}
function handleCalendarRequest(request,content,t,options={}){
  const message={role:"assistant",content:"One moment, I am reading your calendar.",mode:"athena",ts:new Date(),source:"calendar"};
  state.aegisBlock=0;t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  void calendarReply(request,message).catch(error=>`That did not work: ${troubleNext(error)}`).then(reply=>{if(reply)finishLater(message,reply);});
}
/** REMIND-DONE-1: her reminders in one stretch of time, those that repeat too. */
function dayRows(span,now){
  const repeats=state.routines.filter(r=>r.kind==="say").map(r=>({text:r.text,when:whenWords(r),times:nextTimes(r,now,Math.max(1,Math.min(200,r.times.length*(Math.ceil((span.to-now)/864e5)+1))))}));
  return dueRows(state.reminders,repeats,span,now);
}
const whenKept=text=>{const ask=whenOfThing(text,{open:state.reminders,repeats:state.routines.filter(r=>r.kind==="say")});return ask&&!parseCalendarAsk(text,new Date(),book.events())?ask:"";};
const doneSaid=text=>parseDoneAsk(text,{now:new Date(),open:state.reminders,repeats:state.routines.filter(r=>r.kind==="say"),lately:reminderLately()});
/** What is due, and the reminders of one day. What she told in the last day is read from the chats. */
function handleDueRequest(request,content,t,options={}){
  if(request.do==="due"){handleCalendarRequest(request,content,t,options);return;}
  const now=new Date(),rows=request.span?dayRows(request.span,now):[],ids=rows.map(r=>r.id).filter(Boolean);
  const told=request.do==="missed"?[...new Set([t,...state.threads.filter(each=>!isPrivate(each))])].flatMap(each=>each.messages).filter(m=>m.source==="reminder"&&m.role==="assistant"&&toldText(m.content)).map(m=>({text:toldText(m.content),at:new Date(m.ts),late:/while Athena was closed/.test(m.content)})):[];
  sayReminder(answerReminder(content,request.do==="missed"?missedReply(told,now):remindersReply(rows,request.span,now),ids.length?{kind:"listed",ids}:null,t,options));
}
/** Something is done: its reminder goes. True when it was answered here. */
function handleDone(done,content,t,options={}){
  if(done.action){handleMoveRequest(done,content,t,options);return true;}
  if(done.miss){
    // "Milk", with oat milk and almond milk on the list: the list asks which one.
    const near=nearItem(done.miss,listItems()),ask=near&&parseListAsk(`check off ${done.miss} from my ${lists.nameOf(near.list)} list`,null,lists);
    if(ask)return handleListRequest(ask,content,t,options);
    // What her own last answer speaks of is not for the lists.
    if(near||t.messages.findLast(m=>m.role==="assistant"&&!m.source)?.content?.toLowerCase().includes(done.miss.toLowerCase()))return false;
  }
  const reply=done.miss?missReply(done.miss,listItems()):done.over?`Good. ${done.over.length>1?"Those reminders are over":"That reminder is over"}: ${done.over.join("; ")}.`:`“${done.repeats.text}” comes ${whenWords(done.repeats)}, so it stays for next time. To end it, say “cancel my reminder to ${done.repeats.text}”.`;
  sayReminder(answerReminder(content,reply,null,t,options));return true;
}
/** What her last answer put on her own calendar, which is what "it" means next. */
const calendarAbout=new WeakMap(),calendarLately=()=>{const last=current()?.messages.at(-1);return entryOf(!last||last.source||calendarAbout.has(last)?last:answers.here?.spokenOf(current()));};
/** CAL-TALK-2: what her last answer changed on her own calendar, taken back with one press or "undo", and what she still asks for. */
const calendarBacks=new WeakMap(),calendarOpen=new WeakMap(),calendarBack=said=>{const back=calendarBacks.get(current()?.messages.at(-1));return back&&asksBack(said,back.kind)?{do:"back",back}:null;};
/** The answer to what she asked: when, which one, or whether to take them off. */
const calendarAnswer=said=>{const open=calendarOpen.get(current()?.messages.at(-1));return open?(open.pick||open.move||open.clear?completeChange:completeEntry)(open,said,new Date()):null;};
/** TIMES-REAL-2: "yoga is on tuesday this week", "actually it's next friday", "when is my next day off". */
const calendarReal=said=>language==="en"?answers.here?.calendarReal(said,new Date(),book.events(),book.own,calendarLately())??null:null;
/** REMIND-BEFORE-1: "remind me an hour before the dentist", by the calendar or by the hour that was said. */
const beforeNamed=said=>beforeThing(said,childHere?[]:book.events(),new Date(),childHere?null:calendarLately(),{taken:isLocalCommandText});
async function changeCalendar(ready,message){
  const rows=book.own,notes=state.reminders;await book.commit(ready);
  if(ready.place==="own")calendarBacks.set(message,{kind:ready.kind,event:ready.to??ready.event,rows:difference(rows,book.own),notes:difference(notes,state.reminders)});
}
/** " The first one is on Friday.", for something that comes back. */
const firstOf=(event,now)=>event.every?` The first one is ${dayName(event.start,now)}.`:"";
/** PLAN-TALK-1: "we're going camping this weekend" is written down, and it is something to talk about too. */
const lifeOf=(request,message)=>{const list=current()?.messages??[],said=request.told&&!childHere?list[list.indexOf(message)-1]:null,talk=said?.role==="user"?answers.here?.petNext(said.content,[]):"";return talk?`\n\n${talk}`:"";};
async function calendarReply(request,message){
  const now=new Date(),clashes=ready=>ready.clash.length?` That is at the same time as ${ready.clash.slice(0,3).map(e=>`${e.title}, ${timeWords(e)}`).join(", and ")}.`:"",wait=(change,say)=>{if(calendarWaiting)finishLater(calendarWaiting,"I left your calendar as it was.");calendar.ask(change);message.content=say;calendarWaiting=message;persistConversations();renderAll();return null;};
  if(request.do==="open"){calendar.open(request.day);return "Your calendar is open.";}
  if(request.do==="none")return "All right, your calendar stays as it was.";
  if(request.do==="told"){if(request.event?.source==="own")calendarAbout.set(message,request.event.id);return request.say;}
  if(request.do==="back"){
    const {kind,event,rows,notes,many}=request.back,was=book.own;book.takeBack(rows);
    if(notes.gone.length||notes.came.length){state.reminders=restored(state.reminders,notes).filter(r=>Date.parse(r.due)>now).sort((a,b)=>Date.parse(a.due)-Date.parse(b.due));void persistReminders();}
    if(many)return `Put back, ${many===2?"both":`all ${many}`}.`;
    const old=rows.gone[0]??event;if(kind!=="add")calendarAbout.set(message,old.id);
    if(kind!=="move")calendarBacks.set(message,{kind:kind==="add"?"drop":"add",event,rows:difference(was,book.own),notes:{gone:[],came:[]}});
    return kind==="add"?`It is off your calendar again: ${eventWords(event,now)}.`:`${kind==="drop"?"Put back":"Changed back"}. It is on your calendar: ${eventWords(old,now)}.`;
  }
  if(request.do==="add"){
    // "Add it to my calendar": what was said just before.
    if(isPronoun(request.title)){const list=current()?.messages??[],before=list.slice(0,Math.max(0,list.indexOf(message)-1)).findLast(m=>m.role==="user"),was=before&&entryBefore(before.content,now);request=was?{...was,when:request.when??was.when}:{...request,title:""};}
    if(!request.title){calendarOpen.set(message,{when:request.when});return request.when?"What should I call it?":"What should I put on your calendar? Say it like “dentist Friday at 3 pm”.";}
    if(!request.when){calendarOpen.set(message,{title:request.title,place:request.place});return `When is it? Say it like “Friday at 3 pm”.`;}
    const linked=book.target();if(linked)return wait({kind:"add",...request},`Is this right? I will put it in ${linked.name} when you press Add it.`);
    const ready=book.prepare({kind:"add",...request});if(ready.refused)return ready.refused;
    const there=book.own.find(e=>e.title.toLowerCase()===ready.to.title.toLowerCase()&&+e.start===+ready.to.start&&e.allDay===ready.to.allDay&&!e.every===!ready.to.every);
    if(there){calendarAbout.set(message,there.id);return `That is already on your calendar: ${eventWords(there,now)}.`;}
    await changeCalendar(ready,message);
    calendarAbout.set(message,ready.to.id);
    const hint=request.took?` You named no hour, so I took ${clockWords(ready.to.start)}. Say “at ${ready.to.start.getHours()%12+1}” if it is another one.`:lacksHour(ready.to)?" Say “at 3” to give it an hour.":"";
    return `${request.told?"I put it on your calendar":"It is on your calendar"}: ${eventWords(ready.to,now)}.${firstOf(ready.to,now)}${request.book?" I only wrote it down. Booking it with them is still up to you.":""}${hint}${clashes(ready)}${lifeOf(request,message)}`;
  }
  // "N every saturday after that", "only till june": the same event with a rule.
  if(request.do==="repeat"){
    const ready=book.prepare({kind:"move",event:request.event,when:request.when,every:request.every});if(ready.refused)return ready.refused;
    await changeCalendar(ready,message);calendarAbout.set(message,request.event.id);
    return `Changed. It is on your calendar: ${eventWords(ready.to,now)}.${firstOf(ready.to,now)}${clashes(ready)}`;
  }
  if(request.do==="again"){calendarAbout.set(message,request.event.id);return aboutReply([request.event],{tell:request.tell,what:request.event.title},now);}
  if(book.links.length)await book.refresh(request.span?.from,request.span?.to);
  const all=request.span?book.events(request.span.from,request.span.to):book.events(),missed=book.problems.length?`\n\nI could not read everything. ${book.problems.join(" ")}`:"";
  if(request.do==="due")return dueReply({rows:dayRows(request.span,now),events:childHere?null:all,bills:childHere?[]:billsDue(bills,request.span,now,LOCALE),todo:lists.open(TODO).map(i=>i.text),span:request.span,now})+missed;
  // FOLLOW-ON-1: one entry alone in her answer is what "it" means next.
  const alone=found=>{const seen=found.filter(e=>e.source==="own"&&!e.every);if(found.length===1&&seen.length)calendarAbout.set(message,seen[0].id);};
  if(request.do==="look"){
    alone(within(all,request.span.from,request.span.to));
    const due=dayRows(request.span,now).slice(0,20).map(r=>`${dueLabel(r.due,now)}, ${r.text}`);
    return lookReply(all,request.span,now)+(due.length>3?`\n\n**Reminders**\n\n${due.map(each=>`- ${each}`).join("\n")}`:due.length?`\n\nReminders: ${due.join("; ")}.`:"")+missed;
  }
  if(request.do==="free")alone(within(all,request.span.from,request.span.to).filter(e=>!e.allDay&&!e.free));
  if(request.do==="free")return freeReply(all,request.span,now,request.busy)+missed;
  // CAL-TALK-1: when, where, how long, the first of a day, and the hours nothing takes.
  if(request.do==="slots")return slotsReply(all,request.span,now)+missed;
  if(request.do==="edge")return edgeReply(all,request.span,request.last,now,request.all?dayRows(request.span,now):null)+missed;
  // CAL-HOUR-1: "my 3pm", when nothing starts then: what does, and a reminder that stands at that hour.
  const noHour=()=>{const {say,event}=hourReply(all,request,now),note=state.reminders.map(r=>({text:r.text,start:new Date(r.due)})).find(r=>r.start>now&&startsAt(r,request.at)&&(request.day?dayName(r.start,now)===dayName(request.day,now):/^to/.test(dayName(r.start,now))));if(event?.source==="own")calendarAbout.set(message,event.id);return `${say}${note?` There is a reminder ${dayName(note.start,now)} at that hour: ${note.text}.`:""}${missed}`;};
  if(request.do==="about"){const found=aboutEvents(all,request.what,now,request.day,request.span,request.at);if(!found.length&&request.at)return noHour();if(found[0]?.source==="own"&&found.every(e=>e.id===found[0].id))calendarAbout.set(message,found[0].id);return aboutReply(found,request,now)+missed;}
  if(request.do==="clear"){
    const {mine,theirs}=toClear(all,request,now),stay=theirs.length?`\n\n${theirs.map(e=>e.title).join(", ")}: from a calendar you linked. Take ${theirs.length>1?"those":"that"} off by name.`:"";
    if(!mine.length)return `Nothing ${theirs.length?"of my own ":""}is on your calendar ${request.span.label}.${stay}${missed}`;
    if(!request.sure){calendarOpen.set(message,{clear:{span:request.span,kind:request.kind},count:mine.length});return `${lookReply(mine,request.span,now)}\n\nShould I take ${mine.length>1?"them":"it"} off?${stay}${missed}`;}
    const rows=book.own,notes=state.reminders;for(const event of mine)await book.commit(book.prepare({kind:"drop",event}));
    calendarBacks.set(message,{kind:"drop",event:mine[0],rows:difference(rows,book.own),notes:difference(notes,state.reminders),...(mine.length>1?{many:mine.length}:{})});
    return `${mine.length>1?`${mine.length===2?"Both":`All ${mine.length}`} are`:`${mine[0].title} is`} off your calendar ${request.span.label}.${stay}`;
  }
  if(request.do==="lasttime")return lastTimeReply(request.event,now)+missed;
  if(request.do==="next"&&request.any){const week={from:now,to:new Date(+now+7*864e5)};return nextOfAll(all,dayRows(week,now),childHere?[]:billsDue(bills,week,now,LOCALE),now)+missed;}
  if(request.do==="next")return (request.tell?nextAbout(all,now,request.tell):nextReply(all,now))+missed;
  // The days of a row are one thing here: the next of them stands for it.
  const found=(request.event?[request.event]:request.do!=="find"&&!request.all?aboutEvents(all,request.what,now,request.day,request.span,request.at):findEvents(all,request.what,now,request.day)).filter((e,i,them)=>e.source!=="own"||them.findIndex(other=>other.id===e.id)===i),name=request.what||dayName(request.day??now,now);
  if(!found.length&&request.at)return noHour();
  if(!found.length)return aboutReply([],{tell:"when",what:request.what??"",day:request.day??null,span:request.span},now)+missed;
  if(request.do==="find")alone(found);
  if(request.do==="find")return found.slice(0,3).map(e=>e.every?`${eventWords({...e,one:false},now)}. The next one is ${dayName(e.start,now)}.`:`${eventWords(e,now)}.`).join(" ")+missed;
  if(found.length>1&&found[0].id.split("|")[2]!==found[1].id.split("|")[2]||found.length>1&&found[0].source==="own"){calendarOpen.set(message,{pick:found.slice(0,6),request:{...request,what:undefined,day:undefined,span:undefined,at:undefined}});return `I found more than one. Which do you mean?\n${found.slice(0,6).map(e=>`- ${eventWords(e,now)}`).join("\n")}`;}
  const event=found[0],fixed=fixedReason(event);if(fixed)return `${event.title} can't be changed here. ${fixed}`;
  if(request.do==="ask"){calendarOpen.set(message,{move:{event},whole:event.allDay,...(request.cant?{cant:true}:{})});return request.cant?`${eventWords(event,now)}. Tell me a new time and I will move it, or say “cancel it”.`:`When should it be? Now it is ${eventWords(event,now)}.`;}
  const named=request.do==="name",when=request.do==="drop"?null:named?{start:event.start,end:event.end,allDay:event.allDay}:request.when?movedTo(event,request.when):changedTime(event,request),words={title:request.title??event.title,place:request.place??event.place};
  if(request.do==="move"&&!when)return event.allDay?`${event.title} is there all day. Say “at 3” to give it an hour.`:"That would leave no time for it.";
  if(request.do==="move"&&+when.start===+event.start&&+when.end===+event.end&&when.allDay===event.allDay){if(event.source==="own")calendarAbout.set(message,event.id);return `That is how it is on your calendar: ${eventWords(event,now)}.`;}
  // CAL-TALK-3: her own calendar changes at once, and one press takes it back. A linked one, and one day of a row, wait for the card.
  if(event.source==="own"&&(!event.one||named||request.single)){
    const off=request.do==="drop",ready=book.prepare({kind:off?"drop":"move",event,when,...words,...(event.one&&!request.single?{all:true}:{})});if(ready.refused)return ready.refused;
    const lately=current()?.messages??[],again=off&&request.event===event&&!request.with&&calendarBacks.get(lately[lately.indexOf(message)-2])?.kind==="add";await changeCalendar(ready,message);if(!off)calendarAbout.set(message,request.single?ready.to.id:event.id);
    return off?`It is off your calendar${again?" again":""}: ${eventWords(event,now)}.${ready.also}${request.with&&madeWith(event.title)?" I only took it off here. Cancelling it with them is still up to you.":""}`:`Changed. It is on your calendar: ${eventWords(ready.to,now)}.${named?"":ready.also+clashes(ready)}${request.invited?` I only wrote it down. Telling ${request.invited} is still up to you.`:""}`;
  }
  if(request.do==="drop")return wait({kind:"drop",event,all:!!request.all},event.every?request.all?"Should I remove all of them? They stay until you press All of them.":"It repeats. Should I remove only this one, or all of them? Nothing is gone until you press one.":"Should I remove this? It stays until you press Remove it.");
  return wait({kind:"move",event,when,...words,all:!!event.every&&!request.day&&!request.at&&!!request.when?.timeOnly},"Is this the new time? It changes when you press Save the change.");
}
// MAIL-1: her answers about email. A letter is a stranger's words, so none of
// them join what the model reads in later turns, when it has its tools.
const withoutLetters=messages=>messages.some(m=>m.source==="mail")?messages.map(m=>m.source==="mail"&&m.role==="assistant"?{...m,content:"(I answered this from the owner's email. The letters themselves are not kept here.)"}:m):messages;
let mailWaiting=null;
const mail=createMailView($("mail"),{now:()=>new Date(),native:nativeAvailable,call:mailCall,ask:askAside,wait:ms=>new Promise(done=>setTimeout(done,ms)),modelReady:()=>state.model.state==="ready",canSpeak:voiceAvailable,speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  secret:text=>holdsSecret(text)||looksSecret(text),ownerName:()=>ownerNameFromNotes(state.memory)??"",known:who=>addressInNotes(who,state.memory.map(note=>note.text??note)),
  answered(done){const waiting=mailWaiting;mailWaiting=null;if(waiting)finishLater(waiting,done??"I did not send it.");}});
$("nav-mail").addEventListener("click",()=>{closeMenu();void mail.open();});
// MAIL-TALK-1: the letters her last answer showed, for "read the second one"
// and "tell him yes". Held in memory only, and only for the same account.
// With `before`, also a letter from up to three answers ago, marked as past: something else was said in between.
const mailAbout=new WeakMap(),mailLately=(before=false)=>{const said=current()?.messages.filter(m=>m.role==="assistant").slice(before?-4:-1).reverse()??[],at=said.findIndex(m=>mailAbout.has(m)),just=mailAbout.get(said[at]);return just&&just.account===mail.account?.id?{...just,past:at>0,texts:new Map(just.heads.flatMap((head,at)=>mailWords.has(mailKey(head))?[[at,mailWords.get(mailKey(head))]]:[]))}:null;};
// MAIL-REAL-1: what the letters just shown say, for "when is that" and "what's his number". In memory only, the newest forty.
const mailWords=new Map(),mailKey=head=>`${mail.account?.id}|${head.folder}|${head.uid}`;
async function mailText(head){const key=mailKey(head);if(!mailWords.has(key)){const letter=await mail.letterOf(head);mailWords.set(key,ownWords(letter.text));if(mailWords.size>40)mailWords.delete(mailWords.keys().next().value);}return mailWords.get(key);}
/** "Change noon to 2pm", "make it shorter", "send it", about the letter that was put away with "Not now". */
function draftTalk(said){
  const kept=mail.kept;if(!kept?.text||!/^I did not send it\.$/.test(current()?.messages.at(-1)?.content??""))return null;
  if(/^(?:(?:ok|okay|actually|wait|now|please)[, ]+)*(?:send it(?: now| anyway)?|open it(?: again)?|show (?:it|me)(?: again)?|(?:go )?back to it|i want to send it)[.! ]*$/i.test(said))return {do:"again",change:{}};
  const text=answers.here?.editText(said,kept.text);if(text&&text!==kept.text)return {do:"again",change:{text}};
  const how=answers.here?.mannerOf(said);if(how)return {do:"again",change:{text:"",brief:`${kept.brief||kept.text}. Write it ${how}.`}};
  return answers.here?.addsMore(said)?{do:"again",change:{text:"",brief:`${kept.brief||kept.text}. ${said}`}}:null;
}
/** Right after she read or listed letters: the one that is meant goes on to the calendar or the reminders, in the owner's words on the screen. */
let mailTurn=false;
async function handleMailReal(request,content,options={}){
  const t=current(),just=mailLately(true);if(!t)return;
  if(request.do!=="day"||!just){handleMailRequest(request,content,t,options);return;}
  const head=just.heads[request.pick.nth],got=await mailText(head).then(text=>answers.here.onward(request,head,text,new Date()),error=>({reply:`That did not work: ${troubleNext(error)}`}));
  if(current()!==t)return;
  if(got.reply){answerLocally(t,content,got.reply,"mail",options);mailAbout.set(t.messages.at(-1),just);return;}
  mailTurn=true;try{await sendInParts([got.turn],options);}finally{mailTurn=false;}const asked=t.messages.findLast(m=>m.role==="user"&&m.content===got.turn);if(asked){asked.content=content;persistConversations();renderAll();}
}
function handleMailRequest(request,content,t,options={}){
  const just=mailLately("pick" in request),answer=t.messages.findLast(m=>m.role==="assistant"&&!asides.has(m)),title=answer?answerName(t.messages,t.messages.indexOf(answer)):"";
  const message={role:"assistant",content:"One moment, I am looking at your email.",mode:"athena",ts:new Date(),source:"mail"};
  state.aegisBlock=0;t.messages.push({role:"user",content,mode:"athena",ts:new Date()},message);
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  void mailReply(request,message,{just,answer,title}).catch(error=>`That did not work: ${troubleNext(error)}`).then(reply=>{if(reply)finishLater(message,reply);});
}
async function mailReply(request,message,{just=null,answer=null,title=""}={}){
  const now=new Date(),show=text=>{message.content=text;persistConversations();renderAll();},about=(heads,at=null)=>{mailAbout.set(message,{heads,at,account:mail.account.id});void (async()=>{for(const head of at===null?heads.slice(0,5):[heads[at]])await mailText(head);})().catch(()=>{});};
  if(request.do==="cannot"){if(just)mailAbout.set(message,just);return CANNOT_WORDS[request.what];}
  if(!nativeAvailable())return "Email needs the installed Athena app.";
  if(request.do==="answer"){
    if(!answer||!String(answer.content).trim())return "There is no answer here yet that I could send.";
    if(answer.source==="mail")return CANNOT_WORDS.forward;
    void mail.letter({...letterFrom(answer.content,title),to:request.to});return mail.account?"My answer is in a letter now. Look it over: nothing is sent until you press Send.":"Link your email once, and my answer opens as a letter. Nothing is sent until you press Send.";
  }
  if(!mail.account){void mail.open();return "No email is linked yet. Pick your service and I will show you how.";}
  const wait=text=>{if(mailWaiting)finishLater(mailWaiting,"I did not send it.");show(text);mailWaiting=message;return null;};
  const reply=async head=>{wait("I am opening the answer. Nothing is sent until you press Send.");try{await mail.reply(head,request.brief);}catch(error){mailWaiting=null;throw error;}return null;};
  const read=async head=>{
    const letter=await mail.letterOf(head),own=ownWords(letter.text),line=headLine(head,now),quoted=text=>`${line}\n\n${text.replace(/([\\`*_[\]<>#|~])/g,"\\$1").replace(/https?:\/\/\S+/gi,"(a link)").replace(/^/gm,"> ")}`;
    if(!own)return `${line}\n\nIt has no words in it.`;
    if(own.length<=MAIL_LIMITS.quote)return quoted(own);
    if(request.full)return `${quoted(own.slice(0,MAIL_LIMITS.letter).trim())}${own.length>MAIL_LIMITS.letter||letter.cut?"\n\nIt goes on. Open Email to read the rest.":""}`;
    show(`${line}\n\nI am reading it.`);return `${line}\n\n${await mail.sumUp(letter,head)}`;
  };
  if(request.do==="open"){void mail.open();return "Your email is open.";}
  if(request.do==="again"){wait(request.change.text===""?"I am writing it again. Nothing is sent until you press Send.":"Here it is again. Nothing is sent until you press Send.");try{await mail.again(request.change);}catch(error){mailWaiting=null;throw error;}return null;}
  if(request.do==="markAll"){for(const head of just.heads)if(head.unread)await mail.mark(head,true);about(just.heads,just.at);return "These letters are marked as read.";}
  if(request.do==="look"){
    const found=new Map();for(const asked of request.from?[{from:request.from}]:request.words.map(words=>({words})))for(const head of (await mail.fetch(asked)).heads.slice(0,8))found.set(mailKey(head),head);
    const all=[...found.values()].sort((a,b)=>b.when-a.when).slice(0,8),hits=[];for(const head of all){const text=await mailText(head),near=answers.here.saysIt(request.said,text),said=near.length||!/^(?:where|has|did|is)/i.test(request.said)||request.label!=="package"?near:answers.here.saysIt("when does it arrive",text);if(said.length)hits.push({head,said});}
    if(!all.length)return `I find no letter about your ${request.label}.`;
    const hit=hits[0];if(!hit){about(all);return lettersWords({heads:all,shown:all},{do:"find",words:request.label},now);}
    about([hit.head],0);return `${headLine(hit.head,now)}\n\n${answers.here.quoteLine(hit.head,hit.said)}`;
  }
  if(request.do==="write"){wait(request.brief?"I am writing it. Nothing is sent until you press Send.":"Fill in the letter. Nothing is sent until you press Send.");try{await mail.write(request);}catch(error){mailWaiting=null;throw error;}return null;}
  // One of the letters just shown.
  if("pick" in request){
    if(!just)return "Which letter do you mean? Say who it is from.";
    const at=whichShown(request.pick,just),head=just.heads[at];
    if(!head){mailAbout.set(message,just);return at===-1?"Which one? Say “the first one”, or who it is from.":request.pick?.step?"There is no other letter that way.":"There is no such letter in what I showed you.";}
    about(just.heads,at);
    if(request.do==="ask"){const said=answers.here.saysIt(request.said,await mailText(head));return said.length?answers.here.quoteLine(head,said):answers.here.SILENT;}
    if(request.do==="who"){const from=head.from[0];return from?`${from.name?`${from.name}, `:""}${from.address}.`:"That letter names no sender.";}
    if(request.do==="mark"){await mail.mark(head,request.seen);return request.seen?"It is marked as read.":"It is marked as unread.";}
    if(request.do==="show"){void mail.show(head);return "Your email is open.";}
    return request.do==="reply"?reply(head):read(head);
  }
  if(request.do==="address"){
    const known=addressInNotes(request.who,state.memory.map(note=>note.text??note));if(known)return `I have ${known} for “${request.who}” in your notes.`;
    const found=mailPeople(request.who,(await mail.fetch({from:request.who})).heads.flatMap(h=>h.from)).slice(0,5);
    return found.length?`From your letters:\n${found.map(p=>`- ${p.name?`${p.name}, `:""}${p.address}`).join("\n")}`:`I found no address for “${request.who}” in your letters or notes.`;
  }
  const span=request.when?spanOf(request.when,now):null,known=request.from?addressInNotes(request.from,state.memory.map(note=>note.text??note)):"";
  const asked=request.from?{from:known||request.from}:request.words?{words:request.words}:request.newest?{}:span?{since:sinceText(span)}:{unread:true};
  const got=request.these?{heads:just?.heads??[],unread:0,more:false}:await mail.fetch(asked),heads=request.from?lettersFrom(known||request.from,got.heads):got.heads,shown=inSpan(heads,span).filter(h=>!request.fresh||h.unread);
  if(request.do==="reply"||request.do==="read"){
    if(!shown.length)return request.newest?"There is no letter in your inbox.":lettersWords({heads,shown},request,now);
    // Next to it stand the others from the same sender: "the previous email".
    about(shown,0);return request.do==="reply"?reply(shown[0]):read(shown[0]);
  }
  if(request.do==="sum"&&shown.length){
    const lines=[],few=shown.slice(0,MAIL_LIMITS.sum),rest=shown.length-few.length;about(few);
    for(const [i,head] of few.entries()){
      show(`${lines.join("\n")}\n\nReading ${i+1} of ${few.length}.`.trim());
      lines.push(`${few.length>1?`${i+1}.`:"-"} ${headLine(head,now)}: ${await mail.letterOf(head).then(letter=>mail.sumUp(letter,head)).catch(error=>`(not read: ${plainTrouble(error)})`)}`);
    }
    return `${lines.join("\n")}${rest?`\n\nThere ${rest===1?"is one more":`are ${got.more?"many":rest} more`}${span||request.these?"":" unread"}.`:""}`;
  }
  // With none that fits, the latest one is named, so "read it" is about that.
  // The server finds "rent" in "parents": of a few letters, those with the word itself.
  if(request.words&&shown.length>1&&shown.length<6&&request.do==="find"){const real=[];for(const head of shown){const text=`${head.subject} ${head.from[0]?.name??""} ${await mailText(head)}`.toLowerCase();if(request.words.toLowerCase().split(/\s+/).every(word=>new RegExp(`(?<![\\p{L}\\d])${word.replace(/[^\p{L}\d]/gu,".")}`,"u").test(text)))real.push(head);}if(real.length)shown.splice(0,shown.length,...real);}
  if(shown.length||request.from&&heads.length)about(shown.length?shown:heads.slice(0,1));
  return lettersWords({heads,shown,unread:got.unread,more:got.more},request.do==="sum"?{...request,do:"new"}:request,now);
}
/** Something about to start, said in the chat while the owner is here. */
function tellComing(){
  if(state.busy||childHere||!book.settings.lead)return;
  const now=Date.now(),lead=book.settings.lead*60000,coming=book.events(new Date(now),new Date(now+lead)).filter(e=>!e.allDay&&e.start>now&&!calendarTold.has(e.id+e.start.getTime()));
  for(const e of coming)calendarTold.add(e.id+e.start.getTime());
  if(!coming.length||!document.hasFocus())return;
  const t=current();if(!t)return;
  const message={role:"assistant",content:`Coming up: ${coming.map(e=>eventWords(e,new Date())).join("; ")}.`,mode:"athena",ts:new Date(),source:"calendar"};
  t.messages.push(message);persistConversations();if(state.voice.autoSpeak||talking())startSpeechStream(message);renderAll();scrollToLatest();
}
// HANDS-1: turn, zoom and open things with bare hands. The camera waits for
// "Turn on camera", and a request in chat only brings that question up.
const hands=createHands({badge:$("hands"),confirm:$("hands-confirm"),button:$("nav-hands")},{info,closeMenu:()=>closeMenu()});
function handleHandsRequest(request,content,t,options={}){
  const was=hands.on;
  if(request.on)hands.ask();else hands.stop();
  const reply=request.on?was?"Hand control is already on. Pinch to grab, and move to turn."
    :"Press Turn on camera when you are ready. Then hold up a hand and pinch to grab. The picture stays on this device."
    :was?"Hand control is off, and so is the camera.":"Hand control was already off.";
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},{role:"assistant",content:reply,mode:"athena",ts:new Date(),source:"hands"});
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
}
// DIAGRAM-1: a finished diagram in any answer is drawn where it stands.
const diagrams=createDiagrams({
  document,save:saveMadeFile,getComputedStyle:node=>getComputedStyle(node),copy:copyText,draft:draftFromView,speak:speakInView,
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  wait:ms=>new Promise(done=>setTimeout(done,ms)),
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
});
function renderAll(){renderThreads();renderPersona();renderMessages();renderGreeting();renderMemory();renderStatus();renderVoice();renderVoiceIn();renderVisionLook();renderReasoning();renderQuickReplies();renderToolPermissions();renderModels();renderShared();}
function closeMenu(restoreFocus=false){
  const wasOpen=body.classList.contains("menu-open");
  body.classList.remove("menu-open");
  el.menu.setAttribute("aria-expanded","false");

  el.backdrop.hidden=true;
  el.main.inert=false;
  if(wasOpen&&restoreFocus) el.menu.focus();
}
function selectConversation(thread){
  stopSpeech();
  if(state.editing)cancelEdit(false);
  leftChat();
  const previous=current();
  if(previous){
    previous.draft=el.prompt.value;if(unsent(previous))halfWritten=previous;
    previous.scrollTop=el.workspace.scrollTop;
    previous.followLatest=nearLatest();
    // "Ask anything about lease.txt" belongs to the chat that holds the file.
    if(previous!==thread&&(previous.document||previous.photo))info("");
  }
  state.selectedId=thread.id;
  el.prompt.value=thread.draft;
  renderAll();olympus.showTalk();
  if(thread.followLatest??true) scrollToLatest();
  else el.workspace.scrollTop=thread.scrollTop??0;
  updateLatestControl();
  const wasOpen=body.classList.contains("menu-open");
  closeMenu();
  if(wasOpen) $("conversation").focus({preventScroll:true});
}
// NO-SLIP-1: words half written in a chat with nothing in it. Recent chats shows only chats
// with something said in them, so "New chat" goes back to these instead of hiding them for good.
let halfWritten=null;
const unsent=t=>!!t&&!t.messages.length&&!!t.draft?.trim()&&state.threads.includes(t);
function openNewChat(){
  if(!state.editing)syncComposerDraft();
  const waits=[current(),halfWritten].find(unsent);
  if(!waits||state.pendingSend||state.busy)return newConversation();
  if(waits!==current())selectConversation(waits);
  el.prompt.focus({preventScroll:true});
}
function newConversation(focusPrompt=true){
  if(state.pendingSend||state.busy){info("She is still answering. Press Stop first, then start a new chat.");return;}
  const t={id:identity(),title:"New conversation",messages:[],draft:""};
  state.threads.unshift(t);
  selectConversation(t);
  if(focusPrompt) el.prompt.focus({preventScroll:true});
}
// APP-LOAD-FAST-1 (2026-12-10): while Qwen loads, readiness is checked
// often (one loopback /health call), so she is usable the moment the
// model is in memory instead of up to 2.3 s later. A message asked
// while she loads waits in the composer and sends itself when she is
// ready. It is never dropped silently: a failed load says so and
// leaves the draft in place.
const STARTING_POLL_MS=750,IDLE_POLL_MS=12000;
const BRAIN_RESTS_MS=14*60_000;
// Out of sight, but asked from the bar, or by the clock (STAY-READY-1), she goes on.
const unseen=()=>document.hidden&&!quickAsk.waits&&!stay.hidden;
function flushPendingSend(){
  if(!state.pendingSend||state.busy||unseen())return;
  if(!queuedDraftMatches()){cancelQueuedAsk();renderComposer();return;}
  if(state.model.state==="ready"){state.pendingSend=false;renderComposer();sendComposerMessage();}
  else if(state.model.state!=="starting"&&!state.startingModel){
    lostTurn=state.pendingSend;state.pendingSend=false;renderComposer();
    info("Her brain could not finish loading, so your message was not sent. It is still here to edit or send again.");
  }
}
// WHILE-ARRIVING-1: what she was asked before her brain was here, answered one by one, where it was asked.
const laterAsks=[];let laterTimer=0;
function answerLater(){
  const next=laterAsks[0];
  if(!next){clearInterval(laterTimer);laterTimer=0;return;}
  const t=next.thread,at=t.messages.indexOf(next.ask);
  if(at<0||!state.threads.includes(t)){laterAsks.shift();return;}
  if(state.model.state!=="ready"||state.startingModel||state.busy||state.pendingSend||state.editing||unseen()||current()!==t||document.querySelector("dialog[open]"))return;
  laterAsks.shift();
  t.messages.splice(at,2);const keepDraft=el.prompt.value;
  el.prompt.value=next.ask.content;void sendMessage({keepDraft});
}
async function refreshStatus(force=false){
  if(((unseen()||stay.resting)&&!force)||state.loading||state.startingModel||state.busy)return;
  state.loading=true;
  const thoughtOn=state.model.brain_on;
  try{state.model=await getQwenStatus();state.lastStatusAt=Date.now();}
  catch(error){state.model={...state.model,state:"error",description:String(error)};}
  finally{
    if(state.model.brain_on)leftPc="";else if(thoughtOn)leftPc=thoughtOn;
    if(state.model.brain_on!==thoughtOn)void share.look();
    state.loading=false;if(!wakeAgain())renderStatus();renderModels();prepareModel();
    clearTimeout(state.poll);
    state.poll=setTimeout(()=>void refreshStatus(),state.model.state==="starting"?STARTING_POLL_MS:IDLE_POLL_MS);
    flushPendingSend();
  }
}
// WAKE-SELF-1: her brain stopped by itself. She wakes it again, and the
// question that lost its answer goes out once more if it still stands there.
const selfWake=createSelfWake();
let lostTurn=null;
// The name of the PC that thought for this phone until it went out of reach.
let leftPc="";
const standsThere=lost=>!!lost&&lost.thread===current()&&lost.draft===el.prompt.value&&!state.editing&&!state.pendingSend;
function wakeAgain(){
  // Just after it ended, her brain can still look as if it were loading.
  // The question is kept until it is clear which of the two it is.
  if(state.busy||state.startingModel||state.model.state==="starting")return false;
  const lost=lostTurn;
  const left=leftPc;leftPc="";
  if(!nativeAvailable()||!selfWake.may(state.model,left)){
    // The brain on this phone was awake already: the question goes to it.
    if(left&&state.model.state==="ready"&&standsThere(lost)){lostTurn=null;state.pendingSend={thread:lost.thread,draft:lost.draft};info(wakeWords(state.model,false,left));return false;}
    // Still awake: then something else went wrong, and that is said.
    if(state.model.state==="ready"){lostTurn=null;if(lost?.message)failTurn(lost.message);}
    return false;
  }
  lostTurn=null;
  const again=standsThere(lost);
  if(again)state.pendingSend={thread:lost.thread,draft:lost.draft};
  info(wakeWords(state.model,again,left));
  void startModel().then(()=>{if(!again&&state.model.state==="ready")infoBriefly("She is awake again.");});
  return true;
}
const failTurn=message=>{state.turnError=message;info(plainTrouble(message)+" Your draft is ready to edit or send again.");};
/** "Wake her up" was pressed. A question she never answered goes out with it. */
function wakeHer(){
  if(firstRun?.needed()){void firstRun.open();return;}
  const lost=lostTurn;lostTurn=null;
  if(standsThere(lost)){state.pendingSend={thread:lost.thread,draft:lost.draft};info("She is waking up. Your message goes out as soon as she is awake.");}
  void startModel();
}
async function startModel(){
  if(state.model.state==="ready"||state.model.state==="starting"||state.loading||state.startingModel)return;
  state.startingModel=true;state.preparedFor="";stay.up();
  clearTimeout(state.poll);
  renderStatus();
  try{await stay.gone;state.model=await startQwen();}
  catch(error){state.model={...state.model,state:"error",description:String(error)};}
  finally{state.startingModel=false;renderStatus();}
  if(state.model.state==="error"){state.poll=setTimeout(()=>void refreshStatus(),IDLE_POLL_MS);flushPendingSend();}
  else await refreshStatus(true);
}
// QUICK-REPLY-1: once per loaded brain, get the small model and both
// sets of instructions ready, so the first answer does not wait for them.
// NOTES-STEADY-1, EARLIER-STEADY-1: the notes and earlier-chat lines that went with her last request. While a
// question needs no other, the same go again, so her model reads only what is new (ui/athena-memory.mjs).
let sentNotes=null,sentEarlier=[];
function prepareModel(){
  if(state.model.state!=="ready"){state.preparedFor="";return;}
  if(platform==="android"||!nativeAvailable()||state.busy||state.preparedFor===state.model.model)return;
  const brain=state.preparedFor=state.model.model;preparing=true;
  const {webTools,views,openTools}=toolOffers();
  const continuity={memory:sentNotes=memoryPromptNotes(state.memory,{keep:sentNotes}),moment:momentLabel(new Date())};
  prepareQwen(state.mode,state.reasoning.level,{tools:state.shared.length>0||state.writeShared.length>0||webTools||views||openTools,webTools,views,openTools,continuity,quick:state.quickReplies})
    .then(({quick,read})=>{
      if(state.preparedFor!==brain)return;
      state.quickHelper=quick;renderQuickReplies();
      // READ-ON-1: "hey" right after she opens stops the reading. It goes on once she has answered (refreshStatus), not at the next real question.
      if(!read)state.preparedFor="";
    })
    .catch(()=>{/* she still answers; the first answer is just slower */}).finally(()=>{preparing=false;});
}
// READ-TALK-1: an answer of the app, and hints that went with a question only once, are new to her brain at the next
// question. She reads the talk as it stands while nothing else goes on; a message sent meanwhile stops that.
let preparing=false,talkAt=0,talkRead="";
function readTalk(){
  clearTimeout(talkAt);if(!nativeAvailable())return;let tries=0;
  const look=()=>{
    if(state.busy||state.speaking||state.pendingSend||preparing||state.loading){talkAt=setTimeout(look,900);return;}
    const t=current(),m=t?.messages??[],now=`${state.model.model} ${t?.id} ${m.length} ${state.mode}`;
    if(state.model.state!=="ready"||m.at(-1)?.role!=="assistant"||t.document||t.skill||platform==="android"&&state.model.brain_on)return;
    if(talkRead===now){if(tries++<6)talkAt=setTimeout(look,900);return;}
    talkRead=now;preparing=true;
    const recap=validRecap(m,t.recap),earlier=state.mode==="athena"?sentEarlier.filter(s=>s.threadId!==t.id):[],{webTools,views,openTools}=platform==="android"?{}:toolOffers(),files=platform!=="android"&&state.shared.length+state.writeShared.length>0;
    const plan=prepareRecentMessages(m,"Hello.",{reserveTokens:(earlier.length?EARLIER_RESERVE_TOKENS:0)+(recap?RECAP_RESERVE_TOKENS:0),contextTokens:state.model.context_tokens});
    prepareQwen(state.mode,state.reasoning.level,{tools:files||!!(webTools||views||openTools),webTools,views,openTools,quick:state.quickReplies,messages:withCutEnd(plan.messages,m),
      continuity:{memory:memoryPromptNotes(state.memory,{query:m.findLast(one=>one.role==="user")?.content,context:m.slice(-8).map(one=>one.content),keep:sentNotes}),...(earlier.length?{earlier:earlier.map(s=>({date:statementDate(s.ts),text:s.text}))}:{}),moment:momentLabel(new Date()),...(recap?{recap:recap.text}:{})}})
      .catch(()=>{}).finally(()=>{preparing=false;});
  };
  talkAt=setTimeout(look,900);
}
// BRAIN-REST-1: after a quarter of an hour without a question her brain gives the graphics card's memory back to
// other programs (engine_cards.rs). The first letter, or the first sound of a voice, brings it back, so it is there
// with her instructions read before the question is.
function brainBack(){
  if(Date.now()-brainUsed<BRAIN_RESTS_MS||state.busy)return;
  brainUsed=Date.now();state.preparedFor="";prepareModel();
}
function renderQuickReplies(){
  $("quick-replies-row").hidden=platform==="android";
  $("quick-replies").checked=state.quickReplies;
  $("quick-replies-hint").textContent=quickRepliesHint({enabled:state.quickReplies,brain:state.model.model,helper:state.quickHelper});
}
async function restartForPhotos(){
  if(state.model.state!=="ready")return;
  if(answering()||jobThinking||state.recapping){info("Her photo file is ready. She can look at photos the next time you open Athena.");return;}
  info("Her photo file is ready. She is starting again so she can use it.");
  try{await stopQwen();state.model={...state.model,state:"not_installed"};}catch(error){info(plainTrouble(error));return;}
  await startModel();
}
// Explicit owner shortcuts only (ported from PR #176). Opening a dialog
// never approves a request; runner tools still go through manual review.
function openOwnerTool(content){
  const match=matchOwnerTool(content);
  if(!match)return false;
  const command=match[1].toLowerCase(),value=(match[2]||"").trim();
  const clearCommand=()=>{el.prompt.value="";scheduleDraftSave();renderComposer();};
  const runner={web:"web_fetch",weather:"get_weather"}[command];
  if(runner){
    const tool=READY_TOOLS.find(item=>item.runner===runner);
    if(!tool){info("This tool is unavailable in this build.");return true;}
    if(command==="web"&&value){
      let url;
      try{url=new URL(value);}catch{}
      if(!url||!/^https:\/\//i.test(value)||url.username||url.password||/[\s\\]/.test(value)||value.length>2048){
        info("Use /web followed by one HTTPS address without login details.");return true;
      }
    }
    if(command==="weather"&&(value.length>120||/[\r\n]/.test(value))){
      info("Use /weather followed by a US city and state.");return true;
    }
    if(!showManual(tool,value))info("A tool is still running.");
    else clearCommand();
  }else{
    if(value){info("Use /"+command+" by itself to open the picker.");return true;}
    const id={photos:"nav-photos",files:"nav-files",sessions:"find-conversations"}[command];
    const target=READY_TOOLS.some(item=>item.target===id)&&$(id);
    if(!target||target.disabled||target.hidden)info("This control is unavailable on this device.");
    else {clearCommand();target.click();}
  }
  return true;
}
/** Ask whatever is using the model quietly (a recap, a long job) to let go. */
async function freeModel(){
  if(!state.recapping&&!jobThinking)return;
  try{await cancelQwen();}catch{}
  try{await state.recapping;}catch{}
  try{await jobThinking;}catch{}
}
function matchOwnerTool(content){
  return /^\/(web|weather|photos|files|sessions)(?:\s+([\s\S]*))?$/i.exec(content);
}
// The tool families the owner's settings allow. Getting ready
// (prepareModel) and a real turn must agree, or the head start is lost.
function toolOffers(){
  return {webTools:!privacy.offline&&(state.toolPermissions["web-fetch"]!=="deny"||state.toolPermissions.weather!=="deny"),
    // World answers its own questions on the globe, so nothing opens over it.
    views:!worldAsking&&state.toolPermissions["show-view"]!=="deny",
    openTools:onPc()&&state.toolPermissions["app-open"]!=="deny"};
}
async function sendInParts(parts,{keepDraft}={}){
  for(const [index,part] of parts.entries()){
    const t=current(),count=t?.messages.length;
    if(!t)return;
    const left=parts.slice(index).join(" and "),ask=index?parseReminderCommand(part,new Date()):null;
    // REMIND-ASK-1: she asks for the time once her answer is said, not into the middle of it.
    if(ask?.action==="set"&&!ask.due||index&&parseRoutineCommand(part,new Date())?.reason==="which_day"){
      const wait=()=>current()===t&&(state.speaking||state.busy);
      while(wait())await new Promise(done=>setTimeout(done,200));
      if(current()!==t){t.draft||=left;return;}
      if(reminderLately()?.open){el.prompt.value=keepDraft??left;t.draft=el.prompt.value;renderComposer();return;}
      keepDraft??=el.prompt.value;
    }
    el.prompt.value=part;
    if(index===parts.length-1){await sendMessage(keepDraft===undefined?{}:{keepDraft});return;}
    await sendMessage();
    // She said why she could not. What is left waits in the Ask bar, this part
    // last, so a missing time can simply be added.
    if(current()!==t||t.messages.length===count){
      el.prompt.value=keepDraft??[...parts.slice(index+1),part].join(" and ");t.draft=el.prompt.value;renderComposer();return;
    }
  }
}
/** "Cancel that" while she still reads out what she set. A plain "stop" is for her voice alone. */
const takesBack=(text,aloud=false)=>(aloud?/\bcancel that\b/i:/\bcancel\b/i).test(text)&&(["set","moved"].includes(reminderLately()?.kind)||!!calendarLately()||!!routineLately());
const fromVoice=content=>spokenAsk!==null&&content===spokenAsk.trim();
/** Home, Explore, another page beside her, or out of the page on top. False when there is nothing to leave. */
function goThere(to,options={},back=false){
  const done=()=>{acted=true;el.prompt.value=options.keepDraft??"";syncComposerDraft();renderComposer();},open=()=>{const page=topDialog(document);return page?.classList.contains("who-door")?null:page;};
  if(to==="leave"){
    const page=open();
    // "Go back" with no page open is the way home.
    if(!page&&back){done();olympus.home();return true;}
    if(!page)return false;
    done();page.close();infoBriefly("Okay.");return true;
  }
  done();
  for(let page=open();page;page=open()){page.close();if(page.open)break;}
  if(to==="home")olympus.home();else if(to==="models")$("nav-model").click();else olympus.open(to);
  return true;
}
// VIEW-NEXT-1: "and y = 2x + 1", "how big is it", "and Tesla", "faster", "give me a hint", right after the page that showed it.
/** The button of a page, pressed by what was said. A game that was closed opens again where it was. */
const PRESSED={solitaire:["solitaire","sol",()=>solitaireView.open()],guess:["guess","guess",()=>guessView.open()],crossword:["crossword","cw",()=>crosswordView.open()],jigsaw:["jigsaw","jig",()=>jigsawView.open()],songbook:["songbook","sb",held=>songbookView.open(held?.song?{song:held.song}:{})],
  draw:["whiteboard","draw",()=>whiteboard.open()],prompter:["prompter","prm",()=>prompterView.open()],reps:["reps","reps",null],sheet:["sheet","sht",()=>sheetView.open()],graph:["graphs","graph",held=>graphs.open(held?.formula?held:undefined)],wallcal:["wallcal","wc",()=>wallcalView.open()],physics:["physics","physics",held=>physics.open(held??{})]};
async function pressHere(wish,source,held,tell){
  const [id,data,open]=PRESSED[source],root=$(id),find=name=>root.querySelector(`[data-${data}="${name}"]`),wait=ms=>new Promise(done=>setTimeout(done,ms)),shown=node=>!!node&&!node.disabled&&!node.hidden&&(source==="draw"||source==="sheet"||!node.closest("[hidden]")),silent=source==="songbook";
  if(!root.open){if(open)void open(held);else return wish.off?tell(wish.off,held,source,silent):false;for(let n=0;n<25&&!shown(find(wish.press));n++)await wait(100);}
  // On the page that rolls, the same two buttons stand a second time.
  const rolls=source==="prompter"&&root.dataset.page==="roll",node=find(rolls&&/^(?:slower|faster)$/.test(wish.press)?`roll${wish.press}`:rolls&&wish.press==="start"?"play":wish.press);
  const on=source==="prompter"&&wish.press==="play"?prompterView.rolling:(node?.getAttribute("aria-checked")??node?.getAttribute("aria-pressed"))==="true";
  if(wish.want===true||wish.want===false){if(source==="prompter"?on!==wish.want:!shown(node))return tell(wish.off||wish.say,held,source,silent);if(source!=="prompter"&&on===wish.want)return tell(wish.say,held,source,silent);}
  else if(wish.want==="off"){if(on)return tell(wish.say,held,source,silent);}
  else if(wish.want&&!node?.textContent.includes(wish.want))return tell(wish.off||wish.say,held,source,silent);
  if(!shown(node))return tell(wish.off||"That is not possible just now.",held,source,silent);
  // What the page itself says about it, such as "Letter 3 is A.", is the better answer.
  const line=find("said"),before=line?.textContent??"";node.click();await wait(0);const after=line?.textContent.trim()??"";
  return tell(after&&after!==before.trim()&&source!=="wallcal"&&!after.endsWith("…")?after:wish.say,held,source,silent);
}
// STAGE-TALK-1: what is said to the teleprompter and to the rep counter.
async function onStage(asked,content,source,held,tell,options){
  const {prompterTalk,repsTalk}=answers.here??{};if(source==="reps"){if(!repsView.state)return false;const now=repsTalk(asked,repsView.state);if(!now||typeof now==="string")return now||false;if(now.open){tell(`${now.name??""}${repsAnswer(now.open)}`,now.open);repsView.open(now.open);return true;}return now.press?pressHere(now,source,held??{},tell):tell(now.say,held);}
  const on={text:prompterView.text,pace:prompterView.pace,rolling:prompterView.rolling,where:prompterView.where,mirror:prompterView.mirror},now=prompterTalk?.(asked,on)??(content===asked?null:prompterTalk?.(content,on));if(!now)return false;
  if(now.press)return pressHere(now,source,held,tell);if(now.text){tell(now.say);prompterView.open({text:now.text});return true;}
  if(now.pace)prompterView.setTo(now.pace);if(now.adjust)prompterView.adjust(now.adjust);if(now.aloud){tell(now.say);if(!options.silent)speakInView(on.text);return true;}return tell(now.say);
}
// WATCH-TALK-1: a page to keep an eye on, asked for and talked about as people do.
let watchWords=null;
const watchTalks=()=>watchWords??=answers.here?.watchTalking({answerLocally,runner:watchRunner,view:watchView,page:url=>openPage(url),phone:platform==="android",finish:finishLater,
  when:date=>new Intl.DateTimeFormat(LOCALE,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(date)})??null;
/** "Check it now", "how often do you check": about the page she watches, the newest one. */
function watchSays(wish){
  const [watch]=watchRunner.watches;if(!wish)return "";
  if(!watch){const go=[...$("watch").querySelectorAll("button")].find(node=>node.textContent==="Watch it");if(wish.do==="begin"&&go){go.click();return "I'm watching it. I'll tell you when there is something new.";}return wish.do==="pause"||wish.do==="often"||wish.do==="look"?"I'm not watching it yet. Choose what to wait for and press Watch it.":"";}
  const name=watch.name,often={hour:"every hour",six:"every 6 hours",day:"once a day"};
  if(wish.do==="look"){if(watch.state==="paused")watchRunner.pause(watch.id,false);if(!watchRunner.lookNow(watch.id))return state.toolPermissions["web-fetch"]==="deny"?"Web access is set to Deny in Tool permissions. Turn it on first.":"I'm looking at a page right now already.";return `I'm looking at “${name}” now. If there is something new, I'll tell you here.`;}
  if(wish.do==="pause"){watchRunner.pause(watch.id,true);return `I stopped watching “${name}”. Say “keep watching it” and I go on.`;}
  if(wish.do==="resume"){watchRunner.pause(watch.id,false);return `I'm watching “${name}” again, ${often[watch.every]}.`;}
  if(wish.do==="often")return `I look at “${name}” ${often[watch.every]}, while Athena is running.${watch.state==="paused"?" Right now it is paused.":""}`;
  return "";
}
// STUDIO-REAL-1: what an answer about the work left open: a look just tried, a column just added, slides that were offered.
/** The Studio as people talk about it: studio-does.mjs, read with the answers. */
let studioWords=null;
const studioTalks=()=>studioWords??=answers.here?.studioTalking({state,studio,answers,$,get phone(){return platform==="android";},answerLocally,persistConversations,renderAll,handleStudioRequest,handleGraphRequest,mustBeQuiet,voiceAvailable,ownerNameFromNotes,saysYes,copyAnswer,printSheet,renderMarkdown,room:()=>documentBudget(historyTokenBudget(state.model.context_tokens),"")})??null;
const HAS_NEXT=new Set(["writer","movie","photos","pdf","scan","collage","studio","metronome","beats","sudoku","lesson","watch","tuner",...Object.keys(PRESSED)]);
// PLAY-REAL-1: the instruments, tuner, metronome, beats, practice page, recorder and songbook, talked to as people do.
// GAMES-REAL-1: chess, sudoku, solitaire, the crossword, the word game, the jigsaw, the wheel, coins and dice, talked to as people do.
// LEARN-REAL-1: flash cards answered aloud or typed, a lesson and the kids' corner, talked to as people do.
// BOOK-TALK-1: the book she reads and the free books she found, talked to as people do.
let playWords=null,gameWords=null,learnWords=null,wordWords=null,bookWords=null,makeWords=null,billWords=null,resumeWords=null,workoutWords=null,familyWords=null,passwordWords=null,movieWords=null;
// MAKE-REAL-1: posters, cards, QR codes, wall calendars and collages, talked to as people do.
const makeTalks=()=>makeWords??=answers.here?.makeTalking({$,answerLocally,urgent:words=>!!answers.here?.parseQuickRequest(words)?.urgent,awake,keepStep,owner:()=>ownerNameFromNotes(state.memory)??"",phone:()=>childHere?"":resume.now?.phone?.trim()??"",
  qrSaid:(m,{kind,fields})=>{const {password:_,...rest}=fields??{};qrLately.set(m,{kind,fields:rest});},calendarSaid:(m,{start,count})=>viewLately.set(m,{start,count}),
  views:{poster:posterView,cards:cardsView,qr:qrView,wallcal:wallcalView,get collage(){return collageView;}}})??null;
// BILL-REAL-1: an invoice or an estimate, filled in by talking about the job.
const passwordTalks=()=>passwordWords??=answers.here?.passwordTalking({answerLocally,view:passwordView,lately:passwordLately})??null;
/** MOVIE-REAL-1: the owner's videos, talked to as people do. */
const movieTalks=()=>movieWords??=answers.here?.movieTalking({answerLocally,view:movieView,offered:()=>pictures.offered(),missing:movieMissing,awake,urgent:words=>!!answers.here?.parseQuickRequest(words)?.urgent})??null;
const familyTalks=()=>familyWords??=answers.here?.familyTalking({answerLocally,family,view:familyView,lately:familyLately,locale:LOCALE,owner:()=>ownerNameFromNotes(state.memory)??"",urgent:words=>!!answers.here?.parseQuickRequest(words)?.urgent})??null;
const billTalks=()=>billWords??=answers.here?.billTalking({answerLocally,urgent:words=>!!answers.here?.parseQuickRequest(words)?.urgent,invoices,view:invoiceView,lately:invoiceLately,locale:LOCALE,words:inLanguage,listed:listedNames,owner:()=>ownerNameFromNotes(state.memory)??"",phone:()=>resume.now?.phone?.trim()??""})??null;
// WORK-REAL-1: the resume, filled in by telling about one's work.
const resumeTalks=()=>resumeWords??=answers.here?.resumeTalking({answerLocally,awake,urgent:words=>!!answers.here?.parseQuickRequest(words)?.urgent,resume,view:resumeView,lately:resumeLately,owner:()=>ownerNameFromNotes(state.memory)??""})??null;
const learnTalks=()=>learnWords??=answers.here?.learnTalking({$,answerLocally,awake,flash,views:{flash:flashView,lessons,kids:kidsView}})??null;
/** What an answer about the score left open: who is playing now, or a player she offered to add. */
const scoreLately=new WeakMap();
const wordTalks=()=>wordWords??=answers.here?.wordTalking({$,answerLocally,awake,book:wordBook,sounds:wordSounds,view:wordsView,child:()=>childHere})??null;
const gamesTalks=()=>gameWords??=answers.here?.gamesTalking({$,get phone(){return platform==="android";},answerLocally,awake,viewNext,pressHere,keepStep,handleChess:async(move,content,t,options)=>{await handleChessRequest(move,content,t,options);return true;},views:{chess,sudoku:sudokuView,solitaire:solitaireView,crossword:crosswordView,guess:guessView,jigsaw:jigsawView,wheel:wheelView,wheelItems:()=>wheel.items}})??null;
/** Chapters taken to the chat. A book is still the talk beside one, so "next chapter" is for the Library there too. */
const bookPapers=new WeakSet();let bookAsking=false;
const workoutTalks=()=>workoutWords??=answers.here?.workoutTalking({view:workoutView,track,child:childHere,answerLocally,spoken:()=>(state.voice.autoSpeak||talking())&&!mustBeQuiet()})??null;
const bookTalks=()=>bookWords??=answers.here?.bookTalking({books,heldOf:message=>viewLately.get(message),get voice(){return voiceAvailable();}})??null;
// GRAPH-TALK-1, BREATHE-TALK-1, BOARD-TALK-1: the graph, the breathing and the whiteboard, talked to as people do.
let viewWords=null;
const viewTalks=()=>viewWords??=answers.here?.viewsTalking({link:{answerLocally,mail,book,calendar,home,homeView,runner:linkRunner,linksView,addons,addonsView,share,root:$,phone:platform==="android"},make:{answerLocally,workshop,workshopView,siteRunner,sitesView,handleSiteRequest,ready:()=>state.model.state==="ready",held:()=>!!current()?.document||!!current()?.photo,phone:platform==="android"},smart:{home,answer:homeAnswer},lab:{answerLocally,awake,molecules,physics,places,coding:codingView,root:$,viewLately,phone:platform==="android",handleMoleculeRequest,handlePhysicsRequest,handlePlacesRequest},work:{answerLocally,awake,pulse,scan:scanView,root:$,page:url=>openPage(url),handlePulseRequest,phone:platform==="android"},answerLocally,awake,graphs,water,whiteboard,viewLately,graphAsked,keepStep,handleGraphRequest,handleWaterRequest,sky,solar,anatomy,law,skyAbout,lawAbout,handleSkyRequest,handleSolarRequest,handleBodyRequest,handleLawRequest,child:childHere,ownerName:()=>ownerNameFromNotes(state.memory),get paints(){return picturePart.ready?"ready":pictures.offered()?"later":"";}})??null;
const playTalks=()=>playWords??=answers.here?.playTalking({$,get phone(){return platform==="android";},answerLocally,handlePlayRequest,awake,instruments,metronome:metronomeView,tuner:tunerView,beats:beatsView,practice:practiceView,recorder,songbook:songbookView,recordings,pressHere,get sounds(){return music.player.playing;},tuneOf:last=>musicLately.get(last)?.tune?.id,spoken:last=>{const kept=recorderLately.get(last);return{spoken:!!kept?.id,listed:!!kept?.among};}})??null;
const DRAWING_KEPT="I'm saving it as a picture.";
/** The last drawing in an answer, as its text. */
const drawnIn=message=>[...String(message?.content??"").matchAll(/```mermaid\s*\n([\s\S]*?)```/g)].at(-1)?.[1]??"";
const hasNext=t=>{const last=t?.messages.at(-1);return last?.role==="assistant"&&(!!drawnIn(last)||viewLately.has(last)||skyAbout.has(last)||HAS_NEXT.has(last.source));};
/** @returns true when it was answered, a whole question for the readers after this one, or false */
const PDF_ON={sign:"Go to the page that needs your name, then press Sign.",fill:"Press Write, Today's date or Tick, then drag it to its place."};
/** PAPER-REAL-1: pages that lie open a few turns back, for a sentence that can only mean them. */
function pagesBack(said,t){
  if(!pdfView.pages.length||!/\b(?:pages? (?:number )?\d|(?:first|second|third|fourth|fifth|last|blank|empty|every|all|next|other) (?:\w+ )?pages?|my signature|the watermark|page numbers)\b/i.test(said))return null;
  return t?.messages.slice(-8).findLast(m=>m.role==="assistant"&&m.source==="pdf")??null;
}
/** The page with a photo or a PDF that lies open now, however it was opened. */
const paperInSight=()=>$("photo-dialog").open&&photos.has?{source:"photos"}:$("pdf").open&&pdfView.pages.length?{source:"pdf"}:null;
async function viewNext(asked,t,options,draft,meant=asked,back=null){
  // RUN-UP-1: "could you maybe make it brighter" is "make it brighter". TYPED-2: "make it prple" comes here again as it was meant.
  const content=plainOrder(meant),{pagesReal,photoReal,photoFacts}=answers.here??{};
  const last=back??t.messages.at(-1),held=viewLately.get(last);
  const tell=(words,keep,source=last.source,silent=false)=>{answerLocally(t,asked,words,source,silent?{...options,silent}:options);if(keep)viewLately.set(t.messages.at(-1),keep);return true;};
  // A page that was not read yet since she opened. Trouble with it is told, and the words stay in the field.
  const page={metronome:metronomeView,beats:beatsView,sudoku:sudokuView,graph:held?graphs:null,physics,solitaire:solitaireView,guess:guessView,crossword:crosswordView,jigsaw:jigsawView,songbook:songbookView,draw:whiteboard,prompter:prompterView,tuner:tunerView,reps:repsView,sheet:sheetView,wallcal:wallcalView,watch:watchView,pdf:pdfView,scan:scanView,collage:collageView,writer,movie:movieView}[last.source];
  if(page&&!await awake(page,t,draft))return true;
  if(last.source==="studio")return studioTalks()?.next(content,t,words=>tell(words,null))??false;
  // DIAGRAM-SAVE-1: "save it" under a drawing is that drawing.
  const drawing=drawnIn(last);if(drawing&&keepsDrawing(content)){tell(DRAWING_KEPT,held);void diagrams.save(drawing);return true;}
  // PAPER-TALK-1: the photo, the pages, the scan or the collage on its page.
  if(last.source==="photos"){
    const seen={region:navigator.language,many:photos.many,words:photos.words,toned:photos.toned};let wish=photos.many&&/\ball\b/i.test(content)?null:photoNext(content,seen);
    if(!wish&&photos.has){const real=photoReal?.(content,seen);if(real?.say)return tell(real.say);if(real?.ask)return tell(photoFacts(real.ask,await photos.facts()??{})||"I can't tell from this photo.");
      if(real?.all){const each=photoNext(real.all,seen);if(each?.fix&&!each.fix.cannot){const words=await photos.said({fix:{...each.fix,many:true}});if(words)return tell(`${words} Say “save all”, and the other photos get the same.`);}}
      wish=typeof real==="string"?photoNext(real,seen):real?.fix||real?.press?real:null;}
    wish??=photoNext(content,seen);
    if(!wish)return false;if(wish.fix?.cannot||wish.fix?.heic)return tell(fixAnswer(wish.fix));if(photos.has){const words=await photos.said(wish);if(words)return tell(words);}
    if(wish.press){tell("There is no photo open yet. Choose one first.");$("nav-photos").click();return true;}if(wish.fix){tell(fixAnswer(wish.fix,false));photos.fix(wish.fix);}else if(wish.hide){tell(faceAnswer(wish.hide,false));photos.hide(wish.hide);}else{tell(cutAnswer(false));photos.cut(wish.cut);}return true;
  }
  if(last.source==="pdf"){
    // PAPER-REAL-1: the same wish in the words people really use, or something only the page itself can answer.
    const count=pdfView.pages.length,here={count,at:count?pdfView.at:-1};let order=content,wish=pagesNext(content,here);
    if(!wish&&count){const real=pagesReal?.(content,pdfView.state);if(real?.say)return tell(real.say);if(real?.do)return tell(await pdfView.real(real));if(real){order=real;wish=pagesNext(real,here);}}
    if(wish)return tell(count||wish.do==="add"?pdfView.said(wish):(pdfView.open(),"There is no PDF open yet. Choose one first."));
    const more=count?pdfFollow(order)??(order===content?null:pdfFollow(content)):null;if(!more||more.task==="join"||more.task==="photos"||more.task==="")return false;const on=more.task==="sign"||more.task==="fill";tell(on?PDF_ON[more.task]:pdfAnswer(more.task,true));pdfView.open({...more,pages:/^(?:pages|pictures|hide)$/.test(more.task)?pdfPagesIn(order):[],on});return true;
  }
  if(last.source==="scan"){const count=scanView.count,look=scanLook(content),more=scanExtra(content),wish=look?{look}:more?{do:more}:pagesNext(content,{count,at:scanView.at});return !!wish&&tell(scanView.said(wish));}
  if(last.source==="writer"){const words=await writer.asked(content);return !!words&&tell(words);}
  if(last.source==="movie"&&pictures.offered()){const wish=movieNext(content);return !!wish&&tell(movieView.said(wish),null,"movie",true);}
  if(last.source==="collage"){const wish=collageNext(content,collageView.look);return !!wish&&tell(collageView.said(wish));}
  if(last.source==="metronome"){const was=metronomeView.bpm,now=metronomeView.asked(content);if(!now)return false;tell(now==="stop"?"Stopped.":metronomeAnswer(now),null,"metronome",true);if(now.bpm&&now.bpm!==was)keepStep(t,()=>metronomeAnswer(metronomeView.asked(`${was} bpm`)||{bpm:was}));return true;}
  if(last.source==="beats"){const now=beatsView.asked(content);return !!now&&tell(now==="stop"?"Stopped.":beatAnswer({limits:now.limits},now.beat),null,"beats",true);}
  if(last.source==="sudoku"){const wish=parseSudokuNext(content,{level:sudokuView.level});if(!wish)return false;if(wish.level){tell(sudokuAnswer(wish));sudokuView.open(wish);return true;}return tell(sudokuView.asked(wish)||sudokuAnswer());}
  if(last.source==="lesson"){const wish=lessonNext(content),words=wish&&lessons.asked(wish);return !!words&&tell(words);}
  if(last.source==="sheet"){const now=await sheetView.asked(content);if(now?.chart){$("sheet").close();await handleGraphRequest({numbers:now.chart},asked,t,options);return true;}if(now)return tell(now.say,null,"sheet");}
  if(held?.pie){const now=answers.here?.chartTalk(content,{typed:held.pie,look:"pie"});if(now?.look&&now.look!=="pie"){await handleGraphRequest({numbers:held.pie,look:now.look},asked,t,options);return true;}if(now)return now.typed&&answers.here.pieOf(now.typed)?tell(`${now.say}\n\n${answers.here.pieOf(now.typed)}`,{pie:now.typed}):tell(now.say,held);}
  if(held?.numbers){const now=graphs.asked(content);if(now?.look==="pie"){graphs.close();return tell(`${now.say}\n\n${answers.here.pieOf(now.numbers)}`,{pie:now.numbers},"pie");}if(now)return tell(now.say,held);}
  if(last.source==="sky"){const whole=skyNext(content,skyAbout.get(last));if(whole)return whole;}
  if(last.source==="watch"){const said=watchSays(watchNext(content));return !!said&&tell(said,null,"watch");}
  if(last.source==="guess"){const wish=guessNext(content,guessView.letters);if(wish?.give)return tell(`The word is ${guessView.word.toUpperCase()}.`);if(wish){tell(wish.word?`I put ${wish.word.toUpperCase()} in for you.`:wish.skip?"Here is another word.":"Here is a word of that length.");guessView.open(wish);return true;}}
  if(last.source==="crossword"){const wish=crosswordNext(content,crosswordView.kind,crosswordView.about);if(wish?.print&&platform==="android")return tell("Printing works on the PC.");if(wish){tell(crosswordAnswer(wish));crosswordView.open(wish);if(wish.topic||wish.add||wish.drop)keepStep(t,()=>crosswordView.back());return true;}}
  if(last.source==="jigsaw"){const wish=jigsawNext(content,jigsawView.count,jigsawView.sizes);if(wish){tell(wish.count?`${wish.count} pieces. Now choose a picture.`:"Choose another picture, or a photo of your own.");jigsawView.open(wish);return true;}}
  if(last.source==="tuner"){const wish=tunerNext(content);if(wish?.string)return tell("Just play it. I hear by myself which string it is.",null,"tuner",true);if(wish&&"listen" in wish){if(wish.listen!==tunerView.listening){if(!tunerView.isOpen)tunerView.open();$("tuner").querySelector('[data-tuner="listen"]').click();}return tell(wish.listen?"I'm listening.":"I stopped listening.",null,"tuner",true);}if(wish){tell(tunerAnswer(wish.open),null,"tuner",true);tunerView.open(wish.open);return true;}}
  if(last.source==="prompter"||last.source==="reps"&&!childHere){const now=await onStage(asked,content,last.source,held,tell,options);if(now)return now;}
  if(last.source==="reps"&&!childHere){const wish=repsNext(content,held);if(wish){tell(`${repsAnswer(wish.open)}${wish.sets?` That is one set. Say “again” for each of the other ${wish.sets-1}.`:""}`,wish.open);repsView.open(wish.open);return true;}}
  if(last.source==="wallcal"){const wish=wallcalNext(content,held);if(wish){tell(wallcalAnswer(wish,LOCALE),wish);wallcalView.open(wish);return true;}}
  if(last.source==="physics"){const wish=physicsNext(content,held);if(wish?.open){await handlePhysicsRequest(wish.open,asked,t,options);return true;}if(wish)return pressHere(wish,"physics",held,tell);}
  const drawn=last.source==="draw"?boardNext(content):null;if(drawn){await handleDrawRequest(drawn,asked,t,options);return true;}
  const press=pressNext(content,last.source);if(press)return pressHere(press,last.source,held,tell);
  if(!held)return false;
  if(last.source==="body"){const now=bodyNext(content,held,STOPS);if(now?.open){await handleBodyRequest(now.open,asked,t,options);return true;}return !!now&&tell(now.answer,held);}
  if(last.source==="world"){const now=worldNext(content,held);if(now?.command){await handleWorldRequest({action:"command",text:now.command,place:now.place},asked,t,options.keepDraft);return true;}return now?.ask??false;}
  if(last.source==="books"){const wish=booksNext(content,held),title=wish&&books.asked({...wish,id:held.id});return !!title&&tell(wish.pick&&!wish.aloud?`I'm opening “${title}”.`:wish.aloud?`Here is “${title}”. I'll read it to you.`:`Here is “${title}”.`,{read:true,id:wish.pick?undefined:held.id});}
  if(last.source==="solar"){const now=solarNext(content,held);if(now?.open){await handleSolarRequest(now.open,asked,t,options);return true;}return !!now&&tell(now.answer,{body:now.body});}
  if(last.source==="molecule"){const now=moleculeNext(content,held);if(now?.open){await handleMoleculeRequest(now.open,asked,t,options);return true;}return !!now&&tell(now.answer,{id:now.id});}
  if(last.source==="now"&&!childHere){const now=priceNext(content,held);return !!now&&(now.now?await handleNowRequest(now.now,asked,t,options):await handleMarketsRequest(now.markets,asked,t,options));}
  if(last.source==="graph"){const now=graphNext(content,held);if(now?.open){await handleGraphRequest(now.open,asked,t,options);return true;}if(now?.zoom){if(!graphs.isOpen)graphs.open(held);graphs.range(now.zoom);tell(now.zoom<1?"It shows more now.":"It is closer now.",held);graphAsked.set(t.messages.at(-1),graphAsked.get(last));keepStep(t,()=>{graphs.range(1/now.zoom);return now.zoom<1?"It is closer again.":"It shows more again.";},m=>{viewLately.set(m,held);graphAsked.set(m,graphAsked.get(last));});return true;}return !!now&&tell(now.answer,held);}
  if(last.source==="markets"&&!childHere){const now=marketsNext(content,held);return !!now&&await handleMarketsRequest(now,asked,t,options);}
  return false;
}
/** "What do I need to buy", under a recipe and with nothing on the shopping list yet, asks for what goes into it. */
const buysForRecipe=said=>/^\W*(?:and |so |ok |okay )*what (?:do|will) (?:i|we) (?:need|have) to (?:buy|get)(?: for (?:it|that|this))?[?.! ]*$/i.test(said)&&!lists.open(SHOPPING).length&&!!current()?.messages.at(-1)&&!!recipeAmong(current().messages.slice(-2));
async function sendMessage(options={}){
  const fromComposer=composerSend;composerSend=false;
  const draft=el.prompt.value;
  let content=draft.trim();
  if(!content||state.pendingSend)return;
  // A question from the key over other programs, or said aloud, waits in the message box.
  if(agreement.waiting()){agreement.open();return;}
  askedAt=Date.now();
  if(!answers.here&&!await haveAnswers(draft))return;
  const {WEB_OFF_SEEN,lookUpAsk,lookUpCall,searchWords,withWebOffHint}=answers.here;
  if(refusedLine){if(hintNow===refusedLine)info("");refusedLine="";}
  readTalk();bell.stop();if(justRung.length){justRung.splice(0);clocks.draw();}
  // "Next" and "stop", said while she shows someone around, are for the tour.
  if(tour?.hear(content)){el.prompt.value="";syncComposerDraft();renderComposer();return;}
  if(!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!options.cook&&!readsFound(content)&&toHerVoice(content)){acted=true;el.prompt.value=options.keepDraft??"";syncComposerDraft();renderComposer();return;}
  if(state.busy){if(fromComposer&&!state.editing&&!Object.keys(options).length)waitTurn(content,draft);return;}
  // "Stop" typed while she reads aloud is for her voice.
  // "Cancel that", said of the reminder or the event she just set, takes that away as well.
  if(fromComposer&&!state.editing&&speakingAloud()&&isStop(content)&&takesBack(content))stopSpeech();
  else if(fromComposer&&!state.editing&&speakingAloud()&&isStop(content)){
    el.prompt.value="";syncComposerDraft();renderComposer();
    // Her place is kept, so "go on" and the button under the answer read the rest.
    if(state.speechStream==="speaking"&&state.speechMessage)interruptSpeech("barge_in");else{stopSpeech();infoBriefly("Okay.");}
    return;
  }
  if(photoComing?.thread===current()&&photoComing){
    const photo=photoComing;info(photo.reads?"One moment, she is still reading the writing in the picture.":"One moment, she is still opening the photo.");
    await photo.done;
    // Refused, or the owner went on meanwhile: the words stay in the box.
    if(photo.refusal||current()!==photo.thread||el.prompt.value!==draft||state.busy||state.pendingSend)return;
  }
  if(fromComposer&&!state.editing&&!Object.keys(options).length&&openOwnerTool(content))return;
  // TYPED-1: her shortcuts read "wats the weather tmrw" as it was meant.
  let typed=asTyped(content),spelled=wellSpelled(content);let said=plainOrder(typed);if(language==="en")said=datesHeard(said);
  const heardAbroad=!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about?inEnglish(content)||(abroad?.goesOn(content,language,current()?.messages.at(-1)?.list===TODO?"todo":current()?.messages.at(-1)?.source,!!weatherAsked(current()))??""):"";
  // "Auf die Liste" is the list they were at; with none before, the one for the shop.
  const abroadAsk=current()?.messages.at(-1)?.source==="list"?heardAbroad:heardAbroad.replace(/^((?:add|take|what's on) .*?)the list$/,"$1my shopping list");
  const inWords=language==="en"||!!abroadAsk;   // the rules that go on in English may read it
  if(abroadAsk){said=spelled=typed=abroadAsk;if(!inEnglish(content)){if(wentOn.size>200)wentOn.clear();wentOn.set(content,abroadAsk);}}
  saidLast(current()?.messages.at(-1)?.content);
  // MEANT-1: "no, I meant 50", right after something worked out here, asks that again with 50 in it.
  const righted=language==="en"&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about?rightedAsk(said,quickHere(),answeredHere,ask=>!!parseQuickRequest(ask,new Date(),quickHere()?.ask??"",[])?.answer):null;
  if(righted?.answer){const qt=current();wholeAsk={said:content,ask:wholeAsk?.ask??"",wants:righted.wants};handleQuickRequest(righted,content,qt,options);return;}
  if(righted)said=righted;
  // MEANT-2: the same about a reminder, an appointment, a list, an expense, an invoice, a card or a flyer she just made.
  const stead=language==="en"&&!righted&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about?steadOf(said,current()?.messages.at(-1)?.source,{title:calendarLately()?.title}):"";
  if(stead)said=spelled=typed=stead;
  // NOTE-BACK-1: "undo that", right after she kept, changed or forgot a note.
  if(inWords&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&noteBefore.has(current()?.messages.at(-1))&&(NOTE_BACK.test(said)||/^Forgotten/.test(current().messages.at(-1).content)&&NOTE_KEEP.test(said))){handleMemoryCommand({action:"undo"},content,current(),options);return;}
  // NOTES-REAL-1: "start a note called packing tips" and its lines, "they changed it, its 5522 now", "I finished it, take it off", right after a note was read.
  const noteReal=language!=="en"||childHere||state.editing||options.replaceTail||options.restoreOnFailure||current()?.about||reminderLately()?.open?null:answers.here?.notesReal(said,{...notesHere(),journal:()=>!!answers.here.trackReal(said,logHere(content))});
  if(typeof noteReal==="string")said=spelled=typed=noteReal;
  else if(noteReal&&current()){handleMemoryCommand(noteReal,content,current(),options);return;}
  // MAIL-REAL-1: "next", "when is that", "put it on my calendar", right after she showed letters, and the letter that was put away unsent.
  const mailTalk=!mailTurn&&language==="en"&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about&&current()?.messages.at(-1)?.source==="mail"?(mailLately()?answers.here?.mailReal(said,{just:mailLately(),linked:true,early:true}):null)??draftTalk(said):null;
  if(mailTalk){await handleMailReal(mailTalk,content,options);return;}
  // NOW-REAL-1: what follows a score, a price or the headlines, and the same asked in everyday words.
  let lookFor="",lookNames="";
  const nowOn=language==="en"&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about&&!current()?.document&&!current()?.photo&&!reminderLately()?.open&&!screenInput(content).length?nowHeld(current()):null;
  const nowTalk=nowOn&&current()?(ways=>answers.here?.nowReal(said,ways)??(content!==said?answers.here?.nowReal(content,ways):null))({held:nowOn,told:()=>toldFacts(current()).map(fact=>fact.text).reverse()}):null;
  if(nowTalk?.say)said=spelled=typed=nowTalk.say;
  else if(nowTalk?.look){lookFor=nowTalk.look;lookNames=nowTalk.names??"";}
  else if(nowTalk){const done=await handleNowTalk(nowTalk,nowOn,content,current(),options);if(typeof done!=="string"){if(done)return;}else said=spelled=typed=done;}
  // UNDO-1: the same for what a page just did, step by step.
  const backStep=inWords&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&NOTE_BACK.test(said)?stepBack.get(current()?.messages.at(-1)):null;
  if(backStep){await takeStepBack(backStep,content,current(),options);return;}
  // TABLE-ASK-1: a table is in this chat, and the sentence asks for a sum, a count or a name in it. Everything else goes on to the other tools.
  const tableIn=language==="en"&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about&&!current()?.photo&&tableFile&&current()?.document?.sheets?current():null;
  if(tableIn){let told=null;try{told=tableFile.askFile(said,tableIn.document,{how:placeHere(),lately:tableLately.get(tableIn.messages.at(-1))??null});}catch(error){console.warn("table:",error);}
    if(told){answerLocally(tableIn,content,told.text,"table",options);if(told.wish)tableLately.set(tableIn.messages.at(-1),told.wish);return;}}
  // WHERE-TO-1: "um, can you go to my calendar?" is "open my calendar" for the readers below.
  const heard=fromVoice(content),goes=language==="en"&&!learnTalks()?.holds(content)&&!wordTalks()?.holds(content)&&!partyGames(said)&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about&&!(mail.account&&/^(?:(?:hey|ok|okay|athena|please|can you|could you)[, ]+)*check (?:on )?(?:my |the )?(?:e-?mails?|mail|inbox)[.! ]*$/i.test(said))?whereTo(said,{bare:!/\?\s*$/.test(current()?.messages.at(-1)?.content??"")&&(heard||!/^my notes\b/i.test(said)&&(/^my /i.test(said)||!current()?.messages.length&&!current()?.document&&!current()?.photo))}):null;
  if(goes?.do&&goThere(goes.do,options,heard&&/\bback\b/i.test(said)))return;
  // The device's own file window opens only for a press, so a voice gets the page with its buttons.
  const page=goes&&!childHere&&{Models:"models",...(heard?{Files:"files",Folders:"files"}:{})}[goes.name];
  if(page&&goThere(page,options))return;
  if(goes?.pc&&platform==="android"){const ct=current();if(ct){answerLocally(ct,content,PC_ONLY_WORDS,"access",options);return;}}
  // PLAIN-WISH-1: "I need to focus for 25 minutes" and "count down to New Year" name no tool, and one of them does it.
  const wishes=()=>language==="en"&&!goes?.ask&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about&&!current()?.photo&&!current()?.document?plainWish(said):"";
  // COME-BACK-1: "make an invitation for it" is first given the day it is for.
  const forIt=/ for (?:it|that|this)\W*$/i.test(said),wished=forIt?"":wishes();
  if(goes?.ask||wished)said=goes?.ask||wished;
  // THAT-SAID-1: "log that" and "remind me of that at 9", with the thing in the sentence before.
  const meant=inWords&&!goes?.ask&&!wished&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about&&!reminderLately()?.open?thatSaid(said,askedUpTo(current()?.messages??[]).reverse().map(inAsked),/^(?:invoice|resume)$/.test(current()?.messages.at(-1)?.source)?"":current()?.messages.at(-1)?.content)??(language==="en"?answers.here?.comeBack(said,trailHere(),{alarms:openReminders().filter(r=>isKind(r,"alarm")),reminders:openReminders()}):null):null;
  if(meant?.reply){const ct=current();if(ct){answerLocally(ct,content,meant.reply,"quick",options);return;}}
  if(meant?.say)said=/^when do i need to /i.test(meant.say)&&whenKept(meant.say)||meant.say;
  // PC-REAL-1: "how big is it", "only the PDFs", "no, that's not it", about the files she just found; "how many PDFs do I have".
  const filesHere=onPc()&&!childHere&&language==="en"&&!state.editing&&!Object.keys(options).some(key=>key!=="keepDraft")&&!current()?.about&&!current()?.document&&!current()?.photo&&!translatesText(content)&&!careNeeded(content,current()?.messages);
  const filesNow=filesHere?pcLately():null,real=(filesHere?answers.here?.pcReal(said,filesNow,new Date())??(content!==said?answers.here?.pcReal(content,filesNow,new Date()):null):null)??(filesHere?answers.here?.pcTalk(content,{here:filesNow,told:pcToldHere(),now:new Date()})??null:null),readFile=real?.read??null;
  if(real&&!readFile&&current()&&await handlePcReal(real,content,current(),options))return;
  // MADE-BEFORE-1: "open the flyer I made yesterday", "what was that sum we did", "continue where we left off".
  // "What did I write yesterday" is about the journal, when it has something of that day.
  const wrote=language==="en"&&!childHere&&/\bwhat did (?:i|we) (?:write|put|say)\b/i.test(said)&&!!answers.here?.trackReal(said,logHere(content));
  const madeWish=!readFile&&!wrote&&language==="en"&&inWords&&!goes?.do&&!meant&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about&&!current()?.document&&!current()?.photo?answers.here?.madeAsk(said):null;
  const madeThen=madeWish&&answers.here.madeReply(madeWish,{threads:state.threads,current:current()?.id,now:new Date(),kept:key=>deviceStorage()?.getItem(key)??null,keeps:state.keepConversations,private:m=>!!m.care||!!careNeeded(m.content)||screenInput(m.content).length>0});
  if(madeThen?.chat){const old=state.threads.find(each=>each.id===madeThen.chat);if(old){el.prompt.value="";syncComposerDraft();selectConversation(old);renderComposer();return;}}
  if(madeThen?.reply){const mt=current();if(mt){if(madeThen.source==="scores")scores.goOn();answerLocally(mt,content,madeThen.reply,madeThen.source,options);if(madeThen.open)$(madeThen.open)?.click();return;}}
  if(madeThen?.say)said=madeThen.say;
  if(forIt)said=wishes()||said;
  // REMIND-WHEN-1: "when do I call the dentist" and "when is trash day": a reminder says it, unless the calendar does.
  if(!meant?.say&&language==="en"&&/^\W*(?:\w+,? ){0,2}(?:when|what (?:time|day))\b/i.test(said)&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!childHere&&!current()?.about)said=whenKept(said)||said;
  else if(!meant?.say&&heard&&language==="en")said=withoutRunUp(said);
  // ASK-PART-1: "add this to my shopping list", said of marked words, is for her
  // lists. Anything else is a question about them, or a change to them.
  const marked=!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&current()?.about?.part?current().about.text:"";
  if(marked){
    const own=withPicked(content,marked);
    if(own){delete current().about;content=own;said=plainOrder(asTyped(own));}
    else current().about={text:marked,part:true,change:false,...readAsk(content,language)};
  }
  // ANOTHER-WAY-1: "go back to the first answer" turns to it.
  const answered=!state.editing&&!options.replaceTail&&!options.restoreOnFailure?current()?.messages.at(-1):null,turn=answered?parseTurnBack(said,answered):null;
  if(turn!==null){
    const same=!turnAnswer(answered,turn);
    el.prompt.value=options.keepDraft??"";syncComposerDraft();renderComposer();infoBriefly(same?"That is the answer on the screen.":"Here is that answer again.");
    if(!same&&answersAloud(state.mode))startSpeechStream(answered);
    return;
  }
  // SELECT-1: "make this friendlier", about text selected in another program. It
  // is for her model alone, and asking again brings the text back.
  const about=(state.editing?null:options.restoreOnFailure||options.replaceTail?(options.restoreOnFailure??current()?.messages.slice(options.replaceTail.index)??[]).find(m=>m.about)?.about:current()?.about)??null;
  // Her answer is the new text itself, or a letter in the owner's name.
  const rewrites=!!(about?.change||about?.reply);
  // An answer worked on is the answer, never a command.
  const reshape=options.reshape?{how:options.reshape,answer:options.restoreOnFailure.at(-1)}:null;
  if(about||reshape)said="";
  // CARE-1: before anything else, and without the model or the internet.
  const care=!state.editing&&!options.replaceTail&&!options.restoreOnFailure?careNeeded(options.shown??content,current()?.messages):"";
  if(care){const ct=current();if(ct){handleCare(care,options.shown??content,ct,options);return;}}
  // WHAT-NEXT-1: "what do I have to do now", the day after a death, is no question about the to-do list.
  const after=said&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about?answers.here?.heavyAfter(said,askedEarlier(current())):null;
  if(after){handleQuickRequest({answer:after,source:"",urgent:true},content,current(),options);return;}
  // STUDIO-REAL-1: "put my name on it", "swap slides 2 and 3", "what should I say on slide 2", "we need 50 boards", about the work in the Studio, and "5 slides on dogs".
  const freeTalk=language==="en"&&!about&&!reshape&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo&&current()&&!translatesText(content)&&!screenInput(content).length;
  // MOMENT-TALK-1: "how much is left" on a timer, "turn them all off", "take off the gas", "when is the next one", "remind me a week before", in the words the tools know.
  const moment=freeTalk?answers.here?.momentTalk(content,momentHere(),new Date())??null:null;
  if(moment?.drop){handleMoveRequest({action:"drop",among:moment.drop,choice:"all"},content,current(),options);return;}
  if(moment?.say){const mt=current();if(moment.source==="reminder")sayReminder(answerReminder(content,moment.say,reminderLately(mt),mt,options));else answerLocally(mt,content,moment.say,moment.source,options);return;}
  if(moment?.parts){
    const mt=current(),from=mt.messages.length;await sendInParts(moment.parts,options);
    // One wish that took two orders stands in the chat as one: what was said, and what came of it.
    if(moment.one&&mt.messages.length>from+2){const answer=mt.messages.at(-1);if(moment.both)answer.content=mt.messages.slice(from).filter(m=>m.role==="assistant").map(m=>String(m.content).replace(/ Reminders appear while Athena is open;.*$/s,"")).join("\n\n");mt.messages.splice(from+1,mt.messages.length-from-1,answer);mt.messages[from].content=content;persistConversations();renderAll();}
    return;}
  // The chat keeps the owner's own words: only what is read changes, and what her brain is asked.
  if(moment?.ask){options={...options,shown:options.shown??content};content=said=spelled=typed=moment.ask;}else if(moment?.as){keepsSaid(current(),moment.as,content);content=said=spelled=typed=moment.as;}else if(moment)said=spelled=typed=moment;
  // MOVIE-REAL-1: "trim the end", "about five seconds", "mute the second clip", "can I see it first", over a video, and "my video is too quiet".
  if(freeTalk&&!childHere&&await movieTalks()?.hear(content,said,current(),options,draft))return;
  // WATCH-TALK-1: "tell me when the price of this drops", "only under $50", "has it changed", "what are you watching".
  if(freeTalk&&!childHere&&watchTalks()?.hear(content,said,current(),options))return;
  // JOB-TALK-1: "how far are you", "start it", "stop it", "what did you find", "where did you get that", "also find out how long they last".
  if(freeTalk&&await jobTalks()?.hear(content,said,current(),options))return;
  const workSaid=freeTalk&&!childHere?studioTalks()?.hear(content,said,current(),options)??null:null;
  if(workSaid===true)return;if(workSaid)said=workSaid;
  // MAKE-REAL-1: "it's at 55 maple drive", "his name is tiger", "love from all of us", over something that is being made.
  let makeSaid=freeTalk&&!workSaid?makeTalks()?.hear(content,said,current(),options,draft)??null:null;if(makeSaid?.then)makeSaid=await makeSaid;
  if(makeSaid===true)return;if(makeSaid)said=spelled=typed=makeSaid;
  // FAMILY-REAL-1: "her husband is miguel", "they had three kids, me, ana and luis", "how is max related to me", while the family tree is spoken of, and "what is my cousin's son to me".
  if(freeTalk&&!childHere&&!workSaid&&!makeSaid&&await familyTalks()?.hear(content,said,current(),options))return;
  // PASSWORD-REAL-1: made by the app and never by her model, however it is asked for, and changed or copied by saying so.
  if(freeTalk&&!workSaid&&!makeSaid&&await passwordTalks()?.hear(content,said,current(),options))return;
  // MEETING-REAL-1: "I'm done" and "pause it" while the microphone is open for meeting notes, and "who has to do what", "rename it", "Bob did his" afterwards.
  if(freeTalk&&!childHere&&!workSaid&&!makeSaid&&meetingTalks()?.hear(content,said,current(),options))return;
  // ROUTINE-REAL-1: "set up a morning routine", then "weather and news", "at 7"; "stop the one on sunday", "did it run today", "every night back up my photos".
  if(freeTalk&&!workSaid&&!makeSaid&&routineTalks()?.hear(content,said,current(),options))return;
  // BILL-REAL-1: "45 dollars", "her name is mrs. alvarez", "she paid 50 already", over an invoice, and "I need to bill a customer for mowing her lawn".
  if(freeTalk&&!childHere&&!workSaid&&!makeSaid&&billTalks()?.hear(content,said,current(),options))return;
  // WORK-REAL-1: "I drove a truck for UPS for 10 years", "I know CPR", "what am I missing", over the resume, and "a resume for my daughter".
  if(freeTalk&&!childHere&&!workSaid&&!makeSaid){const workTold=resumeTalks()?.hear(content,said,current(),options,draft)??null;if(workTold&&await workTold)return;}
  // GRAPH-TALK-1, BREATHE-TALK-1, BOARD-TALK-1: "make it steeper", "slower", "write hello under it", "draw a red square".
  // SKY-TALK-1, PLANET-TALK-1, BODY-TALK-1, LAW-TALK-1: "do I need a telescope", "can people live there", "how big is it", "what if he doesn't".
  if(freeTalk&&!workSaid&&!makeSaid){const viewSaid=await viewTalks()?.hear(content,said,current(),options,draft);if(viewSaid===true)return;if(viewSaid)said=spelled=typed=viewSaid;}
  // GAMES-REAL-1: "you go first", "I'm stuck on 3 down", "draw three", "not Ben", over a game.
  let learnSaid=freeTalk&&!workSaid&&!makeSaid?learnTalks()?.hear(content,said,current(),options,draft)??null:null;if(learnSaid?.then)learnSaid=await learnSaid;
  if(learnSaid===true)return;if(learnSaid)said=spelled=typed=learnSaid;
  // WORD-REAL-1: "is funner a word", "swam or swum", "a shorter one", "and goose", about words and the Dictionary.
  let wordSaid=freeTalk&&!workSaid&&!makeSaid&&!learnSaid?wordTalks()?.hear(content,said,current(),options,draft)??null:null;if(wordSaid?.then)wordSaid=await wordSaid;
  if(wordSaid===true)return;if(wordSaid)said=spelled=typed=wordSaid;
  let gameSaid=freeTalk&&!workSaid&&!makeSaid&&!learnSaid&&!wordSaid?gamesTalks()?.hear(content,said,current(),options,draft)??null:null;if(gameSaid?.then)gameSaid=await gameSaid;
  if(gameSaid===true)return;if(gameSaid)said=spelled=typed=gameSaid;
  const playSaid=freeTalk&&!workSaid&&!makeSaid&&!learnSaid&&!wordSaid&&!gameSaid?playTalks()?.hear(content,said,current(),options)??null:null;
  if(playSaid===true)return;if(playSaid)said=spelled=typed=playSaid;
  // WORKOUT-TALK-1: "how do I do a squat", "no squats", "an hour workout", "what moves are in it", "write it down".
  const moveSaid=freeTalk&&!workSaid&&!makeSaid&&!learnSaid&&!wordSaid&&!gameSaid&&!playSaid?workoutTalks()?.hear(content,said,current(),options)??null:null;
  if(moveSaid===true)return;if(moveSaid)said=spelled=typed=moveSaid;
  // BOOK-TALK-1: "go to chapter 5", "stop after this chapter", "how much is left", "the one by Shelley", "do you have Dracula".
  const bookAt=current(),bookFree=freeTalk||!bookAsking&&language==="en"&&!about&&!reshape&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!!bookAt?.document&&bookPapers.has(bookAt.document)&&!bookAt.photo;bookAsking=false;
  const bookSaid=bookFree&&!workSaid&&!makeSaid&&!learnSaid&&!wordSaid&&!gameSaid&&!playSaid&&!moveSaid?await bookTalks()?.hear(content,said,bookAt.messages.at(-1),childHere)??null:null;
  if(bookSaid?.ask){await attachDocument(bookSaid.ask);if(current()===bookAt&&bookAt.document?.name===bookSaid.ask.name){bookPapers.add(bookAt.document);el.prompt.value=content;bookAsking=true;await sendMessage(options);}return;}
  if(bookSaid?.say)said=spelled=typed=bookSaid.say;
  else if(bookSaid){answerLocally(bookAt,content,bookSaid.words,"books",options);if(bookSaid.held)viewLately.set(bookAt.messages.at(-1),bookSaid.held);bookSaid.after?.();return;}
  // MAP-REAL-1: "the second one", "is it open", "by car", "I'm at Union Station", and "yes, download it", right after Maps answered.
  const mapHeld=freeTalk&&!childHere&&!workSaid&&!gameSaid&&!playSaid&&!moveSaid?mapLately.get(current().messages.at(-1)):null;
  const mapSaid=mapHeld?await mapTalks()?.next(content,said,mapHeld)??null:null;
  if(mapSaid?.look){lookFor=mapSaid.look;said=spelled=typed=`search the web for ${lookFor}`;}
  else if(mapSaid){const pt=current();answerLocally(pt,content,mapSaid.words,"map",options);if(mapSaid.held)mapLately.set(pt.messages.at(-1),mapSaid.held);return;}
  // With a map on this device, "where am I" is the spot it counts from.
  const mapSpot=freeTalk&&!childHere&&!mapSaid&&streets.saved?mapTalks()?.first(said,{saved:true,areas:streets.names}):null;
  if(["where","forget"].includes(mapSpot?.action)){const pt=current(),told=await mapTalks().alone(mapSpot);answerLocally(pt,content,told.words,"map",options);if(told.held)mapLately.set(pt.messages.at(-1),told.held);return;}
  // TONGUE-REAL-1: "how do I tell him his car is in my way", "and please?", "say it more politely": words in another language, and nothing else.
  const earlierAsks=[...translatorTongue(current()?.messages.at(-1)),...askedUpTo(current()?.messages??[])],tongueFree=!about&&!reshape&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&(!current()?.photo||!!current().photo.message);
  const wordsWanted=tongueFree&&!translatesText(content)?answers.here?.wordsAsked(content,earlierAsks)??null:null;
  // SAY-ALOUD-1: "read this to me: ..." is read as it stands, and nobody answers it.
  const aloud=!readFile&&!wordsWanted&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.about?parseSayAloud(content):"";
  if(aloud){const at=current();if(at){
    answerLocally(at,content,aloud,undefined,{...options,silent:true});const m=at.messages.at(-1);
    // Word for word, also where one of her own lines has a translation.
    if(m.content!==aloud){m.content=aloud;persistConversations();renderAll();}
    if(!mustBeQuiet())startSpeechStream(m);return;
  }}
  // "My neighbor only speaks Spanish", "I need a translator", "which languages do you speak", "translate my shopping list to Spanish".
  let tongueTalk=tongueFree&&!wordsWanted&&!translatesText(content)&&language==="en"?answers.here?.tongueTalk(content,earlierAsks,tongueHere()):null,tongueText="";
  if(tongueTalk&&current()){
    const at=current();if(tongueTalk.pair){await handleTranslateRequest({pair:namedIn(tongueTalk.pair.join(" "))},content,at,options);return;}
    if(tongueTalk.reply){await learnTongues();answerLocally(at,content,answers.here.tongueTalk(content,earlierAsks,tongueHere())?.reply??tongueTalk.reply,"",options);return;}
    if(tongueTalk.list){const list=lists.find(tongueTalk.list),{reply,ask}=answers.here.listIn(tongueTalk,list?lists.open(list).map(item=>item.text):null);if(reply){answerLocally(at,content,reply,"",options);return;}tongueText=ask;said="";}
    if(tongueTalk.rewrite){tongueText=tongueTalk.rewrite;said="";}
  }
  // TRANSLATE-CHAT-1: "translate this to Spanish: remind me tomorrow at 9". Nothing below may read the text as said to her.
  const toTranslate=!about&&!reshape&&!options.replaceTail&&!options.restoreOnFailure&&(!current()?.photo||!!current().photo.message)&&(!!wordsWanted||!!tongueText||translatesText(content));
  if(toTranslate){
    const at=current(),knows=tongueText?parseSayInRequest(tongueText):wordsWanted?parseSayInRequest(content,earlierAsks)??parseSayInRequest(righted||content,earlierAsks):parseSayInRequest(righted||content);if(at&&knows){await learnTongues();handleQuickRequest({answer:knows.answer,source:"sayin"},content,at,options);return;}
    // GREETINGS-1: "translate merry christmas grandma we miss you to spanish" is one she has by heart.
    const byHeart=at&&language==="en"?answers.here?.greeting(tongueText||content):null;if(byHeart){handleQuickRequest({answer:byHeart,source:""},content,at,options);return;}
    said="";
  }
  // LETTER-REAL-1: "my name is Dana", "change grandma to nana", "less formal", about the letter she wrote in this chat; "how do I link my email".
  const lettersAsked=language==="en"&&!state.editing&&!options.restoreOnFailure&&!about&&!reshape&&!toTranslate&&!options.cook&&!current()?.photo&&!current()?.document,letterTalk=lettersAsked?answers.here?.letterReal(said,{messages:(options.replaceTail?current()?.messages.slice(0,options.replaceTail.index):current()?.messages)??[],now:Date.now(),linked:!!mail.account,mail:!!mailLately()||childHere,owner:ownerNameFromNotes(state.memory)??"",raw:content}):null;
  if(letterTalk?.link&&!childHere&&current()){handleMailRequest({do:"open"},content,current(),options);return;}
  if(letterTalk?.reply&&!options.replaceTail&&current()){answerLocally(current(),content,letterTalk.reply,letterTalk.source??"",options);if(letterTalk.aside)asides.add(current().messages.at(-1));return;}
  // MUSIC-REAL-1: "turn it down, I'm on the phone", "I can't sleep, play something", "then play Hurt", "add ten more minutes".
  const musicSaid=gameSaid||learnSaid||wordSaid||about||reshape||toTranslate||language!=="en"||state.editing||options.replaceTail||options.restoreOnFailure||reminderLately()?.open||current()?.document||current()?.photo?null:answers.here?.musicReal(said,musicHere())??(content!==said?answers.here?.musicReal(content,musicHere()):null);
  if(typeof musicSaid==="string")said=musicSaid;
  else if(musicSaid&&current()){handleMusicRequest(musicSaid,content,current(),options);return;}
  // WRITE-ABOUT-1: "the heater is broken", right after she asked what the text to the landlord should say, and "since monday" after that.
  const writing=language==="en"&&!state.editing&&!about&&!reshape&&!toTranslate&&!options.cook&&!current()?.photo&&!current()?.document?letterTalk?.order?letterTalk:letterTalk?.card?null:aboutTheText(content,options.replaceTail?current()?.messages.slice(0,options.replaceTail.index):current()?.messages):null;
  if(writing?.reply&&!options.replaceTail){const at=current();if(at){answerLocally(at,content,writing.reply,"",options);return;}}
  // "Write a cover letter for it": out of what the resume says. With her model alone: no tool and no search gets to see it.
  const workOrder=freeTalk&&!childHere?resumeTalks()?.order(content,current())??"":"";
  if(workOrder||writing?.order){options={...options,shown:options.shown??content,...(workOrder&&{ownOnly:true})};content=spelled=typed=workOrder||writing.order;said="";}
  if(!state.editing&&!options.replaceTail&&!options.restoreOnFailure){
    const target=openByName(said,READY_TOOLS),ct=current(),button=target&&$(target);
    if(ct&&(target==="settings"||target==="explore")){answerLocally(ct,content,target==="settings"?"Settings are open.":"That is open.","access",options);olympus.open(target);return;}
    if(ct&&button&&!button.disabled){openNamed(button,line=>answerLocally(ct,content,line??"That is open.","access",options));return;}
  }
  if(!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&parseTourRequest(said)){const ct=current();if(ct){answerLocally(ct,content,"Of course. Here is the way around.",undefined,options);closeMenu();tour.start();return;}}
  // READ-CODE-1: "scan this QR code". With a photo in the chat, or the screen, she says what it holds.
  const codeRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseCodeRequest(said)??parseCodeRequest(content):null;
  if(codeRequest){
    const ct=current();if(!ct||readingCode)return;
    let got=null,problem="";readingCode=true;
    try{
      const file=codeRequest.from==="screen"&&onPc()?await pictureOfScreen():!codeRequest.from&&ct.photo?wholePhoto(ct.photo):null;
      if(file)got=await qrView.examine(file);
    }catch(error){problem=plainTrouble(error);}
    finally{readingCode=false;}
    if(current()!==ct||el.prompt.value!==draft){got?.picture.close();return;}
    // Nothing the code holds goes into the chat: it may be a password, or a stranger's words.
    answerLocally(ct,content,problem||codeAnswer(got?.found),"qr",options);qrView.read(got);return;
  }
  // QR-CODE-1: read from the owner's own letters, for an address or a password has no typing mistakes.
  // The chat keeps the sentence without the password.
  // ADDON-NAME-1: an add-on is opened by its own name before a tool takes the words ("open the focus timer", "open quick flash cards").
  const addonNamed=!about&&said&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.photo&&addons.installed.length?parseAddonRequest(said,addons.installed):null;
  if(addonNamed?.action==="open"&&said.toLowerCase().includes(addons.find(addonNamed.id).name.toLowerCase())&&current()&&handleAddonRequest(addonNamed,content,current(),options))return;
  const pageNext=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo;
  const qrRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?(moment?null:parseQrRequest(content))??parseQrRequest(said):null;
  // A sentence such as "when does it set" comes back whole, for the readers below.
  // The photo or the PDF in the chat may lie on its page by now: what comes next is said of that page.
  // One that was added just now is not on the page yet: "rotate it" is about that one.
  const paperNew=[current()?.photo??current()?.document,pdfHeld.get(current())].some(each=>each?.since===current()?.messages.length),paperOn=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!!current(),paperNext=paperOn&&!paperNew&&/^(?:pdf|photos|scan)$/.test(current().messages.at(-1)?.source??""),pagesAgo=paperOn&&!paperNext&&!paperNew?paperInSight()??pagesBack(said,current()):null;
  const nextOn=(pageNext||paperNext)&&hasNext(current())&&!screenInput(content).length,viewed=nextOn&&(await viewNext(content,current(),options,draft,spelled)||typed!==spelled&&await viewNext(content,current(),options,draft,typed));if(viewed===true)return;if(viewed)said=viewed;
  if(pagesAgo&&!screenInput(content).length&&await viewNext(content,current(),options,draft,spelled,pagesAgo)===true)return;
  // PAPER-REAL-1: photos and PDFs as people ask for them, in words the readers below know.
  const paperSaid=paperOn&&language==="en"&&!current().document?answers.here?.paperAlone(said,{photo:!!current().photo}):paperOn&&language==="en"&&pdfHere(current())?answers.here?.pdfAlone(said):null;
  if(typeof paperSaid==="string")said=paperSaid;
  else if(paperSaid?.say){answerLocally(current(),content,paperSaid.say,"",options);return;}
  else if(paperSaid?.ask){
    const at=current(),photo=at.photo;if(!photo){answerLocally(at,content,"Choose the photo, then ask me once more.","photos",options);$("nav-photos").click();return;}
    const known=isWhole(photo),facts=known?await photos.facts(wholePhoto(photo)):null;if(current()!==at||el.prompt.value!==draft)return;
    answerLocally(at,content,facts&&answers.here.photoFacts(paperSaid.ask,facts)||"The chat keeps only a smaller copy of this photo. Choose the photo once more, then ask me.","",options);return;
  }
  const paperTold=paperSaid?.told??"";if(paperTold)said=paperSaid.words;
  // PAGE-NEXT-1: "change the password to ..." about the code just made. The wifi password is dots in the chat and kept nowhere.
  const qrNext=!qrRequest&&pageNext?parseQrNext(content,qrLately.get(current()?.messages.at(-1)))??(/\b(?:pass ?(?:word|code|phrase)|pin|network|wi-?fi|name)\b/i.test(typed)?null:parseQrNext(spelled,qrLately.get(current()?.messages.at(-1)))):null,qrWish=qrRequest??qrNext;
  if(qrWish){const qt=current();if(qt){const kept=qrNext?.secret?(content.includes(qrNext.secret)?content.replaceAll(qrNext.secret,()=>"••••••"):"Change the password to ••••••"):qrWish.kind==="wifi"?hideSecret(content):content;
    answerLocally(qt,kept,qrAnswer(qrWish),"qr",options);const {password:_,...fields}=qrWish.fields;qrLately.set(qt.messages.at(-1),{kind:qrWish.kind,fields});const qrWas=qrLately.get(qt.messages.at(-3));if(qrWas&&!("password" in qrWish.fields))keepStep(qt,()=>{qrView.open(qrWas);return qrAnswer(qrWas);},m=>qrLately.set(m,qrWas));qrView.open(qrWish);return;}}
  // Only a card to be made: "write a card" and "what do I write in one" are answered with the words alone.
  // COLLAGE-1: with a photo in the chat, that one is the first.
  // NEAR-SHARE-1: files to or from another device. With a photo in the chat, "send this photo to my phone" takes that one.
  const nearWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseNearRequest(said,{photo:!!current()?.photo})??parseNearRequest(content,{photo:!!current()?.photo}):null;
  if(nearWish){const nt=current();if(nt){const file=nearWish.here?wholePhoto(nt.photo):null;answerLocally(nt,content,nearAnswer(nearWish),"near",options);void nearView.open({file});return;}}
  // WALL-CAL-1: a calendar to print. What is on the owner's own calendar is asked for in other words.
  const wallcalWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document?parseWallcalRequest(said,{photo:!!current()?.photo})??parseWallcalRequest(content,{photo:!!current()?.photo}):null;
  if(wallcalWish){const wt=current();if(wt){const file=wallcalWish.here?wholePhoto(wt.photo):null;answerLocally(wt,content,wallcalAnswer(wallcalWish,LOCALE),"wallcal",options);viewLately.set(wt.messages.at(-1),wallcalWish);wallcalView.open({...wallcalWish,file});return;}}
  // ROOM-PLAN-1: a room and its furniture. "Will a queen bed fit" is worked out from the sizes, for a room that is named with its size or kept.
  const roomWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?parseRoomplanRequest(content)??parseRoomplanRequest(said):null;
  if(roomWish){const rt=current();if(rt){if(!await awake(roomplanView,rt,draft))return;const {wish,room,opens,packed}=roomplanView.plan(roomWish);answerLocally(rt,content,roomplanAnswer(wish,room,roomplanView.how,{packed}),"roomplan",options);roomLately.set(rt.messages.at(-1),{kind:wish.fit?.kind.replace("box","")??""});if(opens)roomplanView.open(wish);return;}}
  // ROOM-REAL-1: with the plan open, "what's in the way" is about it too, whatever was said last.
  const roomOn=roomplanView.isOpen?{kind:"",...roomLately.get(current()?.messages.at(-1)),on:true}:roomLately.get(current()?.messages.at(-1)),roomTold=roomOn&&language==="en"&&!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseRoomTalk(spelled,{region:navigator.language,lately:roomOn})??parseRoomTalk(typed,{region:navigator.language,lately:roomOn}):null;
  if(roomTold){const rt=current();if(rt){if(!await awake(roomplanView,rt,draft))return;const told=roomplanView.talk(roomTold);answerLocally(rt,content,told.text,"roomplan",options);roomLately.set(rt.messages.at(-1),{kind:told.kind??"",on:told.on});return;}}
  // The words go on the poster as they were typed, so `content` comes first.
  const posterWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document?(meant?.say?null:parsePosterRequest(content,{photo:!!current()?.photo}))??parsePosterRequest(said,{photo:!!current()?.photo}):null;
  if(posterWish){const pt=current();if(pt){const file=posterWish.here?wholePhoto(pt.photo):null;answerLocally(pt,content,posterAnswer(posterWish,{begun:posterView.begun}),"poster",options);void posterView.open({...posterWish,file});return;}}
  // START-OVER-1: "start over" and "clear it", said of the page she just opened or changed.
  const overOn=pageNext&&language==="en"&&startsOver(said)?current()?.messages.at(-1)?.source:"";
  if(overOn){const ot=current(),over=await startOver(overOn,ot,draft);if(over){answerLocally(ot,content,over.say?`${over.say} Say “undo that” to have it back.`:"It is empty already.",overOn,options);over.after?.(ot.messages.at(-1));if(over.back)keepStep(ot,over.back,over.after);return;}}
  const posterNext=pageNext&&current()?.messages.at(-1)?.source==="poster"?parsePosterNext(spelled,true)??parsePosterNext(typed,true):null;
  if(posterNext){const pt=current(),told=await posterView.change(posterNext);if(told){answerLocally(pt,content,told,"poster",options);return;}}
  const collageWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseCollageRequest(said,{photo:!!current()?.photo})??parseCollageRequest(content,{photo:!!current()?.photo}):null;
  if(collageWish){const ct=current();if(ct){const file=collageWish.here?wholePhoto(ct.photo):null;answerLocally(ct,content,collageAnswer(collageWish,{begun:collageView.count}),"collage",options);collageView.open({...collageWish,file});return;}}
  // PROMPTER-1: the words go on it as they were typed, so `content` comes first.
  if(!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&asksHowLong(said)){const pt=current();if(!pt||!await awake(prompterView,pt,draft))return;if(prompterView.text){answerLocally(pt,content,howLong(prompterView.text,prompterView.pace),"prompter",options);return;}}
  const promptWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parsePrompterRequest(content)??parsePrompterRequest(said):null;
  const script=!promptWish&&!options.replaceTail&&!options.restoreOnFailure&&!childHere?current()?.messages.slice(-5):null,stageWish=script?.length&&!script.at(-1).source&&script.some(m=>m.source==="prompter")?answers.here?.speechAfter(content,{text:prompterView.text,pace:prompterView.pace,rolling:prompterView.rolling,where:prompterView.where,mirror:prompterView.mirror}):null;
  if(stageWish?.press){const pt=current();return pressHere(stageWish,"prompter",null,(words,_keep,_source,silent)=>answerLocally(pt,content,words,"prompter",silent?{...options,silent}:options));}
  if(promptWish||stageWish){const pt=current();if(pt){if(!await awake(prompterView,pt,draft))return;const wish=promptWish??stageWish,text=wish.text??(wish.last?promptable(wish.file):""),wanted=!!(wish.text||wish.last);answerLocally(pt,content,prompterAnswer(text||(wanted?"":prompterView.text),wanted,prompterView.pace),"prompter",options);prompterView.open({text});return;}}
  const sheetWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseSheetRequest(said,{here:!!sheetHere(current())})??parseSheetRequest(content,{here:!!sheetHere(current())}):null;
  // PDF-WORD-1: "turn this PDF into Word" takes the one in this chat. "It" means the PDF only right after it was added.
  const writerHere=()=>{const wt=current();return{here:!!wordHere(wt),pdf:pdfHere(wt)?wt.document?.since===wt.messages.length?"new":true:false};};
  const writerWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseWriterRequest(said,writerHere())??parseWriterRequest(content,writerHere()):null;
  if(writerWish){const wt=current();if(wt){const held=writerWish.here?writerWish.pdf?pdfHere(wt):wordHere(wt):null;answerLocally(wt,content,writerAnswer(writerWish,{open:writer.busy,phone:platform==="android"}),"writer",options);if(held)void writer.take(held);else void writer.open(writerWish);return;}}
  if(sheetWish){const et=current();if(et){answerLocally(et,content,sheetAnswer(sheetWish,{open:sheetView.busy}),"sheet",options);if(!sheetWish.here||!openSheetHere(et))void sheetView.open(sheetWish);return;}}
  const cardWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?letterTalk?.card??parseCardRequest(content)??parseCardRequest(said):null;
  if(cardWish){const gt=current();if(gt){answerLocally(gt,content,cardAnswer(cardWish),"cards",options);cardsView.open(cardWish);return;}}
  const cardNext=pageNext&&current()?.messages.at(-1)?.source==="cards"?parseCardNext(spelled,true)??parseCardNext(typed,true):null;
  if(cardNext){const gt=current();if(!await awake(cardsView,gt,draft))return;const cardWas=cardsView.now,told=cardsView.change(cardNext);if(told){answerLocally(gt,content,told,"cards",options);if(cardsView.now!==cardWas)keepStep(gt,()=>cardsView.back(cardWas));return;}}
  const songWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseSongbookRequest(content)??parseSongbookRequest(said):null;
  if(songWish){const gt=current();if(gt){answerLocally(gt,content,songbookAnswer(songWish),"songbook",{...options,silent:options.silent||Boolean(songWish.play)});viewLately.set(gt.messages.at(-1),songWish);if(songWish.play)musicRests();songbookView.open(songWish);return;}}
  // The address must arrive as it was typed, so `content` and not `said`.
  const watchWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseWatchRequest(content)??parseWatchRequest(said):null;
  if(watchWish){const wt=current();if(wt){handleWatchRequest(watchWish,content,wt,options);return;}}
  const siteWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseSiteRead(content)??parseSiteRead(said):null;
  if(siteWish){const rt=current();if(rt){void handleSiteRead(siteWish,content,rt,options);return;}}
  const guessWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseGuessRequest(said)??parseGuessRequest(content):null;
  if(guessWish){const gt=current();if(gt){answerLocally(gt,content,guessAnswer(guessWish),"guess",options);guessView.open(guessWish);return;}}
  // JIGSAW-1: with a photo in the chat, the puzzle is cut from that one.
  const jigsawWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseJigsawRequest(said,{photo:!!current()?.photo})??parseJigsawRequest(content,{photo:!!current()?.photo}):null;
  if(jigsawWish){const jt=current();if(jt){if(!await awake(jigsawView,jt,draft))return;const file=jigsawWish.here?wholePhoto(jt.photo):null,begun=jigsawView.begun;answerLocally(jt,content,jigsawAnswer(jigsawWish,{most:jigsawView.most,begun}),"jigsaw",options);jigsawView.open({...jigsawWish,file});return;}}
  // Names begin with a capital, so the owner's own letters are read first.
  // "Open my resume" on a PC is a file to find, until one was begun here.
  const resumeHere={here:resume.begun||platform==="android"};
  const resumeWish=!workOrder&&!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document?parseResumeRequest(content,resumeHere)??parseResumeRequest(said,resumeHere):null;
  if(resumeWish){const rt=current();if(rt){const was=resume.begun,filled=resumeWish.facts?tellResume(resumeWish.facts,resume,{owner:ownerNameFromNotes(state.memory)??""}):null;answerLocally(rt,content,filled?.text??resumeAnswer(resumeWish,{begun:was}),"resume",options);resumeLately.set(rt.messages.at(-1),filled?.lately??{});resumeView.open(resumeWish);return;}}
  const resumeFree=language==="en"&&!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo,resumeNow=resumeFree?resumeLately.get(current()?.messages.at(-1))??(resumeView.isOpen?{}:null):null;
  // "How long did I work at the food bank", in a new chat: it stands on the resume.
  const resumeAsk=resumeFree&&resume.begun?askResume(said,resume.now):null;if(resumeAsk){const rt=current();if(rt){answerLocally(rt,content,resumeAsk,"resume",options);resumeLately.set(rt.messages.at(-1),resumeNow??{});return;}}
  // "My name is John and I worked at Home Depot for 5 years": more than one thing in a breath.
  const resumeTold=resumeFree&&!workOrder?parseResumeTalk(spelled,resume.now,resumeNow)??parseResumeTalk(typed,resume.now,resumeNow)??(resumeNow&&!/\?\s*$/.test(content)&&tellsResume(content)?{do:"facts"}:null):null;
  if(resumeTold){const rt=current();if(rt){
    const owner=ownerNameFromNotes(state.memory)??"",told=resumeTold.do==="facts"?tellResume(content,resume,{owner}):answerResumeTalk(resumeTold,resume,{owner,lately:resumeNow});
    answerLocally(rt,content,told.text,"resume",options);resumeLately.set(rt.messages.at(-1),told.lately);
    if(resumeView.isOpen)resumeView.refresh();else if(told.open)resumeView.open();
    if(told.save)void resumeView.save(told.save);return;}}
  // "Show my invoices" on a PC is a file to find, until one was made here.
  // INVOICE-TALK-1: "he paid" and "add 8% tax" are about the one she spoke of last, or the one on the open page.
  const invoiceLast=invoiceLately.get(current()?.messages.at(-1)),invoiceHere={here:invoices.begun||platform==="android",book:invoices,lately:invoiceView.isOpen||invoiceLast!==undefined,about:invoiceView.isOpen?invoices.now?.id:invoiceLast};
  // COUNT-UP-2: what takes counting up over bills, invoices, the calendar or a list, before those tools are asked.
  const counted=language==="en"&&!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?answers.here?.keptFigures(said,{now:new Date(),bills,invoices,events:(from,to)=>book.events(from,to),lists,listLast:listLately(),fresh:!current()?.messages.length,locale:LOCALE,raw:content}):null;
  if(counted?.say)said=counted.say;
  if(counted?.text){const ct=current();if(ct){
    answerLocally(ct,content,counted.text,counted.source,options);const told=ct.messages.at(-1);
    if(counted.source==="invoice")invoiceLately.set(told,counted.about??"");if(counted.event?.source==="own"&&!counted.event.every)calendarAbout.set(told,counted.event.id);if(counted.list)told.list=counted.list;return;}}
  const invoiceWish=counted?.invoice??(!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document?parseInvoiceRequest(content,invoiceHere)??parseInvoiceRequest(said,invoiceHere):null);
  if(invoiceWish){const it=current();if(it){
    const told=answerInvoice(invoiceWish,invoices,{locale:LOCALE,words:inLanguage,listed:listedNames,fromName:ownerNameFromNotes(state.memory)??""});
    answerLocally(it,content,told.text,"invoice",options);invoiceLately.set(it.messages.at(-1),told.about??"");
    if(told.still)invoiceView.refresh();else{invoiceView.open(told);if(told.save&&told.made)void invoiceView.save();}return;}}
  // What her model is asked for is held to a child's limits like any other question.
  // FLASH-TALK-1: "it", "yes" and "undo" are about her last answer, when that was one about flash cards.
  const flashHere={flash,lately:flashLately.get(current()?.messages.at(-1))};
  const flashWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!state.readingDocument&&!screenInput(content).length?parseFlashRequest(content,language,flashHere)??parseFlashRequest(said,language,flashHere):null;
  if(flashWish){const ft=current();if(ft){
    const material=flashWish.action==="from"?briefMaterial("this",3500):null,text=flashWish.action==="text"?flashWish.text.slice(0,3500):material?.pick("the main facts"),source=text?{name:material?.name??"",title:flashWish.title??(material.name==="your chat"?"":material.name.replace(/\.[a-z0-9]{2,5}$/i,"")),text}:null;
    const told=answerFlash(flashWish,flash,{listed:listedNames,words:inLanguage,from:source?.name??"",name:flashWish.ready?inLanguage(readyName(flashWish.ready,language)):""});
    // LEARN-REAL-1: the first question stands in her answer too, for somebody who listens.
    if(language==="en"&&/^(?:ready|study)$/.test(told.open?.action)&&await awake(flashView,ft,draft)){await flashView.open(told.open,source);const card=flashView.stands?.card;told.open=null;told.stays=true;if(card)told.text+=card.lang?" The first one is up. Say what it means.":` The first one: ${card.front.split("\n")[0].replace(/(?<![.?!])$/,".")}`;}
    answerLocally(ft,content,told.text,"flash",options);flashLately.set(ft.messages.at(-1),told.lately??{});
    if(told.open)flashView.open(told.open,source);else if(!told.stays)flashView.refresh();return;}}
  // FAMILY-TALK-1: "my mom is Linda Cole" and "she was born in 1950" are about the tree while it is open, or right after she spoke of it.
  const familyFree=!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo,familyNow=familyFree?familyLately.get(current()?.messages.at(-1))??(familyView.isOpen?{person:""}:null):null;
  // "How old is my grandmother", in a new chat: the tree knows, when it holds her.
  const familyAsk=familyFree&&family.size&&!familyNow?askFamily(said,family,{locale:LOCALE}):null;if(familyAsk){const ft=current();if(ft){answerLocally(ft,content,familyAsk.text,"family",options);familyLately.set(ft.messages.at(-1),{person:familyAsk.person});return;}}
  const familyWish=familyFree?parseFamilyRequest(content,family)??parseFamilyRequest(said,family):null;
  if(familyWish){const ft=current();if(ft){
    const told=answerFamily(familyWish,family,{locale:LOCALE});
    answerLocally(ft,content,told.text,"family",options);familyLately.set(ft.messages.at(-1),{...(familyNow??{}),person:told.person??"",...(told.lately?{todo:[{kind:"me",ask:"And what is your own name?",asked:true}]}:{}),...(told.added?{steps:1}:{})});
    if(told.open||familyView.isOpen)familyView.open({person:told.person});return;}}
  const solitaireWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseSolitaireRequest(said)??parseSolitaireRequest(content):null;
  if(solitaireWish){const st=current();if(st){answerLocally(st,content,solitaireAnswer(solitaireWish),"solitaire",options);solitaireView.open(solitaireWish);return;}}
  // SCORE-TALK-1: "undo that" and "no, 15" are about the score when she spoke of it last.
  const scoreHere={lately:scoresView.isOpen||current()?.messages.at(-1)?.source==="scores",...scoreLately.get(current()?.messages.at(-1))};
  const scoreWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?parseScoreRequest(content,scores,scoreHere)??parseScoreRequest(said,scores,scoreHere):null;
  if(scoreWish){const gt=current();if(gt){const was=scoresView.isOpen,told=answerScore(scoreWish,scores,{listed:listedNames,owner:()=>ownerNameFromNotes(state.memory)??"",numbered:at=>inLanguage(`Player ${at}`)});answerLocally(gt,content,told.text,"scores",options);scoreLately.set(gt.messages.at(-1),{asked:!!scoreWish.anew&&scoreWish.do==="open"||scoreWish.do==="begin"&&!!scoreWish.count,young:!!scoreWish.young,offer:told.offer||null});if(told.open||was)scoresView.open({low:told.low,to:told.to});return;}}
  const swapped=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&current()?.messages.at(-1)?.source==="wheel"?swapOnWheel(said,wheel.items):null;
  if(swapped){const wt=current(),was=[...wheel.items];wheelView.set(swapped.items);answerLocally(wt,content,`On the wheel now: ${swapped.now}, and ${swapped.was} is off.`,"wheel",options);keepStep(wt,()=>{wheelView.set(was);return "The wheel is as it was before.";});return;}
  const onWheel=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?wheelTold(said,wheel.items,listedNames):null;
  if(onWheel){const wt=current();if(wt){answerLocally(wt,content,onWheel,"wheel",options);return;}}
  const wheelWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?(current()?.messages.at(-1)?.source==="wheel"?hearWheel(spelled)??hearWheel(typed):wheel.items.length?offWheel(said):null)??parseWheelRequest(content)??parseWheelRequest(said):null;
  if(wheelWish){
    const wt=current();
    if(wt){
      const {items,ready,add=[],out}=wheelWish,on=items||ready?2:wheel.items.length+add.length;
      if(out&&!wheel.items.some(item=>item.toLowerCase()===out.toLowerCase()))wheelWish.missing=out;
      const wheelWas=[...wheel.items];answerLocally(wt,content,wheelAnswer(wheelWish,on),"wheel",{...options,silent:true});const m=wt.messages.at(-1);
      if(wheelWas.length&&(items||ready||add.length||out&&!wheelWish.missing))keepStep(wt,()=>{wheelView.set(wheelWas);return "The wheel is as it was before.";});
      wheelView.open(wheelWish,{heard:text=>{m.content=inLanguage(text);persistConversations();renderAll();if(current()===wt)scrollToLatest();}});return;
    }
  }
  const crosswordWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseCrosswordRequest(said)??parseCrosswordRequest(content):null;
  if(crosswordWish){const ct=current();if(ct){if(crosswordWish.words)Object.assign(crosswordWish,parseCrosswordRequest(content));if(crosswordWish.print&&platform==="android"){delete crosswordWish.print;if(!Object.keys(crosswordWish).length){answerLocally(ct,content,"Printing works on the PC.","crossword",options);return;}}answerLocally(ct,content,crosswordAnswer(crosswordWish),"crossword",options);crosswordView.open(crosswordWish);if(crosswordWish.topic||crosswordWish.words)keepStep(ct,()=>crosswordView.back());return;}}
  const sudokuWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseSudokuRequest(said)??parseSudokuRequest(content):null;
  if(sudokuWish){const st=current();if(st){answerLocally(st,content,sudokuAnswer(sudokuWish),"sudoku",options);sudokuView.open(sudokuWish);return;}}
  const repsWish=!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseRepsRequest(said)??parseRepsRequest(content):null;
  if(repsWish){const rt=current();if(rt){answerLocally(rt,content,repsAnswer(repsWish),"reps",options);viewLately.set(rt.messages.at(-1),repsWish);repsView.open(repsWish);return;}}
  const workoutWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseWorkoutRequest(said)??parseWorkoutRequest(content)??(current()?.messages.at(-1)?.source==="workout"?parseWorkoutFollow(said,workoutView.chosen):null):null;
  if(workoutWish){const wt=current();if(wt){const spoken=(state.voice.autoSpeak||talking())&&!mustBeQuiet();answerLocally(wt,content,workoutAnswer(workoutWish),"workout",{...options,silent:true});workoutView.open(workoutWish,{spoken});return;}}
  // SLOW-SONG-1: before the music, whose own words ("play it") are about what is on.
  const programsWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseProgramsRequest(said)??parseProgramsRequest(content):null;
  if(programsWish){const st=current();if(st){
    if(childHere){answerLocally(st,content,CHILD_ANSWER,"access",options);return;}
    answerLocally(st,content,programsAnswer(programsWish,pictures.offered()),"programs",{...options,silent:true});if(pictures.offered())programsView.open(programsWish);return;}}
  const movieWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?parseMovieRequest(said)??parseMovieRequest(content):null;
  if(movieWish){const st=current();if(st){
    if(childHere){answerLocally(st,content,CHILD_ANSWER,"access",options);return;}
    // "My video" is the one that is open on the page, when there is one.
    const held=movieWish.own&&pictures.offered()&&movieView.count>0;
    answerLocally(st,content,held?movieView.said(movieWish.next):movieAnswer(movieWish,movieMissing()),"movie",{...options,silent:true});if(!held&&pictures.offered()&&movieWish.focus!=="cannot")movieView.open(movieWish);return;}}
  const practiceWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document?parsePracticeRequest(said,{playing:!!songOnNow()})??parsePracticeRequest(content,{playing:!!songOnNow()}):null;
  if(practiceWish){const st=current();if(st){const song=practiceWish.here?songOnNow():null;answerLocally(st,content,practiceAnswer(practiceWish,!!song),"practice",{...options,silent:true});practiceView.open(practiceWish,song);return;}}
  const tunerWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseTunerRequest(said)??parseTunerRequest(content):null;
  if(tunerWish){const tt=current();if(tt){answerLocally(tt,content,tunerAnswer(tunerWish),"tuner",{...options,silent:true});tunerView.open(tunerWish);return;}}
  // A document in the chat is what "it" means, unless it is a recording she put there herself.
  // What stands in the notes of a meeting is read out of them, from the meeting that was named.
  const meetingTold=!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.photo&&!current()?.document&&!meeting.live&&meeting.any?tellMeeting(said,meeting.all,{lately:meetingLately.get(current()?.messages.at(-1))?.id??""}):null;
  if(meetingTold&&(meetingTold.text||state.model.state==="ready"&&!state.recapping)){const mt=current();if(mt){if(meetingTold.ask)handleMeetingRequest(meetingTold,content,mt,options);else answerLocally(mt,content,meetingTold.text,"meeting",options);if(meetingTold.id)meetingLately.set(mt.messages.at(-1),{id:meetingTold.id});return;}}
  const recordLast=current()?.messages.at(-1),recordHere={all:recordings.all(),lately:recorderLately.get(recordLast)??null,live:recorder.listening};
  const recordTold=language==="en"&&!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.photo&&(!current()?.document||current().document.kind==="recording")&&!recordLast?.recordings?.length&&!meeting.live
    ?parseRecorderTalk(recordLast?.source==="recorder"&&!Object.values(recordHere.lately??{}).some(Boolean)?justRecorded(content):content,recordHere)??parseRecorderTalk(said,recordHere):null;
  if(recordTold){const vt=current();if(vt){
    if(await handleRecorderTalk(recordTold,content,vt,options))return;
    // The words are beside the chat now, and the question is for her model alone.
    el.prompt.value=draft;said="";}}
  const recordWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseRecorderRequest(said)??parseRecorderRequest(content):null;
  if(recordWish){const vt=current();if(vt){answerLocally(vt,content,recorderAnswer(recordWish,recordings.all().length>0),"recorder",{...options,silent:true});recorder.open(recordWish);return;}}
  const beatWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseMetronomeRequest(said)??parseMetronomeRequest(content):null;
  if(beatWish){const bt=current();if(bt){answerLocally(bt,content,metronomeAnswer(beatWish),"metronome",{...options,silent:true});metronomeView.open(beatWish);return;}}
  // HABITS-1: "I read today" is one only while there is such a habit, so this comes before what is written into the log.
  const habitWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?parseHabitRequest(content,habits)??parseHabitRequest(said,habits):null;
  if(habitWish){const ht=current();if(ht){const told=answerHabit(habitWish,habits,{words:inLanguage,listed:listedNames});answerLocally(ht,content,told.text,"habits",options);if(told.open)habitsView.open({id:told.id,form:told.form});else habitsView.refresh();return;}}
  // BILLS-1: "I paid the rent" is one only while there is such a bill; with a sum in it, it is spending and goes into the log.
  const billWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?(language==="en"?parseRealBill(content,bills,new Date(),billsLately.get(current()?.messages.at(-1)))??parseRealBill(said,bills):null)??parseBillRequest(content,bills,new Date(),billsLately.get(current()?.messages.at(-1)))??parseBillRequest(said,bills):null;
  if(billWish){const pt=current();if(pt){const told=answerBill(billWish,bills,{words:inLanguage,listed:listedNames,locale:LOCALE,ring:ringBill,real:answers.here?.answerRealBill});answerLocally(pt,content,told.text,"bills",options);billsLately.set(pt.messages.at(-1),told.lately);if(told.open)billsView.open({id:told.id,form:told.form});else billsView.refresh();return;}}
  // BEAT-MAKER-1: after the metronome, whose "give me a beat at 90 bpm" is a click to play to.
  const makeBeat=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document?parseBeatRequest(said)??parseBeatRequest(content):null;
  if(makeBeat){const kt=current();if(kt){if(!await awake(beatsView,kt,draft))return;answerLocally(kt,content,beatAnswer(makeBeat,beatsView.open(makeBeat)),"beats",{...options,silent:true});return;}}
  const codingWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseCodingRequest(said)??parseCodingRequest(content):null;
  if(codingWish){const bt=current();if(bt){answerLocally(bt,content,codingAnswer(codingWish),"coding",options);void codingView.open(codingWish);return;}}
  const kidsWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseKidsRequest(said)??parseKidsRequest(content):null;
  if(kidsWish){const kt=current();if(kt){answerLocally(kt,content,kidsAnswer(kidsWish),"kids",options);kidsView.open(kidsWish);return;}}
  const bookAsk=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?askBook(said,books.last()):"";if(bookAsk){const bt=current();if(bt){answerLocally(bt,content,bookAsk,"books",options);return;}}
  const bookWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseBookRequest(said,books.titles())??parseBookRequest(content,books.titles()):null;
  if(bookWish){const bt=current();if(bt){answerLocally(bt,content,bookAnswer(bookWish,books.last()),"books",options);if(bookWish.action!=="shelf")viewLately.set(bt.messages.at(-1),{read:true,id:bookWish.id});void books.open(bookWish);return;}}
  if(mayNameBook(said)||mayNameBook(content))await readFamous();
  const libraryWish=!about&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseLibraryRequest(said)??parseLibraryRequest(content):null;
  if(libraryWish?.action==="find"&&language==="en"&&current()){const lt=current(),told=await bookTalks().find(libraryWish);answerLocally(lt,content,told.words,"books",options);viewLately.set(lt.messages.at(-1),told.held);return;}
  if(libraryWish){const lt=current();if(lt){answerLocally(lt,content,libraryAnswer(libraryWish,books.titles().some(book=>book.from===libraryWish.id)),"books",options);viewLately.set(lt.messages.at(-1),libraryWish.action==="get"?{read:true}:{found:true});void books.library(libraryWish);return;}}
  // A code has one look, so that every phone can read it: said, instead of a talk about colors.
  if(pageNext&&qrLately.has(current()?.messages.at(-1))){const look=qrLook(spelled);if(look){const qt=current(),held=qrLately.get(qt.messages.at(-1));answerLocally(qt,content,look,"qr",options);qrLately.set(qt.messages.at(-1),held);return;}}
  const passwordWish=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parsePasswordRequest(said)??parsePasswordRequest(content):null;
  if(passwordWish){const pt=current();if(pt){answerLocally(pt,content,passwordAnswer(passwordWish),"password",options);passwordLately.set(pt.messages.at(-1),{last:passwordWish});passwordView.open(passwordWish);return;}}
  if(childHere&&closedToChild(said)){const ct=current();if(ct)answerLocally(ct,content,CHILD_ANSWER,"profile",options);return;}
  const oddsRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseOddsRequest(said):null;
  if(oddsRequest){const ot=current();if(ot&&await handleOddsRequest(oddsRequest,content,ot,options))return;}
  const lawRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseLawRequest(content,{document:!!current()?.document}):null;
  if(lawRequest){const lt=current();if(lt&&await handleLawRequest(lawRequest,content,lt,options))return;}
  const pdfRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parsePdfRequest(said,{here:!!pdfHere(current())}):null;
  if(pdfRequest){const pt=current();if(pt){const mine=meansThatPdf(said,pdfRequest.task)?pdfHere(pt):null,own=pdfRequest.task==="photos"&&pt.photo&&/\bthis (?:photo|picture|image)\b/i.test(said)?wholePhoto(pt.photo):null,file=own?pdfView.takes(own)?own:null:mine&&pdfView.takes(mine)?mine:null;answerLocally(pt,content,paperTold||(own&&file?"Your photo is a page of a PDF now. Say “save it”, or add more photos.":pdfAnswer(pdfRequest.task,!!file)),"pdf",options);pdfView.open({...pdfRequest,pages:/^(?:pages|pictures|hide)$/.test(pdfRequest.task)?pdfPagesIn(said):[],file});return;}}
  // SCAN-PAPER-1: with a photo in the chat, "scan this letter" is about that one.
  const scanRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseScanRequest(said,{photo:!!current()?.photo}):null;
  if(scanRequest){const st=current();if(st){const file=scanRequest.here?wholePhoto(st.photo):null;answerLocally(st,content,scanAnswer(!!file),"scan",options);scanView.open(file);return;}}
  // CUT-OUT-1: with a photo in the chat, "remove the background" is about that one.
  const cutRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseCutRequest(said,{photo:!!current()?.photo}):null;
  // READ-TEXT-1: "copy the text from this photo", also on a phone, where her brain cannot see.
  const textRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseTextRequest(said,{photo:!!current()?.photo}):null;
  if(textRequest){const pt=current();if(pt){const file=pt.photo?wholePhoto(pt.photo):null;answerLocally(pt,content,textAnswer(!!file),"photos",options);photos.text(file);return;}}
  if(cutRequest){const pt=current();if(pt){const file=pt.photo?wholePhoto(pt.photo):null;answerLocally(pt,content,cutAnswer(!!file),"photos",options);photos.cut(cutRequest.behind,file);return;}}
  // HIDE-FACES-1: "blur the faces in my photo", "put a smiley over my son's face in this picture".
  const faceRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseFaceRequest(said,{photo:!!current()?.photo}):null;
  if(faceRequest){const pt=current();if(pt){const file=pt.photo?wholePhoto(pt.photo):null;answerLocally(pt,content,faceAnswer(faceRequest,!!file),"photos",options);photos.hide(faceRequest,file);return;}}
  // PHOTO-FIX-1: "crop this picture", "make my photo smaller", "rotate it": done on the Photos page, not only promised.
  const fixRequest=!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseFixRequest(said,{photo:!!current()?.photo,next:!!current()?.photo&&!current().photo.message,region:navigator.language}):null;
  if(fixRequest){const pt=current();if(pt){const file=pt.photo&&!fixRequest.many?wholePhoto(pt.photo):null;answerLocally(pt,content,paperTold||fixAnswer(fixRequest,!!file),"photos",options);if(!fixRequest.heic&&!fixRequest.cannot)photos.fix(fixRequest,file);return;}}
  if(!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&parseProfileRequest(said)){const ct=current();if(ct){profiles.open(parseProfileRequest(said));answerLocally(ct,content,"The profiles are open. Each person has their own notes and chats.","profile",options);}return;}
  const taskCommand=parseTaskCommand(said,state.tasks);
  // EXACT-ANSWERS-1: letters counted, words counted, a list put in order. Read as it was typed, since every letter counts.
  const textWork=!about&&!taskCommand&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.photo?parseTextWork(content,textHere(current())):null;
  if(textWork){const xt=current();if(xt)handleQuickRequest(textWork,content,xt,options);return;}
  // TIMES-REAL-1: "remind me this friday at 2", "every weekday at 7 except fridays", "add movie night friday at 7 and brunch sunday at 11", in the words the readers below know.
  let realTime=!about&&!toTranslate&&!taskCommand&&!childHere&&language==="en"&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!reminderLately()?.open?answers.here?.timesReal(said,new Date()):null;
  if(realTime?.parts){await sendInParts(realTime.parts,options);return;}
  if(realTime)said=realTime;
  // TIMER-REAL-1: "I put a pizza in the oven, tell me in 12 minutes", "which one goes off first", "set a timer for that", "set my alarm an hour earlier tomorrow".
  const clockReal=realTime||about||toTranslate||taskCommand||language!=="en"||state.editing||options.replaceTail||options.restoreOnFailure||reminderLately()?.open?null:answers.here?.timerReal(said,clocksHere());
  if(clockReal?.parts){await sendInParts(clockReal.parts,options);return;}
  if(typeof clockReal==="string")said=realTime=clockReal;
  // "It" and the button "Put it back" go with the answer before, unless this one names what it is about.
  else if(clockReal&&current()){tellFollow({about:null,...clockReal},content,current(),options);return;}
  // KITCHEN-REAL-1: "and well done", "in the microwave", "I only have 1 egg", "what's step 3".
  const stove=realTime||childHere||about||toTranslate||taskCommand||language!=="en"||state.editing||options.replaceTail||options.restoreOnFailure||current()?.document||current()?.photo||current()?.messages.at(-1)?.source==="cook"&&kitchen?.recipe||aboutTimer(said,state.reminders)?null:answers.here?.kitchenReal(said,stoveHere());
  if(stove?.answer&&current()){answerLocally(current(),content,stove.answer,"cook",options);return;}
  if(stove?.ask)said=stove.ask;
  // TRACK-REAL-1: "spent like 30 bucks at Target I think", "I returned the shirt and got 25 back", "ran 3 miles in 28 minutes", "what did I write about the job".
  const logReal=realTime||stove||childHere||about||toTranslate||taskCommand||language!=="en"||state.editing||options.replaceTail||options.restoreOnFailure||reminderLately()?.open||current()?.document||current()?.photo?null:answers.here?.trackReal(said,logHere(content));
  if(logReal?.parts){await sendInParts(logReal.parts,options);return;}
  if(typeof logReal==="string")said=logReal;
  else if(logReal&&current()&&handleTrackRequest(logReal,content,current(),options))return;
  // LIST-REAL-1: "I got everything but the eggs", "we're at Costco, what do I need", "add call the bank and mow the lawn to my to-do list".
  const listsFree=!realTime&&!stove&&!about&&!toTranslate&&!taskCommand&&language==="en"&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!reminderLately()?.open&&!current()?.document&&!current()?.photo&&answers.here;
  const listWords=listsFree?listsFree.listWords(said,{book:lists,last:listLately()}):null;if(listWords)said=listWords;
  const lastTold=current()?.messages.at(-1),listReal=listsFree&&!buysForRecipe(said)?listsFree.listReal(said,{book:lists,last:listLately(),named:lastTold?.named??[],asking:lastTold?.source==="list"?lastTold.asking??null:null,fresh:!current()?.messages.length,now:new Date(),parse:words=>parseListAsk(words,lastTold,lists,{taken:notForList})}):null;
  if(listReal&&current()&&handleListRequest(listReal,content,current(),options))return;
  // TWO-ASKS-1: a reminder or note asked for beside something else is done first.
  const parts=realTime||stove||listWords?null:!about&&!toTranslate&&!taskCommand&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?splitAsks(plainOrder(asSaid(content)),new Date())??briefingApart(plainOrder(content),new Date(),briefingHere()):null;
  if(parts){await sendInParts(parts,options);return;}
  if(taskCommand&&taskCommand.action!=="run"){const kt=current();if(kt)handleTaskCommand(taskCommand,content,kt,options);return;}
  const task=taskCommand?.task;
  // TIMER-ASK-1: "10 minutes", right after she asked how long.
  const offered=about||task||state.editing||options.replaceTail||options.restoreOnFailure||!takesOffer(said)?null:offerUnder(current());if(offered)said=offered;
  const openAsk=about||task||state.editing||options.replaceTail||options.restoreOnFailure?null:reminderLately()?.open;let filled=openAsk&&completeOpen(openAsk,answerInTongue(content,openAsk.code??language,openAsk.kind)||said);
  // "This friday at 2" and "later tonight", right after she asked when.
  if(openAsk&&!filled&&language==="en"){const plain=answers.here?.plainWhen(said,new Date());filled=plain&&completeOpen(openAsk,plain);}
  if(filled==="drop"){const rt=current();if(rt)sayReminder(answerReminder(content,`All right, no ${openAsk.kind!=="repeat"?openAsk.kind:openAsk.look?"routine":"reminder"}.`,null,rt,options));return;}
  if(filled)said=filled;
  // FOLLOW-ON-1: "and 5 minutes for the sauce", "cancel both", "remind me an hour after that": the whole order, from what her last answer was about.
  const follows=about||task||filled||offered||!inWords||state.editing||options.replaceTail||options.restoreOnFailure||!said?null:followOn(said,followHere());
  if(typeof follows==="string")said=follows;
  else if(follows){const ft=current();if(ft){tellFollow(follows,content,ft,options);return;}}
  // TOLD-SUMS-1: "what did I make", right after "I sold 14 candles at $18 each", and not the paid invoices.
  const sumTold=about||task||filled||offered||follows||language!=="en"||!current()?.messages.length||current()?.document||current()?.photo||state.editing||options.replaceTail||options.restoreOnFailure?null:toldSum(said);
  if(sumTold){handleQuickRequest(sumTold,content,current(),options);return;}
  // TOLD-DATES-1: "how many days until the midterm", "remind me a week before", "yes" to the calendar, about days told in this chat.
  const dateTold=about||task||filled||offered||follows||childHere||language!=="en"||!current()?.messages.length||current()?.document||current()?.photo||state.editing||options.replaceTail||options.restoreOnFailure?null:toldDate(said);
  if(dateTold?.parts){if(dateTold.parts.length>1){await sendInParts(dateTold.parts,options);return;}said=dateTold.parts[0];}
  else if(dateTold?.remind){handleReminderCommand({action:"set",...dateTold.remind,reason:null},content,current(),options);return;}
  else if(dateTold){handleQuickRequest(dateTold,content,current(),options);return;}
  const foundDay=!about&&!task&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&answers.here?.foundNow(said,current()?.messages.at(-1)?.content);if(foundDay)said=foundDay;
  const quickLast=about||task||filled||offered||follows||!inWords||state.editing||options.replaceTail||options.restoreOnFailure||/^[\d\s/.,%$]+$/.test(said)&&!current()?.messages.at(-1)?.source?null:quickHere();let quickOn=quickLast&&quickNext(said,quickLast,answeredHere);
  // "And in a kilo", with a list or a reminder between it and "how many ounces in a pound".
  if(!quickOn&&!/^[\d\s/.,%$]+$/.test(said)&&!about&&!task&&!filled&&!offered&&!follows&&inWords&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure)for(const old of answers.here?.olderQuestions(said,trailHere())??[]){const next=quickNext(said,{...old,word:""},answeredHere);if(typeof next==="string"){quickOn=next;break;}}
  if(quickOn?.answer){const qt=current();if(qt){wholeAsk={said:content,ask:quickLast.ask,wants:quickOn.wants};handleQuickRequest(quickOn,content,qt,options);return;}}
  if(quickOn)said=quickOn;
  wholeAsk={said:content,ask:quickOn||(quickLast&&!answeredHere(said)?quickLast.ask:said)};
  // MUSIC-ASK-1: "set a sleep timer for 30 minutes" while music plays ends the music. A timer would ring.
  const musicStop=about||task||state.editing||options.replaceTail||options.restoreOnFailure?null:parseMusicStop(said,{playing:Boolean(music.player.song),until:music.player.until});
  if(musicStop){const ut=current();if(ut){handleMusicRequest(musicStop,content,ut,options);return;}}
  // "Undo that" and "make it easier" right after chess are about the board.
  const chessSaid=about||task||state.editing||options.replaceTail||options.restoreOnFailure||current()?.messages.at(-1)?.source!=="chess"?null:chessTalk(said,chess.playing.game,chess.playing.level);
  if(chessSaid){await handleChessRequest(chessSaid,content,current(),options);return;}
  const watchAsk=about||task||state.editing||options.replaceTail||options.restoreOnFailure?null:stopwatchAsk(said);
  if(watchAsk){const wt=current();if(wt)handleStopwatch(watchAsk,content,wt,options);return;}
  // Before one-time reminders, which would only say that they can't repeat.
  const spoken=task||state.editing||options.replaceTail||options.restoreOnFailure?null:justSpoken();
  // BRIEFING-TALK-1: "add sports to my briefing", "skip it tomorrow". Her model holds no routines and could only promise.
  const briefingAsk=task||about||state.editing||options.replaceTail||options.restoreOnFailure||filled?null:parseBriefingAsk(said,new Date(),briefingHere());
  if(briefingAsk?.do==="now")said="brief me";
  else if(briefingAsk){const bt=current();if(bt)handleBriefing(briefingAsk,content,bt,options);return;}
  // REMIND-MEND-1: "don't remind me to take my pills tomorrow" skips one day, before it could read as "never again".
  const mendAsk=task||about||state.editing||options.replaceTail||options.restoreOnFailure||filled?null:parseMendAsk(said,new Date(),mendHere());
  if(mendAsk){const nt=current();if(nt)handleMend(mendAsk,content,nt,options);return;}
  const routineCommand=!task&&(repeatThat(said,spoken)??(options.replaceTail||options.restoreOnFailure||state.editing?null:afterRoutine(said,routineLately(),new Date(),{was:routineWas.get(current()?.messages.at(-1)),told:!!reminderLately()?.told}))??parseRoutineCommand(said));
  if(routineCommand){const rt=current();if(rt)handleRoutineCommand(routineCommand,content,rt,options);return;}
  // TICK-2: what is left of her checklist is read off it, and "I packed the passport" ticks it.
  const ticksRead=!task&&!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&current()&&!listLately()?answerTicks(said,current(),state.earlier.on?state.threads.filter(t=>t!==current()&&!isPrivate(t)&&!state.earlier.aside.has(t.id)):[]):null;
  if(ticksRead){tellTicks(ticksRead,content,current(),options);return;}
  // REMIND-DONE-1: "what's due tomorrow". Before the lists, which only know today.
  const plainAsk=!task&&!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure,dueAsk=plainAsk?parseDueAsk(said,new Date()):null;
  // OPEN-DAY-1: "what should I do this weekend", with nothing planned and nothing on the list, is a wish for ideas.
  // "What should I do now" or "what do we do", in the middle of talking something over with her, is about that.
  const span=dueAsk?.span??{from:new Date(),to:new Date(new Date().setHours(24,0,0,0))},lastSaid=current()?.messages.at(-1),openDay=plainAsk&&asksWhatToDo(said)&&(!dueAsk&&lastSaid?.role==="assistant"&&!lastSaid.source||!lists.open(TODO).length&&!book.links.length&&!dayRows(span,new Date()).length&&(childHere||!book.events(span.from,span.to).length));
  if(dueAsk&&!openDay&&current()){handleDueRequest(dueAsk,content,current(),options);return;}
  const listHeard=!openDay&&!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?packedToo(said,current()?.messages??[])??(buysForRecipe(said)?null:parseListAsk(said,current()?.messages.at(-1),lists,{taken:notForList})):null,listRequest=answers.here?.listApart(listHeard)??listHeard;
  // LISTS-3: she answers first, and the app takes the list out of it. Nothing
  // below may read the sentence as something else.
  const toList=listRequest&&current()?herFirst(listRequest,current()):null;
  // ANSWER-DOC-2: "make it shorter and save it as Word". She writes, then the app keeps it.
  const toWord=!about&&!toList&&!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&state.model.state==="ready"?thenDocument(content):"";
  if(toList||toWord)said="";
  else if(listRequest){const lt=current();if(lt&&handleListRequest(listRequest,content,lt,options))return;}
  // COOK-CHAT-1: "next" after the kitchen was closed, and "how many eggs" about the recipe in this chat.
  if(!task&&!toList&&!toWord&&!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!options.cook&&!current()?.document&&!current()?.photo){const ct=current(),before=ct?.messages.at(-1);
    // A question to her model in between, about butter, does not close the kitchen for "next".
    const cooked=ct?.messages.slice(-5).findLast(m=>m.role==="assistant"&&m.source);
    const stands=cooked?.source==="cook"?kitchen.asked(said):null;if(stands){answerLocally(ct,content,stands.text,"cook",options);if(stands.open)kitchen.open();return;}
    const recipe=before&&said.length<60?recipeAmong(ct.messages.slice(-12)):null,told=recipe?recipeSays(buysForRecipe(said)?"what do I need":said,recipe):"";if(told){answerLocally(ct,content,told,"cook",options);return;}}
  // COOK-1: "cook this with me". A dish without a recipe she writes first, also when asked again.
  const again=!!(options.replaceTail||options.restoreOnFailure),cookRequest=options.cook?{do:"cook"}:!task&&!toList&&!toWord&&!about&&!childHere&&!state.editing?parseCookRequest(said):null;
  const cooking=!cookRequest||!current()?null:!again?handleCookRequest(cookRequest,content,current(),options):cookRequest.dish?{ask:`Give me a recipe for ${cookRequest.dish}`}:null;
  if(cooking===true)return;
  const toCook=cooking?.ask??"";if(toCook)said="";
  const undone=reminderLately()?undoInTongue(content,language):"";
  const moveRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?(undone?parseMoveRequest(undone,new Date(),reminderLately(),openReminders()):null)??parseMoveRequest(said,new Date(),reminderLately(),openReminders()):null;
  if(moveRequest){const mt=current();if(mt)handleMoveRequest(moveRequest,content,mt,options);return;}
  // REMIND-DONE-1: "mark pay the rent as done", "I called mom". After the lists, which cross off their own.
  const doneAsk=plainAsk&&said?doneSaid(said):null;
  if(doneAsk&&current()&&handleDone(doneAsk,content,current(),options))return;
  // STATION-PASS-1: before the reminders, because "remind me when the space station passes over" names no time.
  const stationRequest=plainAsk&&said&&!screenInput(content).length?parseStationAsk(said,{last:skyAbout.get(current()?.messages.at(-1))}):null;
  if(stationRequest){const st=current();if(st){await handleStationRequest(stationRequest,content,st,options);return;}}
  // BEFORE-DUE-1: "remind me 2 days before its due", with the day in her answer.
  const named=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?beforeNamed(said):null;
  const dueSoon=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?skyReminder(said,sky.home(),new Date())??beforeEvent(said,new Date())??(named?.open?null:named)??beforeBooked(said,calendarLately(),new Date())??beforeDue(said,current()?.messages.findLast(m=>m.role==="assistant")?.content,new Date(),askedUpTo(current()?.messages??[]).find(each=>!/^\W*how (?:many|long|far)\b.*\b(?:then|that|it)\W*$/i.test(each)))??beforeDate(said,new Date(),dayOf):null;
  if(dueSoon?.reply){const rt=current();if(rt){answerLocally(rt,content,dueSoon.reply,"reminder",options);return;}}
  // REMIND-TONGUES-1: "recuérdame mañana a las 9 llamar al banco". Read from the owner's own letters, since `said` is tidied as English.
  const inTongue=!task&&said&&!filled&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?reminderInTongue(content,new Date(),language):null;
  // REMIND-ABOUT-1: "dinner is at 6, remind me at 5". The thing stands before "remind me", and only the time after it.
  const thenAt=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?thenSaid(said,current()?.messages.at(-1)?.content):"";
  const reminderCommand=!task&&(dueSoon??named??(thenAt?parseReminderCommand(thenAt,new Date()):null)??parseReminderCommand(said,new Date())??(!state.editing&&!options.replaceTail&&!options.restoreOnFailure?remindAbout(said,new Date(),{taken:isLocalCommandText}):null)??(asksTimeLeft(said,openReminders())?{action:"list",kind:"timer",query:""}:null)??inTongue?.command);
  if(filled&&openAsk.own&&reminderCommand)Object.assign(reminderCommand,{own:true,code:openAsk.code});
  if(reminderCommand){
    // "Remind me an hour before", and then "rename it to Dr. Lee": it is still the same entry.
    const rt=current(),about=dueSoon&&calendarAbout.get(rt?.messages.at(-1));if(rt)handleReminderCommand(reminderCommand,content,rt,options);
    if(about&&rt.messages.at(-1)?.role==="assistant")calendarAbout.set(rt.messages.at(-1),about);
    return;
  }
  const unfinished=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?(opensTimer(said)&&openReminders().some(r=>isKind(r,"timer"))?null:leftOpen(said))??inTongue?.open??null:null;
  if(unfinished){const rt=current();if(rt)sayReminder(answerReminder(content,openQuestion(unfinished),{kind:"open",open:unfinished},rt,options));return;}
  const trackRequest=!task&&!about&&!childHere&&!toList&&!toWord&&!toCook&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?figuresTold(said)??parseTrackRequest(said,new Date(),{raw:content,lately:trackLately(),book:track}):null;
  if(trackRequest){const kt=current();if(kt&&handleTrackRequest(trackRequest,content,kt,options))return;}
  // "What do I have to do next", in the middle of a recipe or a repair she explains, is about that.
  const outOfTheBlue=ask=>ask?.any&&current()?.messages.at(-1)?.role==="assistant"&&!current().messages.at(-1).source?null:ask;
  const calendarRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!screenInput(content).length?(childHere?null:calendarAnswer(said)??calendarReal(said)??parseLastTime(said,book.events)??outOfTheBlue(parseCalendarAsk(said,new Date(),book.events()))??parseChangeAsk(said,new Date(),book.events(),calendarLately())??parseEntryAsk(said,new Date()))??parseCalendarRequest(said,new Date()):null;
  // "What time is my doctor's appointment", and the calendar holds none: the letter that says it.
  const inMail=calendarRequest&&mail.account&&language==="en"&&!childHere?answers.here?.mailReal(said,{linked:true}):null;
  if(inMail?.do==="look"&&!book.events(new Date()).some(e=>/\b(?:appointment|doctor|dentist|dr)\b/i.test(e.title))&&current()){handleMailRequest(inMail,content,current(),options);return;}
  if(calendarRequest){const ct=current();if(ct){handleCalendarRequest(calendarRequest,content,ct,options);return;}}
  const calendarFollow=!task&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?calendarBack(said)??parseCalendarFollow(said,new Date(),book.events(),calendarLately()):null;
  if(calendarFollow&&!screenInput(content).length){const ct=current();if(ct){handleCalendarRequest(calendarFollow,content,ct,options);return;}}
  // Without a linked account she still writes one here in the chat.
  const mailRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!screenInput(content).length?(childHere?null:sendsLetter(said,current()?.messages))??(language==="en"&&!childHere?answers.here?.mailReal(said,{just:mailLately(true),linked:!!mail.account}):null)??parseMailRequest(said,mailLately()):null;
  if(mailRequest&&(mail.account||!mailRequest.loose&&!["write","reply"].includes(mailRequest.do))){const ct=current();if(ct){handleMailRequest(mailRequest,content,ct,options);return;}}
  // WRITE-ABOUT-1: "write a text to my landlord" says nothing yet about what is in it.
  const asksBack=plainAsk&&language==="en"&&!about?askWhatAbout(said,askedEarlier(current())):"";
  if(asksBack){const ct=current();if(ct){answerLocally(ct,content,asksBack,"",options);return;}}
  const signed=!plainAsk||childHere?"":signsLetter(content,current()?.messages);
  if(signed){answerLocally(current(),content,signed,"",options);return;}
  // NOTES-REAL-1: "when does Maya fly", "what did the mechanic say", "what have I written down since Christmas", "put my gift ideas on a list".
  const noteAsk=plainAsk&&!childHere&&language==="en"&&!current()?.document&&!current()?.photo?answers.here?.notesAsked(said,{...notesHere(),told:()=>parseToldAsk(said,()=>toldFacts(current()),new Date())}):null;
  if(noteAsk?.turn){await sendInParts([noteAsk.turn],options);return;}
  if(noteAsk){handleMemoryCommand(noteAsk,content,current(),options);return;}
  // NOTE-FIND-1: "change it to 5544" right after one note was shown.
  const noteChange=!plainAsk?null:notesAsked.has(current()?.messages.at(-1))&&saysYes(said)?{action:"forget_notes",sure:true}:justShown(current())?noteFollow(said):null;
  if(noteChange){handleMemoryCommand(noteChange,content,current(),options);return;}
  const thatDay=plainAsk&&language==="en"?weekdayOfThat(said,current()?.messages.findLast(m=>m.role==="assistant")?.content):null;if(thatDay){answerLocally(current(),content,thatDay,"exact",options);return;}
  const offer=plainAsk?offeredNote(current()):null,offerSaid=offer?keepsOffer(content,offer.asked):"";
  if(offerSaid){
    const {proposal}=offer;
    if(offerSaid==="no"){proposal.state="dismissed";state.declinedProposals.add(proposal.note);answerLocally(current(),content,inLanguage("All right, I won’t keep it."),"memory",options);return;}
    handleMemoryCommand({action:"remember",note:proposal.note},content,current(),options);if(state.memory.some(n=>n.text.toLowerCase()===proposal.note.toLowerCase())){proposal.state="kept";renderAll();}return;
  }
  const noteTold=plainAsk&&!childHere?noteNews(said,state.memory):"";if(noteTold){answerLocally(current(),content,noteTold,undefined,options);return;}
  const memoryCommand=!task&&parseMemoryCommand(said);
  if(memoryCommand){
    const mt=current();if(!mt)return;
    // With a paper in the chat, "my notes on the war" are the paper unless a kept note fits.
    const inPaper=(memoryCommand.action==="find"||memoryCommand.paper)&&(mt.document||mt.photo)&&!(memoryCommand.query&&notesWith(state.memory,memoryCommand.query).length);
    let score=null;
    if((memoryCommand.action==="forget"||memoryCommand.action==="find"&&memoryCommand.query)&&meaning.available){
      state.busy=true;
      try{score=await meaning.ask(memoryCommand.query);}finally{state.busy=false;}
    }
    // "Forget it" is ordinary talk unless she has just kept a note.
    if(!inPaper)
      if(!memoryCommand.loose||justKept(mt)){handleMemoryCommand(memoryCommand,content,mt,options,score);return;}
  }
  // TOLD-ME-1: "where did I park?", "when is mom's birthday?" from what the owner told her.
  const toldAsk=!task&&!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!current()?.document&&!current()?.photo?parseToldAsk(said,()=>toldFacts(current()),new Date()):null;
  if(toldAsk){const at=current();if(at){answerLocally(at,content,toldAsk.answer,"memory",options);const note=toldAsk.from&&state.memory.find(n=>toldAsk.from.toLowerCase().includes(n.text.replace(/\.$/,"").toLowerCase()));if(note)noteShown.set(at.messages.at(-1),note.id);return;}}
  // Asked again or edited, a question keeps the picture it was asked with.
  const screenRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseScreenRequest(said):null;
  if(screenRequest){
    // NEWCOMER-1: "can you see my screen" is a question, so the no stands in the chat as well, with what does work.
    const blind=screenBlind({pc:onPc(),ready:state.model.state==="ready",vision:state.model.vision,off:state.model.photos_off}),at=current();
    if(blind&&at){handleOwnHowTo(blind,content,at,options);return;}
    if(!await lookAtScreen(screenRequest.window)||state.busy||state.pendingSend)return;
    content=screenRequest.question;said=content;
  }
  const backupRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseBackupRequest(said):null;
  if(backupRequest){const at=current();if(at)handleBackupRequest(backupRequest,content,at,options);return;}
  if(packAsk&&!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&parsePackRequest(said,knownPacks)){await packAsk(content,options);return;}
  const accessRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseAccessRequest(said):null;
  if(accessRequest){const at=current();if(at)handleAccessRequest(accessRequest,content,at,options);return;}
  const settingAsk=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseSettingAsk(said,addedBrains())??voiceSetting(said):null;
  if(settingAsk){const at=current();if(at&&await handleSettingAsk(settingAsk,content,at,options))return;}
  const anywhereRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseAnywhereRequest(said):null;
  if(anywhereRequest){const at=current();if(at)await handleAnywhereRequest(anywhereRequest,content,at,options);return;}
  const dictateRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseDictateRequest(said):null;
  if(dictateRequest){const at=current();if(at)await handleDictateRequest(dictateRequest,content,at,options);return;}
  const stayRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseStayRequest(said):null;
  if(stayRequest){const at=current();if(at)await handleStayRequest(stayRequest,content,at,options);return;}
  const privacyRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parsePrivacyRequest(said):null;
  if(privacyRequest){const vt=current();if(vt)await handlePrivacyRequest(privacyRequest,content,vt,options);return;}
  const skillRequest=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseSkillRequest(said,allSkills()):null;
  if(skillRequest){const kt=current();if(kt&&handleSkillRequest(skillRequest,content,kt,options))return;}
  const appRequest=!readFile&&!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseAppRequest(said):null;
  if(appRequest){const at=current();if(at&&handleAppRequest(appRequest,content,at,options))return;}
  const thisPc=!task&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseThisPc(said,{playing:musicMeant(said)}):null;
  if(thisPc){const at=current();if(at&&await handleThisPc(thisPc,content,at,options))return;}
  // OWN-HOWTO-1: a question about her own screen gets the real steps, not a guess.
  const ownOk=!task&&!current()?.document&&!current()?.photo&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure;
  const talkAsk=ownOk?parseTalkAsk(said):null;
  if(talkAsk){const at=current();if(at){handleTalkAsk(talkAsk,content,at,options);return;}}
  const howAsk=ownOk?parseOwnHowTo(said):null,ownHow=(howAsk?.id==="name-song"&&music.player.song||howAsk?.id==="begin"&&firstRun?.needed()&&!firstRun.arriving()?.running?null:howAsk?.id==="camera"&&onPc()||howAsk?.id==="says-offline"&&/printer|\btv\b|camera|router/i.test(askedLast(current()))?null:howAsk)??(ownOk&&language==="en"?parseToolAsk(said):null);
  if(ownHow){const at=current();if(at){handleOwnHowTo(ownHow,content,at,options);return;}}
  // UNDO-1: nothing here knows how to take the last thing back. Her model would say "done" to it.
  if(ownOk&&inWords&&/^(?:(?:no|oops|wait|sorry|ok|okay|please)[,.! ]+)*(?:undo(?: (?:that|it|this))?|(?:take|put) (?:that|it|this) back)(?: please)?[.! ]*$/i.test(said)&&current()?.messages.at(-1)?.source&&current().messages.at(-1).source!=="connection"){answerLocally(current(),content,"There is nothing here that I can take back. Tell me how you want it, and I will change it.","access",options);return;}
  const forgets=ownOk&&language==="en"&&!childHere?parseForgetKind(said):null;
  if(forgets){const at=current();if(at){
    if(forgets.kind==="all"){answerLocally(at,content,`${/account/.test(forgets.name)?"There is no account with me. ":""}What I keep is on this device. The Privacy page is open: press Delete beside what should go, or the button at the very end for everything.`,"access",options);void privacy.open();return;}
    const kept=KEPT.find(({id})=>id===forgets.kind),count=countKept(kept,deviceStorage()),{name}=forgets;
    // Her log holds many sorts in one place: deleting that would take the journal with the coffee.
    if(!count)answerLocally(at,content,`There is nothing of that here: ${name}.`,"access",options);
    else if(kept.id==="track"){answerLocally(at,content,`I take these out one at a time. Press × beside what should go, or say “delete my last ${/journal|diary/.test(name)?"journal entry":/weigh/.test(name)?"weight":"expense"}”. To delete the whole log with your journal, press Delete beside it on the Privacy page.`,"track",options);trackView.open(/journal|diary/.test(name)?"journal":/weigh/.test(name)?"weight":/sleep/.test(name)?"sleep":/water/.test(name)?"water":/workout|exercise/.test(name)?"exercise":"money");}
    else{answerLocally(at,content,`The Privacy page is open at your ${name.replace(/^cv$/,"CV")}: ${count} ${count===1?kept.one:kept.many}. Press Delete beside it, and once more to be sure. Nothing can bring it back after that.`,"access",options);void privacy.open("kept",kept.id);}
    return;}}
  const noBill=ownOk?unknownBill(said):"";
  if(noBill){const at=current();if(at){answerLocally(at,content,noBill,"bills",options);return;}}
  const inWindows=!task&&onPc()&&!current()?.document&&!current()?.photo&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure;
  const settingsRequest=inWindows?parseSettingsPage(said)??(opensThat(said)?settingsFor.get(current()?.messages.at(-1)):null):null;
  if(settingsRequest){const at=current();if(at){await handleSettingsPage(settingsRequest,content,at,options);return;}}
  const howTo=inWindows?parseHowTo(said):null;
  if(howTo){const at=current();if(at){handleHowTo(howTo,content,at,options);return;}}
  // PHOTO-SEE-1: the first question after adding a photo is about the photo.
  const seeing=!!current()?.photo&&!current().photo.message;
  // What the home's own things are called decides, so nothing else is caught.
  const homeAsked=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&nativeAvailable()?homeRequest(said):null;
  if(homeAsked){const ht=current();if(ht&&handleHomeRequest(homeAsked,content,ht,options))return;}
  // SAY-IN-1: "how do you say thank you in Japanese", "and in French?", "what is danke in English".
  const sayIn=!task&&!seeing&&!about&&!options.replaceTail&&!options.restoreOnFailure?parseSayInRequest(said,earlierAsks):null;
  if(sayIn){const it=current();if(it){await learnTongues();handleQuickRequest({answer:sayIn.answer,source:"sayin"},content,it,options);return;}}
  // FAR-NEXT-1: "and to Detroit?", "how long by plane" about the way she just measured.
  const farAsk=pageNext&&!task&&!seeing&&current()?.messages.at(-1)?.role==="assistant"?(()=>{const [q,a]=current().messages.slice(-2),way=farLately.get(a)??(a?.source==="exact"&&howFar(q.content)?{...wayIn(q.content),flying:/\b(?:fly|flight|plane)/i.test(q.content)}:null);return way?farNext(said,way)??farNext(content,way):null;})():null;
  if(farAsk){const ft=current();answerLocally(ft,content,farAsk.answer,"exact",options);farLately.set(ft.messages.at(-1),farAsk.way);return;}
  // PRACTICE-TALK-1: "ask me a question like they would", before a job interview.
  const rehearsal=language==="en"&&!task&&!seeing&&!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?answers.here?.practiceTurn(said,current()?.messages??[]):null;
  if(rehearsal){handleQuickRequest({answer:rehearsal,source:""},content,current(),options);return;}
  const quickRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseQuickRequest(said,new Date(),askedLast(current()),askedEarlier(current()),allergyKnown(current()),askedUpTo(current()?.messages??[]).reverse())??(language==="en"&&!current()?.document?toldSum(said,true)??(childHere?null:toldDate(said,true)):null)??(language==="en"?nodTo(said,current()):null)??helloTo(content,current()):null;
  if(childHere&&quickRequest?.faith)quickRequest.answer+=" Your family is good to talk with about this too.";
  if(childHere&&quickRequest?.young)quickRequest.answer=quickRequest.young;
  if(childHere&&quickRequest?.ache)quickRequest.answer="**Tell your mom, your dad or another grown-up that it hurts.** Read this with them.\n\n"+quickRequest.answer;
  // SECOND-WORDS-1: the advice came before it was asked for. Now that it is asked for, it isn't read out again.
  if(quickRequest&&platform==="android"&&!quickRequest.urgent&&quickRequest.answer?.length>200&&current()?.messages.slice(-4).some(m=>m.role==="assistant"&&m.content.endsWith(quickRequest.answer.slice(-160))))quickRequest.answer=/^(?:(?:so|but|and|ok|okay|then|well|now) )*(?:what|how|any|help)\b/i.test(said)?"I'd do it just like that, one step after the other, and the first one today. Which part of it feels hardest to you?":quickRequest.answer.split(/\n/)[0].replace(/(?<=[.!?] )[^.!?]*:$/,"").trim();
  // "That's enough" and "quiet" while music plays are meant for the music, which reads them below.
  const forMusic=quickRequest?.aside&&parseMusicTalk(said,{playing:Boolean(music.player.song),on:music.player.playing||music.player.loading,last:current()?.messages.at(-1)?.source==="music"});
  if(quickRequest&&!forMusic){const qt=current();if(qt)handleQuickRequest(quickRequest,content,qt,options);return;}
  // MAP-TALK-1: "how far is Chicago", measured from the owner's own town.
  const farRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseFarRequest(said):null;
  // Directions to a city whose map is here are worked out on that map.
  if(farRequest&&!(farRequest.how==="turns"&&farRequest.to.spots.some(streets.holds))){const ft=current();if(ft){answerLocally(ft,content,farFromHome(farRequest,homeSpot()),"exact",options);farLately.set(ft.messages.at(-1),wayFromHome(farRequest,homeSpot()));return;}}
  // RELIABLE-1: everyday wording, said the way each view expects it.
  const asked=plainView(said);
  // "Teach me Ode to Joy" is an instrument, not a course.
  const playRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parsePlayRequest(asked):null;
  if(playRequest){const ft=current();if(ft){await handlePlayRequest(playRequest,content,ft,options);return;}}
  const lessonRequest=howAsk?.id!=="begin"&&!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!state.readingDocument?parseLessonRequest(said):null;
  if(lessonRequest){const et=current();if(et&&await handleLessonRequest(lessonRequest,content,et,options))return;}
  // "Take me to Saturn" is a planet; the globe would look for a town.
  const solarRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseSolarRequest(asked)??parseUniverseRequest(asked):null;
  if(solarRequest){const lt=current();if(lt){await handleSolarRequest(solarRequest,content,lt,options);return;}}
  const placesRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parsePlacesRequest(asked):null;
  if(placesRequest){const rt=current();if(rt){if(platform==="android"){answerLocally(rt,content,TOO_HEAVY_WORDS,"access",options);return;}await handlePlacesRequest(placesRequest,content,rt,options);return;}}
  const bodyRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseBodyRequest(asked):null;
  if(bodyRequest){const bt=current();if(bt){await handleBodyRequest(bodyRequest,content,bt,options);return;}}
  const waterRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseWaterRequest(asked):null;
  if(waterRequest){const lt=current();if(lt){await handleWaterRequest(waterRequest,content,lt,options);return;}}
  const wikiRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseWikiRequest(asked):null;
  if(wikiRequest){const kt=current();if(kt){await handleWikiRequest(wikiRequest,content,kt,options);return;}}
  // A child's dictionary would need another book: this one has every word, so handleWordRequest answers a child only about its forms and sounds.
  const wordRequest=!task&&!seeing&&!about&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?(wordSaid?null:parseWordRequest(quickOn||content))??parseWordRequest(said):null;
  if(wordRequest){const vt=current();if(vt&&await handleWordRequest(wordRequest,content,vt,options))return;
    // "What does gracias mean": no English word, and one the app knows.
    const foreign=vt&&foreignWord(said);if(foreign){await learnTongues();handleQuickRequest({answer:foreign.answer,source:"sayin"},content,vt,options);return;}}
  const drawRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseDrawRequest(asked):null;
  if(drawRequest){const kt=current();if(kt){await handleDrawRequest(drawRequest,content,kt,options);return;}}
  const mapRead=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseMapRequest(asked,streets.saved,current()?.messages.at(-1)?.source==="map"?streets.found:null,streets.names)??(freeTalk&&!childHere&&!lookFor?mapTalks()?.first(asked,{saved:streets.saved,areas:streets.names}):null):null;
  // "Restaurants around Times Square", with only the map of Chicago here, is for the web.
  const mapRequest=mapRead?.action==="find"&&mapRead.near&&freeTalk&&streets.saved&&!streets.names.includes(mapRead.near)&&lookUpAsk(content,{code:language})?.kind==="places"&&!(await streets.talk.search(mapRead.near,streets.talk.middle).catch(()=>[])).length||mapRead?.sure===false&&!await mapTalks().knows(mapRead.about)?null:mapRead;
  if(mapRequest){const kt=current();if(kt){
    if(!["open","get","show","find","route"].includes(mapRequest.action)){const told=await mapTalks().alone(mapRequest);if(told){answerLocally(kt,content,told.words,"map",options);if(told.held)mapLately.set(kt.messages.at(-1),told.held);return;}}
    else{await handleMapRequest(mapRequest,content,kt,options);return;}}}
  const physicsRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parsePhysicsRequest(asked):null;
  if(physicsRequest){const ft=current();if(ft){await handlePhysicsRequest(physicsRequest,content,ft,options);return;}}
  const roomRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseRoomRequest(asked):null;
  if(roomRequest){const it=current();if(it){if(platform==="android"){answerLocally(it,content,TOO_HEAVY_WORDS,"access",options);return;}await handleRoomRequest(roomRequest,content,it,options);return;}}
  // ATHENA-WORLD-1: "what's going on in the world?" opens the globe and she
  // briefs from the live feeds. It never waits for the model.
  const worldRequest=!task&&!seeing&&!state.editing&&Object.keys(options).every(key=>key==="keepDraft")&&parseWorldRequest(asked);
  if(worldRequest){const wt=current();if(wt)await handleWorldRequest(worldRequest,content,wt,options.keepDraft);return;}
  // A report on an attached document is written from it, not from the web.
  const jobRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure&&!(current()?.document&&parseStudioRequest(said)?.brief)?parseJobRequest(said):null;
  if(jobRequest&&!parsePulseRequest(said)){const jt=current();if(jt&&jobRequest.action==="start"&&!await awake(jobsView,jt,draft))return;if(jt&&handleJobRequest(jobRequest,content,jt,options))return;}
  const addonRequest=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseAddonRequest(said,addons.installed):null;
  if(addonRequest){const dt=current();if(dt&&handleAddonRequest(addonRequest,content,dt,options))return;}
  const linkRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure&&nativeAvailable()?parseConnectionRequest(said,linkRunner.connections):null;
  if(linkRequest&&(linkRequest.action==="open"||state.model.state==="ready")){const lt=current();if(lt&&handleConnectionRequest(linkRequest,content,lt,options))return;}
  // A page named by the owner opens in their own browser, or its app does.
  const pageRequest=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?(songOffered.has(current()?.messages.at(-1))&&(takesYouTube(said)||answers.here?.onYouTube(said))?videoSearch(songOffered.get(current().messages.at(-1))):null)??parsePageRequest(said):null;
  if(pageRequest){const pt=current();if(pt){await handlePageRequest(pageRequest,content,said,pt,options);return;}}
  const siteRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure&&nativeAvailable()?parseSiteRequest(said):null;
  if(siteRequest){const st=current();if(st&&handleSiteRequest(siteRequest,content,st,options))return;}
  const pulseTopic=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parsePulseRequest(asked):null;
  if(pulseTopic){const pt=current();if(pt&&await handlePulseRequest(pulseTopic,content,pt,options))return;}
  const skyBefore=skyAbout.get(current()?.messages.at(-1));
  const skyRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseSkyTalk(said,{last:skyBefore})??parseSkyAsk(asked,{last:skyBefore?.ask?null:skyBefore}):null;
  if(skyRequest){const st=current();if(st){await handleSkyRequest(skyRequest,content,st,options);return;}}
  const marketsRequest=!task&&!seeing&&!childHere&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseMarketsRequest(asked):null;
  if(marketsRequest){const mt=current();if(mt&&await handleMarketsRequest(marketsRequest,content,mt,options))return;}
  const nowRequest=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!dressingFor(content,current()?.messages.filter(m=>m.role==="user").map(m=>m.content))?parseNowRequest(asked)??(childHere?null:followMoney(said,moneyAsked(current())))??followWeather(said,weatherAsked(current()))??followWeather(turnedTo(said),weatherAsked(current()))??(childHere?null:followTeam(said,gameAsked(current()))??(nowOn?.length?answers.here?.nowAgain(said,nowOn):null)??null):null;
  if(nowRequest){const nt=current();if(nt&&await handleNowRequest(nowRequest.kind==="weather"?weatherStays(asked,nowRequest,weatherAsked(nt)):nowRequest,content,nt,options))return;}
  const moleculeRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseMoleculeRequest(asked):null;
  if(moleculeRequest){const ot=current();if(ot){await handleMoleculeRequest(moleculeRequest,content,ot,options);return;}}
  const musicRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseMusicTalk(said,{playing:Boolean(music.player.song),on:music.player.playing||music.player.loading,last:current()?.messages.at(-1)?.source==="music"})??parseMusicRequest(asked,{playing:Boolean(music.player.song),piece:music.player.song?.piece})??music.find(asked)??parseMusicKind(asked):null;
  if(musicRequest){const ut=current();if(ut){handleMusicRequest(musicRequest,content,ut,options);return;}}
  // "Play Joy to the World": her own music files and the instruments were asked first.
  const songRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseSongRequest(asked):null;
  if(songRequest){const ut=current();if(ut){answerLocally(ut,content,songbookAnswer(songRequest),"songbook",{...options,silent:true});viewLately.set(ut.messages.at(-1),songRequest);musicRests();songbookView.open(songRequest);return;}}
  // MUSIC-TALK-1: last, so what she can play herself never ends here.
  const wantedMusic=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseMusicWanted(said)??(language==="en"?answers.here?.songByName(said,current()?.messages.at(-1)?.source==="music"):null)??null:null;
  if(wantedMusic){const ut=current();if(ut){handleMusicRequest(wantedMusic,content,ut,options);return;}}
  const pieRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parsePieRequest(asked):null;
  if(pieRequest){const gt=current();if(gt){answerLocally(gt,content,`Here is your pie chart.\n\n${answers.here.pieOf(pieRequest.pie)}`,"pie",options);viewLately.set(gt.messages.at(-1),pieRequest);return;}}
  const graphRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseGraphRequest(asked):null;
  if(graphRequest){const gt=current();if(gt){await handleGraphRequest(graphRequest,content,gt,options);return;}}
  const handsRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseHandsRequest(asked):null;
  if(handsRequest){const ct=current();if(ct){if(platform==="android"){answerLocally(ct,content,TOO_HEAVY_WORDS,"access",options);return;}handleHandsRequest(handsRequest,content,ct,options);return;}}
  const chessRequest=!task&&!seeing&&!options.replaceTail&&!options.restoreOnFailure?parseChessAsk(asked):null;
  if(chessRequest){const ct=current();if(ct){await handleChessRequest(chessRequest,content,ct,options);return;}}
  // PAST-ASKS-1: what was asked before, from the chats on this device.
  const pastAsk=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parsePastAsk(said):null;
  if(pastAsk!==null){const pt=current(),past=pt&&pastReply(pastAsk,state.threads,{now:new Date(),current:pt.id,kept:state.keepConversations,private:m=>!!m.care||parsePastAsk(m.content)!==null||!!careNeeded(m.content)||screenInput(m.content).length>0});if(past){answerLocally(pt,content,past,undefined,options);return;}}
  // ANSWER-DOC-1: what she just wrote, as a Word document.
  if(!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&wantsDocument(said)){const dt=current();if(dt&&handleDocumentRequest(content,dt,options))return;}
  const servings=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?asksForServings(said):null;
  if(servings){const rt=current();if(rt&&handleServings(servings,content,rt,options,said))return;}
  if(!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&wantsSheet(said)){const xt=current();if(xt&&handleSheetRequest(content,xt,options))return;}
  const more=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&state.model.state==="ready"&&!state.recapping?oneMore(said):null;
  if(more){const xt=current();if(xt&&handleOneMore(more,content,xt,options))return;}
  if(!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&state.model.state==="ready"&&!state.recapping&&asksToMove(said)){const vt=current();if(vt&&handleMove(content,vt,options))return;}
  const studioRequest=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseStudioRequest(asked):null;
  if(studioRequest&&(!studioRequest.brief||state.model.state==="ready"&&!state.readingDocument&&!state.recapping)){const mt=current();if(mt&&handleStudioRequest(studioRequest,content,mt,options))return;}
  const workshopRequest=!studioRequest&&!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseWorkshopRequest(said):null;
  if(workshopRequest&&(workshopRequest.action==="open"||state.model.state==="ready"&&!state.readingDocument&&!state.recapping)){const wt=current();if(wt&&handleWorkshopRequest(workshopRequest,content,wt,options))return;}
  const meetingRequest=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!screenInput(content).length?parseMeetingRequest(said,{any:meeting.any,live:meeting.live}):null;
  const translateRequest=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure&&!screenInput(content).length?parseTranslateRequest(said):null;
  if(translateRequest){const lt=current();if(lt){await handleTranslateRequest(translateRequest,content,lt,options);return;}}
  if(meetingRequest&&(!meetingRequest.ask||state.model.state==="ready"&&!state.recapping)){const gt=current();if(gt){handleMeetingRequest(meetingRequest,content,gt,options);return;}}
  // What most people ask first, answered at once and only with what is here.
  const helpAsked=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseHelpRequest(said):null;
  if(helpAsked){const ht=current();if(ht){answerLocally(ht,content,helpReply(READY_TOOLS,{...helpAsked,child:childHere,told:ht.messages.filter(m=>m.role==="assistant").map(m=>m.content).join("\n")}),undefined,options);return;}}
  // A screen asked for by its name. Her model can open only some of them.
  const screenAsked=!task&&!seeing&&!state.editing&&!options.replaceTail&&!options.restoreOnFailure?parseScreenName(said,READY_TOOLS):null;
  if(screenAsked){const st=current(),button=$(screenAsked.target);if(st&&button&&!button.disabled&&!button.hidden){openNamed(button,line=>answerLocally(st,content,line??`${screenAsked.name} is open.`,undefined,options));if(screenAsked.target==="nav-wallcal"){const last=st.messages.at(-1);last.source="wallcal";viewLately.set(last,{start:{year:new Date().getFullYear()+(new Date().getMonth()>=9?1:0),month:0},count:12});}return;}}
  // A page that is not here: said plainly, where a phone's small brain would say that it went there.
  const nowhere=platform==="android"&&heard&&language==="en"&&!task&&!seeing&&!about&&!state.editing&&!Object.keys(options).some(key=>key!=="keepDraft")?unknownPlace(said):"";
  if(nowhere){const nt=current();if(nt){answerLocally(nt,content,`I heard “${nowhere}”, and I have no page with that name. Say “open Explore” to see them all, or “fly to” and a place for the globe.`,undefined,options);return;}}
  // PC-WORK-1: find, tidy, open and undo never wait for the model.
  const pcRequest=!task&&!seeing&&onPc()&&!state.editing&&Object.keys(options).every(key=>key==="keepDraft")&&parsePcRequest(said,pcContext());
  // "Insurance", when she asked for a word from the name and no other tool knows it.
  const bareName=filesHere&&!pcRequest?answers.here?.pcReal(said,pcLately(),new Date(),true):null;
  if(bareName&&await handlePcReal(bareName,content,current(),options))return;
  const order=inWindows&&language==="en"&&!childHere&&!seeing?parseOrder(said):null;
  if(order){const xt=current();if(xt){handleHowTo(order,content,xt,options);return;}}
  if(pcRequest?.action==="where"){const xt=current();answerLocally(xt,content,whereReply(pcRequest.file),"pc",options);xt.messages.at(-1).opened=[pcRequest.file];return;}
  if(pcRequest?.action==="more"){const xt=current();el.prompt.value=options.keepDraft??"";xt.draft=el.prompt.value;xt.messages.findLast(m=>m.found?.length).foundAll=true;renderAll();return;}
  // The phone gives her no files, and her small brain would say that it looked.
  const noFiles=platform==="android"&&nativeAvailable()&&!task&&!seeing&&!state.editing&&!Object.keys(options).some(key=>key!=="keepDraft")?phoneFiles(said)||language==="en"&&!childHere&&(answers.here?.phoneReal(said)||answers.here?.phoneTalk(said))||"":"";
  if(noFiles){const xt=current();if(xt){answerLocally(xt,content,noFiles,"access",options);return;}}
  if(pcRequest){const xt=current();if(xt&&await handlePcRequest(pcRequest,content,xt,options.keepDraft))return;}
  // WORLD-TALK-1: "any big ones today", "where is that", right after World has answered.
  const worldNext=!task&&!seeing&&!about&&!state.editing&&language==="en"&&Object.keys(options).every(key=>key==="keepDraft")&&(current()?.messages.at(-1)?.source==="world"||current()?.messages.at(-3)?.source==="world"&&/\b(?:it|that|there|those|them|one|ones)\b/i.test(content))?world.follow(content):null;
  if(worldNext){const xt=current();if(worldNext.words){const words=await worldNext.words();answerLocally(xt,content,words,"world",options);}else followOnGlobe(worldNext.show,content,xt,options.keepDraft);return;}
  if(worldFacts&&!options.shown){options={...options,shown:worldFacts.shown};content=spelled=typed=worldFacts.text;said="";worldFacts=null;}
  // FIRST-WORDS-1: a talk that begins with telling. The phone's small brain often took the wrong end of it.
  const opener=platform==="android"&&language==="en"&&!childHere&&!task&&!seeing&&!about&&!state.editing&&!current()?.document&&!Object.keys(options).some(key=>key!=="keepDraft")&&!/-(?:4|9|3\d)B/i.test(state.model.model??"")?answers.here?.firstWords(said,askedEarlier(current()))??answers.here?.secondWords(said,askedEarlier(current()),answers.here.carriedAnswer):null;
  if(opener){const xt=current();if(xt){handleQuickRequest({answer:opener,source:""},content,xt,options);return;}}
  if(state.readingDocument?.thread===current()){info("She is still reading the document. Ask again in a moment.");return;}
  if(state.model.state!=="ready"){
    if(modelLoading()&&!Object.keys(options).length){
      state.pendingSend={thread:current(),draft};
      renderComposer();
      info("Your message goes out as soon as she is awake. Edit it, or press Cancel to stop it.");
      return;
    }
    if(firstRun?.needed()&&state.model.runtime_source!=="local_server"){
      // WHILE-ARRIVING-1: a hello gets a hello while her brain is downloaded, and a question is kept.
      const now=firstRun.arriving(),at=current();
      if(!now?.running||!at||state.editing||Object.keys(options).some(key=>key!=="keepDraft")){void firstRun.open();return;}
      const said=whileArriving(content,now);
      answerLocally(at,content,said.text,"arriving",options);
      if(said.later){laterAsks.push({thread:at,ask:at.messages.at(-2)});laterTimer||=setInterval(answerLater,800);}
      return;
    }
    // Asked while she sleeps: she wakes up for it.
    if(canWake()&&!Object.keys(options).length){
      state.pendingSend={thread:current(),draft};void startModel();renderComposer();
      info("She is waking up. Your message goes out as soon as she is awake.");
      return;
    }
    info("Load her brain first, under Models in Settings. She never uses the cloud instead.");return;
  }
  const t=current();if(!t)return;
  // ATHENA-RECAP-1: a recap still being written yields to the owner:
  // cancel it (it is retried after this reply) and answer now.
  // A long job gives the model back the same way, and does its step again.
  if(state.recapping||jobThinking){
    state.busy=true;
    await freeModel();
    state.busy=false;
  }
  const mode=state.mode;
  // An edit-send (replaceTail) builds its context from the kept prefix
  // only: the old pair is still in the transcript, but it is not part
  // of this ask, and a recap covering it no longer applies.
  const baseMessages=withoutLetters(options.replaceTail?t.messages.slice(0,options.replaceTail.index):t.messages);
  const recap=validRecap(baseMessages,t.recap);
  // PHOTO-SEE-1: asking again brings back the photo that question had.
  const photo=task||about?null:t.photo??(options.restoreOnFailure??t.messages.slice(options.replaceTail?.index??t.messages.length)).find(m=>m.photo)?.photo;
  if(photo&&!state.model.vision){
    if(options.restoreOnFailure)t.messages.push(...options.restoreOnFailure);
    if(options.restoreOnFailure||options.replaceTail){el.prompt.value=options.failureDraft??options.keepDraft??"";t.draft=el.prompt.value;renderAll();}
    info(photoBlind(state.model));return;
  }
  // A taught task answers the question it was taught with.
  // IT-IS-1: "how far is it", after "tell me about the moon", goes to her model with its word put in. The screen keeps what was written.
  const alone=language==="en"&&!about&&!photo&&!t.document,meantIt=alone?answers.here?.withTopic(content,baseMessages.filter(m=>m.role==="user").map(m=>m.content)):"";
  const question=task?task.ask:toList?toList.ask:toWord||toCook||meantIt||content;
  // DIAGRAM-1: how to write a diagram goes to the model only, on this turn.
  const diagram=parseDiagramRequest(question,{lastAnswer:baseMessages.findLast(m=>m.role==="assistant"&&m.content!==DRAWING_KEPT)?.content});
  // ATHENA-MEANING-1: find what bears on this question, in other words too.
  let score=null;
  if(meaning.available&&!about){
    state.busy=true;
    try{score=await meaning.ask(question);}finally{state.busy=false;}
  }
  const ownLines=baseMessages.filter(m=>m.role==="user").map(m=>m.content);
  const sheAsked=baseMessages.filter(m=>m.role==="assistant").slice(-2).some(m=>/\?\W*$/.test(m.content));
  // TALK-STEADY-1: in the middle of plain talk no other chat is called up. "I miss him already", about a boyfriend, brought back the line
  // about the dog, and made her read everything again (34 s on a PC without a graphics card).
  // Nor by "what do I tell him", which says nothing without the lines before it.
  const midTalk=ownLines.length>0&&!asksOwnLife(content)&&(justTalking(content,ownLines,sheAsked)||leansBack(content));
  const recalled=state.earlier.on&&!about&&mode==="athena"?sentEarlier=steadyEarlier(midTalk?[]:pickEarlier(state.statements,score,{threadId:t.id,notes:state.memory}),sentEarlier,state.statements,{threadId:t.id,notes:state.memory}):[];
  // DOCS-READ-1: the parts of an attached document that fit this question go
  // to the model only. The owner's message stays as they wrote it.
  const attached=!task&&!about&&t.document,documents=[],skill=!task&&!about&&t.skill,way=skill?skillForModel(skill):"";
  let forModel=question;
  if(attached){
    learnPaper(attached);let near=null;if(paperMeaning.size){state.busy=true;try{near=await paperMeaning.ask(question);}finally{state.busy=false;}}
    const tableFacts=factsAbout(attached),picked=pickPassages(attached,question,{budget:documentBudget(historyTokenBudget(state.model.context_tokens)-Math.ceil(tableFacts.length/2)-(reshape?roomFor(reshape.answer.content,reshape.how):0),way+question),near,before:baseMessages.findLast(m=>m.role==="user")?.content});
    documents.push(documentSource(attached,picked,question));
    forModel=documentForModel(attached,picked,tableFacts)+"\n\nThe owner's question about it:\n"+question;
  }
  const listed=task||about||toList||toWord||toCook?"":listsForModel(question,lists,screenInput);
  if(listed)forModel=listed+"\n\n"+(attached?forModel:"The owner's question:\n"+question);
  if(way)forModel=way+"\n\n"+(attached||listed?forModel:"The owner's question:\n"+question);
  // PLANETS-TOLD-1: what is true of the moon goes along when she tells about it.
  const skyFacts=alone&&!task&&!listed&&!way?answers.here?.planetFacts(question):"";if(skyFacts)forModel=skyFacts+"\n\nThe owner says: "+question+"\nTell it in your own words, as if you simply knew it.";
  if(about)forModel=forPicked(question,about.text,about);else if(tongueText)forModel=tongueText;
  // STUDIO-REAL-1: "what does it say about the battery", "quiz me on it": she has the work in front of her.
  const workFacts=alone&&!task&&!listed&&!way&&!skyFacts&&!toList&&!toWord&&!toCook&&studio.work&&!studio.busy&&baseMessages.slice(-6).some(m=>m.source==="studio")?answers.here?.workNote(question,studio.work,platform==="android"?2400:Math.min(5000,documentBudget(historyTokenBudget(state.model.context_tokens),""))):alone&&!task&&!listed&&baseMessages.slice(-4).some(m=>m.source==="prompter")?answers.here?.speechNote(question,prompterView.text,platform==="android"?2400:5000)??"":alone&&!task&&!listed&&baseMessages.slice(-4).some(m=>m.source==="job")?jobTalks()?.note(question,baseMessages,platform==="android"?2400:5000)??"":alone&&!task&&!listed&&/\b(?:it|its|this|that|app|game|code|program|script|buttons?)\b/i.test(question)&&baseMessages.slice(-4).some(m=>m.source==="workshop")&&workshop.projects.some(each=>each.code)?answers.here?.workshopNote(workshop.find(workshopView.shown)??workshop.projects.find(each=>each.code),platform==="android"?2400:5000)??"":"";
  if(workFacts)forModel=workFacts+"\n\nThe owner says about it:\n"+question;
  if(toList)forModel=askForList(forModel,toList.heading,toList.list===SHOPPING);
  // Asked plainly, her small model leaves out the amounts and half the steps.
  const recipeWanted=!!toCook||!task&&!about&&!toList&&!toWord&&!attached&&asksForRecipe(question);
  if(recipeWanted)forModel=askForRecipe(forModel,ownTongue(toCook?content:question));
  // RECIPE-CHANGE-1: "add blueberries" after a recipe. She writes the whole recipe again, so there is one to cook from.
  const recipeChanged=!recipeWanted&&!task&&!about&&!toList&&!toWord&&!attached&&mode==="athena"&&changesRecipe(question)&&!!recipeAmong(baseMessages,{only:true});
  if(recipeChanged)forModel=askForChange(forModel,ownTongue(question));
  const recipeAsked=recipeWanted||recipeChanged;
  const wordsRoom=Math.round((state.model.context_tokens||4096)*.9);
  const plan=prepareRecentMessages(baseMessages,forModel,{reserveTokens:(recalled.length?EARLIER_RESERVE_TOKENS:0)+(recap?RECAP_RESERVE_TOKENS:0)+(diagram?HINT_TOKENS:0)+(photo?PHOTO_TOKENS+Math.ceil(wordsFor(photo.words,wordsRoom).length/3):0)+(reshape?roomFor(reshape.answer.content,reshape.how):0),contextTokens:state.model.context_tokens});
  const photoSeen=photo&&plan.messages.includes(photo.message);
  // TRANSLATE-CHAT-1: what stands behind "translate this to Spanish:" is a text, so no tool, no search and no note is made of it.
  const translates=!task&&!about&&!photo&&!reshape&&(!!wordsWanted||!!tongueText||translatesText(content));
  plan.messages=about?withCutEnd(plan.messages,baseMessages):withPhoto((translates?told=>told:withHelp)(withWayHint(withSumHint(withSayInNote(withGreetings(withBoxHint(withWriteHint(withDiagramHint(withCareHint(withCutEnd(plan.messages,baseMessages),baseMessages),diagram),question,undefined,{room:platform==="android"?200:undefined,whole:!!task}),translates?"":question),question),tongueText||question,baseMessages),question),question),question),photo,wordsRoom);
  if(reshape)plan.messages=workedOn(plan.messages,reshape.answer.content,reshape.how);
  // LOOK-UP-1: "look up", "search for" and "google" are a search, not a wish she may pass over.
  const lookUp=!task&&!about&&!attached&&!toList&&!toWord&&!recipeAsked&&!photo&&!reshape&&!translates&&mode==="athena"?lookFor?{query:searchWords(lookFor),kind:"asked"}:lookUpAsk(content,{before:baseMessages.findLast(m=>m.role==="user")?.content,code:language,fresh:platform==="android"}):null;
  const webOff=!!lookUp&&lookUp.kind!=="record"&&(privacy.offline||state.toolPermissions["web-fetch"]==="deny");
  plan.messages=withWebOffHint(plan.messages,webOff);
  // Nothing to think over when she says her own answer another way.
  const chatty=!task&&!about&&!photo&&!attached&&!lookUp&&!way&&mode==="athena"&&justTalking(asKin(content,state.memory),ownLines,sheAsked);
  const talks=chatty&&platform!=="android";
  // IDEAS-1, and PLAIN-ADVICE-1: "is it rude to say no" has nothing to work out.
  // ADDED-TALK-1: "she's 80 and really sweet", told inside one of her own everyday answers.
  const inHers=!task&&!about&&!photo&&!attached&&!lookUp&&!way&&mode==="athena"&&platform!=="android"&&(appSaid.has(baseMessages.at(-1))&&!baseMessages.at(-1).care||!!answers.here?.inHomeTalk(ownLines)),adds=inHers&&addsToTalk(content,true);
  const advises=!chatty&&!task&&!about&&!photo&&!attached&&!lookUp&&!way&&mode==="athena"&&platform!=="android"&&(asksForAView(content,ownLines)||asksForIdeas(content,ownLines)||asksForWords(content)||adds);
  if(adds)plan.messages=withAddedNote(plan.messages,content,inHers);
  else if(talks)plan.messages=withTalkNote(answers.here?.withOpenNote(plan.messages,question)??plan.messages,question);
  else if(chatty)plan.messages=withLossNote(plan.messages,question,ownLines);
  if(!task&&!about&&!photo&&!attached)plan.messages=withAcheTalk(plan.messages,question,{small:platform==="android"});
  if(platform==="android"&&!task&&!about&&!photo&&!attached)plan.messages=withFixTalk(plan.messages,question);
  // "Make that shorter" is work on her own words: one line says so, and there is nothing to think over.
  const asTold=plan.messages;if(!task&&!about&&!photo&&!attached&&!reshape&&!translates&&!toList&&!lookUp&&!way)plan.messages=withAgain(plan.messages,question);
  const practices=language==="en"&&!task&&!about&&platform!=="android"&&!!answers.here?.answersPractice(content,baseMessages);
  const reworks=platform!=="android"&&plan.messages!==asTold;
  const reasoning=reshape||translates||skyFacts?"off":options.reasoning??thinkingFor(talks||reworks||practices||advises||!!answers.here?.toldNow(content)&&platform!=="android",{level:state.reasoning.level,picked:reasoningPicked(deviceStorage())}),notice=recapNotice(plan,recap);
  // Validate before changing the transcript or clearing the editable draft.
  const continuity={memory:about?[]:sentNotes=memoryPromptNotes(state.memory,{query:question,context:baseMessages.slice(-8).map(m=>m.content),meaning:score,reserveBytes:recalled.reduce((sum,s)=>sum+promptBytes(s),0),keep:sentNotes}),...(recalled.length?{earlier:recalled.map(s=>({date:statementDate(s.ts),text:s.text}))}:{}),moment:momentLabel(new Date()),...(recap?{recap:recap.text}:{})};
  try{validateRequest(mode,plan.messages,reasoning,continuity);}
  catch(error){
    if(options.restoreOnFailure)t.messages.push(...options.restoreOnFailure);
    if(options.restoreOnFailure||options.replaceTail){el.prompt.value=options.failureDraft??options.keepDraft??"";t.draft=el.prompt.value;renderAll();}
    info(plainTrouble(error)+" Your draft is ready to edit.");return;
  }
  stopSpeech();
  const id=++state.requestSeq;
  // KILLED-ASK-1: if the app is closed while she answers, the question waits in the Ask box next time, also one that was spoken or sent at once.
  if(!options.shown&&!task&&!about){const was=t.draft;t.draft=content;persistConversations();t.draft=was;}
  state.busy=true;syncHeroMotion();syncMotion();
  let recapAfter=null,tailReplaced=false;
  const ownAsk=options.shown??content,userMessage={role:"user",content:ownAsk,mode,ts:new Date()};
  if(photo&&!photoSeen){userMessage.photo=photo;photo.message=userMessage;}
  if(about){userMessage.about=about;delete t.about;}
  const correctsNote=/^(?:no|nope|actually|wait|sorry|oops|i mean(?:t)?|correction)\b/i.test(content)?justKept(t):undefined;
  const changedNote=translates||mode!=="athena"||screenInput(content).length?null:outdatedNote(content,state.memory);
  const proposal=translates?null:proposeMemory(wellSpelled(answers.here?.toldNow(content)??(whoSaid(content,t)||content)),state.memory,{findings:screenInput(content),declined:state.declinedProposals,mode})??(changedNote&&!state.declinedProposals.has(changedNote.note)?changedNote:null);
  if(proposal) userMessage.memoryProposal={...proposal,...(correctsNote?{old:correctsNote}:{}),state:"open"};
  t.messages.push(userMessage);
  t.draft="";
  startProgress(t,mode);
  // BOXES-1: tick boxes that were asked for are there, also while she writes.
  state.progress.draft="";state.progress.recipe=recipeAsked;
  // NOT-AGAIN-1: what she said in her last three answers, for plain talk.
  const lately=chatty?baseMessages.filter(m=>m.role==="assistant").slice(-3).map(m=>m.content):null;
  // NAME-ONCE-1: and the owner's name, or somebody from the notes, brought up again and again.
  // PLAIN-REPLY-1: the phone's small brain asks the wrong thing of somebody who only tells something.
  const tells=platform==="android"&&language==="en"&&mode==="athena"&&!photo&&!attached&&!lookUp&&!way&&!toList&&!reshape&&!/-(?:4|9|3\d)B/i.test(state.model.model??"")&&(longAgo(content)||plan.messages.at(-1)?.content===content&&justTells(content,ownLines));
  const heardBefore=tells?baseMessages.filter(m=>m.role==="assistant").slice(-3).map(m=>m.content):null,toldReply=(given,done)=>{const text=withoutNote(given);return tells?plainReply(text,content,heardBefore,{done}):text;};
  const smoothed=!task&&!about&&!recipeAsked&&!translates&&!rewrites&&!asksForText(question)?(text,done=true)=>namesOnce(toldReply(lately?notAgain(text,lately,{done}):text,done),state.memory,baseMessages,question,{done}):null;
  // PRACTICE-TALK-1: after her words about an answer comes the next question of the interview.
  const smooth=state.progress.smooth=smoothed&&language==="en"&&answers.here?(text,done=true)=>answers.here.thenNext(answers.here.safeSaid(answers.here.plainlySaid(smoothed(text,done),ownAsk||content,{done}),ownAsk||content,{done}),content,baseMessages,{done}):smoothed;
  const boxes=state.progress.boxes=!task&&!about&&!translates&&wantsBoxes(question);
  // A phone thinks and speaks with the same few cores, so there she speaks afterwards.
  const mayReadEarly=mode==="athena"&&platform!=="android"&&!task&&!toList&&!toWord&&!toCook&&!diagram&&!rewrites&&!reshape;
  let reading=null;
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;renderAll();
  scrollToLatest();
  info("");
  let follow=null;
  try{
    // APP-AGENT-1 + TOOLS-11: Athena may use the tools her grants
    // allow. Search is available across topics when web access is enabled.
    state.agentCancelled=false;state.turnError="";
    const {webTools:web,...offers}=toolOffers(),webTools=web&&(!toList||ONLINE.test(toList.ask))&&(!recipeAsked||ONLINE.test(content));
    // "A packing list for Rome" is no reason to open Rome over it.
    const views=offers.views&&!toList&&!toWord&&!recipeAsked,openTools=offers.openTools&&!toList&&!toWord&&!recipeAsked;
    // PHONE-2B-1: her tools are four times as much to read as the rest of her instructions, so a phone
    // hears about them only when the message may need one. What changes is searched by the app (lookUp).
    const previousUsedTools=[...t.messages].reverse().find(m=>m.role==="assistant")?.steps?.length>0;
    const intent=platform!=="android"||!!lookUp||phoneToolIntent(content,{previousUsedTools});
    // Words in a photo must never steer a tool, so a photo turn has none.
    const agentOn=!!readFile&&nativeAvailable()||!options.ownOnly&&!photo&&!about&&!reshape&&!translates&&intent&&!isOwnSum(content)&&!helpsFirst(content)&&!answersHerself(content)&&!stillAboutCare(content,baseMessages)&&nativeAvailable()&&(state.shared.length>0||state.writeShared.length>0||webTools||views||openTools);
    const exchanges=[],steps=[],recordings=[],calls=[],pages=[];let offline=false;
    // Asked to look something up with web access off: the owner reads why no search stands here.
    if(webOff){steps.push({label:"Search the web",state:"skipped",summary:WEB_OFF_SEEN});state.progress.steps=steps;}
    // The app makes the search her first step, through the same gate as one she asks for.
    // A record of the world was not asked to be searched, so it never brings up a card: it is searched only when that needs no asking.
    const searchFirst=!!lookUp&&!webOff&&agentOn&&webTools&&state.toolPermissions["web-fetch"]!=="deny"&&(!["record","live","places"].includes(lookUp.kind)||planAgentToolCall(lookUpCall(lookUp.query),state.toolPermissions,content).autoSearch===true);
    const readThis=()=>{if(mayReadEarly)beginEarly(early=reading={id,mode,question,calls});};
    readThis();
    let answer,ran=null,shown=null,found=[];herView=null;
    if(task){
      ran=await runTaughtTask(task,id,steps,recordings,documents,pages);
      if(!ran)return;
      calls.push(...(ran.exchanges?task.steps.map(step=>({...step,state:"done"})):[]));
      if(ran.reply)answer={content:ran.reply};
      else{
        setActivity("Writing her answer from what she read");
        answer=await chatWithQwenStream(mode,taskWindow(plan.messages,ran.exchanges),state.reasoning.level,event=>onStreamEvent(t,id,event),{said:content,continuity});
        if(id!==state.requestSeq)return;
        if(answer.tool_call)throw new Error("Athena asked for a step that is not in this task, so she stopped.");
      }
    }
    // QUICK-REPLY-1: the small model answers a greeting or a simple fact at
    // once. If it fails or runs long, her full brain answers as usual.
    let quick=takesQuickLane({text:content,enabled:state.quickReplies,platform,mode,reasoning:state.reasoning.level,redo:Boolean(options.restoreOnFailure||options.replaceTail),task:Boolean(task||photo||about||listed||toList||toWord||recipeAsked||way||readFile||searchFirst||webOff)||documents.length>0});
    if(quick){
      const {recap:_,earlier:__,...own}=continuity;
      try{answer=await chatWithQwenStream(mode,withHelp(withWayHint(withSumHint([{role:"user",content}],content),content),content),"off",event=>onStreamEvent(t,id,event),{said:content,continuity:own,quick:true});}
      catch(error){
        if(state.agentCancelled||quickLaneStops(error))throw error;
        quick=false;
      }
      if(id!==state.requestSeq)return;
      if(!quick)onStreamEvent(t,id,{kind:"reset"});
    }
    if(!quick&&!task)state.preparedFor=state.model.model;// Her instructions are read with this question.
    for(let step=0;!task&&!quick;step++){
      if(state.agentCancelled)throw new Error("Generation cancelled");
      const offer=agentOn&&canContinueAgent(exchanges)&&!(platform==="android"&&searchFirst&&step>0);
      const work=agentWindow(plan.messages,exchanges);
      setActivity(step?"Writing her answer from what she read":"");
      if(step===0&&readFile&&agentOn)answer={content:"",tool_call:{id:"read-found",name:"read_file",arguments:JSON.stringify(readFile)}};
      else answer=step===0&&searchFirst?{content:"",tool_call:lookUpCall(lookUp.query)}:await chatWithQwenStream(mode,work,reasoning,event=>onStreamEvent(t,id,event),{said:content,edit:rewrites,tools:offer,webTools,views,openTools,continuity});
      // JUST-TALK-1: "he taught me how to fish" is no search for how to fish. Asked again with no tool to call; her prompt is not read again.
      if(step===0&&talks&&answer.tool_call&&!state.agentCancelled){
        onStreamEvent(t,id,{kind:"reset"});
        answer=await chatWithQwenStream(mode,work,"off",event=>onStreamEvent(t,id,event),{said:content,talk:true,tools:offer,webTools,views,openTools,continuity});
      }
      if(id!==state.requestSeq)return;
      if(!answer.tool_call)break;
      // LAST-WORD-1: no step is left, or the owner said no, and she still reaches for a tool. She is asked once more with none
      // to call and answers from what she has read, instead of leaving the owner with an error.
      if(!offer){
        onStreamEvent(t,id,{kind:"reset"});
        answer=await chatWithQwenStream(mode,work,"off",event=>onStreamEvent(t,id,event),{said:content,talk:true,tools:true,webTools,views,openTools,continuity});
        if(id!==state.requestSeq)return;
        if(!answer.tool_call)break;
      }
      // "Let me look that up" is said to its end. The answer comes after it.
      dropEarly(reading,true);readThis();
      // A view covers the chat, so nothing may ask for approval behind it.
      if(shown){answer={content:shown.answer};break;}
      if(!offer)throw new Error("Athena requested another tool after this turn ended.");
      state.progress.draft=state.progress.raw="";
      // NOW-REAL-1: "their quarterback" may go out with the name of the team, which comes from the app's own list.
      const asked=step===0?lookNames?`${content} ${lookNames}`:content:"";
      const decision=await prepareAgentStep(agentInvoke,planAgentToolCall(answer.tool_call,state.toolPermissions,asked,{globe:world.allowed(),owner:content,before:t.messages.slice(-4,-1).map(m=>m.content).join(" ").slice(-1500)}),state.toolPermissions);
      if(id!==state.requestSeq)return;
      if(state.agentCancelled)throw new Error("Generation cancelled");
      // VIEW-FITS-1: a view nobody asked for stays shut. What she already wrote is the answer.
      if(decision.unasked){
        if((answer.content??"").trim().length>=80){answer={content:answer.content};break;}
        exchanges.push({call:answer.tool_call,text:decision.reason,state:"refused"});continue;
      }
      // "Are you sure?" is for her to think about again, not a reason to ask for the internet.
      if(decision.decision==="ask"&&needsInternet(decision)&&onlyDoubts(content)){
        exchanges.push({call:answer.tool_call,text:"Nothing is looked up for this. Go through your last answer once more yourself, and say in one or two sentences if it holds.",state:"refused"});continue;
      }
      // "I mean the interview tomorrow" is no reason to ask for the internet either: they told her something.
      if(decision.decision==="ask"&&needsInternet(decision)&&onlyTold(content)){
        exchanges.push({call:answer.tool_call,text:"Nothing is looked up for this. They told you something. Answer them in one or two sentences from what you know.",state:"refused"});continue;
      }
      // What she knows of the owner is in her notes and in this chat. Nothing about it goes to a search page.
      if(decision.ok&&needsInternet(decision)&&asksOwnLife(content)){
        exchanges.push({call:answer.tool_call,text:"Nothing is looked up for this, because it is about the owner. Answer from what they told you, here and in your notes. If it is not there, say that they have not told you yet.",state:"refused"});continue;
      }
      const entry={label:decision.label||"An unreadable tool request",state:"running"};
      steps.push(entry);state.progress.steps=steps;
      let outcome;
      if(!decision.ok){outcome={ok:false,text:decision.reason};entry.state=decision.denied?"denied":"refused";entry.summary=decision.reason;}
      // NO-INTERNET-1: the internet was just found missing. A second search is not run, and not asked about.
      else if(offline&&needsInternet(decision)){outcome=NO_INTERNET;entry.state="skipped";entry.summary=NO_INTERNET.seen;}
      else{
        let approved=false;
        if(decision.decision==="ask"){
          entry.state="ask";setActivity("Waiting for your approval","Waiting for your approval");
          // The approval is in the chat, so an open globe steps aside for it.
          if(world.isOpen)world.close();
          approved=await askApproval(entry,decision.preview);
          if(id!==state.requestSeq)return;
          if(state.agentCancelled)throw new Error("Generation cancelled");
        }
        if(decision.decision==="ask"&&!approved){
          outcome={ok:false,text:"The owner saw this step and said no to it, so nothing was done. That is a decision, not a missing permission: do not ask for access and do not say how to grant it. Say that you left it undone, then answer without it."};
          entry.state="declined";
        }else{
          entry.state="running";setActivity(decision.label);renderMessages();
          state.activeTool=decision;state.lookedUp=false;syncOlympus();
          outcome=await runAgentTool(decision.name==="show_on_globe"?(_,{what})=>world.present(what):agentRun,decision,approved,state.toolPermissions,asked,content);
          state.activeTool=null;
          if(id!==state.requestSeq)return;
          entry.state=outcome.ok?"done":"failed";entry.summary=outcome.ok?outcome.summary:outcome.seen??outcome.text;syncOlympus();
          if(outcome.offline)offline=true;
          if(outcome.recording)recordings.push(outcome.recording);
          if(outcome.document)documents.push(outcome.document);
          if(outcome.web)pages.push(...outcome.web);
          if(outcome.found)found=outcome.found.files;
          shown=outcome.shown??null;
          if(shown)early=reading=null;   // the view talks
        }
      }
      renderMessages();scrollToLatest();
      if(!AGENT_TOOL_NAMES.includes(answer.tool_call.name))throw new Error(decision.reason);
      exchanges.push({call:answer.tool_call,text:outcome.ok?outcome.text:pageClosed(outcome.text,answer.tool_call.name,exchanges),state:entry.state});
      if(decision.ok)calls.push({name:decision.name,args:decision.args,state:entry.state});
      if(shown?.late){answer={content:shown.answer};break;}
    }
    // LONG-STORY-1: what she wrote is the beginning of a long story. The app asks for the parts
    // after it, each with the story so far, and they come into this one answer as she writes them.
    const tale=!task&&!quick&&!about&&!shown?storyInParts(question,platform==="android"?{room:200}:undefined):null;
    if(tale){
      const asked=agentWindow(plan.messages,exchanges);
      answer=await answers.here.tellInParts(tale,answer,asked.length>38?plan.messages:asked,
        // Asked the same way as the beginning, so what her brain has already read stays read.
        // What she writes goes through the story's own hands first: a sentence it already has is not shown again.
        async(messages,plain,onPart)=>{
          let raw="";
          const part=await chatWithQwenStream(mode,messages,"off",event=>{if(event.kind==="delta"){raw+=event.text;onPart(raw);onStreamEvent(t,id,{kind:"delta",text:""});}else if(event.kind!=="reset")onStreamEvent(t,id,event);},{said:content,tools:!plain&&agentOn&&canContinueAgent(exchanges),webTools,views,openTools,continuity});
          return id===state.requestSeq?part:null;
        },
        {onStory:text=>{if(id===state.requestSeq&&state.progress)state.progress.draft=text;},stopped:()=>state.agentCancelled});
      if(!answer||id!==state.requestSeq)return;
    }
    if(smooth&&!answer.tool_call&&answer.content)answer={...answer,content:smooth(answer.content)};
    // NOTE-DIET-1: a meal that somebody at the table doesn't eat leaves her list.
    const table=!task&&!about&&!answer.tool_call&&answer.content&&!translates?tableRules(question,state.memory,ownLines):[];if(table.length)answer={...answer,content:fittingMeals(answer.content,table)};
    // WHOLE-RECIPE-1: a list and no steps is written once more, and only a whole one takes its place.
    if(recipeAsked&&!quick&&!task&&!answer.cut&&!state.agentCancelled&&onlyIngredients(answer.content)){
      onStreamEvent(t,id,{kind:"reset"});
      const whole=await chatWithQwenStream(mode,agentWindow(plan.messages,exchanges),reasoning,event=>onStreamEvent(t,id,event),{said:content,talk:true,tools:agentOn&&canContinueAgent(exchanges),webTools,views,openTools,continuity})
        .catch(error=>{if(state.agentCancelled)throw error;return null;});
      if(id!==state.requestSeq)return;
      if(whole?.content&&!onlyIngredients(whole.content))answer=whole;
    }
    if(recipeAsked&&answer.content)answer={...answer,content:soundAmounts(answer.content)};
    const stats=replyStats(answer.stats);
    // TRUE-DONE-1: her model copies "I will remind you" from the app's own answers.
    if(rewrites)answer={...answer,content:newText(answer.content,about.text,about.reply)||answer.content};
    if(reshape){
      answer={...answer,content:onlyTheAnswer(answer.content,reshape.answer.content)};
      // It says the same, so it stands on the same pages.
      if(!documents.length&&reshape.answer.documents)documents.push(...reshape.answer.documents);
    }
    // Without thinking first she often begins with a space, and Copy kept it.
    if(/^ \S/.test(answer.content??""))answer={...answer,content:answer.content.slice(1)};
    // NOTE-TRUTH-1: "I will remember that" from her model keeps nothing. It becomes the offer to keep it.
    const promise=!task&&!about&&!shown&&mode==="athena"&&!asksForText(question)&&!calls.some(call=>call.state==="done")?promisedNote(answer.content):null;
    if(promise){
      const words=promise.note||(userMessage.memoryProposal?"":noteFromChat([userMessage],isLocalCommandText)??""),note=words&&normaliseNote(namedNote(words,ownLines));
      if(note&&!userMessage.memoryProposal&&!/^(?:he|she|his|her)\b/i.test(note)&&note.length<=MEMORY_LIMITS.maxNoteChars&&!looksSecret(note)&&!screenInput(note).length)userMessage.memoryProposal={kind:"said",note,...(correctsNote?{old:correctsNote}:{}),state:"open"};
      // "I'll remember that" was all she said to "I have 4000 dollars in debt": then a plain word comes first.
      answer={...answer,content:[promise.rest||inLanguage("Thank you for telling me."),inLanguage(userMessage.memoryProposal?KEEP_ASK:"Say “remember that” followed by what I should keep, and I will.")].filter(Boolean).join(" ")};
    }
    const untrue=!task&&!about&&!shown&&mode==="athena"?untrueDone(answer.content,calls,asksForText(question)||toList&&linesOf(answer.content,"asked",toList.heading).length>0):"";
    const leaned=quick||untrue?[]:usedEarlier(recalled,answer.content,question),from=untrue?[]:reshape?reshape.answer.web??[]:webSources(pages,answer.content,ownAsk);
    const written={role:"assistant",content:untrue?whatIsTrue(untrue,state.reminders,due=>{const at=dueLabel(due,new Date());return dueWords(at,language)??at;},inLanguage):mode==="athena"&&!task&&!about?openLists(withoutSaveLine(withoutAside(answer.content,question),question),{boxes}):answer.content,mode,ts:new Date(),...(readFile?{readFrom:real.file}:{}),...(steps.length?{steps}:{}),...(recordings.length?{recordings:mergeRecordings(recordings)}:{}),...(documents.length?{documents}:{}),...(found.length?{found}:{}),...(stats?{stats}:{}),...(answer.cut===true?{cut:true}:{}),...(quick&&answer.quick===true?{quick:answer.model}:{}),
      ...(leaned.length?{recalled:leaned}:{}),...(from.length?{web:from}:{}),...(rewrites?{plain:true}:{}),...(skill?{skill:skill.name}:{}),
      ...(task?{source:"task"}:shown?.late?{source:"last30"}:{}),...(calls.length?{did:{ask:question,calls}}:{})};
    const reply=reading?.message?Object.assign(reading.message,written):written;
    // "Cancel it" or "move it to 10:30" said next means the one she just named.
    if(untrue==="reminder"&&state.reminders.length){const last=newestReminder(state.reminders);reply.source="reminder";reminderAbout.set(reply,{kind:"set",ids:[last.id]});}
    // ANOTHER-WAY-1: what she answered before stays behind the new one.
    const earlier=options.restoreOnFailure?.at(-1);if(earlier?.role==="assistant"&&!earlier.source&&!reply.source)keepEarlier(reply,earlier);
    t.messages.push(reply);
    if(options.replaceTail){t.messages.splice(options.replaceTail.index,options.replaceTail.count);tailReplaced=true;}
    const put=toList?listFromAnswer(toList,reply):toWord?documentFromReply(reply,question,t):null;if(put)t.messages.push(put);
    const dinner=toCook&&!again&&!reply.cut?recipeUnder(t,reply):null;
    state.aegisBlock=0;
    if(t.title==="New conversation"||options.retitle)t.title=conversationTitle(ownAsk);
    const saveNotice=persistConversations(true);
    syncMeaning();
    // ONCE-DRAWN-1: the turn ends below without a pause, and there the screen is drawn. Drawn here as well, every
    // answer was laid out twice before anybody saw it. Where the reader stood is asked while the old words still stand.
    follow=nearLatest();
    const teachable=!task&&!shown&&!state.tasks.length&&calls.filter(call=>call.state==="done").length>1&&"To have me do this again, say “learn that as” and a name.";
    info([notice,saveNotice,teachable].filter(Boolean).join(" "));
    // Auto-speak is Athena-only: Aegis is never spoken unbidden
    // (docs/VOICE.md — Aegis speaks verdicts, and stays visual here).
    // It starts after the closing notice so a Kokoro silence reason
    // is the notice left standing, never overwritten by it.
    // Someone who spoke to her is answered out loud.
    // A view she opened does its own talking; on a phone it stays quiet
    // while she is still writing, so there she reads the answer. A view that
    // had only its own description to say was kept quiet (SHOW-VIEW-2): she
    // opened it to answer a question, and her answer is what is read.
    if(dinner||shown&&(shown.late||!herView?.quiet&&platform!=="android")){/* The view speaks. */}
    // ATHENA-WORLD-4: an answer about what is on the globe is said there.
    // World says its own questions' answers itself.
    else if(world.isOpen&&!worldAsking&&calls.some(call=>call.name==="show_on_globe"&&call.state==="done")){
      void world.say(speechText(reply.content).text);
    }else if(answersAloud(mode)){
      // APP-FACE-2 slice 2: auto-speak streams through the same
      // speech-stream plan as Listen (startSpeechStream above).
      afterSpeech=put?{of:reply,say:put}:null;
      if(!finishEarly(reading,reply))startSpeechStream(reply);
      reading=null;
    }
    recapAfter=t;
    // The kitchen may ask her at once, so it opens when this turn is over.
    if(dinner)setTimeout(()=>kitchen.open(dinner));
    else if(toCook&&!again&&!options.cook)info("She did not write that one in steps. Ask for the recipe again, then press Cook with me.");
    // Its search asks the model too, so it starts once this turn is over.
    if(shown?.late)setTimeout(()=>shown.late(reply,()=>{persistConversations();renderAll();}));
  }catch(error){
    if(id!==state.requestSeq)return;
    // STOP-KEEP-1: stopped, not failed. What she had already written stays,
    // and "Go on" carries on from there.
    const written=state.agentCancelled&&!options.replaceTail&&!options.restoreOnFailure&&t.messages.at(-1)===userMessage?stoppedAnswer(state.progress?.draft):"";
    if(written){
      t.messages.push({role:"assistant",content:written,mode,ts:new Date(),cut:true,stopped:true,...(state.progress.steps?.length?{steps:state.progress.steps}:{})});
      if(t.title==="New conversation")t.title=conversationTitle(ownAsk);
      persistConversations(true);syncMeaning();
      if(!state.pendingSend)info("");
      return;
    }
    if(t.messages.at(-1)===userMessage)t.messages.pop();
    // A failed edit (replaceTail) has nothing to restore: the old pair
    // never left the transcript; only the edited words go back as draft.
    // Past the splice (tailReplaced) the replacement already happened:
    // the new pair stays and the composer returns to the owner's stash.
    if(options.replaceTail&&tailReplaced){
      t.draft=options.keepDraft??"";
      el.prompt.value=t.draft;
    }else if(options.replaceTail){
      t.draft=options.failureDraft??options.keepDraft??"";
      el.prompt.value=t.draft;
    }else if(options.restoreOnFailure){
      // A failed Try again keeps the answer the owner already had.
      t.messages.push(...options.restoreOnFailure);
      t.draft=options.failureDraft??options.keepDraft??"";
      el.prompt.value=t.draft;
    }else if(!(state.agentCancelled&&state.pendingSend))giveBack(t,options.shown??draft);
    const message=String(error);
    // Asked again by itself only when nothing was done for it yet.
    if(!Object.keys(options).some(key=>key!=="keepDraft")&&!state.agentCancelled&&!state.progress?.steps?.length&&brainGone(message))lostTurn={thread:t,draft,message};
    // Aegis delivers his own verdict, in his own cast voice, when
    // the user has voice on. The words stay laconic by design.
    if(message.includes("Aegis blocked this message")||/^(?:Error: )?Aegis (?:withheld|refused)/.test(message)){
      // APP-UI-OVERALL-2: the block also raises his card in the
      // Inspector (the still's blocked layout) until dismissed.
      state.aegisBlock=Date.now();state.aegisReason=message;
      if(state.voice.autoSpeak) playClip("aegisBlocked");
    }else if(!state.agentCancelled&&!lostTurn) state.turnError=message;
    info(lostTurn?"Her brain stopped in the middle of that. One moment.":plainTrouble(message)+(options.replaceTail&&tailReplaced?" Your edited message and its new answer are kept.":options.failureDraft?" Your earlier message and answer are kept; your edit is ready to send again.":options.restoreOnFailure?" Your previous answer is kept.":" Your draft is ready to edit or send again."));
    if(/Qwen did not respond|not started|could not start/i.test(message)){
      state.model={...state.model,state:"error",description:message};
    }
  }finally{
    // Stopped, failed, or shown another way: nobody finished what she began to read.
    dropEarly(reading);
    if(early?.id===id)early=null;
    if(state.agentCancelled&&id===state.requestSeq&&state.speechStream==="speaking")stopSpeech();
    stopProgress();
    if(state.approval)resolveApproval(false);
    setActivity("");state.activeTool=null;
    state.busy=false;syncHeroMotion();syncMotion();
    deliverDueReminders();
    const followLatest=follow??nearLatest();
    renderAll();
    if(followLatest) scrollToLatest();
    if(!mobileLayout.matches&&document.activeElement===body) el.prompt.focus({preventScroll:true});
    // The periodic poll may have fired while busy and returned early.
    // Restart it after every response so runtime status cannot go stale.
    clearTimeout(state.poll);
    void refreshStatus(true);
    if(recapAfter) refreshRecap(recapAfter);
  }
}

// ATHENA-RECAP-1: after a reply, bring her recap up to date with the
// messages that left the window (ui/conversation-recap.mjs). Runs
// quietly while the owner reads; a new message cancels it.
function refreshRecap(t){
  if(state.recapping||jobThinking||state.busy||!nativeAvailable()||state.model.state!=="ready")return;
  const omitted=prepareRecentMessages(withoutLetters(t.messages),"",{reserveTokens:RECAP_RESERVE_TOKENS,contextTokens:state.model.context_tokens}).omittedMessages;
  const plan=recapPlan(withoutLetters(t.messages),t.recap,omitted);
  if(!plan)return;
  state.recapping=(async()=>{
    try{
      const next=applyRecap(withoutLetters(t.messages),plan,await recapConversation(plan.previous,plan.messages));
      if(next) t.recap=next;
    }catch{
      // Cancelled, refused or failed: the chat keeps working on its
      // recent turns, and the notice says so on the next send.
    }finally{state.recapping=null;}
  })();
}

$("new-chat").addEventListener("click",()=>{toChat();openNewChat();});
el.prompt.addEventListener("input",()=>{scheduleDraftSave();renderComposer();syncPresence();brainBack();});
el.prompt.addEventListener("focus",()=>syncPresence());
el.prompt.addEventListener("blur",()=>syncPresence());
// ASK-AGAIN-1: the up arrow in the empty box brings back what was asked in this chat.
const askAgain=createRecall(()=>(current()?.messages??[]).filter(m=>m.role==="user").map(m=>m.content));
el.prompt.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&state.editing&&!event.isComposing){event.preventDefault();event.stopPropagation();cancelEdit(true);return;}
  if(!state.editing&&recallInto(askAgain,event,el.prompt))return;
  if(event.key==="Enter"&&!event.shiftKey&&!event.isComposing){
    event.preventDefault();el.form.requestSubmit();
  }
});
typeAtOnce(el.prompt,{free:()=>$("oly-panel").hidden});
pageKeys(document,{still:()=>motionHeld||matchMedia("(prefers-reduced-motion: reduce)").matches});
el.form.addEventListener("submit",event=>{event.preventDefault();submitPrompt();});
el.clear.addEventListener("click",()=>{const had=el.prompt.value;el.prompt.value=had?"":el.clear.kept??"";el.clear.kept=had;scheduleDraftSave();renderComposer();el.prompt.focus();});
el.cancel.addEventListener("click",async()=>{
  stopTalking();
  if(state.pendingSend&&!state.busy){cancelQueuedAsk();renderComposer();el.prompt.focus();return;}
  await cancelAnswer();
});
async function cancelAnswer(){
  el.cancel.disabled=true;
  state.agentCancelled=true;
  dropEarly(early);   // quiet at once, not when the model has ended
  if(state.approval)resolveApproval(false);
  try{info("Stopping…");await cancelQwen();}
  catch(error){info(plainTrouble(error));}
  finally{el.cancel.disabled=false;}
}
// Stops the answer under way and waits, up to 10 seconds, until it has ended.
async function stopAnswering(){
  if(state.pendingSend)cancelQueuedAsk();
  if(state.busy)await cancelAnswer();
  for(let tries=0;state.busy&&tries<100;tries++)await new Promise(done=>setTimeout(done,100));
  if(state.busy)return;
  state.turnError="";
  // A stopped question goes back into the box. A spoken one is replaced by
  // the new words; a typed one stays there.
  if(el.prompt.value.trim()===spokenAsk)el.prompt.value="";
}
el.find.addEventListener("click",openSearch);
// Pressed twice, because nothing brings all of them back.
let sureOfAll=0;
const notSure=()=>{clearTimeout(sureOfAll);sureOfAll=0;const all=$("delete-chats");all.textContent="Delete all chats";delete all.dataset.sure;};
$("delete-chats").addEventListener("click",()=>{
  if(!sureOfAll){const all=$("delete-chats");all.textContent="Delete all for good?";all.dataset.sure="";sureOfAll=setTimeout(notSure,4000);return;}
  notSure();
  const problem=forgetBusy()||forgetKept.chats();
  if(problem){el.searchStatus.textContent=problem;return;}
  clearTimeout(state.dropped?.timer);state.dropped=null;chatsChanged();el.searchStatus.textContent="All chats are deleted.";el.searchQuery.focus();
});
el.searchDialog.addEventListener("close",()=>{if(sureOfAll)notSure();});
function answerKeep(keep){
  state.keepAsked=true;try{deviceStorage()?.setItem(KEEP_ASKED,"1");}catch{/* Asked again next time. */}
  if(keep){const box=$("keep-conversations");box.checked=true;box.dispatchEvent(new Event("change"));if(state.keepConversations&&!state.historyProblem)infoBriefly("Your chats stay on this device from now on.");}
  renderThreads();
}
$("keep-chats").addEventListener("click",()=>answerKeep(true));
$("drop-chats").addEventListener("click",()=>answerKeep(false));
$("session-new").addEventListener("click",()=>{
  if(state.busy||state.pendingSend){el.searchStatus.textContent="Wait for the pending message first.";return;}
  el.searchDialog.close();
  toChat();openNewChat();
});
$("search-close").addEventListener("click",()=>el.searchDialog.close());
el.searchQuery.addEventListener("input",renderSearch);
el.searchQuery.addEventListener("keydown",event=>{
  if(event.key==="Enter"&&!event.isComposing){
    event.preventDefault();
    el.searchResults.querySelector("button")?.click();
  }
});
$("open-photos").addEventListener("click",()=>$("nav-photos").click());
const MORE_THINGS={photo:"photos",word:"read",screen:"pc",folder:"folders",write:"files",text:"writer",skill:"skills",brain:"models"};   // RAIL-3D-1: the same small pieces as everywhere
for(const button of $("oly-more").querySelectorAll("[data-sign]")){const thing=MORE_THINGS[button.dataset.sign];if(!thing){button.prepend(sign(document,button.dataset.sign));continue;}
  const mark=document.createElement("i");mark.className="oly-sign";mark.ariaHidden="true";mark.style.setProperty("--icon",`url(./assets/signs/${thing}.webp)`);button.prepend(mark);}
$("attach-file").accept=DOCUMENT_ACCEPT;
$("attach-document").addEventListener("click",()=>$("attach-file").click());
$("attach-file").addEventListener("change",event=>{const file=event.target.files[0];event.target.value="";void attachDocument(file);});
$("attach-photo").addEventListener("click",()=>$("attach-photo-file").click());
$("look-screen").addEventListener("click",()=>void lookAtScreen());
$("change-brain").addEventListener("click",()=>void openModels());
$("attach-photo-file").addEventListener("change",event=>{const file=event.target.files[0];event.target.value="";void attachPhotoFile(file);});
// ADD-TEXT-2: a long pasted text becomes a document to ask about. The box holds
// 12,000 characters and used to cut off the rest without a word.
const PASTE_LIMIT=6000;
document.addEventListener("athena:document",event=>void attachDocument(event.detail));
skillNow.read=()=>current()?.skill??null;
document.addEventListener("athena:skill",event=>{
  if(!event.detail){if(answering())info("Wait for the current step to finish, then choose the skill.");else dropSkill();closeMenu();el.prompt.focus();return;}
  const refused=takeSkill(event.detail);info(refused||`${event.detail.name} is on. Ask your question.`);closeMenu();el.prompt.focus();});
// DROP-1: files dropped anywhere on the window, or pasted into the box.
function takeFiles({to,files}){
  // Photos is open: photos dropped on it are looked at there.
  if(files.every(file=>kindOf(file)==="photo")&&photos.take(files))return;
  if(to==="nowhere"){info(files.length===1&&otherFile(files[0].name)||"I can take PDF, Word, Excel and text files, books, photos, songs and 3D scans. This is something else.");return;}
  if(to==="songs"){music.open();music.choose(files);return;}
  if(to==="book"){void books.take(files[0]);return;}
  if(to==="sheet"){void sheetView.take(files[0]);return;}
  if(to==="scan"){places.open({scan:true});void places.openScan(files[0]);return;}
  // What she reads is asked about in the chat, so a full-screen view steps aside.
  if(document.querySelector("dialog:is(.pulse,.world)[open]"))toChat();
  if(to==="list")olympus.take(files);else void(to==="photo"?attachPhotoFile:attachDocument)(files[0]);
}
const dropped=createDrop($("drop-here"),{
  open:()=>!childHere&&!document.querySelector("dialog:modal"),
  motion:()=>document.documentElement.dataset.motion==="running"&&!reduceMotion.matches,
  orb:()=>($("oly-touch").checkVisibility()?$("oly-touch"):$("oly-seat")).getBoundingClientRect(),
  expect:on=>olympus.expect(on),arrived:()=>olympus.beat(),take:takeFiles,
});
el.prompt.addEventListener("paste",event=>{
  // Cells from a spreadsheet come as words and as a picture of them. The words are meant.
  const words=event.clipboardData?.getData("text/plain")??"",files=words.trim()?[]:[...event.clipboardData?.files??[]];
  if(words.length>PASTE_LIMIT&&!answering()&&!state.readingDocument&&!state.editing){
    event.preventDefault();void attachDocument(new File([words],"Pasted text",{type:"text/plain"}));return;
  }
  if(!files.length||childHere)return;
  event.preventDefault();
  dropped.take(files);
});
$("nav-files").addEventListener("click",()=>{closeMenu();olympus.choose("file");});
$("nav-folders").addEventListener("click",()=>{closeMenu();olympus.choose("folder");});
$("read-aloud").addEventListener("click",()=>interruptSpeech("barge_in"));
// Stopping her voice in the middle of a routine ends the routine too.
$("read-aloud").addEventListener("click",()=>routineRunner.stop());
$("voice-in").addEventListener("click",toggleVoiceIn);
$("nav-wake").addEventListener("click",()=>{closeMenu();void toggleWake();});
$("vision-look").addEventListener("click",invokeVisionLook);
$("nav-voice").addEventListener("click",()=>{
  closeMenu();
  // Turning voice ON needs Kokoro; turning it off always works,
  // even when a stored on-choice meets a device without her voice.
  if(!voiceAvailable()&&!state.voice.autoSpeak){
    info(voiceSilenceReason({status:state.neuralVoice,persona:"athena"}));return;
  }
  state.voice=saveVoiceSettings({...state.voice,autoSpeak:!state.voice.autoSpeak});
  renderVoice();
  if(state.voice.autoSpeak)warmVoice();
  if(state.voice.autoSpeak && state.speechStream==="speaking"){
    // Keep the current answer in control of both sound and lip motion.
    infoBriefly("Voice on. Athena will read future answers aloud.");
  }else if(state.voice.autoSpeak&&state.voice.who&&state.voice.who!==HERS){
    // The clip below was recorded in the voice she starts with.
    info("");void sayVoice();
  }else if(state.voice.autoSpeak){
    // Athena confirms in her own cast clip. A clip that cannot
    // play stays silent with this visible notice — the line is
    // never handed to another voice.
    const clipNotice="Voice on. Athena will read her answers aloud in her Kokoro voice; the confirmation clip could not play.";
    const clip=playClip("athenaVoiceOn",{onError:()=>info(clipNotice)});
    if(!clip.ok) info(clipNotice);
  }else{stopSpeech();renderMessages();}
});
// PACE-1: how fast she speaks. The next words she says are at the new speed.
// PACE-2: also in the middle of an answer, from her next sentence on.
function setPace(rate){onceAt=null;state.voice=saveVoiceSettings({...state.voice,rate});renderVoice();if(state.speechStream==="speaking")neuralPlayer?.remake();}
$("voice-pace").addEventListener("click",()=>{
  setPace(PACES[(paceAt(state.voice.rate)+1)%PACES.length]);
  void sayPace();
});
/** One line at the chosen speed, unless she is speaking or listening already. */
async function sayPace(){
  const mine=++paceAsked;
  await new Promise(done=>setTimeout(done,350));
  if(mine!==paceAsked||talkingNow()||state.voiceIn!=="off"||mustBeQuiet())return;
  await player().speakChunk([{text:inLanguage("This is how fast I speak now."),index:0}],0).catch(()=>{});
}
let paceAsked=0;
// HER-VOICES-1: which voice she speaks in. As with her speed, the next passage is in the new one.
function setVoice(who){state.voice=saveVoiceSettings({...state.voice,who});renderVoice();if(state.speechStream==="speaking")neuralPlayer?.remake();}
/** One line in the chosen voice. Pressed one after the other, only the last is said. */
async function sayVoice(){
  const mine=++paceAsked;
  await new Promise(done=>setTimeout(done,250));
  if(mine!==paceAsked||talkingNow()||state.voiceIn!=="off"||mustBeQuiet())return;
  // German she cannot say yet, so there the line is English.
  const line="Hello, I am Athena. This is how I sound when I read to you.";
  await player().speakChunk([{text:language==="de"?line:inLanguage(line),index:0}],0).catch(error=>{if(mine===paceAsked)info(`I could not say a line in this voice: ${troubleNext(error)}`);});
}
const voicesPage=createVoicesPage($("voices"),{current:()=>state.voice.who,choose(who){setVoice(who);if(!talkingNow())neuralPlayer?.stop();void sayVoice();},hush(){paceAsked++;if(!talkingNow())neuralPlayer?.stop();}});
$("nav-voices").addEventListener("click",()=>{closeMenu();voicesPage.open();});
// What the owner had chosen before asking her to think more or less; a choice by hand ends it.
let thoughtBefore=null,pickedBefore=false;
$("reasoning-select").addEventListener("change",event=>{
  thoughtBefore=null;
  state.reasoning=saveReasoningSettings({level:event.target.value});
  renderReasoning();renderStatus();
  info(state.reasoning.level==="default"
    ?"She decides herself how long to think."
    :"Thinking: "+REASONING_LABELS[state.reasoning.level]+", from your next message on.");
});
$("quick-replies").addEventListener("change",event=>{
  state.quickReplies=saveQuickReplies(event.target.checked,deviceStorage());
  state.quickHelper="off";state.preparedFor="";
  renderQuickReplies();prepareModel();
  infoBriefly(state.quickReplies?"Quick replies on.":"Quick replies off. Every message gets her full brain.");
});
// Models: the real list, on the Settings page.
const openModels=()=>{closeMenu();olympus.open("settings","models");return lookAtPc();};
$("nav-model").addEventListener("click",()=>void openModels());
/** Again each time the page opens: a download has changed the free space. */
async function lookAtPc(){if(platform!=="windows")return;try{state.pc=readPc(await checkPc());renderModels();}catch{/* The page then says nothing about this PC. */}}
$("nav-permissions").addEventListener("click",()=>{closeMenu();olympus.open("settings","permissions");});
$("nav-about").addEventListener("click",()=>{closeMenu();aboutView.open();});
el.menu.addEventListener("click",()=>{
  if(body.classList.contains("menu-open")){closeMenu(true);return;}
  body.classList.add("menu-open");
  el.menu.setAttribute("aria-expanded","true");
  el.backdrop.hidden=false;
  el.main.inert=true;
  // New chat is below the model list. Start at the visible workspace links.
  $("workspace-menu").scrollTop=0;
  $("menu-close").focus({preventScroll:true});
});
for(const node of [el.backdrop,$("menu-close")])node.addEventListener("click",()=>closeMenu(true));
el.workspace.addEventListener("scroll",updateLatestControl,{passive:true});
el.jumpLatest.addEventListener("click",()=>{
  $("conversation").focus({preventScroll:true});
  el.workspace.scrollTop=endOfChat();updateLatestControl();
});
window.addEventListener("resize",()=>{keepRoom();updateLatestControl();});
// TYPING-1: who stands at the end of the chat stays there when the phone's keyboard opens, or the Ask
// box grows; the last lines went behind them. Who reads further up keeps the line that is read.
const chatRoom={width:0,height:0};
new ResizeObserver(()=>{
  const {clientWidth:width,clientHeight:height,scrollHeight,scrollTop}=el.workspace;
  if(!height)return;
  // The empty room under a short answer (keepRoom) is not its end.
  const under=scrollHeight-spare-scrollTop,ended=width===chatRoom.width&&under>height&&under<=chatRoom.height+32;
  Object.assign(chatRoom,{width,height});
  if(ended){el.workspace.scrollTop+=under-height;updateLatestControl();}
}).observe(el.workspace);
// On a phone a question of more than one line gets the whole width of the Ask box, and the buttons stand
// below it: between them a line held three words.
new ResizeObserver(()=>{
  const box=$("composer");
  if(!el.prompt.value||"tall" in box.dataset||el.prompt.clientHeight<box.querySelector("summary").offsetHeight*1.3)return;
  box.dataset.tall="";tallFrom=el.prompt.value.length;
}).observe(el.prompt);
document.addEventListener("keydown",event=>{
  if(event.defaultPrevented||event.isComposing||document.querySelector("dialog:modal")) return;
  if((event.ctrlKey||event.metaKey)&&!event.altKey){
    if(event.key.toLowerCase()==="n"){
      event.preventDefault();toChat();openNewChat();
    }
    if(event.key.toLowerCase()==="f"&&!state.busy){
      event.preventDefault();openSearch();
    }
    // TAB-KEYS-1: Ctrl+1 to 8 open the tabs in their order, Ctrl+comma opens Settings.
    const tab=event.shiftKey?null:tabForKey(event,document.querySelectorAll(".oly-tab[data-group]"));
    if(tab){event.preventDefault();tab.click();}
    // OWN-WINDOW-1: Ctrl+P prints the open chat. The browser's own printing shows an empty sheet.
    if(event.key.toLowerCase()==="p"&&!event.shiftKey){
      event.preventDefault();const open=$("olympus").dataset.view==="chat"&&current();if(open)useChat("print",open);
    }
  }
  if(event.key==="Escape"){
    // Escape leaves a view that stands beside the tabs.
    if(document.querySelector("dialog[open]"))return;
    // A small list closes by itself, also when the keyboard is somewhere else.
    if(document.querySelector(".answer-ways:popover-open"))return;
    // An open edit is cancelled by Esc outside the composer (the
    // composer's own handler covers the composer and stops
    // propagation). A handler that already claimed this Esc keeps
    // precedence via the defaultPrevented guard above. One Esc does
    // one thing: the menu is not also closed on this press.
    if(state.editing){event.preventDefault();cancelEdit(true);return;}
    if(state.pendingSend){event.preventDefault();cancelQueuedAsk();renderComposer();return;}
    // Esc stops an answer while it is being written.
    if(state.busy&&!el.cancel.hidden&&!el.cancel.disabled){event.preventDefault();el.cancel.click();}
    // Esc stops her voice, as "Stop speaking" does. That press does nothing else.
    else if(!$("read-aloud").hidden){event.preventDefault();$("read-aloud").click();return;}
    if(body.classList.contains("menu-open"))closeMenu(true);
    else olympus.dismiss();
  }
});
// PHONE-BACK-1: Android's back gesture, asked by MainActivity.kt.
if(platform==="android")globalThis.athenaBack=()=>goBack(document,{
  menu(){if(answerWays.close()||againWays.close()||chatWays.close())return true;if(!body.classList.contains("menu-open"))return false;closeMenu(true);return true;},
  home(){
    if($("oly-more").open){$("oly-more").open=false;return true;}
    if($("olympus").dataset.view==="home"&&$("oly-panel").hidden)return false;
    olympus.dismiss();return true;
  },
});
// The owner's own motion switch holds every ambient animation until
// resumed; focus and visibility pausing add to it.
let motionHeld=false;
function syncMotion(focused=document.hasFocus()){
  if(motionHeld||document.hidden||!focused)stopMic();
  // While she answers on a phone everything rests but her orb, which shows it.
  const still=motionHeld||document.hidden||!focused,root=document.documentElement;
  root.dataset.motion=still?"paused":platform==="android"&&state.busy?"resting":"running";
  root.toggleAttribute("data-still",still);
}
function openDownloads(){$("nav-model").click();$("pack-settings").scrollIntoView({block:"start"});}
const languagePage=createLanguagePage($("language"),{
  voice:()=>nativeAvailable()?tongues.about():null,downloads:openDownloads,busy:forgetBusy,notify:info,restart(){syncComposerDraft();persistConversations();location.reload();}});
$("nav-language").addEventListener("click",()=>{closeMenu();languagePage.open();});
$("language-now").textContent=LANGUAGES.find(({code})=>code===language)?.name??"";
// PROFILE-1: a page for the people, and what a child's profile leaves out.
// Native code refuses the same things; this keeps them from being offered.
const profiles=createProfiles($("profiles"),{
  who,available:nativeAvailable(),storage:()=>localStorage,busy:restartBusy,
  call:(name,args)=>globalThis.__TAURI__.core.invoke(name,args),
  settle(){syncComposerDraft();persistConversations();},restart(){location.reload();},removed(id){void bookFiles.erase(id).catch(()=>{});void workFiles.erase(id).catch(()=>{});void recordings.sounds.erase(id).catch(()=>{});},
});
$("nav-profiles").addEventListener("click",()=>{closeMenu();profiles.open();});
$("profile-name").textContent=who.people.length>1?who.active.name:"";
if(childHere){
  document.documentElement.dataset.profile="child";
  closeForChild(document,info);
  document.querySelectorAll('#studio :is([data-kind=picture],[data-kind=video],[data-kind=scene])[data-example],#studio-kind :is(option[value=picture],option[value=video],option[value=scene]),#whiteboard [data-draw=look]').forEach(node=>node.remove());
}
let knownPacks=[];
function closedToChild(content){
  const asked=plainView(content);
  if(parsePackRequest(content,knownPacks)||BRAIN_ASKED.test(content)||parsePageRequest(content)||["delete","deleteAll","privacy"].includes(parseAppRequest(content)?.do))return true;
  const log=parseTrackRequest(content);if(log&&!log.casual)return true;
  const screen=parseScreenName(content,availableTools(nativeAvailable(),platform));
  if(screen&&!CHILD_SCREENS.includes(screen.target))return true;
  return [parseRecorderRequest,said=>parseRecorderTalk(said),said=>tellMeeting(said),parseScreenRequest,parsePrivacyRequest,parseBackupRequest,parseJobRequest,parseWatchRequest,parseSiteRead,parseSiteRequest,parseWorkshopRequest,parseAddonRequest,parseConnectionRequest,homeRequest,parsePdfRequest,parseRepsRequest,said=>parseScanRequest(said,{photo:true}),said=>parseTextRequest(said,{photo:true}),said=>parseFixRequest(said,{photo:true}),said=>parseFaceRequest(said,{photo:true}),said=>parseCutRequest(said,{photo:true}),parseCodeRequest].some(parse=>parse(content))
    ||[parseOddsRequest,parseWorldRequest,parsePulseRequest,parseNowRequest,parseBodyRequest,parseHandsRequest,parseRoomRequest].some(parse=>parse(asked))
    ||!!parseFamilyRequest(content)||!!parseResumeRequest(content)||!!parseInvoiceRequest(content)||!!parseBillRequest(content)||!!parseWallcalRequest(content)||!!parseNearRequest(content)||!!parseMeetingRequest(content,{any:false,live:false})||!!parseTranslateRequest(content)||!!parseCalendarRequest(content,new Date())||parseMailRequest(content)?.loose===undefined&&!!parseMailRequest(content)||!!parseWikiRequest(asked)||!!parseMapRequest(asked)||["picture","video","scene"].includes(parseStudioRequest(content)?.kind)||parseDrawRequest(asked)?.action==="look"||!!parseTaskCommand(content,state.tasks)||!!parsePcRequest(content,pcContext());
}
/** Opens a screen by its button in the menu. A switch is only shown: naming it must not turn it over. */
function openNamed(button,say){
  if(!button.matches(".oly-set [aria-pressed]")){say();button.click();return;}
  say(`${inLanguage(button.querySelector("b").textContent)} is in Settings. Press it to switch it on or off.`);
  olympus.open("settings");button.scrollIntoView({block:"center"});button.focus({preventScroll:true});
}
/** An answer that needs no model, kept in the chat like any other. */
function answerLocally(t,content,reply,source,options={}){
  // What the English dictionary says stays English: "The opposite von **run** is **idle**" helped nobody.
  t.messages.push({role:"user",content,mode:"athena",ts:new Date()},{role:"assistant",content:source==="words"?reply:inLanguage(reply),mode:"athena",ts:new Date(),source,...(options.job&&{job:options.job})});
  // What was looked up on this device comes out the same when it is asked again.
  if(!source)lookedUp.add(t.messages.at(-1));
  if(t.title==="New conversation")t.title=conversationTitle(content);
  el.prompt.value=options.keepDraft??"";t.draft=el.prompt.value;
  persistConversations();renderAll();scrollToLatest();
  // Asked by voice, she answers by voice, whoever worked out the answer.
  if(!options.silent&&(state.voice.autoSpeak||talking())&&!mustBeQuiet())startSpeechStream(t.messages.at(-1));
}
// NO-ROOM-1: a tool put something away and there was no room: her answer says so. On a page a line says it.
const noRoom=createNoRoom(document,text=>inLanguage(text)),OWN_THINGS=new Set(KEPT.filter(({id})=>id!=="visits"&&id!=="places").flatMap(({keys})=>keys).filter(key=>key!=="athena.conversations.v1"));
let lossOut=0;
onSaving((key,kept)=>{
  if(!OWN_THINGS.has(key))return;if(kept){if(!lossOut)noRoom.hide();return;}if(lossOut)return;
  lossOut=setTimeout(()=>{lossOut=0;const last=current()?.messages.at(-1);
    if(last?.role==="assistant"&&last.source&&Date.now()-new Date(last.ts)<3000){const text=unkept(last.content,words=>inLanguage(words));if(text!==last.content){last.content=text;renderAll();scrollToLatest();}return;}
    noRoom.show();},0);
});
// BACKUP-1: one locked file with everything she keeps, and back again.
const BACKUP_DONE="athena.restored";
const keep={setItem:Storage.prototype.setItem,removeItem:Storage.prototype.removeItem};
const backup=createBackup($("backup"),{
  storage:deviceStorage,keepsChats:()=>state.keepConversations,busy:restartBusy,
  available:nativeAvailable(),call:(name,args)=>globalThis.__TAURI__.core.invoke(name,args),
  settle(){syncComposerDraft();persistConversations();},
  restart(){
    // Closing the window saves once more; what was just put back must win.
    for(const write of ["setItem","removeItem"])Object.defineProperty(Storage.prototype,write,{value(...args){if(this===sessionStorage)return keep[write].apply(this,args);}});
    keep.setItem.call(sessionStorage,BACKUP_DONE,"1");location.reload();
  },
});
if(sessionStorage.getItem(BACKUP_DONE)){sessionStorage.removeItem(BACKUP_DONE);backup.restored();}
$("nav-backup").addEventListener("click",()=>{closeMenu();backup.open();});
function handleBackupRequest({action},content,t,options={}){
  backup.open(action);
  const reply=action==="restore"?"Choose your backup file and type its password. I show you what is inside before anything is replaced.":"Choose a password and I will put everything I keep for you in one locked file.";
  answerLocally(t,content,reply,"backup",options);
}
// ACCESS-1: text size, captions, contrast and the keyboard page.
const access=createAccess($("access"),{
  storage:deviceStorage,captionBox:$("access-caption"),notify:info,
  // The Talk screen already shows the words as she says them.
  shown:()=>$("olympus").dataset.view==="voice"&&!document.querySelector("dialog[open]"),
  zoom:nativeAvailable()&&platform!=="android"?setTextSize:null,
  motionHeld:()=>motionHeld,holdMotion:()=>$("drawer-motion").click(),
});
$("nav-access").addEventListener("click",()=>{closeMenu();access.open();});
addEventListener("keydown",event=>{if(event.key==="F1"){event.preventDefault();access.open();}});
function handleAccessRequest(request,content,t,options={}){
  const was={...access.settings};answerLocally(t,content,access.run(request),"access",options);
  if(request.action==="motion"||JSON.stringify(was)!==JSON.stringify(access.settings))keepStep(t,()=>request.action==="motion"?access.run({...request,on:!request.on}):access.back(was));
}
// SETTINGS-WORDS-1: "turn off the sounds", "speak slower", "use light graphics".
// Each goes through the switch the owner would press, so both always agree.
const tick=(id,on)=>{const box=$(id);if(box.checked!==on){box.checked=on;box.dispatchEvent(new Event("change"));}};
const settingsHost={
  get child(){return childHere;},childAnswer:CHILD_ANSWER,
  access:request=>access.run(request),
  choose(set,to){
    if(set==="sounds"){if(tones.on!==to)$("drawer-sounds").click();}
    else if(set==="graphics")setGraphics(to);
    else if(set==="think"){
      // "Think normally" leads back to what the owner had chosen before asking for more or less.
      const pick=$("reasoning-select"),back=to==="default"&&thoughtBefore!==null?thoughtBefore:to;
      const before=to==="default"?null:thoughtBefore??pick.value,unpicked=to==="default"&&thoughtBefore!==null&&!pickedBefore;
      if(thoughtBefore===null)pickedBefore=reasoningPicked(deviceStorage());
      pick.value=back;pick.dispatchEvent(new Event("change"));thoughtBefore=before;if(unpicked)forgetReasoningPick(deviceStorage());
    }
    else if(set==="quick"){if(platform==="android")return "Quick replies are part of Athena on the PC.";tick("quick-replies",to);}
    else if(!nativeAvailable())return "This browser preview shows no notices. Open the installed Athena app.";
    else tick("reminder-notices",to);
    return "";
  },
  thinking:()=>({level:state.reasoning.level,name:REASONING_LABELS[state.reasoning.level]??"Automatic"}),
  graphics:()=>graphics,
  voiceProblem:()=>voiceAvailable()?"":saidByHer(plainTrouble(voiceSilenceReason({status:state.neuralVoice,persona:"athena"}))),
  aloud(on){if(state.voice.autoSpeak!==on)$("nav-voice").click();},
  pace:()=>state.voice.rate,setPace,
  voiceNow:()=>state.voice.who,setVoice,voices(){voicesPage.open();},
  skyNow:()=>homeSky,setSky:setHomeSky,skies(){skiesPage.open();},skyProblem:()=>olympus.hasSky?"":"This device cannot draw the living sky, so it stays a still night.",
  async wake(on){
    if($("nav-wake").hidden)return state.hearing?.reason||"My hearing is not on this device yet. You can get it under Downloads.";
    if(state.wake===on&&(!on||state.wakeReady))return "";
    await toggleWake();
    return on&&!state.wakeReady?"I could not start listening. Check that a microphone is connected and that Athena may use it.":"";
  },
  keepsChats:()=>state.keepConversations,
  keepChats(){
    if(!state.keepConversations)answerKeep(true);
    if(!state.historyProblem)return state.keepConversations?"":"This device would not save that choice.";
    this.showKeep();return "Saving is paused to protect chats that are already on this device. Memory shows what you can do.";
  },
  showKeep(){$("nav-memory").click();$("keep-conversations").focus();},
  phone:platform==="android",
  brain:()=>({model:state.model.state!=="ready"?"":state.model.model===OWN_MODEL_NAME?state.pcModels.find(m=>m.id===OWN_MODEL_ID)?.file||state.model.model:state.model.model,server:state.model.runtime_source==="local_server"}),
  updates:()=>$("nav-updates").click(),
  languages:()=>$("nav-language").click(),languageName:code=>LANGUAGES.find(l=>l.code===code)?.name??"",
  /** `words` for the chat, with a button under them to the page of brains, one that downloads the brain `get`, and one that looks for `find` on Hugging Face. */
  toModels(words,get=null,find=null){this.next={get,find};return words;},
  /** A brain by its name, or the big or the small one; without either she says where to choose. */
  async useBrain(to){
    const phone=platform==="android",active=state.registry&&activeModelIdFor(state.registry,state.model.model),known=id=>state.pcModels.find(m=>m.id===id),here=id=>(known(id)?.source??"missing")!=="missing";
    const big=()=>phone?PRODUCT_MODEL_ID:[BIG_MODEL_ID,...PC_MODEL_IDS].find(id=>![PRODUCT_MODEL_ID,OWN_MODEL_ID].includes(id)&&!isUncensored(id)&&here(id))??BIG_MODEL_ID;
    const id=to==="big"?big():to==="small"?phone?LITE_MODEL_ID:PRODUCT_MODEL_ID:to;
    if(id&&id===active&&state.model.state==="ready")return `I think with ${state.model.model} already.`;
    let plan=null;try{plan=id&&here(id)&&planModelAction(state.registry,{platform,statusModelName:state.model.model,activeModelId:active,action:"select",targetId:id});}catch{/* The page says why. */}
    if(plan?.ok&&!state.startingModel&&!jobThinking&&!state.recapping){void runModelActionFromUi("select",id);return "I am changing my brain. That takes a moment, and what you ask meanwhile waits for it.";}
    const choose="Choose my brain under Models in Settings.",name=BRAINS[id]?.name??known(id)?.hub?.name;
    if(!state.pcModels.length)return this.toModels(choose);
    if(phone&&id&&!known(id))return this.toModels(`${name} does not run in this phone app.`);
    if(id===OWN_MODEL_ID&&!here(id))return this.toModels("Choose the file of your own model under Models in Settings. It has to be a GGUF file.");
    if(id&&!here(id)&&isUncensored(id))return answerSetting({set:"models",to:"free",name:id},this);
    if(id&&!here(id))return this.toModels(phone?`${name} is not on this phone yet.`:`${name} is not on this PC yet.`,id);
    await lookAtPc();
    return this.toModels(state.pc?`${choose} ${BRAINS[bestBrain(state.pc)].name} suits this PC best.`:choose);
  },
};
async function handleSettingAsk(request,content,t,options={}){
  if(request.set==="volume")return handleThisPc({do:"volume",by:16*request.to},content,t,options);
  // The name is typed where it stands, when the list is there to type in.
  if(request.set==="rename"&&!talking()&&t.messages.length&&el.threads.checkVisibility()&&!mobileLayout.matches){el.prompt.value=options.keepDraft??"";syncComposerDraft();renderComposer();if(nameChat(t))return true;}
  settingsHost.next=null;
  const reply=await answerSetting(request,settingsHost),next=settingsHost.next;
  // Her voice says yes to being switched on with a line of its own.
  if(reply)answerLocally(t,content,reply,"access",{...options,silent:request.set==="aloud"});
  if(reply&&next&&!childHere){modelsFor.set(t.messages.at(-1),next);renderMessages();}
  return !!reply;
}
$("drawer-motion").addEventListener("click",event=>{
  motionHeld=!motionHeld;
  event.currentTarget.setAttribute("aria-pressed",String(!motionHeld));
  syncMotion();
});
window.addEventListener("focus",()=>syncMotion(true));
window.addEventListener("blur",()=>syncMotion(false));
document.addEventListener("visibilitychange",()=>{
  syncMotion();
  // A poll timer that fired while hidden returned without scheduling its
  // successor, so the throttled refresh could stall recovery indefinitely.
  if(!document.hidden)void refreshStatus(true);
});
// Owner-operated tools use the same native bridge and approval plans as chat.
const photos=mountPhotos({work:unfinished("photo","athena.photo.v1"),save:saveMadeFile,saveMany,copy:copyText,speak:speakInView,hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  // Under the photo's own name it would be taken for the photo again.
  askText:(words,name)=>void attachDocument(new File([words],name.replace(/\.[a-z0-9]{2,5}$/i,"")+".txt",{type:"text/plain"})),permissions:()=>state.toolPermissions,prompt:el.prompt,
  canEdit:()=>!state.busy&&!state.pendingSend&&!el.prompt.disabled,closeMenu,canDrop:()=>!childHere,phone:platform==="android",
  canAsk:()=>!!state.model.vision,off:()=>!!state.model.photos_off,ask:(canvas,name)=>{try{return attachPhoto(photoFrom(canvas,name));}catch(error){return plainTrouble(error);}}});
const READY_TOOLS=availableTools(nativeAvailable(),platform).filter(tool=>(!childHere||CHILD_SCREENS.includes(tool.target))&&(platform!=="android"||!TOO_HEAVY.includes(tool.target)));
const showManual=manualDialog({
  invoke:agentInvoke,permissions:()=>state.toolPermissions,
  available:()=>!state.busy&&!state.pendingSend&&nativeAvailable(),
  folders:scope=>scope==="write"?state.writeShared:state.shared,
  async share(scope){
    if(scope==="write")state.writeShared=await shareFolderForWriting();
    else state.shared=await shareFolder();
    renderShared();
  }
});
// FIND-1: the rows of Settings, as Find lists them. The page may already be in the owner's language.
// A card that an add-on or a taught task put there can lack a line or a sign: it is listed with what it has, and one without a name is left out.
const settingCards=()=>[...[...$("settings-all").querySelectorAll(".ability[id]")].filter(card=>!card.hidden&&!card.disabled).map(card=>({id:card.id,name:(card.querySelector("b")??card.querySelector("strong"))?.textContent.trim()??"",
  description:card.querySelector(".ability-line")?.textContent??"",icon:card.querySelector(".oly-sign,.oly-glyph")?.style.getPropertyValue("--icon")||"url(./assets/signs/settings.webp)"})).filter(card=>card.name),
  ...(childHere?[]:[["quick-replies","Quick replies","Greetings and simple facts are answered at once"],["reasoning-select","Thinking","How long she thinks before she answers"]]).map(([id,name,description])=>({id,name,description,icon:"url(./assets/signs/reasoning.webp)"}))];
/** A page or window of its own opens. A switch or a choice is only shown: finding it must not change it. */
function openSetting(id){
  const node=$(id);
  if(id.startsWith("nav-")&&!node.hasAttribute("aria-pressed")){node.click();return;}
  olympus.open("settings",node.closest(".oly-part")?.id.slice("settings-".length)??"all");
  node.scrollIntoView({block:"center"});node.focus({preventScroll:true});glowOnce(node.closest(".ability,.reasoning-row")??node);
}
function openAppTarget(id){
  const target=$(id);
  if(id==="reasoning-select"){
    olympus.open("settings","models");target.scrollIntoView({block:"center"});target.focus();
  }else target.click();
}
// OLYMPUS-APP-1: the constellation reads these live sources each time it
// refreshes. It owns no copy of them and cannot reach the model or the tools
// except through the functions below.
const answering=()=>state.busy||state.pendingSend;
const taskOrbs=()=>state.tasks.map(task=>({runner:`task:${task.name}`,name:task.name,task,
  description:`A task you taught her. ${task.steps.length} ${task.steps.length===1?"step":"steps"}, version ${task.version}.`}));
// TONES-1: soft sounds for real events. Never over her voice or his. On a PC she hears her
// name with the window hidden, and then the wake sound is the only answer there is.
const talkingNow=()=>talking()||state.speechStream==="speaking"||Boolean(playingSound());
const tones=createTones({storage:deviceStorage(),quiet:name=>languagePlaying||recorder.listening||(name==="wake"?state.speechStream==="speaking"||clipPlaying:document.hidden||talkingNow())});
const renderSounds=()=>$("drawer-sounds").setAttribute("aria-pressed",String(tones.on));
$("drawer-sounds").addEventListener("click",()=>{if(tones.set(!tones.on))tones.play("answer");renderSounds();});
renderSounds();
// ULTRA-1: how richly the main screen is drawn. Automatic reads the graphics card.
let graphics=GRAPHICS.find(choice=>choice===deviceStorage()?.getItem(GRAPHICS_KEY))??"auto";
const renderGraphics=()=>{$("graphics-choice").textContent={auto:"Automatic",ultra:"Ultra",light:"Light"}[graphics];};
function setGraphics(choice){
  graphics=choice;
  try{deviceStorage()?.setItem(GRAPHICS_KEY,graphics);}catch{/* It holds until the app closes. */}
  renderGraphics();
}
$("drawer-graphics").addEventListener("click",()=>setGraphics(GRAPHICS[(GRAPHICS.indexOf(graphics)+1)%GRAPHICS.length]));
renderGraphics();
// SKIES-1: the sky behind the home screen. A phone shows a still picture of it (phone-sky.mjs).
let homeSky=skyNamed(deviceStorage()?.getItem(HOME_SKY_KEY)).id;
const renderSky=()=>{setWords($("sky-now"),skyNamed(homeSky).name);};
function setHomeSky(id){
  homeSky=skyNamed(id).id;
  try{deviceStorage()?.setItem(HOME_SKY_KEY,homeSky);}catch{/* It holds until the app closes. */}
  renderSky();olympus.changeSky();
}
const skiesPage=createSkiesPage($("skies"),{current:()=>homeSky,choose:setHomeSky});
$("nav-skies").addEventListener("click",()=>{closeMenu();skiesPage.open();});
renderSky();
/** What she is really doing now, for every picture of her. */
function spokenWords(){return state.speechStream==="speaking"?state.speechMessage?.content??"":"";}
/** The passage she is reading aloud and how far her voice is in it, for the Talk screen. */
function tellingNow(){
  if(state.speechStream!=="speaking"||!state.speechPlan)return null;
  const chunk=state.speechPlan.chunks[state.speechIndex],place=neuralPlayer?.place();
  return chunk?{text:chunk.text,place:place?.index===chunk.index?place:null}:null;
}
/** What the owner asked, while she thinks about it and answers it. */
function askedNow(){
  if(["hearing","transcribing"].includes(state.voiceIn))return "";
  const messages=current()?.messages??[],at=state.speechMessage?messages.indexOf(state.speechMessage):messages.length;
  return messages.slice(0,Math.max(0,at)).findLast(message=>message.role==="user")?.content??"";
}
function olympusSignals(){return{
  activity:state.looking?"thinking":presence?.activity,writing:!!state.progress?.draft,refusal:state.aegisBlock?state.aegisReason:"",
  approval:state.approval&&{label:state.approval.step.label,preview:state.approval.preview,said:state.approval.said,request:state.approval},
  voiceIn:talking()?state.voiceIn:"off",waking:ear.active&&ear.mode==="name",
  step:state.looking?"Asking the live source":state.progress?.waits||state.progress?.steps?.findLast(step=>step.state==="running")?.label,
  // ATHENA-LIGHT-1: the orbs of the tool call running now, and how the last one ended.
  working:[...teamOf(jobRunner.working).filter(helper=>helper.active).map(helper=>`helper:${helper.key}`),...(state.looking?["app:nav-now"]:orbsOf(state.activeTool,{folders:state.shared,apps:READY_TOOLS.filter(tool=>tool.target),views:VIEWS,task:state.activeTool?.task}))],
  worked:state.lookedUp||state.progress?.steps?.findLast(step=>step.state!=="skipped")?.state==="done",
  model:{...state.model,missing:!!firstRun?.needed()&&state.model.state!=="ready",arriving:firstRun?.arriving()},loading:modelLoading()||openingUp(),wakes:canWake(),team:jobRunner.working?busyHelpers(jobRunner.working):"",turnError:state.turnError,voiceError:state.voiceError,hearingError:state.hearingError,
};}
function olympusSound(){return ear.mode==="turn"||state.voiceIn==="hearing"?Math.min(1,ear.level*9):hearing?Number(hero.dataset.hearing):mouthOpenness(playingSound()?.rms??0);}
paceViews(()=>({fps:viewFrameRate({platform,busy:state.busy}),busy:state.busy,unseen:!document.hasFocus()&&!state.busy&&state.speechStream!=="speaking"&&!clipPlaying}));
// A suggestion is sent as if the owner had typed it. A draft is never overwritten.
function askNow(words){
  if(answering()||el.prompt.value.trim()){info("Send or clear your message first.");el.prompt.focus();return;}
  el.prompt.value=words;renderComposer();sendComposerMessage();
}
// TOUR-1: the way around, see tour.mjs.
let tour=null;
const olympus=createOlympus($("olympus"),{quoted:asQuoted,
  fresh:()=>state.lastSeenAt===null&&!tour?.taken&&!state.threads.some(t=>t.messages.length),
  tone:name=>tones.play(name),
  talkOpened:()=>scrollToLatest(),
  platform,closeMenu,
  // A taught task answers to the first of its permissions that is off.
  toolIdFor:runner=>{
    const ids=taskOrbs().find(orb=>orb.runner===runner)?.task.steps.map(step=>permissionIdFor(step.name));
    return ids?ids.find(id=>state.toolPermissions[id]==="deny")??ids[0]:permissionIdFor(runner);
  },
  // OLYMPUS-STATE-1: the real signals behind the core's state.
  signals:olympusSignals,
  // SKY-HOUR-1: the sky behind her is the one over the place chosen in Night sky, or over the PC's time zone.
  skyPlace:math=>{try{return math.admitPlace(JSON.parse(deviceStorage().getItem(SKY_PLACE_KEY)));}catch{return null;}},
  moon:()=>{closeMenu();sky.open({target:"body:Moon",near:true});},
  // PHONE-SPEED-1: the budget goes to Qwen while she answers (pace.mjs).
  closeUp:()=>deviceStorage()?.getItem("athena.portrait.v1")!=="whole",
  keepCloseUp:close=>{try{deviceStorage()?.setItem("athena.portrait.v1",close?"close":"whole");}catch{/* She stays as chosen until the app closes. */}},
  graphics:()=>graphics,homeSky:()=>homeSky,
  pace:card=>({fps:heroFrameRate({platform,busy:state.busy,graphics:graphics==="ultra"||graphics==="auto"&&strongCard(card)?"ultra":"standard"}),busy:state.busy}),
  // The words she is saying aloud right now, so her face can fit them.
  saying:spokenWords,telling:tellingNow,asked:askedNow,
  soundLevel:olympusSound,
  // The mouth follows only the output player, never the owner's microphone.
  speechFrame:()=>{
    const sample=playingSound();
    return sample?{voice:mouthOpenness(sample.rms),bright:sample.bright}:null;
  },
  // PHONE-ORB-1: a touch on the orb does the one thing that helps right now.
  touchLabel:()=>!$("read-aloud").hidden||state.speechStream==="speaking"?"Tap the orb to stop her":$("voice-in").hidden||$("voice-in").disabled?"":$("voice-in").getAttribute("aria-pressed")!=="true"?"Tap the orb to talk"
    :state.voiceIn==="hearing"?"Tap the orb to send it now":"Tap the orb to end the talk",
  touch:()=>{
    if(state.voiceIn==="hearing"&&ear.send())return;
    // While she is still writing, one touch ends both the writing and the reading.
    if(state.speechStream==="speaking"&&state.busy){void cancelAnswer();return;}
    for(const id of ["read-aloud","voice-in"])if(!$(id).hidden&&!$(id).disabled){$(id).click();return;}
    el.prompt.focus();
  },
  decide:(request,ok)=>{if(state.approval===request)resolveApproval(ok);},
  dismissRefusal:()=>{state.aegisBlock=0;renderPanel();},
  dismissError:()=>{state.turnError="";state.voiceError="";state.hearingError="";syncOlympus();},
  retryModel:wakeHer,
  carryOn:()=>void firstRun?.carryOn(),
  openDiagnostics:()=>openAppTarget("nav-diagnostics"),
  // The open conversation, for its panel: which one, how long, and whether
  // an answer is being written.
  talk:()=>({id:state.selectedId,title:current()?.title,count:current()?.messages.length??0,live:!!state.progress,quiet:!!state.looking}),
  permissions:()=>state.toolPermissions,
  playVerdict:()=>{if(state.voice.autoSpeak)playClip("aegisBlocked");},
  sources:()=>({
    folders:state.shared,threads:state.threads,permissions:state.toolPermissions,helpers:teamOf(jobRunner.working),
    tools:[...taskOrbs(),...READY_TOOLS.filter(tool=>tool.runner)],
    apps:[...addons.installed.map(addon=>({name:addon.name,description:addon.about,target:addonButton(addon.id)})),...READY_TOOLS.filter(tool=>tool.target&&!$(tool.target).hidden&&!$(tool.target).closest("#page-settings"))],
    settings:settingCards(),
    // Each language has those that the app itself understands in it (ASKS-ABROAD-1).
    sayings:childHere?[]:language!=="en"?(findingWords()?.ASKS??[]).map(each=>({...each,said:asQuoted(each.ask)})):SAYINGS.filter(({only})=>!only||onPc()),
    day:thread=>dayWords(thread.messages.at(-1)?.ts,new Date(),LOCALE),
    notes:state.memory,
    reminders:state.reminders.map(({text,due})=>({text,when:dueLabel(new Date(due),new Date())})),
    routines:state.routines.map(routine=>({text:whatWords(routine),when:whenWords(routine)})),
  }),
  getDraft:()=>el.prompt.value,
  setDraft:text=>{el.prompt.value=text;scheduleDraftSave();renderComposer();},
  blocked:ref=>answering()?"Stop the current answer before opening this."
    :ref.kind==="app"&&$(ref.app.target).disabled?"This screen is unavailable on this device right now.":"",
  openSession:thread=>{if(current()!==thread)selectConversation(thread);},
  toMessage,openSetting,inLanguage,ownWords:findingWords,
  ask:askNow,
  // Words to ask with go to the Ask bar, where the owner can still change them.
  write:words=>{if(el.prompt.value.trim())return "Send or clear your message first.";el.prompt.value=words;scheduleDraftSave();renderComposer();el.prompt.focus({preventScroll:true});return "";},
  askFound(words){
    if(answering())return "Stop the current answer first.";
    if(!el.prompt.value.trim()){askNow(words);return "";}
    const keepDraft=el.prompt.value;el.prompt.value=words;void sendMessage({keepDraft});return "";
  },
  startConversation:()=>newConversation(),focusAsk:()=>el.prompt.focus(),
  openApp:app=>openAppTarget(app.target),openJob:id=>jobsView.open(id),
  openMemory:()=>{renderMemory();$("memory-dialog").showModal();},
  openPhoto:(file,approved)=>photos.open(file,approved),attachDocument,
  openTool:tool=>tool.task?startTaughtTask(tool.task):answering()?"Stop the current answer before opening a tool.":showManual(tool)?"":"A tool is still running.",
  openFolder:folder=>answering()?"Stop the current answer before opening a folder."
    :showManual(READY_TOOLS.find(tool=>tool.runner==="list_folder"),folder.name)?"":"A tool is still running.",
});
tour=createTour($("tour"),{
  show:place=>place==="home"?olympus.home():place==="solar"?solar.open():olympus.open(place),
  ready:()=>void solar.ready().catch(()=>{}),
  roomy:()=>matchMedia(BESIDE).matches,child:childHere,phone:platform==="android",
  aloud:()=>state.voice.autoSpeak,speak:texts=>speakInView(texts.map(inLanguage).join(". ")),
  hush:()=>{if(state.speechStream==="speaking")stopSpeech();},
  look:(x,y)=>olympus.lookAt(x,y),orb:state=>olympus.expect(state),ask:askNow,done:()=>{olympus.suggest();el.prompt.focus();},
});
$("tour-start").addEventListener("click",()=>tour.start());
syncAddonButtons();
syncOlympus=()=>{
  // Follow playback including silent syllables and clips, even with Music closed.
  mixSpeech();
  if(talkingNow())tones.hush();
  olympus.sync();quickAsk.sync();
  if(replayLine&&$("olympus").dataset.view!=="chat")leftChat();
};
// ANYWHERE-1: one key opens a small bar over whatever program is in front, and
// what is typed there is asked here. Off in a child's profile.
// Her two small windows stay loaded, so they are told how the owner wants to read.
const barLook=()=>({text:access.settings.text,contrast:document.documentElement.dataset.contrast==="more"});
quickAsk=createQuickAsk({
  invoke:nativeInvoke,listen:(name,then)=>globalThis.__TAURI__.event?.listen(name,then),storage:deviceStorage,look:barLook,
  state:()=>({busy:state.busy,pending:!!state.pendingSend,draft:state.progress?.draft??"",approval:state.approval?.step.label??"",hint:$("composer-hint").textContent,
    ear:talking()&&!state.busy?state.voiceIn:"",canTalk:!$("voice-in").hidden,still:motionHeld}),
  about(chat,what){if(what)chat.about=what;else delete chat.about;},language:()=>language,
  attach:text=>attachDocument(new File([text],"Selected text",{type:"text/plain"})),
  current,fresh:()=>{newConversation(false);return current();},select:selectConversation,has:chat=>state.threads.includes(chat),
  typed:()=>el.prompt.value,clear:()=>{el.prompt.value="";syncComposerDraft();renderComposer();},
  send:words=>{el.prompt.value=words;renderComposer();return sendMessage();},
  stop:()=>el.cancel.click(),talk:toggleVoiceIn,quiet:()=>{stopTalking();stopSpeech();},
  view:()=>[...[...document.querySelectorAll("dialog[open]")].map(dialog=>dialog.id),...($("olympus").dataset.group?[$("olympus").dataset.group]:[])],
  // The bar opened: her brain may have let go of the memory meanwhile.
  woken(){stay.wake();stay.tell();},
  page:openPage,focus:()=>el.prompt.focus({preventScroll:true}),show:chat=>{if(current()!==chat)selectConversation(chat);else olympus.showTalk();},
});
// ASK-PART-1: the small bar by words marked in an answer.
createAskPart($("ask-part"),{messages:el.messages,scroller:el.workspace,ways:()=>state.busy||state.pendingSend||state.editing?[]:[
  {id:"simpler",name:"Explain",use:words=>{if(!current()||answering())return;current().about={text:words,part:true};const keepDraft=el.prompt.value;el.prompt.value=inLanguage("Explain this");void sendMessage({keepDraft});}},
  {id:"quote",name:"Ask about this",use:words=>{if(!current())return;current().about={text:words,part:true};renderComposer();el.prompt.focus({preventScroll:true});}},
]});
// OWN-WINDOW-1: the right mouse button shows her own short list, never the
// browser's, and the browser's keys (F5, Ctrl+R) do not load her again.
// The messages stand on the screen in their order (showMessages); what is being written comes after them.
const messageAt=node=>{const article=node?.closest(".message:not(.message-pending)"),at=article?[...el.messages.children].indexOf(article):-1;return at<0?null:current()?.messages[at]??null;};
createOwnWindow($("own-ways"),{
  message:node=>{const m=messageAt(node);return m?.content?m.role==="user"?"own":"answer":"";},
  use(way,place){
    if(way==="open")place.linkNode.click();
    else if(way==="link")void copyText(place.link);
    else if(place.marked)void copyText(place.marked);
    else{const m=messageAt(place.node);if(m)void(m.role==="user"?copyText(m.content):copyFrom(m));}
  },
});
// ANSWER-READY-1: an answer that is ready while the owner is in another window makes her taskbar button glow.
// CHATS-BY-DAY-1: both lists of chats fade where more lies beyond their edge.
watchEdges(el.threads);watchEdges(el.searchResults);
// MENU-FITS-1: in a low window the menu keeps Find and Settings on the screen.
watchMenu(el.panel);
// HINTS-1: what a button does, in her own small box and never in the grey one of the system.
createHints(document,{say:inLanguage});
createAnswerReady(el.messages,{away:()=>!document.hasFocus(),call:()=>{if(nativeAvailable())void nativeInvoke("window_attention").catch(()=>{});}});
const quickView=createQuickView($("anywhere"),quickAsk),anywhere=onPc()&&!childHere;
$("nav-anywhere").hidden=!anywhere;
$("nav-anywhere").addEventListener("click",()=>{closeMenu();quickView.open();});
if(anywhere)void quickAsk.start();
async function handleAnywhereRequest(request,content,t,options={}){
  if(!anywhere){answerLocally(t,content,childHere?CHILD_ANSWER:"That works on a Windows PC. Here, open Athena and ask.","access",options);return;}
  if(request.do!=="open")await quickAsk.turn(request.do==="on");
  answerLocally(t,content,!quickAsk.on?"Done. The key does nothing now. Say “turn on the hotkey” to have it back."
    :quickAsk.key?`Press **${keyWords(quickAsk.key)}** in any program. A small bar opens over it: type or talk, and read the answer right there. Esc puts it away. It works while I run, minimized or by the clock too.`
    :"Other programs already use the keys I tried. Choose another one in the window I just opened.","access",options);
  if(request.do==="open")quickView.open();
}
// DICTATE-1: speak into any program, and she types it there.
dictation=createDictation({
  invoke:nativeInvoke,listen:(name,then)=>globalThis.__TAURI__.event?.listen(name,then),storage:deviceStorage,look:barLook,
  ear:on=>createEar(on,{button:()=>keyWords(dictation.key)}),warm:()=>tongues.warm().catch(()=>{}),hear:hearWords,tongue:words=>language==="en"?"en":languageOf(words),
  busy:()=>meeting.listening?"She is taking meeting notes. Finish them first.":translator.listening?"The translator is listening. Stop it first."
    :!state.hearing?.available?state.hearing?.reason||"Speech recognition is not installed. Get her hearing under Downloads first.":"",
  begin(){stopTalking();stopSpeech();stopMic();if(ear.active){ear.close();handsFree.start(null);}syncEar();},end(){syncEar();},
  focus(){if(!document.activeElement?.matches("input,textarea,[contenteditable=true]"))el.prompt.focus({preventScroll:true});},
});
const dictateView=createQuickView($("dictate"),dictation,{lead:"Click where you want to write, hold these keys and speak",works:key=>`${key} writes what you say now.`,drawn(ui){ui.last.hidden=!dictation.last;ui.words.textContent=dictation.last;}});
$("dictate").querySelector("[data-quick=copy]").addEventListener("click",()=>void copyText(dictation.last));
$("nav-dictate").hidden=!anywhere;
$("nav-dictate").addEventListener("click",()=>{closeMenu();dictateView.open();});
if(anywhere)void dictation.start();
async function handleDictateRequest(request,content,t,options={}){
  if(!anywhere){answerLocally(t,content,childHere?CHILD_ANSWER:"Press Talk in the Ask bar and speak to me. Typing by voice into other programs works on a Windows PC.","access",options);return;}
  if(request.do!=="open")await dictation.turn(request.do==="on");
  answerLocally(t,content,!dictation.on?"Done. The dictation key does nothing now. Say “turn on dictation” to have it back."
    :dictation.key?`Click where you want to write, hold **${keyWords(dictation.key)}**, speak, and let go. I type your words there. For something longer, press the keys once, talk, and press them again.`
    :"Other programs already use the keys I tried. Choose another one in the window I just opened.","access",options);
  if(request.do==="open")dictateView.open();
}
// STAY-READY-1: closing her window can leave her by the clock. What the owner
// sees ends then; what works for them goes on.
const nothingToLose=()=>!restartBusy()&&(state.keepConversations&&!state.historyProblem&&!state.memoryOnlyChatIds.size||!state.threads.some(t=>t.messages.length))&&!el.prompt.value.trim()
  &&!state.shared.length&&!state.writeShared.length;
const needHer=()=>childHere?[]:[quickAsk.on&&quickAsk.used&&quickAsk.key?keyWords(quickAsk.key):"",dictation.on&&dictation.used&&dictation.key?"dictation":"",state.wake&&state.wakeReady?"saying “Athena”":"",
  state.routines.some(routine=>routine.kind==="ask")?"your routines":"",longJob()?"the long job she is working on":""].filter(Boolean);
const longJob=()=>jobRunner.jobs.some(job=>["running","planning"].includes(job.state)),namedOnly=()=>state.wake&&state.wakeReady;
let stayView=null;
if(onPc()){
  stay=createStay({
    invoke:nativeInvoke,listen:(name,then)=>globalThis.__TAURI__.event?.listen(name,then),uses:needHer,
    words:()=>({open:inLanguage("Open Athena"),ask:anywhere&&quickAsk.on?inLanguage("Ask something"):"",quit:inLanguage("Quit Athena"),tip:inLanguage(namedOnly()?"Athena listens for her name":"Athena is ready")}),
    listens:()=>meeting.listening||translator.listening,
    quieten(){stopSpeech();stopTalking();stopMic();stopClip();hands.stop();if(music.player.playing)music.player.toggle();if($("water").open)$("water").close();saveLastSeen(new Date());syncComposerDraft();persistConversations();},
    free:nothingToLose,
    idle:()=>state.model.state==="ready"&&canWake()&&!restartBusy()&&!talking()&&!speakingAloud()&&!longJob()&&!routineRunner.running,
    async rest(){
      state.model={...state.model,state:"not_installed"};state.preparedFor="";renderStatus();
      try{await stopQwen();}catch(error){void refreshStatus(true);throw error;}
    },
    wake:startModel,ask:()=>stayView.ask(),shown:()=>{deliverDueReminders();void refreshStatus(true);},
    changed(){$("stay-state").textContent=stay.on?"On":"Off";if($("stay").open)stayView.draw();},
  });
  stayView=createStayView($("stay"),$("stay-ask"),stay,{say:inLanguage,uses:needHer,listening:namedOnly,openStartup:()=>void openSettings("startup")});
  $("nav-stay").hidden=childHere;
  $("nav-stay").addEventListener("click",()=>{closeMenu();stayView.open();});
  stay.begun=stay.start();
}
async function handleStayRequest(request,content,t,options={}){
  const say=reply=>answerLocally(t,content,reply,"access",options);
  if(!stayView||childHere)return say(childHere?CHILD_ANSWER:platform==="android"?"On a phone I stop when you close me. Your notes, lists and reminders stay, and your chats too when **Keep my chats** is on in Settings.":"That works on a Windows PC.");
  if(request.do==="open"){say(stayAnswer(request,stay));return stayView.open();}
  const started=["on","blocked"].includes(stay.login);let pair="";
  try{
    if(request.do==="stay")await stay.turn(true);else if(request.do==="leave")await stay.turn(false);else pair=await stay.startWith(request.do==="login");
  }catch(error){return say(plainTrouble(error));}
  if(request.do==="login"&&stay.login==="blocked"){say("Windows has me switched off in its own list of startup apps. I opened that list: switch me on there.");void openSettings("startup");return;}
  say({stay:"Done. Close my window whenever you like. I stay by the clock at the bottom right, and one click on my icon opens me again.",
    leave:started?"Done. When you close my window, I close too, and I no longer start with Windows.":"Done. When you close my window, I close too.",
    login:`Done. I start with Windows from now on, quietly, by the clock at the bottom right.${pair==="lent"?" For that I also stay by the clock when you close my window.":""}`,
    nologin:`Done. I no longer start with Windows.${pair==="back"?" When you close my window, I close too, as before.":""}`}[request.do]);
}
// On Windows she can shrink to a small launcher that stays on the desktop.
// Clicking it brings this window back and puts the launcher away.
if(nativeAvailable()&&platform==="windows"){
  $("float-athena").hidden=false;
  $("float-athena").addEventListener("click",()=>{
    closeMenu();
    void globalThis.__TAURI__.core.invoke("show_obelisk_launcher").catch(()=>info("The floating launcher could not be opened."));
  });
}

syncMotion();
// ATHENA-ALIVE-1: restore kept conversations (opt-in), then open a
// fresh one on top so she greets you before you pick a thread up.
{
  const restored=loadConversations();
  state.historyProblem=restored.problem;
  if(state.historyProblem)info("Could not load all saved chats. Saving is paused to protect your history.");
  state.threads=restored.threads;
}
if(initialMemory.problem)
  info("Some remembered notes could not be read and were left out.");
if(initialTasks.problem)
  info("Some tasks you taught Athena could not be read and were left out.");
if(initialRoutines.problem)
  info("Some routines could not be read and were left out.");
if(initialReminders.problem)
  info("Some reminders could not be read and were left out.");
$("nav-memory").addEventListener("click",()=>{closeMenu();renderMemory();$("memory-dialog").showModal();});
$("memory-dialog").addEventListener("close",()=>{share.closed();memoryView.closed();});
$("memory-close").addEventListener("click",()=>$("memory-dialog").close());
$("earlier-chats").addEventListener("change",event=>{state.earlier.on=!!event.target.checked;if(!state.earlier.on)state.statements=[];saveEarlier();syncMeaning(0);renderMemory();});
$("unsavable-chat-memory-only").addEventListener("click",keepBlockingChatInMemoryOnly);
$("keep-conversations").addEventListener("change",event=>{
  state.keepConversations=!!event.target.checked;
  if(!setKeepConversations(state.keepConversations)){
    state.keepConversations=keepConversationsEnabled();
    info("This device would not save that choice. Earlier chats may still be on it.");
  }
  else if(!state.keepConversations){
    // Off erased the store by the owner's choice; the session's
    // memory-only choice goes with it, so turning keep back on asks
    // again instead of silently dropping a too-large chat.
    state.historyProblem=null;state.unsavableChatIds=[];state.memoryOnlyChatIds.clear();
  }
  else {
    // This session never loaded a store that may already be on disk
    // (an orphan from a failed switch-off, or another window's chats).
    // Arm the same pause as boot instead of persisting over it.
    state.historyProblem=savedHistoryBlocker();
    if(state.historyProblem)info("Saved chats are already on this device. Saving is paused to protect them.");
  }
  persistConversations();renderMemory();
});
// The same switch in Settings. When saving is paused, Memory says why and what turning it off erases.
$("chats-kept").addEventListener("click",()=>{
  if(state.keepConversations&&state.historyProblem){$("nav-memory").click();$("keep-conversations").focus();return;}
  const box=$("keep-conversations");box.checked=!state.keepConversations;box.dispatchEvent(new Event("change"));
});
$("reminder-notices").addEventListener("change",event=>{
  state.reminderNotices=!!event.target.checked;
  if(!saveNoticeSetting(state.reminderNotices)) info("This device would not save the notification setting. It lasts until the app closes.");
  syncReminderNotices();renderNoticeHint();
});
// ATHENA-VOICE-1: ask the native core whether her own voice is installed.
function readVoiceParts(){
  voiceAsked=globalThis.__TAURI__.core.invoke("athena_voice_status")
    .then(raw=>{state.neuralVoice=readVoiceStatus(raw);})
    .catch(()=>{state.neuralVoice=readVoiceStatus(null);})
    .finally(()=>{renderVoice();if(state.voice.autoSpeak||state.wake)warmVoice();});
  void meaning.check().then(()=>{renderMemory();syncMeaning(4000);});
  globalThis.__TAURI__.core.invoke("athena_hearing_status")
    .then(raw=>{
      const said=typeof raw?.reason==="string"?raw.reason:"Speech recognition is unavailable on this device.";
      const reason=/files are not installed/.test(said)?"My hearing is not on this device yet. You can get it under Downloads.":said;
      state.hearing={available:raw?.available===true,reason};
    })
    .catch(()=>{state.hearing={available:false,reason:"This app version does not include speech recognition."};})
    .finally(()=>{renderVoiceIn();if(state.wake&&!state.wakeReady&&state.hearing.available)void startWake();});
}
if(nativeAvailable())readVoiceParts();
else state.neuralVoice={available:false,reason:"Browser preview: Athena's Kokoro voice needs the native app, so she stays silent here."};
if(who.active.id===OWNER)void share.start();
else $("memory-share").hidden=true;
saveLastSeen(new Date());
saveBriefDay(dayKey(new Date()));
document.addEventListener("visibilitychange",()=>{if(document.hidden){saveLastSeen(new Date());syncComposerDraft();persistConversations();}});
addEventListener("pagehide",()=>{saveLastSeen(new Date());syncComposerDraft();persistConversations();});
// What was half written when Athena closed stands in the Ask bar again.
if(unsent(state.threads[0]))selectConversation(state.threads[0]);else newConversation(false);
deliverDueReminders();
syncReminderNotices();
setInterval(deliverDueReminders,15000);
setInterval(()=>void routineRunner.tick(),5000);
// Linked calendars are read when she opens and every half hour after that.
if(!childHere){void mail.load().catch(()=>{});void book.open().catch(()=>{});setInterval(()=>{tellComing();calendar.tick();},20000);setInterval(()=>{if(book.links.length)void book.refresh().catch(()=>{});},30*60000);}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)deliverDueReminders();});
// APP-AUTOLOAD-1: the installed app exists to run its bundled model, so
// it loads Qwen as soon as it opens instead of waiting for a click on
// Start. Only the bundled runtime is started (a rig's local server is
// already running), only once per launch, and a missing or unverified
// bundle surfaces start_qwen's own truthful error.
async function autoLoadModel(){
  await refreshStatus(true);
  // Windows started her: her brain waits until somebody needs it.
  await stay.begun;if(stay.quiet&&state.model.state!=="ready"){opening=false;renderStatus();return;}
  // startModel says at once that she is starting, so nothing else is shown in between.
  const starting=nativeAvailable()&&state.model.state==="not_installed"&&state.model.runtime_source!=="local_server"?startModel():null;
  opening=false;renderStatus();
  await starting;
  await agreement.done;
  // The set-up window opens by itself on the very first launch, and while her brain is missing.
  // Her brain can take a while to load and the home screen says "You can ask already": the welcome
  // stays away once a question is typed, waiting or sent, and while another window is open.
  const untouched=()=>state.lastSeenAt===null&&!state.threads.some(t=>t.messages.length)&&!state.busy&&!state.pendingSend&&!el.prompt.value.trim()&&!document.querySelector("dialog[open]");
  if(state.model.runtime_source!=="local_server"&&!state.model.brain_on){await firstRun?.offer({first:untouched});renderStatus();}
}
void autoLoadModel();
void refreshShared();
if(!childHere){void wiki.refresh();void streets.refresh();}
jobRunner.wake();
$("share-folder").addEventListener("click",async()=>{
  if(state.busy)return;
  try{
    const before=state.shared.length;
    state.shared=await shareFolder();
    if(state.shared.length>before)info(`Athena can now read ${state.shared.at(-1).name}. She asks before anything beyond reading, and Aegis hides credential files.`);
  }catch(error){info(plainTrouble(error));}
  renderShared();
});
$("share-folder-writing").addEventListener("click",async()=>{
  if(state.busy)return;
  try{
    const before=state.writeShared.length;
    state.writeShared=await shareFolderForWriting();
    if(state.writeShared.length>before)info(`Athena may now create new text files in ${state.writeShared.at(-1).name}. You approve the full content of every file first, and she can never overwrite or delete.`);
  }catch(error){info(plainTrouble(error));}
  renderShared();
});
void loadRegistry();
// PACKS-1: the small installer downloads her brain, voice and hearing once.
const packApi=createPacks();
if(packApi.available){
  const packChanged=pack=>{
    if(["voice","hearing","meaning"].includes(pack.kind))readVoiceParts();
    if(pack.id===PICTURE_PACK)picturePart.ready=packReady(pack);
    if(pack.id===VIDEO_PACK)picturePart.video=packReady(pack);
    if(pack.id===BLENDER_PACK)readBlender();
    if(pack.id===MOVIE_PACK)readMovies();
    if(pack.kind==="encyclopedia")void wiki.refresh();
    // PHOTO-SEE-1: the model takes its photo file when it starts.
    if(pack.kind==="vision"&&packReady(pack)&&!state.model.vision
      &&(!state.registry||pack.model===activeModelIdFor(state.registry,state.model.model)))void restartForPhotos();
    if(pack.kind==="model"){void loadRegistry();if(pack.starter&&packReady(pack)&&state.model.state!=="ready")void startModel();}
  };
  packDesk=createDesk({api:packApi,changed:pack=>{packChanged(pack);if(!packReady(pack)&&(pack.model??pack.id)===freshBrain)freshBrain=null;void firstRun?.refresh();}});
  // Her brains and their files for photos stand on the page above.
  mountPacks($("pack-list"),{desk:packDesk,only:pack=>!["model","vision"].includes(pack.kind),place:platform==="android"?"phone":"PC"});
  // FIRST-RUN-1: "Athena, download Glimmer", from the same pinned list.
  packAsk=async(content,options)=>{
    const at=current();
    try{knownPacks=await packApi.list();}catch{/* the list from the start still names them */}
    const request=parsePackRequest(content,knownPacks);
    if(!at||!request)return;
    const busy=knownPacks.some(pack=>pack.active);
    answerLocally(at,content,packReply(request,knownPacks,busy),"packs",options);
    if(request.action==="get"&&!busy)void (async()=>{
      const brain=request.pack.kind==="model";
      if(!await packDesk.run(...packsFor(request.pack,knownPacks).map(pack=>pack.id))){info(`${shortTitle(request.pack)} stopped before it was done. It is in Settings under Models.`);return;}
      if(brain){freshBrain=request.pack.model??request.pack.id;renderModels();}
      info(brain?`${shortTitle(request.pack)} is here. Say “switch to ${shortTitle(request.pack)}” to use it.`:`${shortTitle(request.pack)} is here.`);
    })().catch(error=>info(plainTrouble(error)));
  };
  // FIRST-RUN-1: the window that takes a new PC or phone to a first answer. Setting up is for grown-ups.
  if(!childHere){
    const place=platform==="android"?"phone":"PC";
    firstRun=mountFirstRun($("first-run"),{place,api:packApi,check:checkPc,moved:()=>renderStatus(),changed:packChanged,finished:()=>{void packDesk.refresh();renderStatus();},
      awake:()=>state.model.state==="ready",failed:()=>state.model.state==="error"&&!state.startingModel?state.model.description:"",wake:()=>void startModel(),
      draft:()=>el.prompt.value.trim(),ask:text=>{el.prompt.value=text;el.prompt.dispatchEvent(new Event("input",{bubbles:true}));el.prompt.focus();},tour:()=>tour.start()});
    createFirstScene($("first-run"),$("olympus"),$("oly-touch"));
    $("first-run-open").textContent=`Check this ${place} and set up Athena`;
    $("first-run-open").addEventListener("click",()=>{closeMenu();void firstRun.open();});
  }else $("first-run-open").hidden=true;
  void packDesk.refresh().then(()=>{$("pack-settings").hidden=!$("pack-list").childElementCount;});
  void packApi.list().then(list=>{knownPacks=list;picturePart.ready=packReady(list.find(pack=>pack.id===PICTURE_PACK));picturePart.video=packReady(list.find(pack=>pack.id===VIDEO_PACK));}).catch(()=>{});
}
// FREE-START-1: a page that is gone (the phone made a new one) can leave its answer running, and then she said no to every message.
if(nativeAvailable())void cancelQwen().catch(()=>{});
mountModelsPage();
// FAST-START-1: a finger or a mouse that rests on a page's button has its code read
// before the press is done, so the page is there with it.
readSoon(document,{lessons,world,sky,now:rightNow,chess,wiki,calendar,about:aboutView,pulse,jobs:jobsView,watch:watchView,sites:sitesView,workshop:workshopView,links:linksView,home:homeView,addons:addonsView,markets,sports,
  molecules,graphs,solar,places,body:anatomy,water,physics,play:instruments,room,draw:whiteboard,translate:translator,lists:listsView,track:trackView,qr:qrView,collage:collageView,
  poster:posterView,near:nearView,wallcal:wallcalView,roomplan:roomplanView,habits:habitsView,bills:billsView,beats:beatsView,practice:practiceView,programs:programsView,
  movie:movieView,sheet:sheetView,writer,cards:cardsView,songbook:songbookView,password:passwordView,words:wordsView,guess:guessView,sudoku:sudokuView,crossword:crosswordView,
  scores:scoresView,wheel:wheelView,resume:resumeView,invoice:invoiceView,flash:flashView,solitaire:solitaireView,jigsaw:jigsawView,family:familyView,workout:workoutView,
  reps:repsView,tuner:tunerView,recorder,metronome:metronomeView,kids:kidsView,coding:codingView,law,prompter:prompterView,pdf:pdfView,scan:scanView});
// DRESS-LATER-1: and the looks of the pages, which nothing on the home screen needs.
void dressPages(document);
// PRESS-1: what is pressed gives way.
void import("./press.mjs").then(({feelPresses})=>feelPresses(document)).catch(()=>{});
// FAST-START-1: first the home screen, then what her answers need.
(globalThis.requestIdleCallback??(run=>setTimeout(run,200)))(()=>void readAnswers().catch(()=>{}),{timeout:1500});
// SMOOTH-CHAT-1: her readers practise once while nobody is waiting, so the first
// question of the day doesn't stop the orb. They only read.
const STUDIO_SHEET=Object.freeze({kind:"sheet",title:"Trip",pieces:[{heading:"",state:"done",sheet:{rows:[["Item","Cost"],["Gas","60"]],formulas:[]}}]});
const TALK_BEFORE=Object.freeze([{ask:"what do owls eat",answer:"Owls eat mice and other small animals.",source:"app"}]);
setTimeout(()=>void readAnswers().then(()=>answers.here?.talksReady(between)).catch(()=>{}).then(()=>warmUp([careNeeded,said=>answers.here?.gameReal(said,{on:"chess",near:true,chess:{}}),said=>answers.here?.gameReal(said,{on:"crossword",near:true}),said=>answers.here?.letterReal(said,{messages:[{role:"user",content:"write an email to Sam"},{role:"assistant",content:"Subject: Hello\n\nHi Sam,\n\nSee you soon.\n\nBest,\nAna"}]}),said=>answers.here?.mailReal(said,{linked:true}),said=>answers.here?.madeAsk(said),said=>answers.here?.wordsAsked(said,["my neighbor only speaks Spanish"]),said=>answers.here?.tongueTalk(said,[],{}),said=>answers.here?.toldSum(said,[["what is 15% of 80","15% of 80 is 12."]],()=>null,{late:true}),parseVoiceAsk,conversationTitle,said=>justTalking(said,["I like owls"]),said=>withAgain([{role:"user",content:said}],said),said=>namesOnce(said,[],[],said,{done:true}),...(answers.here?.QUICK_PIECES??[]),...claimReaders(),parseQuickRequest,figuresTold,calendarReal,said=>answers.here?.timerReal(said,clocksHere()),said=>answers.here?.listReal(said,{book:lists,named:[],asking:null,fresh:true,now:new Date(),parse:()=>null}),said=>sendsLetter(said,[]),said=>answers.here?.timesReal(said,new Date()),said=>parseTrackRequest(said,new Date(),{book:track}),said=>answers.here?.trackReal(said,logHere(said)),said=>answers.here?.notesReal(said,notesHere()),said=>answers.here?.notesAsked(said,notesHere()),plainWish,said=>answers.here?.lookUpAsk(said),said=>answers.here?.playReal(said,{on:"",about:null}),said=>proposeMemory(said),said=>untrueDone(said),said=>withHelp([{role:"user",content:said}],said),
  said=>openByName(said,READY_TOOLS),
  asTyped,plainOrder,parseSayAloud,parseTurnBack,parseProfileRequest,said=>parseTaskCommand(said,[]),splitAsks,said=>parseStopwatchAsk(said),said=>parseBriefingAsk(said),said=>parseMendAsk(said),parseRoutineCommand,parseListAsk,parseMoveRequest,said=>parseDueAsk(said),said=>parseDoneAsk(said),
  parseReminderCommand,screenInput,parseCalendarRequest,said=>parseLastTime(said,()=>[]),said=>parseCalendarAsk(said,new Date()),said=>parseChangeAsk(said,new Date()),said=>parseEntryAsk(said,new Date()),said=>parseCalendarFollow(said,new Date()),thenDocument,parseMailRequest,parseMemoryCommand,said=>parseToldAsk(said),parseScreenRequest,parseBackupRequest,
  said=>parsePackRequest(said,knownPacks),parseAccessRequest,said=>parseSettingAsk(said,addedBrains()),parseAnywhereRequest,parseDictateRequest,parseStayRequest,parsePrivacyRequest,parseForgetKind,parseSkillRequest,parseAppRequest,parseTalkAsk,parseOwnHowTo,parseThisPc,parseToolAsk,parseHowTo,parseOrder,said=>answers.here?.pcReal(said,null),parseSettingsPage,said=>parseSayInRequest(said),said=>parseTextWork(said),parseFarRequest,plainView,parsePlayRequest,
  parseLessonRequest,parseSolarRequest,parseUniverseRequest,parsePlacesRequest,parseBodyRequest,parseWaterRequest,parseWikiRequest,parseDrawRequest,parseMapRequest,
  parsePhysicsRequest,parseRoomRequest,parseWorldRequest,parseStudioRequest,parseJobRequest,parseWatchRequest,parseSiteRead,parsePulseRequest,parseAddonRequest,parseConnectionRequest,
  parsePageRequest,parseSiteRequest,said=>parseSkyTalk(said),said=>parseStationAsk(said),said=>parseSkyAsk(said),parseOddsRequest,parseMarketsRequest,parseLawRequest,parseNowRequest,parseMoleculeRequest,parseMusicRequest,parseMusicKind,parseMusicStop,said=>parseMusicTalk(said),parseMusicWanted,parsePieRequest,said=>answers.here?.studioStart(said),said=>answers.here?.studioReal(said,STUDIO_SHEET),parseGraphRequest,parseHandsRequest,
  parseChessAsk,parseWorkshopRequest,parseMeetingRequest,parseTranslateRequest,parseHelpRequest,parseTourRequest,said=>parseScreenName(said,READY_TOOLS),
  said=>parsePcRequest(said,pcContext()),said=>parseWorkoutFollow(said,workoutView.chosen),said=>answers.here?.watchReal(said,{near:true,watches:watchRunner.watches}),said=>answers.here?.jobReal(said,{near:true,jobs:jobRunner.jobs,about:jobRunner.jobs[0]?.id??""}),said=>answers.here?.workoutReal(said),said=>answers.here?.workoutReal(said,{near:true,last:workoutView.chosen}),parseDiagramRequest,parsePastAsk,answersHerself,asksForServings,leftOpen,said=>reminderInTongue(said,new Date(),language),parseTickAsk,parseCookRequest,asksForRecipe,parseCodeRequest,parseQrRequest,said=>parseQrNext(said,{kind:"wifi",fields:{}}),said=>parseSudokuNext(said,{level:"easy"}),said=>parseCardNext(said,true),said=>parsePosterNext(said,true),hearWheel,said=>parseCardRequest(said),said=>parseCollageRequest(said),said=>parsePosterRequest(said),said=>parseWallcalRequest(said),said=>parseRoomplanRequest(said),said=>parseNearRequest(said),parseSheetRequest,said=>parseWriterRequest(said),parseSongbookRequest,parseSongRequest,parseGuessRequest,parseSudokuRequest,parseCrosswordRequest,said=>parseScoreRequest(said),said=>parseHabitRequest(said),said=>parseBillRequest(said,bills),said=>parseRealBill(said,bills),parsePrompterRequest,said=>parsePracticeRequest(said),parseMovieRequest,parseProgramsRequest,said=>parseWheelRequest(said),said=>parseResumeRequest(said),said=>parseInvoiceRequest(said),said=>parseFlashRequest(said),said=>parseJigsawRequest(said),said=>parseFamilyRequest(said),said=>parseResumeTalk(said,resume.now,{}),said=>parseRoomTalk(said,{region:navigator.language,lately:{}}),parseSolitaireRequest,parseWorkoutRequest,parseRepsRequest,parseTunerRequest,parseRecorderRequest,said=>parseRecorderTalk(said,{all:recordings.all()}),parseMetronomeRequest,parseBeatRequest,parseKidsRequest,parseCodingRequest,said=>parseBookRequest(said),parseLibraryRequest,parsePasswordRequest,parseWordRequest,parsePdfRequest,said=>parseScanRequest(said),said=>parseCutRequest(said),said=>parseTextRequest(said),said=>parseFixRequest(said),said=>parseFaceRequest(said),
  // READY-TO-TALK-1: these read every question as well, most of them beside what was said before it.
  said=>answers.here?.musicReal(said,musicHere()),said=>whereTo(said),said=>answers.here?.keptFigures(said,{now:new Date(),bills,invoices,events:()=>[],lists,listLast:null,fresh:false,locale:LOCALE,raw:said}),said=>answers.here?.listWords(said,{book:lists,last:null}),
  said=>askWhatAbout(said,TALK_BEFORE.map(one=>one.ask)),said=>answers.here?.kitchenReal(said,stoveHere()),changesRecipe,wantsDocument,said=>followOn(said,followHere()),said=>signsLetter(said,[]),said=>aboutTheText(said,[]),homeRequest,
  said=>thatSaid(said,TALK_BEFORE.map(one=>one.ask),TALK_BEFORE[0].answer),said=>answers.here?.comeBack(said,TALK_BEFORE,{}),said=>answers.here?.olderQuestions(said,TALK_BEFORE),said=>quickNext(said,{...TALK_BEFORE[0],word:"owl"},()=>null),
  said=>answers.here?.letterReal(said,{messages:[]}),said=>answers.here?.nowReal(said,{held:[],told:()=>[]}),said=>answers.here?.toldDate(said,["my sister moves on June 12"],new Date(),{late:true}),beforeNamed,said=>answers.here?.loneSum(said),said=>answers.here?.mapAlone(said,{saved:true,areas:["Chicago"]}),said=>answers.here?.bookAlone(said),said=>answers.here?.bookNext(said,{held:{found:true},near:true}),said=>answers.here?.mapNext(said,{about:"food",places:[{name:"Union Station"}],way:{mode:"walk"}})
])).then(readFamous),1500);
