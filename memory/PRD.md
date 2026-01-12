# CleanFlow - Reinigungsmanagement App PRD

## Original Problem Statement
Reinigungsfirma Management App mit 4 Hauptbereichen:
1. **Dashboard (Inhaber/Büro)** - Heutige Aufträge, Mitarbeiter im Einsatz, Offene Rechnungen, Schnelle Übersicht
2. **Mitarbeiter-Ansicht** - Tagesaufgaben, Uhrzeit & Objekt, Button: Arbeitszeit starten, Status: erledigt/offen
3. **Checkliste (vor Ort beim Kunden)** - Räume abhaken (WC, Büro, Küche usw.), Foto hochladen, Kommentar schreiben, Auftrag abschließen
4. **Admin/Planung** - Aufträge erstellen, Mitarbeiter zuweisen, Kunden & Objekte verwalten, Wiederkehrende Reinigungen planen

## User Choices
- Sprache: Nur Deutsch
- Authentifizierung: JWT-basiert
- Benutzerrollen: Admin, Büro, Reinigungskraft
- Foto-Upload: Lokal in Datenbank (Base64)
- Benachrichtigungen: Email, SMS, In-App (Email/SMS MOCKED)

## User Personas
1. **Administrator** - Voller Zugriff auf alle Funktionen, Mitarbeiterverwaltung
2. **Büro-Mitarbeiter** - Kundenverwaltung, Auftragsverwaltung, Planung, Rechnungen
3. **Reinigungskraft** - Eigene Aufgaben sehen, Arbeitszeit starten/stoppen, Checklisten bearbeiten

## Core Requirements (Static)
- [x] Rollenbasierte Authentifizierung
- [x] Dashboard mit Statistiken
- [x] Kundenverwaltung (CRUD)
- [x] Objektverwaltung mit Räumen
- [x] Auftragsverwaltung mit Zuweisung
- [x] Arbeitszeiterfassung (Start/Stop)
- [x] Checklisten mit Foto-Upload
- [x] Rechnungsverwaltung
- [x] Planungsansicht mit Kalender
- [x] In-App Benachrichtigungen

## Architecture
- **Backend**: FastAPI (Python) + MongoDB
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **Authentication**: JWT Tokens
- **Database**: MongoDB (Motor async driver)

## What's Been Implemented (December 2025)

### Backend APIs
- `/api/auth/register` - Benutzerregistrierung
- `/api/auth/login` - Benutzeranmeldung
- `/api/auth/me` - Aktuelle Benutzerdaten
- `/api/users` - Benutzerverwaltung
- `/api/customers` - Kundenverwaltung (CRUD)
- `/api/properties` - Objektverwaltung (CRUD)
- `/api/orders` - Auftragsverwaltung (CRUD)
- `/api/checklists` - Checklisten mit Foto-Upload
- `/api/time-entries` - Arbeitszeiterfassung
- `/api/invoices` - Rechnungsverwaltung
- `/api/notifications` - Benachrichtigungen
- `/api/dashboard/stats` - Dashboard Statistiken

### Frontend Pages
- Login/Registrierung (mit Rollenauswahl)
- Admin Dashboard (Statistiken, heutige Aufträge, offene Rechnungen)
- Mitarbeiter Dashboard (Tagesaufgaben, Arbeitszeit)
- Checkliste (Räume abhaken, Fotos, Kommentare)
- Aufträge (Liste, Neu erstellen)
- Kunden (Liste, Neu erstellen)
- Objekte (Liste, Neu erstellen, Räume definieren)
- Rechnungen (Liste, Neu erstellen, Als bezahlt markieren)
- Planung (Wochenübersicht, Kalender, Mitarbeiterzuweisung)
- Mitarbeiterverwaltung (Aktivieren/Deaktivieren)
- Benachrichtigungen
- Profil

### Testing Results
- Backend: 100% (39/39 Tests bestanden)
- Frontend: 95% (UI funktioniert vollständig)

## Prioritized Backlog

### P0 (Critical) - Completed ✅
- Benutzerauthentifizierung
- Dashboard
- Auftragsverwaltung
- Checklisten
- Arbeitszeiterfassung

### P1 (High Priority) - Pending
- [ ] Email-Benachrichtigungen aktivieren (SendGrid API Key benötigt)
- [ ] SMS-Benachrichtigungen aktivieren (Twilio API Keys benötigt)
- [ ] Wiederkehrende Aufträge automatisch erstellen (Cron Job)
- [ ] PDF-Export für Rechnungen

### P2 (Medium Priority) - Pending
- [ ] Bearbeiten von Kunden/Objekten/Aufträgen
- [ ] Löschen mit Bestätigung
- [ ] Statistiken pro Zeitraum filtern
- [ ] Mitarbeiter-Leistungsübersicht

### P3 (Low Priority) - Pending
- [ ] Dark Mode
- [ ] Mehrsprachigkeit (DE/EN)
- [ ] Push-Benachrichtigungen
- [ ] Offline-Modus für Reinigungskräfte

## Next Tasks
1. SendGrid API Key für Email-Benachrichtigungen integrieren
2. Twilio API Keys für SMS-Benachrichtigungen integrieren
3. PDF-Export für Rechnungen implementieren
4. Wiederkehrende Aufträge Cron Job einrichten
