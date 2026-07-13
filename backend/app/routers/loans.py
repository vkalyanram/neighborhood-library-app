from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app import models, schemas
from app.database import get_db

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
    query = db.query(models.Loan)
    if active_only:
        query = query.filter(models.Loan.is_returned == False)  # noqa: E712
    if overdue_only:
        now = datetime.now(timezone.utc)
        query = query.filter(
            models.Loan.is_returned == False,  # noqa: E712
            models.Loan.due_date < now,
        )
    return query.order_by(models.Loan.borrowed_at.desc()).offset(skip).limit(limit).all()


@router.get("/{loan_id}", response_model=schemas.LoanResponse)
def get_loan(loan_id: int, db: Session = Depends(get_db)):
    """Get a single loan by ID."""
    loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan not found")
    return loan


@router.post("/borrow", response_model=schemas.LoanResponse, status_code=status.HTTP_201_CREATED)
def borrow_book(payload: schemas.LoanCreate, db: Session = Depends(get_db)):
    """Record a book being borrowed by a member."""
    # Validate member
    member = db.query(models.Member).filter(models.Member.id == payload.member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    if not member.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive member cannot borrow books",
        )

    # Validate book
    book = db.query(models.Book).filter(models.Book.id == payload.book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    if book.available_copies < 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No copies available for borrowing",
        )

    # Check due_date is in the future
    now = datetime.now(timezone.utc)
    if payload.due_date.tzinfo is None:
        due = payload.due_date.replace(tzinfo=timezone.utc)
    else:
        due = payload.due_date
    if due <= now:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="due_date must be in the future",
        )

    # Check member doesn't already have this book borrowed
    existing_loan = (
        db.query(models.Loan)
        .filter(
            models.Loan.book_id == payload.book_id,
            models.Loan.member_id == payload.member_id,
            models.Loan.is_returned == False,  # noqa: E712
        )
        .first()
    )
    if existing_loan:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This member already has an active loan for this book",
        )

    # Create loan and decrement available copies
    loan = models.Loan(
        book_id=payload.book_id,
        member_id=payload.member_id,
        due_date=due,
    )
    book.available_copies -= 1
    db.add(loan)
    db.commit()
    db.refresh(loan)
    return loan


@router.patch("/{loan_id}/return", response_model=schemas.LoanResponse)
def return_book(loan_id: int, db: Session = Depends(get_db)):
    """Record a book being returned."""
    loan = (
        db.query(models.Loan)
        .filter(models.Loan.id == loan_id)
        .first()
    )
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan not found")
    if loan.is_returned:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This book has already been returned",
        )

    # Explicitly fetch the book to avoid lazy-load issues during flush
    book = db.query(models.Book).filter(models.Book.id == loan.book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")

    loan.is_returned = True
    loan.returned_at = datetime.now(timezone.utc)
    book.available_copies += 1

    db.commit()
    db.refresh(loan)
    return loan
