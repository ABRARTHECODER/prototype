
import requests

url = "http://localhost:11434/api/chat"

payload = {
    "model": "llama3.2:3b",
    "messages": [
        {
            "role": "user",
            "content": "Explain what organizational memory means in two sentences."
        }
    ],
    "stream": False
}

response = requests.post(url, json=payload, timeout=120)
response.raise_for_status()

data = response.json()

print("Llama 3.2 responded successfully!")
print("\nAI Answer:")
print(data["message"]["content"])
