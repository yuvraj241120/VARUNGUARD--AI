"""
VARUNGUARD AI: India's Flood Risk Analysis & Prediction
B.Tech CSE (AI & ML), 5th Sem - AKS University, Satna (M.P.)
Team: Yuvraj Singh (B2455R101A1009), Utkarsh Tripathi (B2455R101A1026)
Guide: Mr. Anmol Dubey (IBM Expert) | HOD: Dr. Chandra Shekhar Gautam

Run:  pip install -r requirements.txt  &&  streamlit run app.py
NOTE: Built-in data is SYNTHETIC (demo). Upload a real CSV in the sidebar
(columns: region, lat, lon, year, month, rainfall_mm, river_level_m,
soil_moisture, elevation_m, temp_c, past_floods, flood).
Decision-support / educational prototype - NOT an official warning system.
"""
import numpy as np
import pandas as pd
import streamlit as st
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report

st.set_page_config(page_title="VARUNGUARD AI", page_icon="🌊", layout="wide")
FEATURES = ["rainfall_mm", "river_level_m", "soil_moisture",
            "elevation_m", "temp_c", "past_floods"]

# (region, lat, lon, elevation m, flood-proneness)
REGIONS = [
    ("Patna, Bihar", 25.59, 85.14, 53, 1.2), ("Guwahati, Assam", 26.14, 91.74, 55, 1.4),
    ("Kolkata, West Bengal", 22.57, 88.36, 9, 1.0), ("Mumbai, Maharashtra", 19.08, 72.88, 14, 1.1),
    ("Chennai, Tamil Nadu", 13.08, 80.27, 6, 0.9), ("Surat, Gujarat", 21.17, 72.83, 13, 1.0),
    ("Lucknow, Uttar Pradesh", 26.85, 80.95, 123, 0.6), ("Kochi, Kerala", 9.93, 76.27, 3, 1.1),
    ("Bhubaneswar, Odisha", 20.30, 85.82, 45, 0.9), ("Srinagar, J&K", 34.08, 74.80, 1585, 0.5),
    ("Bhopal, Madhya Pradesh", 23.26, 77.41, 527, 0.3), ("Satna, Madhya Pradesh", 24.60, 80.83, 315, 0.4),
    ("Jaipur, Rajasthan", 26.91, 75.79, 431, 0.15),
]
MONTH_RAIN = [15, 15, 12, 10, 25, 150, 320, 300, 180, 60, 15, 10]  # monsoon-shaped


# ---------- Module 1: Data Collection (synthetic generator / CSV upload) ----------
@st.cache_data
def generate_data(seed=42):
    rng = np.random.default_rng(seed)
    rows = []
    for name, lat, lon, elev, prone in REGIONS:
        prev = 0
        for year in range(2015, 2025):
            flood_count = 0
            for m in range(1, 13):
                rain = max(0, rng.gamma(2.0, MONTH_RAIN[m - 1] * prone / 2 + 3))
                river = max(0.2, 2 + rain / 60 * prone + rng.normal(0, .6) - elev / 900)
                soil = float(np.clip(25 + rain / 8 + rng.normal(0, 6), 5, 100))
                temp = 18 + 12 * np.sin((m - 3) / 12 * 2 * np.pi) + rng.normal(0, 1.5)
                z = (0.012 * rain + 0.55 * river + 0.03 * soil - 0.004 * elev
                     + 0.35 * prev - 7.2 + (prone - 1) * 1.2)
                flood = int(rng.random() < 1 / (1 + np.exp(-z)))
                flood_count += flood
                rows.append([name, lat, lon, year, m, rain, river, soil, elev, temp, prev, flood])
            prev = flood_count
    return pd.DataFrame(rows, columns=["region", "lat", "lon", "year", "month", *FEATURES[:5],
                                       "past_floods", "flood"])[
        ["region", "lat", "lon", "year", "month", *FEATURES, "flood"]]


# ---------- Module 2: Data Preprocessing ----------
def preprocess(df):
    df = df.drop_duplicates().copy()
    for c in FEATURES:
        df[c] = pd.to_numeric(df[c], errors="coerce")
        df[c] = df[c].fillna(df[c].median())
        lo, hi = df[c].quantile([.005, .995])
        df[c] = df[c].clip(lo, hi)
    return df.dropna(subset=["flood"])


# ---------- Module 4: AI/ML Prediction ----------
@st.cache_resource
def train(df, algo):
    X, y = df[FEATURES], df["flood"]
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=.2, random_state=1, stratify=y)
    model = {"Random Forest": RandomForestClassifier(200, class_weight="balanced", random_state=1),
             "Decision Tree": DecisionTreeClassifier(max_depth=6, class_weight="balanced", random_state=1),
             "Logistic Regression": LogisticRegression(max_iter=2000, class_weight="balanced")}[algo]
    model.fit(Xtr, ytr)
    pred = model.predict(Xte)
    imp = (model.feature_importances_ if hasattr(model, "feature_importances_")
           else np.abs(model.coef_[0]) / np.abs(model.coef_[0]).sum())
    return model, accuracy_score(yte, pred), classification_report(yte, pred, output_dict=True), imp


# ---------- Module 5: Risk Score ----------
def risk_score(model, row):
    return float(model.predict_proba(pd.DataFrame([row], columns=FEATURES))[0][1] * 100)


def category(score):
    return ("Low", "🟢") if score < 33 else ("Medium", "🟠") if score < 66 else ("High", "🔴")


COLORS = {"Low": "#2ecc71", "Medium": "#f39c12", "High": "#e74c3c"}

# ---------- Sidebar ----------
st.sidebar.title("🌊 VARUNGUARD AI")
up = st.sidebar.file_uploader("Upload real dataset (CSV)", type="csv")
algo = st.sidebar.selectbox("ML algorithm", ["Random Forest", "Decision Tree", "Logistic Regression"])
warn_level = st.sidebar.slider("Early-warning threshold (score)", 30, 90, 60)
raw = pd.read_csv(up) if up else generate_data()
df = preprocess(raw)
model, acc, report, imp = train(df, algo)
st.sidebar.caption("Using uploaded data" if up else "Using SYNTHETIC demo data")
st.sidebar.metric("Model accuracy (test)", f"{acc*100:.1f}%")
st.sidebar.markdown("---")
st.sidebar.caption("Yuvraj Singh · Utkarsh Tripathi\nAKS University, Satna\nGuide: Mr. Anmol Dubey")

# ---------- Header ----------
st.title("🌊 VARUNGUARD AI")
st.subheader("India's Flood Risk Analysis & Prediction")
st.caption("B.Tech CSE (AI & ML) · AKS University, Satna · Decision-support & educational prototype, "
           "not a replacement for official IMD / government warnings.")

regions = sorted(df["region"].unique())
tabs = st.tabs(["🎯 Risk Prediction", "🗺️ Risk Map", "📈 Historical & Trends",
                "🔬 Analysis", "🧪 What-If Simulator", "ℹ️ About"])

# latest-month snapshot per region for map / prediction
latest = df.sort_values(["year", "month"]).groupby("region").tail(1).set_index("region")

# ---------- Module 3/5/8/10: Prediction tab ----------
with tabs[0]:
    c1, c2 = st.columns([1, 2])
    with c1:
        reg = st.selectbox("Select region", regions)
        base = latest.loc[reg]
        vals = {
            "rainfall_mm": st.number_input("Rainfall (mm/month)", 0.0, 1500.0, float(round(base.rainfall_mm, 1))),
            "river_level_m": st.number_input("River level (m)", 0.0, 30.0, float(round(base.river_level_m, 2))),
            "soil_moisture": st.number_input("Soil moisture (%)", 0.0, 100.0, float(round(base.soil_moisture, 1))),
            "elevation_m": st.number_input("Elevation (m)", 0.0, 4000.0, float(round(base.elevation_m, 0))),
            "temp_c": st.number_input("Temperature (°C)", -10.0, 50.0, float(round(base.temp_c, 1))),
            "past_floods": st.number_input("Floods last year", 0, 12, int(base.past_floods)),
        }
    score = risk_score(model, vals)
    cat, icon = category(score)
    with c2:
        st.metric(f"{icon} Flood risk — {reg}", f"{cat}", f"Score {score:.1f}/100", delta_color="off")
        st.progress(min(int(score), 100))
        if score >= warn_level:
            st.error(f"⚠️ EARLY WARNING: score {score:.0f} ≥ threshold {warn_level}. "
                     "Monitor official IMD/CWC advisories and prepare precautions.")
        else:
            st.success(f"No warning: score {score:.0f} is below threshold {warn_level}.")
        st.markdown("**Why?** Top contributing factors in the model:")
        st.bar_chart(pd.Series(imp, index=FEATURES).sort_values())

# ---------- Module 6: Map ----------
with tabs[1]:
    st.markdown("#### Estimated flood risk by region (latest record)")
    rows = []
    for r, rec in latest.iterrows():
        s = risk_score(model, rec[FEATURES].to_dict())
        k, _ = category(s)
        rows.append({"region": r, "lat": rec.lat, "lon": rec.lon, "score": round(s, 1),
                     "risk": k, "color": COLORS[k], "size": 25000 + s * 1500})
    mp = pd.DataFrame(rows)
    st.map(mp, latitude="lat", longitude="lon", color="color", size="size")
    st.dataframe(mp[["region", "score", "risk"]].sort_values("score", ascending=False),
                 use_container_width=True, hide_index=True)

# ---------- Module 7: Historical ----------
with tabs[2]:
    reg2 = st.selectbox("Region", regions, key="hist")
    d = df[df.region == reg2]
    a, b = st.columns(2)
    a.markdown("**Floods per year**")
    a.bar_chart(d.groupby("year")["flood"].sum())
    b.markdown("**Average monthly rainfall (mm)**")
    b.line_chart(d.groupby("month")["rainfall_mm"].mean())
    st.markdown("**Rainfall & river level trend (yearly average)**")
    st.line_chart(d.groupby("year")[["rainfall_mm", "river_level_m"]].mean())
    st.markdown("**Flood frequency across India (all years)**")
    st.bar_chart(df.groupby("region")["flood"].sum().sort_values())

# ---------- Module 3: Analysis ----------
with tabs[3]:
    st.markdown("#### Correlation of factors with flood occurrence")
    corr = df[FEATURES + ["flood"]].corr()["flood"].drop("flood").sort_values()
    st.bar_chart(corr)
    st.markdown("#### Model performance")
    m1, m2, m3 = st.columns(3)
    m1.metric("Accuracy", f"{acc*100:.1f}%")
    m2.metric("Flood precision", f"{report['1']['precision']*100:.1f}%")
    m3.metric("Flood recall", f"{report['1']['recall']*100:.1f}%")
    st.caption(f"Algorithm: {algo} · Records: {len(df):,} · Regions: {len(regions)}")
    with st.expander("View cleaned dataset"):
        st.dataframe(df.head(500), use_container_width=True)
        st.download_button("Download cleaned CSV", df.to_csv(index=False), "varunguard_clean.csv")

# ---------- Module 9: What-If ----------
with tabs[4]:
    st.markdown("#### What-If Flood Simulator")
    reg3 = st.selectbox("Region", regions, key="wi")
    base = latest.loc[reg3]
    s1, s2 = st.columns(2)
    rain_x = s1.slider("Rainfall change (%)", -50, 300, 0)
    river_x = s1.slider("River level change (%)", -50, 200, 0)
    soil_x = s2.slider("Soil moisture change (%)", -50, 100, 0)
    temp_d = s2.slider("Temperature change (°C)", -5, 10, 0)
    cur = base[FEATURES].to_dict()
    sim = dict(cur, rainfall_mm=cur["rainfall_mm"] * (1 + rain_x / 100),
               river_level_m=cur["river_level_m"] * (1 + river_x / 100),
               soil_moisture=min(100, cur["soil_moisture"] * (1 + soil_x / 100)),
               temp_c=cur["temp_c"] + temp_d)
    s_cur, s_sim = risk_score(model, cur), risk_score(model, sim)
    x, y, z = st.columns(3)
    x.metric("Current score", f"{s_cur:.1f}", category(s_cur)[0])
    y.metric("Simulated score", f"{s_sim:.1f}", f"{s_sim - s_cur:+.1f}", delta_color="inverse")
    z.metric("Simulated category", f"{category(s_sim)[1]} {category(s_sim)[0]}")
    st.bar_chart(pd.DataFrame({"Current": [s_cur], "Simulated": [s_sim]}))

# ---------- About ----------
with tabs[5]:
    st.markdown("""
**VARUNGUARD AI** estimates flood risk (Low / Medium / High) from rainfall, river level, soil moisture,
elevation, temperature and flood history using machine learning, and presents it through an interactive dashboard.

**Modules:** Data Collection · Preprocessing · Risk Analysis · ML Prediction · Risk Score · Risk Map ·
Historical Analysis · Early-Warning Support · What-If Simulator · Dashboard

**Team:** Yuvraj Singh (B2455R101A1009), Utkarsh Tripathi (B2455R101A1026)
**Guide:** Mr. Anmol Dubey (IBM Expert) · **HOD:** Dr. Chandra Shekhar Gautam
**Dept. of CSE, AKS University, Satna (M.P.)**

⚠️ The built-in dataset is synthetic for demonstration. Replace it with real IMD / data.gov.in
data before drawing any real-world conclusions.
""")
