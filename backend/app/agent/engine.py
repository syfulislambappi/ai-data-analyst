import os
import getpass
from dotenv import load_dotenv
import pandas as pd
from uuid import UUID
from sqlalchemy.orm import Session
from langchain_openrouter import ChatOpenRouter
from langchain_experimental.agents.agent_toolkits import create_pandas_dataframe_agent
from app.agent.memory import get_formatted_chat_history
from app.agent.prompts import AGENT_SYSTEM_PREFIX
from app.services.storage import load_df_from_spaces 

# 1. UPDATED IMPORTS: Notice we import the "get_" wrapper functions now!
from app.agent.tools.dashboard_tool import dashboard_tool
from app.agent.tools.pdf_tool import get_pdf_tool
from app.agent.tools.excel_tool import get_excel_tool

load_dotenv()

if not os.getenv("OPENROUTER_API_KEY"):
    os.environ["OPENROUTER_API_KEY"] = getpass.getpass("Enter your OpenRouter API key: ")

async def run_pandas_agent(user_query: str, file_url: str, conversation_id: UUID, user_id: UUID, db: Session) -> str:
    """
    Loads the user's data, initializes the LangChain agent with memory and tools, 
    and executes the user's analytical query.
    """
    # 1. Load the data
    try:
        df = load_df_from_spaces(file_url)
    except Exception as e:
        return f"Error securely loading data from storage: {str(e)}"

    # 2. Fetch the conversation history for context (ignoring the last message)
    chat_history = get_formatted_chat_history(db, conversation_id, user_id)
    past_messages = chat_history[:-1] if chat_history else []

    # 3. Initialize the highly capable LLM for tool calling
    llm = ChatOpenRouter(
        model="openrouter/free",
        temperature=0,
        max_retries=2,
    )

    # --- THIS IS THE NEW PART ---
    # 4. Inject the user_id and db session into our tools to "activate" them
    pdf_tool = get_pdf_tool(user_id, db)
    excel_tool = get_excel_tool(user_id, db)
    # ----------------------------

    # 5. Create the LangChain Pandas Agent
    agent = create_pandas_dataframe_agent(
        llm,
        df,
        verbose=True, 
        agent_type="openai-tools",
        prefix=AGENT_SYSTEM_PREFIX,
        # 6. Pass the "activated" tools to the AI
        extra_tools=[dashboard_tool, pdf_tool, excel_tool], 
        allow_dangerous_code=True,
        handle_parsing_errors=True # Safety net for tool formatting errors
    )

    # 7. Inject history into the prompt and execute
    history_text = "\n".join([f"{msg.type.upper()}: {msg.content}" for msg in past_messages])
    full_prompt = f"Chat History Context:\n{history_text}\n\nCurrent User Question: {user_query}" if history_text else user_query

    try:
        response = agent.invoke({"input": full_prompt})
        output = response.get("output", "")
        
        # Catch silent blank failures so the frontend doesn't render an empty box
        if not output or str(output).strip() == "":
            return "I understood the request, but the underlying AI model failed to format the tool correctly. Could you try asking in a slightly different way?"
            
        return output
        
    except Exception as e:
        return f"The AI encountered an error during analysis: {str(e)}"