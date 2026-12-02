# VARUNGUARD AI: India's Flood Risk Analysis & Prediction
B.Tech CSE (AI & ML), AKS University, Satna

## Structure
backend/data_loader.py  govt data -> monthly features + flood labels (synthetic fallback)
backend/main.py         FastAPI + Random Forest + REST API (/api/meta, predict, map, history, simulate, ranking)
frontend/index.html     page structure
frontend/style.css      all styling
frontend/app.js         dashboard logic (API calls, charts, map, simulator)
data/                   put govt CSVs here (see data/README.md)
streamlit_demo/app.py   earlier single-file Streamlit version

## Run
pip install -r requirements.txt
py run.py      # starts server + opens Chrome automatically (or double-click run.bat)
