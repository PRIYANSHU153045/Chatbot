# 🤖 IT Helpdesk AI Chatbot — Local RAG Prototype

> A fully local Retrieval-Augmented Generation (RAG) chatbot for IT support, using React, Node.js, PostgreSQL+pgvector, and Ollama. No cloud required.

---

## 📦 Project Structure

```
ChatBot/
├── backend/                  # Node.js / Express API
│   ├── src/
│   │   ├── index.js          # Express server entry point
│   │   ├── db.js             # PostgreSQL connection pool
│   │   ├── routes/
│   │   │   ├── chat.js       # POST /api/chat  (RAG pipeline)
│   │   │   └── ingest.js     # POST /api/ingest
│   │   └── services/
│   │       ├── embeddingService.js   # @xenova/transformers (local ONNX)
│   │       ├── vectorSearchService.js# pgvector cosine search
│   │       ├── llmService.js         # Ollama API
│   │       └── promptService.js      # RAG prompt builder
│   ├── .env                  # Environment variables
│   └── package.json
│
├── frontend/                 # React (Vite) Chat UI
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── index.css         # Dark glassmorphism design
│   │   └── components/
│   │       ├── ChatWindow.jsx
│   │       └── MessageBubble.jsx
│   └── vite.config.js
│
├── documents/                # SOP documents for ingestion
│   ├── vpn_troubleshooting.txt
│   ├── email_setup.txt
│   ├── password_reset.txt
│   └── software_installation.md
│
├── scripts/
│   └── ingest.js             # Document ingestion script
│
└── database/
    └── init.sql              # PostgreSQL schema + pgvector
```

---

## ⚙ Prerequisites

| Tool | Version | Purpose |
|---|---|---|
| Node.js | 18+ | Backend + frontend |
| PostgreSQL | 14+ | Vector database |
| pgvector | latest | Embedding extension |
| Ollama | latest | Local LLM runtime |

---

## 🚀 Setup & Run (Step by Step)

### Step 1 — Install Ollama & Pull a Model

```bash
# Download from https://ollama.com
# Then pull a model (pick one):
ollama pull llama3      # recommended (~4GB)
ollama pull mistral     # lighter alternative (~4GB)

# Start Ollama (runs at http://localhost:11434)
ollama serve
```

### Step 2 — Set Up PostgreSQL with pgvector

```bash
# Install pgvector — https://github.com/pgvector/pgvector

# Create the database
psql -U postgres -c "CREATE DATABASE helpdesk;"

# Run the schema
psql -U postgres -d helpdesk -f database/init.sql
```

### Step 3 — Configure the Backend

Edit `backend/.env`:
```env
PORT=5000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/helpdesk
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
```

### Step 4 — Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 5 — Ingest Documents

```bash
# From the project root (ChatBot/)
node scripts/ingest.js
```

Expected output:
```
📄 Processing: vpn_troubleshooting.txt
   ✂  Split into 3 chunk(s)
   ✅ vpn_troubleshooting.txt — 3 chunk(s) stored
...
🎉 Ingestion complete! 4 files, 14 total chunks.
```

Verify in PostgreSQL:
```sql
SELECT filename, COUNT(*) as chunks FROM documents GROUP BY filename;
```

### Step 6 — Start the Backend

```bash
cd backend
npm run dev         # development (nodemon)
# or
npm start           # production
```

Test: `curl http://localhost:5000/api/health`
Expected: `{"status":"ok",...}`

### Step 7 — Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 🧪 Test the RAG Pipeline

Try these questions in the chat UI:

| Question | Expected Source |
|---|---|
| How do I reset my password? | `password_reset.txt` |
| VPN won't connect | `vpn_troubleshooting.txt` |
| Set up Outlook on my phone | `email_setup.txt` |
| How do I install software? | `software_installation.md` |

You can also test the API directly:
```bash
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "How do I connect to the VPN?"}'
```

---

## 🧠 RAG Pipeline Flow

```
User Question
     │
     ▼
[1] Generate Embedding       ← @xenova/transformers (all-MiniLM-L6-v2)
     │
     ▼
[2] Cosine Similarity Search ← pgvector (PostgreSQL)
     │
     ▼
[3] Retrieve Top-5 Chunks    ← relevant SOP passages
     │
     ▼
[4] Build RAG Prompt         ← inject context + user question
     │
     ▼
[5] Send to Ollama LLM       ← llama3 / mistral (local)
     │
     ▼
[6] Return Answer + Sources  ← JSON to React frontend
```

---

## 🔧 Troubleshooting

**Ollama not responding**
```bash
ollama serve   # Make sure it's running
curl http://localhost:11434/api/tags   # Check available models
```

**pgvector extension not found**
```sql
-- Run as superuser:
CREATE EXTENSION vector;
```

**Embedding model downloading on first run**
The `@xenova/transformers` model (~25MB) downloads automatically on first request. This is normal.

**"Authentication failed" (PostgreSQL)**
Update `DATABASE_URL` in `backend/.env` with your correct password.

---

## 🗺 Path to EC2 Deployment

When ready to move to AWS:
1. Replace `documents/` folder with S3 bucket
2. Replace local PostgreSQL with Amazon RDS + pgvector
3. Replace Ollama with Amazon Bedrock or keep Ollama on EC2
4. Add authentication (JWT / AWS Cognito)
5. Containerize with Docker
