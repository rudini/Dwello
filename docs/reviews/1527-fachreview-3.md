# Fach-Review #1527, Runde 3 @ 2e6f7b2

Vorheriger Bericht: `docs/reviews/1527-fachreview-2.md`. Entscheide: #1533 (R-5, R-6, R-7, V-14, V-18, Dr. Weber P-2).

Geschlossen: V-14, V-15, V-16, V-17 (Knopf nur bei aktiven Benutzern, `src/lib/users/UserRow.svelte:110`), V-18, R-5, R-6, R-7.

| ID | Rolle | Schwere | Befund |
|---|---|---|---|
| V-19 | Verwalter | Minor | `settings_administrator_hint` (`messages/*.json:2663`, `src/routes/config/+page.svelte:49`) nennt 5 der 8 Einträge, die ein Verwalter nicht sieht: «Zugangsschlüssel für KI-Programme», «Protokoll» und «Alle Daten exportieren» fehlen (vgl. `users-roles.feature:137`, `roles.ts:25-27`, Glossar «Administrator»). «die Sicherung» heisst auf der Seite «Neuer Wiederherstellungscode»; die Sicherung selbst richtet nicht der Administrator ein. Fix: Text unten, mit den Namen, die der Administrator auf seiner Seite liest; Szenario `users-roles.feature:142` (neu, frei) nachziehen. |
| V-20 | Verwalter | Minor | it: «il backup» in `settings_administrator_hint`; `i18n-begriffe.md:152` legt für die Sicherung «copia di sicurezza» fest. Mit dem Text unten erledigt. |
| V-21 | Verwalter | Minor | In der öffentlichen Demo sind alle Besucher Verwalter (`roles.ts:43`) und lesen «wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat». Diese Person gibt es dort nicht. Fix: den zweiten Satz als eigenen Schlüssel `settings_administrator_ask` führen und in der Demo nicht zeigen (`data.demo`). |
| V-22 | Verwalter | Minor | `invite_sign_in` «Zur Anmeldung» / «Aller à la connexion» / «Vai all’accesso» / «Go to sign-in» ist ein Knopf ohne Verb (CLAUDE.md, Design-Regeln: «verbs on buttons»). Fix: wie die Zielseite `login_title`: «Anmelden» / «Se connecter» / «Accedere» / «Sign in» (Texte unten). |
| R-8 | Rechtstexte | Minor (Rechtstext, braucht Product Owner) | `terms_purpose` (`messages/*.json:251`) sagt in allen vier Sprachen weiter «wofür der Liegenschaftsverwalter verantwortlich ist». Der Abschnitt darunter sagt seit dem Entscheid «der Vermieter» (`terms_responsibility_1/2`, `terms_users_1`). Nach dem Glossar (Z. 33) ist auch eine angestellte Treuhänderin mit der Rolle Verwalter «Liegenschaftsverwalter». Die Zeile schreibt ihr also genau die Verantwortung zu, die der Entscheid P-2 ihr abgenommen hat. Minor, weil der Abschnitt darunter die Verantwortung richtig regelt und die Zeile ihn nur zusammenfasst. Er bleibt ein Widerspruch im selben Abschnitt eines Rechtstexts. Fix: Text unten; braucht einen Nachtrag in #1533, weil der Entscheid nur `terms_responsibility_1/2` nennt. Kein Szenario und kein Test zitiert die Zeile (grep in `tests/e2e/features`, `src/__tests__`). |

## Texte

| key | de | fr | it | en |
|---|---|---|---|---|
| settings_administrator_hint (V-19, V-20) | Weitere Einstellungen öffnet nur ein Administrator: «Absender und Konto», «Benutzer», «KI», «Neuer Wiederherstellungscode», «Zugangsschlüssel für KI-Programme», «Protokoll», «Updates» und «Alle Daten exportieren». | Seul un administrateur ouvre les autres paramètres : « Expéditeur et compte », « Utilisateurs », « IA », « Nouveau code de restauration », « Clés d’accès pour programmes d’IA », « Journal », « Mises à jour » et « Exporter toutes les données ». | Solo un amministratore apre le altre impostazioni: «Mittente e conto», «Utenti», «IA», «Nuovo codice di ripristino», «Chiavi di accesso per programmi di IA», «Registro», «Aggiornamenti» e «Esportare tutti i dati». | Only an administrator opens the other settings: «Sender and account», «Users», «AI», «New recovery code», «Access keys for AI programs», «Log», «Updates» and «Export all data». |
| settings_administrator_ask (V-21, ausser Demo) | Brauchen Sie dort etwas, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat. | Si vous avez besoin de quelque chose à ce sujet, adressez-vous à la personne qui vous a donné l’accès à Dwello. | Se Le serve qualcosa in questo ambito, si rivolga alla persona che Le ha dato l’accesso a Dwello. | If you need something there, contact the person who gave you access to Dwello. |
| invite_sign_in (V-22) | Anmelden | Se connecter | Accedere | Sign in |
| terms_purpose (R-8) | Was Dwello leistet und wofür der Vermieter verantwortlich ist. | Ce que Dwello fournit et ce dont le bailleur est responsable. | Che cosa offre Dwello e di che cosa è responsabile il locatore. | What Dwello does and what the landlord is responsible for. |

(fr: Vor «:» und innerhalb der Guillemets steht ein geschütztes Leerzeichen U+00A0, wie im übrigen `fr.json`.)

## Nicht bestätigt

- Ob die Sicherung auf jeder Installation, auf der «Neuer Wiederherstellungscode» fehlt (`data.backup === 'off'`, `AdministratorSettings.svelte:44`), und «Updates» ohne Prüfung bei GitHub (`data.updateCheck === null`) für einen Verwalter genannt werden dürfen. Der Hinweis nennt dann Einträge, die auch ein Administrator dort nicht sieht. Ich führe das nicht als Befund, weil der Hinweis sonst je nach Installation variieren müsste. Gesucht in `src/routes/config/AdministratorSettings.svelte`.
- Ob der Product Owner R-8 als Teil des Entscheids P-2 liest (dann ohne neuen Entscheid umsetzbar). Gesucht in `docs/reviews/1527-fachreview-2.md` und im Diff; den Wortlaut von #1533 habe ich nicht gelesen.

Geprüft: `users_email_help`, `privacy_users_2`, `users_remove_confirm`, `users_remove`, `backend_user_active` und `backend_user_listed` in allen vier Sprachen wörtlich wie in Runde 2; fr nur um U+00A0 vor «;» und innerhalb der Guillemets ergänzt. `terms_responsibility_1/2` de/fr/it/en wie entschieden. `audit_privacy_demo` und `demo_notice_key` sind aus allen vier `messages/*.json`, aus `src` und aus `demo.feature:56` entfernt. Die Glossarzeilen «Benutzer» und «Export aller Daten» und die i18n-Zeile «Benutzer entfernen» stehen im vorgeschlagenen Wortlaut. Der Kopfkommentar `users-roles.feature:7-9` entspricht V-14. Den Szenarien `users-roles.feature:41-46` und `:137` fehlen keine Fachbegriffe. Mietrecht: nicht berührt.
