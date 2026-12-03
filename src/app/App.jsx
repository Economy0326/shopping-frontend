import React from "react";
import { BrowserRouter } from "react-router-dom";

import AppProviders from "app/providers";
import AppRoutes from "app/routes";

import { useAuth } from "features/auth/context/AuthContext";
import { CartProvider } from "features/cart/context/CartContext";

import ScrollToTop from "app/components/ScrollToTop";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

function AppShell() {
  const { user, ready } = useAuth();

  if (!ready) return null;

  return (
    <CartProvider user={user}>
      <AppRoutes />
    </CartProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppProviders>
        <AppShell />
        <ToastContainer position="top-center" autoClose={2200} />
      </AppProviders>
    </BrowserRouter>
  );
}
