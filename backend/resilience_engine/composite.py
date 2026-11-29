import numpy as np
import pandas as pd


def compute_experimental_resilience(ndvi: list, precip: list, temp: list, weights: dict) -> dict:
    """
    EXPERIMENTAL ECOLOGICAL RESILIENCE ASSESSMENT
    Transparent linear combination of z-standardized indicator baselines.
    """
    df = pd.DataFrame({"ndvi": ndvi, "precip": precip, "temp": temp}, dtype="float64")
    ndvi_z = (df["ndvi"] - df["ndvi"].mean()) / max(1e-6, df["ndvi"].std(ddof=1))
    precip_stab_z = 0.5 - np.abs((df["precip"] - df["precip"].mean()) / max(1e-6, df["precip"].std(ddof=1)))
    temp_stab_z = -((df["temp"] - df["temp"].mean()) / max(1e-6, df["temp"].std(ddof=1)))
    ar1_roll = df["ndvi"].rolling(12, min_periods=6).apply(lambda x: pd.Series(x).autocorr(lag=1), raw=False)
    ar1_stab_z = -((ar1_roll - ar1_roll.mean()) / max(1e-6, ar1_roll.std(ddof=1)))

    w_sum = sum(weights.values()) or 1.0
    w = {k: v / w_sum for k, v in weights.items()}
    composite = (
        ndvi_z * w.get("ndvi", 0.25)
        + precip_stab_z * w.get("precip", 0.25)
        + temp_stab_z * w.get("temp", 0.25)
        + ar1_stab_z.fillna(0.0) * w.get("ar1", 0.25)
    )
    return {
        "label": "EXPERIMENTAL ECOLOGICAL RESILIENCE ASSESSMENT",
        "latest_composite_score": None if pd.isna(composite.iloc[-1]) else round(float(composite.iloc[-1]), 4),
        "series": [None if pd.isna(v) else round(float(v), 4) for v in composite.tolist()],
    }
