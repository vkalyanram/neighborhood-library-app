"""
Book service — all business logic for the books domain.

Routers call these functions and only handle HTTP concerns
(status codes, request/response shapes). No SQLAlchemy queries
live in the routers.
"""

from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.logger import get_logger

logger = get_logger(__name__)


# ── Queries ────────────────────────────────────────────────────────────────


def list_books(
    db: Session,
    *,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[models.Book]:
    """Return books filtered by optional search term, with pagination."""
    query = db.query(models.Book)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            models.Book.title.ilike(pattern) | models.Book.author.ilike(pattern)
        )
    books = query.order_by(models.Book.title).offset(skip).limit(limit).all()
    logger.debug("list_books: returned %d records (search=%r)", len(books), search)
    return books


def get_book_or_404(db: Session, book_id: int) -> models.Book:
    """Fetch a book by PK or raise 404."""
    book = db.query(models.Book).filter(models.Book.id == book_id).first()
    if not book:
        logger.warning("get_book_or_404: book_id=%d not found", book_id)
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    return book


# ── Commands ───────────────────────────────────────────────────────────────


def create_book(db: Session, payload: schemas.BookCreate) -> models.Book:
    """Create a new book record. Raises 409 on duplicate ISBN."""
    if payload.isbn:
        existing = db.query(models.Book).filter(models.Book.isbn == payload.isbn).first()
        if existing:
            logger.warning("create_book: duplicate ISBN %r", payload.isbn)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A book with ISBN '{payload.isbn}' already exists",
            )

    book = models.Book(
        **payload.model_dump(),
        available_copies=payload.total_copies,
    )
    db.add(book)
    db.commit()
    db.refresh(book)
    logger.info("create_book: created book_id=%d title=%r", book.id, book.title)
    return book


def update_book(db: Session, book_id: int, payload: schemas.BookUpdate) -> models.Book:
    """
    Update book fields. Adjusts available_copies proportionally when
    total_copies changes. Raises 422 if the new total would be lower than
    the number currently on loan.
    """
    book = get_book_or_404(db, book_id)
    update_data = payload.model_dump(exclude_unset=True)

    if "total_copies" in update_data:
        new_total = update_data["total_copies"]
        loaned_out = book.total_copies - book.available_copies
        new_available = new_total - loaned_out
        if new_available < 0:
            logger.warning(
                "update_book: book_id=%d — cannot reduce total_copies below %d (on loan)",
                book_id,
                loaned_out,
            )
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Cannot reduce total_copies below {loaned_out} (currently on loan)",
            )
        book.available_copies = new_available

    for field, value in update_data.items():
        setattr(book, field, value)

    db.commit()
    db.refresh(book)
    logger.info("update_book: updated book_id=%d", book_id)
    return book


def delete_book(db: Session, book_id: int) -> str:
    """
    Delete a book. Raises 409 if there are active (unreturned) loans.
    Returns the book title for the success message.
    """
    book = get_book_or_404(db, book_id)

    active_loans = (
        db.query(models.Loan)
        .filter(models.Loan.book_id == book_id, models.Loan.is_returned == False)  # noqa: E712
        .count()
    )
    if active_loans > 0:
        logger.warning(
            "delete_book: book_id=%d has %d active loan(s)", book_id, active_loans
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a book that has active loans",
        )

    title = book.title
    db.delete(book)
    db.commit()
    logger.info("delete_book: deleted book_id=%d title=%r", book_id, title)
    return title
