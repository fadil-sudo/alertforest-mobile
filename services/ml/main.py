"""AlertForest ml-service.

Fokus AI v1: model prediksi risiko area (XGBoost/LightGBM).
Scaffold ini menyediakan kontrak API + fallback rumus deterministik;
model terlatih menggantikan `formula_score` tanpa mengubah kontrak.
"""
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="AlertForest ML Service", version="0.1.0")


class RiskFeatures(BaseModel):
    nearest_hotspot_km: float | None = None
    hotspot_count_radius: int = 0
    max_frp_mw: float = 0
    wind_speed_kmh: float = 0
    wind_toward_area: bool = False
    humidity_pct: float = Field(default=70, ge=0, le=100)
    days_without_rain: int = 0
    peatland: bool = False


class RiskPrediction(BaseModel):
    score: float
    level: str
    reasons: list[str]
    model: str


def level_from_score(score: float) -> str:
    if score >= 75:
        return "critical"
    if score >= 40:
        return "moderate"
    return "low"


def formula_score(f: RiskFeatures) -> tuple[float, list[str]]:
    """Fallback deterministik transparan (blueprint §10.2)."""
    score = 5.0
    reasons: list[str] = []
    if f.nearest_hotspot_km is not None:
        proximity = max(0.0, 45.0 * (1 - f.nearest_hotspot_km / 10))
        score += proximity
        reasons.append(f"Hotspot terdekat {f.nearest_hotspot_km:.1f} km")
    if f.hotspot_count_radius:
        score += min(20.0, f.hotspot_count_radius * 6)
        reasons.append(f"{f.hotspot_count_radius} hotspot dalam radius pantau")
    if f.wind_toward_area and f.wind_speed_kmh > 0:
        score += min(12.0, f.wind_speed_kmh * 0.6)
        reasons.append(f"Angin {f.wind_speed_kmh:.0f} km/jam menuju area")
    score += max(0.0, (60 - f.humidity_pct)) * 0.25
    score += min(10.0, f.days_without_rain * 1.2)
    if f.peatland:
        score += 6
        reasons.append("Area gambut")
    return max(0.0, min(100.0, score)), reasons


@app.get("/health")
def health() -> dict:
    return {"ok": True, "service": "alertforest-ml"}


@app.post("/predict/risk", response_model=RiskPrediction)
def predict_risk(features: RiskFeatures) -> RiskPrediction:
    score, reasons = formula_score(features)
    return RiskPrediction(
        score=round(score, 1),
        level=level_from_score(score),
        reasons=reasons,
        model="formula-fallback",
    )
