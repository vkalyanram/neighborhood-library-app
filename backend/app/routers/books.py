from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app import schemas
from app.database import get_db
from app.services import book_service

router = APIRouter(prefix="/books", tags=["Books"])


@router.get("/", response_model=List[schemas.BookResponse])
def list_books(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    search: Optional[str] = Query(None, description="Search by title or author"),
    db: Session = Depends(get_db),
):
    """List all books with optional search and pagination."""
    return book_service.list_books(db, search=search, skip=skip, limit=limit)


@router.get("/{book_id}", response_model=schemas.BookResponse)
def get_book(book_id: int, db: Session = Depends(get_db)):
    """Get a single book by ID."""
    return book_service.get_book_or_404(db, book_id)


@router.post("/", response_model=schemas.BookResponse, status_code=status.HTTP_201_CREATED)
def create_book(payload: schemas.BookCreate, db: Session = Depends(get_db)):
    """Add a new book to the library."""
    return book_service.create_book(db, payload)


@router.put("/{book_id}", response_model=schemas.BookResponse)
def update_book(book_id: int, payload: schemas.BookUpdate, db: Session = Depends(get_db)):
    """Update book details."""
    return book_service.update_book(db, book_id, payload)


@router.delete("/{book_id}", response_model=schemas.MessageResponse)
def delete_book(book_id: int, db: Session = Depends(get_db)):
    """Delete a book (only if no active loans)."""
    title = book_service.delete_book(db, book_id)
    return {"message": f"Book '{title}' deleted successfully"}
