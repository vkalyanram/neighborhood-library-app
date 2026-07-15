from typing import List

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app import schemas
from app.database import get_db
from app.services import loan_service

router = APIRouter(prefix="/loans", tags=["Loans"])


@router.get("/", response_model=List[schemas.LoanResponse])
def list_loans(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    active_only: bool = Query(False, description="Return only unreturned loans"),
    overdue_only: bool = Query(False, description="Return only overdue loans"),
    db: Session = Depends(get_db),
):
    """List all loans with optional filters."""
    return loan_service.list_loans(
        db, active_only=active_only, overdue_only=overdue_only, skip=skip, limit=limit
    )


@router.get("/{loan_id}", response_model=schemas.LoanResponse)
def get_loan(loan_id: int, db: Session = Depends(get_db)):
    """Get a single loan by ID."""
    return loan_service.get_loan_or_404(db, loan_id)


@router.post("/borrow", response_model=schemas.LoanResponse, status_code=status.HTTP_201_CREATED)
def borrow_book(payload: schemas.LoanCreate, db: Session = Depends(get_db)):
    """Record a book being borrowed by a member."""
    return loan_service.borrow_book(db, payload)


@router.patch("/{loan_id}/return", response_model=schemas.LoanResponse)
def return_book(loan_id: int, db: Session = Depends(get_db)):
    """Record a book being returned."""
    return loan_service.return_book(db, loan_id)
