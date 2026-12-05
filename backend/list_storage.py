
import os
from dotenv import load_dotenv
from supabase import create_client

# Load credentials
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SECRET_KEY")

# Connect to Supabase
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

BUCKET_NAME = "recallx-documents"

try:
    # List files in the Storage bucket
    files = supabase.storage.from_(BUCKET_NAME).list()

    print("Connected to RecallX Storage!")
    print("\nUploaded files:")

    for file in files:
        print(file["name"])

    print(f"\nTotal files found: {len(files)}")

except Exception as error:
    print("Storage connection failed:", error)
