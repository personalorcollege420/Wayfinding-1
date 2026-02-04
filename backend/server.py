from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'indoor_wayfinding')]

# Create the main app
app = FastAPI(title="Indoor Wayfinding API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============== Models ==============

# Building Models
class BuildingBase(BaseModel):
    name: str
    description: Optional[str] = None
    address: Optional[str] = None

class BuildingCreate(BuildingBase):
    pass

class BuildingUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    address: Optional[str] = None

class Building(BuildingBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

# Floor Models
class FloorBase(BaseModel):
    building_id: str
    floor_number: int
    name: str
    width: float = 1000  # Map width in pixels
    height: float = 800  # Map height in pixels
    scale: float = 1.0   # Pixels per meter

class FloorCreate(FloorBase):
    map_image: Optional[str] = None  # Base64 encoded image

class FloorUpdate(BaseModel):
    floor_number: Optional[int] = None
    name: Optional[str] = None
    width: Optional[float] = None
    height: Optional[float] = None
    scale: Optional[float] = None
    map_image: Optional[str] = None

class Floor(FloorBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    map_image: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

# QR Code Models
class QRCodeBase(BaseModel):
    building_id: str
    floor_id: str
    x: float  # X coordinate on map
    y: float  # Y coordinate on map
    label: Optional[str] = None  # Description of location

class QRCodeCreate(QRCodeBase):
    pass

class QRCodeUpdate(BaseModel):
    x: Optional[float] = None
    y: Optional[float] = None
    label: Optional[str] = None

class QRCode(QRCodeBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    code: str = Field(default_factory=lambda: str(uuid.uuid4())[:8].upper())  # Short code for QR
    created_at: datetime = Field(default_factory=datetime.utcnow)

class QRCodeScan(BaseModel):
    code: str

class QRCodeValidationResponse(BaseModel):
    valid: bool
    building_id: Optional[str] = None
    floor_id: Optional[str] = None
    x: Optional[float] = None
    y: Optional[float] = None
    label: Optional[str] = None
    building_name: Optional[str] = None
    floor_name: Optional[str] = None

# Beacon Models
class BeaconBase(BaseModel):
    building_id: str
    floor_id: str
    uuid: str  # iBeacon UUID
    major: int
    minor: int
    x: float  # X coordinate on map
    y: float  # Y coordinate on map
    label: Optional[str] = None

class BeaconCreate(BeaconBase):
    pass

class BeaconUpdate(BaseModel):
    uuid: Optional[str] = None
    major: Optional[int] = None
    minor: Optional[int] = None
    x: Optional[float] = None
    y: Optional[float] = None
    label: Optional[str] = None

class Beacon(BeaconBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

# POI (Point of Interest) Models
class POIBase(BaseModel):
    building_id: str
    floor_id: str
    name: str
    category: str = "room"  # room, elevator, stairs, restroom, exit, etc.
    x: float
    y: float
    description: Optional[str] = None

class POICreate(POIBase):
    pass

class POIUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    x: Optional[float] = None
    y: Optional[float] = None
    description: Optional[str] = None

class POI(POIBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

# ============== API Routes ==============

# Health Check
@api_router.get("/")
async def root():
    return {"message": "Indoor Wayfinding API", "status": "running"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

# ============== Building Routes ==============

@api_router.post("/buildings", response_model=Building)
async def create_building(building: BuildingCreate):
    building_obj = Building(**building.dict())
    await db.buildings.insert_one(building_obj.dict())
    logger.info(f"Created building: {building_obj.id}")
    return building_obj

@api_router.get("/buildings", response_model=List[Building])
async def get_buildings():
    buildings = await db.buildings.find().to_list(1000)
    return [Building(**b) for b in buildings]

@api_router.get("/buildings/{building_id}", response_model=Building)
async def get_building(building_id: str):
    building = await db.buildings.find_one({"id": building_id})
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    return Building(**building)

@api_router.put("/buildings/{building_id}", response_model=Building)
async def update_building(building_id: str, update: BuildingUpdate):
    building = await db.buildings.find_one({"id": building_id})
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    await db.buildings.update_one({"id": building_id}, {"$set": update_data})
    updated = await db.buildings.find_one({"id": building_id})
    return Building(**updated)

@api_router.delete("/buildings/{building_id}")
async def delete_building(building_id: str):
    result = await db.buildings.delete_one({"id": building_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Building not found")
    
    # Also delete associated floors, QR codes, beacons, and POIs
    await db.floors.delete_many({"building_id": building_id})
    await db.qrcodes.delete_many({"building_id": building_id})
    await db.beacons.delete_many({"building_id": building_id})
    await db.pois.delete_many({"building_id": building_id})
    
    return {"message": "Building and all associated data deleted"}

# ============== Floor Routes ==============

@api_router.post("/floors", response_model=Floor)
async def create_floor(floor: FloorCreate):
    # Verify building exists
    building = await db.buildings.find_one({"id": floor.building_id})
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    
    floor_obj = Floor(**floor.dict())
    await db.floors.insert_one(floor_obj.dict())
    logger.info(f"Created floor: {floor_obj.id}")
    return floor_obj

@api_router.get("/floors", response_model=List[Floor])
async def get_floors(building_id: Optional[str] = None):
    query = {"building_id": building_id} if building_id else {}
    floors = await db.floors.find(query).sort("floor_number", 1).to_list(1000)
    return [Floor(**f) for f in floors]

@api_router.get("/floors/{floor_id}", response_model=Floor)
async def get_floor(floor_id: str):
    floor = await db.floors.find_one({"id": floor_id})
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    return Floor(**floor)

@api_router.put("/floors/{floor_id}", response_model=Floor)
async def update_floor(floor_id: str, update: FloorUpdate):
    floor = await db.floors.find_one({"id": floor_id})
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    await db.floors.update_one({"id": floor_id}, {"$set": update_data})
    updated = await db.floors.find_one({"id": floor_id})
    return Floor(**updated)

@api_router.delete("/floors/{floor_id}")
async def delete_floor(floor_id: str):
    result = await db.floors.delete_one({"id": floor_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Floor not found")
    
    # Also delete associated QR codes, beacons, and POIs
    await db.qrcodes.delete_many({"floor_id": floor_id})
    await db.beacons.delete_many({"floor_id": floor_id})
    await db.pois.delete_many({"floor_id": floor_id})
    
    return {"message": "Floor and all associated data deleted"}

# ============== QR Code Routes ==============

@api_router.post("/qrcodes", response_model=QRCode)
async def create_qrcode(qrcode: QRCodeCreate):
    # Verify building and floor exist
    building = await db.buildings.find_one({"id": qrcode.building_id})
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    
    floor = await db.floors.find_one({"id": qrcode.floor_id})
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    
    qrcode_obj = QRCode(**qrcode.dict())
    await db.qrcodes.insert_one(qrcode_obj.dict())
    logger.info(f"Created QR code: {qrcode_obj.code}")
    return qrcode_obj

@api_router.get("/qrcodes", response_model=List[QRCode])
async def get_qrcodes(building_id: Optional[str] = None, floor_id: Optional[str] = None):
    query = {}
    if building_id:
        query["building_id"] = building_id
    if floor_id:
        query["floor_id"] = floor_id
    
    qrcodes = await db.qrcodes.find(query).to_list(1000)
    return [QRCode(**q) for q in qrcodes]

@api_router.get("/qrcodes/{qrcode_id}", response_model=QRCode)
async def get_qrcode(qrcode_id: str):
    qrcode = await db.qrcodes.find_one({"id": qrcode_id})
    if not qrcode:
        raise HTTPException(status_code=404, detail="QR code not found")
    return QRCode(**qrcode)

@api_router.delete("/qrcodes/{qrcode_id}")
async def delete_qrcode(qrcode_id: str):
    result = await db.qrcodes.delete_one({"id": qrcode_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="QR code not found")
    return {"message": "QR code deleted"}

@api_router.post("/qrcodes/validate", response_model=QRCodeValidationResponse)
async def validate_qrcode(scan: QRCodeScan):
    """Validate a scanned QR code and return location data"""
    qrcode = await db.qrcodes.find_one({"code": scan.code.upper()})
    
    if not qrcode:
        return QRCodeValidationResponse(valid=False)
    
    # Get building and floor names
    building = await db.buildings.find_one({"id": qrcode["building_id"]})
    floor = await db.floors.find_one({"id": qrcode["floor_id"]})
    
    return QRCodeValidationResponse(
        valid=True,
        building_id=qrcode["building_id"],
        floor_id=qrcode["floor_id"],
        x=qrcode["x"],
        y=qrcode["y"],
        label=qrcode.get("label"),
        building_name=building["name"] if building else None,
        floor_name=floor["name"] if floor else None
    )

# ============== Beacon Routes ==============

@api_router.post("/beacons", response_model=Beacon)
async def create_beacon(beacon: BeaconCreate):
    # Verify building and floor exist
    building = await db.buildings.find_one({"id": beacon.building_id})
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    
    floor = await db.floors.find_one({"id": beacon.floor_id})
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    
    beacon_obj = Beacon(**beacon.dict())
    await db.beacons.insert_one(beacon_obj.dict())
    logger.info(f"Created beacon: {beacon_obj.id}")
    return beacon_obj

@api_router.get("/beacons", response_model=List[Beacon])
async def get_beacons(building_id: Optional[str] = None, floor_id: Optional[str] = None):
    query = {}
    if building_id:
        query["building_id"] = building_id
    if floor_id:
        query["floor_id"] = floor_id
    
    beacons = await db.beacons.find(query).to_list(1000)
    return [Beacon(**b) for b in beacons]

@api_router.get("/beacons/{beacon_id}", response_model=Beacon)
async def get_beacon(beacon_id: str):
    beacon = await db.beacons.find_one({"id": beacon_id})
    if not beacon:
        raise HTTPException(status_code=404, detail="Beacon not found")
    return Beacon(**beacon)

@api_router.put("/beacons/{beacon_id}", response_model=Beacon)
async def update_beacon(beacon_id: str, update: BeaconUpdate):
    beacon = await db.beacons.find_one({"id": beacon_id})
    if not beacon:
        raise HTTPException(status_code=404, detail="Beacon not found")
    
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    await db.beacons.update_one({"id": beacon_id}, {"$set": update_data})
    updated = await db.beacons.find_one({"id": beacon_id})
    return Beacon(**updated)

@api_router.delete("/beacons/{beacon_id}")
async def delete_beacon(beacon_id: str):
    result = await db.beacons.delete_one({"id": beacon_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Beacon not found")
    return {"message": "Beacon deleted"}

# ============== POI Routes ==============

@api_router.post("/pois", response_model=POI)
async def create_poi(poi: POICreate):
    # Verify building and floor exist
    building = await db.buildings.find_one({"id": poi.building_id})
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    
    floor = await db.floors.find_one({"id": poi.floor_id})
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    
    poi_obj = POI(**poi.dict())
    await db.pois.insert_one(poi_obj.dict())
    logger.info(f"Created POI: {poi_obj.id}")
    return poi_obj

@api_router.get("/pois", response_model=List[POI])
async def get_pois(building_id: Optional[str] = None, floor_id: Optional[str] = None, category: Optional[str] = None):
    query = {}
    if building_id:
        query["building_id"] = building_id
    if floor_id:
        query["floor_id"] = floor_id
    if category:
        query["category"] = category
    
    pois = await db.pois.find(query).to_list(1000)
    return [POI(**p) for p in pois]

@api_router.get("/pois/{poi_id}", response_model=POI)
async def get_poi(poi_id: str):
    poi = await db.pois.find_one({"id": poi_id})
    if not poi:
        raise HTTPException(status_code=404, detail="POI not found")
    return POI(**poi)

@api_router.put("/pois/{poi_id}", response_model=POI)
async def update_poi(poi_id: str, update: POIUpdate):
    poi = await db.pois.find_one({"id": poi_id})
    if not poi:
        raise HTTPException(status_code=404, detail="POI not found")
    
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    await db.pois.update_one({"id": poi_id}, {"$set": update_data})
    updated = await db.pois.find_one({"id": poi_id})
    return POI(**updated)

@api_router.delete("/pois/{poi_id}")
async def delete_poi(poi_id: str):
    result = await db.pois.delete_one({"id": poi_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="POI not found")
    return {"message": "POI deleted"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
