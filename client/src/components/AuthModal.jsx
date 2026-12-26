import React, { useId } from "react";
import { Modal } from "react-bootstrap";
import { FiArrowUpRight, FiX } from "react-icons/fi";
import Alert from "./layout/Alert";

export function AuthField({ id, label, icon: Icon, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-slate-700">{label}</label>
      <div className="relative">
        <Icon aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400" />
        <input id={id} {...inputProps}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
      </div>
    </div>
  );
}

export default function AuthModal({ show, onClose, eyebrow, title, description, children }) {
  const titleId = useId();
  return (
    <Modal show={show} onHide={onClose} centered animation={false} aria-labelledby={titleId}
      dialogClassName="auth-dialog" contentClassName="auth-modal-content">
      <div className="relative overflow-hidden rounded-3xl bg-white">
        <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-emerald-100 opacity-60 blur-3xl" aria-hidden="true" />
        <button type="button" aria-label="Close" onClick={onClose}
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-4 focus:ring-emerald-100">
          <FiX aria-hidden="true" className="text-xl" />
        </button>
        <div className="relative px-6 pb-7 pt-8 sm:px-9 sm:pb-9">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-200">
            <FiArrowUpRight aria-hidden="true" className="text-2xl" />
          </div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-600">{eyebrow}</p>
          <h2 id={titleId} className="mb-2 text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
          <p className="mb-6 text-sm leading-6 text-slate-500">{description}</p>
          <Alert />
          {children}
          <p className="mb-0 mt-6 text-center text-xs text-slate-400">StockView &middot; Your market dashboard</p>
        </div>
      </div>
    </Modal>
  );
}
