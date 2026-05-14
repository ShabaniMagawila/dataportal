from prisma import Prisma

db = Prisma()

async def connect_db():
    if not db.is_connected():
        await db.connect()

async def disconnect_db():
    if db.is_connected():
        await db.disconnect()

def get_db():
    # In FastAPI with Prisma, we can use the global `db` instance 
    # or pass it via dependency. 
    return db
