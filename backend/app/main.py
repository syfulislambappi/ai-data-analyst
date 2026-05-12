from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import our database setup and models
from app.db.database import engine
from app.db.models import Base

# Import our routers
from app.api import routes_files, routes_chat, routes_users

# Automatically create all database tables based on our models.py
# (Note: In a massive production app, you'd use a migration tool like Alembic)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AI Data Analyst API",
    description="Agentic Data Analysis engine powered by LangChain and Pandas",
    version="1.0.0"
)

# Set up CORS (Cross-Origin Resource Sharing)
# This is required so your Next.js frontend (running on a different port) can make requests here.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://ai-data-analyst-ten.vercel.app"], # Restrict this to your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Attach our API routes
app.include_router(routes_users.router, prefix="/api")
app.include_router(routes_files.router, prefix="/api")
app.include_router(routes_chat.router, prefix="/api")

@app.get("/")
def health_check():
    """Simple endpoint to verify the server is running."""
    return {"status": "online", "message": "AI Data Analyst Backend is ready!"}