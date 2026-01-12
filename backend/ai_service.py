"""
AI Service for CleanFlow
- Cleaning Analysis (Photo → Quote)
- Quality Control (Before/After)
- Sales Assistant (Chat)
"""
import os
import json
import uuid
from datetime import datetime, timezone
from typing import Optional, List
from dotenv import load_dotenv

load_dotenv()

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

EMERGENT_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# Pricing configuration (EUR per sqm per cleaning)
PRICING = {
    "office": {"base": 2.5, "heavy_dirt": 1.0, "light_dirt": 0.0},
    "medical": {"base": 4.0, "heavy_dirt": 1.5, "light_dirt": 0.0},
    "restaurant": {"base": 3.5, "heavy_dirt": 1.2, "light_dirt": 0.0},
    "staircase": {"base": 1.8, "heavy_dirt": 0.8, "light_dirt": 0.0},
    "residential": {"base": 3.0, "heavy_dirt": 1.0, "light_dirt": 0.0},
    "retail": {"base": 2.8, "heavy_dirt": 1.0, "light_dirt": 0.0},
    "industrial": {"base": 2.0, "heavy_dirt": 1.5, "light_dirt": 0.0},
    "other": {"base": 2.5, "heavy_dirt": 1.0, "light_dirt": 0.0}
}

# Time estimates (minutes per sqm)
TIME_ESTIMATES = {
    "light": 0.5,
    "medium": 1.0,
    "heavy": 1.5
}

async def analyze_cleaning_photos(images_base64: List[str], additional_info: str = "") -> dict:
    """
    Analyze photos to generate cleaning quote
    Returns: area_sqm, dirt_level, room_type, recommended_frequency, estimated_time, price
    """
    if not EMERGENT_KEY:
        return {"error": "API Key nicht konfiguriert"}
    
    chat = LlmChat(
        api_key=EMERGENT_KEY,
        session_id=f"cleaning-analysis-{uuid.uuid4()}",
        system_message="""Du bist ein Experte für Gebäudereinigung. Analysiere die Fotos und gib eine präzise Einschätzung.
        
WICHTIG: Antworte NUR mit einem JSON-Objekt, keine zusätzlichen Erklärungen.

JSON Format:
{
    "area_sqm": <geschätzte Fläche in qm als Zahl>,
    "dirt_level": "<light|medium|heavy>",
    "room_type": "<office|medical|restaurant|staircase|residential|retail|industrial|other>",
    "room_description": "<kurze Beschreibung auf Deutsch>",
    "special_requirements": ["<besondere Anforderung 1>", "<besondere Anforderung 2>"],
    "recommended_frequency": "<1x_weekly|2x_weekly|3x_weekly|daily|monthly>",
    "confidence": <0.0-1.0>
}

Schätze die Fläche basierend auf sichtbaren Elementen (Möbel, Türen, Fenster als Referenz).
Standardtür = ca. 2m hoch, Schreibtisch = ca. 1.5m breit."""
    ).with_model("gemini", "gemini-2.0-flash")
    
    # Prepare image contents
    image_contents = [ImageContent(image_base64=img.split(',')[-1] if ',' in img else img) for img in images_base64]
    
    prompt = f"Analysiere diese Bilder eines Reinigungsobjekts."
    if additional_info:
        prompt += f"\n\nZusätzliche Informationen vom Kunden: {additional_info}"
    
    try:
        response = await chat.send_message(UserMessage(
            text=prompt,
            image_contents=image_contents
        ))
        
        # Parse JSON from response
        json_str = response.strip()
        if json_str.startswith("```"):
            json_str = json_str.split("```")[1]
            if json_str.startswith("json"):
                json_str = json_str[4:]
        json_str = json_str.strip()
        
        analysis = json.loads(json_str)
        
        # Calculate price
        room_type = analysis.get("room_type", "other")
        area = analysis.get("area_sqm", 50)
        dirt_level = analysis.get("dirt_level", "medium")
        frequency = analysis.get("recommended_frequency", "1x_weekly")
        
        pricing = PRICING.get(room_type, PRICING["other"])
        base_price = pricing["base"]
        dirt_addon = pricing.get(f"{dirt_level}_dirt", 0)
        
        price_per_cleaning = area * (base_price + dirt_addon)
        
        # Frequency multipliers for monthly price
        freq_multipliers = {
            "daily": 22,
            "3x_weekly": 13,
            "2x_weekly": 9,
            "1x_weekly": 4.3,
            "monthly": 1
        }
        
        monthly_price = price_per_cleaning * freq_multipliers.get(frequency, 4.3)
        
        # Time estimate
        time_per_sqm = TIME_ESTIMATES.get(dirt_level, 1.0)
        estimated_minutes = area * time_per_sqm
        estimated_hours = estimated_minutes / 60
        
        # Workers needed
        workers_needed = 1 if estimated_hours <= 2 else (2 if estimated_hours <= 4 else 3)
        
        analysis["price_per_cleaning"] = round(price_per_cleaning, 2)
        analysis["monthly_price"] = round(monthly_price, 2)
        analysis["estimated_time_minutes"] = round(estimated_minutes)
        analysis["estimated_time_hours"] = round(estimated_hours, 1)
        analysis["workers_needed"] = workers_needed
        analysis["analyzed_at"] = datetime.now(timezone.utc).isoformat()
        
        return analysis
        
    except json.JSONDecodeError as e:
        return {
            "error": "Analyse fehlgeschlagen",
            "raw_response": response if 'response' in dir() else str(e)
        }
    except Exception as e:
        return {"error": str(e)}


async def analyze_quality_control(before_images: List[str], after_images: List[str], checklist_items: List[str] = None) -> dict:
    """
    Compare before/after photos for quality control
    """
    if not EMERGENT_KEY:
        return {"error": "API Key nicht konfiguriert"}
    
    chat = LlmChat(
        api_key=EMERGENT_KEY,
        session_id=f"quality-control-{uuid.uuid4()}",
        system_message="""Du bist ein Qualitätskontrolleur für Gebäudereinigung. 
Vergleiche die Vorher/Nachher-Fotos und bewerte die Reinigungsqualität.

WICHTIG: Antworte NUR mit einem JSON-Objekt.

JSON Format:
{
    "overall_score": <1-10>,
    "cleanliness_improved": <true|false>,
    "issues_found": [
        {"area": "<Bereich>", "issue": "<Problem>", "severity": "<low|medium|high>"}
    ],
    "positive_aspects": ["<Positiver Aspekt 1>", "<Positiver Aspekt 2>"],
    "recommendations": ["<Empfehlung 1>", "<Empfehlung 2>"],
    "approved": <true|false>,
    "summary": "<Zusammenfassung auf Deutsch>"
}"""
    ).with_model("gemini", "gemini-2.0-flash")
    
    # Combine all images
    all_images = []
    for img in before_images:
        all_images.append(ImageContent(image_base64=img.split(',')[-1] if ',' in img else img))
    for img in after_images:
        all_images.append(ImageContent(image_base64=img.split(',')[-1] if ',' in img else img))
    
    prompt = f"""Vergleiche diese Reinigungsfotos:
- Die ersten {len(before_images)} Bilder sind VORHER
- Die nächsten {len(after_images)} Bilder sind NACHHER

Bewerte ob die Reinigung gründlich durchgeführt wurde."""
    
    if checklist_items:
        prompt += f"\n\nZu prüfende Bereiche: {', '.join(checklist_items)}"
    
    try:
        response = await chat.send_message(UserMessage(
            text=prompt,
            image_contents=all_images
        ))
        
        json_str = response.strip()
        if json_str.startswith("```"):
            json_str = json_str.split("```")[1]
            if json_str.startswith("json"):
                json_str = json_str[4:]
        json_str = json_str.strip()
        
        result = json.loads(json_str)
        result["analyzed_at"] = datetime.now(timezone.utc).isoformat()
        
        return result
        
    except Exception as e:
        return {"error": str(e)}


async def chat_with_assistant(message: str, conversation_history: List[dict] = None, context: dict = None) -> str:
    """
    AI Sales Assistant for customer inquiries
    """
    if not EMERGENT_KEY:
        return "Entschuldigung, der Assistent ist momentan nicht verfügbar."
    
    system_message = """Du bist der freundliche KI-Assistent von CleanFlow, einer professionellen Reinigungsfirma.

Deine Aufgaben:
1. Kunden über Reinigungsleistungen informieren
2. Preise und Pakete erklären
3. Termine vorschlagen
4. Anfragen qualifizieren

Leistungen & Preise (ungefähr):
- Büroreinigung: ab 2,50€/qm
- Praxisreinigung: ab 4,00€/qm (mit Desinfektion)
- Treppenhausreinigung: ab 1,80€/qm
- Gastronomie: ab 3,50€/qm
- Wohnungen: ab 3,00€/qm

Frequenzen: täglich, 2-3x wöchentlich, wöchentlich, monatlich

Bei konkreten Anfragen:
- Frage nach Fläche (qm)
- Frage nach Objekttyp
- Frage nach gewünschter Frequenz
- Berechne einen ungefähren Preis

Für ein genaues Angebot empfiehl immer die Foto-Analyse Funktion.

Antworte immer auf Deutsch, freundlich und professionell. Halte Antworten kurz und präzise."""

    chat = LlmChat(
        api_key=EMERGENT_KEY,
        session_id=f"assistant-{uuid.uuid4()}",
        system_message=system_message
    ).with_model("gemini", "gemini-2.0-flash")
    
    try:
        # Add context if available
        prompt = message
        if context:
            prompt = f"Kontext: {json.dumps(context, ensure_ascii=False)}\n\nKundenanfrage: {message}"
        
        response = await chat.send_message(UserMessage(text=prompt))
        return response
        
    except Exception as e:
        return f"Entschuldigung, es ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder kontaktieren Sie uns direkt."


# Marketplace matching algorithm
async def find_matching_companies(request: dict, companies: List[dict]) -> List[dict]:
    """
    Find and rank cleaning companies based on customer request
    """
    matches = []
    
    for company in companies:
        score = 0
        
        # Location matching (simplified - would use real geo calculation)
        if company.get("service_areas"):
            if request.get("location") in company["service_areas"]:
                score += 30
        
        # Service type matching
        requested_services = request.get("services", [])
        company_services = company.get("services", [])
        matching_services = set(requested_services) & set(company_services)
        score += len(matching_services) * 10
        
        # Rating bonus
        rating = company.get("rating", 0)
        score += rating * 5
        
        # Availability bonus
        if company.get("available_today"):
            score += 15
        
        if score > 0:
            matches.append({
                **company,
                "match_score": score
            })
    
    # Sort by score
    matches.sort(key=lambda x: x["match_score"], reverse=True)
    
    return matches[:10]  # Return top 10
