import requests
import os

BASE = "http://127.0.0.1:8000/api/projects"


def main():
    print("Creating project...")
    r = requests.post(BASE, json={"name": "Smoke Test Project"})
    r.raise_for_status()
    proj = r.json()
    pid = proj["id"]
    print("Project id:", pid)

    # Upload template
    tpl_path = os.path.join(os.path.dirname(__file__), "..", "templates", "sample-certificate.png")
    tpl_path = os.path.abspath(tpl_path)
    print("Uploading template:", tpl_path)
    with open(tpl_path, "rb") as f:
        r = requests.post(f"{BASE}/{pid}/template", files={"file": ("sample.png", f, "image/png")})
    r.raise_for_status()
    print("Template uploaded")

    # Upload CSV
    csv_path = os.path.join(os.path.dirname(__file__), "..", "sample-data", "participants.csv")
    csv_path = os.path.abspath(csv_path)
    print("Uploading CSV:", csv_path)
    with open(csv_path, "rb") as f:
        r = requests.post(f"{BASE}/{pid}/csv", files={"file": ("participants.csv", f, "text/csv")})
    r.raise_for_status()
    print("CSV uploaded")

    # Preview first row
    print("Fetching preview for row 0")
    r = requests.get(f"{BASE}/{pid}/preview/0")
    r.raise_for_status()
    with open("smoke_preview.png", "wb") as out:
        out.write(r.content)
    print("Saved smoke_preview.png")

    # Generate ZIP of PNGs
    print("Starting generation (zip_png)")
    r = requests.post(f"{BASE}/{pid}/generate", json={"format": "zip_png"})
    r.raise_for_status()
    job = r.json()
    print("Generation job:", job)

    # Download result
    if job.get("download_path"):
        # Use the dedicated download endpoint which sets proper headers
        dl_url = f"http://127.0.0.1:8000/api/projects/{pid}/generate/{job['job_id']}/download"
        print("Downloading", dl_url)
        rr = requests.get(dl_url)
        rr.raise_for_status()
        with open("smoke_output.zip", "wb") as out:
            out.write(rr.content)
        print("Saved smoke_output.zip")
    else:
        print("No download_path returned; job might have produced single files")


if __name__ == "__main__":
    main()
