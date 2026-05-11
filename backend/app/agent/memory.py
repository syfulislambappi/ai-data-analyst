from uuid import UUID
from sqlalchemy.orm import Session
from langchain_core.messages import HumanMessage, AIMessage
from app.db.models import Message, MessageRole

def get_formatted_chat_history(db: Session, conversation_id: UUID, user_id: UUID) -> list:
    """
    Fetches the last 20 messages for a specific conversation to prevent token overflow.
    Formats them into LangChain message objects.
    """
    # 1. Query the last 20 messages, ordered by newest first
    # Notice we strictly filter by user_id for multi-tenant security
    recent_messages = db.query(Message).filter(
        Message.conversation_id == conversation_id,
        Message.user_id == user_id
    ).order_by(Message.created_at.desc()).limit(21).all()

    # 2. Reverse the array so the LLM reads them in chronological order (oldest to newest)
    chronological_messages = list(reversed(recent_messages))

    # 3. Format into LangChain message types
    langchain_history = []
    for msg in chronological_messages:
        if msg.role == MessageRole.user:
            langchain_history.append(HumanMessage(content=msg.content))
        elif msg.role == MessageRole.ai:
            langchain_history.append(AIMessage(content=msg.content))

    return langchain_history