"use client";

import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store";
import { addressService, Address, AddressInput } from "../services/address.service";
import Spinner from "../components/Spinner";

const inputClass =
  "w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A]";
const labelClass =
  "block text-xs font-body font-medium text-[#7A7A8C] uppercase tracking-wider mb-1.5";

const emptyAddress: AddressInput = {
  label: "Home",
  street: "",
  city: "",
  state: "",
  zipCode: "",
  country: "",
  isDefault: false,
};

const Profile: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<AddressInput>(emptyAddress);
  const [formError, setFormError] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const load = async () => {
    try {
      const { addresses: rows } = await addressService.getAll();
      setAddresses(rows);
    } catch {
      return;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (key: keyof AddressInput, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      const created = await addressService.create(form);
      setAddresses((prev) => [created, ...prev.filter((entry) => entry.id !== created.id)]);
      setForm(emptyAddress);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save address");
    }
  };

  const handleDeleteAddress = async (id: number) => {
    if (!window.confirm("Delete this address?")) return;
    await addressService.remove(id);
    setAddresses((prev) => prev.filter((entry) => entry.id !== id));
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);
    try {
      await addressService.changePassword(currentPassword, newPassword);
      setPasswordMessage("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to update password");
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="min-h-screen bg-[#09090F]">
      <div className="container mx-auto px-6 py-10 max-w-3xl">
        <h1
          data-test="profile-heading"
          className="font-display font-bold text-[#F0EEFF] text-3xl mb-8"
        >
          Profile
        </h1>

        <section className="bg-[#13131C] border border-[#252535] rounded-2xl p-6 mb-6">
          <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-4">Account</h2>
          <p data-test="profile-name" className="text-[#F0EEFF] font-body font-semibold">
            {user?.firstName} {user?.lastName}
          </p>
          <p data-test="profile-email" className="text-[#7A7A8C] font-body text-sm mt-1">
            {user?.email} · {user?.role}
          </p>
        </section>

        <section className="bg-[#13131C] border border-[#252535] rounded-2xl p-6 mb-6">
          <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-4">Addresses</h2>
          {addresses.length === 0 ? (
            <p data-test="addresses-empty" className="text-[#7A7A8C] font-body text-sm mb-4">
              No saved addresses yet.
            </p>
          ) : (
            <div className="space-y-3 mb-6">
              {addresses.map((address) => (
                <div
                  key={address.id}
                  data-test="address-card"
                  className="border border-[#252535] rounded-xl p-4 flex justify-between items-start"
                >
                  <div>
                    <p className="text-[#F0EEFF] font-body text-sm font-semibold">
                      {address.label || "Address"}
                      {address.isDefault && (
                        <span data-test="address-default" className="ml-2 text-xs text-[#3DDC97]">
                          Default
                        </span>
                      )}
                    </p>
                    <p className="text-[#9B9BAD] font-body text-sm mt-1">
                      {address.street}, {address.city}, {address.state} {address.zipCode}
                    </p>
                    <p className="text-[#7A7A8C] font-body text-xs">{address.country}</p>
                  </div>
                  <button
                    data-test="address-delete"
                    type="button"
                    onClick={() => handleDeleteAddress(address.id)}
                    className="text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
          <form data-test="address-form" onSubmit={handleAddAddress} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="addr-label">
                  Label
                </label>
                <input
                  id="addr-label"
                  data-test="address-label"
                  type="text"
                  value={form.label}
                  onChange={(e) => set("label", e.target.value)}
                  className={inputClass}
                  placeholder="Home"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-[#9B9BAD] font-body text-sm cursor-pointer">
                  <input
                    data-test="address-default-check"
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(e) => set("isDefault", e.target.checked)}
                    className="accent-[#FF4500]"
                  />
                  Default address
                </label>
              </div>
            </div>
            <div>
              <label className={labelClass} htmlFor="addr-street">
                Street
              </label>
              <input
                id="addr-street"
                data-test="address-street"
                type="text"
                value={form.street}
                onChange={(e) => set("street", e.target.value)}
                className={inputClass}
                placeholder="123 Main St"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="addr-city">
                  City
                </label>
                <input
                  id="addr-city"
                  data-test="address-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="addr-state">
                  State
                </label>
                <input
                  id="addr-state"
                  data-test="address-state"
                  type="text"
                  value={form.state}
                  onChange={(e) => set("state", e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="addr-zip">
                  ZIP
                </label>
                <input
                  id="addr-zip"
                  data-test="address-zip"
                  type="text"
                  value={form.zipCode}
                  onChange={(e) => set("zipCode", e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="addr-country">
                  Country
                </label>
                <input
                  id="addr-country"
                  data-test="address-country"
                  type="text"
                  value={form.country}
                  onChange={(e) => set("country", e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
            </div>
            {formError && (
              <p data-test="address-error" className="text-xs text-[#FF4500] font-body">
                {formError}
              </p>
            )}
            <button
              data-test="address-save"
              type="submit"
              className="bg-[#FF4500] hover:bg-[#FF6B47] text-white font-display font-bold text-sm tracking-widest uppercase px-6 py-3 rounded-lg transition-colors"
            >
              Save address
            </button>
          </form>
        </section>

        <section className="bg-[#13131C] border border-[#252535] rounded-2xl p-6">
          <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-4">Change password</h2>
          <form data-test="password-form" onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="current-password">
                Current password
              </label>
              <input
                id="current-password"
                data-test="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-password">
                New password
              </label>
              <input
                id="new-password"
                data-test="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClass}
                required
                minLength={6}
              />
            </div>
            {passwordMessage && (
              <p data-test="password-success" className="text-xs text-[#3DDC97] font-body">
                {passwordMessage}
              </p>
            )}
            {passwordError && (
              <p data-test="password-error" className="text-xs text-[#FF4500] font-body">
                {passwordError}
              </p>
            )}
            <button
              data-test="password-submit"
              type="submit"
              className="bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#F0EEFF] font-body text-sm font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              Update password
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};

export default Profile;
