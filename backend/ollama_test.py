
import requests

OLLAMA_URL = "http://localhost:11434/api/tags"

try:
    response = requests.get(OLLAMA_URL, timeout=10)
    response.raise_for_status()

    models = response.json()["models"]

    print("Connected to Ollama successfully!")

    for model in models:
        print(model["name"])

except requests.RequestException as error:
    print("Ollama connection failed:", error)
