
from rag_service import search_relevant_chunks
from ollama_service import generate_answer

question = "Have we experienced similar alert or notification problems before? What was the issue?"

print("Question:", question)

print("\nSearching RecallX knowledge base...")

chunks = search_relevant_chunks(question, top_k=5)

if not chunks:
    print("No relevant documents found.")

else:
    print("\nGenerating answer using Llama 3.2...\n")

    answer = generate_answer(question, chunks)

    print("=" * 60)
    print("RECALLX ANSWER")
    print("=" * 60)

    print(answer)
