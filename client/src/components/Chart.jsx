import React, { useContext, useEffect, useState } from "react";
import StockContext from "./context/StockContext";
import ReactApexChart from "react-apexcharts";
import { fetchHistoricalData } from "../API/stockAPI";

function Chart() {
  const { stockSymbol } = useContext(StockContext);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [interval, setInterval] = useState(365);

  useEffect(() => {
    let active = true;
    const today = new Date();
    const from = new Date(today);
    from.setFullYear(from.getFullYear() - 3);
    setLoading(true);
    setError(false);
    fetchHistoricalData(
      stockSymbol,
      from.toISOString().slice(0, 10),
      today.toISOString().slice(0, 10)
    )
      .then((response) => {
        if (!active) return;
        const points =
          response.s === "ok"
            ? response.t.map((timestamp, index) => ({
                x: new Date(timestamp * 1000).toISOString(),
                y: [
                  response.o[index],
                  response.h[index],
                  response.l[index],
                  response.c[index],
                ],
              }))
            : [];
        setData(points);
      })
      .catch(() => {
        if (active) {
          setData([]);
          setError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [stockSymbol]);

  const lastDate = data.length ? new Date(data[data.length - 1].x).getTime() : 0;
  const cutoff = lastDate - (interval - 1) * 24 * 60 * 60 * 1000;
  const series = [{ data: data.filter((point) => new Date(point.x).getTime() >= cutoff) }];
  const options = {
    chart: { type: "candlestick", height: 350 },
    title: { text: "Candlestick Chart", align: "left" },
    xaxis: { type: "datetime" },
    yaxis: { tooltip: { enabled: true } },
  };
  const ranges = [
    ["1W", 7],
    ["1M", 30],
    ["3M", 90],
    ["Latest", 365],
  ];

  return (
    <div className="border" id="chart">
      {loading ? (
        <div className="loading mx-auto my-5 text-center" />
      ) : error ? (
        <p role="alert" className="my-5 text-center">
          Chart data is unavailable. Check your Alpha Vantage API key and quota.
        </p>
      ) : data.length ? (
        <>
          <div className="flex justify-end gap-2">
            {ranges.map(([label, days]) => (
              <button
                key={label}
                style={{ color: interval === days ? "#76d18f" : "" }}
                className="bg-blue-100 px-2 hover:bg-green-300"
                onClick={() => setInterval(days)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="px-3 py-2 text-sm text-slate-500">
            Alpha Vantage free data includes the latest 100 trading days.
          </p>
          <ReactApexChart
            options={options}
            series={series}
            type="candlestick"
            height={450}
          />
        </>
      ) : (
        <p className="my-5 text-center">No chart data available.</p>
      )}
    </div>
  );
}

export default Chart;
