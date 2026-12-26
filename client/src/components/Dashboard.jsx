import React, { useState, useContext } from "react";
import Search from "./Search.jsx";
import { AiOutlineBarChart } from "react-icons/ai";
import { ImNewspaper } from "react-icons/im";
import { CiViewTable } from "react-icons/ci";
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
  return (
    <div className="w-full container ">
      <nav aria-label="Main navigation" className="relative z-30 rounded-b-2xl border border-slate-200/80 bg-white shadow-sm">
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

      <div className="">
        <div className="">
          {/* <Card className="md:col-span-2 row-span-4" child="stock"/> */}
          {/* {data[1]?<Chart data={data}/> : <h1 className="text-center">Loading Chart...</h1>} */}
          <h1 className="text-blue-500 text-center py-3">{stockSymbol}</h1>
          <div className="bg-white xl:py-0">
            <Overview />
          </div>
          <div className="py-4 flex gap-4">
            <button
              className="hover:transform hover:scale-105 transition duration-300"
              style={{ display: "inline-flex", alignItems: "center" }}
              onClick={() => setToDisplay("Chart")}
            >
              <AiOutlineBarChart
                style={{ color: toDisplay === "Chart" ? "#76d18f" : "" }}
                className="mr-2"
              />
              Chart
            </button>
            <button
              className="hover:transform hover:scale-105 transition duration-300"
              style={{ display: "inline-flex", alignItems: "center" }}
              onClick={() => setToDisplay("Fundamentals")}
            >
              <CiViewTable
                style={{ color: toDisplay === "Fundamentals" ? "#76d18f" : "" }}
                className="mr-2"
              />
              Fundamentals
            </button>
            <button
              className="hover:transform hover:scale-105 transition duration-300"
              style={{ display: "inline-flex", alignItems: "center" }}
              onClick={() => setToDisplay("News")}
            >
              <ImNewspaper
                style={{ color: toDisplay === "News" ? "#76d18f" : "" }}
                className="mr-2"
              />
              News
            </button>
            <button
              className="hover:transform hover:scale-105 transition duration-300"
              style={{ color: toDisplay === "Stock data" ? "#76d18f" : "" }}
              onClick={() => setToDisplay("Stock data")}
            >
              Stock data
            </button>
          </div>
          <hr></hr>
          <div className="bg-white">
            {toDisplay === "Chart" && <Chart />}
            {toDisplay === "News" && <News />}
            {toDisplay === "Fundamentals" && <Details />}
            {toDisplay === "Stock data" && <StockFeatures />}
            {/* <Chart/> */}
            {/* <News/> */}
          </div>
          <br></br>

          {/* <div className="py-60 md:py-40 xl:py-20">
            <Details details={mockCompanyDetails}/>
        </div> */}
        </div>
      </div>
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
