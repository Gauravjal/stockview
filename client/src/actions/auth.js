import axios from "axios";
import { setAlert } from "./alert";
import {
  REGISTER_SUCCESS,
  REGISTER_FAIL,
  USER_LOADED,
  AUTH_ERROR,
  LOGIN_SUCCESS,
  LOGIN_FAIL,
  LOGOUT,
} from "./types";
import setAuthToken from "../utils/setAuthToken";
//load user
export const loadUser = () => async (dispatch) => {
  if (localStorage.token) {
    setAuthToken(localStorage.token);
  }

  try {
    const res = await axios.get("/api/auth");
    dispatch({
      type: USER_LOADED,
      payload: res.data,
    });
  } catch (err) {
    dispatch({
      type: AUTH_ERROR,
    });
  }
};
export const register = (username, email, password) => async (dispatch) => {
  try {
    const res = await axios.post("/api/users", { username, email, password });
    dispatch({
      type: REGISTER_SUCCESS,
      payload: res.data,
    });
    dispatch(setAlert("Registration successful", "success"));
    dispatch(loadUser());
  } catch (err) {
    const errors = err.response?.data?.errors;
    if (errors) errors.forEach((error) => dispatch(setAlert(error.msg, "danger")));
    else dispatch(setAlert("Registration failed. Please try again.", "danger"));

    dispatch({
      type: REGISTER_FAIL,
    });
  }
};

//login
export const login = (email, password) => async (dispatch) => {
  try {
    const res = await axios.post("/api/auth", { email, password });
    dispatch({
      type: LOGIN_SUCCESS,
      payload: res.data,
    });
    dispatch(loadUser());
    dispatch(setAlert("Login successful", "success"));
  } catch (err) {
    const errors = err.response?.data?.errors;
    if (errors) {
      errors.forEach((error) => dispatch(setAlert(error.msg, "danger")));
    } else dispatch(setAlert("Login failed. Please try again.", "danger"));
    dispatch({
      type: LOGIN_FAIL,
    });
  }
};

// Logout
export const logout = () => {
  setAuthToken(null);
  return { type: LOGOUT };
};
