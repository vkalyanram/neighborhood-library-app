from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app import models, schemas
from app.database import get_db

router = APIRouter(prefix="/members", tags=["Members"])


@router.get("/", response_model=List[schemas.MemberResponse])
def list_members(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    search: Optional[str] = Query(None, description="Search by name or email"),
    active_only: bool = Query(False),
    db: Session = Depends(get_db),
):
    """List all members with optional search and pagination."""
    query = db.query(models.Member)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            models.Member.name.ilike(pattern) | models.Member.email.ilike(pattern)
        )
    if active_only:
        query = query.filter(models.Member.is_active == True)  # noqa: E712
    return query.order_by(models.Member.name).offset(skip).limit(limit).all()


@router.get("/{member_id}", response_model=schemas.MemberResponse)
def get_member(member_id: int, db: Session = Depends(get_db)):
    """Get a single member by ID."""
    member = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    return member


@router.post("/", response_model=schemas.MemberResponse, status_code=status.HTTP_201_CREATED)
def create_member(payload: schemas.MemberCreate, db: Session = Depends(get_db)):
    """Register a new library member."""
    existing = db.query(models.Member).filter(models.Member.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A member with email '{payload.email}' already exists",
        )
    member = models.Member(**payload.model_dump())
    db.add(member)
    db.commit()
    db.refresh(member)
    return member


@router.put("/{member_id}", response_model=schemas.MemberResponse)
def update_member(member_id: int, payload: schemas.MemberUpdate, db: Session = Depends(get_db)):
    """Update member details."""
    member = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    # check email uniqueness if email is being changed
    update_data = payload.model_dump(exclude_unset=True)
    if "email" in update_data and update_data["email"] != member.email:
        clash = (
            db.query(models.Member)
            .filter(models.Member.email == update_data["email"])
            .first()
        )
        if clash:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Email '{update_data['email']}' is already in use",
            )

    for field, value in update_data.items():
        setattr(member, field, value)

    db.commit()
    db.refresh(member)
    return member


@router.delete("/{member_id}", response_model=schemas.MessageResponse)
def delete_member(member_id: int, db: Session = Depends(get_db)):
    """Delete a member (only if no active loans)."""
    member = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    active_loans = (
        db.query(models.Loan)
        .filter(models.Loan.member_id == member_id, models.Loan.is_returned == False)  # noqa: E712
        .count()
    )
    if active_loans > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a member who has active loans",
        )
    db.delete(member)
    db.commit()
    return {"message": f"Member '{member.name}' deleted successfully"}


@router.get("/{member_id}/loans", response_model=List[schemas.LoanResponse])
def get_member_loans(
    member_id: int,
    active_only: bool = Query(False, description="Return only unreturned loans"),
    db: Session = Depends(get_db),
):
    """List all loans for a specific member."""
    member = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    query = db.query(models.Loan).filter(models.Loan.member_id == member_id)
    if active_only:
        query = query.filter(models.Loan.is_returned == False)  # noqa: E712
    return query.order_by(models.Loan.borrowed_at.desc()).all()
