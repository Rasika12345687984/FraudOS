# UPI Fraud Detection & Risk Analytics Platform

🛡️ **An enterprise-grade, clean-architecture portfolio platform that simulates a banking transaction safety system.** It ingests UPI transaction feeds, scores them in real-time using custom-weighted heuristics and serialized Random Forest classifiers, triggers alert logs, and provides visual dashboards alongside explainable SHAP contributions.

---

## 🌟 Key Features

1. **Clean Architecture & SOLID Core**: Written in FastAPI utilizing Pydantic v2 schemas and SQLAlchemy 2.0 type-hinted mapped relationships.
2. **Hybrid Evaluation Engine**: Combines machine learning predictions (Gradient Boosting, Random Forest, Isolation Forest) and custom business rules.
3. **Analyst Action Console**: Workflow queue where specialists can review alerts, audit rules violated, view device fingerprinted indicators, record case comments, and confirm or dismiss fraud alerts.
4. **Explainable AI (XAI)**: Displays local feature contributions utilizing SHAP approximations, helping analysts investigate why transactions were flagged.
5. **Advanced SQL Workflows**: Embedded analytics workbench showcasing window functions (`LAG`, `ROW_NUMBER`, `DENSE_RANK`), CTE tables, and aggregates (`GROUP BY`, `HAVING`).
6. **Dynamic Dashboard Visualizations**: Built in React with TypeScript, Tailwind CSS, Recharts analytics charts, and Material-UI elements.
7. **Background Model Retraining**: Trigger model retraining asynchronously with a single click from the workbench.

---

## 📁 Repository Structure

```
Fraud_detection/
├── backend/
│   ├── app/
│   │   ├── api/             # REST Endpoints (v1/auth, transactions, alerts, analytics)
│   │   ├── core/            # Database Session, JWT Configs, Security, Loggers
│   │   ├── models/          # Declarative SQLAlchemy models (10 tables)
│   │   ├── schemas/         # Pydantic schemas (Request/Response validators)
│   │   ├── repositories/    # Database query access objects (CRUD encapsulation)
│   │   ├── services/        # Rule engine execution, fraud scoring coordinator
│   │   ├── ml/              # Model training script, extractor, predictor class
│   │   ├── sql/             # Advanced CTE analytical queries, view scripts, triggers
│   │   └── main.py          # FastAPI application entrypoint
│   ├── requirements.txt     # Python backend dependencies
│   └── Dockerfile           # Backend container setup
├── frontend/
│   ├── public/              # Static public assets
│   ├── src/
│   │   ├── components/      # Common UI components
│   │   ├── context/         # AuthContext state provider (Session caches)
│   │   ├── features/        # Login interface, Dashboard Shell panels
│   │   ├── services/        # Axios API client with token interceptors
│   │   ├── types/           # Type contracts
│   │   └── main.tsx         # React mount entry
│   ├── package.json         # NPM libraries
│   ├── tailwind.config.js   # Style customisations
│   ├── vite.config.ts       # Vite proxy settings
│   └── Dockerfile           # Frontend multi-stage Nginx setup
├── docker-compose.yml       # Network composer (DB + Backend + Frontend)
└── README.md                # System documentation
```

---

## ⚙️ Execution Guide (Docker Compose - Recommended)

Docker Compose boots up all services—including the PostgreSQL database, the FastAPI backend, and the React frontend—automatically configuring networking, triggers, and reverse proxies:

```bash
# 1. Build and boot all containers
docker-compose up --build

# 2. Access the dashboards in your web browser:
#    - Frontend Client Portal: http://localhost:3000
#    - Backend Swagger REST Documentation: http://localhost:8000/docs
```

---

## 💻 Manual Setup & Local Running

### 1. Backend Server Setup
Ensure Python 3.12+ and PostgreSQL are installed. Create a database named `fraud_db`.

```bash
# Navigate to the backend directory
cd backend

# Create and activate a virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: .\venv\Scripts\activate

# Configure your PostgreSQL connection parameters in backend/.env (e.g. database password)

# Install dependencies
pip install -r requirements.txt

# Run the model training pipeline to pre-serialize weights and SHAP parameters
python -m app.ml.trainer

# Run the FastAPI server
python -m app.main
```

### 2. Frontend Client Setup
Make sure NodeJS 20+ is installed.

```bash
# Navigate to the frontend directory
cd frontend

# Install package dependencies
npm install

# Run Vite local server (runs on port 3000, proxies /api requests to port 8000)
npm run dev
```

---

## 🧪 Verification & Running Tests

To verify that the rules engine and distance calculations pass our test assertions, execute `pytest` inside the backend virtual environment:

```bash
cd backend
pytest -v
```
