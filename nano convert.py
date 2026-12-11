import numpy as np
import pandas as pd

df = pd.read_csv("grocery.csv")
df.columns = df.columns.str.strip()
df = df.drop_duplicates("Product_Name").sample(20, random_state=1)

price = df["Unit_Price"].astype(str).str.replace(r"[$,]", "", regex=True).astype(float)

out = pd.DataFrame()
out["item"] = df["Product_Name"]
out["stock"] = df["Stock_Quantity"]
# assumption: Sales_Volume is for one month
out["daily_sales"] = (df["Sales_Volume"] / 30).round().clip(lower=1).astype(int)
# rough dollar to rupee conversion
out["cost"] = (price * 90).round().astype(int)
# dataset dates are old, so make demo dates 1 to 10 days from today
days = np.random.default_rng(1).integers(1, 11, len(out))
out["expiry"] = (pd.Timestamp.today().normalize() + pd.to_timedelta(days, unit="D")).date

out.to_csv("stock.csv", index=False)
print(out)