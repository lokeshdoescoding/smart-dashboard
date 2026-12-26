from flask import Flask, jsonify, render_template
import pandas as pd
from pathlib import Path

app = Flask(
    __name__,
    static_folder="static",
    template_folder="template"
)

# Dataset location
BASE_DIR = Path(__file__).resolve().parent
FILE_PATH = BASE_DIR / "smart_city_road_accident_dataset_5000.xlsx"


# Read Excel dataset
try:
    data = pd.read_excel(FILE_PATH)
    print("Dataset loaded successfully!")

except FileNotFoundError:
    raise FileNotFoundError(
        f"Dataset not found: {FILE_PATH}"
    )


# Required columns
required_columns = [
    "Date",
    "City",
    "Traffic_Density",
    "Peak_Hour",
    "Vehicle_Involved",
    "Road_Type",
    "Accident_Severity",
    "Day_of_Week",
    "Accident_Cause",
    "Lighting_Condition",
    "Weather",
    "People_Injured",
    "Fatalities",
    "Ambulance_Response_Min",
    "Speed_Limit_kmph",
    "Near_Junction",
    "Road_Condition",
]

# Validate dataset columns
missing_columns = [
    col for col in required_columns
    if col not in data.columns
]

if missing_columns:
    raise ValueError(
        f"Missing dataset columns: {missing_columns}"
    )


# Clean numeric columns used in the dashboard.
for column in ["People_Injured", "Fatalities", "Ambulance_Response_Min"]:
    data[column] = pd.to_numeric(data[column], errors="coerce")

data["People_Injured"] = data["People_Injured"].fillna(0)
data["Fatalities"] = data["Fatalities"].fillna(0)


def render_dashboard(page):
    page_details = {
        "overview": ("Road Safety Overview", "A city-wide view of reported accidents and outcomes."),
        "traffic": ("Traffic Analysis", "How road use and peak-hour traffic relate to accidents."),
        "conditions": ("Road Conditions", "Environmental and lighting factors across accident reports."),
    }
    title, description = page_details[page]
    return render_template(
        "index.html",
        active_page=page,
        page_title=title,
        page_description=description,
    )


@app.route("/")
def home():
    return render_dashboard("overview")


@app.route("/traffic")
def traffic():
    return render_dashboard("traffic")


@app.route("/conditions")
def conditions():
    return render_dashboard("conditions")


def category_counts(column, limit=None, order=None):
    counts = (
        data[column]
        .fillna("Unknown")
        .astype(str)
        .value_counts()
    )
    if order:
        ordered_values = [value for value in order if value in counts.index]
        ordered_values += [value for value in counts.index if value not in ordered_values]
        counts = counts.reindex(ordered_values)
    if limit:
        counts = counts.head(limit)
    return {"labels": counts.index.tolist(), "values": counts.astype(int).tolist()}


def grouped_counts(row_column, column_column, row_order=None, column_order=None):
    rows = data[row_column].fillna("Unknown").astype(str)
    columns = data[column_column].fillna("Unknown").astype(str)
    table = pd.crosstab(rows, columns)

    if row_order:
        ordered_rows = [value for value in row_order if value in table.index]
        ordered_rows += [value for value in table.index if value not in ordered_rows]
        table = table.reindex(ordered_rows)
    if column_order:
        ordered_columns = [value for value in column_order if value in table.columns]
        ordered_columns += [value for value in table.columns if value not in ordered_columns]
        table = table.reindex(columns=ordered_columns)

    return {
        "labels": table.index.tolist(),
        "datasets": [
            {"label": str(column), "values": table[column].astype(int).tolist()}
            for column in table.columns
        ],
    }


def grouped_sum(category_column, value_column, order=None, limit=None):
    categories = data[category_column].fillna("Unknown").astype(str)
    totals = data[value_column].groupby(categories).sum().sort_values(ascending=False)
    if order:
        ordered_values = [value for value in order if value in totals.index]
        ordered_values += [value for value in totals.index if value not in ordered_values]
        totals = totals.reindex(ordered_values)
    if limit:
        totals = totals.head(limit)
    return {"labels": totals.index.tolist(), "values": totals.astype(int).tolist()}


@app.route("/api/data")
def get_data():
    dates = pd.to_datetime(data["Date"], errors="coerce")
    monthly_counts = dates.dropna().dt.to_period("M").value_counts().sort_index()
    weekday_order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    peak_order = ["Yes", "No", "Unknown"]
    density_order = ["Low", "Moderate", "High", "Unknown"]
    severity_order = ["Minor", "Moderate", "Severe", "Fatal", "Unknown"]

    return jsonify({
        "total": int(len(data)),
        "injuries": int(data["People_Injured"].sum()),
        "deaths": int(data["Fatalities"].sum()),
        "average_response": round(float(data["Ambulance_Response_Min"].mean()), 1),
        "cities": category_counts("City", 10),
        "monthly": {
            "labels": [str(month) for month in monthly_counts.index],
            "values": monthly_counts.astype(int).tolist(),
        },
        "severity": category_counts("Accident_Severity", order=severity_order),
        "fatalities_by_severity": grouped_sum(
            "Accident_Severity", "Fatalities", severity_order
        ),
        "injuries_by_city": grouped_sum("City", "People_Injured", limit=8),
        "weekdays": category_counts("Day_of_Week", order=weekday_order),
        "density_by_peak": grouped_counts(
            "Traffic_Density", "Peak_Hour", density_order, peak_order
        ),
        "vehicles": category_counts("Vehicle_Involved", 8),
        "vehicle_severity": grouped_counts(
            "Vehicle_Involved", "Accident_Severity", None, severity_order
        ),
        "road_types": category_counts("Road_Type", 8),
        "speed_limits": {
            "labels": [f"{int(speed)} km/h" for speed in sorted(data["Speed_Limit_kmph"].dropna().unique())],
            "values": [
                int((data["Speed_Limit_kmph"] == speed).sum())
                for speed in sorted(data["Speed_Limit_kmph"].dropna().unique())
            ],
        },
        "near_junction": category_counts("Near_Junction"),
        "peak_hours": category_counts("Peak_Hour", order=peak_order),
        "causes": category_counts("Accident_Cause", 8),
        "weather": category_counts("Weather"),
        "road_conditions": category_counts("Road_Condition"),
        "weather_by_severity": grouped_counts(
            "Weather", "Accident_Severity", None, severity_order
        ),
        "road_condition_by_severity": grouped_counts(
            "Road_Condition", "Accident_Severity", None, severity_order
        ),
        "lighting_by_severity": grouped_counts(
            "Lighting_Condition", "Accident_Severity", None, severity_order
        ),
    })


# Run Flask Application
if __name__ == "__main__":
    app.run(debug=True)