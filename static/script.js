Chart.defaults.color = "#b8bad8";
Chart.defaults.font.family = "DM Sans, sans-serif";

const palette = ["#78eaff", "#aa91ff", "#70dfc0", "#edbd79", "#ed9fd8"];
const barGradients = [
    ["#39247f", "#7251df", "#b59cff"],
    ["#164a83", "#358bd6", "#8bd9ff"],
    ["#155e58", "#28ad91", "#83eed2"],
    ["#704019", "#c87b3e", "#ffd08b"],
    ["#713458", "#c45b9a", "#f3a1dc"]
];
const doughnutPalette = ["#9474ff", "#58c5ff", "#5be0bb", "#ffc36f", "#ed8fce"];
const numberFormat = new Intl.NumberFormat();

const indigoPlotFill = {
    id: "indigoPlotFill",
    beforeDraw(chart) {
        if (chart.config.type === "doughnut" || !chart.chartArea) return;

        const { ctx, chartArea } = chart;
        const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        gradient.addColorStop(0, "rgba(119, 87, 255, 0.18)");
        gradient.addColorStop(0.55, "rgba(91, 68, 190, 0.09)");
        gradient.addColorStop(1, "rgba(37, 30, 89, 0.015)");

        ctx.save();
        ctx.fillStyle = gradient;
        ctx.fillRect(chartArea.left, chartArea.top, chartArea.right - chartArea.left, chartArea.bottom - chartArea.top);
        ctx.restore();
    },
    beforeDatasetDraw(chart) {
        if (chart.config.type !== "line") return;
        chart.ctx.save();
        chart.ctx.shadowColor = "rgba(154, 119, 255, 0.52)";
        chart.ctx.shadowBlur = 12;
    },
    afterDatasetDraw(chart) {
        if (chart.config.type === "line") chart.ctx.restore();
    }
};

Chart.register(indigoPlotFill);

function createBarGradient(chart, datasetIndex, horizontal) {
    if (!chart.chartArea) return barGradients[datasetIndex % barGradients.length][1];

    const { ctx, chartArea } = chart;
    const gradient = horizontal
        ? ctx.createLinearGradient(chartArea.left, 0, chartArea.right, 0)
        : ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
    const colors = barGradients[datasetIndex % barGradients.length];
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(0.68, colors[1]);
    gradient.addColorStop(1, colors[2]);
    return gradient;
}

function createLineGradient(chart) {
    if (!chart.chartArea) return "rgba(119, 87, 255, 0.2)";

    const { ctx, chartArea } = chart;
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, "rgba(132, 101, 255, 0.42)");
    gradient.addColorStop(0.55, "rgba(101, 76, 212, 0.2)");
    gradient.addColorStop(1, "rgba(49, 38, 121, 0.025)");
    return gradient;
}

const axisOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "nearest", intersect: false },
    plugins: {
        legend: {
            labels: { color: "#d0d0ec", usePointStyle: true, boxWidth: 8, padding: 18 }
        },
        tooltip: {
            backgroundColor: "#111329",
            borderColor: "#55527e",
            borderWidth: 1,
            titleColor: "#f0efff",
            bodyColor: "#d0d0ec",
            padding: 12,
            displayColors: true
        }
    },
    scales: {
        x: {
            ticks: { color: "#aeb0ce" },
            grid: { color: "rgba(170, 160, 224, 0.12)" }
        },
        y: {
            beginAtZero: true,
            ticks: { color: "#aeb0ce", precision: 0 },
            grid: { color: "rgba(170, 160, 224, 0.12)" }
        }
    },
    onHover(event, activeElements) {
        if (event.native) {
            event.native.target.style.cursor = activeElements.length ? "pointer" : "default";
        }
    }
};

function chartOptions(extra = {}) {
    const { plugins = {}, scales = {}, ...otherOptions } = extra;
    return {
        ...axisOptions,
        ...otherOptions,
        plugins: {
            ...axisOptions.plugins,
            ...plugins
        },
        scales: {
            ...axisOptions.scales,
            ...scales
        }
    };
}

function renderBar(id, series, { horizontal = false, stacked = false } = {}) {
    const canvas = document.getElementById(id);
    if (!canvas) return;

    const datasets = series.datasets || [{
        label: "Accidents",
        values: series.values,
        backgroundColor: palette[0]
    }];

    new Chart(canvas, {
        type: "bar",
        data: {
            labels: series.labels,
            datasets: datasets.map((dataset, index) => ({
                label: dataset.label,
                data: dataset.values,
                backgroundColor: context => createBarGradient(context.chart, index, horizontal),
                borderColor: barGradients[index % barGradients.length][2],
                borderWidth: 1.25,
                borderRadius: 4,
                maxBarThickness: 32,
                hoverBorderColor: "#f2edff",
                hoverBorderWidth: 2
            }))
        },
        options: chartOptions({
            indexAxis: horizontal ? "y" : "x",
            plugins: {
                legend: { display: datasets.length > 1, position: "top" }
            },
            scales: {
                x: { stacked, ticks: { color: "#b5b2d4" }, grid: { color: "rgba(163, 145, 255, 0.13)" } },
                y: { stacked, beginAtZero: true, ticks: { color: "#b5b2d4", precision: 0 }, grid: { color: "rgba(163, 145, 255, 0.13)" } }
            }
        })
    });
}

function renderLine(id, series) {
    const canvas = document.getElementById(id);
    if (!canvas) return;

    new Chart(canvas, {
        type: "line",
        data: {
            labels: series.labels,
            datasets: [{
                label: "Accidents",
                data: series.values,
                borderColor: "#b29aff",
                backgroundColor: context => createLineGradient(context.chart),
                borderWidth: 2.5,
                fill: true,
                tension: 0.28,
                pointRadius: 3,
                pointHoverRadius: 6,
                pointBackgroundColor: "#c9baff",
                pointBorderColor: "#17152e",
                pointBorderWidth: 2,
                pointHoverBackgroundColor: "#f4efff",
                pointHoverBorderColor: "#b29aff"
            }]
        },
        options: chartOptions({ plugins: { legend: { display: false } } })
    });
}

function renderDoughnut(id, series) {
    const canvas = document.getElementById(id);
    if (!canvas) return;

    new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: series.labels,
            datasets: [{
                data: series.values,
                backgroundColor: doughnutPalette,
                borderColor: "#17152e",
                borderWidth: 3,
                hoverOffset: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "62%",
            interaction: { mode: "nearest", intersect: true },
            plugins: {
                legend: {
                    position: "bottom",
                    labels: { color: "#d0d0ec", usePointStyle: true, boxWidth: 8, padding: 18 }
                },
                tooltip: axisOptions.plugins.tooltip
            }
        }
    });
}

fetch("/api/data")
    .then(response => {
        if (!response.ok) throw new Error("The accident data could not be loaded.");
        return response.json();
    })
    .then(data => {
        document.getElementById("total").textContent = numberFormat.format(data.total);
        document.getElementById("recordCount").textContent = numberFormat.format(data.total);
        document.getElementById("injuries").textContent = numberFormat.format(data.injuries);
        document.getElementById("deaths").textContent = numberFormat.format(data.deaths);
        document.getElementById("response").textContent = numberFormat.format(data.average_response);

        renderBar("cityChart", data.cities, { horizontal: true });
        renderLine("monthlyChart", data.monthly);
        renderDoughnut("severityChart", data.severity);
        renderBar("weekdayChart", data.weekdays);
        renderBar("fatalitiesChart", data.fatalities_by_severity);
        renderBar("injuriesCityChart", data.injuries_by_city, { horizontal: true });
        renderBar("densityPeakChart", data.density_by_peak);
        renderBar("vehicleChart", data.vehicles, { horizontal: true });
        renderDoughnut("nearJunctionChart", data.near_junction);
        renderBar("roadTypeChart", data.road_types, { horizontal: true });
        renderBar("vehicleSeverityChart", data.vehicle_severity, { stacked: true });
        renderBar("speedLimitChart", data.speed_limits);
        renderBar("causeChart", data.causes, { horizontal: true });
        renderBar("lightingSeverityChart", data.lighting_by_severity, { stacked: true });
        renderDoughnut("weatherChart", data.weather);
        renderBar("roadConditionChart", data.road_conditions, { horizontal: true });
        renderBar("weatherSeverityChart", data.weather_by_severity, { stacked: true });
        renderBar("roadConditionSeverityChart", data.road_condition_by_severity, { stacked: true });
    })
    .catch(error => {
        console.error("Dashboard data error:", error);
        document.getElementById("loadStatus").textContent = error.message;
        for (const id of ["total", "recordCount", "injuries", "deaths", "response"]) {
            document.getElementById(id).textContent = "Unavailable";
        }
    });