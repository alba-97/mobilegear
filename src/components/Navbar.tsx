"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../store";
import { logoutUser } from "../store/slices/authSlice";
import { AppDispatch } from "../store";
import { BsCart3, BsChevronDown, BsHeart, BsList, BsXLg } from "react-icons/bs";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { fetchWishlist } from "../store/slices/wishlistSlice";
import SearchBox from "./SearchBox";
import NotificationBell from "./NotificationBell";

const mobileLinkClass =
  "flex min-h-11 items-center rounded-lg px-3 font-body text-sm font-medium text-[#9B9BAD] hover:bg-[#1E1E2C] hover:text-[#F0EEFF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500]";

const Navbar = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { items } = useSelector((state: RootState) => state.cart);
  const { ids: wishlistIds } = useSelector((state: RootState) => state.wishlist);
  const { unread } = useSelector((state: RootState) => state.notifications);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isAuthenticated) dispatch(fetchWishlist());
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close the mobile panel on Escape (returning focus to the toggle) or on any
  // pointer press outside it.
  useEffect(() => {
    if (!isMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (menuButtonRef.current?.contains(target)) return;
      setIsMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isMenuOpen]);

  // Close on any navigation, including searches and suggestion links submitted
  // from the panel, so the menu never stays expanded over the destination page.
  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  // Never leave the panel open behind the desktop layout when the viewport grows.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(min-width: 1024px)");
    const handleChange = () => {
      if (query.matches) setIsMenuOpen(false);
    };
    query.addEventListener?.("change", handleChange);
    return () => query.removeEventListener?.("change", handleChange);
  }, []);

  const closeMenu = () => setIsMenuOpen(false);

  const handleLogout = () => {
    dispatch(logoutUser());
    router.push("/login");
    setIsDropdownOpen(false);
    setIsMenuOpen(false);
  };

  const cartLabel =
    items.length > 0 ? `Cart, ${items.length} item${items.length === 1 ? "" : "s"}` : "Cart";
  const wishlistCount = mounted ? wishlistIds.length : 0;
  const wishlistLabel =
    wishlistCount > 0
      ? `Wishlist, ${wishlistCount} item${wishlistCount === 1 ? "" : "s"}`
      : "Wishlist";
  // Match the visible badge so the accessible name contains its text.
  const unreadCount = unread > 9 ? "9+" : unread;
  const notificationsLabel = unread > 0 ? `Notifications, ${unreadCount} unread` : "Notifications";

  return (
    <nav data-test="navbar" className="bg-[#13131C] border-b border-[#252535]">
      <div className="container mx-auto flex justify-between items-center px-6 h-16">
        <Link
          href="/"
          data-test="brand-link"
          className="font-display font-bold text-xl tracking-tight text-[#F0EEFF] hover:text-[#FF4500] transition-colors"
        >
          Mobile<span className="text-[#FF4500]">Gear</span>
        </Link>

        <div className="flex items-center gap-4 md:gap-7">
          <div className="hidden lg:flex items-center gap-7">
            <SearchBox />
            <Link
              href="/products"
              data-test="products-link"
              className="text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-sm font-medium transition-colors"
            >
              Products
            </Link>
            <Link
              href="/compare"
              data-test="compare-link"
              className="text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-sm font-medium transition-colors"
            >
              Compare
            </Link>
          </div>

          <Link
            href="/cart"
            data-test="cart-link"
            aria-label={cartLabel}
            className="inline-flex h-11 w-11 items-center justify-center text-[#9B9BAD] hover:text-[#F0EEFF] transition-colors"
          >
            <span className="relative">
              <BsCart3 className="text-xl" aria-hidden="true" focusable="false" />
              <AnimatePresence>
                {items.length > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    data-test="cart-badge"
                    aria-hidden="true"
                    className="absolute -top-2 -right-2 bg-[#C2410C] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold font-body"
                  >
                    {items.length}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </Link>

          <Link
            href="/wishlist"
            data-test="wishlist-link"
            aria-label={wishlistLabel}
            className="inline-flex h-11 w-11 items-center justify-center text-[#9B9BAD] hover:text-[#F0EEFF] transition-colors"
          >
            <span className="relative">
              <BsHeart className="text-xl" aria-hidden="true" focusable="false" />
              <AnimatePresence>
                {wishlistCount > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    data-test="wishlist-badge"
                    aria-hidden="true"
                    className="absolute -top-2 -right-2 bg-[#C2410C] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold font-body"
                  >
                    {wishlistIds.length}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </Link>

          {mounted && (
            <div className="hidden lg:block">
              <NotificationBell />
            </div>
          )}

          {mounted && isAuthenticated ? (
            <div className="relative hidden lg:block" ref={dropdownRef}>
              <button
                data-test="user-name"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center gap-1.5 text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-sm font-medium transition-colors"
              >
                <span>{user?.firstName}</span>
                <BsChevronDown
                  aria-hidden="true"
                  focusable="false"
                  className={`w-3 h-3 transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""}`}
                />
              </button>

              <AnimatePresence>
                {isDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.15 }}
                    data-test="nav-dropdown"
                    className="absolute right-0 mt-3 w-44 bg-[#1E1E2C] border border-[#252535] rounded-xl shadow-xl py-1 z-50 overflow-hidden"
                  >
                    <Link
                      href="/orders"
                      data-test="my-orders-link"
                      className="block px-4 py-2.5 text-sm text-[#9B9BAD] hover:text-[#F0EEFF] hover:bg-[#252535] font-body transition-colors"
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      My Orders
                    </Link>
                    <Link
                      href="/profile"
                      data-test="profile-link"
                      className="block px-4 py-2.5 text-sm text-[#9B9BAD] hover:text-[#F0EEFF] hover:bg-[#252535] font-body transition-colors"
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      Profile
                    </Link>
                    <Link
                      href="/returns"
                      data-test="returns-link"
                      className="block px-4 py-2.5 text-sm text-[#9B9BAD] hover:text-[#F0EEFF] hover:bg-[#252535] font-body transition-colors"
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      My Returns
                    </Link>
                    {user?.role === "admin" && (
                      <Link
                        href="/admin/orders"
                        data-test="dashboard-link"
                        className="block px-4 py-2.5 text-sm text-[#9B9BAD] hover:text-[#F0EEFF] hover:bg-[#252535] font-body transition-colors"
                        onClick={() => setIsDropdownOpen(false)}
                      >
                        Dashboard
                      </Link>
                    )}
                    <button
                      data-test="logout-link"
                      onClick={handleLogout}
                      className="block w-full text-left px-4 py-2.5 text-sm text-[#FF4500] hover:bg-[#252535] font-body transition-colors"
                    >
                      Logout
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-4">
              <Link
                href="/login"
                data-test="login-link"
                className="text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-sm font-medium transition-colors"
              >
                Login
              </Link>
              <Link
                href="/register"
                data-test="register-link"
                className="bg-[#C2410C] hover:bg-[#A9350A] text-white font-body text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                Register
              </Link>
            </div>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            data-test="mobile-menu-toggle"
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsMenuOpen((open) => !open)}
            className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#252535] text-[#9B9BAD] hover:text-[#F0EEFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500] transition-colors"
          >
            {isMenuOpen ? (
              <BsXLg aria-hidden="true" focusable="false" className="text-xl" />
            ) : (
              <BsList aria-hidden="true" focusable="false" className="text-xl" />
            )}
          </button>
        </div>
      </div>

      <div
        id="mobile-menu"
        ref={menuRef}
        data-test="mobile-menu"
        hidden={!isMenuOpen}
        className="lg:hidden border-t border-[#252535] bg-[#13131C]"
      >
        {isMenuOpen && (
          <div className="container mx-auto px-6 py-4">
            <SearchBox
              className="relative block w-full"
              inputTestId="mobile-navbar-search"
              onNavigate={closeMenu}
            />
            <nav aria-label="Mobile" className="mt-3 flex flex-col gap-1">
              <Link
                href="/products"
                data-test="mobile-products-link"
                className={mobileLinkClass}
                onClick={closeMenu}
              >
                Products
              </Link>
              <Link
                href="/compare"
                data-test="mobile-compare-link"
                className={mobileLinkClass}
                onClick={closeMenu}
              >
                Compare
              </Link>
              {mounted && isAuthenticated ? (
                <>
                  <Link
                    href="/orders"
                    data-test="mobile-orders-link"
                    className={mobileLinkClass}
                    onClick={closeMenu}
                  >
                    Orders
                  </Link>
                  <Link
                    href="/wishlist"
                    data-test="mobile-wishlist-link"
                    className={mobileLinkClass}
                    onClick={closeMenu}
                  >
                    Wishlist
                  </Link>
                  <Link
                    href="/notifications"
                    data-test="mobile-notifications-link"
                    aria-label={notificationsLabel}
                    className={mobileLinkClass}
                    onClick={closeMenu}
                  >
                    Notifications{" "}
                    {unread > 0 && (
                      <span
                        data-test="mobile-notifications-badge"
                        aria-hidden="true"
                        className="ml-2 inline-flex min-w-4 items-center justify-center rounded-full bg-[#C2410C] px-1 text-[10px] font-bold text-white"
                      >
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/returns"
                    data-test="mobile-returns-link"
                    className={mobileLinkClass}
                    onClick={closeMenu}
                  >
                    Returns
                  </Link>
                  <Link
                    href="/profile"
                    data-test="mobile-profile-link"
                    className={mobileLinkClass}
                    onClick={closeMenu}
                  >
                    Profile
                  </Link>
                  {user?.role === "admin" && (
                    <Link
                      href="/admin/orders"
                      data-test="mobile-dashboard-link"
                      className={mobileLinkClass}
                      onClick={closeMenu}
                    >
                      Dashboard
                    </Link>
                  )}
                  <button
                    type="button"
                    data-test="mobile-logout-link"
                    onClick={handleLogout}
                    className="flex min-h-11 items-center rounded-lg px-3 text-left font-body text-sm font-medium text-[#FF4500] hover:bg-[#1E1E2C] transition-colors"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    data-test="mobile-login-link"
                    className={mobileLinkClass}
                    onClick={closeMenu}
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    data-test="mobile-register-link"
                    className="flex min-h-11 items-center justify-center rounded-lg bg-[#C2410C] px-3 font-body text-sm font-semibold text-white hover:bg-[#A9350A] transition-colors"
                    onClick={closeMenu}
                  >
                    Register
                  </Link>
                </>
              )}
            </nav>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
