import numpy as np
import pandas as pd
from scipy import stats


def theil_sen_and_mann_kendall(times_years: np.ndarray, values: np.ndarray) -> dict:
    """Computes Mann-Kendall S, tau, p-value and Theil-Sen median slope."""
    n = len(values)
    if n < 4:
        return {"tau": 0.0, "p_value": 1.0, "theil_sen_slope_per_year": 0.0}
    tau, p_value = stats.kendalltau(times_years, values)
    res = stats.theilslopes(values, times_years)
    return {
        "tau": float(round(tau, 4)),
        "p_value": float(round(p_value, 6)),
        "theil_sen_slope_per_year": float(round(res.slope, 6)),
    }


def pettitt_change_point(values: np.ndarray, dates: list[str]) -> dict | None:
    """Pettitt (1979) non-parametric change-point test."""
    n = len(values)
    if n < 12:
        return None
    u_vals = np.zeros(n - 1)
    for t in range(n - 1):
        diff = np.sign(values[t + 1 :] - values[: t + 1, None])
        u_vals[t] = np.sum(diff)
    k_idx = int(np.argmax(np.abs(u_vals)))
    k_max = float(np.abs(u_vals[k_idx]))
    p_val = min(1.0, 2.0 * np.exp((-6.0 * (k_max ** 2)) / (n ** 3 + n ** 2)))
    return {
        "index": k_idx,
        "date": dates[k_idx],
        "pettitt_k": k_max,
        "p_value": float(round(p_val, 5)),
        "significant": bool(p_val < 0.05),
    }


def analyze_temporal_series(dates: list[str], values: list[float | None], period: int = 12, rolling_window: int = 12) -> dict:
    s = pd.Series(values, index=pd.to_datetime(dates), dtype="float64")
    valid = s.dropna()
    if len(valid) < 4:
        return {"valid_observations": len(valid), "error": "Insufficient valid observations"}

    years = (valid.index - pd.Timestamp("1970-01-01")).days / 365.2425 + 1970.0
    trend = theil_sen_and_mann_kendall(years.to_numpy(), valid.to_numpy())
    roll_var = s.rolling(rolling_window, min_periods=max(4, int(rolling_window * 0.6))).var()
    roll_ar1 = s.rolling(rolling_window, min_periods=max(4, int(rolling_window * 0.6))).apply(
        lambda x: pd.Series(x).autocorr(lag=1), raw=False
    )
    cp = pettitt_change_point(valid.to_numpy(), [d.strftime("%Y-%m-%d") for d in valid.index])

    return {
        "total_observations": len(s),
        "valid_observations": len(valid),
        "mean": float(round(valid.mean(), 4)),
        "std": float(round(valid.std(ddof=1), 4)),
        "trend": trend,
        "change_point": cp,
        "latest_rolling_variance": None if pd.isna(roll_var.iloc[-1]) else float(round(roll_var.iloc[-1], 6)),
        "latest_rolling_ar1": None if pd.isna(roll_ar1.iloc[-1]) else float(round(roll_ar1.iloc[-1], 4)),
    }
