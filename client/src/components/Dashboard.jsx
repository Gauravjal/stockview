import React, { useState, useContext } from "react";
import Search from "./Search.jsx";
import { AiOutlineBarChart } from "react-icons/ai";
import { ImNewspaper } from "react-icons/im";
import { FiBriefcase, FiFileText, FiGlobe, FiGrid, FiTrendingUp } from "react-icons/fi";
import { connect } from "react-redux";
import PropTypes from "prop-types";
import Details from "./Details.jsx";
import Overview from "./Overview.jsx";
import Chart from "./Chart.jsx";
import { logout } from "../actions/auth.js";
import News from "./News.jsx";
import StockContext from "./context/StockContext";
import SideBar from "./SideBar.jsx";
import Login from "./login.jsx";
import SignUp from "./SignUp.jsx";
import StockFeatures from "./StockFeatures.jsx";
function Dashboard({ auth: { isAuthenticated }, logout }) {
  const { stockSymbol } = useContext(StockContext);
  const [toDisplay, setToDisplay] = useState("Chart");
  const sections = [
    { label: "Chart", icon: AiOutlineBarChart },
    { label: "Fundamentals", icon: FiGrid },
    { label: "News", icon: ImNewspaper },
    { label: "Financials", icon: FiTrendingUp },
    { label: "Filings & Insiders", icon: FiFileText },
    { label: "Company Intel", icon: FiBriefcase },
    { label: "Market", icon: FiGlobe },
  ];
  return (
    <div className="dashboard-shell">
      <nav aria-label="Main navigation" className="dashboard-nav relative z-30">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-3 px-4 py-4 sm:gap-x-5 sm:px-6">
          <a href="/" className="group flex shrink-0 items-center gap-3 no-underline">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 ring-1 ring-emerald-100 transition group-hover:bg-emerald-100">
              <img className="h-7 w-7 object-contain" src="/trend.png" alt="" />
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-bold tracking-tight text-slate-900">Stock<span className="text-emerald-600">View</span></span>
              <span className="block text-xs font-medium text-slate-500">Market dashboard</span>
            </span>
          </a>
          <div className="ml-auto flex items-center gap-2 sm:order-last sm:ml-0">
            {isAuthenticated ? <SideBar /> : <><Login /><SignUp /></>}
          </div>
          <Search />
        </div>
      </nav>

      <main className="dashboard-main">
        <div className="dashboard-heading">
          <div>
            <p className="dashboard-eyebrow"><span className="dashboard-status-dot" /> Your market workspace</p>
            <h1>Explore <span>{stockSymbol}</span></h1>
            <p>Price action, company insights and market events, all in one place.</p>
          </div>
          <span className="dashboard-symbol">{stockSymbol}</span>
        </div>
        <Overview />
        <nav className="dashboard-tabs" aria-label="Stock sections">
          {sections.map(({ label, icon: Icon }) => (
            <button key={label} type="button" className={`dashboard-tab ${toDisplay === label ? "is-active" : ""}`}
              aria-current={toDisplay === label ? "page" : undefined} onClick={() => setToDisplay(label)}>
              <Icon aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>
        <div className="dashboard-content" key={toDisplay}>
          {toDisplay === "Chart" && <Chart />}
          {toDisplay === "News" && <News />}
          {toDisplay === "Fundamentals" && (
      <div className="space-y-6">
       <Details />
        <StockFeatures category="fundamentals" />
        </div>
      )}
          {toDisplay === "Financials" && <StockFeatures category="financials" />}
          {toDisplay === "Filings & Insiders" && <StockFeatures category="filings" />}
          {toDisplay === "Company Intel" && <StockFeatures category="intel" />}
          {toDisplay === "Market" && <StockFeatures category="market" />}
        </div>
      </main>
    </div>
  );
}

Dashboard.propTypes = {
  logout: PropTypes.func.isRequired,
  auth: PropTypes.object.isRequired,
};

const mapStateToProps = (state) => ({
  auth: state.auth,
});
export { Dashboard };
export default connect(mapStateToProps, { logout })(Dashboard);
