# ssnsnuc.certificates — backend
# Plain Python + FastAPI, no database. Storage persists via a mounted
# volume at /app/storage (see docker-compose.yml).

FROM python:3.12-slim

WORKDIR /app

# Keep image lean: only what pip wheels need at runtime. Pillow and
# PyMuPDF ship self-contained manylinux wheels, so no extra system
# image/font libraries are required beyond the fonts we bundle ourselves.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libjpeg62-turbo \
    zlib1g \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --break-system-packages -r requirements.txt

COPY . .

# Storage directories are created automatically on import by app/config.py,
# but pre-creating them here means a fresh bind-mounted volume starts with
# the right layout even before the app's first request.
RUN mkdir -p storage/templates storage/projects storage/generated storage/tmp

EXPOSE 8000

ENV PYTHONUNBUFFERED=1
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
