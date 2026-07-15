"""
Member service — all business logic for the members domain.
"""

from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.logger import get_logger

logger = get_logger(__name__)


# ── Queries ────────────────────────────────────────────────────────────────


def list_members(
    db: Session,
    *,
    search: Optional[str] = None,
    active_only: bool = False,
    skip: int = 0,
    limit: int = 100,
) -> List[models.Member]:
    """Return members, optionally filtered by search term or active status."""
    query = db.query(models.Member)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            models.Member.name.ilike(pattern) | models.Member.email.ilike(pattern)
        )
    if active_only:
        query = query.filter(models.Member.is_active == True)  # noqa: E712
    members = query.order_by(models.Member.name).offset(skip).limit(limit).all()
    logger.debug("list_members: returned %d records (search=%r)", len(members), search)
    return members


def get_member_or_404(db: Session, member_id: int) -> models.Member:
    """Fetch a member by PK or raise 404."""
    member = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not member:
        logger.warning("get_member_or_404: member_id=%d not found", member_id)
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    return member


def get_member_loans(
    db: Session,
    member_id: int,
    *,
    active_only: bool = False,
) -> List[models.Loan]:
    """Return all loans for a member. Raises 404 if member does not exist."""
    get_member_or_404(db, member_id)
    query = db.query(models.Loan).filter(models.Loan.member_id == member_id)
    if active_only:
        query = query.filter(models.Loan.is_returned == False)  # noqa: E712
    return query.order_by(models.Loan.borrowed_at.desc()).all()


# ── Commands ───────────────────────────────────────────────────────────────


def create_member(db: Session, payload: schemas.MemberCreate) -> models.Member:
    """Register a new member. Raises 409 on duplicate email."""
    existing = db.query(models.Member).filter(models.Member.email == payload.email).first()
    if existing:
        logger.warning("create_member: duplicate email %r", payload.email)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A member with email '{payload.email}' already exists",
        )
    member = models.Member(**payload.model_dump())
    db.add(member)
    db.commit()
    db.refresh(member)
    logger.info("create_member: created member_id=%d email=%r", member.id, member.email)
    return member


def update_member(db: Session, member_id: int, payload: schemas.MemberUpdate) -> models.Member:
    """Update member fields. Raises 409 if the new email is already in use."""
    member = get_member_or_404(db, member_id)
    update_data = payload.model_dump(exclude_unset=True)

    if "email" in update_data and update_data["email"] != member.email:
        clash = (
            db.query(models.Member)
            .filter(models.Member.email == update_data["email"])
            .first()
        )
        if clash:
            logger.warning(
                "update_member: email %r already in use", update_data["email"]
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Email '{update_data['email']}' is already in use",
            )

    for field, value in update_data.items():
        setattr(member, field, value)

    db.commit()
    db.refresh(member)
    logger.info("update_member: updated member_id=%d", member_id)
    return member


def delete_member(db: Session, member_id: int) -> str:
    """
    Delete a member. Raises 409 if the member has active loans.
    Returns the member name for the success message.
    """
    member = get_member_or_404(db, member_id)

    active_loans = (
        db.query(models.Loan)
        .filter(models.Loan.member_id == member_id, models.Loan.is_returned == False)  # noqa: E712
        .count()
    )
    if active_loans > 0:
        logger.warning(
            "delete_member: member_id=%d has %d active loan(s)", member_id, active_loans
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a member who has active loans",
        )

    name = member.name
    db.delete(member)
    db.commit()
    logger.info("delete_member: deleted member_id=%d name=%r", member_id, name)
    return name
