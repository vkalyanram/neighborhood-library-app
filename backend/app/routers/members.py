from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app import schemas
from app.database import get_db
from app.services import member_service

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
    return member_service.list_members(
        db, search=search, active_only=active_only, skip=skip, limit=limit
    )


@router.get("/{member_id}", response_model=schemas.MemberResponse)
def get_member(member_id: int, db: Session = Depends(get_db)):
    """Get a single member by ID."""
    return member_service.get_member_or_404(db, member_id)


@router.post("/", response_model=schemas.MemberResponse, status_code=status.HTTP_201_CREATED)
def create_member(payload: schemas.MemberCreate, db: Session = Depends(get_db)):
    """Register a new library member."""
    return member_service.create_member(db, payload)


@router.put("/{member_id}", response_model=schemas.MemberResponse)
def update_member(member_id: int, payload: schemas.MemberUpdate, db: Session = Depends(get_db)):
    """Update member details."""
    return member_service.update_member(db, member_id, payload)


@router.delete("/{member_id}", response_model=schemas.MessageResponse)
def delete_member(member_id: int, db: Session = Depends(get_db)):
    """Delete a member (only if no active loans)."""
    name = member_service.delete_member(db, member_id)
    return {"message": f"Member '{name}' deleted successfully"}


@router.get("/{member_id}/loans", response_model=List[schemas.LoanResponse])
def get_member_loans(
    member_id: int,
    active_only: bool = Query(False, description="Return only unreturned loans"),
    db: Session = Depends(get_db),
):
    """List all loans for a specific member."""
    return member_service.get_member_loans(db, member_id, active_only=active_only)
