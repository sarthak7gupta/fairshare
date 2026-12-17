from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.rate_limit import rate_limit
from app.core.security import create_access_token, get_password_hash, verify_password
from app.db.session import get_db
from app.models import User
from app.schemas.user import LoginRequest, Token, UserCreate, UserOut, UserUpdate
from app.services.friends import list_friend_users

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/register", response_model=Token, dependencies=[Depends(rate_limit(max_requests=10, window_seconds=60, key_prefix="signup"))])
async def register(req: UserCreate, db: Annotated[AsyncSession, Depends(get_db)]):
    if not req.email:
        raise HTTPException(status_code=400, detail="Email is required for registration")
    
    stmt = select(User).where(User.email == req.email)
    res = await db.execute(stmt)
    if res.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email is already registered")

    if not req.password:
        raise HTTPException(status_code=400, detail="Password is required")

    username = req.username
    if username:
        taken = await db.execute(select(User).where(User.username == username))
        if taken.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Username is already taken")

    user = User(
        name=req.name,
        email=req.email,
        hashed_password=get_password_hash(req.password),
        upi_id=req.upi_id,
        username=username,
        is_ghost=False,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token(user.id)
    return Token(access_token=token, user=UserOut.model_validate(user))

@router.post("/login", response_model=Token, dependencies=[Depends(rate_limit(max_requests=15, window_seconds=60, key_prefix="login"))])
async def login(req: LoginRequest, db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = select(User).where(User.email == req.email)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()
    if not user or not user.hashed_password or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    token = create_access_token(user.id)
    return Token(access_token=token, user=UserOut.model_validate(user))

@router.post("/token", response_model=Token)
async def login_for_access_token(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = select(User).where(User.email == form_data.username)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()
    if not user or not user.hashed_password or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    token = create_access_token(user.id)
    return Token(access_token=token, user=UserOut.model_validate(user))

@router.get("/me", response_model=UserOut)
async def get_me(current_user: Annotated[User, Depends(get_current_user)]):
    return current_user

@router.patch("/me", response_model=UserOut)
async def update_me(
    req: UserUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    if current_user.is_ghost:
        raise HTTPException(status_code=400, detail="Ghost accounts cannot update profile")
    data = req.model_dump(exclude_unset=True)
    if "username" in data and data["username"] is not None:
        taken = await db.execute(
            select(User).where(User.username == data["username"], User.id != current_user.id)
        )
        if taken.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Username is already taken")
    for key, value in data.items():
        setattr(current_user, key, value)
    await db.commit()
    await db.refresh(current_user)
    return current_user

@router.get("/users", response_model=List[UserOut])
async def list_users(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = select(User).order_by(User.name)
    res = await db.execute(stmt)
    return res.scalars().all()


@router.get("/friends", response_model=List[UserOut])
async def list_friends(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    return await list_friend_users(db, current_user.id)


@router.get("/lookup", response_model=UserOut | None)
async def lookup_user(
    q: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    needle = q.strip().lower()
    if len(needle) < 2:
        return None
    stmt = select(User).where(
        User.is_ghost == False,
        User.id != current_user.id,
        or_(
            User.username == needle,
            User.email == needle,
        ),
    )
    res = await db.execute(stmt)
    return res.scalar_one_or_none()
