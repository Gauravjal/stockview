import React, { useId, useState } from "react";
import { connect } from "react-redux";
import PropTypes from "prop-types";
import { FiArrowRight, FiLock, FiMail } from "react-icons/fi";
import { login } from "../actions/auth";
import AuthModal, { AuthField } from "./AuthModal";

function Login({ login }) {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const id = useId();
  const onChange = (event) => setFormData({ ...formData, [event.target.name]: event.target.value });

  const onSubmit = (event) => {
    event.preventDefault();
    login(formData.email, formData.password);
  };

  return (
    <>
      <button type="button" className="h-11 whitespace-nowrap rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-emerald-100 sm:px-4" onClick={() => setShow(true)}>
        Login
      </button>
      <AuthModal show={show} onClose={() => setShow(false)} eyebrow="Welcome back"
        title="Sign in to StockView" description="Pick up where you left off and keep your favorite stocks close.">
        <form className="space-y-4" onSubmit={onSubmit}>
          <AuthField id={`${id}-email`} label="Email" icon={FiMail} type="email" name="email"
            autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={onChange} required />
          <AuthField id={`${id}-password`} label="Password" icon={FiLock} type="password" name="password"
            autoComplete="current-password" placeholder="Enter your password" value={formData.password} onChange={onChange} required />
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-100 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100">
            Sign in <FiArrowRight aria-hidden="true" />
          </button>
        </form>
      </AuthModal>
    </>
  );
}

Login.propTypes = { login: PropTypes.func.isRequired };

export { Login };
export default connect(null, { login })(Login);
