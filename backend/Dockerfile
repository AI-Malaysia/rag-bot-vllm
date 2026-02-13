FROM python:3.11-slim

WORKDIR /app

# Install system dependencies if needed (e.g. for building some python packages)
RUN apt-get update && apt-get install -y \
    gcc \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1

COPY requirements.txt .
# Add uvicorn and python-multipart individually as they might be missing or useful
RUN pip install --no-cache-dir -r requirements.txt uvicorn python-multipart

COPY . .

# Expose port (must match main.py)
EXPOSE 8888

# Run the app
CMD ["python", "main.py"]
