from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.security import verify_jwt_token
from app.db.database import get_db
from app.db.models import User

# This tells Swagger UI to just show a simple "Token" input box
security = HTTPBearer()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)) -> User:
    """
    Dependency that intercepts the request, validates the JWT token, 
    and returns the authenticated User record from the database.
    """
    # Extract the raw token string
    token = credentials.credentials
    
    # 1. Decode the token
    payload = verify_jwt_token(token)
    
    # 2. Extract the user ID (assuming the payload stores it as 'sub' or 'email')
    user_id_or_email = payload.get("sub") or payload.get("email")
    if not user_id_or_email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # 3. Fetch the user from the database
    user = db.query(User).filter(
        (User.id == user_id_or_email) | (User.email == user_id_or_email)
    ).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found in the database."
        )
        
    return user