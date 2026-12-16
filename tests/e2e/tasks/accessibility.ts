import { firstInvoicesToggle } from '../targets/cost-reconciliation';
import { writeDraft } from '../../../src/lib/wizard-draft';
import { inDays } from '../fixtures/dates';
import { type Example, type Viewport, variants, viewports, withSeedHint } from '../fixtures/screens';
import { accessibilityViolations } from '../questions/accessibility';
import { inPageLanguage, languageFindings, languageName, pageLanguage } from '../questions/language';
import { chooseLanguage, openLanguageChoice } from './language';
import { pageAddress } from '../questions/navigation';
import type { Activity, Actor, Question } from '../screenplay/actor';
import {
	Browser,
	Check,
	Click,
	Cookies,
	Enter,
	EnterDate,
	FailRequests,
	ListenToAnnouncements,
	Navigate,
	PostFormAction,
	Press,
	Select,
	Uncheck,
	Unfold,
	Wait
} from '../screenplay/interactions';
import { randomUUID } from 'crypto';
import {
	belegDetailsToggle,
	belegSelected,
	belegMessage,
	belegUnsure,
	cancelUploadButton,
	createInvoicesButton,
	discardMessage,
	uploadBuildingSelect,
	uploadInvoicesButton,
	uploadPurpose,
	uploadResult
} from '../targets/invoice-upload';
import { setUpDwello } from './einrichtung';
import { createAccessKey } from './access-keys';
import { createAccessKeyRefusal, newAccessKey } from '../targets/access-keys';
import { enterAmount, invoicePdf, uploadBelege } from './invoice-upload';
import { agreementsCheckAgain, goToGeneration } from './statement-generate';
import { agreementsLoading, agreementsRetry, buildingInvoiceCount, generateButton, heatingProfileSelect } from '../targets/statement-generate';
import { Visibility } from '../screenplay/questions';
import { deleteButton, fuelCheckbox, heatingCheckbox, nameInput, proposal, proposalOutdated, proposeButton } from '../targets/categories';
import { deleteButton as keyDeleteButton } from '../targets/distribution-keys';
import type { Target } from '../screenplay/target';
import * as on from '../targets/accessibility';
import { createHandover, recordDefect } from './handover-protocol';
import { costsWithoutRows, runningYearNote } from '../targets/annual-report';
import { kiModelLoading, setupError } from '../targets/einrichtung';
import { FRESH_ACCOUNT, FRESH_APP, FRESH_KI_STUB, freshLocalAccount, resetFreshBackup } from '../fixtures/fresh-installation';
import {
	backupCode,
	backupConfirmation,
	backupError,
	backupSettingsLink,
	backupWarning,
	newCodeButton,
	newCodeConfirmation,
	newCodeGoogleLink,
	newCodePasswordInput
} from '../targets/sicherung';
import {
	NEW_CODE_PAGE,
	confirmBackupCode,
	createNewCode,
	freshBackupSetUp,
	signInFreshWithPassword,
	signedInFreshWithGoogleAnHourAgo
} from './sicherung';
import { withLock } from '../fixtures/settings-lock';
import { askToUpdate, confirmUpdate, holdNextUpdate, noNewVersionAfterTheLook, publishedForTheLook, waitForFailure } from './aktualisierung';
import { updateCheckBox, updateNotice } from '../targets/aktualisierung';
import { formErrors } from '../targets/form';
import { creditorWarning } from '../targets/statement-detail';
import { senderMissing, settingField, updateCheckSaved } from '../targets/settings';
import { giveOwnHolder, saveSettings } from './settings';
import { kiCheckButton, kiCheckResult, kiMode, kiModelOffline, kiSaveAnswer, kiSaveButton } from '../targets/ki-settings';
import { userMenuButton } from '../targets/app-frame';
import { passwordSubmitButton } from '../targets/authentication';
import { failSignIns, loseXsrfToken, refusedSignOut, signInWithPassword } from './authentication';
import {
	confirmDeleteContractButton,
	confirmEndContractButton,
	contractEndInput,
	contractEndPastConfirm,
	noticeReceivedInput,
	endKindAgreement,
	endKindNotice,
	continueOpenEndedButton,
	movedOutButton,
	deleteContractButton,
	endContractButton
} from '../targets/contract-detail';
import {
	agreedFromToggle,
	apartmentContractsUnknown,
	apartmentSelect,
	baseRentInput,
	billedUntilInput,
	contractSubmitButton,
	durationChoice,
	endDateInput,
	feeChoice,
	feeRateInput,
	retryContractsButton,
	reviewContractsUnknown,
	startDateInput,
	tenantSelect
} from '../targets/contract-form';
import { cancelButton, errorToast } from '../targets/form';
import { demoNotice } from '../targets/demo';
import { discardDraftButton, draftRestored, nextButton, saveStatus } from '../targets/wizard';
import { DEMO_INSTANCE } from './demo';
import { billedCannotBeChecked, invoicesCannotBeCounted, leaveSettings } from './statement-generate';
import { changeAdvancePaymentFrom, tickAllCategories, untickAllCategories } from './contract-form';
import { discontinueApartment } from './apartment-form';
import { advancePaymentFromInput, advancePaymentInput, agreedCategoryBoxes, flatRateInput } from '../targets/contract-form';
import { chooseFile, pdfFile, uploadDocument, uploadsWait, wordFile } from './tenant-documents';
import { noteCredit, noteCreditFrom, uploadBankStatement, uploadPdfAsBankStatement } from './statement-payment-import';
import { paymentProposals, unassignedCreditRows, unassignedCredits } from '../targets/statement-payment-import';
import { deleteDocumentButton, duplicateFileNote, uploadDocumentStatus } from '../targets/documents';
import { anonymiseTenantButton } from '../targets/tenant-detail';
import { chooseRegisterAddress, registerUnreachable, searchRegister } from './building-register';
import { registerNotice } from '../targets/building-register';
import { advanceDeleteButton } from '../targets/contract-detail';
import { depositAmountInput, depositButton, depositReleasedOption, removeDepositButton } from '../targets/contract-deposit';
import { UPLOADED } from '../fixtures/screens';
import { confirmQuestion, errorHint, invitationRefusal } from '../targets/users';
import { createInvitation, giveRole, signedInWithPassword, startRemoving, toggleActive } from './users';

// How the axe check and the language check bring each screen of tests/a11y/screens.json into its state

const FINDINGS = 'findings';

/** Adds what the actor finds on the page now to the findings of the check (`findings` in questions/accessibility.ts) */
const note =
	(look: Question<string[]>, prefix = ''): Activity =>
	async (actor) =>
		actor.remember(FINDINGS, [
			...(actor.recall<string[]>(FINDINGS) ?? []),
			...(await actor.answer(look)).map((finding) => `${prefix}${finding}`)
		]);

// What the page shows in its own language
const say = (actor: Actor, text: string) => actor.answer(inPageLanguage(text));
const clickOnShown = async (actor: Actor, text: string, place: (shown: string) => Target) =>
	actor.attemptsTo(Click.on(place(await say(actor, text))));
const openDialog = (button: Target): Activity => (actor) => actor.attemptsTo(Click.on(button), Wait.until(on.dialogButtons));
const askKi = (name: string): Activity => (actor) =>
	actor.attemptsTo(
		Enter.theValue(name).into(nameInput),
		Click.on(proposeButton),
		Wait.until(proposal)
	);

// 'generation-result' bills its contracts once per year; counted per worker, over all its scenarios: 2016-2022 have
// neither statements nor invoices in the seed (2023 to 2025 do)
let resultRuns = 0;
// #736: each look of 'reminder-undelivered' reminds another of the example's statements (9: 6 looks of axe, 3 languages)
let undeliveredLooks = 0;

// The statement wizard's preview of a calendar year for this example's building (and others), heating profile and fee
// as proposed
// Step «Gebäude», once it has loaded what it tells about each building: later text moves the rows under the click (#424)
const tickBuilding = (building: string): Activity => (actor) =>
	actor.attemptsTo(Wait.until(buildingInvoiceCount(building)), Check.the(on.generateBuilding(building)));
const previewOf =
	(year: string, shown: string, end = `${year}-12-31`) =>
	(example: Example, ...others: string[]): Activity =>
	async (actor) => {
		await actor.attemptsTo(
			EnterDate.of(`${year}-01-01`).into(on.periodStartInput),
			EnterDate.of(end).into(on.periodEndInput),
			Click.on(nextButton)
		);
		for (const building of [example.building, ...others]) await actor.attemptsTo(tickBuilding(building));
		await actor.attemptsTo(Click.on(nextButton), leaveSettings, Wait.until(on.shown(shown)));
	};

// The first input of each wizard, which starts its draft; the example's own building, as another scenario's may be gone
const startDraft: Record<string, (example: Example) => Activity> = {
	'/contracts/new': () => Select.option({ index: 1 }).from(tenantSelect),
	'/statements/generate': (example) => (actor) =>
		actor.attemptsTo(Click.on(nextButton), tickBuilding(example.building))
};

// what the restored step still loads after the reload: the statement wizard's building step shows each building's
// invoices once its answers are in; «nothing loading» alone holds before the loading starts, and the rows grew under
// axe's look (#778, target-size of a building's checkbox)
const draftSettled: Record<string, (example: Example) => Activity> = {
	'/statements/generate': (example) => Wait.until(buildingInvoiceCount(example.building))
};

// a draft starts with an input; reloaded, the wizard restores it
const restoreDraft = (example: Example): Activity => async (actor) => {
	const path = new URL(await actor.answer(pageAddress)).pathname;
	const [start, settled] = [startDraft[path], draftSettled[path]];
	await actor.attemptsTo(start(example));
	await actor.attemptsTo(Wait.until(saveStatus(await say(actor, 'Noch nicht gespeichert'))), Navigate.reload, Wait.until(draftRestored));
	if (settled) await actor.attemptsTo(settled(example));
	// the statement wizard's step settles first: rows arriving later scroll the page while axe looks (#637)
	await actor.attemptsTo(Wait.forCount(agreementsLoading, 0));
};

const endWithPastDate: Activity = async (actor) => {
	if ((await actor.answer(pageAddress)).endsWith('/edit')) {
		await clickOnShown(actor, 'Befristet', durationChoice);
		await actor.attemptsTo(EnterDate.of(inDays(-30)).into(endDateInput), Click.on(contractSubmitButton));
	} else {
		await actor.attemptsTo(
			openDialog(endContractButton),
			EnterDate.of(inDays(-30)).into(contractEndInput),
			Click.on(endKindNotice),
			Click.on(confirmEndContractButton)
		);
	}
	await actor.attemptsTo(Wait.until(on.invalidPastEndConfirm));
};

// «Neuer Mietvertrag» (tenant and apartment from the address) up to the step «Miete»; the edit form shows it at once
const toRentStep: Activity = async (actor) => {
	if ((await actor.answer(pageAddress)).includes('/contracts/new'))
		await actor.attemptsTo(
			Click.on(nextButton),
			Click.on(nextButton),
			EnterDate.of('2030-01-01').into(startDateInput),
			Click.on(nextButton),
			Wait.until(agreedCategoryBoxes)
		);
};

// the wizard at «Prüfen» with the apartments' rental contracts not loaded (#143); tenant and apartment from the address
const toReviewWithoutContracts: Activity = (actor) =>
	actor.attemptsTo(
		FailRequests.to('/api/contracts', {}),
		Navigate.reload,
		Click.on(nextButton),
		Wait.until(apartmentContractsUnknown),
		Click.on(nextButton),
		EnterDate.of('2030-01-01').into(startDateInput),
		Click.on(nextButton),
		Enter.theValue('1500').into(baseRentInput),
		Click.on(feeChoice('run')),
		Click.on(nextButton),
		Wait.until(reviewContractsUnknown)
	);
// Two files, one created: the result with the file still open. Files go into the example's own building: the first
// in the list may be a parallel scenario's, deleted by its cleanUp while the files are read
const createPartly = (building: string): Activity => (actor) => {
	const complete = `Elektro Blitz ${randomUUID()}.pdf`;
	const open = `Werke ${randomUUID()}.pdf`;
	return actor.attemptsTo(
		uploadBelege(building, [invoicePdf(complete), invoicePdf(open)]),
		Wait.until(belegDetailsToggle(complete)),
		Wait.until(belegDetailsToggle(open)),
		Click.on(createInvoicesButton),
		Wait.until(uploadResult)
	);
};

// #535: an invoice with mixed costs, ticked once its amount is the allocable part, created; the other file stays open, so
// the result shows in the dialog with what is still to record
const createMixed = (building: string): Activity => (actor) => {
	const mixed = `Elektro Blitz Reparatur ${randomUUID()}.pdf`;
	const open = `Werke ${randomUUID()}.pdf`;
	return actor.attemptsTo(
		uploadBelege(building, [invoicePdf(mixed), invoicePdf(open)]),
		Wait.until(belegDetailsToggle(mixed)),
		Wait.until(belegDetailsToggle(open)),
		enterAmount(mixed, '180.00'),
		Check.the(belegSelected(mixed)),
		Click.on(createInvoicesButton),
		Wait.until(uploadResult)
	);
};

// The new code shown: made with Google signed in just now, unless an earlier look made it and it still waits
const newCodeShown: Activity = async (actor) => {
	if (!(await actor.answer(Visibility.of(backupCode)))) await actor.attemptsTo(Click.on(newCodeButton));
	await actor.attemptsTo(Wait.until(backupCode));
};

// What a user does to reach each state
const states: Record<string, (example: Example, viewport: Viewport) => Activity> = {
	default: () => async () => {},
	'filtered-empty': () => Wait.until(on.emptyHint),
	'status-empty': () => Wait.until(on.emptyHint),
	empty: () => Wait.until(on.emptyHint),
	paged: () => Wait.until(on.nextPageLink), // #746
	'empty-year': () => Wait.until(on.emptyHint),
	'running-year': () => Wait.until(runningYearNote), // #1409
	'no-costs': () => Wait.until(costsWithoutRows), // #1629: a year before the first invoice
	'first-use': () => async (actor) => actor.attemptsTo(Wait.until(on.text(await say(actor, 'Erstes Gebäude erfassen')))),
	'login-error': () => Wait.until(on.loginError),
	'login-not-allowed': () => Wait.until(on.loginError),
	// #1527: the users page, a Verwalter's look (signed in by leaveSessionFor) and the page of an Einladungslink
	'login-deactivated': () => Wait.until(on.loginError),
	'login-not-added': () => Wait.until(on.loginError),
	'users-link': (example) => (actor) => actor.attemptsTo(createInvitation(example.user!.email), Wait.until(on.shown('users-link-value'))),
	'users-confirm': (example) => (actor) => actor.attemptsTo(giveRole(example.user!.email, 'Verwalter'), Wait.until(confirmQuestion)),
	'users-remove': (example) => (actor) => actor.attemptsTo(startRemoving(example.user!.email), Wait.until(confirmQuestion)),
	// #1685: deactivating another Administrator ends their Einladungslinks and Zugangsschlüssel
	'users-confirm-admin': (example) => (actor) => actor.attemptsTo(toggleActive(example.user!.email), Wait.until(confirmQuestion)),
	verwalter: (example) => (example.path === '/config/users' ? Wait.until(errorHint) : async () => {}),
	// #1528: a page that only adds a record refuses a Betrachter
	betrachter: (example) => (example.path.endsWith('/new') ? Wait.until(errorHint) : async () => {}),
	'invite-invalid': () => Wait.until(invitationRefusal),
	// #576: the sign-in with a Konto mit Passwort, offered, refused and locked
	'login-password': () => Wait.until(passwordSubmitButton),
	'login-password-error': (example) => (actor) =>
		actor.attemptsTo(signInWithPassword(example.account!.email, 'falsches-Passwort'), Wait.until(on.loginError)),
	'login-locked': (example) => (actor) =>
		// each attempt on a freshly opened page, the 5th answered with the Sperre (code review 576 C-6)
		actor.attemptsTo(failSignIns(example.account!.email, 5)),
	// #577: the setup of a fresh installation, its refusal (two passwords, refused before the backend) and the overview
	// while the local KI's model downloads
	'setup-error': () => (actor) =>
		actor.attemptsTo(setUpDwello('E2E7-K4QX', { email: 'a11y@dwello.test', password: 'ein-langes-Passwort' }, 'ein-anderes'), Wait.until(setupError)),
	// #718: «Sicherung einrichten» refusing another code, and the overview's confirmation right after it
	'backup-error': () => (actor) =>
		actor.attemptsTo(confirmBackupCode('AAAA-BBBB-CCCC-DDDD-EEEE-FFFF'), Wait.until(backupError)),
	'backup-confirmed': () => Wait.until(backupConfirmation),
	'backup-stale': () => Wait.until(backupWarning),
	// #1453: the notice of a new version, with and without a Sicherung, its confirmation and the update itself
	'update-available': () => Wait.until(updateNotice),
	'update-backup': () => Wait.until(updateNotice),
	'update-confirm': () => askToUpdate,
	// each look starts its own update: the stand-in still holds the one of the look before
	'update-running': (example) => (actor) =>
		actor.attemptsTo(holdNextUpdate, Navigate.to(instanceOf(example) + example.path), confirmUpdate),
	'update-failed': () => (actor) => actor.attemptsTo(confirmUpdate, waitForFailure),
	'update-restore': () => (actor) => actor.attemptsTo(confirmUpdate, waitForFailure),
	// #718, part 3: «Neuer Wiederherstellungscode» signed in with a password (the account made by inTurn), with Google an
	// hour ago, and with the new code shown, refused and confirmed
	'backup-links': () => Wait.until(backupSettingsLink),
	// #1166: the block «Konto» with the fields of a Kontoinhaber, and the refusal of an IBAN without them; nothing is saved
	'account-holder': () => (actor) => actor.attemptsTo(giveOwnHolder, Wait.until(settingField('accountHolderName'))),
	// the fields entered empty: refused whatever a parallel scenario stored, so it writes nothing (code review 1166 C-1)
	'account-holder-missing': () => (actor) =>
		actor.attemptsTo(
			giveOwnHolder,
			saveSettings({ iban: 'CH93 0076 2011 6238 5295 7', accountHolderName: '', accountHolderPostalCode: '', accountHolderCity: '' }),
			Wait.until(formErrors)
		),
	// #690: an IBAN without Firmenadresse (on the fresh installation): the settings mark it, a Nachzahlung warns
	// #1456: «Absender und Konto» marks it, the settings say it at the link to it
	'creditor-missing': (example) =>
		Wait.until(example.path === '/config' ? senderMissing : example.path === '/config/sender' ? formErrors : creditorWarning),
	// #1456: the switch of #1453 saves when switched; switched off first, the look leaves it on
	'update-check-saved': () => (actor) =>
		actor.attemptsTo(
			Uncheck.the(updateCheckBox),
			Wait.until(updateCheckSaved),
			Navigate.reload,
			Check.the(updateCheckBox),
			Wait.until(updateCheckSaved)
		),
	// #690: a refused save says that nothing was saved; refused, it writes nothing
	'save-refused': () => (actor) => actor.attemptsTo(saveSettings({ companyPostalCode: '84' }), Wait.until(formErrors)),
	'new-code-password': () => (actor) =>
		actor.attemptsTo(
			signInFreshWithPassword(FRESH_ACCOUNT.email, FRESH_ACCOUNT.password),
			Navigate.to(NEW_CODE_PAGE),
			Wait.until(newCodePasswordInput)
		),
	'new-code-password-error': () => (actor) =>
		actor.attemptsTo(
			signInFreshWithPassword(FRESH_ACCOUNT.email, FRESH_ACCOUNT.password),
			createNewCode('falsches-Passwort'),
			Wait.until(backupError)
		),
	'new-code-again': () => (actor) =>
		actor.attemptsTo(signedInFreshWithGoogleAnHourAgo, Navigate.reload, Wait.until(newCodeGoogleLink)),
	'new-code-shown': () => newCodeShown,
	'new-code-confirmed': () => Wait.until(newCodeConfirmation),
	'new-code-error': () => (actor) =>
		actor.attemptsTo(newCodeShown, confirmBackupCode('AAAA-BBBB-CCCC-DDDD-EEEE-FFFF'), Wait.until(backupError)),
	'ki-model-loading': () => Wait.until(kiModelLoading),
	'ki-model-failed': () => Wait.until(kiModelLoading),
	// #580: the page «KI» with a provider chosen (fields and checklist), and that choice saved without input
	'ki-provider': () => Click.on(kiMode('provider')),
	// the answers of the page: saved (the local KI again, which changes nothing), the result of a check, and a local KI
	// that does not answer (its stand-in told so through the browser, and back afterwards in `inTurn`)
	'ki-saved': () => (actor) => actor.attemptsTo(Click.on(kiSaveButton), Wait.until(kiSaveAnswer)),
	'ki-check-result': () => (actor) =>
		actor.attemptsTo(Click.on(kiMode('provider')), Click.on(kiCheckButton), Wait.until(kiCheckResult)),
	// #620: no KI chosen yet, the overview names the page «KI» (chosen there for the look, the local KI again after it)
	'ki-none': () => withoutKi('/dashboard', kiModelLoading),
	// #626: «Rechnungen hochladen» with «Keine KI» (chosen for the look, the local KI again after it)
	'upload-ki-none': () => withoutKi('/invoices?upload', uploadPurpose),
	'ki-model-offline': () => (actor) =>
		actor.attemptsTo(
			Navigate.outsideApp(`${FRESH_KI_STUB}/stub/ollama?state=offline`),
			Navigate.to(`${FRESH_APP}/config/ki`),
			Click.on(kiSaveButton),
			Wait.until(kiModelOffline)
		),
	'ki-provider-submit-empty': () => (actor) =>
		actor.attemptsTo(Click.on(kiMode('provider')), Click.on(kiSaveButton), Wait.until(on.formProblem)),
	demo: () => Wait.until(demoNotice),
	'submit-empty': () => (actor) => actor.attemptsTo(Click.on(on.saveButton), Wait.until(on.formProblem)),
	// the Gebäuderegister of «Neues Gebäude» (#479), answered by its stand-in (backend/scripts/gwr-stub.ts)
	'register-preview': () => chooseRegisterAddress('Birkenweg 7'),
	'register-submit-missing': () => (actor) =>
		actor.attemptsTo(chooseRegisterAddress('Birkenweg 7'), Click.on(on.saveButton), Wait.until(on.formProblem)),
	// the seeded buildings stand at «Testweg 1», so the register's building without Wohnungen is already entered
	'register-no-apartments': () => chooseRegisterAddress('Testweg 1'),
	'register-no-hit': () => (actor) => actor.attemptsTo(searchRegister('Nirgendweg 3'), Wait.until(registerNotice)),
	'register-unreachable': () => (actor) =>
		actor.attemptsTo(registerUnreachable, searchRegister('Lindenweg 155'), Wait.until(registerNotice)),
	'submit-cleared': () => (actor) =>
		actor.attemptsTo(Enter.theValue('').intoEach(on.requiredFields), Click.on(on.saveButton), Wait.until(on.formProblem)),
	// saved as loaded
	'saved-toast': () => (actor) => actor.attemptsTo(Click.on(on.saveButton), Wait.until(on.savedToast)),
	// a page whose data fails to load, from the 404 page's «Zur Übersicht»: only the page's data request fails
	// (root layout and page, '11'); the error page's own request ('1') answers, else SvelteKit loads the page anew
	'server-error': () => async (actor) =>
		actor.attemptsTo(
			FailRequests.to('/dashboard/__data.json', { 'x-sveltekit-invalidated': '11' }),
			Click.on(on.link(await say(actor, 'Zur Übersicht'))),
			Wait.until(on.text(await say(actor, 'Versuchen Sie es später erneut.')))
		),
	// French chosen with the language selection (the page reloads); later viewports start in French already
	'other-language': () => async (actor) => {
		if ((await actor.answer(pageLanguage)) !== 'fr')
			await actor.attemptsTo(openLanguageChoice, Click.toReload(on.frenchOption));
		await actor.attemptsTo(Wait.until(on.frenchPage));
	},
	// #656: the page reloaded after a language change, its message naming the language; the page's language stays, so the
	// language rows see the message in theirs: away to Deutsch and back, from Deutsch to Français
	'language-changed': () => async (actor) => {
		const shown = await actor.answer(pageLanguage);
		if (shown !== 'de') await actor.attemptsTo(chooseLanguage('Deutsch'));
		await actor.attemptsTo(chooseLanguage(languageName(shown === 'de' ? 'fr' : shown!)), Wait.until(on.savedToast));
	},
	'delete-dialog': () => openDialog(on.firstDeleteButton),
	'size-change-dialog': () => openDialog(on.sizeChangeRemoveButton), // #1301
	// #1160: the own category a statement bills (fixtures/screens.ts), confirmed: the refusal in the dialog
	'category-delete-refused': (example) => (actor) =>
		actor.attemptsTo(openDialog(deleteButton(example.billed!)), Click.on(on.dialogConfirm), Wait.until(on.formProblem)),
	// #1255: the same for an own Verteilschlüssel
	'distribution-key-delete-refused': (example) => (actor) =>
		actor.attemptsTo(openDialog(keyDeleteButton(example.billed!)), Click.on(on.dialogConfirm), Wait.until(on.formProblem)),
	// #817: the new key, shown once; the revoke dialog of the first key in the list
	'key-created': (example) => (actor) => actor.attemptsTo(createAccessKey(example.accessKey!), Wait.until(newAccessKey)),
	'key-create-refused': () => (actor) => actor.attemptsTo(createAccessKey(''), Wait.until(createAccessKeyRefusal)),
	'key-revoke-dialog': () => openDialog(on.firstRevokeButton),
	// the later Akonto of Anna's contract (fixtures/screens.ts)
	'advance-delete-dialog': () => openDialog(advanceDeleteButton('220.00')),
	'advance-delete-refused': () => (actor) =>
		actor.attemptsTo(openDialog(advanceDeleteButton('220.00')), Click.on(on.dialogConfirm), Wait.until(on.formProblem)),
	// before Anna's Akonto from 2099 (fixtures/screens.ts)
	'end-dialog-advance-refused': () => (actor) =>
		actor.attemptsTo(
			openDialog(endContractButton),
			EnterDate.of('2098-12-31').into(contractEndInput),
			Click.on(endKindNotice),
			Click.on(confirmEndContractButton),
			Wait.until(on.formProblem)
		),
	'advance-from-missing': () => (actor) =>
		actor.attemptsTo(
			Enter.theValue('230.00').into(advancePaymentInput),
			Enter.theValue('').into(advancePaymentFromInput),
			Click.on(contractSubmitButton),
			Wait.until(on.formProblem)
		),
	// from a day Anna's 2025 draft bills (fixtures/screens.ts)
	'advance-refused': () => (actor) =>
		actor.attemptsTo(changeAdvancePaymentFrom('2025-01-01', '230.00'), Wait.until(on.formProblem)),
	// the rented apartment's contract still runs on that day: refused, nothing saved (#1284)
	'discontinue-refused': () => (actor) => actor.attemptsTo(discontinueApartment('2025-07-01'), Wait.until(on.formProblem)),
	// the tenant's uploaded document (fixtures/screens.ts)
	'document-delete-dialog': () => openDialog(deleteDocumentButton(UPLOADED)),
	// Emil's page (fixtures/screens.ts); not confirmed, so the record stays (#459)
	'anonymise-dialog': () => openDialog(anonymiseTenantButton),
	// a file Dwello does not take: the refusal at the file field; its name shows beside the button (#489), so no German word
	'upload-refused': () => (actor) =>
		actor.attemptsTo(uploadDocument(wordFile('notes.docx'), ''), Wait.until(on.formProblem)),
	// #1516: a PDF is no bank statement
	'bank-statement-refused': () => (actor) => actor.attemptsTo(uploadPdfAsBankStatement, Wait.until(on.formProblem)),
	// the payment taken over (fixtures/screens.ts) read again, with a part payment for the statement booked the day before it
	// was sent and a credit without a QR reference; nothing is taken over, so each look shows the same
	'bank-statement-review': ({ imported }) => (actor) =>
		actor.attemptsTo(
			noteCredit(imported!.credit.amount, imported!.credit.bookingDate, imported!.statement, imported!.credit.id),
			noteCredit('50.00', inDays(-1), imported!.statement),
			noteCredit('80.00', inDays(-1), null),
			uploadBankStatement(),
			Wait.until(paymentProposals)
		),
	// #1517: an overpayment with the statement's QR reference (its open amount to record) and a credit of someone else
	// to assign by hand or ignore; nothing is taken over, so each look shows the same
	'bank-statement-assign': ({ imported }) => (actor) =>
		actor.attemptsTo(
			noteCredit('99999.00', inDays(-1), imported!.statement),
			noteCreditFrom('1.00', inDays(-1), 'Jean Dupont'),
			uploadBankStatement(),
			Wait.until(unassignedCreditRows)
		),
	'bank-statement-nothing': () => (actor) =>
		actor.attemptsTo(noteCredit('80.00', inDays(-1), null), uploadBankStatement(), Wait.until(unassignedCredits)),
	// the file of the tenant's uploaded document (fixtures/screens.ts) chosen again: the hint names it (#677)
	'upload-duplicate': () => (actor) =>
		actor.attemptsTo(chooseFile(pdfFile(`${UPLOADED}.pdf`)), Wait.until(duplicateFileNote)),
	// the upload gets no answer: «Dokument hochladen» busy, the file and title fields locked (#1262)
	'upload-busy': () => async (actor) => {
		const tenantId = new URL(await pageAddress.answeredBy(actor)).pathname.split('/').pop()!;
		return actor.attemptsTo(uploadsWait(tenantId), uploadDocument(pdfFile('notes.pdf'), ''), Wait.until(uploadDocumentStatus));
	},
	// the list filtered to Anna by the screen's query (#677)
	'tenant-filtered': () => Wait.until(on.shown('document-tenant-link')),
	'fuel-stock-dialog': () => openDialog(on.firstFuelStockDelete),
	// #1627: the rest of the long help texts and the legend of the Mietstatus
	'more-open': () => (actor) => actor.attemptsTo(Wait.until(on.moreHelps), Unfold.all(on.moreHelps)),
	// several buildings, none chosen yet: «Dateien auswählen» locked (fallback review of #1292)
	'upload-no-building': () => (actor) => actor.attemptsTo(Click.on(uploadInvoicesButton), Wait.until(uploadBuildingSelect)),
	'upload-dialog': (example) => (actor) => {
		// the stand-in finds deducted amounts and costs that are not allocable in a file so named; the UUID marks it user data
		const read = `Werke Schlussrechnung Reparatur ${randomUUID()}.pdf`;
		return actor.attemptsTo(
			uploadBelege(example.building, [invoicePdf(read), wordFile('notes.docx')]),
			Click.on(belegDetailsToggle(read)),
			Wait.until(belegUnsure(read, 'invoiceDate'))
		);
	},
	// one invoice created, the other kept with what it lacks (no Kategorie: the stand-in categorizes only «Elektro Blitz»)
	'upload-partial': (example) => (actor) => actor.attemptsTo(createPartly(example.building)),
	'upload-mixed-rest': (example) => (actor) => actor.attemptsTo(createMixed(example.building)),
	'upload-discard-created': (example) => (actor) =>
		actor.attemptsTo(createPartly(example.building), Click.on(cancelUploadButton), Wait.until(discardMessage)),
	// the stand-in answers no JSON for a file so named
	'upload-unreadable': (example) => (actor) => {
		const read = `Elektro ${randomUUID()} unlesbar.pdf`;
		return actor.attemptsTo(uploadBelege(example.building, [invoicePdf(read)]), Wait.until(belegMessage(read)));
	},
	'upload-discard-dialog': (example) => (actor) => {
		const read = `Elektro ${randomUUID()}.pdf`;
		return actor.attemptsTo(
			uploadBelege(example.building, [invoicePdf(read)]),
			Wait.until(belegDetailsToggle(read)),
			Click.on(cancelUploadButton),
			Wait.until(discardMessage)
		);
	},
	// by keyboard: the gallery's toasts cover the page
	'dialog-open': () => (actor) => actor.attemptsTo(Press.theKey('Enter').on(on.galleryDialogButton), Wait.until(on.dialog)),
	'busy-dialog-open': () => (actor) =>
		actor.attemptsTo(Press.theKey('Enter').on(on.galleryBusyDialogButton), Wait.until(on.labelledDialog)),
	// #1521: a defect in the kitchen floor: its description and, at Auszug, the liability
	'handover-defect': () => recordDefect('Küche', 'Boden', 'Kratzer vor dem Herd'),
	// #1521: a defect without its description and liability, sent: the errors at both
	'handover-defect-errors': () => (actor) =>
		actor.attemptsTo(recordDefect('Küche', 'Boden', ''), createHandover, Wait.until(on.formProblem)),
	// #1521: the form action that makes the protocol answers with an error: the alert, the entries kept
	'handover-create-failed': () => async (actor) =>
		actor.attemptsTo(
			FailRequests.to(new URL(await actor.answer(pageAddress)).pathname, { '/create': '' }),
			createHandover,
			Wait.until(on.shown('form-error'))
		),
	'end-dialog': () => openDialog(endContractButton),
	// a started contract without statements: the mistake not confirmed (#116)
	'delete-unconfirmed': () => (actor) =>
		actor.attemptsTo(openDialog(deleteContractButton), Click.on(confirmDeleteContractButton), Wait.until(on.dialogError)),
	'end-dialog-error': () => (actor) =>
		actor.attemptsTo(openDialog(endContractButton), Click.on(confirmEndContractButton), Wait.until(on.dialogError)),
	// the end dialog on the contract page, the contract form on its edit page
	'past-end-error': () => endWithPastDate,
	// «Abgerechnet bis» over the paid statement 2024 of Anna's contract: the refusal at the field (#499)
	'billed-until-statement': () => (actor) =>
		actor.attemptsTo(
			EnterDate.of('2024-06-30').into(billedUntilInput),
			Click.on(contractSubmitButton),
			Wait.until(on.formProblem)
		),
	// «Abgerechnet bis» after today; in the wizard after a Vertragsbeginn in the past, whose warning points to it (#453)
	'billed-until-refused': () => async (actor) => {
		const wizard = (await actor.answer(pageAddress)).includes('/contracts/new');
		if (wizard)
			await actor.attemptsTo(Click.on(nextButton), Click.on(nextButton), EnterDate.of('2020-01-01').into(startDateInput));
		await actor.attemptsTo(
			EnterDate.of('2099-12-31').into(billedUntilInput),
			Click.on(wizard ? nextButton : contractSubmitButton),
			Wait.until(on.formProblem)
		);
	},
	// the seeded contract runs since 2015 with statements only for 2024 and 2025: several periods are missing (#142)
	'missing-statements': () => Wait.until(on.shown('contract-missing-statement')),
	// the 2025 draft already bills rent days after 31.03.2025: the dialog links it and offers to delete it (A-10)
	'end-dialog-refused': () => (actor) =>
		actor.attemptsTo(
			openDialog(endContractButton),
			EnterDate.of('2025-03-31').into(contractEndInput),
			Click.on(endKindNotice),
			Check.the(contractEndPastConfirm),
			Click.on(confirmEndContractButton),
			Wait.until(on.refusedStatements)
		),
	// #1277: a Vertragsende without its kind: the error at the choice
	'end-dialog-kind-error': () => (actor) =>
		actor.attemptsTo(
			openDialog(endContractButton),
			EnterDate.of('2099-03-31').into(contractEndInput),
			Click.on(confirmEndContractButton),
			Wait.until(on.dialogError)
		),
	// #1518: above three times Anna's Monatlich total, released on a day; her recorded Mietzinsdepot (fixtures/screens.ts)
	'deposit-dialog': () => (actor) =>
		actor.attemptsTo(
			openDialog(depositButton),
			Enter.theValue('6500').into(depositAmountInput),
			Click.on(depositReleasedOption),
			Wait.until(on.shown('contract-deposit-dialog-warning'))
		),
	'deposit-recorded': () => Wait.until(on.shown('contract-deposit-warning')),
	'deposit-remove-dialog': () => openDialog(removeDepositButton),
	// #1148: an Aufhebungsvereinbarung chosen: no day the notice arrived, the hint on the agreed day instead
	'end-dialog-agreement': () => (actor) =>
		actor.attemptsTo(
			openDialog(endContractButton),
			Click.on(endKindAgreement),
			Wait.until(on.shown('contract-end-agreement-hint'))
		),
	// A-3 (#112): the notice arrived six weeks before the Vertragsende: the hint at the field, saving still possible
	'end-dialog-notice-hint': () => (actor) =>
		actor.attemptsTo(
			openDialog(endContractButton),
			EnterDate.of('2099-03-31').into(contractEndInput),
			Click.on(endKindNotice),
			EnterDate.of('2099-02-15').into(noticeReceivedInput),
			Wait.until(on.shown('contract-notice-period-hint'))
		),
	// A-6 (#115): the 2025 draft bills the time after the agreed end as Leerstand: continuing is refused, the draft offered
	// personas a6 P-1: «Mieter ist ausgezogen» asks for confirmation with its consequence
	'moved-out-dialog': () => openDialog(movedOutButton),
	'continue-refused': () => (actor) =>
		actor.attemptsTo(Click.on(continueOpenEndedButton), Wait.until(on.refusedStatements)),
	// the same refusal from the contract form: the 2025 draft bills rent days after 31.03.2025 (A-10)
	'edit-refused': () => async (actor) => {
		await clickOnShown(actor, 'Befristet', durationChoice);
		await actor.attemptsTo(
			EnterDate.of('2025-03-31').into(endDateInput),
			Check.the(contractEndPastConfirm),
			Click.on(contractSubmitButton),
			Wait.until(on.refusedStatements)
		);
	},
	// the link opens the wizard at the settings step with the building and period it names
	'link-preset': () => Wait.until(on.wizardPreset),
	// every box of the agreed Nebenkosten unticked, not saved: the note that no Nebenkosten are billed
	'agreed-costs-none': () => async (actor) => {
		await actor.attemptsTo(toRentStep, untickAllCategories, Wait.until(on.shown('contract-agreed-costs-none')));
	},
	// #368: «Nebenkosten ab einem Tag vereinbaren» open, a «Vereinbart ab» field per ticked category, not saved
	'agreed-from': () => (actor) =>
		actor.attemptsTo(toRentStep, Click.on(agreedFromToggle), Wait.until(on.shown('contract-agreed-from-help'))),
	// #368 (368-B C-2): a «Vereinbart ab» before the Vertragsbeginn, saved: the refusal, nothing stored
	'agreed-from-refused': () => async (actor) => {
		const wizard = (await actor.answer(pageAddress)).includes('/contracts/new');
		await actor.attemptsTo(toRentStep, Click.on(agreedFromToggle), EnterDate.of('2000-01-01').into(on.firstAgreedFromInput));
		if (wizard) await actor.attemptsTo(Enter.theValue('1500.00').into(baseRentInput), Click.on(feeChoice('none')), Click.on(nextButton));
		await actor.attemptsTo(Click.on(contractSubmitButton), Wait.until(on.formProblem));
	},
	// Emil's ended contract (fixtures/screens.ts): its agreed Nebenkosten taken over, the help says so (#368)
	'rent-follow-up': () => async (actor) =>
		actor.attemptsTo(
			toRentStep,
			Wait.until(
				on.text(
					await say(
						actor,
						'Dwello hat die vereinbarten Nebenkosten aus dem bisherigen Mietvertrag übernommen. Vergleichen Sie sie mit dem unterschriebenen neuen Mietvertrag: Kreuzen Sie jede an, die dort steht, und entfernen Sie das Häkchen bei jeder, die dort nicht steht. Nur angekreuzte Nebenkosten rechnet Dwello dem Mieter ab.'
					)
				)
			)
		),
	// a Nebenkostenpauschale without Akonto, the boxes ticked, not saved: the warning that they are still billed (#429)
	'flat-rate-warning': () => (actor) =>
		actor.attemptsTo(
			toRentStep,
			Enter.theValue('').into(advancePaymentInput),
			Enter.theValue('120').into(flatRateInput),
			Wait.until(on.shown('contract-flat-rate-warning'))
		),
	// an Akonto and every box unticked, not saved: the caution that the Akonto is paid back (#444)
	'agreed-costs-none-advance': () => (actor) =>
		actor.attemptsTo(
			toRentStep,
			Enter.theValue('150').into(advancePaymentInput),
			untickAllCategories,
			Wait.until(on.shown('contract-agreed-costs-none'))
		),
	// an Akonto and a Nebenkostenpauschale, the boxes ticked, not saved: the warning to leave only those with Akonto (#432)
	'flat-rate-warning-advance': () => (actor) =>
		actor.attemptsTo(
			toRentStep,
			tickAllCategories,
			Enter.theValue('200').into(advancePaymentInput),
			Enter.theValue('50').into(flatRateInput),
			Wait.until(on.shown('contract-flat-rate-warning'))
		),
	// whether the contracts agree the period's Nebenkosten cannot be checked: the alert with «Erneut versuchen», and
	// after «Weiter» the note that the wizard waits for the check (#439)
	'agreements-failed': () => (actor) =>
		actor.attemptsTo(
			FailRequests.to('/api/statements/agreements', {}),
			Navigate.reload,
			Wait.until(on.shown('agreements-failed')),
			Click.on(nextButton),
			Wait.until(on.shown('agreements-wait'))
		),
	// #688: «Erneut versuchen» while the check still fails: the alert says Dwello tried again
	'agreements-retry-failed': () => (actor) =>
		actor.attemptsTo(
			FailRequests.to('/api/statements/agreements', {}),
			Navigate.reload,
			Wait.until(on.shown('agreements-failed')),
			Click.on(agreementsRetry),
			Wait.until(on.shown('agreements-retry-failed'))
		),
	// #1197: «Weiter», then «Erneut versuchen» while the check still fails: the note below the alert gives no advice of its own
	'agreements-wait-retry-failed': () => (actor) =>
		actor.attemptsTo(
			FailRequests.to('/api/statements/agreements', {}),
			Navigate.reload,
			Wait.until(on.shown('agreements-failed')),
			Click.on(nextButton),
			Wait.until(on.shown('agreements-wait')),
			Click.on(agreementsRetry),
			Wait.until(on.shown('agreements-retry-failed'))
		),
	// #688: «Erneut versuchen» once the check works again: the line that the contracts are checked, with the focus
	'agreements-checked': () => (actor) =>
		actor.attemptsTo(
			FailRequests.to('/api/statements/agreements', {}),
			Navigate.reload,
			Wait.until(on.shown('agreements-failed')),
			agreementsCheckAgain,
			Wait.until(on.shown('agreements-checked'))
		),
	// an answer that cannot be saved: the question's error (idempotent, nothing is stored)
	'agreement-save-failed': () => (actor) =>
		actor.attemptsTo(
			FailRequests.toPathsMatching(/^\/api\/contracts\/[^/]+\/agreements$/),
			Click.on(on.firstAgreementYes),
			Wait.until(on.formProblem)
		),
	// #368: «Vereinbart ab» without its day, then «Weiter»: the date field and the error asking for the day; nothing is
	// stored without the day
	'agreement-from': () => (actor) =>
		actor.attemptsTo(Click.on(on.firstAgreementFrom), Click.on(nextButton), Wait.until(on.formProblem)),
	// #368 (368-B C-2): a day before the Vertragsbeginn: the refusal at the question, nothing stored
	'agreement-from-refused': () => (actor) =>
		actor.attemptsTo(
			Click.on(on.firstAgreementFrom),
			EnterDate.of('2000-01-01').into(on.firstAgreementFromDate),
			Wait.until(on.formProblem)
		),
	// «Weiter» with the questions open: their errors; and the contract not agreeing a category. No answer: it would be
	// stored, and the next viewport would not be asked any more
	'agreed-costs': () => (actor) =>
		actor.attemptsTo(Wait.until(on.shown('not-agreed-costs')), Click.on(nextButton), Wait.until(on.formProblem)),
	'list-scoped': () => Wait.until(on.listScope),
	'pdf-missing': () => Wait.until(on.shown('statement-pdf-missing')),
	// #524: the hint after a change of the Zahlungsfrist of a sent statement, set by the edit page's redirect
	'pdf-changed': () => Wait.until(on.shown('statement-pdf-changed')),
	'send-dialog': () => openDialog(on.sendButton),
	// refused, so the draft stays one and each viewport can send it again
	'send-refused': () => (actor) => actor.attemptsTo(PostFormAction('?/send'), Wait.until(on.shown('send-feedback'))),
	// #338: the confirmation of «Neu berechnen» names what stays and what changes
	'recalculate-dialog': () => openDialog(on.recalculateButton),
	// #658, #1624: the table of the positions where its panel is 56rem wide (from the desktop viewport on), here in a
	// wider window, with the invoices of its first position opened
	'cost-table': () => (actor) =>
		actor.attemptsTo(
			Browser.resizeTo({ width: 1600, height: 900 }),
			Wait.until(on.costTableRow),
			Click.on(on.costTableInvoicesToggle),
			Wait.until(on.costTableInvoice)
		),
	'redeliver-dialog': () => openDialog(on.redeliverButton),
	'new-pdf-sent-dialog': () => openDialog(on.newPdfSentButton),
	'mark-sent-dialog': () => openDialog(on.markSentButton),
	// As from a tab that still shows the draft: deleting the sent statement is refused by the server
	'action-error': () => (actor) => actor.attemptsTo(PostFormAction('?/delete'), Wait.until(on.formProblem)),
	// #1088 (code review 1088-2 C-4): another Abrechnungsperiode posted as from a tab opened before the first statement
	'period-locked-refused': () => (actor) =>
		actor.attemptsTo(
			PostFormAction('', { name: 'Seeblick', address: 'Seeweg 1', postalCode: '8400', city: 'Winterthur', canton: 'ZH', accountingPeriod: 'july-june' }),
			Wait.until(on.formProblem)
		),
	'reminder-dialog': () => openDialog(on.reminderButton),
	'reminder-undelivered': (example) => (actor) => {
		const statements = example.undeliveredStatements!;
		const id = statements[undeliveredLooks++ % statements.length];
		return actor.attemptsTo(
			Navigate.to(instanceOf(example) + `/statements/${id}`),
			PostFormAction('?/remind'),
			Wait.until(on.shown('reminder-feedback'))
		);
	},
	// the seeded reminder, named in the screen's query; marking it again keeps it as it is, so each viewport can
	'marked-sent': (example) => (actor) =>
		actor.attemptsTo(
			PostFormAction('?/markSent', { id: new URL(example.path, 'http://x').searchParams.get('letter')! }),
			Wait.until(on.shown('document-marked-sent'))
		),
	'mark-paid-dialog': () => openDialog(on.markPaidButton),
	// a day after the end of the seeded Abrechnungsperiode 2025, before the Abrechnungsdatum of today (#448)
	'mark-paid-early': () => (actor) =>
		actor.attemptsTo(
			openDialog(on.markPaidButton),
			EnterDate.of('2026-01-15').into(on.paidDateInput),
			Click.on(on.markPaidConfirm),
			Wait.until(on.earlyPaidWarning)
		),
	'reset-payment-dialog': () => openDialog(on.resetPaymentButton),
	'carry-settle-dialog': () => openDialog(on.carrySettleButton), // #506
	'correct-dialog': () => openDialog(on.correctButton),
	// #454: the late invoice of the seed raises Bruno's Saldo of 2025
	'decline-dialog': () => openDialog(on.declineCorrectionButton),
	'period-filter': () => Wait.until(on.shown('invoice-period-filter')),
	'retention-passed': () => Wait.until(on.shown('invoice-retention-hint')), // #1410
	'formula-tested': () => (actor) =>
		actor.attemptsTo(
			Enter.theValue('{area}').into(on.formulaInput),
			Click.on(on.formulaTestButton),
			Wait.until(on.formulaTestOutcome)
		),
	// #737: an error that depends on the values, shown once
	'formula-test-failed': () => (actor) =>
		actor.attemptsTo(
			Enter.theValue('{area} / ({units} - 1)').into(on.formulaInput),
			Click.on(on.formulaTestButton),
			Wait.until(on.formulaTestOutcome)
		),
	// The KI stand-in (backend/scripts/llm-stub.ts) is sure about a renovation, not about guarding the building
	'ki-proposal': () => askKi('Dachsanierung'),
	'ki-unsure': () => askKi('Bewachung'),
	// The KI stand-in fails for a name starting with «KI-Ausfall»
	'ki-unavailable': () => askKi('KI-Ausfall Fensterreinigung'),
	// the stand-in answers names with «langsam» after 25 s: the check is still running
	'ki-checking': () => (actor) =>
		actor.attemptsTo(
			Enter.theValue('Langsame Prüfung').into(nameInput),
			Click.on(proposeButton),
			Wait.until(on.proposalChecking)
		),
	// chosen first: the stand-in finds stairwell cleaning umlagefähig, the own choice stays
	'ki-proposal-kept': () => (actor) =>
		actor.attemptsTo(Check.the(on.notAllowedOption), askKi('Treppenhausreinigung')),
	// #678: the stand-in finds garden care umlagefähig, as chosen; it is not sure about guarding the building
	'ki-proposal-agrees': () => (actor) => actor.attemptsTo(Check.the(on.allowedOption), askKi('Gartenpflege')),
	'ki-unsure-kept': () => (actor) => actor.attemptsTo(Check.the(on.allowedOption), askKi('Bewachung')),
	// #678: renamed after the check, the KI's choice goes and Dwello says so
	'ki-outdated': () => (actor) =>
		actor.attemptsTo(askKi('Dachsanierung'), Enter.theValue('Dachunterhalt').into(nameInput), Wait.until(proposalOutdated)),
	'ki-name-missing': () => (actor) => actor.attemptsTo(Click.on(proposeButton), Wait.until(on.formProblem)),
	// #100: «Brennstoff» is asked only for a heating cost
	fuel: () => (actor) => actor.attemptsTo(Check.the(heatingCheckbox), Wait.until(fuelCheckbox)),
	// #309: the question before the allocability of a category changes
	'allocability-confirm': () => (actor) =>
		actor.attemptsTo(Check.the(on.notAllowedOption), Click.on(on.saveButton), Wait.until(on.dialog)),
	'allocable-confirm': () => (actor) =>
		actor.attemptsTo(Check.the(on.allowedOption), Click.on(on.saveButton), Wait.until(on.dialog)),
	'fuel-refused': () => (actor) =>
		actor.attemptsTo(Uncheck.the(fuelCheckbox), Click.on(on.saveButton), Wait.until(on.formProblem)),
	'profile-sum-invalid': () => (actor) =>
		actor.attemptsTo(Enter.theValue('50').into(on.januaryShare), Wait.until(on.invalidProfileTotal)),
	'mobile-menu-open': (_, viewport) => async (actor) => {
		if (viewport !== 'mobile') return; // the sidebar is always open from 768 px (#740), also on the tablet (820 px)
		await actor.attemptsTo(Click.on(on.mobileMenuButton));
		await actor.attemptsTo(Wait.until(on.mainNavigationDialog(await say(actor, 'Hauptnavigation'))));
	},
	'filters-open': (_, viewport) => async (actor) => {
		if (viewport !== 'mobile') return; // wider, every filter always shows (#1622)
		await actor.attemptsTo(Click.on(on.filterBarToggle), Wait.until(on.filterBarMore));
	},
	'language-menu-open': () => (actor) => actor.attemptsTo(openLanguageChoice, Wait.until(on.languageOptions)),
	'user-menu-open': () => (actor) => actor.attemptsTo(Click.on(userMenuButton), Wait.until(on.userMenuSettings)),
	'logout-refused': () => (actor) => actor.attemptsTo(loseXsrfToken, refusedSignOut),
	'overlap-warning': () => (actor) =>
		actor.attemptsTo(
			Click.on(nextButton), // tenant and apartment come from the address
			Click.on(nextButton),
			Wait.forValue(startDateInput, '01.01.2099'), // the suggestion arrived, it cannot land in the typed date
			EnterDate.of('2020-01-01').into(startDateInput), // the apartment is rented until 2098
			Wait.until(on.overlapWarning)
		),
	// the amounts of the apartment's last contract filled in, with the note that says so (#144)
	'rent-taken-over': () => (actor) =>
		actor.attemptsTo(
			Click.on(nextButton), // tenant and apartment come from the address
			Click.on(nextButton),
			Wait.forValue(startDateInput, '01.04.2099'), // the day after the last contract, suggested
			Click.on(nextButton),
			Wait.until(on.shown('contract-rent-taken-over'))
		),
	// the apartments' rental contracts cannot be loaded (#143); the wizard shows it from the step "Wohnung"
	'contracts-unknown': () => async (actor) => {
		await actor.attemptsTo(FailRequests.to('/api/contracts', {}), Navigate.reload);
		if ((await actor.answer(pageAddress)).includes('/contracts/new')) await actor.attemptsTo(Click.on(nextButton));
		// once more, still failing: the message that says so is checked too (#151, review R2-3)
		await actor.attemptsTo(Wait.until(apartmentContractsUnknown), Click.on(retryContractsButton), Wait.until(errorToast));
	},
	// the same, at the step before saving: tenant and apartment come from the address
	'contracts-unknown-review': () => toReviewWithoutContracts,
	// #1153: Anna's apartment, chosen while its contracts did not load; «Erneut versuchen» clears it and the step says why
	'apartment-cleared': () => (actor) =>
		actor.attemptsTo(
			FailRequests.to('/api/contracts', {}),
			Navigate.reload,
			Click.on(nextButton), // tenant and apartment come from the address
			Wait.until(apartmentContractsUnknown),
			FailRequests.noLonger,
			Click.on(retryContractsButton),
			Wait.until(on.shown('apartment-cleared'))
		),
	// #669 (Helga H-1): the same with Carla's apartment; «Erneut versuchen» in «Prüfen» loads them and finds the overlap
	'overlap-review': () => (actor) =>
		actor.attemptsTo(
			toReviewWithoutContracts,
			FailRequests.noLonger,
			Click.on(retryContractsButton),
			Wait.until(on.overlapWarning)
		),
	// #667 (fach review b667 V-1): «Weiter» with the overlap: the error at «Vertragsbeginn» names Carla's contract
	'overlap-error': () => (actor) =>
		actor.attemptsTo(
			Click.on(nextButton), // tenant and apartment come from the address
			Click.on(nextButton),
			Wait.forValue(startDateInput, '01.01.2099'), // the suggestion arrived, it cannot land in the typed date
			EnterDate.of('2030-01-01').into(startDateInput),
			Wait.until(on.overlapWarning),
			Click.on(nextButton),
			Wait.until(on.formProblem)
		),
	// #667 (Dr. Weber W-03, W-04, W-07): without the apartment's contracts the save refuses the overlap with Carla's
	'overlap-refused': () => async (actor) => {
		// only the load of the apartment's contracts fails, not the save (code review b667 C-1); the form saves elsewhere
		const apartmentId = new URL(await actor.answer(pageAddress)).searchParams.get('apartment');
		await actor.attemptsTo(FailRequests.to('/api/contracts', apartmentId ? { apartmentId } : {}), Navigate.reload);
		if (apartmentId)
			await actor.attemptsTo(
				Click.on(nextButton),
				Wait.until(apartmentContractsUnknown),
				Click.on(nextButton),
				EnterDate.of('2030-01-01').into(startDateInput),
				Click.on(nextButton),
				Enter.theValue('1500').into(baseRentInput),
				Click.on(feeChoice('run')),
				Click.on(nextButton)
			);
		// the form: Vreni's contract ending after Carla's start, a day before today confirmed
		else await actor.attemptsTo(EnterDate.of('2015-06-30').into(endDateInput), Check.the(contractEndPastConfirm));
		// the refusal of the overlap, not any other error: saving checked it, so the hints are gone (W-03)
		await actor.attemptsTo(Click.on(contractSubmitButton), Wait.until(on.formProblem), Wait.forCount(on.contractsUnknownHints, 0));
	},
	'draft-restored': (example) => restoreDraft(example),
	// #668 (Sven N-3): «Abbrechen» after a change asks before the input is lost
	'leave-dialog': () => (actor) =>
		actor.attemptsTo(Enter.theValue('980').into(baseRentInput), openDialog(cancelButton)),
	'draft-discard-dialog': (example) => (actor) => actor.attemptsTo(restoreDraft(example), openDialog(discardDraftButton)),
	// 2026 against 2025: the heating invoice of 2025 has no successor yet
	'category-check': (example) => previewOf('2026', 'category-check')(example),
	'preview-empty': (example) => previewOf('2000', 'preview-empty')(example),
	// January to May 2025: the invoice of 31.01. counts in full, the one of 30.06. comes shortly after the end
	// #1088: a whole period; the Hauswart invoice of 31.01.2026 is dated shortly after its end
	'invoice-hints': (example) => previewOf('2025', 'late-invoices')(example),
	// #1464: the Rechnungen of the first position of the Kostenabstimmung open, in the preview and on «Berichte»
	'preview-invoices-expanded': (example) => (actor) =>
		actor.attemptsTo(previewOf('2025', 'late-invoices')(example), Click.on(firstInvoicesToggle)),
	'invoices-expanded': () => Click.on(firstInvoicesToggle),
	// 2015: an allocable invoice without Kategorie holds the preview (#382)
	'uncategorized-invoices': (example) => previewOf('2015', 'uncategorized-invoices')(example),
	'preview-all-billed': (example) => previewOf('2024', 'preview-all-billed')(example),
	// 2025: Anna's draft misses the Lift invoice recorded after it (#132)
	'preview-outdated': (example) => previewOf('2025', `existing-statements-changed-${example.building}`)(example),
	// a year without invoices, another one on every look: the drafts of the last stay (#356)
	// the seeded heating profile: the preselected one may be deleted by a parallel scenario
	'generation-result': (example) => async (actor) => {
		const year = 2016 + (resultRuns++ % 7);
		await actor.attemptsTo(
			EnterDate.of(`${year}-01-01`).into(on.periodStartInput),
			EnterDate.of(`${year}-12-31`).into(on.periodEndInput),
			Click.on(nextButton),
			tickBuilding(example.building),
			Click.on(nextButton),
			Select.option(example.heatingProfile).from(heatingProfileSelect),
			leaveSettings, // step 3 waits for the question whether the contracts agree the costs (#91)
			Wait.until(on.shown('confirm-missing-invoices')),
			goToGeneration,
			Click.on(generateButton),
			Wait.until(on.shown('generation-result'))
		);
	},
	// 2025 with a second building that has heating costs but never had a Tankbestand
	'tank-question': (example) => previewOf('2025', 'tank-question')(example, example.tankBuilding),
	// 2024 with the second building, where Fritz moved out and still has its address (A-5, #114)
	'old-address-preview': (example) => previewOf('2024', 'preview-old-address')(example, example.tankBuilding),
	// 2024 in Bergsicht: Ida and Kurt moved out, a heating invoice without Leistungszeitraum beside one with (#339)
	'heating-hints': (example) => previewOf('2024', 'heating-without-service-period')(example, example.tankBuilding),
	'split-keys': (example) => previewOf('2024', 'statement-preview-split-keys')(example, example.splitBuilding),
	// 2025 in Tankhof: a Tankrevision in the tank's category counts by its days, not as a delivery (#1469)
	'tank-not-delivery': (example) => previewOf('2025', 'tank-not-delivery')(example, example.tankHintBuilding!),
	// 2025 in Kreuzweg: its custom key cannot be calculated, the preview holds the run (#1221)
	'uncalculable-keys': (example) => previewOf('2025', 'uncalculable-keys')(example, example.splitBuilding),
	// 2014: Emil's contract in the second building is billed outside Dwello up to its end (#453)
	'preview-skipped': (example) =>
		previewOf('2014', `preview-all-skipped-${example.tankBuilding}`)(example, example.tankBuilding),
	'old-address-task': () => async (actor) => actor.attemptsTo(Wait.until(on.text(await say(actor, 'Neue Adresse eintragen')))),
	// #1311: the seeded Ahornweg 8.01 no longer exists: the figure «Aufgehoben» and its explanation
	'discontinued-figure': () => async (actor) =>
		actor.attemptsTo(Wait.until(on.text(await say(actor, 'Die Wohnung gibt es ab dem Tag unter «Aufgehoben ab» nicht mehr; ab diesem Tag kann sie nicht vermietet werden.')))),
	// a draft from an earlier visit whose building and heating profile were deleted since
	'draft-dropped': () => (actor) =>
		actor.attemptsTo(
			Browser.keepInLocalStorage(
				draftOf('statements', { periodStart: '2025-01-01', periodEnd: '2025-12-31', heatingProfileId: 'geloescht', managementFeePercent: 3, buildingIds: ['geloescht'] })
			),
			Navigate.reload,
			Wait.until(on.shown('draft-note'))
		),
	// 2025, not the suggested period, which moves with today: Anna and Bruno have their statements, Carla not
	'buildings-billed': (example) => (actor) =>
		actor.attemptsTo(
			EnterDate.of('2025-01-01').into(on.periodStartInput),
			EnterDate.of('2025-12-31').into(on.periodEndInput),
			Click.on(nextButton),
			Wait.until(on.shown(`generate-building-billed-${example.building}`))
		),
	// #738: neither count of step «Gebäude» loads: the note on what it could not load
	'buildings-counts-failed': () => (actor) =>
		actor.attemptsTo(
			invoicesCannotBeCounted,
			billedCannotBeChecked,
			Click.on(nextButton),
			Wait.until(on.shown('generate-counts-failed'))
		),
	// #1088: Ahornweg bills November – October, so a run of 2020 cannot choose it
	'buildings-other-period': (example) => (actor) =>
		actor.attemptsTo(
			EnterDate.of('2020-01-01').into(on.periodStartInput),
			EnterDate.of('2020-12-31').into(on.periodEndInput),
			Click.on(nextButton),
			Wait.until(on.shown(`generate-building-billed-${example.otherPeriodBuilding}`))
		),
	'period-not-over': () => (actor) =>
		actor.attemptsTo(EnterDate.of('2099-12-31').into(on.periodEndInput), Wait.until(on.periodFutureWarning))
};

// Rental contract wizard, tenant and a free apartment from the address: every step up to "Prüfen"
const contractWizardSteps = (look: Activity): Activity => async (actor) => {
	const nextStep = (shown: Target) => actor.attemptsTo(Click.on(nextButton), Wait.until(shown));
	await actor.attemptsTo(look); // "Mieter"
	await nextStep(apartmentSelect); // "Wohnung", once the apartments are checked
	await actor.attemptsTo(look);
	await nextStep(startDateInput); // "Vertragsdauer", limited: end date and both dates in words
	await clickOnShown(actor, 'Befristet', durationChoice);
	await actor.attemptsTo(EnterDate.of('2030-01-01').into(startDateInput), EnterDate.of('2031-12-31').into(endDateInput), look);
	await nextStep(baseRentInput); // "Miete", with an own rate of the Verwaltungspauschale above the guideline (#89)
	await actor.attemptsTo(
		Enter.theValue('1500').into(baseRentInput),
		Click.on(feeChoice('own')),
		Enter.theValue('4').into(feeRateInput),
		Wait.until(on.shown('contract-fee-rate-hint')),
		look
	);
	await nextStep(on.shown('contract-review-item')); // "Prüfen"
	await actor.attemptsTo(look);
};

// Statement wizard: period, buildings, preview; every step is checked before going on
const statementWizardSteps =
	(look: Activity, example: Example): Activity =>
	async (actor) => {
		const nextStep = (shown: string) => actor.attemptsTo(Click.on(nextButton), Wait.until(on.shown(shown)), look);
		await actor.attemptsTo(look); // "Abrechnungsperiode"
		await nextStep('generate-all-buildings'); // "Gebäude"
		// this example's building: another example's may still be seeding, without a contract to preview
		await actor.attemptsTo(tickBuilding(example.building));
		// "Heizprofil und Verwaltungspauschale"; the seeded contract of Carla has no fee agreed, and the notice that names it
		// loads after the step (#89, code review C-3)
		await actor.attemptsTo(
			Click.on(nextButton),
			Wait.until(on.shown('heating-profile-select')),
			Wait.until(on.shown('management-fee-not-agreed')),
			look
		);
		await actor.attemptsTo(leaveSettings, Wait.until(on.shown('preview-count')), look); // "Vorschau", calculated on the server
		// a building without invoices must be confirmed
		if (await actor.answer(Visibility.of(on.confirmMissingInvoices))) await actor.attemptsTo(Check.the(on.confirmMissingInvoices));
		await nextStep('generate-drafts-note'); // "Erstellen"
	};

// A wizard draft as the app keeps it in the browser, written by the app's own code (code review C-7)
function draftOf(name: string, values: object) {
	const kept: Record<string, string> = {};
	writeDraft({ setItem: (key: string, value: string) => void (kept[key] = value) } as unknown as Storage, name, values, new Date());
	return kept;
}

// 'empty', 'empty-year' and 'first-use' need a database without records: the empty instance of the stack (playwright.config.ts);
// 'demo' the instance with DEMO=on. Both start only for the features playwright.config.ts names in `usesExtraInstances`
const EMPTY_INSTANCE = 'http://localhost:3102';
// The setup (#577) needs no account and no provider: the empty instance has neither and never gets one, so it is
// looked at there in every state, as is 'ki-model-failed' (its KI stand-in fails the download); 'ki-model-loading' on
// the fresh installation, whose KI stand-in is still downloading
export const instanceOf = ({ state, path }: Example) =>
	['empty', 'empty-year', 'first-use', 'ki-model-failed'].includes(state) || path === '/setup'
		? EMPTY_INSTANCE
		: state === 'demo'
			? DEMO_INSTANCE
			: path === '/backup' || path.startsWith('/config/backup') || state.startsWith('update-') || ['backup-stale', 'backup-links', 'update-check-saved', 'ki-model-loading', 'ki-provider', 'ki-provider-submit-empty', 'ki-saved', 'ki-check-result', 'ki-model-offline', 'ki-none', 'upload-ki-none'].includes(state)
				? FRESH_APP
				: '';

// #1453: how the stand-in ends the update a look starts
const UPDATE_OUTCOMES: Record<string, 'failed' | 'restore' | 'hold'> = {
	'update-running': 'hold',
	'update-failed': 'failed',
	'update-restore': 'restore'
};

// The scenarios of the KI settings (#580) change the fresh installation's KI: a look at it waits for their turn
const inTurn =
	(example: Example, look: Activity): Activity =>
	(actor) =>
		instanceOf(example) === FRESH_APP
			? withLock('installation', async () => {
					// also after a failed look, or the scenarios of the fresh installation fail after it (code review 580-2 C-15)
					try {
						// #718: only the fresh installation has a folder for the Sicherung; «Sicherung einrichten» is seen
						// before a code is confirmed, every other screen after (else it leads there)
						if (example.state.startsWith('new-code-password')) freshLocalAccount('add');
						// #1453: a newer version published, asked for with a Sicherung (else every page leads to it)
						if (example.state.startsWith('update-'))
							await actor.attemptsTo(freshBackupSetUp, publishedForTheLook(UPDATE_OUTCOMES[example.state] ?? 'done'));
						// «Neuer Wiederherstellungscode» starts without a new code from an earlier look
						if (example.path === '/backup' || example.path.startsWith('/config/backup')) resetFreshBackup();
						if (example.state === 'backup-stale') resetFreshBackup('stale');
						else if (example.path !== '/backup') await actor.attemptsTo(freshBackupSetUp);
						await actor.attemptsTo(look);
					} finally {
						// the others expect a code they can confirm, not one that cannot encrypt
						if (example.state === 'backup-stale') resetFreshBackup();
						if (example.state.startsWith('new-code-password')) freshLocalAccount('remove');
						if (['ki-model-offline', 'ki-none', 'upload-ki-none'].includes(example.state)) await actor.attemptsTo(localKiAnswersAgain);
						if (example.state.startsWith('update-')) await actor.attemptsTo(freshBackupSetUp, noNewVersionAfterTheLook);
					}
				})
			: actor.attemptsTo(look);

// «Keine KI» saved on the fresh installation, then the page to look at (#620, #626)
const withoutKi =
	(path: string, shown: Parameters<typeof Wait.until>[0]): Activity =>
	(actor) =>
		actor.attemptsTo(
			Navigate.to(`${FRESH_APP}/config/ki`),
			Click.on(kiMode('none')),
			Click.on(kiSaveButton),
			Wait.until(kiSaveAnswer),
			Navigate.to(`${FRESH_APP}${path}`),
			Wait.until(shown)
		);

// the local KI of the fresh installation answers again and downloads its model, as its scenarios expect
const localKiAnswersAgain: Activity = (actor) =>
	actor.attemptsTo(
		Navigate.outsideApp(`${FRESH_KI_STUB}/stub/ollama?state=online`),
		Navigate.to(`${FRESH_APP}/config/ki`),
		Click.on(kiMode('local')),
		Click.on(kiSaveButton),
		Wait.until(kiSaveAnswer)
	);

/** Public screens are looked at without a session */
const leaveSessionFor =
	(example: Example): Activity =>
	async (actor) => {
		if (example.public) await actor.attemptsTo(Cookies.clear);
		// #1527: the look of a user of its own, with his session
		if (example.user?.password) await actor.attemptsTo(Cookies.clear, signedInWithPassword(example.user.email, example.user.password));
	};

/** The language the app and its empty instance show (the cookie the language selection sets) */
const useLanguage = (language: string) =>
	Cookies.add(
		['http://localhost:3100', 'http://localhost:3102'].map((url) => ({ name: 'PARAGLIDE_LOCALE', value: language, url }))
	);

/** Opens the example's screen in its state for one viewport and colour scheme and does `look` there, at every step
 * of a wizard for 'every-wizard-step'; also the screenshot job's dialog and wizard shots (#697) */
export const lookAt =
	(example: Example, viewport: Viewport, scheme: 'light' | 'dark', look: Activity): Activity =>
	async (actor) => {
		await actor.attemptsTo(
			Browser.resizeTo(viewports[viewport]),
			Browser.useColorScheme(scheme),
			Browser.clearLocalStorage, // no draft from the previous viewport
			Navigate.to(instanceOf(example) + example.path)
		);
		if (example.state !== 'every-wizard-step') {
			const reachState = states[example.state]; // a lookup, then a call: lint refuses calls by computed name
			await actor.attemptsTo(reachState(example, viewport)).catch((error: unknown) => {
				throw withSeedHint(example, error);
			});
			return actor.attemptsTo(look);
		}
		const wizard = new URL(example.path, 'http://x').pathname;
		await actor.attemptsTo(
			wizard === '/contracts/new' ? contractWizardSteps(look) : statementWizardSteps(look, example)
		);
	};

/** axe on the example in every viewport and colour scheme */
export const checkAccessibilityOf = (example: Example): Activity =>
	inTurn(example, async (actor) => {
		await actor.attemptsTo(leaveSessionFor(example));
		for (const { viewport, scheme } of variants)
			await actor.attemptsTo(lookAt(example, viewport, scheme, note(accessibilityViolations, `${viewport}, ${scheme}: `)));
	});

/** The example on a phone in French, Italian and English: German left and text that does not fit; scenario records
 * (`userData`) are no UI text */
export const checkLanguagesOf = (example: Example, userData: string[]): Activity =>
	inTurn(example, async (actor) => {
		await actor.attemptsTo(leaveSessionFor(example));
		// 'other-language' chooses French itself
		for (const language of example.state === 'other-language' ? ['fr'] : ['fr', 'it', 'en'])
			await actor.attemptsTo(useLanguage(language), lookAt(example, 'mobile', 'light', note(languageFindings(language, userData))));
	});

// #1173: from now on note what a screen reader hears
export const listenLikeAScreenReader = ListenToAnnouncements;
