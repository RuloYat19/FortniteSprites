from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db

router = APIRouter(
    prefix="/api/cantidad-polvo-invocar-dominados",
    tags=["cantidad-polvo-invocar-dominados"],
)


def _query_combinacion(db: Session, material: str, rareza: str, temporada: str | None):
    query = db.query(models.CantidadPolvoEspirituInvocarDominados).filter(
        models.CantidadPolvoEspirituInvocarDominados.material == material,
        models.CantidadPolvoEspirituInvocarDominados.rareza == rareza,
    )
    if temporada is None:
        return query.filter(models.CantidadPolvoEspirituInvocarDominados.temporada.is_(None))
    return query.filter(models.CantidadPolvoEspirituInvocarDominados.temporada == temporada)


def _query_numero_orden(db: Session, numero_orden: int, temporada: str | None):
    query = db.query(models.CantidadPolvoEspirituInvocarDominados).filter(
        models.CantidadPolvoEspirituInvocarDominados.numeroOrden == numero_orden,
    )
    if temporada is None:
        return query.filter(models.CantidadPolvoEspirituInvocarDominados.temporada.is_(None))
    return query.filter(models.CantidadPolvoEspirituInvocarDominados.temporada == temporada)


@router.get("/", response_model=List[schemas.CantidadPolvoInvocarDominadosResponse])
def get_all_cantidades(
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
):
    return (
        db.query(models.CantidadPolvoEspirituInvocarDominados)
        .order_by(
            models.CantidadPolvoEspirituInvocarDominados.temporada,
            models.CantidadPolvoEspirituInvocarDominados.numeroOrden,
            models.CantidadPolvoEspirituInvocarDominados.material,
            models.CantidadPolvoEspirituInvocarDominados.rareza,
        )
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.get("/{cantidad_id}", response_model=schemas.CantidadPolvoInvocarDominadosResponse)
def get_cantidad_by_id(cantidad_id: int, db: Session = Depends(get_db)):
    cantidad = (
        db.query(models.CantidadPolvoEspirituInvocarDominados)
        .filter(models.CantidadPolvoEspirituInvocarDominados.id == cantidad_id)
        .first()
    )
    if cantidad is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cantidad de polvo para dominados no encontrada",
        )
    return cantidad


@router.post(
    "/",
    response_model=schemas.CantidadPolvoInvocarDominadosResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_cantidad(
    cantidad: schemas.CantidadPolvoInvocarDominadosCreate,
    db: Session = Depends(get_db),
):
    if _query_combinacion(
        db,
        cantidad.material,
        cantidad.rareza,
        cantidad.temporada,
    ).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Ya existe una cantidad para {cantidad.material} - {cantidad.rareza}"
                + (f" - Temporada {cantidad.temporada}" if cantidad.temporada else "")
            ),
        )
    if _query_numero_orden(db, cantidad.numeroOrden, cantidad.temporada).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe el número de orden {cantidad.numeroOrden} para esa temporada",
        )

    db_cantidad = models.CantidadPolvoEspirituInvocarDominados(**cantidad.model_dump())
    db.add(db_cantidad)
    db.commit()
    db.refresh(db_cantidad)
    return db_cantidad


@router.put(
    "/{cantidad_id}",
    response_model=schemas.CantidadPolvoInvocarDominadosResponse,
)
def update_cantidad(
    cantidad_id: int,
    cantidad_update: schemas.CantidadPolvoInvocarDominadosUpdate,
    db: Session = Depends(get_db),
):
    db_cantidad = (
        db.query(models.CantidadPolvoEspirituInvocarDominados)
        .filter(models.CantidadPolvoEspirituInvocarDominados.id == cantidad_id)
        .first()
    )
    if db_cantidad is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cantidad de polvo para dominados no encontrada",
        )

    datos_actualizados = cantidad_update.model_dump(exclude_unset=True)
    material = datos_actualizados.get("material", db_cantidad.material)
    rareza = datos_actualizados.get("rareza", db_cantidad.rareza)
    temporada = datos_actualizados.get("temporada", db_cantidad.temporada)
    numero_orden = datos_actualizados.get("numeroOrden", db_cantidad.numeroOrden)

    if _query_combinacion(db, material, rareza, temporada).filter(
        models.CantidadPolvoEspirituInvocarDominados.id != cantidad_id
    ).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Ya existe una cantidad para {material} - {rareza}"
                + (f" - Temporada {temporada}" if temporada else "")
            ),
        )
    if _query_numero_orden(db, numero_orden, temporada).filter(
        models.CantidadPolvoEspirituInvocarDominados.id != cantidad_id
    ).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe el número de orden {numero_orden} para esa temporada",
        )

    for campo, valor in datos_actualizados.items():
        setattr(db_cantidad, campo, valor)
    db.commit()
    db.refresh(db_cantidad)
    return db_cantidad


@router.delete("/{cantidad_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cantidad(cantidad_id: int, db: Session = Depends(get_db)):
    cantidad = (
        db.query(models.CantidadPolvoEspirituInvocarDominados)
        .filter(models.CantidadPolvoEspirituInvocarDominados.id == cantidad_id)
        .first()
    )
    if cantidad is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cantidad de polvo para dominados no encontrada",
        )
    db.delete(cantidad)
    db.commit()
