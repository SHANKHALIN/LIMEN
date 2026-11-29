import numpy as np
from temporal_analysis.metrics import analyze_temporal_series
from spatial_analysis.spatial_stats import compute_morans_i


def test_synthetic_linear_trend():
    # SYNTHETIC TEST DATA
    dates = [f"{2020 + i // 12}-{(i % 12) + 1:02d}-01" for i in range(48)]
    values = [0.5 + (i / 12.0) * 0.03 for i in range(48)]
    res = analyze_temporal_series(dates, values)
    assert abs(res["trend"]["theil_sen_slope_per_year"] - 0.03) < 0.002
    assert res["trend"]["p_value"] < 0.001


def test_synthetic_spatial_cluster():
    # SYNTHETIC TEST DATA
    grid = [
        0.8, 0.8, 0.2, 0.2,
        0.8, 0.8, 0.2, 0.2,
        0.8, 0.8, 0.2, 0.2,
        0.8, 0.8, 0.2, 0.2,
    ]
    res = compute_morans_i(4, 4, grid)
    assert res["morans_i"] > 0.45
