from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app import models, schemas
from app.database import get_db

router = APIRouter(prefix="/books", tags=["Books"])


@router.get("/", response_model=List[schemas.BookResponse])
def list_books(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    search: Optional[str] = Query(None, description="Search by title or author"),
    db: Session = Depends(get_db),
):
    """List all books with optional search and pagination."""
    query = db.query(models.Book)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            models.Book.title.ilike(pattern) | models.Book.author.ilike(pattern)
        )
    return query.order_by(models.Book.title).offset(skip).limit(limit).all()


@router.get("/{book_id}", response_model=schemas.BookResponse)
def get_book(book_id: int, db: Session = Depends(get_db)):
    """Get a single book by ID."""
    book = db.query(models.Book).filter(models.Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    return book


@router.post("/", response_model=schemas.BookResponse, status_code=status.HTTP_201_CREATED)
def create_book(payload: schemas.BookCreate, db: Session = Depends(get_db)):
    """Add a new book to the library."""
    # check duplicate ISBN
    if payload.isbn:
        existing = db.query(models.Book).filter(models.Book.isbn == payload.isbn).first()
        if existing:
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
    return book


@router.put("/{book_id}", response_model=schemas.BookResponse)
def update_book(book_id: int, payload: schemas.BookUpdate, db: Session = Depends(get_db)):
    """Update book details."""
    book = db.query(models.Book).filter(models.Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")

    update_data = payload.model_dump(exclude_unset=True)

    # If total_copies changes, adjust available_copies proportionally
    if "total_copies" in update_data:
        new_total = update_data["total_copies"]
        if new_total < 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="total_copies must be at least 1",
            )
        loaned_out = book.total_copies - book.available_copies
        new_available = new_total - loaned_out
        if new_available < 0:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Cannot reduce total_copies below {loaned_out} (currently on loan)",
            )
        book.available_copies = new_available

    for field, value in update_data.items():
        setattr(book, field, value)

    db.commit()
    db.refresh(book)
    return book


@router.delete("/{book_id}", response_model=schemas.MessageResponse)
def delete_book(book_id: int, db: Session = Depends(get_db)):
    """Delete a book (only if no active loans)."""
    book = db.query(models.Book).filter(models.Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")

    active_loans = (
        db.query(models.Loan)
        .filter(models.Loan.book_id == book_id, models.Loan.is_returned == False)  # noqa: E712
        .count()
    )
    if active_loans > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a book that has active loans",
        )
    db.delete(book)
    db.commit()
    return {"message": f"Book '{book.title}' deleted successfully"}
