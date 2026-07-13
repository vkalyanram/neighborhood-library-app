from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator, ConfigDict


# ── Book Schemas ──────────────────────────────────────────────────────────────

class BookBase(BaseModel):
    title: str
    author: str
    isbn: Optional[str] = None
    genre: Optional[str] = None
    description: Optional[str] = None
    total_copies: int = 1


class BookCreate(BookBase):
    @field_validator("title", "author")
    @classmethod
    def not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Field cannot be empty or whitespace")
        if len(v) > 255:
            raise ValueError("Field cannot exceed 255 characters")
        return v

    @field_validator("isbn")
    @classmethod
    def valid_isbn(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        if not v:
            return None
        # Allow ISBN-10 (10 chars) and ISBN-13 (13 chars), digits + optional hyphens
        digits = v.replace("-", "").replace(" ", "")
        if not digits.isdigit() or len(digits) not in (10, 13):
            raise ValueError("ISBN must be a valid 10- or 13-digit number")
        return v

    @field_validator("total_copies")
    @classmethod
    def total_copies_positive(cls, v: int) -> int:
        if v < 1:
            raise ValueError("total_copies must be at least 1")
        if v > 9999:
            raise ValueError("total_copies cannot exceed 9999")
        return v


class BookUpdate(BaseModel):
    title: Optional[str] = None
    author: Optional[str] = None
    isbn: Optional[str] = None
    genre: Optional[str] = None
    description: Optional[str] = None
    total_copies: Optional[int] = None

    @field_validator("title", "author")
    @classmethod
    def not_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if not v:
                raise ValueError("Field cannot be empty or whitespace")
            if len(v) > 255:
                raise ValueError("Field cannot exceed 255 characters")
        return v

    @field_validator("total_copies")
    @classmethod
    def total_copies_positive(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 1:
            raise ValueError("total_copies must be at least 1")
        return v


class BookResponse(BookBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    available_copies: int
    created_at: datetime
    updated_at: datetime


# ── Member Schemas ────────────────────────────────────────────────────────────

class MemberBase(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None


class MemberCreate(MemberBase):
    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name cannot be empty or whitespace")
        if len(v) > 255:
            raise ValueError("Name cannot exceed 255 characters")
        return v

    @field_validator("phone")
    @classmethod
    def valid_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        if not v:
            return None
        # Basic check: allow digits, spaces, +, -, (, )
        allowed = set("0123456789 +-()")
        if not all(c in allowed for c in v):
            raise ValueError("Phone number contains invalid characters")
        if len(v) > 30:
            raise ValueError("Phone number cannot exceed 30 characters")
        return v


class MemberUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    is_active: Optional[bool] = None

    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if not v:
                raise ValueError("Name cannot be empty or whitespace")
            if len(v) > 255:
                raise ValueError("Name cannot exceed 255 characters")
        return v


class MemberResponse(MemberBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


# ── Loan Schemas ──────────────────────────────────────────────────────────────

class LoanCreate(BaseModel):
    book_id: int
    member_id: int
    due_date: datetime

    @field_validator("book_id", "member_id")
    @classmethod
    def positive_id(cls, v: int) -> int:
        if v < 1:
            raise ValueError("ID must be a positive integer")
        return v


class LoanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    book_id: int
    member_id: int
    borrowed_at: datetime
    due_date: datetime
    returned_at: Optional[datetime] = None
    is_returned: bool
    book: BookResponse
    member: MemberResponse


class LoanSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    book_id: int
    member_id: int
    borrowed_at: datetime
    due_date: datetime
    returned_at: Optional[datetime] = None
    is_returned: bool


# ── Generic Response ──────────────────────────────────────────────────────────

class MessageResponse(BaseModel):
    message: str
