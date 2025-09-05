from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import json
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.kitchen_connections: List[WebSocket] = []
        self.waiter_connections: Dict[str, List[WebSocket]] = {}

    async def connect_kitchen(self, websocket: WebSocket):
        await websocket.accept()
        self.kitchen_connections.append(websocket)

    async def connect_waiter(self, websocket: WebSocket, waiter_id: str):
        await websocket.accept()
        if waiter_id not in self.waiter_connections:
            self.waiter_connections[waiter_id] = []
        self.waiter_connections[waiter_id].append(websocket)

    def disconnect_kitchen(self, websocket: WebSocket):
        if websocket in self.kitchen_connections:
            self.kitchen_connections.remove(websocket)

    def disconnect_waiter(self, websocket: WebSocket, waiter_id: str):
        if waiter_id in self.waiter_connections:
            if websocket in self.waiter_connections[waiter_id]:
                self.waiter_connections[waiter_id].remove(websocket)

    async def broadcast_to_kitchen(self, message: dict):
        for connection in self.kitchen_connections:
            try:
                await connection.send_text(json.dumps(message))
            except:
                self.kitchen_connections.remove(connection)

    async def send_to_waiter(self, waiter_id: str, message: dict):
        if waiter_id in self.waiter_connections:
            for connection in self.waiter_connections[waiter_id]:
                try:
                    await connection.send_text(json.dumps(message))
                except:
                    self.waiter_connections[waiter_id].remove(connection)

manager = ConnectionManager()

# Enums
class OrderStatus(str, Enum):
    NEW = "Nueva"
    IN_PREPARATION = "En preparación"
    READY = "Listo"
    DELIVERED = "Entregado"

class MenuCategory(str, Enum):
    ENTRADAS = "Entradas"
    PLATOS_FUERTES = "Platos fuertes"
    BEBIDAS = "Bebidas"
    POSTRES = "Postres"

# Models
class MenuItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    category: MenuCategory
    description: Optional[str] = ""
    preparation_time: Optional[int] = 15  # minutos estimados

class OrderItem(BaseModel):
    menu_item_id: str
    menu_item_name: str
    quantity: int
    notes: Optional[str] = ""

class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    table_number: int
    waiter_id: str
    waiter_name: str
    items: List[OrderItem]
    status: OrderStatus = OrderStatus.NEW
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    notes: Optional[str] = ""

class Waiter(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    is_active: bool = True

# Create Models
class OrderCreate(BaseModel):
    table_number: int
    waiter_id: str
    items: List[OrderItem]
    notes: Optional[str] = ""

class OrderStatusUpdate(BaseModel):
    status: OrderStatus

class WaiterCreate(BaseModel):
    name: str

# Helper functions
def prepare_for_mongo(data):
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, datetime):
                data[key] = value.isoformat()
            elif isinstance(value, list):
                data[key] = [prepare_for_mongo(item) if isinstance(item, dict) else item for item in value]
            elif isinstance(value, dict):
                data[key] = prepare_for_mongo(value)
    return data

def parse_from_mongo(item):
    if isinstance(item, dict):
        for key, value in item.items():
            if key in ['created_at', 'updated_at'] and isinstance(value, str):
                try:
                    item[key] = datetime.fromisoformat(value.replace('Z', '+00:00'))
                except:
                    pass
            elif isinstance(value, list):
                item[key] = [parse_from_mongo(sub_item) if isinstance(sub_item, dict) else sub_item for sub_item in value]
            elif isinstance(value, dict):
                item[key] = parse_from_mongo(value)
    return item

# WebSocket endpoints
@app.websocket("/ws/kitchen")
async def websocket_kitchen(websocket: WebSocket):
    await manager.connect_kitchen(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            # Kitchen can send heartbeat or status updates
    except WebSocketDisconnect:
        manager.disconnect_kitchen(websocket)

@app.websocket("/ws/waiter/{waiter_id}")
async def websocket_waiter(websocket: WebSocket, waiter_id: str):
    await manager.connect_waiter(websocket, waiter_id)
    try:
        while True:
            data = await websocket.receive_text()
            # Waiter can send heartbeat
    except WebSocketDisconnect:
        manager.disconnect_waiter(websocket, waiter_id)

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Sistema Restaurante API"}

# Waiters endpoints
@api_router.post("/waiters", response_model=Waiter)
async def create_waiter(waiter: WaiterCreate):
    waiter_dict = waiter.dict()
    waiter_obj = Waiter(**waiter_dict)
    waiter_data = prepare_for_mongo(waiter_obj.dict())
    await db.waiters.insert_one(waiter_data)
    return waiter_obj

@api_router.get("/waiters", response_model=List[Waiter])
async def get_waiters():
    waiters = await db.waiters.find({"is_active": True}).to_list(100)
    return [Waiter(**parse_from_mongo(waiter)) for waiter in waiters]

# Menu endpoints
@api_router.get("/menu", response_model=List[MenuItem])
async def get_menu():
    menu_items = await db.menu_items.find().to_list(1000)
    return [MenuItem(**item) for item in menu_items]

@api_router.post("/menu", response_model=MenuItem)
async def create_menu_item(item: MenuItem):
    item_data = prepare_for_mongo(item.dict())
    await db.menu_items.insert_one(item_data)
    return item

# Orders endpoints
@api_router.post("/orders", response_model=Order)
async def create_order(order_create: OrderCreate):
    # Get waiter info
    waiter = await db.waiters.find_one({"id": order_create.waiter_id})
    if not waiter:
        raise HTTPException(status_code=404, detail="Mesero no encontrado")
    
    order_dict = order_create.dict()
    order_dict["waiter_name"] = waiter["name"]
    order_obj = Order(**order_dict)
    order_data = prepare_for_mongo(order_obj.dict())
    
    await db.orders.insert_one(order_data)
    
    # Notify kitchen via WebSocket
    await manager.broadcast_to_kitchen({
        "type": "new_order",
        "order": json.loads(order_obj.json())
    })
    
    return order_obj

@api_router.get("/orders", response_model=List[Order])
async def get_orders(status: Optional[OrderStatus] = None):
    query = {}
    if status:
        query["status"] = status
    
    orders = await db.orders.find(query).sort("created_at", -1).to_list(1000)
    return [Order(**parse_from_mongo(order)) for order in orders]

@api_router.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    return Order(**parse_from_mongo(order))

@api_router.put("/orders/{order_id}/status")
async def update_order_status(order_id: str, status_update: OrderStatusUpdate):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    
    # Update status and timestamp
    updated_data = {
        "status": status_update.status,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.orders.update_one(
        {"id": order_id},
        {"$set": updated_data}
    )
    
    # Get updated order
    updated_order = await db.orders.find_one({"id": order_id})
    order_obj = Order(**parse_from_mongo(updated_order))
    
    # Send notifications via WebSocket
    if status_update.status == OrderStatus.READY:
        # Notify waiter that order is ready
        await manager.send_to_waiter(order_obj.waiter_id, {
            "type": "order_ready",
            "order": json.loads(order_obj.json()),
            "message": f"¡Orden lista para Mesa {order_obj.table_number}!"
        })
    
    # Always notify kitchen of status change
    await manager.broadcast_to_kitchen({
        "type": "status_update",
        "order": json.loads(order_obj.json())
    })
    
    return {"message": "Estado actualizado correctamente", "order": order_obj}

# Initialize default menu items
@api_router.post("/initialize-menu")
async def initialize_menu():
    # Check if menu already exists
    existing_count = await db.menu_items.count_documents({})
    if existing_count > 0:
        return {"message": "El menú ya está inicializado"}
    
    default_menu = [
        # Entradas
        {"name": "Ensalada César", "category": "Entradas", "description": "Lechuga, crutones, parmesano", "preparation_time": 10},
        {"name": "Nachos", "category": "Entradas", "description": "Con queso y jalapeños", "preparation_time": 8},
        {"name": "Alitas de Pollo", "category": "Entradas", "description": "Con salsa búfalo", "preparation_time": 15},
        
        # Platos Fuertes
        {"name": "Hamburguesa Clásica", "category": "Platos fuertes", "description": "Con papas fritas", "preparation_time": 20},
        {"name": "Pollo a la Plancha", "category": "Platos fuertes", "description": "Con vegetales", "preparation_time": 25},
        {"name": "Pasta Carbonara", "category": "Platos fuertes", "description": "Con tocino y parmesano", "preparation_time": 18},
        {"name": "Pizza Margherita", "category": "Platos fuertes", "description": "Tomate, mozzarella, albahaca", "preparation_time": 22},
        
        # Bebidas
        {"name": "Coca Cola", "category": "Bebidas", "description": "Refesco", "preparation_time": 2},
        {"name": "Agua Natural", "category": "Bebidas", "description": "500ml", "preparation_time": 1},
        {"name": "Café Americano", "category": "Bebidas", "description": "Café negro", "preparation_time": 5},
        {"name": "Jugo de Naranja", "category": "Bebidas", "description": "Natural", "preparation_time": 3},
        
        # Postres
        {"name": "Flan", "category": "Postres", "description": "Con caramelo", "preparation_time": 5},
        {"name": "Helado de Vainilla", "category": "Postres", "description": "3 bolas", "preparation_time": 3},
        {"name": "Cheesecake", "category": "Postres", "description": "Con frutos rojos", "preparation_time": 5},
    ]
    
    menu_items = []
    for item_data in default_menu:
        item = MenuItem(**item_data)
        menu_items.append(prepare_for_mongo(item.dict()))
    
    await db.menu_items.insert_many(menu_items)
    return {"message": f"Menú inicializado con {len(menu_items)} elementos"}

# Include router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()