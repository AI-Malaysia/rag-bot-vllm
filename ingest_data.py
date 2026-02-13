import sys
import os

# Add backend directory to path so we can import pipeline
sys.path.append(os.path.join(os.path.dirname(__file__), 'backend'))

from pipeline import process_pdf
from dotenv import load_dotenv

# Load env from backend directory
env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backend', '.env')
load_dotenv(env_path)

PDF_PATH = "Employee-Handbook-Sample-Malaysia-HR-Forum-v3.pdf"

def main():
    if not os.path.exists(PDF_PATH):
        print(f"Error: File {PDF_PATH} not found.")
        return

    print(f"Starting ingestion of {PDF_PATH}...")
    try:
        result = process_pdf(PDF_PATH)
        print(f"Ingestion Complete: {result}")
    except Exception as e:
        print(f"Ingestion Failed: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    main()
