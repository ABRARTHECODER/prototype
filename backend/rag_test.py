
from rag_service import search_relevant_chunks

question = "What happened during the Beacon month-end freeze?"

print("Question:", question)
print("\nSearching RecallX knowledge base...\n")

results = search_relevant_chunks(question, top_k=5)

if not results:
    print("No relevant documents found.")

else:
    for index, item in enumerate(results, start=1):
        print(f"\nResult {index}")
        print("Source:", item["filename"])
        print("Similarity:", item["similarity"])
        print("Content:")
        print(item["content"])
        print("-" * 50)
