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
class InvoiceCreate(BaseModel):
    customer_id: str
    order_ids: List[str] = []
    amount: float
    due_date: str
    notes: Optional[str] = None

class InvoiceResponse(BaseModel):
    id: str
    customer_id: str
    customer_name: Optional[str] = None
    order_ids: List[str] = []
    amount: float
    status: str  # pending, paid, overdue
    due_date: str
    paid_at: Optional[str] = None
    notes: Optional[str] = None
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

@api_router.post("/invoices", response_model=InvoiceResponse)
async def create_invoice(data: InvoiceCreate, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    customer = await db.customers.find_one({"id": data.customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Kunde nicht gefunden")
    
    invoice_id = str(uuid.uuid4())
    invoice_doc = {
        "id": invoice_id,
        **data.model_dump(),
        "status": "pending",
        "paid_at": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.invoices.insert_one(invoice_doc)
    
    return InvoiceResponse(**invoice_doc, customer_name=customer["name"])

@api_router.get("/invoices", response_model=List[InvoiceResponse])
async def get_invoices(status: Optional[str] = None, user: dict = Depends(require_role([UserRole.ADMIN, UserRole.OFFICE]))):
    query = {}
    if status:
        query["status"] = status
    
    invoices = await db.invoices.find(query, {"_id": 0}).to_list(1000)
    
    result = []
    for invoice in invoices:
        customer = await db.customers.find_one({"id": invoice["customer_id"]}, {"_id": 0})
        result.append(InvoiceResponse(**invoice, customer_name=customer["name"] if customer else None))
    
    return result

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
