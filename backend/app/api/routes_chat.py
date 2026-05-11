import traceback
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, File, Conversation, Message, MessageRole
from app.api.dependencies import get_current_user
# We will create this agent engine in the next step!
from app.agent.engine import run_pandas_agent 

router = APIRouter(prefix="/chat", tags=["Chat"])

# Pydantic schema for the incoming request body
class ChatRequest(BaseModel):
    file_id: UUID
    message: str
    conversation_id: UUID | None = None  # Optional: None means it's a new conversation

@router.post("/")
async def chat_with_data(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Receives a user question, verifies permissions, saves the message, 
    and triggers the LangChain Pandas agent.
    """
    # 1. Verify the file exists and belongs to the current user
    file_record = db.query(File).filter(
        File.id == request.file_id, 
        File.user_id == current_user.id
    ).first()
    
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found or you do not have permission to access it."
        )

    # 2. Handle the Conversation Record
    if request.conversation_id:
        # Check if conversation exists and belongs to user
        conversation = db.query(Conversation).filter(
            Conversation.id == request.conversation_id,
            Conversation.user_id == current_user.id
        ).first()
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    else:
        # Create a new conversation
        conversation = Conversation(
            user_id=current_user.id,
            title=request.message[:50] + "..." # Use the first 50 chars as title
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    # 3. Save the User's message to the database
    user_msg = Message(
        conversation_id=conversation.id,
        user_id=current_user.id,
        role=MessageRole.user,
        content=request.message
    )
    db.add(user_msg)
    db.commit()

    # 4. Execute the AI Agent (We will build this logic next)
    try:
        ai_response_text = await run_pandas_agent(
            user_query=request.message,
            file_url=file_record.storage_url,
            conversation_id=conversation.id,
            user_id=current_user.id,
            db=db
        )
    except Exception as e:
        # --- NEW DEBUGGER: This forces Python to print the exact crash log! ---
        print("\n🚨 --- FATAL AI AGENT CRASH --- 🚨")
        traceback.print_exc() 
        print("🚨 ---------------------------- 🚨\n")
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"AI Agent encountered an error: {str(e)}"
        )

    # 5. Save the AI's response to the database
    ai_msg = Message(
        conversation_id=conversation.id,
        user_id=current_user.id,
        role=MessageRole.ai,
        content=ai_response_text
    )
    db.add(ai_msg)
    db.commit()

    # 6. Return the data to the frontend
    return {
        "conversation_id": conversation.id,
        "response": ai_response_text
    }

@router.get("/{conversation_id}/messages")
def get_conversation_history(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Fetches all messages for a specific conversation from the database."""
    
    # 1. Verify the conversation exists and belongs to this user
    conversation = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id
    ).first()
    
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    # 2. Fetch all messages in chronological order
    messages = db.query(Message).filter(
        Message.conversation_id == conversation_id
    ).order_by(Message.created_at.asc()).all()

    # 3. Format them exactly how your React frontend expects them!
    formatted_messages = []
    for msg in messages:
        formatted_messages.append({
            "role": "user" if msg.role.value == "user" else "assistant",
            "content": msg.content
        })

    return formatted_messages