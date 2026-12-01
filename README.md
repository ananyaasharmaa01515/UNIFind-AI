# UNIFind AI — Flask + SQLite + Semantic Text Matching

This version keeps the existing UNIFind AI frontend and adds a real local Flask backend.

## Included
- Existing HTML/CSS/JavaScript interface and Spatial Match Engine UI
- Flask backend serving the website and API
- SQLite database (`unifind.db`) for accounts and item reports
- Server-side password hashing and session cookies
- Pretrained Sentence Transformers model (`all-MiniLM-L6-v2`) for meaning-based text similarity
- Image upload endpoint and existing image-preview support (images are stored with reports)

## Important AI limitation
The semantic text model is pretrained; it is not newly trained on LPU data. It compares the meaning of a search description with stored report descriptions. If the model cannot load, the API clearly reports that it used a keyword fallback instead. This version stores item photos but does **not yet run a trained image-recognition/CLIP model** over them. Do not present image recognition as implemented.

## Requirements
- Windows 10/11
- Python 3.10 or 3.11 recommended
- Internet connection for the first installation/model download

## Run on Windows
1. Extract this ZIP.
2. Open the `UNIFIND_AI` folder in VS Code.
3. Open Terminal → New Terminal.
4. Create a virtual environment:
   ```powershell
   py -m venv .venv
   ```
5. Activate it:
   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```
   If PowerShell blocks activation, use Command Prompt terminal and run:
   ```cmd
   .venv\Scripts\activate.bat
   ```
6. Install packages:
   ```powershell
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   ```
7. Start the server:
   ```powershell
   python app.py
   ```
8. Open **http://127.0.0.1:5000** in your browser. Do not open `index.html` directly and do not use Live Server; the backend must be running.

The first semantic search may take longer because Sentence Transformers downloads its pretrained model. Keep the terminal open while using the website.

## Database
The SQLite database is created automatically as `unifind.db` the first time the server starts. Existing sample items in the browser are copied into the server database the first time a signed-in user opens the dashboard with an empty database. New reports and status changes are saved to SQLite.

## Reset demo data
Stop the server, close the browser tab, and delete `unifind.db` to reset server-side accounts and reports. Do not delete it while the app is running.

## Prototype/security notes
This is a local academic prototype, not a production deployment. Use a demo password, not a password used elsewhere. Before public deployment, set a strong random `UNIFIND_SECRET`, enable HTTPS, add rate limiting and CSRF protection, validate uploaded images more strictly, and configure persistent secure storage. Registration numbers are not verified against LPU systems.


## Matching engine note
This Windows-friendly build uses a pure-Python, synonym-aware relevance matcher. It does not import Sentence Transformers, SciPy, scikit-learn, or PyTorch, so it avoids the blocked SciPy DLL shown on some Windows devices. It is not a trained AI model; it is a local rule-based matching engine. A genuinely trained semantic model would require a supported runtime or an approved hosted model service.


## Deploy to GitHub and Render

### GitHub
1. Create a repository named `UNIFind-AI`.
2. Upload the **contents** of this `UNIFIND_AI` folder (not the ZIP file).
3. Do not upload `.venv`, `unifind.db`, or uploaded student images. `.gitignore` excludes these local files.

### Render
1. Create a Render account and connect the GitHub repository.
2. Choose **New → Web Service** and select this repository.
3. Set:
   - Build command: `pip install -r requirements.txt`
   - Start command: `gunicorn app:app --bind 0.0.0.0:$PORT`
4. Add an environment variable named `UNIFIND_SECRET` with a long random value (Render's `render.yaml` can generate one).
5. Deploy and open the `onrender.com` URL provided by Render.

### Hosting limitations
This project currently uses a local SQLite database and local `uploads/` folder. On typical free web hosting, local files may be temporary and can be lost when the service restarts or redeploys. Do not use real student personal information for a public demo. For persistent public use, migrate to a managed database and persistent object/file storage.

### Matching engine accuracy
This Windows-compatible build uses a pure-Python synonym-aware relevance matcher. It is not a trained machine-learning model. It does not currently perform image recognition; uploaded images are stored only.
