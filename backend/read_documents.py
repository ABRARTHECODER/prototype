
import os
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

supabase = create_client(
    os.getenv("SUPABASE_URL"),
    os.getenv("SUPABASE_SECRET_KEY")
)

BUCKET_NAME = "recallx-documents"

try:
    files = supabase.storage.from_(BUCKET_NAME).list()

    for file in files:
        filename = file["name"]

        if not filename.endswith(".md"):
            continue

        # Download the Markdown file
        file_bytes = (
            supabase.storage
            .from_(BUCKET_NAME)
            .download(filename)
        )

        # Convert bytes into readable text
        content = file_bytes.decode("utf-8")

        print("\n" + "=" * 60)
        print("DOCUMENT:", filename)
        print("CHARACTERS:", len(content))
        print("CONTENT PREVIEW:")
        print(content[:400])

    print("\nFinished reading documents!")

except Exception as error:
    print("Error:", error)
