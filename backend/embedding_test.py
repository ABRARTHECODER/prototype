
import requests

url = "http://localhost:11434/api/embed"

payload = {
    "model": "nomic-embed-text",
    "input": "RecallX remembers important information from old documents."
}

response = requests.post(url, json=payload)
response.raise_for_status()

data = response.json()
embedding = data["embeddings"][0]

print("Nomic embedding generated successfully!")
print("Vector dimensions:", len(embedding))
print("First 5 values:", embedding[:5])
