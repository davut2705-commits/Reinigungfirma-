from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'cleanflow-secret-key-change-in-production')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app
app = FastAPI(title="CleanFlow API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# ============== MODELS ==============

class UserRole:
    ADMIN = "admin"
    OFFICE = "office"
    CLEANER = "cleaner"

# Auth Models
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: Optional[str] = None
    role: str = UserRole.CLEANER

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    phone: Optional[str] = None
    role: str
    created_at: str
    is_active: bool = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# Customer Models
class CustomerCreate(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    notes: Optional[str] = None

class CustomerResponse(BaseModel):
    id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    notes: Optional[str] = None
    created_at: str

# Property Models
class PropertyCreate(BaseModel):
    customer_id: str
    name: str
    address: str
    rooms: List[str] = []  # List of room names
    notes: Optional[str] = None

class PropertyResponse(BaseModel):
    id: str
    customer_id: str
    customer_name: Optional[str] = None
    name: str
    address: str
    rooms: List[str] = []
    notes: Optional[str] = None
    created_at: str

# Order Models
class OrderCreate(BaseModel):
    property_id: str
    assigned_to: Optional[str] = None  # User ID
    scheduled_date: str  # ISO date string
    scheduled_time: Optional[str] = None
    notes: Optional[str] = None
    recurring: bool = False
    recurring_interval: Optional[str] = None  # daily, weekly, monthly

class OrderUpdate(BaseModel):
    assigned_to: Optional[str] = None
    scheduled_date: Optional[str] = None
    scheduled_time: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None

class OrderResponse(BaseModel):
    id: str
    property_id: str
    property_name: Optional[str] = None
    property_address: Optional[str] = None
    customer_name: Optional[str] = None
    assigned_to: Optional[str] = None
    assigned_to_name: Optional[str] = None
    scheduled_date: str
    scheduled_time: Optional[str] = None
    status: str  # open, in_progress, completed
    notes: Optional[str] = None
    recurring: bool = False
    recurring_interval: Optional[str] = None
    created_at: str

# Checklist Models
class RoomCheckItem(BaseModel):
    room_name: str
    is_checked: bool = False
    checked_at: Optional[str] = None
    photo: Optional[str] = None  # Base64 encoded
    comment: Optional[str] = None

class ChecklistCreate(BaseModel):
    order_id: str
    rooms: List[RoomCheckItem] = []

class ChecklistUpdate(BaseModel):
    rooms: Optional[List[RoomCheckItem]] = None
    status: Optional[str] = None
    completion_notes: Optional[str] = None

class ChecklistResponse(BaseModel):
    id: str
    order_id: str
    rooms: List[RoomCheckItem] = []
    status: str  # pending, in_progress, completed
    started_at: Optional[str] = None
    completed_at: Optional[str] = None
    completion_notes: Optional[str] = None
    created_at: str

# Time Entry Models
class TimeEntryCreate(BaseModel):
    order_id: str

class TimeEntryResponse(BaseModel):
    id: str
    user_id: str
    user_name: Optional[str] = None
    order_id: str
    start_time: str
    end_time: Optional[str] = None
    duration_minutes: Optional[int] = None

# Invoice Models
class InvoiceLineItem(BaseModel):
    description: str
    quantity: float = 1
    unit: str = "Stk"  # Stk, Std, qm, etc.
    unit_price: float
    total: Optional[float] = None

class InvoiceCreate(BaseModel):
    customer_id: str
    order_ids: List[str] = []
    line_items: Optional[List[InvoiceLineItem]] = None
    amount: Optional[float] = None  # Will be calculated if line_items provided
    due_date: str
    service_date: Optional[str] = None  # Leistungsdatum
    service_period_start: Optional[str] = None  # Leistungszeitraum von
    service_period_end: Optional[str] = None  # Leistungszeitraum bis
    notes: Optional[str] = None
    payment_terms: Optional[str] = None  # Zahlungsbedingungen

class InvoiceResponse(BaseModel):
    id: str
    invoice_number: str
    customer_id: str
    customer_name: Optional[str] = None
    customer_address: Optional[str] = None
    customer_email: Optional[str] = None
    order_ids: List[str] = []
    line_items: List[dict] = []
    subtotal: float
    tax_rate: float = 19.0
    tax_amount: float
    amount: float  # Brutto
    status: str  # pending, paid, overdue
    due_date: str
    service_date: Optional[str] = None
    service_period_start: Optional[str] = None
    service_period_end: Optional[str] = None
    paid_at: Optional[str] = None
    notes: Optional[str] = None
    payment_terms: Optional[str] = None
    invoice_document: Optional[str] = None
    created_at: str

# Notification Models
class NotificationResponse(BaseModel):
    id: str
    user_id: str
    title: str
    message: str
    type: str  # info, warning, success
    is_read: bool = False
    created_at: str

# Dashboard Stats
class DashboardStats(BaseModel):
    todays_orders: int
    employees_active: int
    open_invoices: int
    completed_today: int

# ============== HELPER FUNCTIONS ==============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Benutzer nicht gefunden")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token abgelaufen")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Ungültiger Token")

def require_role(allowed_roles: List[str]):
    async def role_checker(user: dict = Depends(get_current_user)):
        if user["role"] not in allowed_roles:
            raise HTTPException(status_code=403, detail="Keine Berechtigung")
        return user
    return role_checker

# ============== AUTH ROUTES ==============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email bereits registriert")
    
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": data.email,
        "password": hash_password(data.password),
        "name": data.name,
        "phone": data.phone,
        "role": data.role,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id, data.email, data.role)
    user_response = UserResponse(
        id=user_id,
        email=data.email,
        name=data.name,
        phone=data.phone,
        role=data.role,
        created_at=user_doc["created_at"]
    )
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Ungültige Anmeldedaten")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="Konto deaktiviert")
    
    token = create_token(user["id"], user["email"], user["role"])
    user_response = UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        phone=user.get("phone"),
        role=user["role"],
        created_at=user["created_at"],
        is_active=user.get("is_active", True)
    )
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        phone=user.get("phone"),
        role=user["role"],
        created_at=user["created_at"],
        is_active=user.get("is_active", True)
    )

# ============== USER ROUTES ==============

@api_router.get("/users", response_model=List[UserResponse])
async def get_users(user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    return [UserResponse(**u) for u in users]

@api_router.get("/users/cleaners", response_model=List[UserResponse])
async def get_cleaners(user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    users = await db.users.find({"role": UserRole.CLEANER}, {"_id": 0, "password": 0}).to_list(1000)
    return [UserResponse(**u) for u in users]

@api_router.put("/users/{user_id}", response_model=UserResponse)
async def update_user(user_id: str, data: dict, current_user: dict = Depends(require_role([UserRole.ADMIN]))):
    # Remove sensitive fields
    data.pop("password", None)
    data.pop("id", None)
    
    result = await db.users.update_one({"id": user_id}, {"$set": data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Benutzer nicht gefunden")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    return UserResponse(**user)

# ============== CUSTOMER ROUTES ==============

@api_router.post("/customers", response_model=CustomerResponse)
async def create_customer(data: CustomerCreate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    customer_id = str(uuid.uuid4())
    customer_doc = {
        "id": customer_id,
        **data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.customers.insert_one(customer_doc)
    return CustomerResponse(**customer_doc)

@api_router.get("/customers", response_model=List[CustomerResponse])
async def get_customers(user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    customers = await db.customers.find({}, {"_id": 0}).to_list(1000)
    return [CustomerResponse(**c) for c in customers]

@api_router.get("/customers/{customer_id}", response_model=CustomerResponse)
async def get_customer(customer_id: str, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    customer = await db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Kunde nicht gefunden")
    return CustomerResponse(**customer)

@api_router.put("/customers/{customer_id}", response_model=CustomerResponse)
async def update_customer(customer_id: str, data: CustomerCreate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    result = await db.customers.update_one({"id": customer_id}, {"$set": data.model_dump()})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Kunde nicht gefunden")
    customer = await db.customers.find_one({"id": customer_id}, {"_id": 0})
    return CustomerResponse(**customer)

@api_router.delete("/customers/{customer_id}")
async def delete_customer(customer_id: str, user: dict = Depends(require_role([UserRole.ADMIN]))):
    result = await db.customers.delete_one({"id": customer_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Kunde nicht gefunden")
    return {"message": "Kunde gelöscht"}

# ============== PROPERTY ROUTES ==============

@api_router.post("/properties", response_model=PropertyResponse)
async def create_property(data: PropertyCreate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    # Verify customer exists
    customer = await db.customers.find_one({"id": data.customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Kunde nicht gefunden")
    
    property_id = str(uuid.uuid4())
    property_doc = {
        "id": property_id,
        **data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.properties.insert_one(property_doc)
    
    return PropertyResponse(**property_doc, customer_name=customer["name"])

@api_router.get("/properties", response_model=List[PropertyResponse])
async def get_properties(user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    properties = await db.properties.find({}, {"_id": 0}).to_list(1000)
    
    # Enrich with customer names
    result = []
    for prop in properties:
        customer = await db.customers.find_one({"id": prop["customer_id"]}, {"_id": 0})
        prop["customer_name"] = customer["name"] if customer else None
        result.append(PropertyResponse(**prop))
    
    return result

@api_router.get("/properties/{property_id}", response_model=PropertyResponse)
async def get_property(property_id: str, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    prop = await db.properties.find_one({"id": property_id}, {"_id": 0})
    if not prop:
        raise HTTPException(status_code=404, detail="Objekt nicht gefunden")
    
    customer = await db.customers.find_one({"id": prop["customer_id"]}, {"_id": 0})
    prop["customer_name"] = customer["name"] if customer else None
    
    return PropertyResponse(**prop)

@api_router.put("/properties/{property_id}", response_model=PropertyResponse)
async def update_property(property_id: str, data: PropertyCreate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    result = await db.properties.update_one({"id": property_id}, {"$set": data.model_dump()})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Objekt nicht gefunden")
    
    prop = await db.properties.find_one({"id": property_id}, {"_id": 0})
    customer = await db.customers.find_one({"id": prop["customer_id"]}, {"_id": 0})
    prop["customer_name"] = customer["name"] if customer else None
    
    return PropertyResponse(**prop)

@api_router.delete("/properties/{property_id}")
async def delete_property(property_id: str, user: dict = Depends(require_role([UserRole.ADMIN]))):
    result = await db.properties.delete_one({"id": property_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Objekt nicht gefunden")
    return {"message": "Objekt gelöscht"}

# ============== ORDER ROUTES ==============

@api_router.post("/orders", response_model=OrderResponse)
async def create_order(data: OrderCreate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    # Verify property exists
    prop = await db.properties.find_one({"id": data.property_id}, {"_id": 0})
    if not prop:
        raise HTTPException(status_code=404, detail="Objekt nicht gefunden")
    
    customer = await db.customers.find_one({"id": prop["customer_id"]}, {"_id": 0})
    
    order_id = str(uuid.uuid4())
    order_doc = {
        "id": order_id,
        **data.model_dump(),
        "status": "open",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.orders.insert_one(order_doc)
    
    # Create checklist for this order
    checklist_doc = {
        "id": str(uuid.uuid4()),
        "order_id": order_id,
        "rooms": [{"room_name": room, "is_checked": False} for room in prop.get("rooms", [])],
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.checklists.insert_one(checklist_doc)
    
    # Get assigned user name
    assigned_name = None
    if data.assigned_to:
        assigned_user = await db.users.find_one({"id": data.assigned_to}, {"_id": 0})
        assigned_name = assigned_user["name"] if assigned_user else None
        
        # Create notification for assigned user
        notification_doc = {
            "id": str(uuid.uuid4()),
            "user_id": data.assigned_to,
            "title": "Neuer Auftrag",
            "message": f"Dir wurde ein neuer Auftrag zugewiesen: {prop['name']}",
            "type": "info",
            "is_read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.notifications.insert_one(notification_doc)
    
    return OrderResponse(
        **order_doc,
        property_name=prop["name"],
        property_address=prop["address"],
        customer_name=customer["name"] if customer else None,
        assigned_to_name=assigned_name
    )

@api_router.get("/orders", response_model=List[OrderResponse])
async def get_orders(
    date: Optional[str] = None,
    status: Optional[str] = None,
    assigned_to: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {}
    
    # Cleaners can only see their own orders
    if user["role"] == UserRole.CLEANER:
        query["assigned_to"] = user["id"]
    elif assigned_to:
        query["assigned_to"] = assigned_to
    
    if date:
        query["scheduled_date"] = date
    if status:
        query["status"] = status
    
    orders = await db.orders.find(query, {"_id": 0}).to_list(1000)
    
    result = []
    for order in orders:
        prop = await db.properties.find_one({"id": order["property_id"]}, {"_id": 0})
        customer = await db.customers.find_one({"id": prop["customer_id"]}, {"_id": 0}) if prop else None
        assigned_user = await db.users.find_one({"id": order.get("assigned_to")}, {"_id": 0}) if order.get("assigned_to") else None
        
        result.append(OrderResponse(
            **order,
            property_name=prop["name"] if prop else None,
            property_address=prop["address"] if prop else None,
            customer_name=customer["name"] if customer else None,
            assigned_to_name=assigned_user["name"] if assigned_user else None
        ))
    
    return result

@api_router.get("/orders/today", response_model=List[OrderResponse])
async def get_todays_orders(user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    query = {"scheduled_date": today}
    if user["role"] == UserRole.CLEANER:
        query["assigned_to"] = user["id"]
    
    orders = await db.orders.find(query, {"_id": 0}).to_list(1000)
    
    result = []
    for order in orders:
        prop = await db.properties.find_one({"id": order["property_id"]}, {"_id": 0})
        customer = await db.customers.find_one({"id": prop["customer_id"]}, {"_id": 0}) if prop else None
        assigned_user = await db.users.find_one({"id": order.get("assigned_to")}, {"_id": 0}) if order.get("assigned_to") else None
        
        result.append(OrderResponse(
            **order,
            property_name=prop["name"] if prop else None,
            property_address=prop["address"] if prop else None,
            customer_name=customer["name"] if customer else None,
            assigned_to_name=assigned_user["name"] if assigned_user else None
        ))
    
    return result

@api_router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Auftrag nicht gefunden")
    
    # Cleaners can only see their own orders
    if user["role"] == UserRole.CLEANER and order.get("assigned_to") != user["id"]:
        raise HTTPException(status_code=403, detail="Keine Berechtigung")
    
    prop = await db.properties.find_one({"id": order["property_id"]}, {"_id": 0})
    customer = await db.customers.find_one({"id": prop["customer_id"]}, {"_id": 0}) if prop else None
    assigned_user = await db.users.find_one({"id": order.get("assigned_to")}, {"_id": 0}) if order.get("assigned_to") else None
    
    return OrderResponse(
        **order,
        property_name=prop["name"] if prop else None,
        property_address=prop["address"] if prop else None,
        customer_name=customer["name"] if customer else None,
        assigned_to_name=assigned_user["name"] if assigned_user else None
    )

@api_router.put("/orders/{order_id}", response_model=OrderResponse)
async def update_order(order_id: str, data: OrderUpdate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    
    result = await db.orders.update_one({"id": order_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Auftrag nicht gefunden")
    
    return await get_order(order_id, user)

@api_router.delete("/orders/{order_id}")
async def delete_order(order_id: str, user: dict = Depends(require_role([UserRole.ADMIN]))):
    result = await db.orders.delete_one({"id": order_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Auftrag nicht gefunden")
    
    # Also delete associated checklist
    await db.checklists.delete_one({"order_id": order_id})
    
    return {"message": "Auftrag gelöscht"}

# ============== CHECKLIST ROUTES ==============

@api_router.get("/checklists/order/{order_id}", response_model=ChecklistResponse)
async def get_checklist_by_order(order_id: str, user: dict = Depends(get_current_user)):
    checklist = await db.checklists.find_one({"order_id": order_id}, {"_id": 0})
    if not checklist:
        raise HTTPException(status_code=404, detail="Checkliste nicht gefunden")
    return ChecklistResponse(**checklist)

@api_router.put("/checklists/{checklist_id}", response_model=ChecklistResponse)
async def update_checklist(checklist_id: str, data: ChecklistUpdate, user: dict = Depends(get_current_user)):
    update_data = {}
    
    if data.rooms is not None:
        update_data["rooms"] = [r.model_dump() for r in data.rooms]
    if data.status is not None:
        update_data["status"] = data.status
        if data.status == "in_progress" and not await db.checklists.find_one({"id": checklist_id, "started_at": {"$exists": True}}):
            update_data["started_at"] = datetime.now(timezone.utc).isoformat()
        if data.status == "completed":
            update_data["completed_at"] = datetime.now(timezone.utc).isoformat()
    if data.completion_notes is not None:
        update_data["completion_notes"] = data.completion_notes
    
    result = await db.checklists.update_one({"id": checklist_id}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Checkliste nicht gefunden")
    
    # If completed, update order status
    if data.status == "completed":
        checklist = await db.checklists.find_one({"id": checklist_id}, {"_id": 0})
        await db.orders.update_one({"id": checklist["order_id"]}, {"$set": {"status": "completed"}})
    
    checklist = await db.checklists.find_one({"id": checklist_id}, {"_id": 0})
    return ChecklistResponse(**checklist)

@api_router.post("/checklists/{checklist_id}/room/{room_index}/photo")
async def upload_room_photo(checklist_id: str, room_index: int, photo_data: dict, user: dict = Depends(get_current_user)):
    """Upload a photo for a specific room in the checklist"""
    checklist = await db.checklists.find_one({"id": checklist_id}, {"_id": 0})
    if not checklist:
        raise HTTPException(status_code=404, detail="Checkliste nicht gefunden")
    
    if room_index >= len(checklist["rooms"]):
        raise HTTPException(status_code=400, detail="Ungültiger Raumindex")
    
    # Update the room with photo
    checklist["rooms"][room_index]["photo"] = photo_data.get("photo")
    
    await db.checklists.update_one(
        {"id": checklist_id},
        {"$set": {"rooms": checklist["rooms"]}}
    )
    
    return {"message": "Foto hochgeladen"}

# ============== TIME ENTRY ROUTES ==============

@api_router.post("/time-entries/start", response_model=TimeEntryResponse)
async def start_time_entry(data: TimeEntryCreate, user: dict = Depends(get_current_user)):
    # Check if there's an active time entry
    active = await db.time_entries.find_one({"user_id": user["id"], "end_time": None}, {"_id": 0})
    if active:
        raise HTTPException(status_code=400, detail="Es läuft bereits eine Zeiterfassung")
    
    entry_id = str(uuid.uuid4())
    entry_doc = {
        "id": entry_id,
        "user_id": user["id"],
        "order_id": data.order_id,
        "start_time": datetime.now(timezone.utc).isoformat(),
        "end_time": None,
        "duration_minutes": None
    }
    await db.time_entries.insert_one(entry_doc)
    
    # Update order status to in_progress
    await db.orders.update_one({"id": data.order_id}, {"$set": {"status": "in_progress"}})
    
    # Update checklist status
    await db.checklists.update_one(
        {"order_id": data.order_id},
        {"$set": {"status": "in_progress", "started_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return TimeEntryResponse(**entry_doc, user_name=user["name"])

@api_router.post("/time-entries/stop", response_model=TimeEntryResponse)
async def stop_time_entry(user: dict = Depends(get_current_user)):
    active = await db.time_entries.find_one({"user_id": user["id"], "end_time": None}, {"_id": 0})
    if not active:
        raise HTTPException(status_code=400, detail="Keine aktive Zeiterfassung")
    
    end_time = datetime.now(timezone.utc)
    start_time = datetime.fromisoformat(active["start_time"].replace('Z', '+00:00'))
    duration = int((end_time - start_time).total_seconds() / 60)
    
    await db.time_entries.update_one(
        {"id": active["id"]},
        {"$set": {"end_time": end_time.isoformat(), "duration_minutes": duration}}
    )
    
    entry = await db.time_entries.find_one({"id": active["id"]}, {"_id": 0})
    return TimeEntryResponse(**entry, user_name=user["name"])

@api_router.get("/time-entries/active", response_model=Optional[TimeEntryResponse])
async def get_active_time_entry(user: dict = Depends(get_current_user)):
    active = await db.time_entries.find_one({"user_id": user["id"], "end_time": None}, {"_id": 0})
    if not active:
        return None
    return TimeEntryResponse(**active, user_name=user["name"])

@api_router.get("/time-entries", response_model=List[TimeEntryResponse])
async def get_time_entries(user: dict = Depends(get_current_user)):
    query = {}
    if user["role"] == UserRole.CLEANER:
        query["user_id"] = user["id"]
    
    entries = await db.time_entries.find(query, {"_id": 0}).to_list(1000)
    
    result = []
    for entry in entries:
        entry_user = await db.users.find_one({"id": entry["user_id"]}, {"_id": 0})
        result.append(TimeEntryResponse(**entry, user_name=entry_user["name"] if entry_user else None))
    
    return result

# ============== INVOICE ROUTES ==============

# Company info for invoices (would normally come from settings)
COMPANY_INFO = {
    "name": "CleanFlow GmbH",
    "address": "Reinigungsstraße 42",
    "zip_city": "80331 München",
    "country": "Deutschland",
    "phone": "+49 (0) 89 123 456 78",
    "email": "info@cleanflow.de",
    "website": "www.cleanflow.de",
    "tax_id": "DE123456789",  # USt-IdNr.
    "tax_number": "143/123/12345",  # Steuernummer
    "bank_name": "Sparkasse München",
    "iban": "DE89 3704 0044 0532 0130 00",
    "bic": "COBADEFFXXX",
    "ceo": "Max Müller"
}

def generate_invoice_number():
    """Generate sequential invoice number: RE-YYYY-XXXX"""
    year = datetime.now().year
    # In production, this would query the DB for the last number
    random_num = uuid.uuid4().hex[:4].upper()
    return f"RE-{year}-{random_num}"

def generate_invoice_document(invoice_data: dict, customer: dict, line_items: list) -> str:
    """Generate a professional invoice document"""
    
    inv_date = datetime.fromisoformat(invoice_data["created_at"].replace('Z', '+00:00'))
    due_date = invoice_data.get("due_date", "")
    
    # Format service period
    service_info = ""
    if invoice_data.get("service_date"):
        service_info = f"Leistungsdatum:      {invoice_data['service_date']}"
    elif invoice_data.get("service_period_start") and invoice_data.get("service_period_end"):
        service_info = f"Leistungszeitraum:   {invoice_data['service_period_start']} - {invoice_data['service_period_end']}"
    
    # Build line items table
    items_lines = []
    for i, item in enumerate(line_items, 1):
        desc = item.get("description", "")[:40].ljust(40)
        qty = f"{item.get('quantity', 1):.1f}".rjust(6)
        unit = item.get("unit", "Stk").ljust(4)
        price = f"{item.get('unit_price', 0):.2f} €".rjust(12)
        total = f"{item.get('total', 0):.2f} €".rjust(12)
        items_lines.append(f"  {i:02d}. {desc} {qty} {unit} {price} {total}")
    
    items_table = "\n".join(items_lines) if items_lines else "  Keine Positionen"
    
    subtotal = invoice_data.get("subtotal", 0)
    tax_rate = invoice_data.get("tax_rate", 19.0)
    tax_amount = invoice_data.get("tax_amount", 0)
    total = invoice_data.get("amount", 0)
    
    document = f"""
╔═══════════════════════════════════════════════════════════════════════════════╗
║                                  RECHNUNG                                      ║
╚═══════════════════════════════════════════════════════════════════════════════╝

┌─────────────────────────────────────┬─────────────────────────────────────────┐
│ RECHNUNGSSTELLER                    │ RECHNUNGSEMPFÄNGER                      │
├─────────────────────────────────────┼─────────────────────────────────────────┤
│ {COMPANY_INFO['name']:<35} │ {customer.get('name', ''):<39} │
│ {COMPANY_INFO['address']:<35} │ {(customer.get('address', '') or '')[:39]:<39} │
│ {COMPANY_INFO['zip_city']:<35} │                                         │
│ {COMPANY_INFO['country']:<35} │ {(customer.get('email', '') or ''):<39} │
│                                     │ {(customer.get('phone', '') or ''):<39} │
│ Tel: {COMPANY_INFO['phone']:<30} │                                         │
│ E-Mail: {COMPANY_INFO['email']:<27} │                                         │
└─────────────────────────────────────┴─────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────────────────────────┐
│                            RECHNUNGSDETAILS                                    │
├───────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Rechnungsnummer:      {invoice_data.get('invoice_number', ''):<52} │
│  Rechnungsdatum:       {inv_date.strftime('%d.%m.%Y'):<52} │
│  Fälligkeitsdatum:     {due_date:<52} │
│  {service_info:<72} │
│  Kundennummer:         {customer.get('id', '')[:20]:<52} │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────────────────────────┐
│                              LEISTUNGEN                                        │
├───────────────────────────────────────────────────────────────────────────────┤
│  Pos. Beschreibung                              Menge  Einh.    Preis     Gesamt │
│  ─────────────────────────────────────────────────────────────────────────────│
{items_table}
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────────────────────────┐
│                              ZUSAMMENFASSUNG                                   │
├───────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│                                          Nettobetrag:        {subtotal:>12.2f} € │
│                                          MwSt. ({tax_rate:.0f}%):         {tax_amount:>12.2f} € │
│                                          ─────────────────────────────────── │
│                                          GESAMTBETRAG:       {total:>12.2f} € │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────────────────────────┐
│                            ZAHLUNGSINFORMATIONEN                               │
├───────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Bitte überweisen Sie den Gesamtbetrag bis zum {due_date} auf folgendes    │
│  Konto:                                                                       │
│                                                                               │
│  Kontoinhaber:    {COMPANY_INFO['name']:<56} │
│  Bank:            {COMPANY_INFO['bank_name']:<56} │
│  IBAN:            {COMPANY_INFO['iban']:<56} │
│  BIC:             {COMPANY_INFO['bic']:<56} │
│                                                                               │
│  Verwendungszweck: {invoice_data.get('invoice_number', ''):<55} │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘

{f"Hinweise: {invoice_data.get('notes', '')}" if invoice_data.get('notes') else ""}

┌───────────────────────────────────────────────────────────────────────────────┐
│                            RECHTLICHE HINWEISE                                 │
├───────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  {COMPANY_INFO['name']} • {COMPANY_INFO['address']} • {COMPANY_INFO['zip_city']:<27} │
│  Geschäftsführer: {COMPANY_INFO['ceo']:<57} │
│  USt-IdNr.: {COMPANY_INFO['tax_id']:<63} │
│  Steuernummer: {COMPANY_INFO['tax_number']:<60} │
│                                                                               │
│  Gerichtsstand: München • Handelsregister: HRB 123456                        │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘

                    Vielen Dank für Ihr Vertrauen!
"""
    return document.strip()

@api_router.post("/invoices", response_model=InvoiceResponse)
async def create_invoice(data: InvoiceCreate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    customer = await db.customers.find_one({"id": data.customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Kunde nicht gefunden")
    
    invoice_id = str(uuid.uuid4())
    invoice_number = generate_invoice_number()
    
    # Process line items or use provided amount
    line_items = []
    subtotal = 0
    
    if data.line_items:
        for item in data.line_items:
            item_dict = item.model_dump()
            item_dict["total"] = item.quantity * item.unit_price
            subtotal += item_dict["total"]
            line_items.append(item_dict)
    elif data.amount:
        # Create single line item from amount
        subtotal = data.amount / 1.19  # Reverse calculate net from gross
        line_items = [{
            "description": "Reinigungsdienstleistungen",
            "quantity": 1,
            "unit": "Pausch.",
            "unit_price": subtotal,
            "total": subtotal
        }]
    
    # Calculate tax
    tax_rate = 19.0
    tax_amount = round(subtotal * (tax_rate / 100), 2)
    total_amount = round(subtotal + tax_amount, 2)
    
    # Set service date to today if not provided
    service_date = data.service_date or datetime.now(timezone.utc).strftime("%d.%m.%Y")
    
    invoice_doc = {
        "id": invoice_id,
        "invoice_number": invoice_number,
        "customer_id": data.customer_id,
        "order_ids": data.order_ids,
        "line_items": line_items,
        "subtotal": round(subtotal, 2),
        "tax_rate": tax_rate,
        "tax_amount": tax_amount,
        "amount": total_amount,
        "status": "pending",
        "due_date": data.due_date,
        "service_date": service_date,
        "service_period_start": data.service_period_start,
        "service_period_end": data.service_period_end,
        "paid_at": None,
        "notes": data.notes,
        "payment_terms": data.payment_terms or "Zahlbar innerhalb von 14 Tagen ohne Abzug",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Generate invoice document
    invoice_doc["invoice_document"] = generate_invoice_document(invoice_doc, customer, line_items)
    
    await db.invoices.insert_one(invoice_doc)
    
    return InvoiceResponse(
        **invoice_doc,
        customer_name=customer["name"],
        customer_address=customer.get("address"),
        customer_email=customer.get("email")
    )

@api_router.get("/invoices", response_model=List[InvoiceResponse])
async def get_invoices(status: Optional[str] = None, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    query = {}
    if status:
        query["status"] = status
    
    invoices = await db.invoices.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    result = []
    for invoice in invoices:
        customer = await db.customers.find_one({"id": invoice["customer_id"]}, {"_id": 0})
        
        # Ensure all required fields exist for older invoices
        invoice.setdefault("invoice_number", f"RE-{invoice['id'][:8].upper()}")
        invoice.setdefault("line_items", [])
        invoice.setdefault("subtotal", invoice.get("amount", 0) / 1.19)
        invoice.setdefault("tax_rate", 19.0)
        invoice.setdefault("tax_amount", invoice.get("subtotal", 0) * 0.19)
        
        result.append(InvoiceResponse(
            **invoice,
            customer_name=customer["name"] if customer else None,
            customer_address=customer.get("address") if customer else None,
            customer_email=customer.get("email") if customer else None
        ))
    
    return result

@api_router.get("/invoices/{invoice_id}", response_model=InvoiceResponse)
async def get_invoice(invoice_id: str, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    invoice = await db.invoices.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Rechnung nicht gefunden")
    
    customer = await db.customers.find_one({"id": invoice["customer_id"]}, {"_id": 0})
    
    # Ensure all required fields exist
    invoice.setdefault("invoice_number", f"RE-{invoice['id'][:8].upper()}")
    invoice.setdefault("line_items", [])
    invoice.setdefault("subtotal", invoice.get("amount", 0) / 1.19)
    invoice.setdefault("tax_rate", 19.0)
    invoice.setdefault("tax_amount", invoice.get("subtotal", 0) * 0.19)
    
    # Generate document if not exists
    if not invoice.get("invoice_document") and customer:
        invoice["invoice_document"] = generate_invoice_document(
            invoice, 
            customer, 
            invoice.get("line_items", [])
        )
        # Update in DB
        await db.invoices.update_one(
            {"id": invoice_id},
            {"$set": {"invoice_document": invoice["invoice_document"]}}
        )
    
    return InvoiceResponse(
        **invoice,
        customer_name=customer["name"] if customer else None,
        customer_address=customer.get("address") if customer else None,
        customer_email=customer.get("email") if customer else None
    )

@api_router.put("/invoices/{invoice_id}/pay")
async def mark_invoice_paid(invoice_id: str, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    result = await db.invoices.update_one(
        {"id": invoice_id},
        {"$set": {"status": "paid", "paid_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Rechnung nicht gefunden")
    return {"message": "Rechnung als bezahlt markiert"}

# ============== NOTIFICATION ROUTES ==============

@api_router.get("/notifications", response_model=List[NotificationResponse])
async def get_notifications(user: dict = Depends(get_current_user)):
    notifications = await db.notifications.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return [NotificationResponse(**n) for n in notifications]

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one(
        {"id": notification_id, "user_id": user["id"]},
        {"$set": {"is_read": True}}
    )
    return {"message": "Benachrichtigung als gelesen markiert"}

@api_router.put("/notifications/read-all")
async def mark_all_notifications_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many(
        {"user_id": user["id"]},
        {"$set": {"is_read": True}}
    )
    return {"message": "Alle Benachrichtigungen als gelesen markiert"}

# ============== DASHBOARD ROUTES ==============

@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Today's orders
    todays_orders = await db.orders.count_documents({"scheduled_date": today})
    
    # Completed today
    completed_today = await db.orders.count_documents({"scheduled_date": today, "status": "completed"})
    
    # Active employees (those with active time entries)
    active_entries = await db.time_entries.count_documents({"end_time": None})
    
    # Open invoices
    open_invoices = await db.invoices.count_documents({"status": "pending"})
    
    return DashboardStats(
        todays_orders=todays_orders,
        employees_active=active_entries,
        open_invoices=open_invoices,
        completed_today=completed_today
    )

# ============== AI ROUTES ==============

from ai_service import analyze_cleaning_photos, analyze_quality_control, chat_with_assistant, find_matching_companies

# AI Models
class CleaningAnalysisRequest(BaseModel):
    images: List[str]  # Base64 encoded images
    additional_info: Optional[str] = None
    cleaning_frequency: Optional[str] = None  # 1x_weekly, 2x_weekly, etc.
    cleaning_tasks: Optional[List[str]] = None  # specific tasks

class QualityControlRequest(BaseModel):
    before_images: List[str]
    after_images: List[str]
    checklist_items: Optional[List[str]] = None

class ChatRequest(BaseModel):
    message: str
    conversation_id: Optional[str] = None

class QuoteRequest(BaseModel):
    analysis_id: str
    customer_name: str
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    notes: Optional[str] = None

# Marketplace Models
class CompanyRegistration(BaseModel):
    company_name: str
    email: EmailStr
    phone: str
    address: str
    service_areas: List[str]
    services: List[str]
    description: Optional[str] = None
    logo_base64: Optional[str] = None

class ServiceRequest(BaseModel):
    location: str
    services: List[str]
    area_sqm: Optional[float] = None
    preferred_date: Optional[str] = None
    contact_name: str
    contact_email: EmailStr
    contact_phone: str
    notes: Optional[str] = None

@api_router.post("/ai/analyze-cleaning")
async def ai_analyze_cleaning(data: CleaningAnalysisRequest):
    """KI-Reinigungsanalyse - Fotos analysieren und Angebot erstellen"""
    if not data.images:
        raise HTTPException(status_code=400, detail="Mindestens ein Bild erforderlich")
    
    if len(data.images) > 10:
        raise HTTPException(status_code=400, detail="Maximal 10 Bilder erlaubt")
    
    result = await analyze_cleaning_photos(
        images_base64=data.images,
        additional_info=data.additional_info or ""
    )
    
    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])
    
    # Override frequency if provided
    if data.cleaning_frequency:
        result["recommended_frequency"] = data.cleaning_frequency
        # Recalculate monthly price
        freq_multipliers = {
            "daily": 22, "3x_weekly": 13, "2x_weekly": 9,
            "1x_weekly": 4.3, "monthly": 1
        }
        result["monthly_price"] = round(
            result["price_per_cleaning"] * freq_multipliers.get(data.cleaning_frequency, 4.3), 2
        )
    
    if data.cleaning_tasks:
        result["requested_tasks"] = data.cleaning_tasks
    
    # Store analysis in database
    analysis_id = str(uuid.uuid4())
    analysis_doc = {
        "id": analysis_id,
        "type": "cleaning_analysis",
        **result,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.ai_analyses.insert_one(analysis_doc)
    
    result["analysis_id"] = analysis_id
    
    # Generate automatic quote document
    freq_labels = {
        "daily": "täglich",
        "3x_weekly": "3x wöchentlich",
        "2x_weekly": "2x wöchentlich", 
        "1x_weekly": "1x wöchentlich",
        "monthly": "monatlich"
    }
    room_labels = {
        "office": "Büro",
        "medical": "Arztpraxis",
        "restaurant": "Gastronomie",
        "staircase": "Treppenhaus",
        "residential": "Wohnung",
        "retail": "Einzelhandel",
        "industrial": "Industrie",
        "other": "Gewerbefläche"
    }
    dirt_labels = {
        "light": "leicht",
        "medium": "mittel",
        "heavy": "stark"
    }
    
    # Build included services list
    base_services = [
        "Bodenreinigung (Saugen/Wischen)",
        "Staubwischen aller Oberflächen",
        "Papierkorb-Entleerung",
        "Sanitärreinigung (falls vorhanden)"
    ]
    
    if result.get("room_type") == "medical":
        base_services.append("Desinfektion aller Kontaktflächen")
    if result.get("room_type") == "restaurant":
        base_services.extend(["Küchenreinigung", "Fettfilter-Reinigung"])
    if data.cleaning_tasks:
        base_services.extend(data.cleaning_tasks)
    
    # Remove duplicates
    base_services = list(dict.fromkeys(base_services))
    
    quote_text = f"""
═══════════════════════════════════════════════════════════════
                         ANGEBOT
                      CleanFlow GmbH
═══════════════════════════════════════════════════════════════

Angebots-Nr.: {analysis_id[:8].upper()}
Datum: {datetime.now().strftime('%d.%m.%Y')}

───────────────────────────────────────────────────────────────
                    OBJEKTINFORMATIONEN
───────────────────────────────────────────────────────────────

Objekttyp:           {room_labels.get(result.get('room_type', 'other'), 'Gewerbefläche')}
Geschätzte Fläche:   {result.get('area_sqm', 0)} m²
Verschmutzungsgrad:  {dirt_labels.get(result.get('dirt_level', 'medium'), 'mittel')}

{result.get('room_description', '')}

───────────────────────────────────────────────────────────────
                    LEISTUNGSUMFANG
───────────────────────────────────────────────────────────────

Reinigungsfrequenz:  {freq_labels.get(result.get('recommended_frequency', '1x_weekly'), '1x wöchentlich')}
Geschätzte Dauer:    ca. {result.get('estimated_time_hours', 0)} Stunden pro Einsatz
Mitarbeiter:         {result.get('workers_needed', 1)} Person(en)

Enthaltene Leistungen:
{chr(10).join(['  ✓ ' + s for s in base_services])}

{('Besondere Anforderungen:' + chr(10) + chr(10).join(['  • ' + r for r in result.get('special_requirements', [])])) if result.get('special_requirements') else ''}

───────────────────────────────────────────────────────────────
                       PREISÜBERSICHT
───────────────────────────────────────────────────────────────

Preis pro Reinigung:              {result.get('price_per_cleaning', 0):>10.2f} €
                                  ─────────────
Monatlicher Gesamtpreis:          {result.get('monthly_price', 0):>10.2f} € *

* Bei {freq_labels.get(result.get('recommended_frequency', '1x_weekly'), '1x wöchentlich')}er Reinigung

───────────────────────────────────────────────────────────────
                       KONDITIONEN
───────────────────────────────────────────────────────────────

• Alle Preise verstehen sich zzgl. gesetzlicher MwSt.
• Reinigungsmittel und Equipment inklusive
• Flexible Terminvereinbarung möglich
• Monatliche Abrechnung
• Kündigungsfrist: 4 Wochen zum Monatsende
• Kostenlose Probereinigung auf Anfrage

───────────────────────────────────────────────────────────────
                        KONTAKT
───────────────────────────────────────────────────────────────

Bei Fragen zu diesem Angebot stehen wir Ihnen gerne zur Verfügung.

CleanFlow GmbH
Tel: +49 (0) 89 123 456 78
E-Mail: info@cleanflow.de
Web: www.cleanflow.de

═══════════════════════════════════════════════════════════════
        Dieses Angebot wurde automatisch erstellt.
           Gültigkeit: 30 Tage ab Ausstellungsdatum
═══════════════════════════════════════════════════════════════
"""
    
    result["quote_document"] = quote_text.strip()
    result["quote_number"] = analysis_id[:8].upper()
    
    # Update analysis with quote
    await db.ai_analyses.update_one(
        {"id": analysis_id},
        {"$set": {"quote_document": quote_text.strip(), "quote_number": analysis_id[:8].upper()}}
    )
    
    return result

@api_router.post("/ai/quality-control")
async def ai_quality_control(data: QualityControlRequest, user: dict = Depends(get_current_user)):
    """KI-Qualitätskontrolle - Vorher/Nachher Vergleich"""
    if not data.before_images or not data.after_images:
        raise HTTPException(status_code=400, detail="Vorher- und Nachher-Bilder erforderlich")
    
    result = await analyze_quality_control(
        before_images=data.before_images,
        after_images=data.after_images,
        checklist_items=data.checklist_items
    )
    
    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])
    
    # Store result
    qc_id = str(uuid.uuid4())
    qc_doc = {
        "id": qc_id,
        "type": "quality_control",
        "user_id": user["id"],
        **result,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.ai_analyses.insert_one(qc_doc)
    
    result["qc_id"] = qc_id
    return result

@api_router.post("/ai/chat")
async def ai_chat(data: ChatRequest):
    """KI-Verkaufsassistent - Chat für Kundenanfragen"""
    if not data.message.strip():
        raise HTTPException(status_code=400, detail="Nachricht erforderlich")
    
    # Get conversation history if exists
    conversation_history = []
    if data.conversation_id:
        conv = await db.ai_conversations.find_one({"id": data.conversation_id}, {"_id": 0})
        if conv:
            conversation_history = conv.get("messages", [])
    
    response = await chat_with_assistant(
        message=data.message,
        conversation_history=conversation_history
    )
    
    # Store conversation
    conv_id = data.conversation_id or str(uuid.uuid4())
    message_entry = {
        "role": "user",
        "content": data.message,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    response_entry = {
        "role": "assistant", 
        "content": response,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    
    await db.ai_conversations.update_one(
        {"id": conv_id},
        {
            "$push": {"messages": {"$each": [message_entry, response_entry]}},
            "$setOnInsert": {"created_at": datetime.now(timezone.utc).isoformat()}
        },
        upsert=True
    )
    
    return {
        "response": response,
        "conversation_id": conv_id
    }

@api_router.post("/ai/create-quote")
async def create_quote_from_analysis(data: QuoteRequest, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    """Angebot aus KI-Analyse erstellen"""
    analysis = await db.ai_analyses.find_one({"id": data.analysis_id}, {"_id": 0})
    if not analysis:
        raise HTTPException(status_code=404, detail="Analyse nicht gefunden")
    
    quote_id = str(uuid.uuid4())
    quote_doc = {
        "id": quote_id,
        "analysis_id": data.analysis_id,
        "customer_name": data.customer_name,
        "customer_email": data.customer_email,
        "customer_phone": data.customer_phone,
        "area_sqm": analysis.get("area_sqm"),
        "room_type": analysis.get("room_type"),
        "price_per_cleaning": analysis.get("price_per_cleaning"),
        "monthly_price": analysis.get("monthly_price"),
        "frequency": analysis.get("recommended_frequency"),
        "estimated_time_hours": analysis.get("estimated_time_hours"),
        "workers_needed": analysis.get("workers_needed"),
        "notes": data.notes,
        "status": "pending",  # pending, accepted, rejected
        "created_by": user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.quotes.insert_one(quote_doc)
    
    # Return without MongoDB _id field
    return {k: v for k, v in quote_doc.items() if k != "_id"}

@api_router.get("/quotes")
async def get_quotes(status: Optional[str] = None, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    """Alle Angebote abrufen"""
    query = {}
    if status:
        query["status"] = status
    
    quotes = await db.quotes.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return quotes

# ============== MARKETPLACE ROUTES ==============

@api_router.post("/marketplace/register-company")
async def register_company(data: CompanyRegistration):
    """Reinigungsfirma im Marktplatz registrieren"""
    # Check if email already exists
    existing = await db.marketplace_companies.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="E-Mail bereits registriert")
    
    company_id = str(uuid.uuid4())
    company_doc = {
        "id": company_id,
        **data.model_dump(),
        "rating": 0,
        "review_count": 0,
        "verified": False,
        "available_today": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.marketplace_companies.insert_one(company_doc)
    
    return {"id": company_id, "message": "Firma erfolgreich registriert"}

@api_router.get("/marketplace/companies")
async def list_marketplace_companies(
    location: Optional[str] = None,
    service: Optional[str] = None
):
    """Alle Reinigungsfirmen im Marktplatz auflisten"""
    query = {"verified": True}
    
    if location:
        query["service_areas"] = location
    if service:
        query["services"] = service
    
    companies = await db.marketplace_companies.find(
        query, 
        {"_id": 0, "email": 0, "phone": 0}  # Hide contact info in public listing
    ).sort("rating", -1).to_list(50)
    
    return companies

@api_router.post("/marketplace/request-service")
async def request_service(data: ServiceRequest):
    """Reinigungsanfrage im Marktplatz stellen"""
    request_id = str(uuid.uuid4())
    
    # Find matching companies
    all_companies = await db.marketplace_companies.find(
        {"verified": True}, 
        {"_id": 0}
    ).to_list(100)
    
    matches = await find_matching_companies(data.model_dump(), all_companies)
    
    request_doc = {
        "id": request_id,
        **data.model_dump(),
        "matched_companies": [m["id"] for m in matches[:5]],
        "status": "open",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.marketplace_requests.insert_one(request_doc)
    
    return {
        "request_id": request_id,
        "matched_companies": matches[:5],
        "message": f"{len(matches)} passende Firmen gefunden"
    }

@api_router.post("/marketplace/companies/{company_id}/review")
async def add_company_review(
    company_id: str,
    rating: int,
    comment: Optional[str] = None
):
    """Bewertung für Firma abgeben"""
    if rating < 1 or rating > 5:
        raise HTTPException(status_code=400, detail="Bewertung muss zwischen 1-5 sein")
    
    company = await db.marketplace_companies.find_one({"id": company_id})
    if not company:
        raise HTTPException(status_code=404, detail="Firma nicht gefunden")
    
    # Add review
    review_id = str(uuid.uuid4())
    review_doc = {
        "id": review_id,
        "company_id": company_id,
        "rating": rating,
        "comment": comment,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.marketplace_reviews.insert_one(review_doc)
    
    # Update company rating
    current_rating = company.get("rating", 0)
    review_count = company.get("review_count", 0)
    new_rating = ((current_rating * review_count) + rating) / (review_count + 1)
    
    await db.marketplace_companies.update_one(
        {"id": company_id},
        {"$set": {"rating": round(new_rating, 1)}, "$inc": {"review_count": 1}}
    )
    
    return {"message": "Bewertung gespeichert", "new_rating": round(new_rating, 1)}

# ============== HEALTH CHECK ==============

@api_router.get("/")
async def root():
    return {"message": "CleanFlow API läuft"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "service": "cleanflow-api"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
