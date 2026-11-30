from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import engine, Base
from app.routes.sprites import sprits, cantidad_polvo_extraer, cantidad_polvo_invocar, cantidad_polvo_invocar_dominados, material, nombres_sprites, orden_default, orden_rareza, backup, metodo_subida_nivel
from app.routes import droidTycoon
from app.seed import seed_material_droid_tycoon

# Crear las tablas en la base de datos
Base.metadata.create_all(bind=engine)
# seed_material_droid_tycoon()

app = FastAPI(
    title=settings.APP_NAME,
    description="API para gestionar los sprits de Fortnite Capítulo 7 - Temporada 3",
    version="1.0.0"
)

# Configurar CORS para permitir peticiones desde React
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://localhost:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Incluir rutas
app.include_router(sprits.router)
app.include_router(cantidad_polvo_extraer.router)
app.include_router(cantidad_polvo_invocar.router)
app.include_router(cantidad_polvo_invocar_dominados.router)
app.include_router(material.router)
app.include_router(nombres_sprites.router)
app.include_router(orden_default.router)
app.include_router(orden_rareza.router)
app.include_router(backup.router)
app.include_router(metodo_subida_nivel.router)
for router in droidTycoon.routers:
    app.include_router(router)

@app.get("/")
def root():
    return {
        "message": f"Bienvenido a {settings.APP_NAME}",
        "environment": settings.APP_ENV,
        "status": "running",
        "endpoints": {
            "sprits": "/api/sprits",
            "droides": "/api/droides",
            "docs": "/docs"
        }
    }

@app.get("/health")
def health_check():
    """Endpoint para verificar que el servidor está funcionando"""
    return {"status": "healthy"}