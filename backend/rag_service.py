
import os
import requests
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

# Connect to Supabase
supabase = create_client(
    os.getenv("SUPABASE_URL"),
    os.getenv("SUPABASE_SECRET_KEY")
)

OLLAMA_URL = "http://localhost:11434/api/embed"
EMBED_MODEL = "nomic-embed-text"


# Convert the user's question into an embedding
def generate_query_embedding(question):
    response = requests.post(
        OLLAMA_URL,
        json={
            "model": EMBED_MODEL,
            "input": "search_query: " + question
        },
        timeout=120
    )

    response.raise_for_status()

    embedding = response.json()["embeddings"][0]

    if len(embedding) != 768:
        raise ValueError(
            f"Expected 768 dimensions, got {len(embedding)}"
        )

    return embedding


# Search Supabase for relevant document chunks
def search_relevant_chunks(question, top_k=5):

    query_embedding = generate_query_embedding(question)

    response = supabase.rpc(
        "match_documents",
        {
            "query_embedding": query_embedding,
            "match_count": top_k
        }
    ).execute()

    results = response.data

    if not results:
        return []

    # Get document IDs so we can display original filenames
    document_ids = list({
        item["document_id"] for item in results
    })

    documents_response = (
        supabase.table("documents")
        .select("id, filename")
        .in_("id", document_ids)
        .execute()
    )

    filename_map = {
        str(doc["id"]): doc["filename"]
        for doc in documents_response.data
    }

    # Combine retrieved chunks with their source filenames
    retrieved_chunks = []

    for item in results:
        retrieved_chunks.append({
            "content": item["content"],
            "filename": filename_map.get(
                str(item["document_id"]),
                "Unknown document"
            ),
            "similarity": item["similarity"]
        })

    return retrieved_chunks
