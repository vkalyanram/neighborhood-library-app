"""
Loan service — all business logic for borrowing and returning books.
"""

from datetime import datetime, timezone
from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.logger import get_logger

logger = get_logger(__name__)


# ── Queries ────────────────────────────────────────────────────────────────


def list_loans(
    db: Session,
    *,
    active_only: bool = False,
    overdue_only: bool = False,
    skip: int = 0,
    limit: int = 100,
) -> List[models.Loan]:
    """Return loans with optional filters."""
    query = db.query(models.Loan)
    if overdue_only:
        now = datetime.now(timezone.utc)
        query = query.filter(
            models.Loan.is_returned == False,  # noqa: E712
            models.Loan.due_date < now,
        )
    elif active_only:
        query = query.filter(models.Loan.is_returned == False)  # noqa: E712

    loans = query.order_by(models.Loan.borrowed_at.desc()).offset(skip).limit(limit).all()
    logger.debug(
        "list_loans: returned %d records (active_only=%s, overdue_only=%s)",
        len(loans),
        active_only,
        overdue_only,
    )
    return loans


def get_loan_or_404(db: Session, loan_id: int) -> models.Loan:
    """Fetch a loan by PK or raise 404."""
    loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not loan:
        logger.warning("get_loan_or_404: loan_id=%d not found", loan_id)
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan not found")
    return loan


# ── Commands ───────────────────────────────────────────────────────────────


def borrow_book(db: Session, payload: schemas.LoanCreate) -> models.Loan:
    """
    Record a book borrow operation.

    Business rules enforced:
    - Member must exist and be active.
    - Book must exist and have available copies.
    - Due date must be in the future.
    - Member must not already have an active loan for the same book.
    """
    # 1. Validate member
    member = db.query(models.Member).filter(models.Member.id == payload.member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    if not member.is_active:
        logger.warning("borrow_book: member_id=%d is inactive", payload.member_id)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive member cannot borrow books",
        )

    # 2. Validate book
    book = db.query(models.Book).filter(models.Book.id == payload.book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    if book.available_copies < 1:
        logger.warning("borrow_book: book_id=%d has no available copies", payload.book_id)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No copies available for borrowing",
        )

    # 3. Validate due date
    now = datetime.now(timezone.utc)
    due = (
        payload.due_date.replace(tzinfo=timezone.utc)
        if payload.due_date.tzinfo is None
        else payload.due_date
    )
    if due <= now:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="due_date must be in the future",
        )

    # 4. Check for duplicate active loan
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
        logger.warning(
            "borrow_book: member_id=%d already has active loan for book_id=%d",
            payload.member_id,
            payload.book_id,
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This member already has an active loan for this book",
        )

    # 5. Create loan and decrement available copies atomically
    loan = models.Loan(
        book_id=payload.book_id,
        member_id=payload.member_id,
        due_date=due,
    )
    book.available_copies -= 1
    db.add(loan)
    db.commit()
    db.refresh(loan)
    logger.info(
        "borrow_book: loan_id=%d created (book_id=%d, member_id=%d)",
        loan.id,
        payload.book_id,
        payload.member_id,
    )
    return loan


def return_book(db: Session, loan_id: int) -> models.Loan:
    """
    Record a book return.

    Business rules enforced:
    - Loan must exist.
    - Loan must not already be returned.
    """
    loan = get_loan_or_404(db, loan_id)

    if loan.is_returned:
        logger.warning("return_book: loan_id=%d already returned", loan_id)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This book has already been returned",
        )

    book = db.query(models.Book).filter(models.Book.id == loan.book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")

    loan.is_returned = True
    loan.returned_at = datetime.now(timezone.utc)
    book.available_copies += 1

    db.commit()
    db.refresh(loan)
    logger.info(
        "return_book: loan_id=%d returned (book_id=%d, member_id=%d)",
        loan_id,
        loan.book_id,
        loan.member_id,
    )
    return loan
