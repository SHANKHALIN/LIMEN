# LIMEN Mini v0.1.0 — Mathematical Methodology

## 1. Central Research Question
Can integrating spatial, temporal, and cross-indicator environmental observations improve the identification of potential changes in ecological resilience compared with conventional single-indicator monitoring?

## 2. MODIS Quality Filtering
MOD13Q1 v6.1 integers $x_{\text{raw}}$ are scaled by $10^{-4}$ after excluding fill values ($x_{\text{raw}} \le -2500$) and decoding MODLAND `VI_Quality` bits 0–1:
- `00`: Good quality (retained)
- `01`: Marginal / check QA (optionally retained, flagged)
- `10`: Cloudy (masked out)
- `11`: Not produced (masked out)

## 3. Temporal Statistical Engine
- **Mann-Kendall Test**: Non-parametric rank statistic $S = \sum_{i<j} \operatorname{sgn}(x_j - x_i)$ with tie-adjusted variance $\operatorname{Var}(S)$ and Kendall's $\tau$.
- **Theil-Sen Slope**: $\beta_{\text{TS}} = \operatorname{median}\left(\frac{x_j - x_i}{t_j - t_i}\right)$ in units per year.
- **Rolling Variance & Lag-1 Autocorrelation**: Trailing window ($w$) sample variance $s^2_t$ and Pearson $\rho_1(x_{t-w+1:t-1}, x_{t-w+2:t})$, evaluated only when $\ge 60\%$ of window observations are QA-usable.
- **Additive Seasonal Decomposition**: $Y_t = T_t + S_t + R_t$ using centered moving average $T_t$ and mean-centered periodic phase averages $S_t$.
- **Pettitt Change-Point Test**: Non-parametric Mann-Whitney rank statistic $K_T = \max_t |U_{t,T}|$ with $p \approx 2 \exp\left(\frac{-6 K_T^2}{T^3 + T^2}\right)$.

## 4. Spatial Analysis
On a $n_r \times n_c$ 250 m MODIS pixel grid, Queen-contiguity Global Moran's I:
$$I = \frac{N}{S_0} \frac{\sum_i \sum_j w_{ij} (x_i - \bar{x})(x_j - \bar{x})}{\sum_i (x_i - \bar{x})^2}$$

## 5. Experimental Resilience Composite
All individual indicators are displayed independently prior to synthesis:
$$R_{\text{exp}}(t) = \sum_{i=1}^{4} w_i \tilde{z}_i(t), \quad \sum w_i = 1$$
where $\tilde{z}_i$ standardizes vegetation vigor (NDVI), hydro-climatic precipitation stability ($0.5 - |z_P|$), thermal stress inverse ($-z_T$), and dynamical AR(1) inverse ($-z_{\text{AR1}}$). Sensitivity is evaluated across 5 weighting perturbations. **This index is strictly experimental and does not predict ecosystem collapse.**
