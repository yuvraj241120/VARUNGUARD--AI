# Government data (put files here)

1. data/rainfall/*.csv  -> district-wise DAILY rainfall from IMD / NRSC (Govt. of India)
   - India-WRIS: https://indiawris.gov.in/wris/#/rainfall  (Rainfall -> District -> download CSV)
   - Open Government Data: https://data.gov.in  (search "Daily Rainfall IMD GRID MODEL")
   Needed columns (names matched automatically): District, Date, Actual/Avg Rainfall (mm)
2. data/flood_events.csv (optional but recommended) -> columns: district,year,month
   Build it from NDMA / CWC / state disaster-management flood reports.
   Without it, flood labels are a PROXY (extreme-rainfall rule) - say so in your report.
Add more districts in backend/data_loader.py (GEO table). Names must match the govt files.
