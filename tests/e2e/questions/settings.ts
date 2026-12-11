import { question } from '../screenplay/actor';
import { Accessible, Attribute, Checked, Count, FocusedElement, FocusedLabel, Text, Value, Visibility } from '../screenplay/questions';
import { exportAllDataButton, holderIsSenderBox, savedNotice, senderEntry, senderMissing, settingExample, settingField, settingMore, settingsButtons, settingsGroupEntries, updateCheckSaved } from '../targets/settings';

export const settingsSaved = Visibility.of(savedNotice);
export const settingsSavedText = Text.of(savedNotice);
export const storedSetting = (name: string) => Value.of(settingField(name));
export const settingInvalid = (name: string) => Attribute.named('aria-invalid').of(settingField(name));
/** The help a screen reader reads with the field, the same text shown under it */
export const settingHelpAtOnce = (name: string) => Accessible.descriptionOf(settingField(name));
/** The whole help of the field: what it shows at once, then what stands behind «Mehr dazu» (#1627), then its example */
export const settingHelp = (name: string) =>
	question(`the help of Einstellung ${name}`, async (actor) => {
		const atOnce = await settingHelpAtOnce(name).answeredBy(actor);
		const more = await Text.of(settingMore(name)).answeredBy(actor);
		if (atOnce === null || more === null) return atOnce;
		const example = (await Text.of(settingExample(name)).answeredBy(actor)) ?? '';
		return [atOnce.slice(0, atOnce.length - example.length).trim(), more, example].filter(Boolean).join(' ');
	});
/** #496: the help at «Alle Daten exportieren», as a screen reader reads it with the control */
export const exportHelp = Accessible.descriptionOf(exportAllDataButton);
/** #1088: how many fields of a setting the page has */
export const settingCount = (name: string) => Count.of(settingField(name));
/** #1166: whether «Kontoinhaber ist der Absender» is ticked */
export const holderIsSender = Checked.of(holderIsSenderBox);
/** #690 (persona Helga 690 H-4): the setting that has the focus, by its label */
export const focusedSetting = FocusedLabel;
/** persona Weber 690 W-7: the setting that has the focus, by its field */
export const focusedSettingField = FocusedElement;
/** #1175: the field's name as a screen reader announces it, its label with «(optional)» */
export const settingName = (name: string) => Accessible.nameOf(settingField(name));
/** #1456: the entries of a group of the overview, in page order */
export const groupEntries = (group: string) => Text.ofAll(settingsGroupEntries(group));
export const settingsButtonNames = Text.ofAll(settingsButtons);
export const senderEntryText = Text.of(senderEntry);
export const senderMissingText = Text.of(senderMissing);
export const updateCheckSavedText = Text.of(updateCheckSaved);
