import React, { useState, useEffect, useContext } from "react";
import { connect,useDispatch } from "react-redux";
import axios from "axios";
import PropTypes from "prop-types";
// import { createClient }  from 'redis';
import { MdAdd } from "react-icons/md";
import { MdRemove } from "react-icons/md";
import StockContext from "./context/StockContext";
import { useSelector } from "react-redux";
import {loadUser} from "../actions/auth"
import { fetchQuote } from "../API/stockAPI";
function Overview({ auth: { user } }) {
  const dispatch=useDispatch();
  const { stockSymbol } = useContext(StockContext);
  const [quote, setQuote] = useState(null);
  const [stockDataUnavailable, setStockDataUnavailable] = useState(false);
  const currentUser=useSelector((state)=>state.auth);
  useEffect(() => {
    const fetchData = async () => {
      try {
        setStockDataUnavailable(false);
        setQuote(await fetchQuote(stockSymbol));
      } catch (error) {
        setQuote(null);
        setStockDataUnavailable(true);
      }
    };
    fetchData();
  }, [stockSymbol]);

  const addStock = async () => {
    try {
      // const res = await axios.put('http://localhost:5000/api/profile/education', formData);
      await axios.put("/api/users/stocks", { stockSymbol });
      dispatch(loadUser());
    } catch (error) {
      console.error(error);
    }
  };
  return (
    <div className="rounded-md relative p-8 border-2 border-neutral-200">
      <div className="flex gap-2">
        <h1 className="md:4xl xl:text-5xl text-2xl">
          {quote?.c ? quote.c.toFixed(2) : ""}
        </h1>
        <br></br>
        <button
          className={`${
            quote?.dp > 0
              ? "bg-green-500 text-white"
              : "bg-red-600 text-white"
          } rounded-md p-1`}
        >
          <h4>
            {quote?.dp != null ? `${quote.dp.toFixed(2)}%` : ""}
          </h4>
        </button>
        {
          currentUser?.isAuthenticated && (
            currentUser?.user?.stocks?.some(stock=>stock.stockSymbol===stockSymbol) ?
        <button
          onClick={() => {
            addStock();
          }}
          style={{ padding: "15px",borderRadius:'10px',backgroundColor: "red",color:'black',display:'flex' }}
          className="mx-auto"
        >
         <MdRemove style={{marginTop:'5px'}}/> Remove from Watchlist
        </button>
        : <button
        onClick={() => {
          addStock();
        }}
        style={{ padding: "15px",borderRadius:'10px',backgroundColor: "#76d18f",color:'black',display:'flex' }}
        className="mx-auto"
      >
       <MdAdd style={{marginTop:'5px'}}/> Add to watchlist
      </button>)
}
      </div>
      {/* <h3 className="flex"><FcBarChart className="my-auto"/>  {quote['Global Quote'] && quote['Global Quote']['06. volume']}</h3> */}
      {stockDataUnavailable && (
        <p role="alert" className="mt-3 text-center">
          Stock data is unavailable. Check your Finnhub configuration and subscription.
        </p>
      )}
    </div>
  );
}

Overview.propTypes = {
  auth: PropTypes.object.isRequired,
};

const mapStateToProps = (state) => ({
  auth: state.auth,
});
export default connect(mapStateToProps, {})(Overview);
