from flask import Flask, request, jsonify, session, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from pathlib import Path
import sqlite3, json, os, uuid

BASE = Path(__file__).resolve().parent
DB = BASE / 'unifind.db'
UPLOADS = BASE / 'uploads'
UPLOADS.mkdir(exist_ok=True)
app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get('UNIFIND_SECRET', 'change-this-development-secret-before-deployment')
app.config['MAX_CONTENT_LENGTH'] = 8 * 1024 * 1024


def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    with db() as con:
        con.execute('''CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, reg_no TEXT UNIQUE NOT NULL, email TEXT, password_hash TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP)''')
        con.execute('''CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_by TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)''')


def current_user():
    uid = session.get('user_id')
    if not uid: return None
    with db() as con:
        row = con.execute('SELECT id,name,reg_no,email FROM users WHERE id=?', (uid,)).fetchone()
    return dict(row) if row else None


def require_user():
    user = current_user()
    if not user: return None, (jsonify({'error':'Please log in again.'}), 401)
    return user, None

@app.route('/')
def home(): return send_from_directory(BASE, 'welcome.html')

@app.route('/<path:name>')
def static_files(name):
    if name.startswith('api/'): return jsonify({'error':'Not found'}), 404
    return send_from_directory(BASE, name)

@app.post('/api/register')
def register():
    d = request.get_json(silent=True) or {}
    name, reg, password = str(d.get('name','')).strip(), str(d.get('regNo','')).strip(), str(d.get('password',''))
    if not name or not reg or len(password) < 8: return jsonify({'error':'Enter your name and registration number. Password must be at least 8 characters.'}), 400
    uid = 'UNI-' + uuid.uuid4().hex[:8].upper()
    try:
        with db() as con:
            con.execute('INSERT INTO users(id,name,reg_no,email,password_hash) VALUES(?,?,?,?,?)', (uid,name,reg,str(d.get('email','')).strip(),generate_password_hash(password)))
    except sqlite3.IntegrityError:
        return jsonify({'error':'This registration number is already registered. Please log in.'}), 409
    session['user_id'] = uid
    return jsonify({'user': current_user()})

@app.post('/api/login')
def login():
    d = request.get_json(silent=True) or {}
    with db() as con:
        row = con.execute('SELECT * FROM users WHERE lower(reg_no)=lower(?)', (str(d.get('regNo','')).strip(),)).fetchone()
    if not row or not check_password_hash(row['password_hash'], str(d.get('password',''))): return jsonify({'error':'Registration number or password is incorrect.'}), 401
    session['user_id'] = row['id']
    return jsonify({'user': current_user()})

@app.post('/api/logout')
def logout(): session.clear(); return jsonify({'ok':True})

@app.get('/api/me')
def me():
    user=current_user()
    return (jsonify({'user':user}), 200) if user else (jsonify({'user':None}), 401)

@app.get('/api/items')
def get_items():
    user, err=require_user()
    if err: return err
    with db() as con: rows=con.execute('SELECT data FROM items ORDER BY created_at DESC').fetchall()
    items=[json.loads(r['data']) for r in rows]
    return jsonify({'items':items})

@app.post('/api/items')
def add_item():
    user, err=require_user()
    if err: return err
    item=request.get_json(silent=True) or {}
    if not item.get('id') or not item.get('title'): return jsonify({'error':'Item ID and title are required.'}),400
    with db() as con: con.execute('INSERT OR REPLACE INTO items(id,data,created_by) VALUES(?,?,?)',(str(item['id']),json.dumps(item),user['id']))
    return jsonify({'item':item}),201

@app.patch('/api/items/<item_id>')
def update_item(item_id):
    user, err=require_user()
    if err: return err
    d=request.get_json(silent=True) or {}
    with db() as con:
        row=con.execute('SELECT data FROM items WHERE id=?',(item_id,)).fetchone()
        if not row: return jsonify({'error':'Item not found'}),404
        item=json.loads(row['data']); item['status']=d.get('status',item.get('status'))
        con.execute('UPDATE items SET data=? WHERE id=?',(json.dumps(item),item_id))
    return jsonify({'item':item})

# Lightweight local matching: pure Python, with no SciPy / scikit-learn / PyTorch.
# This is synonym-aware and relevance-scored, but is NOT a trained ML model.
MATCH_GROUPS = {
    'watch': {'watch','wristwatch','smartwatch','smart watch','timepiece','apple watch','wearable'},
    'bottle': {'bottle','water bottle','flask','thermos','thermosteel','water flask'},
    'earbuds': {'earbuds','earbud','airpods','headphones','earphones','wireless buds'},
    'calculator': {'calculator','casio','scientific calculator'},
    'id card': {'id','identity card','student id','id card','identity'},
    'keys': {'key','keys','room key','hostel key'},
    'bag': {'bag','backpack','rucksack','school bag'},
    'phone': {'phone','mobile','smartphone','cellphone'},
    'laptop': {'laptop','notebook computer','computer'},
    'wallet': {'wallet','purse','card holder'}
}

def normalize_words(value):
    import re
    return set(re.findall(r'[a-z0-9]+', str(value or '').lower()))

def expanded_terms(value):
    words = normalize_words(value)
    phrase = ' '.join(str(value or '').lower().split())
    expanded = set(words)
    for canonical, variants in MATCH_GROUPS.items():
        if any(v in phrase for v in variants) or canonical in words:
            expanded.update(normalize_words(canonical))
            for variant in variants:
                expanded.update(normalize_words(variant))
    return expanded

@app.post('/api/match')
def match():
    user, err = require_user()
    if err: return err
    d = request.get_json(silent=True) or {}
    query = str(d.get('query','')).strip()
    loc = str(d.get('location','')).strip()
    if not query: return jsonify({'error':'Enter an item description.'}), 400
    with db() as con:
        rows = con.execute('SELECT data FROM items').fetchall()
    items = [json.loads(r['data']) for r in rows if json.loads(r['data']).get('status') != 'claimed']
    q_terms = expanded_terms(query)
    q_words = normalize_words(query)
    ranked = []
    for item in items:
        title = str(item.get('title',''))
        category = str(item.get('category',''))
        description = str(item.get('description',''))
        item_text = f'{title} {category} {description}'
        item_terms = expanded_terms(item_text)
        title_terms = expanded_terms(title)
        overlap = q_terms & item_terms
        title_overlap = q_terms & title_terms
        # Require an object-identity clue; location alone must never create a match.
        if not overlap:
            continue
        score = 30.0
        score += min(35, len(title_overlap) * 17)
        score += min(25, len(overlap) * 5)
        if q_words & normalize_words(description): score += 5
        item_loc = f"{item.get('location','')} {item.get('zone','')}".lower()
        if loc and loc.lower() in item_loc: score += 5
        score = min(95, int(score))
        if score >= 35:
            ranked.append({'item':item, 'score':score})
    ranked.sort(key=lambda x:x['score'], reverse=True)
    return jsonify({
        'matches': ranked[:5],
        'engine': 'Local synonym-aware relevance matcher',
        'ai_model': False,
        'notice': 'Using local synonym-aware matching. This version does not load a trained AI model.'
    })

@app.post('/api/upload')
def upload():
    user, err=require_user()
    if err: return err
    f=request.files.get('image')
    if not f: return jsonify({'error':'Choose an image first.'}),400
    ext=Path(secure_filename(f.filename)).suffix.lower()
    if ext not in {'.jpg','.jpeg','.png','.webp'}: return jsonify({'error':'Only JPG, PNG or WEBP images are accepted.'}),400
    name=uuid.uuid4().hex+ext; f.save(UPLOADS/name)
    return jsonify({'url':'/uploads/'+name})

@app.route('/uploads/<path:name>')
def uploaded(name): return send_from_directory(UPLOADS,name)

init_db()
if __name__=='__main__': app.run(host='127.0.0.1',port=5000,debug=True)
