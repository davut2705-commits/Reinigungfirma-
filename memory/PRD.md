# CleanFlow - Reinigungsmanagement App PRD

## Original Problem Statement
Reinigungsfirma Management App mit 4 Hauptbereichen + KI-Features:

### Basis-Features:
1. **Dashboard (Inhaber/Büro)** - Heutige Aufträge, Mitarbeiter im Einsatz, Offene Rechnungen
2. **Mitarbeiter-Ansicht** - Tagesaufgaben, Arbeitszeit starten/stoppen
3. **Checkliste (vor Ort beim Kunden)** - Räume abhaken, Foto hochladen, Kommentar
4. **Admin/Planung** - Aufträge erstellen, Mitarbeiter zuweisen, Kunden & Objekte verwalten

### KI-Features (NEU):
1. **KI-Reinigungsanalyse** - Fotos hochladen → KI erkennt Fläche, Verschmutzung, Objekttyp → Automatisches Angebot
2. **KI-Qualitätskontrolle** - Vorher/Nachher-Fotos vergleichen → Qualitätsbewertung
3. **KI-Verkaufsassistent** - 24/7 Chatbot für Kundenanfragen auf Website & in App
4. **Marktplatz** - Reinigungsfirmen können sich registrieren, Kunden können anfragen

## User Choices
- Sprache: Nur Deutsch
- Authentifizierung: JWT-basiert
- Benutzerrollen: Admin, Büro, Reinigungskraft
- Foto-Upload: Lokal in Datenbank (Base64)
- KI-Modell: Gemini 3 Flash (via Emergent LLM Key)
- Benachrichtigungen: Email, SMS (MOCKED), In-App

## Architecture
- **Backend**: FastAPI (Python) + MongoDB + emergentintegrations
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **KI**: Gemini 3 Flash via Emergent LLM Key
- **Authentication**: JWT Tokens

## What's Been Implemented (January 2025)

### Basis-Features ✅
- Benutzerauthentifizierung (Admin, Büro, Reinigungskraft)
- Dashboard mit Statistiken
- Kundenverwaltung (CRUD)
- Objektverwaltung mit Räumen
- Auftragsverwaltung mit Zuweisung
- Arbeitszeiterfassung (Start/Stop)
- Checklisten mit Foto-Upload
- Rechnungsverwaltung
- Planungsansicht mit Kalender
- In-App Benachrichtigungen

### KI-Features ✅
- **KI-Reinigungsanalyse** `/api/ai/analyze-cleaning`
  - Analysiert Fotos von Räumen
  - Erkennt: Fläche (qm), Verschmutzungsgrad, Objekttyp
  - Berechnet: Preis pro Reinigung, Monatspreis, geschätzte Zeit, benötigte Mitarbeiter
  
- **KI-Qualitätskontrolle** `/api/ai/quality-control`
  - Vergleicht Vorher/Nachher-Fotos
  - Gibt Bewertung (1-10)
  - Identifiziert Probleme und positive Aspekte
  - Empfehlungen für Verbesserungen
  
- **KI-Verkaufsassistent** `/api/ai/chat`
  - 24/7 Chat für Kundenanfragen
  - Beantwortet Fragen zu Preisen und Leistungen
  - Erstellt grobe Angebote
  - Empfiehlt Foto-Analyse für genaue Preise

- **Marktplatz**
  - Firmenregistrierung `/api/marketplace/register-company`
  - Firmenliste `/api/marketplace/companies`
  - Service-Anfragen `/api/marketplace/request-service`
  - Bewertungssystem `/api/marketplace/companies/{id}/review`

### Testing Results
- Backend: 100% (51/51 Tests bestanden)
- KI-Chat: ✅ Funktioniert
- KI-Analyse: ✅ Funktioniert
- KI-Qualitätskontrolle: ✅ Funktioniert

## Prioritized Backlog

### P0 (Critical) - Completed ✅
- Benutzerauthentifizierung
- Dashboard
- Auftragsverwaltung
- Checklisten
- Arbeitszeiterfassung
- KI-Reinigungsanalyse
- KI-Qualitätskontrolle
- KI-Chat

### P1 (High Priority) - Pending
- [ ] Standortbasierte Firmensuche (Geo-Koordinaten)
- [ ] PDF-Export für Angebote und Rechnungen
- [ ] Email-Benachrichtigungen aktivieren (SendGrid Key)
- [ ] SMS-Benachrichtigungen aktivieren (Twilio Keys)

### P2 (Medium Priority) - Pending
- [ ] Marktplatz Admin-Bereich (Firmen verifizieren)
- [ ] Marktplatz Provisionen/Abo-System
- [ ] Uber-Modell: Automatische Auftragszuweisung

### P3 (Low Priority) - Pending
- [ ] Dark Mode
- [ ] Push-Benachrichtigungen
- [ ] Offline-Modus für Reinigungskräfte
- [ ] Multi-Sprache (DE/EN)

## Next Tasks
1. Marktplatz Firmen verifizieren (Admin-Funktion)
2. PDF-Export für KI-Angebote
3. Standortbasierte Suche implementieren
