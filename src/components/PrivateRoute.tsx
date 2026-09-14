"use client";

import React, { ReactNode, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "../store";

interface PrivateRouteProps {
  allowedRoles: string[];
  children: ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ allowedRoles, children }) => {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { user, isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || isLoading) return;
    if (!isAuthenticated) router.replace("/login");
    else if (user && !allowedRoles.includes(user.role)) router.replace("/");
  }, [mounted, isLoading, isAuthenticated, user, allowedRoles, router]);

  if (!mounted || isLoading) return null;

  if (!isAuthenticated) return null;

  if (user && !allowedRoles.includes(user.role)) return null;

  return <>{children}</>;
};

export default PrivateRoute;
