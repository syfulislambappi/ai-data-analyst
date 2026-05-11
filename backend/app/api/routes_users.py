import os
import jwt
from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.db.database import get_db
from app.db.models import User

router = APIRouter()

class UserCreate(BaseModel):
    name: str
    email: str
    password: str 

class UserVerify(BaseModel):
    email: str
    password: str


class PasswordUpdate(BaseModel):
    old_password: str
    new_password: str

@router.post("/users/register", status_code=status.HTTP_201_CREATED)
def register_user(user_in: UserCreate, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="A user with this email already exists."
        )
    
    # FIX #1: We are now actually saving the password to the database!
    new_user = User(
        name=user_in.name,
        email=user_in.email,
        password=user_in.password # <-- Added this line
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return {
        "message": "Account created successfully", 
        "user_id": str(new_user.id),
        "email": new_user.email
    }

@router.post("/users/verify", status_code=status.HTTP_200_OK)
def verify_user(credentials: UserVerify, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == credentials.email).first()
    
    # If user doesn't exist, reject
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )
    
    # FIX #2: We are now checking if the passwords match!
    if user.password != credentials.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )
    
    return {
        "id": str(user.id),
        "name": user.name,
        "email": user.email
    }

# 2. Create the secure PUT route
@router.put("/users/password")
def update_password(
    passwords: PasswordUpdate,
    authorization: str = Header(None),
    db: Session = Depends(get_db)
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token."
        )
    
    # FIX #1: Safely extract the token string (avoiding Python lists completely)
    token = authorization.replace("Bearer ", "").strip()
    
    SECRET_KEY = os.getenv("SECRET_KEY", "your-super-secret-key-from-nextjs")
    
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        user_id_str = payload.get("sub") 
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Token Error: {str(e)}")

    # FIX #2: Remove int() conversion since your database uses UUID strings!
    user = db.query(User).filter(User.id == user_id_str).first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
        
    if user.password != passwords.old_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Incorrect current password."
        )
        
    user.password = passwords.new_password
    db.commit()
    
    return {"message": "Password successfully updated."}