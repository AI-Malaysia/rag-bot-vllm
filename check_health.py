import requests
import time
import sys

def check_service(name, url):
    print(f"Checking {name} at {url}...")
    try:
        resp = requests.get(url)
        if resp.status_code == 200:
            print(f"✅ {name} is UP")
            return True
        else:
            print(f"❌ {name} returned status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ {name} is DOWN ({e})")
        return False

def main():
    services = [
        ("vLLM", "http://localhost:8001/v1/models"),
        ("ChromaDB", "http://localhost:8000/api/v2/heartbeat"),
        ("Meilisearch", "http://localhost:7700/health"),
        ("Backend", "http://localhost:8888/"),
        ("Frontend", "http://localhost:5173/")
    ]
    
    all_up = True
    for name, url in services:
        if not check_service(name, url):
            all_up = False
            
    if all_up:
        print("\n🚀 All systems operational!")
        sys.exit(0)
    else:
        print("\n⚠️ Some services are down.")
        sys.exit(1)

if __name__ == "__main__":
    main()
