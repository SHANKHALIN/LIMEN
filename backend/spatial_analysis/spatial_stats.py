import numpy as np


def compute_morans_i(nrows: int, ncols: int, values: list[float | None]) -> dict:
    """Computes Queen-contiguity Global Moran's I and spatial CV on a 2D raster grid."""
    grid = np.array([np.nan if v is None else float(v) for v in values], dtype=float).reshape((nrows, ncols))
    valid_mask = ~np.isnan(grid)
    valid_vals = grid[valid_mask]
    n = len(valid_vals)
    if n < 4:
        return {"valid_pixels": n, "morans_i": 0.0, "cv": 0.0}

    mean = float(np.mean(valid_vals))
    std = float(np.std(valid_vals, ddof=1))
    cv = std / abs(mean) if mean != 0 else 0.0

    s0 = 0.0
    num = 0.0
    denom = float(np.sum((valid_vals - mean) ** 2))
    for r in range(nrows):
        for c in range(ncols):
            if np.isnan(grid[r, c]):
                continue
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < nrows and 0 <= nc < ncols and not np.isnan(grid[nr, nc]):
                        s0 += 1.0
                        num += (grid[r, c] - mean) * (grid[nr, nc] - mean)

    morans_i = (n / s0) * (num / denom) if s0 > 0 and denom > 0 else 0.0
    return {
        "valid_pixels": n,
        "spatial_mean": round(mean, 4),
        "spatial_std": round(std, 4),
        "cv": round(cv, 4),
        "morans_i": round(float(morans_i), 4),
        "expected_morans_i": round(-1.0 / (n - 1), 4),
    }
