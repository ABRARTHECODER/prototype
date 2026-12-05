
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from rag_service import search_relevant_chunks
from ollama_service import generate_answer

from supabase import create_client
import os
from dotenv import load_dotenv

load_dotenv()

# Create FastAPI application
app = FastAPI(
    title="RecallX API",
    description="AI-powered organizational memory system",
    version="1.0.0"
)

# Allow your React frontend to communicate with the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173","https://projectrecallx.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Supabase connection
supabase = create_client(
    os.getenv("SUPABASE_URL"),
    os.getenv("SUPABASE_SECRET_KEY")
)


# Request format for asking questions
class QuestionRequest(BaseModel):
    question: str


# Health check
@app.get("/")
def home():
    return {
        "message": "Welcome to RecallX API",
        "status": "running"
    }


# Check backend health
@app.get("/health")
def health():
    return {"status": "healthy"}


# Get uploaded documents
@app.get("/documents")
def get_documents():
    try:
        response = (
            supabase.table("documents")
            .select("id, filename, file_type, status, uploaded_at")
            .order("uploaded_at", desc=True)
            .execute()
        )

        return {
            "total": len(response.data),
            "documents": response.data
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# Ask RecallX a question
@app.post("/ask")
def ask_recallx(request: QuestionRequest):

    if not request.question.strip():
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty"
        )

    try:
        # Retrieve relevant document chunks
        chunks = search_relevant_chunks(
            request.question,
            top_k=5
        )

        if not chunks:
            return {
                "question": request.question,
                "answer": "I could not find relevant information in the uploaded documents.",
                "sources": []
            }

        # Generate answer using Llama
        answer = generate_answer(
            request.question,
            chunks
        )

        # Return answer and source references
        sources = [
            {
                "filename": item["filename"],
                "similarity": item["similarity"]
            }
            for item in chunks
        ]

        return {
            "question": request.question,
            "answer": answer,
            "sources": sources
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
