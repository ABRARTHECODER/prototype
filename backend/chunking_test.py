
def split_into_chunks(text, chunk_size=200, overlap=40):
    words = text.split()
    chunks = []

    start = 0

    while start < len(words):
        end = start + chunk_size

        chunk = " ".join(words[start:end])
        chunks.append(chunk)

        if end >= len(words):
            break

        start += chunk_size - overlap

    return chunks


# Sample document text
sample_text = """
RecallX is an organizational memory system.
It stores historical decisions, incidents and solutions.
Teams can retrieve old knowledge to solve new problems.
""" * 30

chunks = split_into_chunks(sample_text)

print("Total chunks:", len(chunks))

for index, chunk in enumerate(chunks[:3]):
    print(f"\nChunk {index + 1}:")
    print(chunk[:200])
