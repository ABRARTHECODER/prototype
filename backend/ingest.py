
import os
import requests
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

# Supabase connection
supabase = create_client(
    os.getenv("SUPABASE_URL"),
    os.getenv("SUPABASE_SECRET_KEY")
)

BUCKET = "recallx-documents"
OLLAMA_EMBED_URL = "http://localhost:11434/api/embed"
EMBED_MODEL = "nomic-embed-text"

# Split text into overlapping chunks
def split_into_chunks(text, chunk_size=200, overlap=40):
    words = text.split()
    chunks = []

    start = 0

    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])

        if chunk.strip():
            chunks.append(chunk)

        if end >= len(words):
            break

        start += chunk_size - overlap

    return chunks


# Generate an embedding using Nomic
def generate_embedding(text):
    response = requests.post(
        OLLAMA_EMBED_URL,
        json={
            "model": EMBED_MODEL,
            "input": "search_document: " + text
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


# Process one document
def process_document(filename):
    print(f"\nProcessing: {filename}")

    # Download file from Supabase Storage
    file_bytes = (
        supabase.storage
        .from_(BUCKET)
        .download(filename)
    )

    content = file_bytes.decode("utf-8")

    if not content.strip():
        raise ValueError("Document is empty")

    # Check if document already exists
    existing = (
        supabase.table("documents")
        .select("id")
        .eq("filename", filename)
        .execute()
    )

    if existing.data:
        print("Already processed. Skipping.")
        return

    # Create document record
    document_result = (
        supabase.table("documents")
        .insert({
            "filename": filename,
            "storage_path": filename,
            "file_type": "md",
            "file_size": len(file_bytes),
            "status": "processing"
        })
        .execute()
    )

    document_id = document_result.data[0]["id"]

    try:
        chunks = split_into_chunks(content)

        print(f"Created {len(chunks)} chunks")

        # Generate embeddings and save chunks in batches
        batch = []

        for index, chunk in enumerate(chunks):
            embedding = generate_embedding(chunk)

            batch.append({
                "document_id": document_id,
                "content": chunk,
                "chunk_index": index,
                "embedding": embedding
            })

            if len(batch) >= 20:
                supabase.table(
                    "document_chunks"
                ).insert(batch).execute()

                batch = []

        if batch:
            supabase.table(
                "document_chunks"
            ).insert(batch).execute()

        # Mark document as completed
        supabase.table("documents").update({
            "status": "completed"
        }).eq("id", document_id).execute()

        print(f"Successfully processed: {filename}")

    except Exception:
        # Mark failed document for easier troubleshooting
        supabase.table("documents").update({
            "status": "failed"
        }).eq("id", document_id).execute()

        raise


# Main ingestion process
def main():
    files = (
        supabase.storage
        .from_(BUCKET)
        .list()
    )

    markdown_files = [
        file["name"]
        for file in files
        if file["name"].lower().endswith(".md")
    ]

    print(f"Found {len(markdown_files)} Markdown documents")

    for filename in markdown_files:
        try:
            process_document(filename)
        except Exception as error:
            print(f"Failed: {filename}")
            print("Reason:", error)

    print("\nIngestion process finished!")


if __name__ == "__main__":
    main()
