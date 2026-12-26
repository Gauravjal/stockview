import React, { useId, useState } from "react";
import { connect } from "react-redux";
import PropTypes from "prop-types";
import { FiArrowRight, FiLock, FiMail, FiUser } from "react-icons/fi";
import { setAlert } from "../actions/alert";
import { register } from "../actions/auth";
import AuthModal, { AuthField } from "./AuthModal";

const SignUp = ({ setAlert, register }) => {
  const [formData, setFormData] = useState({ username: "", email: "", password: "", confirmPassword: "" });
  const [show, setShow] = useState(false);
  const id = useId();
  const onChange = (event) => setFormData({ ...formData, [event.target.name]: event.target.value });
  const onSubmit = (event) => {
    event.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setAlert("Password do not match", "danger");
      return;
    }
    register(formData.username, formData.email, formData.password);
  };

  return (
    <>
      <button type="button" className="h-11 whitespace-nowrap rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100 sm:px-4" onClick={() => setShow(true)}>
        Sign Up
      </button>
      <AuthModal show={show} onClose={() => setShow(false)} eyebrow="Start your journey"
        title="Create your account" description="Make the market yours. Save the stocks you want to follow.">
        <form className="space-y-4" onSubmit={onSubmit}>
          <AuthField id={`${id}-username`} label="Username" icon={FiUser} type="text" name="username"
            autoComplete="username" placeholder="Your name" value={formData.username} onChange={onChange} maxLength={80} required />
          <AuthField id={`${id}-email`} label="Email" icon={FiMail} type="email" name="email"
            autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={onChange} maxLength={254} required />
          <AuthField id={`${id}-password`} label="Password" icon={FiLock} type="password" name="password"
            autoComplete="new-password" placeholder="At least 6 characters" value={formData.password} onChange={onChange} minLength={6} maxLength={72} required />
          <AuthField id={`${id}-confirm`} label="Confirm Password" icon={FiLock} type="password" name="confirmPassword"
            autoComplete="new-password" placeholder="Repeat your password" value={formData.confirmPassword} onChange={onChange} required />
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-100 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100">
            Create account <FiArrowRight aria-hidden="true" />
          </button>
        </form>
      </AuthModal>
    </>
  );
};

SignUp.propTypes = {
  setAlert: PropTypes.func.isRequired,
  register: PropTypes.func.isRequired,
};

export { SignUp };
export default connect(null, { setAlert, register })(SignUp);
