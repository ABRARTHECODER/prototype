
import requests

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "llama3.2:3b"


def generate_answer(question, retrieved_chunks):

    context = ""

    for index, item in enumerate(retrieved_chunks, start=1):
        context += f"""
Source {index}: {item['filename']}
Content:
{item['content']}
"""

    prompt = f"""
You are RecallX, an organizational memory assistant.

Answer the user's question using ONLY the provided document context.

Instructions:
1. Give a clear and useful answer.
2. Do not invent facts.
3. If the documents do not contain the answer, say so.
4. Mention the source filenames supporting your answer.
5. Explain relevant historical solutions or decisions when available.

DOCUMENT CONTEXT:
{context}

USER QUESTION:
{question}
"""

    response = requests.post(
        OLLAMA_URL,
        json={
            "model": MODEL,
            "messages": [
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "stream": False
        },
        timeout=180
    )

    response.raise_for_status()

    return response.json()["message"]["content"]
